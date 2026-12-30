/**
 * Hệ thống Nhân vật 2.5D sống động v5.3 (HTActors)
 * - Đồng bộ tự động với Cấp xưởng 1..6, Bộ phận Vận chuyển (xe nâng tay / xe nâng máy) & các máy đã mở
 * - Phản ánh chân thực trạng thái xưởng:
 *   + Hàng tràn lối đi (`aisleOverflowCrates > 0`) -> công nhân bước chậm & than thở vướng lối
 *   + Chưa có Bộ phận Vận chuyển -> đích thân Quản lý chạy đi đẩy hàng giữa các khâu!
 *   + Có Bộ phận Vận chuyển / Xe nâng -> nhân viên vận chuyển lái xe đẩy kiện hàng thật từ máy A -> máy B -> Kho TP
 *   + Lời nói ngữ cảnh theo đúng việc đang làm + lưu lại `lastSpeech` để khi chạm vào nhân vật thấy vừa nói gì
 *   + Nút "Vào vị trí này" chuyển ngay vai người chơi sang nhân vật đó và khóa máy quay đi theo!
 */

window.HTActors = (() => {
  let chatCooldown = 10;

  const FUN_NAMES = [
    'Minh Nhíp', 'Tuấn Mực', 'Hùng Dao', 'Hoa Kho', 'Lan Ghim', 'Hải Xe',
    'Khoa Kẽm', 'Dũng Cuộn', 'Tâm Keo', 'Bình Xén', 'Phúc Nâng', 'Thảo Bìa'
  ];

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function createActor(id, name, role, deptId, x, y, shirtColor, hatColor, machineId = null) {
    return {
      id,
      name,
      role, // 'manager' | 'leader' | 'operator' | 'transport' | 'customer'
      deptId,
      machineId,
      x, y,
      tx: x, ty: y,
      path: [],
      facing: 1,
      speed: role === 'transport' ? 0.062 : (role === 'manager' ? 0.056 : (role === 'customer' ? 0.043 : 0.05)),
      shirtColor,
      hatColor,
      taskText: 'Sẵn sàng vào ca',
      lastSpeech: 'Sẵn sàng nhận lệnh đầu ca!',
      carrying: null, // null | 'paper' | 'wip' | 'box' | 'proof' | 'clipboard' | 'wrench' | 'forklift'
      activity: 'idle',
      targetMachineId: null,
      waitTimer: 4 + Math.random() * 8,
      bubble: null,
      pendingReply: null,
      emote: null,
      isManualTarget: false
    };
  }

  function findStandSpotForBlock(b, state) {
    const cols = state.layout.cols;
    const rows = state.layout.rows;
    const clampPos = (x, y) => ({
      x: Math.max(0.55, Math.min(cols - 0.55, x)),
      y: Math.max(0.55, Math.min(rows - 0.55, y))
    });
    const candidates = [
      { x: b.x + b.w / 2, y: b.y + b.h + 0.35 },
      { x: b.x + b.w + 0.35, y: b.y + b.h / 2 },
      { x: b.x + b.w / 2, y: b.y - 0.35 },
      { x: b.x - 0.35, y: b.y + b.h / 2 }
    ];
    const blocks = window.HTEngine.getLayoutBlocks(state);
    const walkSet = new Set((state.layout && state.layout.walkways) || []);
    let best = null;
    let bestScore = -999;
    candidates.forEach(c => {
      if (c.x < 0.4 || c.y < 0.4 || c.x > cols - 0.4 || c.y > rows - 0.4) return;
      const gx = Math.floor(c.x), gy = Math.floor(c.y);
      const blocked = blocks.some(o => gx >= o.x && gx < o.x + o.w && gy >= o.y && gy < o.y + o.h);
      if (blocked) return;
      const score = (walkSet.has(`${gx},${gy}`) ? 10 : 0) + (c.y >= b.y + b.h ? 3 : 0);
      if (score > bestScore) { bestScore = score; best = c; }
    });
    if (best) return clampPos(best.x + (Math.random() - 0.5) * 0.22, best.y + (Math.random() - 0.5) * 0.18);
    return clampPos(b.x + b.w / 2, b.y + b.h + 0.3);
  }

  // Tìm đường ưu tiên lối đi vàng (đi trên lối đi nhanh gấp đôi sàn trống theo chuẩn v5.3!)
  function computePath(startX, startY, endX, endY, state, blocks) {
    const cols = state.layout.cols;
    const rows = state.layout.rows;
    const sx = Math.max(0, Math.min(cols - 1, Math.floor(startX)));
    const sy = Math.max(0, Math.min(rows - 1, Math.floor(startY)));
    const ex = Math.max(0, Math.min(cols - 1, Math.floor(endX)));
    const ey = Math.max(0, Math.min(rows - 1, Math.floor(endY)));
    if (sx === ex && sy === ey) return [{ x: endX, y: endY }];

    const blocked = new Uint8Array(cols * rows);
    for (const b of blocks) {
      for (let x = b.x; x < b.x + b.w; x++) {
        for (let y = b.y; y < b.y + b.h; y++) {
          if (x >= 0 && y >= 0 && x < cols && y < rows) blocked[y * cols + x] = 1;
        }
      }
    }
    blocked[sy * cols + sx] = 0;
    blocked[ey * cols + ex] = 0;

    const walk = new Uint8Array(cols * rows);
    (state.layout.walkways || []).forEach(k => {
      const [wx, wy] = k.split(',').map(Number);
      if (wx >= 0 && wy >= 0 && wx < cols && wy < rows) walk[wy * cols + wx] = 1;
    });

    const total = cols * rows;
    const dist = new Float32Array(total);
    dist.fill(1e9);
    const prev = new Int32Array(total);
    prev.fill(-1);
    const visited = new Uint8Array(total);

    const startIdx = sy * cols + sx;
    const endIdx = ey * cols + ex;
    dist[startIdx] = 0;

    const open = [startIdx];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    while (open.length > 0) {
      let bestPos = 0;
      for (let i = 1; i < open.length; i++) {
        if (dist[open[i]] < dist[open[bestPos]]) bestPos = i;
      }
      const cur = open.splice(bestPos, 1)[0];
      if (visited[cur]) continue;
      visited[cur] = 1;
      if (cur === endIdx) break;

      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      for (let d = 0; d < 4; d++) {
        const nx = cx + dirs[d][0];
        const ny = cy + dirs[d][1];
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        if (visited[nIdx]) continue;
        const stepCost = blocked[nIdx] ? 20 : (walk[nIdx] ? 0.5 : 1.15);
        const nd = dist[cur] + stepCost;
        if (nd < dist[nIdx]) {
          dist[nIdx] = nd;
          prev[nIdx] = cur;
          open.push(nIdx);
        }
      }
    }

    if (prev[endIdx] === -1) return [{ x: endX, y: endY }];
    const raw = [];
    let cur = endIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % cols;
      const cy = (cur - cx) / cols;
      raw.push({ x: cx + 0.5, y: cy + 0.5 });
      cur = prev[cur];
    }
    raw.reverse();
    if (raw.length > 0) raw[raw.length - 1] = { x: endX, y: endY };

    const simplified = [];
    for (let i = 0; i < raw.length; i++) {
      if (i === 0 || i === raw.length - 1) simplified.push(raw[i]);
      else {
        const a = raw[i - 1], b = raw[i], c = raw[i + 1];
        const sameX = Math.abs(a.x - b.x) < 0.05 && Math.abs(b.x - c.x) < 0.05;
        const sameY = Math.abs(a.y - b.y) < 0.05 && Math.abs(b.y - c.y) < 0.05;
        if (!sameX && !sameY) simplified.push(b);
      }
    }
    return simplified;
  }

  function setActorDestination(a, gx, gy, state, blocks) {
    const cols = state.layout.cols;
    const rows = state.layout.rows;
    const tx = Math.max(0.45, Math.min(cols - 0.45, gx));
    const ty = Math.max(0.45, Math.min(rows - 0.45, gy));
    a.tx = tx;
    a.ty = ty;
    a.path = computePath(a.x, a.y, tx, ty, state, blocks);
  }

  function say(actor, text, durationMs = 4400) {
    if (!actor || !text) return;
    actor.bubble = { text, expiresAt: Date.now() + durationMs, startedAt: Date.now() };
    actor.lastSpeech = text;
  }

  function showEmote(actor, icon, durationMs = 2600) {
    if (!actor) return;
    actor.emote = { icon, expiresAt: Date.now() + durationMs };
  }

  function initActors(state) {
    state.actors = [];
    syncActorsWithFactory(state);
  }

  function getOfficeDeskPos(off, deskKey) {
    if (!off) return { x: 1.2, y: 1.0 };
    const cx = off.x, cy = off.y, w = Math.max(2, off.w || 3), h = Math.max(2, off.h || 2);
    // 3 bàn nằm dọc theo bề ngang lớn hơn của Văn phòng kính
    const horizontal = w >= h;
    if (horizontal) {
      const ySeat = cy + Math.min(0.75, h * 0.36);
      const yVisit = cy + Math.min(h - 0.35, h * 0.78);
      if (deskKey === 'design') return { x: cx + w * 0.20, y: ySeat };
      if (deskKey === 'accounting') return { x: cx + w * 0.50, y: ySeat };
      if (deskKey === 'manager') return { x: cx + w * 0.80, y: ySeat };
      if (deskKey === 'visitor_design') return { x: cx + w * 0.20, y: yVisit };
      if (deskKey === 'visitor_accounting') return { x: cx + w * 0.50, y: yVisit };
      return { x: cx + w * 0.80, y: yVisit };
    } else {
      const xSeat = cx + Math.min(0.75, w * 0.36);
      const xVisit = cx + Math.min(w - 0.35, w * 0.78);
      if (deskKey === 'design') return { x: xSeat, y: cy + h * 0.20 };
      if (deskKey === 'accounting') return { x: xSeat, y: cy + h * 0.50 };
      if (deskKey === 'manager') return { x: xSeat, y: cy + h * 0.80 };
      if (deskKey === 'visitor_design') return { x: xVisit, y: cy + h * 0.20 };
      if (deskKey === 'visitor_accounting') return { x: xVisit, y: cy + h * 0.50 };
      return { x: xVisit, y: cy + h * 0.80 };
    }
  }

  // Tự động bổ sung nhân vật khi xưởng lên cấp mở máy mới hoặc lập Bộ phận Vận chuyển
  function syncActorsWithFactory(state) {
    if (!state) return;
    if (!Array.isArray(state.actors)) state.actors = [];
    const blocks = window.HTEngine.getLayoutBlocks(state);
    const existingIds = new Set(state.actors.map(a => a.id));
    const officeBlock = blocks.find(x => x.kind === 'office');

    const findPos = (deptId, fallbackX = 2, fallbackY = 2) => {
      const b = blocks.find(x => x.deptId === deptId);
      return b ? findStandSpotForBlock(b, state) : { x: fallbackX, y: fallbackY };
    };

    // 1. Bộ 3 nhân sự Văn phòng Kính: Thiết kế · Kế toán · Quản lý Xưởng
    if (!existingIds.has('act_designer')) {
      const p = getOfficeDeskPos(officeBlock, 'design');
      const des = createActor('act_designer', 'Minh Anh · Thiết kế', 'designer', 'office', p.x, p.y, '#a855f7', '#f5f3ff');
      des.officeDesk = 'design';
      des.carrying = 'proof';
      des.taskText = 'Duyệt file in, tách màu kẽm & thiết kế mẫu bìa';
      des.lastSpeech = 'Bản thiết kế chuẩn hệ màu CMYK, sẵn sàng ra kẽm!';
      state.actors.push(des);
      existingIds.add('act_designer');
    }
    if (!existingIds.has('act_accountant')) {
      const p = getOfficeDeskPos(officeBlock, 'accounting');
      const acc = createActor('act_accountant', 'Thu Hà · Kế toán', 'accountant', 'office', p.x, p.y, '#10b981', '#ecfdf5');
      acc.officeDesk = 'accounting';
      acc.carrying = 'clipboard';
      acc.taskText = 'Theo dõi hóa đơn, công nợ khách trả chậm & quỹ xưởng';
      acc.lastSpeech = 'Em đang chốt phiếu xuất kho và đối chiếu công nợ hôm nay!';
      state.actors.push(acc);
      existingIds.add('act_accountant');
    }
    if (!existingIds.has('act_manager')) {
      const p = getOfficeDeskPos(officeBlock, 'manager');
      const mgr = createActor('act_manager', 'Quản lý Xưởng', 'manager', 'office', p.x, p.y, '#0ea5e9', '#facc15');
      mgr.officeDesk = 'manager';
      mgr.carrying = 'clipboard';
      state.actors.push(mgr);
      existingIds.add('act_manager');
    }

    // 2. Các Tổ trưởng cho từng khu đã có máy mở
    const activeDepts = new Set(blocks.filter(b => b.machine).map(b => b.deptId));
    const leaderSpecs = [
      { id: 'act_lead_press', dept: 'press', name: 'Tổ trưởng Tuấn (Khu In)', col: '#ec4899' },
      { id: 'act_lead_finish', dept: 'finish', name: 'Tổ trưởng Lan (Hoàn thiện)', col: '#f97316' },
      { id: 'act_lead_pack', dept: 'packing', name: 'Tổ trưởng Hải (Kho & Giao)', col: '#14b8a6' },
      { id: 'act_lead_cut', dept: 'cut_wh', name: 'Tổ trưởng Hùng (Kho-Cắt)', col: '#f59e0b' },
      { id: 'act_lead_auto', dept: 'autoline', name: 'Tổ trưởng Dũng (Dây chuyền)', col: '#10b981' },
      { id: 'act_lead_proc', dept: 'process', name: 'Tổ trưởng Khoa (Gia công)', col: '#a78bfa' }
    ];
    leaderSpecs.forEach(ls => {
      if (activeDepts.has(ls.dept) && !existingIds.has(ls.id)) {
        const p = findPos(ls.dept, 3, 4);
        const lead = createActor(ls.id, ls.name, 'leader', ls.dept, p.x, p.y, ls.col, '#ffffff');
        lead.carrying = 'clipboard';
        state.actors.push(lead);
        existingIds.add(ls.id);
      }
    });

    // 3. Mỗi máy đã mở có 1 Thợ đứng máy đại diện trực quan trên sàn 2.5D!
    (state.machines || []).filter(m => m.owned).forEach((m, idx) => {
      const actId = `act_op_${m.id}`;
      if (!existingIds.has(actId)) {
        const b = blocks.find(x => x.id === m.id);
        const p = b ? findStandSpotForBlock(b, state) : { x: 4, y: 4 };
        const dept = state.departments[m.deptId];
        const fun = FUN_NAMES[idx % FUN_NAMES.length];
        const op = createActor(actId, `${fun} (${m.code})`, 'operator', m.deptId, p.x, p.y, dept ? dept.zoneColor : '#3b82f6', '#38bdf8', m.id);
        state.actors.push(op);
        existingIds.add(actId);
      }
    });

    // 4. Nhân viên Bộ phận Vận chuyển (nếu đã lập từ Cấp 2!)
    const trCount = Math.min(4, state.transportWorkers || 0);
    for (let i = 0; i < trCount; i++) {
      const trId = `act_tr_${i + 1}`;
      if (!existingIds.has(trId)) {
        const p = findPos('cut_wh', 3 + i, 2.5);
        const name = i === 0 ? 'Trưởng Vận chuyển Phúc' : `Thợ Đẩy hàng #${i + 1}`;
        const tr = createActor(trId, name, 'transport', 'cut_wh', p.x, p.y, '#8b5cf6', '#fde047');
        tr.carrying = (state.forkliftCount || 0) > i ? 'forklift' : 'wip';
        state.actors.push(tr);
        existingIds.add(trId);
      }
    }

    // 5. Khách hàng ghé Văn phòng kính duyệt mẫu / thanh toán / xem hàng
    if (!existingIds.has('act_cust_1')) {
      const p = getOfficeDeskPos(officeBlock, 'visitor_design');
      const cust = createActor('act_cust_1', 'Khách quen (Duyệt bài)', 'customer', 'office', p.x, p.y, '#6366f1', '#e2e8f0');
      cust.carrying = 'proof';
      state.actors.push(cust);
    }
  }

  function onWorkerHired(state, deptId) {
    syncActorsWithFactory(state);
    const deptOps = (state.actors || []).filter(a => a.deptId === deptId);
    if (deptOps.length) {
      const target = deptOps[deptOps.length - 1];
      say(target, 'Em vừa nhận ca, sẵn sàng đứng máy!', 3600);
      showEmote(target, '✨', 3000);
    }
  }

  // Khi Engine phát sinh tác vụ đẩy hàng thật giữa 2 khâu -> điều ngay nhân vật tương ứng chạy đi chở!
  function dispatchVisualCarry(state, task) {
    if (!state || !Array.isArray(state.actors)) return;
    const blocks = window.HTEngine.getLayoutBlocks(state);
    let carrier = null;
    if (task.carrierSource === 'transport_team') {
      const trs = state.actors.filter(a => a.role === 'transport');
      carrier = trs.find(a => !a.isManualTarget) || trs[0];
    } else if (task.carrierSource === 'manager') {
      carrier = state.actors.find(a => a.role === 'manager');
    } else if (task.pulledMachineId) {
      carrier = state.actors.find(a => a.machineId === task.pulledMachineId);
    }
    if (!carrier) carrier = state.actors.find(a => a.role === 'operator');
    if (!carrier) return;

    const useForklift = carrier.role === 'transport' && (state.forkliftCount || 0) > 0;
    // Phân loại hình dạng kiện hàng thật theo khâu (cuộn giấy trắng / chồng bán thành phẩm màu / thùng carton nâu)
    let cargoShape = 'wip';
    if (task.fromDept === 'cut_wh' || task.fromBlockId?.startsWith('rack_p') || task.kind === 'paper') cargoShape = 'paper';
    else if (task.toDept === 'packing' || task.fromDept === 'packing' || task.toBlockId?.startsWith('rack_f') || task.crates >= 2) cargoShape = 'box';
    carrier.carrying = useForklift ? 'forklift' : cargoShape;
    carrier.carryShape = cargoShape;
    carrier.activity = 'walk';
    carrier.taskText = `Đang bê ${task.crates} kiện (${cargoShape === 'paper' ? 'cuộn giấy' : (cargoShape === 'box' ? 'thùng thành phẩm' : 'bán thành phẩm')}) lệnh ${task.orderId}`;
    setActorDestination(carrier, task.toX, task.toY + 0.35, state, blocks);
    if (Math.random() < 0.45 && state.showBubbles) {
      const D = window.HTData.DIALOGUES;
      say(carrier, pick(cargoShape === 'paper' ? D.carry_paper : (cargoShape === 'box' ? D.carry_box : D.carry_wip)), 3600);
    }
  }

  // Trả về nhân vật tương ứng với Vai người chơi đang cầm (dùng cho Camera Mode "Theo tôi")
  function getPlayerRoleActor(state) {
    if (!state || !Array.isArray(state.actors) || state.actors.length === 0) return null;
    if (state.role === 'manager') return state.actors.find(a => a.role === 'manager') || state.actors[0];
    if (state.role === 'operator') {
      return state.actors.find(a => a.machineId === state.operatorMachineId)
        || state.actors.find(a => a.role === 'operator') || state.actors[0];
    }
    if (state.role === 'logistics') {
      return state.actors.find(a => a.role === 'transport')
        || state.actors.find(a => a.id === 'act_lead_pack' || a.id === 'act_lead_cut') || state.actors[0];
    }
    if (state.role === 'leader') {
      return state.actors.find(a => a.role === 'leader' && (!state.selectedDeptId || a.deptId === state.selectedDeptId))
        || state.actors.find(a => a.role === 'leader') || state.actors[0];
    }
    return state.actors[0];
  }

  function triggerDialogue(a, b) {
    const D = window.HTData.DIALOGUES;
    let pool = D.idle_chat;
    if (a.role === 'designer' || b.role === 'designer') {
      pool = [
        ['File in đơn này đã tách màu CMYK chuẩn rồi nhé!', 'Ok, để mình cho xuống máy ra kẽm ngay!'],
        ['Anh xem mẫu bìa vở mới chỉnh lại nét chữ sáng hơn nè.', 'Đẹp quá, duyệt in bản mẫu luôn đi em!'],
        ['Đơn khách gấp này đã kiểm tra tràn lề 3mm rồi nha.', 'Tuyệt vời, cho chạy máy liền cho kịp chuyến!']
      ];
    } else if (a.role === 'accountant' || b.role === 'accountant') {
      pool = [
        ['Em vừa đối chiếu xong phiếu giao, chuẩn bị xuất hóa đơn nhé!', 'Cảm ơn Thu Hà, báo khách chuyển khoản sớm giúp anh.'],
        ['Khách trả chậm kỳ trước đã báo lịch thanh toán trong 2 ngày tới.', 'Tốt quá, quỹ xưởng sẽ thoải mái nhập thêm giấy!'],
        ['Chi phí giấy lô này đã khớp với báo giá rồi sếp ơi.', 'Chuẩn chỉnh, cập nhật vào sổ quỹ nhé em!']
      ];
    } else if ((a.role === 'manager' && b.role === 'customer') || (b.role === 'manager' && a.role === 'customer')) {
      pool = D.manager_customer;
    } else if ((a.role === 'leader' && b.role === 'operator') || (b.role === 'leader' && a.role === 'operator')) {
      pool = D.leader_operator;
    }
    const pair = pick(pool);
    const now = Date.now();
    a.bubble = { text: pair[0], expiresAt: now + 4200, startedAt: now };
    a.lastSpeech = pair[0];
    b.pendingReply = { text: pair[1], showAt: now + 1700, expiresAt: now + 5800 };
    a.facing = b.x >= a.x ? 1 : -1;
    b.facing = a.x >= b.x ? 1 : -1;
  }

  function pickNextDestination(actor, state, blocks) {
    const gates = (state.layout && state.layout.gates) || { in: { wall: 'top', pos: 5 }, out: { wall: 'left', pos: 8 } };
    const gateInAnchor = window.HTEngine.getGateAnchorTile(gates.in, state.layout.cols, state.layout.rows);
    const gateOutAnchor = window.HTEngine.getGateAnchorTile(gates.out, state.layout.cols, state.layout.rows);
    const off = blocks.find(b => b.kind === 'office');
    const racksPaper = blocks.filter(b => b.kind === 'rack_paper');
    const racksFin = blocks.filter(b => b.kind === 'rack_finished');
    const D = window.HTData.DIALOGUES;

    // 0a. Nhân sự Thiết kế trong Văn phòng kính
    if (actor.role === 'designer') {
      const ord = state.incomingOrders[0] || state.activeOrders[0];
      actor.carrying = 'proof';
      actor.activity = 'operate';
      actor.taskText = ord
        ? `Duyệt file in & tách màu đơn ${ord.id} (${ord.productName})`
        : (state.ownBrand && state.ownBrand.hasDesign ? `Chăm chút mẫu bìa "${state.ownBrand.designName}"` : 'Chuẩn bị file mẫu & kẽm in cho đơn mới');
      return getOfficeDeskPos(off, 'design');
    }

    // 0b. Nhân sự Kế toán trong Văn phòng kính
    if (actor.role === 'accountant') {
      const recCount = (state.pendingReceivables || []).length;
      const doneCount = state.dailyStats ? state.dailyStats.ordersCompleted : 0;
      actor.carrying = 'clipboard';
      actor.activity = 'operate';
      actor.taskText = recCount > 0
        ? `Theo dõi ${recCount} công nợ khách trả chậm & xuất hóa đơn`
        : (doneCount > 0 ? `Chốt doanh thu ${doneCount} đơn giao hôm nay & sổ quỹ` : 'Kiểm tra sổ quỹ, định mức giấy & bảng lương ca');
      return getOfficeDeskPos(off, 'accounting');
    }

    // 1. Khách quen (vào thẳng Văn phòng kính gặp Thiết kế / Kế toán / Quản lý hoặc ra Cổng Xuất xem bốc hàng)
    if (actor.role === 'customer') {
      const outTruck = (state.vehicles || []).find(v => v.kind === 'out');
      const latestOrder = state.incomingOrders[0] || state.activeOrders[0];
      if (latestOrder) actor.name = `${latestOrder.customerName}`;
      if (outTruck && Math.random() < 0.4) {
        actor.carrying = 'proof';
        actor.activity = 'inspect';
        actor.taskText = `Xem bốc hàng lên ${outTruck.label} tại Cổng Xuất`;
        return { x: gateOutAnchor.gx, y: gateOutAnchor.gy };
      }
      if (off && Math.random() < 0.8) {
        const roll = Math.random();
        if (roll < 0.45) {
          actor.carrying = 'proof';
          actor.activity = 'inspect';
          actor.taskText = 'Vào bàn Thiết kế duyệt file màu & mẫu bìa';
          return getOfficeDeskPos(off, 'visitor_design');
        } else if (roll < 0.78) {
          actor.carrying = 'clipboard';
          actor.activity = 'inspect';
          actor.taskText = 'Vào bàn Kế toán đối chiếu hóa đơn & thanh toán';
          return getOfficeDeskPos(off, 'visitor_accounting');
        } else {
          actor.carrying = 'proof';
          actor.activity = 'inspect';
          actor.taskText = 'Vào bàn Quản lý chốt lịch giao hàng';
          return getOfficeDeskPos(off, 'visitor_manager');
        }
      }
      actor.carrying = null;
      actor.taskText = 'Tham quan dây chuyền sản xuất';
      const anyRun = blocks.find(b => b.machine && b.machine.status === 'running') || blocks[0];
      return anyRun ? findStandSpotForBlock(anyRun, state) : { x: 2, y: 3 };
    }

    // 2. Nhân viên Bộ phận Vận chuyển
    if (actor.role === 'transport') {
      const useFork = (state.forkliftCount || 0) > 0;
      const inTruck = (state.vehicles || []).find(v => v.kind === 'in' && v.state === 'loading');
      if (inTruck) {
        actor.carrying = useFork ? 'forklift' : 'paper';
        actor.carryShape = 'paper';
        actor.activity = 'operate';
        actor.taskText = 'Dỡ cuộn giấy trắng từ Xe tải tại Cổng Nhập vào kho';
        if (Math.random() < 0.35) say(actor, pick(D.carry_paper));
        return { x: gateInAnchor.gx, y: gateInAnchor.gy };
      }
      const outTruck = (state.vehicles || []).find(v => v.kind === 'out' && (v.state === 'loading' || v.state === 'arriving'));
      if (outTruck) {
        actor.carrying = useFork ? 'forklift' : 'box';
        actor.carryShape = 'box';
        actor.activity = 'operate';
        actor.taskText = 'Bê thùng carton thành phẩm ra Cổng Xuất bốc lên xe';
        if (Math.random() < 0.35) say(actor, pick(D.carry_box));
        return { x: gateOutAnchor.gx, y: gateOutAnchor.gy };
      }
      const target = pick([...racksPaper, ...racksFin, ...blocks.filter(b => b.machine && b.machine.status === 'running')]);
      actor.carrying = useFork ? 'forklift' : null;
      actor.activity = 'walk';
      actor.taskText = target ? `Tuần chuyển hàng qua ${target.code}` : 'Trực xe đẩy tại kho';
      return target ? findStandSpotForBlock(target, state) : { x: 3, y: 3 };
    }

    // 3. Quản lý Xưởng (luân phiên ngồi bàn điều độ trong Văn phòng kính và đi tuần xử lý máy nghẽn)
    if (actor.role === 'manager') {
      actor.carrying = 'clipboard';
      const urgent = blocks.find(b => b.machine && (b.machine.status === 'broken' || b.machine.status === 'waiting_report' || b.machine.status === 'blocked_out'));
      if (urgent) {
        actor.activity = 'inspect';
        actor.taskText = `Kiểm tra tháo gỡ điểm nghẽn tại ${urgent.code}`;
        return findStandSpotForBlock(urgent, state);
      }
      if (off && Math.random() < 0.45) {
        actor.activity = 'operate';
        actor.taskText = 'Ngồi bàn điều độ trong Văn phòng kính sắp lịch đơn';
        return getOfficeDeskPos(off, 'manager');
      }
      const running = blocks.filter(b => b.machine && b.machine.status === 'running');
      const target = (running.length && Math.random() < 0.65) ? pick(running) : pick(blocks);
      actor.activity = 'inspect';
      actor.taskText = target ? `Đi tuần giám sát ${target.code}` : 'Điều phối lịch tại Văn phòng kính';
      return target ? findStandSpotForBlock(target, state) : getOfficeDeskPos(off, 'manager');
    }

    // 4. Tổ trưởng (thỉnh thoảng vào Văn phòng kính trao đổi với Thiết kế / Kế toán / Quản lý)
    if (actor.role === 'leader') {
      const ownBlocks = blocks.filter(b => b.deptId === actor.deptId);
      const alertB = ownBlocks.find(b => b.machine && (b.machine.status === 'broken' || b.machine.status === 'waiting_report'));
      if (alertB) {
        actor.carrying = alertB.machine.status === 'broken' ? 'wrench' : 'clipboard';
        actor.activity = alertB.machine.status === 'broken' ? 'repair' : 'inspect';
        actor.taskText = `Xử lý tại ${alertB.code}`;
        return findStandSpotForBlock(alertB, state);
      }
      if (off && Math.random() < 0.24) {
        const desk = actor.deptId === 'press' ? 'visitor_design' : (actor.deptId === 'packing' ? 'visitor_accounting' : 'visitor_manager');
        actor.carrying = desk === 'visitor_design' ? 'proof' : 'clipboard';
        actor.activity = 'inspect';
        actor.taskText = desk === 'visitor_design'
          ? 'Vào Văn phòng kính trao đổi file in với Thiết kế'
          : (desk === 'visitor_accounting' ? 'Vào Văn phòng kính gửi phiếu giao cho Kế toán' : 'Vào Văn phòng kính báo tiến độ cho Quản lý');
        return getOfficeDeskPos(off, desk);
      }
      actor.carrying = 'clipboard';
      const b = ownBlocks.length ? pick(ownBlocks) : pick(blocks);
      actor.activity = 'inspect';
      actor.taskText = b ? `Kiểm tra chất lượng & nhân sự tại ${b.code}` : 'Trực điều phối tổ';
      return b ? findStandSpotForBlock(b, state) : { x: 4, y: 4 };
    }

    // 5. Thợ đứng máy cụ thể
    const myBlock = actor.machineId ? blocks.find(b => b.id === actor.machineId) : blocks.find(b => b.deptId === actor.deptId && b.machine);
    if (myBlock && myBlock.machine) {
      const m = myBlock.machine;
      if (m.status === 'broken' || m.status === 'cleaning') {
        actor.carrying = 'wrench';
        actor.activity = 'repair';
        actor.taskText = m.status === 'cleaning' ? `Đang lau vệ sinh lô mực ${m.code}` : `Đang sửa ${m.code}`;
        return findStandSpotForBlock(myBlock, state);
      }
      if (m.status === 'setup') {
        actor.carrying = null;
        actor.activity = 'operate';
        actor.taskText = `Đang canh máy ${m.code} cho lệnh ${m.currentOrderId || ''}`;
        if (Math.random() < 0.3 && state.showBubbles) say(actor, pick(D.setup));
        return findStandSpotForBlock(myBlock, state);
      }
      if (m.status === 'waiting_report') {
        actor.carrying = 'clipboard';
        actor.activity = 'inspect';
        actor.taskText = `Chờ báo số hoàn thành lệnh ${m.currentOrderId || ''} tại ${m.code}`;
        if (Math.random() < 0.35 && state.showBubbles) {
          say(actor, pick(state.reportMode === 'digital' ? D.report_digital : D.report_paper));
        }
        return findStandSpotForBlock(myBlock, state);
      }
      if (m.status === 'blocked_out') {
        actor.carrying = null;
        actor.activity = 'inspect';
        actor.taskText = `${m.code} tạm dừng vì đầy hàng cạnh máy!`;
        if (Math.random() < 0.45 && state.showBubbles) say(actor, pick(D.blocked_out));
        return findStandSpotForBlock(myBlock, state);
      }
      if (m.status === 'running') {
        if (Math.random() < 0.78) {
          actor.carrying = null;
          actor.activity = 'operate';
          actor.taskText = `Đứng chạy ${m.code} · Lệnh ${m.currentOrderId || ''} (${m.stagePct || 0}%)`;
          if (Math.random() < 0.22 && state.showBubbles) say(actor, pick(D.running));
          return findStandSpotForBlock(myBlock, state);
        }
        // Thỉnh thoảng ghé kệ giấy lấy cuộn giấy
        if (racksPaper.length) {
          const rp = pick(racksPaper);
          actor.carrying = 'paper';
          actor.carryShape = 'paper';
          actor.activity = 'walk';
          actor.taskText = `Sang ${rp.code} bê cuộn giấy cấp cho ${m.code}`;
          return findStandSpotForBlock(rp, state);
        }
      }
      actor.carrying = null;
      actor.activity = 'idle';
      actor.taskText = `Trực sẵn sàng tại ${m.code}`;
      return findStandSpotForBlock(myBlock, state);
    }

    return { x: 3, y: 3 };
  }

  function tick(state, minutesDelta) {
    if (!state) return;
    if (!Array.isArray(state.actors) || state.actors.length === 0) initActors(state);

    const blocks = window.HTEngine.getLayoutBlocks(state);
    const officeBlock = blocks.find(b => b.kind === 'office');
    const walkSet = new Set((state.layout && state.layout.walkways) || []);
    const now = Date.now();
    // Hàng tràn lối đi làm mọi người bước chậm lại rõ rệt!
    const clutterMult = Math.max(0.48, 1 - Math.min(0.52, (state.aisleOverflowCrates || 0) * 0.1));
    const stepBase = Math.max(0.02, minutesDelta * 0.15 * clutterMult);

    state.actors.forEach(a => {
      if (a.pendingReply && now >= a.pendingReply.showAt) {
        say(a, a.pendingReply.text, a.pendingReply.expiresAt - now);
        a.pendingReply = null;
      }
      if (a.bubble && now > a.bubble.expiresAt) a.bubble = null;
      if (a.emote && now > a.emote.expiresAt) a.emote = null;

      // Thiết kế & Kế toán luôn bám đúng vị trí bàn khi Văn phòng kính bị dời hoặc đổi cỡ!
      if ((a.role === 'designer' || a.role === 'accountant') && officeBlock) {
        const dp = getOfficeDeskPos(officeBlock, a.officeDesk);
        if (Math.hypot(dp.x - a.x, dp.y - a.y) > 0.35) {
          a.tx = dp.x; a.ty = dp.y; a.path = [{ x: dp.x, y: dp.y }];
        }
      }

      let curTargetX = a.tx;
      let curTargetY = a.ty;
      if (Array.isArray(a.path) && a.path.length > 0) {
        curTargetX = a.path[0].x;
        curTargetY = a.path[0].y;
      }

      const dx = curTargetX - a.x;
      const dy = curTargetY - a.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.08) {
        const onWalkway = walkSet.has(`${Math.floor(a.x)},${Math.floor(a.y)}`);
        const walkSpeedMult = onWalkway ? 1.35 : 0.85; // Đi trên lối đi vàng nhanh hơn hẳn!
        const isHeavyCarry = (a.carrying === 'paper' || a.carrying === 'wip' || a.carrying === 'box');
        const loadSpeed = a.carrying === 'forklift' ? 1.35 : (isHeavyCarry ? 0.80 : 1.0);
        const move = Math.min(dist, stepBase * ((a.speed || 0.05) / 0.05) * walkSpeedMult * loadSpeed);
        a.x += (dx / dist) * move;
        a.y += (dy / dist) * move;
        if (Math.abs(dx - dy) > 0.01) a.facing = (dx - dy) >= 0 ? 1 : -1;
      } else if (Array.isArray(a.path) && a.path.length > 1) {
        a.path.shift();
      } else {
        a.path = [];
        if (a.isManualTarget) {
          a.isManualTarget = false;
          if (a.targetMachineId && (a.role === 'manager' || a.role === 'leader')) {
            window.HTEngine.dispatch('BOOST_MACHINE_TEMP', { machineId: a.targetMachineId });
            say(a, 'Anh em cố lên, tăng tốc +20% ca này nhé!');
            showEmote(a, '🔥', 3000);
            a.targetMachineId = null;
          }
          a.waitTimer = 24;
        } else {
          a.waitTimer -= minutesDelta;
          if (a.waitTimer <= 0) {
            if ((state.aisleOverflowCrates || 0) >= 2 && Math.random() < 0.15 && state.showBubbles) {
              say(a, pick(window.HTData.DIALOGUES.aisle_clutter));
            }
            const next = pickNextDestination(a, state, blocks);
            setActorDestination(a, next.x, next.y, state, blocks);
            a.waitTimer = (a.activity === 'operate') ? (16 + Math.random() * 20) : (10 + Math.random() * 16);
          }
        }
      }
    });

    // Trò chuyện tự nhiên giữa 2 người gần nhau
    chatCooldown -= minutesDelta;
    if (chatCooldown <= 0 && state.showBubbles) {
      chatCooldown = 12 + Math.random() * 14;
      const list = state.actors;
      const startIdx = Math.floor(Math.random() * list.length);
      for (let k = 0; k < list.length; k++) {
        const i = (startIdx + k) % list.length;
        if (list[i].bubble) continue;
        for (let j = 0; j < list.length; j++) {
          if (i === j || list[j].bubble) continue;
          if (Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) < 2.6) {
            triggerDialogue(list[i], list[j]);
            k = list.length;
            break;
          }
        }
      }
    }
  }

  function renameActor(state, actorId, newName) {
    const a = (state.actors || []).find(x => x.id === actorId);
    if (!a || !newName || !newName.trim()) return false;
    a.name = newName.trim();
    window.HTEngine.saveGame();
    return true;
  }

  function commandActorTo(state, actorId, gx, gy, targetMachineId = null) {
    const a = (state.actors || []).find(x => x.id === actorId);
    if (!a) return false;
    const blocks = window.HTEngine.getLayoutBlocks(state);
    setActorDestination(a, gx, gy, state, blocks);
    a.isManualTarget = true;
    a.targetMachineId = targetMachineId;
    a.taskText = targetMachineId ? 'Đang đi tới thúc tiến độ máy...' : `Di chuyển tới ô (${Math.round(gx)}, ${Math.round(gy)})`;
    say(a, targetMachineId ? 'Tôi xuống kiểm tra máy ngay!' : 'Đang đi tới vị trí đó!');
    showEmote(a, '🏃', 2000);
    return true;
  }

  // "Vào vị trí này": chuyển ngay vai người chơi sang nhân vật đang chọn & khóa camera đi theo!
  function assumeActorRole(state, actorId) {
    const a = (state.actors || []).find(x => x.id === actorId);
    if (!a) return { ok: false };
    if (a.role === 'manager' || a.role === 'customer' || a.role === 'designer' || a.role === 'accountant') {
      window.HTEngine.dispatch('SET_ROLE', { role: 'manager' });
    } else if (a.role === 'leader') {
      state.selectedDeptId = a.deptId;
      window.HTEngine.dispatch('SET_ROLE', { role: 'leader' });
    } else if (a.role === 'transport') {
      window.HTEngine.dispatch('SET_ROLE', { role: 'logistics' });
    } else if (a.role === 'operator') {
      window.HTEngine.dispatch('SET_ROLE', { role: 'operator', machineId: a.machineId });
    }
    say(a, 'Rõ! Tôi đang trực tiếp điều hành vị trí này!');
    showEmote(a, '⭐', 2800);
    return { ok: true, actor: a };
  }

  function interactActor(state, actorId, actionType) {
    const a = (state.actors || []).find(x => x.id === actorId);
    if (!a) return { ok: false };
    if (actionType === 'ask_progress') {
      say(a, a.taskText + ' — tiến độ vẫn bám sát lịch!');
      showEmote(a, '💬', 2400);
      return { ok: true, msg: `${a.name}: "${a.taskText}"` };
    }
    if (actionType === 'motivate') {
      const d = state.departments[a.deptId];
      if (d) d.moraleBoostLeft = Math.max(d.moraleBoostLeft || 0, 60);
      say(a, 'Cảm ơn sếp động viên! Tinh thần anh em tăng vọt!');
      showEmote(a, '❤️', 2800);
      window.HTEngine.pushFx(a.x, a.y, '😊 +15% Tinh thần 1h', '#34d399', 28);
      return { ok: true, msg: `Đã động viên ${a.name} (+15% tốc độ khu trong 1 giờ)!` };
    }
    if (actionType === 'approve_proof') {
      state.reputation = Math.min(100, state.reputation + 1);
      say(a, 'Màu bản in thử chuẩn lắm, cứ thế sản xuất nhé!');
      showEmote(a, '✨', 2800);
      window.HTEngine.pushFx(a.x, a.y, '⭐ +1 Uy tín', '#fbbf24', 28);
      return { ok: true, msg: 'Đã duyệt mẫu in thử với Khách quen (+1 Uy tín)!' };
    }
    return { ok: false };
  }

  return {
    initActors,
    syncActorsWithFactory,
    onWorkerHired,
    dispatchVisualCarry,
    getPlayerRoleActor,
    tick,
    say,
    showEmote,
    renameActor,
    commandActorTo,
    assumeActorRole,
    interactActor
  };
})();
