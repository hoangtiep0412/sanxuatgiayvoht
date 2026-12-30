/**
 * Bộ máy mô phỏng nhà máy in PrintMaster 2.5D × Vào Ca Xưởng In v5.3 (HTEngine)
 * Kiến trúc trung tâm: mọi thao tác đều đi qua dispatch(type, payload), chạy trên state S.
 * Tích hợp đầy đủ tất cả cơ chế đã chọn:
 * - Thời gian chuẩn v5.3: 7:00–11:00 & 13:00–17:00 (8 giờ/ngày = 480 phút làm việc), 4 ngày/tháng, 12 tháng/năm, tốc độ 0/1x/2x/5x
 * - 6 Cấp xưởng + 5 Bài thi lên cấp (1–3 sao) + Hướng dẫn 8 bước Cấp 1 + Cấp 6 Thương hiệu Vở nhà mình
 * - 4 Vai chơi: người chơi cầm 1 vai, 3 vai còn lại AI tự động điều hành thông minh
 * - Vai Thợ máy: đứng 1 máy, 3 tốc độ (Chậm 75%/0.6% hỏng · Vừa 100%/1.3% hỏng · Nhanh 130%/4.5% hỏng), máy bẩn dần & vệ sinh 4 phút
 * - Vận chuyển nội bộ thật: kiện hàng không tự nhảy — phải có người/xe nâng chở giữa kho, máy và xe tải;
 *   cạnh máy đầy hàng đầu ra thì máy tạm dừng chờ dọn; kho đầy tràn ra lối đi làm chậm bước chân
 * - Ghép chuyến xe tải thông minh: Xe 4 kiện / 12 kiện / thuê ngoài gom tối đa 4 đơn/chuyến, giao nơi gần trước (+10p/điểm),
 *   đơn chỉ hoàn tất khi xe tới tay khách (khách Trả chậm 2 ngày sau mới chuyển tiền)
 * - Chất lượng & rủi ro khách trả hàng (>2% hỏng có xác suất bị trả hàng, mất 30% tiền & trừ uy tín)
 * - Chạy thử đối chiếu 2 ngày (Sổ tay vs Chạm báo) ngay trên bản sao của chính xưởng đang chơi
 * - 13 Thành tích, Tổng kết 12 tháng, Gom nợ khi âm vốn 2 ngày, Sơ đồ tự nhường chỗ & Mã chuỗi lưu xưởng mang sang điện thoại khác
 */

window.HTEngine = (() => {
  const SAVE_KEY = 'printmaster_25d_save_v53';
  const CUSTOM_NAMES_KEY = 'printmaster_custom_names_v1';

  const MORNING_START = 7 * 60;  // 07:00 (420)
  const MORNING_END = 11 * 60;   // 11:00 (660)
  const AFTERNOON_START = 13 * 60; // 13:00 (780)
  const DAY_END = 17 * 60;       // 17:00 (1020)

  let state = null;
  let listeners = [];
  let orderSeq = 5301;
  let msgSeq = 1;
  let loanSeq = 1;
  let cargoSeq = 1;
  let fxEvents = [];
  let lastTickNotifyAt = 0;
  let silentSim = false; // Bật khi chạy mô phỏng đối chiếu 2 ngày trên bản sao để không phát âm thanh/lưu đè

  const Snd = () => silentSim
    ? { playTap(){}, playRadio(){}, playNewOrder(){}, playSuccess(){}, playLate(){}, playWarn(){}, tickHum(){} }
    : (window.HTSound || { playTap(){}, playRadio(){}, playNewOrder(){}, playSuccess(){}, playLate(){}, playWarn(){}, tickHum(){} });

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function formatMoney(v) {
    const abs = Math.abs(Math.round(v));
    const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (v < 0 ? '-' : '') + s + ' đ';
  }

  function formatMoneyShort(v) {
    const abs = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2) + ' tỷ';
    if (abs >= 1e6) return sign + (abs / 1e6).toFixed(1).replace(/\.0$/, '') + ' tr';
    if (abs >= 1e3) return sign + Math.round(abs / 1e3) + 'k';
    return sign + Math.round(abs) + ' đ';
  }

  function formatClock(minutes) {
    const h = Math.floor(minutes / 60);
    const m = Math.floor(minutes % 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  // Đổi thời điểm (day, minute) thành tổng phút làm việc liên tục (480 phút/ngày) để tính hạn giao chính xác
  function toWorkMinutes(day, minute) {
    let mInDay = 0;
    if (minute <= MORNING_START) mInDay = 0;
    else if (minute <= MORNING_END) mInDay = minute - MORNING_START;
    else if (minute <= AFTERNOON_START) mInDay = 240;
    else mInDay = 240 + Math.min(240, minute - AFTERNOON_START);
    return (day - 1) * 480 + mInDay;
  }

  function addWorkMinutes(day, minute, addMin) {
    const total = Math.max(0, toWorkMinutes(day, minute) + addMin);
    const outDay = Math.floor(total / 480) + 1;
    const rem = total % 480;
    const outMin = rem < 240 ? (MORNING_START + rem) : (AFTERNOON_START + (rem - 240));
    return { day: outDay, minute: outMin, totalWorkMin: total };
  }

  function pushFx(gx, gy, text, color = '#34d399', z = 26) {
    if (silentSim) return;
    fxEvents.push({ gx, gy, z, text, color, createdAt: performance.now(), duration: 2100 });
    if (fxEvents.length > 30) fxEvents.shift();
  }

  function getFxEvents() {
    const now = performance.now();
    if (fxEvents.length) fxEvents = fxEvents.filter(e => now - e.createdAt < e.duration);
    return fxEvents;
  }

  function pushBlockFx(blockId, text, color = '#34d399', s = state) {
    if (silentSim || !s) return;
    const b = getLayoutBlocks(s).find(x => x.id === blockId);
    if (b) pushFx(b.x + b.w / 2, b.y + b.h / 2, text, color, (b.height3d || 24) + 12);
  }

  // ===== TUỲ CHỈNH TÊN CỤC BỘ =====
  function getCustomNames() {
    try {
      const raw = localStorage.getItem(CUSTOM_NAMES_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { factoryName: '', leaders: {}, customers: [] };
  }

  function applyCustomNamesToState(s) {
    if (!s || !s.departments) return;
    const cn = getCustomNames();
    window.HTData.DEPARTMENTS_INIT.forEach(def => {
      if (s.departments[def.id]) {
        const custom = cn.leaders && cn.leaders[def.id] ? cn.leaders[def.id].trim() : '';
        s.departments[def.id].leaderTitle = custom || def.leaderTitle;
      }
    });
  }

  function saveCustomNames(payload) {
    try { localStorage.setItem(CUSTOM_NAMES_KEY, JSON.stringify(payload)); } catch (e) {}
    if (state) { applyCustomNamesToState(state); saveGame(); notify(); }
  }

  function resetCustomNames() {
    try { localStorage.removeItem(CUSTOM_NAMES_KEY); } catch (e) {}
    if (state) { applyCustomNamesToState(state); saveGame(); notify(); }
  }

  function getLevelSpec(lvl = (state ? state.level : 1)) {
    return window.HTData.LEVELS.find(x => x.level === lvl) || window.HTData.LEVELS[0];
  }

  function getSeason(s = state) {
    return window.HTData.SEASONS[((s ? s.month : 5) - 1) % 12];
  }

  // ===== MỤC TIÊU THÁNG (Tăng dần theo tháng trước & luân phiên Chờ báo số <30p vs Hàng hỏng <1,6%) =====
  function createMonthlyGoals(s, month, prevStats = null) {
    const lvlSpec = getLevelSpec(s ? s.level : 1);
    const reward = lvlSpec.monthGoalReward || 6000000;
    const baseOrders = Math.max(4, (s ? s.level : 1) * 4);
    const targetOrders = prevStats ? Math.max(baseOrders, Math.round(prevStats.onTimeOrders * 1.12) + 1) : baseOrders;
    const baseRev = (s ? s.level : 1) * 28000000;
    const targetRev = prevStats ? Math.max(baseRev, Math.round((prevStats.revenue * 1.1) / 1000000) * 1000000) : baseRev;
    const useWaitGoal = month % 2 === 1;

    return [
      { id: 'g_ontime', label: `Giao đúng hạn ${targetOrders} đơn trong Tháng ${month}`, target: targetOrders, progress: 0, reward, done: false },
      { id: 'g_rev', label: `Thu tiền hàng đạt ${formatMoneyShort(targetRev)}`, target: targetRev, progress: 0, reward, done: false },
      useWaitGoal
        ? { id: 'g_wait', label: 'Thời gian chờ báo số trung bình dưới 30 phút', target: 30, progress: 0, reward, done: false, isUnderGoal: true, unit: 'phút' }
        : { id: 'g_defect', label: 'Tỉ lệ hàng hỏng trung bình dưới 1,6%', target: 1.6, progress: 0, reward, done: false, isUnderGoal: true, unit: '%' }
    ];
  }

  function createEmptyDailyStats() {
    return {
      revenue: 0, materialCost: 0, wageCost: 0, fixedCost: 0, maintainCost: 0, otherCost: 0, interestCost: 0, nightShiftCost: 0,
      ordersCompleted: 0, ordersOnTime: 0, ordersLate: 0, ordersReturned: 0,
      unitsProduced: 0, defectRateSum: 0, defectSamples: 0,
      waitingReportMinutes: 0, reportCount: 0,
      brandSoldToday: 0, brandRevenueToday: 0
    };
  }

  // ===== TỰ ĐỘNG XẾP MẶT BẰNG THEO DÒNG HÀNG CHẠY + CHỪA LỐI ĐI GIỮA CÁC DÃY =====
  function buildAutoLayoutForState(s) {
    const lvlSpec = getLevelSpec(s.level);
    const extraWorkerRows = Math.floor(Math.max(0, (s.totalWorkers || 6) - lvlSpec.startWorkers) / 5);
    const cols = Math.min(24, Math.max(s.layout ? s.layout.cols : lvlSpec.cols, lvlSpec.cols));
    const rows = Math.min(20, Math.max(s.layout ? s.layout.rows : lvlSpec.rows, lvlSpec.rows + extraWorkerRows));

    const positions = {};
    positions.block_office = { x: 0, y: 0, rot: 0, w: 3, h: 2 };

    // Kệ giấy gần Cổng Nhập (tường trên, bắt đầu từ x=4 cạnh Văn phòng kính 3x2), Kệ TP gần Cổng Xuất
    if (Array.isArray(s.racks)) {
      let pIdx = 0, fIdx = 0, bIdx = 0;
      s.racks.forEach(r => {
        if (r.kind === 'rack_paper') {
          r.x = Math.min(cols - 2, 4 + (pIdx % 3) * 2);
          r.y = Math.floor(pIdx / 3);
          r.w = r.w || 2;
          r.h = r.h || 1;
          r.rot = 0;
          pIdx++;
        } else if (r.kind === 'rack_finished') {
          r.x = Math.min(cols - 2, 1 + (fIdx % 2) * 2);
          r.y = Math.max(6, rows - 2 - Math.floor(fIdx / 2));
          r.w = r.w || 2;
          r.h = r.h || 1;
          r.rot = 0;
          fIdx++;
        } else {
          r.x = Math.min(cols - 1, 5 + bIdx);
          r.y = Math.max(4, rows - 2);
          r.w = r.w || 1;
          r.h = r.h || 1;
          r.rot = 0;
          bIdx++;
        }
      });
    }

    // Đánh dấu ô đã chiếm bởi Văn phòng kính 3x2 và các Kệ kho trước khi xếp máy
    const occupied = new Set();
    for (let ox = 0; ox < 3; ox++) for (let oy = 0; oy < 2; oy++) occupied.add(`${ox},${oy}`);
    (s.racks || []).forEach(r => {
      const rw = r.w || (r.kind === 'rack_buffer' ? 1 : 2);
      const rh = r.h || 1;
      for (let x = r.x; x < r.x + rw; x++) for (let y = r.y; y < r.y + rh; y++) occupied.add(`${x},${y}`);
    });
    const isRectFree = (tx, ty, tw, th) => {
      if (tx < 0 || ty < 0 || tx + tw > cols || ty + th > rows) return false;
      for (let x = tx; x < tx + tw; x++) for (let y = ty; y < ty + th; y++) if (occupied.has(`${x},${y}`)) return false;
      return true;
    };

    // Xếp máy đang sở hữu theo dãy công nghệ, không bao giờ đè lên Kệ kho hoặc Văn phòng!
    const owned = (s.machines || []).filter(m => m.owned);
    const rowOrder = ['cutter', 'plate', 'digital', 'offset_2c', 'offset_4c', 'autoline', 'laminator', 'diecut', 'stitch', 'glue_sew', 'spiral', 'trim', 'pack'];
    owned.sort((a, b) => rowOrder.indexOf(a.type) - rowOrder.indexOf(b.type));

    let curX = 1;
    let curY = 4;
    owned.forEach(m => {
      let placed = null;
      if (curX + m.gridW > cols - 1) { curX = 1; curY += 3; }
      if (isRectFree(curX, curY, m.gridW, m.gridH)) {
        placed = { x: curX, y: curY };
      } else {
        // Quét tìm ô trống gần nhất trên sàn
        outer: for (let ty = 2; ty <= rows - m.gridH; ty++) {
          for (let tx = 0; tx <= cols - m.gridW; tx++) {
            if (isRectFree(tx, ty, m.gridW, m.gridH)) { placed = { x: tx, y: ty }; break outer; }
          }
        }
      }
      if (!placed) placed = { x: Math.max(0, cols - m.gridW), y: Math.max(2, rows - m.gridH) };
      positions[m.id] = { x: placed.x, y: placed.y, rot: 0, w: m.gridW, h: m.gridH };
      for (let x = placed.x; x < placed.x + m.gridW; x++) for (let y = placed.y; y < placed.y + m.gridH; y++) occupied.add(`${x},${y}`);
      curX = placed.x + m.gridW + 1;
      curY = placed.y;
    });

    const walkways = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (occupied.has(`${x},${y}`)) continue;
        if (y === 2 || y === 3 || y === 6 || y === 9 || y === 12 || x === 0) {
          walkways.push(`${x},${y}`);
        }
      }
    }

    const prevGates = (s.layout && s.layout.gates) ? s.layout.gates : {
      in: { wall: 'top', pos: Math.min(cols - 3, 5) },
      out: { wall: 'left', pos: Math.min(rows - 3, Math.max(4, rows - 3)) }
    };
    const clampGatePos = (g) => {
      const wall = ['top', 'bottom', 'left', 'right'].includes(g.wall) ? g.wall : 'top';
      const maxP = (wall === 'top' || wall === 'bottom') ? Math.max(0, cols - 2) : Math.max(0, rows - 2);
      return { wall, pos: clamp(Number(g.pos) || 0, 0, maxP) };
    };

    s.layout = {
      cols,
      rows,
      manualArranged: false,
      positions: { ...(s.layout ? s.layout.positions : {}), ...positions },
      walkways,
      efficiency: 105,
      avgDist: 4.2,
      walkwayBonus: 8,
      gates: {
        in: clampGatePos(prevGates.in || { wall: 'top', pos: 5 }),
        out: clampGatePos(prevGates.out || { wall: 'left', pos: Math.max(4, rows - 3) })
      }
    };
    computeLayoutEfficiency(s);
  }

  function createInitialRacks(level) {
    const racks = [
      { id: 'rack_p1', kind: 'rack_paper', code: 'KHO-GIẤY 1', name: 'Ô Kho Giấy #1', deptId: 'cut_wh', x: 3, y: 0, w: 2, h: 1, rot: 0, baseCrates: 2, storedCrates: 2 },
      { id: 'rack_p2', kind: 'rack_paper', code: 'KHO-GIẤY 2', name: 'Ô Kho Giấy #2', deptId: 'cut_wh', x: 5, y: 0, w: 2, h: 1, rot: 0, baseCrates: 2, storedCrates: 1 },
      { id: 'rack_f1', kind: 'rack_finished', code: 'KHO-TP 1', name: 'Ô Kho Thành Phẩm #1', deptId: 'packing', x: 1, y: 7, w: 2, h: 1, rot: 0, baseCrates: 8, storedCrates: 0 },
      { id: 'rack_b1', kind: 'rack_buffer', code: 'KỆ-LẺ 1', name: 'Kệ Lẻ Bán Thành Phẩm #1', deptId: 'finish', x: 5, y: 7, w: 1, h: 1, rot: 0, baseCrates: 2, storedCrates: 0, refundable: true }
    ];
    if (level >= 3) {
      racks.push({ id: 'rack_p3', kind: 'rack_paper', code: 'KHO-GIẤY 3', name: 'Ô Kho Giấy #3', deptId: 'cut_wh', x: 7, y: 0, w: 2, h: 1, rot: 0, baseCrates: 2, storedCrates: 2 });
      racks.push({ id: 'rack_f2', kind: 'rack_finished', code: 'KHO-TP 2', name: 'Ô Kho Thành Phẩm #2', deptId: 'packing', x: 3, y: 7, w: 2, h: 1, rot: 0, baseCrates: 8, storedCrates: 0 });
    }
    if (level >= 5) {
      racks.push({ id: 'rack_p4', kind: 'rack_paper', code: 'KHO-GIẤY 4', name: 'Ô Kho Giấy #4', deptId: 'cut_wh', x: 9, y: 0, w: 2, h: 1, rot: 0, baseCrates: 2, storedCrates: 1 });
    }
    return racks;
  }

  function createInitialState(startLevel = 1) {
    const D = window.HTData;
    const lvl = clamp(Number(startLevel) || 1, 1, 6);
    const lvlSpec = getLevelSpec(lvl);

    const departments = {};
    D.DEPARTMENTS_INIT.forEach(d => {
      departments[d.id] = {
        ...d,
        skillTier: lvl >= 5 ? 1 : 0,
        producedToday: 0,
        wasteToday: 0
      };
    });

    const unlockedSet = new Set();
    D.LEVELS.filter(x => x.level <= lvl).forEach(x => x.unlockMachines.forEach(id => unlockedSet.add(id)));

    const machines = D.MACHINE_CATALOG.map(m => {
      const owned = unlockedSet.has(m.id);
      return {
        ...m,
        owned,
        tier: 1, // Bậc máy 1..4 (+35%/bậc)
        assignedWorkers: owned ? m.workersNeeded : 0,
        health: 100,
        dirtiness: 0, // 0..100 (tăng khi người chơi tự đứng vai Thợ máy)
        cleaningLeft: 0,
        stopLeft: 0,
        slowLeft: 0,
        boostLeft: 0,
        operatorSpeed: 'normal', // 'slow' (75%) | 'normal' (100%) | 'fast' (130%)
        installing: false,
        installLeft: 0,
        installTotal: 35,
        status: 'idle', // idle | setup | running | blocked_out | waiting_report | cleaning | stopped | broken
        currentOrderId: null,
        lastProductId: null,
        setupLeft: 0,
        setupTotal: 0,
        stagePct: 0,
        outBufferCrates: 0,
        maxOutBufferCrates: 2,
        unitsToday: 0
      };
    });

    const assignedSum = machines.filter(m => m.owned).reduce((a, m) => a + m.assignedWorkers, 0);
    const totalWorkers = Math.max(lvlSpec.startWorkers, assignedSum + (lvl >= 2 ? 1 : 0));

    const inventory = {
      paper_writing: lvl >= 2 ? (lvl >= 4 ? 2500 : 1500) : 500,
      paper_couche: lvl >= 3 ? 1200 : 500,
      paper_digital: 45
    };

    const customerLoyalty = {};
    D.CUSTOMERS.forEach(c => { customerLoyalty[c.id] = lvl >= 4 ? 1 : 0; });

    const fleet = [
      { id: 'TRUCK-1', name: 'Xe tải nhà 4 kiện #1', capacityCrates: 4, tripsToday: 0, maxTrips: 4, busy: false, returnLeft: 0, cargoOrders: [], destLabel: '' }
    ];
    if (lvl >= 5) {
      fleet.push({ id: 'TRUCK-2', name: 'Xe tải nhà 12 kiện #2', capacityCrates: 12, tripsToday: 0, maxTrips: 4, busy: false, returnLeft: 0, cargoOrders: [], destLabel: '' });
    }

    const s = {
      version: 53,
      level: lvl,
      role: 'manager',
      cameraMode: 'follow_me', // follow_me | follow_speaker | overview | free
      operatorMachineId: machines.find(m => m.owned)?.id || 'digital_1',
      reportMode: lvl >= 3 ? 'digital' : 'paper', // 'paper' | 'digital'
      paperReportDelay: 120, // Chỉnh được 10 | 30 | 60 | 120 (ở Cấp 1 tự giảm còn 10 phút)
      askedDigitalPrompt: lvl >= 3,
      nightShiftEnabled: false,
      day: 1,
      month: 5,
      year: 2026,
      daysPlayed: 0,
      minute: MORNING_START,
      speed: 1,
      pausedForModal: false,
      cash: lvlSpec.startCash,
      loanDebt: 0,
      negativeDaysStreak: 0,
      bankruptPrompt: false,
      reputation: lvl >= 4 ? 66 : 52,
      paperPriceMult: 1.0,
      promoToday: false,
      rackLevel: lvl >= 4 ? 2 : 1,
      rackUpgradeTask: null, // { targetLevel, left, total }
      forkliftCount: lvl >= 4 ? 1 : 0,
      transportWorkers: lvl >= 2 ? (lvl >= 4 ? 2 : 1) : 0,
      totalWorkers,
      workerLoans: [], // { id, fromMachineId, toMachineId, fromDept, toDept }
      departments,
      machines,
      inventory,
      racks: createInitialRacks(lvl),
      paperLots: [
        { lotId: 'LO-01', matId: 'paper_writing', qtyKg: inventory.paper_writing, dayIn: 1, rackId: 'rack_p1' },
        { lotId: 'LO-02', matId: 'paper_couche', qtyKg: inventory.paper_couche, dayIn: 1, rackId: 'rack_p2' }
      ],
      lotSeq: 3,
      rackSeq: 5,
      aisleOverflowCrates: 0, // Khi kho đầy, hàng tràn ra lối đi làm chậm người đi!
      cargoItems: [], // Các kiện hàng nhìn thấy & chạm được trên sàn 2.5D!
      transportTasks: [], // Hàng chờ người/xe nâng tới chở thật giữa các khâu
      fleet,
      vehicles: [], // Xe giấy Cổng Nhập & Xe giao Cổng Xuất hiển thị 2.5D
      vehSeq: 1,
      pendingReceivables: [], // Khách trả chậm (2 ngày sau mới thu tiền)
      customerLoyalty,
      incomingOrders: [],
      activeOrders: [],
      readyToShipOrders: [], // Đơn đã đóng thùng xong trong kho TP chờ ghép chuyến xe tải
      inTransitOrders: [],   // Đơn đang trên xe tải chạy tới khách
      completedOrders: [],
      radioMessages: [],
      pendingEvent: null,
      aiBackgroundEvent: null, // Tình huống của vai AI tự giải quyết sau 6 phút
      nextEventMinute: MORNING_START + 65,
      nextOrderSpawnMinute: MORNING_START + 25,
      aiLeaderNextTick: MORNING_START + 5,
      levelProgress: {
        ordersInLevel: 0,
        notebooksInLevel: 0,
        distinctProductsDelivered: [],
        rewardedReqKeys: {}
      },
      activeExam: null, // { targetLevel, title, deadlineWorkMin, startedWorkMin, orderIds: [], completedIds: [], lateCount: 0 }
      examCooldownUntilWorkMin: 0,
      examStarsByLevel: {},
      totalStars: 0,
      ownBrand: {
        hasDesign: false,
        designName: 'Vở Ô Ly Chống Lóa Bạc Hà',
        designCount: 0,
        freshness: 1.0, // Giảm 5%/ngày, tối thiểu 35%
        stockUnits: 0,
        printingBatch: null, // { qty, progress, workRequired }
        priceTier: 'fair',
        totalSold: 0,
        brandTier: 0
      },
      monthlyGoals: [],
      monthStats: { onTimeOrders: 0, revenue: 0, waitReportMin: 0, reportCount: 0, defectSum: 0, defectCount: 0 },
      yearStats: { ordersOnTime: 0, ordersLate: 0, revenue: 0 },
      yearSummary: null,
      daySummary: null,
      dailyStats: createEmptyDailyStats(),
      totalStats: {
        revenue: 0, profit: 0, ordersCompleted: 0, ordersOnTime: 0, ordersLate: 0, ordersReturned: 0,
        onTimeStreak: 0, digitalTapReports: 0, schoolNotebooksDelivered: 0, unitsProduced: 0,
        paperWaitSamples: [], digitalWaitSamples: []
      },
      achievementsUnlocked: [],
      abSimResult: null, // Kết quả chạy thử đối chiếu 2 ngày Sổ tay vs Chạm báo
      tutorialStep: lvl === 1 ? 1 : 0, // Hướng dẫn 8 bước khi bắt đầu từ Cấp 1 (bước 1..3 tạm dừng thời gian)
      selectedDeptId: null,
      layout: null,
      actors: [],
      showBubbles: true
    };

    s.monthlyGoals = createMonthlyGoals(s, 5, null);
    buildAutoLayoutForState(s);
    syncCargoVisualItems(s);
    if (!silentSim && window.HTActors && window.HTActors.initActors) window.HTActors.initActors(s);
    return s;
  }

  // ===== MẶT BẰNG 2.5D / 2D & TỰ NHƯỜNG CHỖ =====
  function getGateAnchorTile(gate, cols, rows) {
    const g = gate || { wall: 'top', pos: 4 };
    const wall = ['top', 'bottom', 'left', 'right'].includes(g.wall) ? g.wall : 'top';
    const maxP = (wall === 'top' || wall === 'bottom') ? Math.max(0, cols - 2) : Math.max(0, rows - 2);
    const pos = clamp(Number(g.pos) || 0, 0, maxP);
    if (wall === 'top') return { wall, pos, gx: pos + 0.5, gy: 0.25, outDx: 0, outDy: -1 };
    if (wall === 'bottom') return { wall, pos, gx: pos + 0.5, gy: rows - 0.75, outDx: 0, outDy: 1 };
    if (wall === 'right') return { wall, pos, gx: cols - 0.75, gy: pos + 0.5, outDx: 1, outDy: 0 };
    return { wall: 'left', pos, gx: 0.25, gy: pos + 0.5, outDx: -1, outDy: 0 };
  }

  function getLayoutBlocks(s = state) {
    if (!s || !s.layout) return [];
    const D = window.HTData;
    const pos = s.layout.positions || {};
    const blocks = [];

    D.BASE_BLOCKS.forEach(b => {
      const p = pos[b.id] || { x: b.defX, y: b.defY, rot: 0 };
      const w = Number(p.w) || (p.rot % 2 === 1 ? b.gridH : b.gridW);
      const h = Number(p.h) || (p.rot % 2 === 1 ? b.gridW : b.gridH);
      blocks.push({ id: b.id, code: b.code, name: b.name, kind: b.kind, deptId: b.deptId, x: p.x, y: p.y, w, h, rot: p.rot || 0, height3d: b.height3d, machine: null, rack: null });
    });

    (s.racks || []).forEach(r => {
      const baseW = r.kind === 'rack_buffer' ? 1 : 2;
      const baseH = 1;
      const w = Number(r.w) || ((r.rot || 0) % 2 === 1 ? baseH : baseW);
      const h = Number(r.h) || ((r.rot || 0) % 2 === 1 ? baseW : baseH);
      blocks.push({ id: r.id, code: r.code, name: r.name, kind: r.kind, deptId: r.deptId, x: r.x, y: r.y, w, h, rot: r.rot || 0, height3d: r.kind === 'rack_buffer' ? 16 : 22, machine: null, rack: r });
    });

    (s.machines || []).filter(m => m.owned).forEach(m => {
      const p = pos[m.id] || { x: m.defX, y: m.defY, rot: 0 };
      const w = Number(p.w) || ((p.rot || 0) % 2 === 1 ? m.gridH : m.gridW);
      const h = Number(p.h) || ((p.rot || 0) % 2 === 1 ? m.gridW : m.gridH);
      blocks.push({ id: m.id, code: m.code, name: m.name, kind: m.visualKind || m.type, deptId: m.deptId, x: p.x, y: p.y, w, h, rot: p.rot || 0, height3d: m.height3d || 26, machine: m, rack: null });
    });

    return blocks;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return !(ax + aw <= bx || ax >= bx + bw || ay + ah <= by || ay >= by + bh);
  }

  function canPlaceBlock(blockId, gx, gy, gw, gh, s = state, ignoreIds = []) {
    if (!s || !s.layout) return false;
    if (gx < 0 || gy < 0 || gx + gw > s.layout.cols || gy + gh > s.layout.rows) return false;
    const ignore = new Set([blockId, ...ignoreIds]);
    const others = getLayoutBlocks(s).filter(b => !ignore.has(b.id));
    for (const o of others) {
      if (rectsOverlap(gx, gy, gw, gh, o.x, o.y, o.w, o.h)) return false;
    }
    return true;
  }

  function findFreeSpot(blockId, gw, gh, prefX, prefY, s = state, ignoreIds = []) {
    const cx = clamp(prefX, 0, Math.max(0, s.layout.cols - gw));
    const cy = clamp(prefY, 0, Math.max(0, s.layout.rows - gh));
    if (canPlaceBlock(blockId, cx, cy, gw, gh, s, ignoreIds)) return { x: cx, y: cy };
    const maxR = Math.max(s.layout.cols, s.layout.rows);
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = cx + dx, ty = cy + dy;
          if (canPlaceBlock(blockId, tx, ty, gw, gh, s, ignoreIds)) return { x: tx, y: ty };
        }
      }
    }
    return null;
  }

  function redrawSmartWalkways(s = state) {
    const occupied = new Set();
    getLayoutBlocks(s).forEach(b => {
      for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) occupied.add(`${x},${y}`);
    });
    const nextW = new Set((s.layout.walkways || []).filter(k => {
      const [wx, wy] = k.split(',').map(Number);
      return wx >= 0 && wy >= 0 && wx < s.layout.cols && wy < s.layout.rows && !occupied.has(k);
    }));
    // Đảm bảo có lối đi trục chính
    for (let x = 0; x < s.layout.cols; x++) {
      if (!occupied.has(`${x},3`)) nextW.add(`${x},3`);
      if (s.layout.rows > 7 && !occupied.has(`${x},7`)) nextW.add(`${x},7`);
    }
    for (let y = 0; y < s.layout.rows; y++) {
      if (!occupied.has(`0,${y}`)) nextW.add(`0,${y}`);
    }
    s.layout.walkways = Array.from(nextW);
  }

  function setBlockTransform(blk, nx, ny, nw, nh, nrot, s = state) {
    if (blk.rack) {
      const r = s.racks.find(x => x.id === blk.id);
      if (r) { r.x = nx; r.y = ny; r.w = nw; r.h = nh; r.rot = nrot; }
    } else {
      s.layout.positions[blk.id] = { x: nx, y: ny, w: nw, h: nh, rot: nrot };
    }
  }

  // Kéo máy tới chỗ mới: máy nào vướng sẽ tự nhường sang chỗ trống gần nhất & lối đi tự vẽ lại (chuẩn v5.4!)
  function moveBlock(blockId, gx, gy) {
    const blocks = getLayoutBlocks(state);
    const b = blocks.find(x => x.id === blockId);
    if (!b) return { ok: false };
    if (gx < 0 || gy < 0 || gx + b.w > state.layout.cols || gy + b.h > state.layout.rows) {
      return { ok: false, msg: 'Vị trí nằm ngoài phạm vi sàn xưởng!' };
    }
    if (state.rackUpgradeTask && b.rack) {
      return { ok: false, msg: 'Kho kệ đang lắp đặt thêm tầng, chưa thể dời lúc này!' };
    }

    const colliding = blocks.filter(o => o.id !== blockId && rectsOverlap(gx, gy, b.w, b.h, o.x, o.y, o.w, o.h));
    const oldX = b.x, oldY = b.y;
    setBlockTransform(b, gx, gy, b.w, b.h, b.rot);

    // Cho các khối bị vướng tự nhường sang ô trống gần nhất (ưu tiên chỗ cũ của khối vừa kéo)
    const displacedPlans = [];
    let allOk = true;
    const ignoreSet = colliding.map(c => c.id);
    for (const col of colliding) {
      const restIgnore = ignoreSet.filter(id => id !== col.id);
      const spot = findFreeSpot(col.id, col.w, col.h, oldX, oldY, state, restIgnore)
        || findFreeSpot(col.id, col.w, col.h, col.x, col.y, state, restIgnore);
      if (!spot) { allOk = false; break; }
      setBlockTransform(col, spot.x, spot.y, col.w, col.h, col.rot);
      displacedPlans.push(col.code);
    }

    if (!allOk) {
      setBlockTransform(b, oldX, oldY, b.w, b.h, b.rot);
      colliding.forEach(c => setBlockTransform(c, c.x, c.y, c.w, c.h, c.rot));
      return { ok: false, msg: 'Sàn quá chật, không đủ ô trống để máy bên cạnh nhường chỗ!' };
    }

    state.layout.manualArranged = true;
    redrawSmartWalkways(state);
    computeLayoutEfficiency(state);
    syncCargoVisualItems(state);
    Snd().playTap();
    saveGame();
    notify();
    return { ok: true, displaced: displacedPlans };
  }

  // Đổi kích thước máy / văn phòng / kệ trực tiếp bằng nút +/- Ngang, +/- Dọc (tự dạt máy bên cạnh nếu chạm!)
  function resizeBlock(blockId, dw = 0, dh = 0) {
    const blocks = getLayoutBlocks(state);
    const b = blocks.find(x => x.id === blockId);
    if (!b) return { ok: false, msg: 'Chưa chọn khối cần chỉnh kích thước!' };
    const minW = b.kind === 'office' ? 2 : 1;
    const minH = b.kind === 'office' ? 2 : 1;
    const maxW = Math.min(5, state.layout.cols);
    const maxH = Math.min(4, state.layout.rows);
    const nw = clamp(b.w + dw, minW, maxW);
    const nh = clamp(b.h + dh, minH, maxH);
    if (nw === b.w && nh === b.h) {
      return { ok: false, msg: `Đã tới giới hạn cỡ (${minW}×${minH} đến ${maxW}×${maxH} ô).` };
    }

    // Nếu phóng to chạm mép sàn thì tự dịch vào trong 1 ô
    const nx = clamp(b.x, 0, Math.max(0, state.layout.cols - nw));
    const ny = clamp(b.y, 0, Math.max(0, state.layout.rows - nh));
    const colliding = blocks.filter(o => o.id !== blockId && rectsOverlap(nx, ny, nw, nh, o.x, o.y, o.w, o.h));

    const oldState = { x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot };
    setBlockTransform(b, nx, ny, nw, nh, b.rot);

    const displaced = [];
    let allOk = true;
    const ignoreSet = colliding.map(c => c.id);
    for (const col of colliding) {
      const restIgnore = ignoreSet.filter(id => id !== col.id);
      const spot = findFreeSpot(col.id, col.w, col.h, col.x, col.y, state, restIgnore);
      if (!spot) { allOk = false; break; }
      setBlockTransform(col, spot.x, spot.y, col.w, col.h, col.rot);
      displaced.push(col.code);
    }

    if (!allOk) {
      setBlockTransform(b, oldState.x, oldState.y, oldState.w, oldState.h, oldState.rot);
      colliding.forEach(c => setBlockTransform(c, c.x, c.y, c.w, c.h, c.rot));
      return { ok: false, msg: 'Sàn quá chật, không đủ chỗ trống để phóng to khối này!' };
    }

    state.layout.manualArranged = true;
    redrawSmartWalkways(state);
    computeLayoutEfficiency(state);
    syncCargoVisualItems(state);
    Snd().playTap();
    saveGame();
    notify();
    return { ok: true, w: nw, h: nh, displaced };
  }

  function computeLayoutEfficiency(s = state) {
    if (!s || !s.layout) return 100;
    const blocks = getLayoutBlocks(s);
    const byDept = (ids) => blocks.filter(b => ids.includes(b.deptId));
    const chain = [byDept(['cut_wh']), byDept(['press']), byDept(['autoline', 'process', 'finish']), byDept(['packing'])];
    let totalDist = 0, pairs = 0;
    for (let i = 0; i < chain.length - 1; i++) {
      const A = chain[i], B = chain[i + 1];
      if (!A.length || !B.length) continue;
      let stepSum = 0;
      B.forEach(b => {
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        let minD = 999;
        A.forEach(a => {
          const d = Math.abs(cx - (a.x + a.w / 2)) + Math.abs(cy - (a.y + a.h / 2));
          if (d < minD) minD = d;
        });
        stepSum += minD;
      });
      totalDist += stepSum / B.length;
      pairs++;
    }
    const avgDist = pairs > 0 ? totalDist / pairs : 4.5;
    let baseEff = 118 - avgDist * 3.2;
    const walkSet = new Set(s.layout.walkways || []);
    let adj = 0;
    blocks.forEach(b => {
      let touches = false;
      for (let x = b.x - 1; x <= b.x + b.w && !touches; x++) {
        for (let y = b.y - 1; y <= b.y + b.h && !touches; y++) {
          if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
          if (walkSet.has(`${x},${y}`)) touches = true;
        }
      }
      if (touches) adj++;
    });
    const walkwayBonus = Math.min(12, adj * 1.4);
    const forkliftBonus = Math.min(12, (s.forkliftCount || 0) * 4);
    const clutterPenalty = Math.min(25, (s.aisleOverflowCrates || 0) * 3.5);
    const eff = Math.round(clamp(baseEff + walkwayBonus + forkliftBonus - clutterPenalty, 65, 130));
    s.layout.efficiency = eff;
    s.layout.avgDist = +avgDist.toFixed(1);
    s.layout.walkwayBonus = Math.round(walkwayBonus + forkliftBonus);
    return eff;
  }

  // ===== SỨC CHỨA KHO, KỆ & KIỆN HÀNG TRÊN SÀN (CHẠM ĐƯỢC!) =====
  function getWarehouseCapacity(s = state) {
    const tierMult = s.rackLevel === 3 ? 2.0 : (s.rackLevel === 2 ? 1.5 : 1.0);
    const paperRacks = (s.racks || []).filter(r => r.kind === 'rack_paper');
    const finRacks = (s.racks || []).filter(r => r.kind === 'rack_finished');
    const bufRacks = (s.racks || []).filter(r => r.kind === 'rack_buffer');

    const maxPaperCrates = Math.max(2, Math.round(paperRacks.length * 2 * tierMult));
    const curPaperCrates = Math.ceil(((s.inventory.paper_writing || 0) + (s.inventory.paper_couche || 0)) / 500)
      + Math.ceil((s.inventory.paper_digital || 0) / 40);

    const maxFinCrates = Math.max(4, Math.round(finRacks.length * 8 * tierMult));
    const curFinCrates = (s.readyToShipOrders || []).reduce((a, o) => a + (o.crates || 1), 0)
      + Math.ceil(((s.ownBrand && s.ownBrand.stockUnits) || 0) / 1000);

    const maxBufferCrates = bufRacks.length * 2;

    const overflow = Math.max(0, curPaperCrates - maxPaperCrates) + Math.max(0, curFinCrates - maxFinCrates);
    s.aisleOverflowCrates = overflow;

    // Phân bổ số kiện hiển thị trực quan lên từng kệ
    let remP = curPaperCrates;
    paperRacks.forEach(r => {
      const cap = Math.round(2 * tierMult);
      r.capacityCrates = cap;
      r.storedCrates = Math.min(cap, remP);
      remP = Math.max(0, remP - r.storedCrates);
    });
    let remF = curFinCrates;
    finRacks.forEach(r => {
      const cap = Math.round(8 * tierMult);
      r.capacityCrates = cap;
      r.storedCrates = Math.min(cap, remF);
      remF = Math.max(0, remF - r.storedCrates);
    });

    return {
      level: s.rackLevel || 1,
      tierMult,
      maxPaperCrates,
      curPaperCrates,
      maxPaperKg: maxPaperCrates * 500,
      currentPaperKg: Math.round((s.inventory.paper_writing || 0) + (s.inventory.paper_couche || 0)),
      maxFinCrates,
      curFinCrates,
      maxBufferCrates,
      overflowCrates: overflow
    };
  }

  // Tạo danh sách các kiện hàng/cuộn giấy hiển thị trên sàn 2.5D để người chơi CHẠM vào xem của ai, lệnh nào, kịp hay trễ!
  function syncCargoVisualItems(s = state) {
    if (!s || !s.layout) return;
    getWarehouseCapacity(s);
    const blocks = getLayoutBlocks(s);
    const items = [];
    const nowWork = toWorkMinutes(s.day, s.minute);

    // 1. Hàng đang nằm cạnh máy hoặc chờ chở sang khâu kế
    (s.activeOrders || []).forEach(o => {
      const st = o.stages[o.currentStageIdx];
      if (!st) return;
      const machBlock = blocks.find(b => b.machine && (b.machine.id === o.assignedMachineId || b.machine.type === st.machineType));
      if (machBlock) {
        const isLateRisk = nowWork + (o.estRemainingMin || 60) > o.dueWorkMin;
        items.push({
          id: `cargo_${o.id}`,
          kind: st.waitingTransport ? 'wip_pallet' : 'wip_active',
          orderId: o.id,
          customerName: o.customerName,
          productName: o.name,
          stageName: st.waitingTransport ? `Chờ đẩy sang: ${o.stages[o.currentStageIdx + 1]?.name || 'Kho TP'}` : st.name,
          crates: o.crates,
          onTimeStatus: nowWork > o.dueWorkMin ? 'late' : (isLateRisk ? 'risk' : 'ok'),
          gx: machBlock.x + machBlock.w - 0.25,
          gy: machBlock.y + machBlock.h + 0.18
        });
      }
    });

    // 2. Thùng carton vàng thành phẩm trong kho chờ xe
    const finRacks = blocks.filter(b => b.kind === 'rack_finished');
    (s.readyToShipOrders || []).forEach((o, idx) => {
      const rb = finRacks[idx % Math.max(1, finRacks.length)];
      if (rb) {
        items.push({
          id: `cargo_ship_${o.id}`,
          kind: 'finished_box',
          orderId: o.id,
          customerName: o.customerName,
          productName: o.name,
          stageName: 'Thành phẩm chờ ghép chuyến xe tải',
          crates: o.crates,
          onTimeStatus: nowWork > o.dueWorkMin ? 'late' : 'ok',
          gx: rb.x + 0.4 + (idx % 2) * 0.9,
          gy: rb.y + 0.5
        });
      }
    });

    // 3. Kiện hàng tràn ra lối đi khi kho quá tải!
    for (let i = 0; i < Math.min(6, s.aisleOverflowCrates || 0); i++) {
      items.push({
        id: `cargo_overflow_${i}`,
        kind: 'overflow_box',
        orderId: 'KHO-QUÁ-TẢI',
        customerName: 'Hàng để tạm ngoài lối đi',
        productName: 'Kiện giấy / thùng vượt sức chứa kho',
        stageName: 'Làm công nhân bước chậm! Hãy nới kho, thêm tầng kệ hoặc cho xe xuất hàng.',
        crates: 1,
        onTimeStatus: 'risk',
        gx: Math.min(s.layout.cols - 1.2, 2.5 + i * 1.3),
        gy: 3.3
      });
    }

    s.cargoItems = items;
  }

  // ===== ĐỘI NGŨ NHÂN SỰ & TÍNH SỐ NGƯỜI RẢNH =====
  function getWorkforceSummary(s = state) {
    let assignedToMachines = 0;
    (s.machines || []).filter(m => m.owned).forEach(m => {
      assignedToMachines += (m.assignedWorkers || 0);
    });
    const transport = s.transportWorkers || 0;
    const total = Math.max(s.totalWorkers || 6, assignedToMachines + transport);
    s.totalWorkers = total;
    const idlePool = Math.max(0, total - assignedToMachines - transport);
    const busyCarriers = (s.transportTasks || []).filter(t => t.carrierSource).length;
    return { total, assignedToMachines, transport, idlePool, busyCarriers };
  }

  function getEffectiveMachineWorkers(m, s = state) {
    const base = m.assignedWorkers || 0;
    const lentOut = (s.workerLoans || []).filter(l => l.fromMachineId === m.id).length;
    const borrowedIn = (s.workerLoans || []).filter(l => l.toMachineId === m.id).length;
    // Nếu có thợ của máy này đang phải tự bỏ máy đi đẩy hàng thì trừ bớt!
    const pulledForCarry = (s.transportTasks || []).filter(t => t.pulledMachineId === m.id).length;
    return Math.max(0, (base - lentOut - pulledForCarry) + borrowedIn * 0.6);
  }

  // ===== TẠO ĐƠN HÀNG, TÍNH GIÁ, DỰ ĐOÁN GIỜ XONG ("KỊP" / "DỄ TRỄ") & 3 CÁCH LÀM VỞ =====
  function buildProductStagesForOrder(tpl, qty, routeMode, hasLamination, s = state) {
    const getMachSpec = (type) => {
      const owned = (s.machines || []).filter(m => m.owned && m.type === type);
      if (owned.length) {
        const totalRate = owned.reduce((acc, m) => acc + m.ratePerHour * (1 + (m.tier - 1) * 0.35), 0);
        return { ratePerHour: totalRate, setupMinutes: owned[0].setupMinutes };
      }
      const cat = window.HTData.MACHINE_CATALOG.find(m => m.type === type);
      return cat || { ratePerHour: 1200, setupMinutes: 10 };
    };

    const mkStage = (machineType, name, units, startupWasteUnits = 0) => {
      const spec = getMachSpec(machineType);
      const dept = window.HTData.MACHINE_CATALOG.find(m => m.type === machineType)?.deptId || 'finish';
      const runMin = Math.max(6, Math.round((units / Math.max(1, spec.ratePerHour)) * 60));
      return {
        key: machineType,
        machineType,
        deptId: dept,
        name,
        unitsRequired: Math.max(1, Math.round(units)),
        baseSetupMinutes: spec.setupMinutes,
        workRequired: runMin,
        progress: 0,
        setupDone: false,
        awaitingReport: false,
        reportWaitLeft: 0,
        waitingTransport: false,
        transportLeft: 0,
        startupWasteUnits,
        defectRate: 0
      };
    };

    if (tpl.id === 'vo_truong_ghim') {
      const stages = [
        mkStage('plate', 'Ra kẽm bìa (4 bản)', 4),
        mkStage('cutter', routeMode === 'auto' ? 'Cắt lô bìa' : 'Cắt lô bìa & ruột', routeMode === 'auto' ? qty * 0.25 : qty * 2.2),
        mkStage('offset_4c', 'In bìa 4 màu', qty * 0.25 + 50)
      ];
      if (hasLamination && (s.machines || []).some(m => m.owned && m.type === 'laminator')) {
        stages.push(mkStage('laminator', 'Cán màng bìa', qty * 0.25));
      }
      if (routeMode === 'auto') {
        stages.push(mkStage('autoline', 'Dây chuyền vở (canh 120p)', qty, 100));
      } else {
        stages.push(mkStage('offset_2c', 'In ruột 2 màu', qty * 2.0));
        stages.push(mkStage('stitch', 'Ghép bìa, ghim', qty));
        stages.push(mkStage('trim', 'Cắt xén 3 cạnh', qty));
      }
      stages.push(mkStage('pack', 'Đóng thùng carton', qty));
      return stages;
    }

    const stages = tpl.stages.map(stDef => {
      const units = stDef.fixedUnits ? stDef.fixedUnits : qty * (stDef.unitFactor || 1);
      return mkStage(stDef.machineType, stDef.name, units);
    });
    if (hasLamination && !stages.some(x => x.machineType === 'laminator') && (s.machines || []).some(m => m.owned && m.type === 'laminator')) {
      const idx4c = stages.findIndex(x => x.machineType === 'offset_4c');
      if (idx4c !== -1) stages.splice(idx4c + 1, 0, mkStage('laminator', 'Cán màng bìa', qty * 0.35));
    }
    return stages;
  }

  function estimateOrderMinutes(tpl, qty, routeMode, hasLamination, customerTripMin, s = state) {
    const stages = buildProductStagesForOrder(tpl, qty, routeMode, hasLamination, s);
    const stageTotal = stages.reduce((acc, st) => acc + st.baseSetupMinutes + st.workRequired, 0);
    // Cộng hàng đợi hiện tại trên các máy cùng loại
    let queueBacklog = 0;
    stages.forEach(st => {
      let typeRem = 0;
      (s.activeOrders || []).forEach(ao => {
        const cur = ao.stages[ao.currentStageIdx];
        if (cur && cur.machineType === st.machineType) {
          typeRem += Math.max(0, cur.workRequired - cur.progress);
        }
      });
      const ownedCnt = Math.max(1, (s.machines || []).filter(m => m.owned && m.type === st.machineType).length);
      queueBacklog += (typeRem / ownedCnt) * 0.55;
    });
    const reportPerStage = s.reportMode === 'digital' ? 1 : (s.level === 1 ? 10 : s.paperReportDelay);
    const transportPerStage = s.transportWorkers > 0 ? 7 : 14;
    return Math.round(stageTotal + queueBacklog + (stages.length - 1) * (reportPerStage * 0.45 + transportPerStage) + (customerTripMin || 25));
  }

  function getAvailableProducts(s = state) {
    const D = window.HTData;
    return D.PRODUCT_TEMPLATES.filter(p => {
      if (p.unlockLevel > s.level) return false;
      if (p.unlockLevel === 4 && p.unlockOrderQuota) {
        if ((s.levelProgress?.ordersInLevel || 0) < p.unlockOrderQuota && s.level === 4) return false;
      }
      return true;
    });
  }

  function generateOrder(opts = {}, s = state) {
    const D = window.HTData;
    const avail = getAvailableProducts(s);
    const season = getSeason(s);

    let tpl = opts.productId ? D.PRODUCT_TEMPLATES.find(p => p.id === opts.productId) : null;
    if (!tpl) {
      const weighted = [];
      avail.forEach(p => {
        const w = (s.level >= 3 && season.hotTypes.includes(p.id)) ? 3 : 1;
        for (let i = 0; i < w; i++) weighted.push(p);
      });
      tpl = pick(weighted.length ? weighted : [D.PRODUCT_TEMPLATES[0]]);
    }

    // Chọn khách quen (khách độ thân cao dễ quay lại đặt hơn!)
    let customer = opts.customerId ? D.CUSTOMERS.find(c => c.id === opts.customerId) : null;
    if (!customer) {
      const custPool = [];
      D.CUSTOMERS.forEach(c => {
        const loy = (s.customerLoyalty && s.customerLoyalty[c.id]) || 0;
        const w = 1 + loy;
        for (let i = 0; i < w; i++) custPool.push(c);
      });
      customer = pick(custPool);
    }
    const loyalty = (s.customerLoyalty && s.customerLoyalty[customer.id]) || 0;

    const step = tpl.qtyStep || 50;
    const rawQty = opts.qty || randInt(tpl.qtyRange[0], tpl.qtyRange[1]);
    const qty = Math.max(step, Math.round(rawQty / step) * step);

    const hasLamination = !opts.isExam && s.level >= 4 && (tpl.id === 'vo_truong_ghim' || tpl.id === 'vo_thep_ep_keo') && Math.random() < 0.35;
    const isLowball = !opts.isExam && !opts.isRushCutIn && Math.random() < 0.16; // 16% đơn ép giá (còn 55%)
    const tightChance = s.level === 1 ? 0.12 : 0.24;
    const isTightDeadline = !opts.isExam && !opts.isRushCutIn && Math.random() < tightChance;

    // Tính giá chuẩn theo công thức v5.3
    let priceMult = 0.95 + Math.random() * 0.15; // 95%..110%
    const repMult = 0.75 + (clamp(s.reputation, 0, 100) / 100) * 0.40; // 75%..115%
    priceMult *= repMult;
    priceMult *= (1 + Math.min(0.10, loyalty * 0.02));
    if (customer.trait === 'strict') priceMult *= 1.08;
    if (customer.trait === 'rush') priceMult *= 1.12;
    if (hasLamination) priceMult *= 1.08;
    if (isTightDeadline) priceMult *= 1.20;
    if (isLowball) priceMult *= 0.55;
    if (opts.isRushCutIn) priceMult *= 1.35;
    if (s.promoToday) priceMult *= 0.95;

    const netRevenue = Math.round((qty * tpl.basePrice * priceMult) / 10000) * 10000;

    // Tính giấy cần (gồm 3% hao hụt chuẩn v5.3)
    const reqMaterials = {};
    let estMatCost = 0;
    Object.keys(tpl.materials).forEach(matId => {
      const m = D.MATERIALS[matId];
      const need = Math.max(1, Math.ceil(qty * tpl.materials[matId] * 1.03));
      reqMaterials[matId] = need;
      estMatCost += need * m.basePrice * (m.category === 'paper_roll' ? s.paperPriceMult : 1);
    });

    // So sánh 3 cách làm nếu là Vở trường ghim và gợi ý cách nhanh nhất
    const hasAuto = (s.machines || []).some(m => m.owned && m.type === 'autoline');
    const estAuto = (tpl.canUseAutoLine && hasAuto) ? estimateOrderMinutes(tpl, qty, 'auto', hasLamination, customer.tripMinutes, s) : null;
    const estManual = estimateOrderMinutes(tpl, qty, 'manual', hasLamination, customer.tripMinutes, s);
    const estSplit = (tpl.canUseAutoLine && hasAuto && qty >= 1000) ? Math.round(Math.max(estAuto * 0.58, estManual * 0.55)) : null;

    let recommendedRoute = 'manual';
    let bestEst = estManual;
    if (estAuto !== null && estAuto < bestEst) { bestEst = estAuto; recommendedRoute = 'auto'; }
    if (estSplit !== null && estSplit < bestEst) { bestEst = estSplit; recommendedRoute = 'split'; }

    // Tính hạn giao (phút làm việc)
    const nowWork = toWorkMinutes(s.day, s.minute);
    let slackMin = randInt(80, 260);
    if (customer.trait === 'rush') slackMin = randInt(30, 115);
    if (isTightDeadline) slackMin = randInt(-95, 25);
    if (opts.isRushCutIn) slackMin = randInt(25, 85);
    if (opts.examDeadlineWorkMin) slackMin = Math.max(60, opts.examDeadlineWorkMin - nowWork - bestEst);

    const dueWorkMin = opts.examDeadlineWorkMin || Math.max(nowWork + 75, nowWork + bestEst + slackMin);
    const dueClock = addWorkMinutes(1, MORNING_START, dueWorkMin);
    const feasibility = bestEst <= (dueWorkMin - nowWork) ? 'on_time' : 'risk_late'; // Nhãn "Kịp" vs "Dễ trễ"

    const cn = getCustomNames();
    const displayCustomerName = (cn.customers && cn.customers.length > 0 && !opts.isExam)
      ? pick(cn.customers)
      : customer.name;

    return {
      id: (opts.isExam ? 'THI-' : 'ĐH-') + (orderSeq++),
      isExam: !!opts.isExam,
      templateId: tpl.id,
      name: tpl.name + (hasLamination ? ' (Cán màng)' : ''),
      unit: tpl.unit,
      isNotebook: !!tpl.isNotebook,
      canUseAutoLine: !!(tpl.canUseAutoLine && hasAuto),
      hasLamination,
      routeMode: recommendedRoute === 'split' ? 'auto' : recommendedRoute,
      recommendedRoute,
      routeEstimates: { auto: estAuto, manual: estManual, split: estSplit },
      customerId: customer.id,
      customerName: displayCustomerName,
      customerGroup: customer.group,
      customerTrait: customer.trait,
      customerTraitLabel: customer.traitLabel,
      tripMinutes: customer.tripMinutes,
      loyalty,
      qty,
      crates: Math.max(1, Math.ceil(qty / (tpl.unitsPerCrate || 1000))),
      netRevenue,
      estMatCost: Math.round(estMatCost),
      estMinutes: bestEst,
      estRemainingMin: bestEst,
      createdWorkMin: nowWork,
      dueWorkMin,
      dueDay: dueClock.day,
      dueMinute: dueClock.minute,
      feasibility, // 'on_time' | 'risk_late'
      isLowball,
      isTightDeadline,
      isRushCutIn: !!opts.isRushCutIn,
      waitExpireLeft: 150, // Khách chờ trả lời tối đa 150 phút!
      warnedExpiring: false,
      reqMaterials,
      stages: [],
      currentStageIdx: 0,
      status: 'incoming',
      assignedMachineId: null,
      maxStageDefectRate: 0,
      wasteUnits: 0
    };
  }

  function checkMissingMaterials(req, s = state) {
    const missing = [];
    Object.keys(req).forEach(k => {
      const have = s.inventory[k] || 0;
      if (have < req[k]) missing.push({ matId: k, need: req[k], have, deficit: req[k] - have });
    });
    return missing;
  }

  // ===== BỘ ĐÀM & THÔNG BÁO =====
  function notify(reason = 'action') {
    if (silentSim) return;
    listeners.forEach(fn => { try { fn(state, reason); } catch (e) { console.error(e); } });
  }
  function subscribe(fn) { listeners.push(fn); return () => { listeners = listeners.filter(x => x !== fn); }; }

  function addRadio(deptId, sender, text, level = 'info', action = null, s = state) {
    if (!s) return;
    const msg = { id: msgSeq++, day: s.day, time: formatClock(s.minute), deptId, sender, text, level, action };
    s.radioMessages.unshift(msg);
    if (s.radioMessages.length > 50) s.radioMessages.length = 50;
    s.lastReportSpotlight = { deptId, sender, text, at: Date.now() };
    if (!silentSim) {
      if (level === 'danger' || level === 'warn') Snd().playWarn();
      else if (level === 'success') Snd().playSuccess();
      else Snd().playRadio();
    }
  }

  // ===== NHẬN ĐƠN & ĐỔI CÁCH LÀM VỞ =====
  function acceptOrder(orderId, routeMode = null, putAtFront = false, s = state) {
    const idx = s.incomingOrders.findIndex(o => o.id === orderId);
    if (idx === -1) return { ok: false, msg: 'Đơn đã hết hạn chờ hoặc không tồn tại.' };
    if (s.activeOrders.length >= 14) return { ok: false, msg: 'Lịch xưởng đã quá tải (tối đa 14 lệnh đang chạy)!' };

    const order = s.incomingOrders[idx];
    const tpl = window.HTData.PRODUCT_TEMPLATES.find(p => p.id === order.templateId) || window.HTData.PRODUCT_TEMPLATES[0];
    const hasAuto = s.machines.some(m => m.owned && m.type === 'autoline');
    let chosen = routeMode || order.routeMode || 'manual';
    if ((chosen === 'auto' || chosen === 'split') && !hasAuto) chosen = 'manual';

    const missing = checkMissingMaterials(order.reqMaterials, s);
    if (missing.length > 0) {
      const names = missing.map(m => `${window.HTData.MATERIALS[m.matId].short} (thiếu ${m.deficit} ${window.HTData.MATERIALS[m.matId].unit})`).join(', ');
      addRadio('cut_wh', s.departments.cut_wh.leaderTitle, `Kho thiếu giấy cho ${order.id}: ${names}.`, 'warn', {
        type: 'buy_missing', payload: missing, label: 'Mua ngay giấy thiếu'
      }, s);
      notify();
      return { ok: false, msg: 'Kho chưa đủ giấy: ' + names };
    }

    // Trừ giấy trong kho + FIFO trên kệ
    Object.keys(order.reqMaterials).forEach(k => {
      s.inventory[k] = Math.max(0, (s.inventory[k] || 0) - order.reqMaterials[k]);
      consumePaperFIFO(k, order.reqMaterials[k], s);
    });
    s.incomingOrders.splice(idx, 1);

    if (s.tutorialStep === 1 || s.tutorialStep === 2) s.tutorialStep = 3;

    if (chosen === 'split' && tpl.id === 'vo_truong_ghim' && order.qty >= 1000) {
      const half = Math.round((order.qty / 2) / 100) * 100;
      const rem = order.qty - half;
      const partA = {
        ...order, id: order.id + 'A', name: order.name + ' [1/2 Dây chuyền]',
        qty: half, crates: Math.max(1, Math.ceil(half / 1000)),
        netRevenue: Math.round(order.netRevenue * (half / order.qty)),
        routeMode: 'auto', status: 'active'
      };
      partA.stages = buildProductStagesForOrder(tpl, half, 'auto', order.hasLamination, s);
      const partB = {
        ...order, id: order.id + 'B', name: order.name + ' [2/2 Làm tay]',
        qty: rem, crates: Math.max(1, Math.ceil(rem / 1000)),
        netRevenue: order.netRevenue - partA.netRevenue,
        routeMode: 'manual', status: 'active'
      };
      partB.stages = buildProductStagesForOrder(tpl, rem, 'manual', order.hasLamination, s);
      if (putAtFront) s.activeOrders.unshift(partA, partB);
      else s.activeOrders.push(partA, partB);
      addRadio('office', s.departments.office.leaderTitle, `Đã chia đôi ${order.id}: nửa đầu chạy Dây chuyền & nửa sau Làm tay song song!`, 'success', null, s);
    } else {
      order.routeMode = chosen;
      order.status = 'active';
      order.stages = buildProductStagesForOrder(tpl, order.qty, chosen, order.hasLamination, s);
      if (putAtFront) s.activeOrders.unshift(order);
      else s.activeOrders.push(order);
      addRadio('office', s.departments.office.leaderTitle, `Nhận lệnh ${order.id} (${order.customerName} · ${order.qty.toLocaleString('vi-VN')} ${order.unit}).`, 'info', null, s);
    }

    syncCargoVisualItems(s);
    Snd().playTap();
    saveGame();
    notify();
    return { ok: true };
  }

  function changeActiveOrderRoute(orderId, newRoute) {
    const o = state.activeOrders.find(x => x.id === orderId);
    if (!o || o.templateId !== 'vo_truong_ghim') return { ok: false, msg: 'Chỉ áp dụng cho đơn Vở trường ghim.' };
    // Cho phép đổi cách làm cho tới trước khi qua xong khâu cắt giấy
    const cutIdx = o.stages.findIndex(st => st.machineType === 'cutter');
    if (o.currentStageIdx > Math.max(1, cutIdx)) {
      return { ok: false, msg: 'Đơn đã qua khâu cắt giấy nên không đổi cách làm được nữa!' };
    }
    if (newRoute === 'auto' && !state.machines.some(m => m.owned && m.type === 'autoline')) {
      return { ok: false, msg: 'Xưởng chưa mở Dây chuyền vở tự động!' };
    }
    const tpl = window.HTData.PRODUCT_TEMPLATES.find(p => p.id === o.templateId);
    const rebuilt = buildProductStagesForOrder(tpl, o.qty, newRoute, o.hasLamination, state);
    o.routeMode = newRoute;
    o.stages = rebuilt;
    o.currentStageIdx = Math.min(o.currentStageIdx, 1);
    o.assignedMachineId = null;
    addRadio('office', 'Điều độ Xưởng', `Đã đổi cách làm ${o.id} sang ${newRoute === 'auto' ? 'Dây chuyền tự động' : 'Làm tay'}!`, 'info');
    saveGame(); notify();
    return { ok: true };
  }

  // ===== KHO GIẤY FIFO & MUA GIẤY =====
  function addPaperLot(matId, qty, s = state) {
    const paperRacks = (s.racks || []).filter(r => r.kind === 'rack_paper');
    const targetRack = paperRacks[s.lotSeq % Math.max(1, paperRacks.length)];
    const lotId = 'LO-' + String(s.lotSeq++).padStart(2, '0');
    const rackId = targetRack ? targetRack.id : 'rack_p1';
    s.paperLots.push({ lotId, matId, qtyKg: qty, dayIn: s.day, rackId });
    pushBlockFx(rackId, `🧻 +${qty}`, '#fde68a', s);
  }

  function consumePaperFIFO(matId, qty, s = state) {
    let rem = qty;
    const matching = (s.paperLots || []).filter(l => l.matId === matId && l.qtyKg > 0).sort((a, b) => a.dayIn - b.dayIn);
    for (const lot of matching) {
      if (rem <= 0) break;
      const take = Math.min(lot.qtyKg, rem);
      lot.qtyKg -= take;
      rem -= take;
    }
    s.paperLots = (s.paperLots || []).filter(l => l.qtyKg > 0);
  }

  function buyMaterial(matId, customQty = null, s = state) {
    const m = window.HTData.MATERIALS[matId];
    if (!m) return { ok: false };
    const lvlSpec = getLevelSpec(s.level);
    // Đang âm quá mức báo động thì nhà cung cấp ngừng bán (chuẩn v5.3!)
    if (s.cash < -lvlSpec.dangerNegative) {
      return { ok: false, msg: `Quỹ đang âm quá mức báo động (-${formatMoneyShort(lvlSpec.dangerNegative)}), nhà cung cấp tạm ngừng bán chịu!` };
    }
    const qty = customQty || m.batchBuy;
    const mult = m.category === 'paper_roll' ? s.paperPriceMult : 1;
    const cost = Math.round(qty * m.basePrice * mult);
    if (s.cash - cost < -lvlSpec.dangerNegative) {
      return { ok: false, msg: `Không đủ hạn mức thanh toán (cần ${formatMoneyShort(cost)}). Hãy vay vốn hoặc chờ thu tiền hàng!` };
    }
    s.cash -= cost;
    s.dailyStats.materialCost += cost;

    // Xe giấy chạy tới Cổng Nhập — nếu kho giấy đầy thì xe phải chờ ở cổng!
    spawnPaperTruck(matId, qty, m, s);
    addRadio('cut_wh', s.departments.cut_wh.leaderTitle, `Đã đặt +${qty.toLocaleString('vi-VN')} ${m.unit} ${m.short} (-${formatMoneyShort(cost)}), xe giấy đang vào Cổng Nhập!`, 'info', null, s);
    saveGame(); notify();
    return { ok: true };
  }

  function buyMissingList(missingList, s = state) {
    for (const item of missingList) {
      const m = window.HTData.MATERIALS[item.matId];
      if (!m) continue;
      const batches = Math.max(1, Math.ceil(item.deficit / m.batchBuy));
      const res = buyMaterial(item.matId, batches * m.batchBuy, s);
      if (!res.ok) return res;
    }
    return { ok: true };
  }

  // ===== XE GIẤY CỔNG NHẬP & XE TẢI GHÉP CHUYẾN GIAO HÀNG CỔNG XUẤT =====
  function spawnPaperTruck(matId, qty, matDef, s = state) {
    const activeAtIn = (s.vehicles || []).some(v => v.kind === 'in' && v.state !== 'queued' && v.state !== 'done');
    const crates = Math.max(1, Math.min(4, Math.ceil(qty / (matDef.kgPerCrate || 500))));
    s.vehicles.push({
      id: 'XE-' + (s.vehSeq++),
      kind: 'in',
      matId,
      qty,
      label: 'Xe Giấy',
      cargoText: `+${qty} ${matDef.unit} ${matDef.short}`,
      cargoCount: crates,
      loadedOnTruck: crates,
      loadTotal: 16,
      loadLeft: 16,
      state: activeAtIn ? 'queued' : 'arriving',
      waitingSpace: false,
      progress: 0
    });
  }

  // Ghép tối đa 4 đơn thành phẩm lên 1 chuyến xe tải (giao nơi gần trước, mỗi điểm +10 phút, xong mới thu tiền!)
  function dispatchDeliveryTrip(useHiredTruck = false, specificOrderId = null, s = state) {
    if (!s.readyToShipOrders || s.readyToShipOrders.length === 0) {
      return { ok: false, msg: 'Chưa có thùng thành phẩm nào trong kho chờ giao!' };
    }
    // Cổng ra chỉ xếp 1 xe bốc hàng mỗi lúc
    const gateOutBusy = (s.vehicles || []).some(v => v.kind === 'out' && (v.state === 'arriving' || v.state === 'loading'));
    if (gateOutBusy) {
      return { ok: false, msg: 'Cổng Xuất đang có 1 xe bốc hàng, chờ xe đó lăn bánh rồi xếp chuyến tiếp!' };
    }

    let truck = null;
    let capCrates = 12;
    let tripCost = 0;

    if (useHiredTruck) {
      tripCost = window.HTData.LOGISTICS_CONFIG.hireTripCost;
      if (s.cash < tripCost) return { ok: false, msg: 'Cần 3 triệu để gọi xe tải thuê ngoài.' };
      capCrates = 12;
    } else {
      const availTrucks = (s.fleet || []).filter(t => !t.busy && t.tripsToday < t.maxTrips);
      if (availTrucks.length === 0) {
        return { ok: false, msg: 'Xe nhà đang bận đi giao hoặc đã hết 4 chuyến/ngày! Bạn có thể gọi Xe thuê (3tr).' };
      }
      // Ưu tiên xe lớn hơn nếu nhiều kiện
      availTrucks.sort((a, b) => b.capacityCrates - a.capacityCrates);
      truck = availTrucks[0];
      capCrates = truck.capacityCrates;
      tripCost = window.HTData.LOGISTICS_CONFIG.ownTripFuelCost; // 0,3 triệu xăng dầu/chuyến
    }

    // Sắp xếp đơn chờ giao: ưu tiên đơn chỉ định -> đơn gấp sát hạn -> khách gần trước
    const queue = s.readyToShipOrders.slice().sort((a, b) => {
      if (specificOrderId && a.id === specificOrderId) return -1;
      if (specificOrderId && b.id === specificOrderId) return 1;
      return a.dueWorkMin - b.dueWorkMin || a.tripMinutes - b.tripMinutes;
    });

    const selected = [];
    let usedCrates = 0;

    for (const ord of queue) {
      if (selected.length >= 4) break;
      const remCrates = ord.remainingShipCrates !== undefined ? ord.remainingShipCrates : ord.crates;
      if (usedCrates >= capCrates) break;
      const takeCrates = Math.min(capCrates - usedCrates, remCrates);
      if (takeCrates <= 0) continue;

      usedCrates += takeCrates;
      if (takeCrates >= remCrates) {
        // Bốc trọn đơn này lên xe
        const rIdx = s.readyToShipOrders.findIndex(x => x.id === ord.id);
        if (rIdx !== -1) s.readyToShipOrders.splice(rIdx, 1);
        ord.remainingShipCrates = 0;
        selected.push({ order: ord, cratesOnTrip: takeCrates, isFinalChunk: true });
      } else {
        // Đơn lớn hơn sức chở xe -> đi nhiều chuyến, đơn chỉ xong khi khách nhận đủ!
        ord.remainingShipCrates = remCrates - takeCrates;
        selected.push({ order: ord, cratesOnTrip: takeCrates, isFinalChunk: false });
      }
    }

    if (selected.length === 0) return { ok: false, msg: 'Không ghép được kiện hàng lên xe.' };

    // Giao nơi gần trước, mỗi điểm dừng +10 phút!
    selected.sort((a, b) => (a.order.tripMinutes || 20) - (b.order.tripMinutes || 20));
    const maxRouteMin = Math.max(...selected.map(x => x.order.tripMinutes || 20));
    const totalDeliveryMin = maxRouteMin + selected.length * 10;

    s.cash -= tripCost;
    s.dailyStats.otherCost += tripCost;

    const destNames = selected.map(x => x.order.customerName).slice(0, 2).join(', ') + (selected.length > 2 ? ` +${selected.length - 2}` : '');
    if (truck) {
      truck.busy = true;
      truck.tripsToday += 1;
      truck.returnLeft = totalDeliveryMin + 14; // Cả bốc hàng + chạy giao & quay về
      truck.destLabel = destNames;
    }

    selected.forEach(item => {
      if (item.isFinalChunk) {
        item.order.deliveryEtaLeft = totalDeliveryMin + 12;
        s.inTransitOrders.push(item.order);
      }
    });

    s.vehicles.push({
      id: 'XE-' + (s.vehSeq++),
      kind: 'out',
      truckId: truck ? truck.id : null,
      label: useHiredTruck ? 'Xe Thuê 12K' : (capCrates >= 12 ? 'Xe Nhà 12K' : 'Xe Nhà 4K'),
      cargoText: `${selected.length} đơn (${usedCrates} kiện) → ${destNames}`,
      destNames,
      cargoCount: Math.min(6, usedCrates),
      loadedOnTruck: 0,
      loadTotal: 14,
      loadLeft: 14,
      state: 'arriving',
      progress: 0
    });

    syncCargoVisualItems(s);
    addRadio('packing', s.departments.packing.leaderTitle, `🚚 Ghép chuyến ${useHiredTruck ? 'Xe thuê' : truck.name}: ${selected.length} đơn (${usedCrates} kiện) đi ${destNames} (~${totalDeliveryMin}p).`, 'info', null, s);
    Snd().playTap();
    saveGame(); notify();
    return { ok: true };
  }

  function tickVehiclesAndDeliveries(minutesDelta, s = state) {
    const gates = (s.layout && s.layout.gates) || { in: { pos: 4 }, out: { pos: 8 } };

    // 1. Xe 2.5D ở 2 Cổng
    ['in', 'out'].forEach(kind => {
      const list = (s.vehicles || []).filter(v => v.kind === kind);
      const busy = list.some(v => v.state === 'arriving' || v.state === 'loading' || v.state === 'leaving');
      if (!busy) {
        const nextQ = list.find(v => v.state === 'queued');
        if (nextQ) nextQ.state = 'arriving';
      }
      list.forEach(v => {
        if (v.state === 'arriving') {
          v.progress += minutesDelta * 0.08;
          if (v.progress >= 1) { v.progress = 1; v.state = 'loading'; }
        } else if (v.state === 'loading') {
          // Với xe giấy: nếu kho giấy quá đầy (> sức chứa + 4 kiện tràn) và người chơi đang tự cầm vai Kho-Giao thì chờ dỡ
          if (v.kind === 'in') {
            const cap = getWarehouseCapacity(s);
            if (cap.curPaperCrates >= cap.maxPaperCrates + 3) {
              v.waitingSpace = true;
              return;
            }
            v.waitingSpace = false;
          }
          v.loadLeft -= minutesDelta;
          const frac = clamp(1 - v.loadLeft / Math.max(1, v.loadTotal || 15), 0, 1);
          if (v.kind === 'in') v.loadedOnTruck = Math.max(0, Math.round(v.cargoCount * (1 - frac)));
          else v.loadedOnTruck = Math.min(v.cargoCount, Math.round(v.cargoCount * frac));

          if (v.loadLeft <= 0) {
            v.state = 'leaving';
            v.progress = 1;
            if (v.kind === 'in') {
              // Chính thức nhập giấy vào kho!
              s.inventory[v.matId] = (s.inventory[v.matId] || 0) + v.qty;
              if (window.HTData.MATERIALS[v.matId]?.category === 'paper_roll') addPaperLot(v.matId, v.qty, s);
              pushFx(gates.in.pos + 1, 0.4, `✅ Đã dỡ ${v.cargoText}`, '#fde68a', 30);
              syncCargoVisualItems(s);
            } else {
              pushFx(0.4, gates.out.pos + 1, `🚚 Xe xuất bến!`, '#5eead4', 30);
            }
          }
        } else if (v.state === 'leaving') {
          v.progress -= minutesDelta * 0.08;
          if (v.progress <= 0) v.state = 'done';
        }
      });
    });
    s.vehicles = (s.vehicles || []).filter(v => v.state !== 'done');

    // 2. Đội xe nhà đang đi ngoài đường quay về xưởng
    (s.fleet || []).forEach(t => {
      if (t.busy) {
        t.returnLeft -= minutesDelta;
        if (t.returnLeft <= 0) {
          t.busy = false;
          t.returnLeft = 0;
          t.destLabel = '';
        }
      }
    });

    // 3. Các đơn đang trên đường tới tay khách -> khi tới nơi mới tính hoàn tất, xét đúng/trễ hạn & kiểm tra chất lượng!
    const finishedTransit = [];
    (s.inTransitOrders || []).forEach(o => {
      o.deliveryEtaLeft -= minutesDelta;
      if (o.deliveryEtaLeft <= 0) finishedTransit.push(o.id);
    });
    finishedTransit.forEach(id => finalizeDeliveredOrder(id, s));
  }

  // ===== CHỐT GIAO HÀNG TỚI TAY KHÁCH: TÍNH ĐÚNG/TRỄ HẠN, KHÁCH SOI LỖI TRẢ HÀNG, ĐỘ THÂN & LÊN CẤP =====
  function updateReputation(delta, s = state) {
    let actual = delta;
    if (delta > 0) {
      if (s.reputation >= 85) actual = delta * 0.25;
      else if (s.reputation >= 70) actual = delta * 0.5;
    }
    s.reputation = +(clamp(s.reputation + actual, 0, 100)).toFixed(2);
  }

  function finalizeDeliveredOrder(orderId, s = state) {
    const idx = s.inTransitOrders.findIndex(o => o.id === orderId);
    if (idx === -1) return;
    const order = s.inTransitOrders.splice(idx, 1)[0];
    const nowWork = toWorkMinutes(s.day, s.minute);
    const lateMinutes = Math.max(0, nowWork - order.dueWorkMin);
    const isLate = lateMinutes > 5;
    const isStrict = order.customerTrait === 'strict';

    // 1. Tính phạt trễ hạn chuẩn v5.3: trừ 8% ngay khi trễ + 10% mỗi giờ trễ, tối đa 80%
    let latePenaltyRate = 0;
    if (isLate) {
      latePenaltyRate = Math.min(0.80, 0.08 + (lateMinutes / 60) * 0.10);
    }

    // 2. Xét rủi ro khách soi ra lỗi trả hàng (khâu hỏng nặng nhất > 2% mới có rủi ro!)
    const worstDefectPct = (order.maxStageDefectRate || 0) * 100;
    let isReturnedForDefect = false;
    if (worstDefectPct > 2.0) {
      let returnChance = Math.min(0.60, (worstDefectPct - 2.0) * 0.08);
      if (isStrict) returnChance = Math.min(0.85, returnChance * 1.5);
      if (Math.random() < returnChance) isReturnedForDefect = true;
    }

    let finalRev = Math.round(order.netRevenue * (1 - latePenaltyRate));
    if (isReturnedForDefect) {
      finalRev = Math.round(finalRev * 0.70); // Bị trả hàng mất 30% tiền đơn!
      s.dailyStats.ordersReturned += 1;
      s.totalStats.ordersReturned += 1;
      updateReputation(isStrict ? -6 : -3, s);
    }

    // 3. Khách trả chậm (2 ngày sau mới chuyển khoản) vs trả tiền ngay
    if (order.customerTrait === 'slow_pay') {
      s.pendingReceivables.push({
        orderId: order.id,
        customerName: order.customerName,
        amount: finalRev,
        dueDay: s.day + 2
      });
    } else {
      s.cash += finalRev;
    }

    // 4. Cập nhật Uy tín, Độ thân khách quen (0..5) & Thống kê
    if (isLate) {
      updateReputation(isStrict ? -8 : -4, s);
      s.customerLoyalty[order.customerId] = clamp((s.customerLoyalty[order.customerId] || 0) - 2, 0, 5);
      s.dailyStats.ordersLate += 1;
      s.totalStats.ordersLate += 1;
      s.yearStats.ordersLate += 1;
      s.totalStats.onTimeStreak = 0;
      Snd().playLate();
      addRadio('packing', s.departments.packing.leaderTitle,
        `⚠️ Giao TRỄ ${order.id} cho ${order.customerName} (trễ ${Math.round(lateMinutes)}p, phạt -${Math.round(latePenaltyRate * 100)}%)${isReturnedForDefect ? ' + BỊ SOI LỖI IN (-30%)' : ''}! Thu ${formatMoneyShort(finalRev)}.`,
        'danger', null, s);
    } else {
      updateReputation(2, s);
      s.customerLoyalty[order.customerId] = clamp((s.customerLoyalty[order.customerId] || 0) + 1, 0, 5);
      s.dailyStats.ordersOnTime += 1;
      s.totalStats.ordersOnTime += 1;
      s.monthStats.onTimeOrders += 1;
      s.yearStats.ordersOnTime += 1;
      s.totalStats.onTimeStreak += 1;
      Snd().playSuccess();
      const payNote = order.customerTrait === 'slow_pay' ? ' (Khách hẹn 2 ngày nữa chuyển khoản)' : '';
      addRadio('packing', s.departments.packing.leaderTitle,
        isReturnedForDefect
          ? `⚠️ Đã giao đúng giờ ${order.id} nhưng ${order.customerName} phát hiện hàng lỗi (${worstDefectPct.toFixed(1)}%), bị trừ 30% còn ${formatMoneyShort(finalRev)}!`
          : `✅ Khách ${order.customerName} đã nhận đủ ${order.id} (${order.qty.toLocaleString('vi-VN')} ${order.unit})! +${formatMoneyShort(finalRev)}${payNote}.`,
        isReturnedForDefect ? 'warn' : 'success', null, s);
    }

    s.dailyStats.revenue += finalRev;
    s.dailyStats.ordersCompleted += 1;
    s.dailyStats.unitsProduced += order.qty;
    s.dailyStats.defectRateSum += worstDefectPct;
    s.dailyStats.defectSamples += 1;

    s.monthStats.revenue += finalRev;
    s.monthStats.defectSum += worstDefectPct;
    s.monthStats.defectCount += 1;
    s.yearStats.revenue += finalRev;

    s.totalStats.revenue += finalRev;
    s.totalStats.ordersCompleted += 1;
    s.totalStats.unitsProduced += order.qty;
    if (order.templateId === 'vo_truong_ghim') s.totalStats.schoolNotebooksDelivered += order.qty;

    // 5. Cập nhật tiến độ lên cấp (chỉ tính trong cấp hiện tại!)
    s.levelProgress.ordersInLevel += 1;
    if (order.isNotebook) s.levelProgress.notebooksInLevel += order.qty;
    if (!s.levelProgress.distinctProductsDelivered.includes(order.templateId)) {
      s.levelProgress.distinctProductsDelivered.push(order.templateId);
    }

    // 6. Nếu là đơn thuộc Bài thi lên cấp
    if (s.activeExam && s.activeExam.orderIds.includes(order.id)) {
      s.activeExam.completedIds.push(order.id);
      if (isLate) s.activeExam.lateCount += 1;
      evaluateActiveExam(s);
    }

    order.completedDay = s.day;
    order.finalRevenue = finalRev;
    order.wasLate = isLate;
    order.wasReturned = isReturnedForDefect;
    s.completedOrders.unshift(order);
    if (s.completedOrders.length > 35) s.completedOrders.length = 35;

    if (s.tutorialStep >= 3 && s.tutorialStep < 8) {
      s.tutorialStep = Math.min(8, s.tutorialStep + 1);
    }

    checkLevelReqMilestones(s);
    checkMonthlyGoals(s);
    checkAchievements(s);
  }

  // ===== KIỂM TRA ĐIỀU KIỆN LÊN CẤP & CHẤM ĐIỂM BÀI THI (1–3 SAO) =====
  function getExamRequirementStatus(s = state) {
    const nextLvl = (s.level || 1) + 1;
    const exam = window.HTData.LEVEL_EXAMS[nextLvl];
    if (!exam) return { hasNext: false, allMet: false, list: [], exam: null };

    const totalSkillTiers = Object.values(s.departments).reduce((a, d) => a + (d.skillTier || 0), 0);
    const loyal3 = Object.values(s.customerLoyalty || {}).filter(v => v >= 3).length;
    const secondMachs = (s.machines || []).filter(m => m.owned && m.isSecondMachine).length;
    const netWorth = s.cash - (s.loanDebt || 0);

    const valMap = {
      ordersInLevel: s.levelProgress.ordersInLevel,
      notebooksInLevel: s.levelProgress.notebooksInLevel,
      transportWorkers: s.transportWorkers || 0,
      reputation: Math.floor(s.reputation),
      loyalCustomers3: loyal3,
      distinctProducts: (s.levelProgress.distinctProductsDelivered || []).length,
      totalSkillTiers,
      secondMachines: secondMachs,
      ownedTrucks: (s.fleet || []).length,
      netWorth
    };

    const list = exam.reqs.map(r => {
      const cur = valMap[r.key] || 0;
      return { ...r, current: cur, done: cur >= r.target };
    });
    const nowWork = toWorkMinutes(s.day, s.minute);
    const onCooldown = nowWork < (s.examCooldownUntilWorkMin || 0);
    const allMet = list.every(x => x.done) && !s.activeExam && !onCooldown;
    return { hasNext: true, nextLevel: nextLvl, exam, list, allMet, onCooldown, cooldownLeftMin: Math.max(0, (s.examCooldownUntilWorkMin || 0) - nowWork) };
  }

  function checkLevelReqMilestones(s = state) {
    const st = getExamRequirementStatus(s);
    if (!st.hasNext) return;
    const reward = getLevelSpec(s.level).monthGoalReward || 4000000;
    st.list.forEach(item => {
      const rKey = `L${s.level}_${item.key}`;
      if (item.done && !s.levelProgress.rewardedReqKeys[rKey]) {
        s.levelProgress.rewardedReqKeys[rKey] = true;
        s.cash += reward;
        addRadio('office', 'Ban Giám Đốc', `🎯 Hoàn thành mốc lên cấp "${item.label}"! Thưởng nóng +${formatMoneyShort(reward)}!`, 'success', null, s);
      }
    });
  }

  function startLevelExam() {
    const st = getExamRequirementStatus(state);
    if (!st.hasNext) return { ok: false, msg: 'Xưởng đã đạt cấp tối đa!' };
    if (state.activeExam) return { ok: false, msg: 'Đang trong thời gian làm bài thi lên cấp!' };
    if (st.onCooldown) return { ok: false, msg: `Cần chờ ${Math.ceil(st.cooldownLeftMin)} phút nữa mới được đăng ký thi lại.` };
    if (!st.allMet) return { ok: false, msg: 'Chưa hoàn thành đủ các điều kiện trước khi vào thi!' };

    const exam = st.exam;
    const nowWork = toWorkMinutes(state.day, state.minute);
    const deadlineWorkMin = nowWork + Math.round(exam.timeLimitDays * 480);
    const orderIds = [];

    exam.orders.forEach(od => {
      const ord = generateOrder({ productId: od.productId, qty: od.qty, customerId: od.customerId, isExam: true, examDeadlineWorkMin: deadlineWorkMin }, state);
      const tpl = window.HTData.PRODUCT_TEMPLATES.find(p => p.id === ord.templateId);
      ord.status = 'active';
      ord.stages = buildProductStagesForOrder(tpl, ord.qty, ord.routeMode, false, state);
      state.activeOrders.unshift(ord);
      orderIds.push(ord.id);
    });

    state.activeExam = {
      targetLevel: exam.targetLevel,
      title: exam.title,
      startedWorkMin: nowWork,
      deadlineWorkMin,
      orderIds,
      completedIds: [],
      lateCount: 0
    };
    if (state.tutorialStep === 8) state.tutorialStep = 0;

    syncCargoVisualItems(state);
    addRadio('office', 'Hội Đồng Sát Hạch', `🏁 BẮT ĐẦU "${exam.title}"! Giao xong ${orderIds.length} đơn thi trong ${exam.timeLimitDays} ngày (tối đa được trễ 1 đơn).`, 'warn');
    Snd().playNewOrder();
    saveGame(); notify();
    return { ok: true };
  }

  function evaluateActiveExam(s = state) {
    const ex = s.activeExam;
    if (!ex) return;
    const nowWork = toWorkMinutes(s.day, s.minute);

    // Trượt ngay nếu có từ 2 đơn thi bị trễ trở lên, hoặc quá hạn quá lâu mà còn nhiều đơn chưa xong
    const unfinished = ex.orderIds.filter(id => !ex.completedIds.includes(id));
    const overdueUnfinished = nowWork > ex.deadlineWorkMin ? unfinished.length : 0;

    if (ex.lateCount + overdueUnfinished > 1) {
      s.activeExam = null;
      updateReputation(-4, s);
      s.examCooldownUntilWorkMin = nowWork + 240; // Nửa ngày sau thi lại
      addRadio('office', 'Hội Đồng Sát Hạch', `❌ Chưa đạt "${ex.title}" (quá 1 đơn trễ hạn). Uy tín -4, nửa ngày sau có thể đăng ký thi lại!`, 'danger', null, s);
      return;
    }

    if (unfinished.length === 0) {
      // ĐẬU BÀI THI LÊN CẤP!
      const totalAllowed = ex.deadlineWorkMin - ex.startedWorkMin;
      const usedTime = nowWork - ex.startedWorkMin;
      let stars = 2;
      if (ex.lateCount === 1) stars = 1;
      else if (usedTime <= totalAllowed * 0.75) stars = 3;

      const prevStars = s.examStarsByLevel[ex.targetLevel] || 0;
      s.examStarsByLevel[ex.targetLevel] = Math.max(prevStars, stars);
      s.totalStars = Object.values(s.examStarsByLevel).reduce((a, b) => a + b, 0);
      s.activeExam = null;

      promoteToLevel(ex.targetLevel, stars, s);
    }
  }

  function promoteToLevel(newLevel, stars, s = state) {
    const spec = getLevelSpec(newLevel);
    s.level = newLevel;
    s.cash += spec.capitalGrant;

    // Mở máy mới của cấp mới kèm sẵn công nhân đứng máy!
    let addedWorkers = 0;
    (spec.unlockMachines || []).forEach(mid => {
      const m = s.machines.find(x => x.id === mid);
      if (m && !m.owned) {
        m.owned = true;
        m.health = 100;
        m.assignedWorkers = m.workersNeeded;
        addedWorkers += m.workersNeeded;
      }
    });
    s.totalWorkers += addedWorkers;

    // Reset bộ đếm điều kiện trong cấp mới
    s.levelProgress.ordersInLevel = 0;
    s.levelProgress.notebooksInLevel = 0;

    // Nới sàn xưởng tự động nếu chưa sắp tay
    if (!s.layout.manualArranged) {
      buildAutoLayoutForState(s);
    } else {
      s.layout.cols = Math.max(s.layout.cols, spec.cols);
      s.layout.rows = Math.max(s.layout.rows, spec.rows);
      (spec.unlockMachines || []).forEach(mid => {
        const m = s.machines.find(x => x.id === mid);
        if (m) {
          const spot = findFreeSpot(m.id, m.gridW, m.gridH, m.defX, m.defY, s);
          if (spot) s.layout.positions[m.id] = { x: spot.x, y: spot.y, rot: 0 };
        }
      });
      redrawSmartWalkways(s);
      computeLayoutEfficiency(s);
    }

    if (!silentSim && window.HTActors && window.HTActors.syncActorsWithFactory) {
      window.HTActors.syncActorsWithFactory(s);
    }

    addRadio('office', 'Ban Giám Đốc',
      `🎉 THĂNG HẠNG CẤP ${newLevel}: "${spec.name}" (${'⭐'.repeat(stars)})! Nhận vốn góp +${formatMoneyShort(spec.capitalGrant)}. ${spec.perkText}`,
      'success', null, s);

    // Gợi ý chuyển từ Sổ tay sang Chạm báo ở Cấp 2
    if (newLevel >= 2 && s.reportMode === 'paper' && !s.askedDigitalPrompt) {
      s.askedDigitalPrompt = true;
      addRadio('office', 'Cố vấn Quản trị',
        '💡 Xưởng đã rộng hơn, ghi sổ tay sẽ làm mỗi khâu trễ tới 2 giờ! Hãy bật "📱 Chạm báo (1p)" để hàng chảy liền mạch!',
        'warn', { type: 'switch_digital', payload: null, label: '📱 Chuyển sang Chạm báo 1p ngay' }, s);
    }

    checkAchievements(s);
  }

  // ===== VẬN CHUYỂN NỘI BỘ THẬT GIỮA CÁC KHÂU (Hàng không tự nhảy!) =====
  function getCarryDurationMinutes(fromBlock, toBlock, crates, s = state) {
    const dist = (fromBlock && toBlock)
      ? (Math.abs((fromBlock.x + fromBlock.w / 2) - (toBlock.x + toBlock.w / 2)) + Math.abs((fromBlock.y + fromBlock.h / 2) - (toBlock.y + toBlock.h / 2)))
      : 5;
    const hasWalkwayBoost = (s.layout && s.layout.walkways && s.layout.walkways.length >= 10) ? 0.6 : 1.0; // Đi trên lối đi nhanh gần gấp đôi!
    const clutterSlow = 1 + Math.min(1.1, (s.aisleOverflowCrates || 0) * 0.18); // Kho đầy tràn ra lối đi làm người đi chậm hẳn!
    const teamFast = (s.transportWorkers || 0) >= 3 ? 0.8 : 1.0; // Từ 3 người đội vận chuyển nhanh thêm 20%

    let trips = Math.max(1, crates);
    let speedMult = 1.0;
    if (crates <= 0.2) {
      trips = 1; // Ôm tay hàng nhỏ
    } else if ((s.forkliftCount || 0) > 0) {
      trips = Math.ceil(crates / 2); // Xe nâng máy chở 2 kiện/chuyến, nhanh gần gấp đôi
      speedMult = 0.55;
    }

    return Math.max(1.5, +(dist * 0.65 * trips * hasWalkwayBoost * clutterSlow * teamFast * speedMult).toFixed(1));
  }

  function assignCarrierForOrder(order, st, fromMachine, nextMachineType, s = state) {
    const wf = getWorkforceSummary(s);
    const activeTransportCarriers = (s.transportTasks || []).filter(t => t.carrierSource === 'transport_team').length;

    let carrierSource = 'manager';
    let pulledMachineId = null;

    if ((s.transportWorkers || 0) > activeTransportCarriers) {
      carrierSource = 'transport_team';
    } else if ((s.transportWorkers || 0) === 0) {
      carrierSource = 'manager'; // Chưa lập bộ phận vận chuyển thì quản lý tự chở!
    } else if (wf.idlePool > 0) {
      carrierSource = 'idle_worker';
    } else {
      // Phải rút tạm thợ đang đứng máy đi đẩy hàng -> máy đó bị chậm/dừng tạm thời!
      carrierSource = 'pulled_operator';
      pulledMachineId = fromMachine ? fromMachine.id : null;
    }

    const blocks = getLayoutBlocks(s);
    const bFrom = fromMachine ? blocks.find(b => b.id === fromMachine.id) : blocks[0];
    const bTo = nextMachineType
      ? blocks.find(b => b.machine && b.machine.type === nextMachineType)
      : blocks.find(b => b.kind === 'rack_finished');

    const duration = getCarryDurationMinutes(bFrom, bTo, order.crates || 1, s);
    st.waitingTransport = true;
    st.transportLeft = duration;

    const task = {
      id: 'TR-' + (cargoSeq++),
      orderId: order.id,
      crates: order.crates || 1,
      carrierSource,
      pulledMachineId,
      fromX: bFrom ? bFrom.x + bFrom.w / 2 : 2,
      fromY: bFrom ? bFrom.y + bFrom.h / 2 : 2,
      toX: bTo ? bTo.x + bTo.w / 2 : 3,
      toY: bTo ? bTo.y + bTo.h / 2 : 8,
      left: duration,
      total: duration
    };
    s.transportTasks.push(task);

    if (!silentSim && window.HTActors && window.HTActors.dispatchVisualCarry) {
      window.HTActors.dispatchVisualCarry(s, task);
    }
  }

  // ===== AI TỰ ĐỘNG CHO 3 VAI NGƯỜI CHƠI KHÔNG CẦM =====
  function runAiRoles(minutesDelta, s = state) {
    // 1. AI QUẢN LÝ: Chỉ nhận đơn dự tính Kịp hạn, bỏ đơn ép giá, ngưng nhận khi >= 11 lệnh
    if (s.role !== 'manager') {
      const totalActive = s.activeOrders.length + s.readyToShipOrders.length;
      if (totalActive < 11 && s.incomingOrders.length > 0) {
        s.incomingOrders.slice().forEach(o => {
          if (s.activeOrders.length >= 11) return;
          if (o.isLowball) {
            // Bỏ đơn ép giá 55%
            const idx = s.incomingOrders.findIndex(x => x.id === o.id);
            if (idx !== -1) s.incomingOrders.splice(idx, 1);
            return;
          }
          if (o.feasibility === 'on_time') {
            acceptOrder(o.id, o.recommendedRoute, false, s);
          }
        });
      }
    }

    // 2. AI TỔ TRƯỞNG: Mỗi 5 phút sắp lại người theo khối lượng việc các máy
    if (s.role !== 'leader' && s.minute >= (s.aiLeaderNextTick || 0)) {
      s.aiLeaderNextTick = s.minute + 5;
      const owned = s.machines.filter(m => m.owned);
      const demandByMach = {};
      owned.forEach(m => { demandByMach[m.id] = 0; });
      s.activeOrders.forEach(o => {
        const st = o.stages[o.currentStageIdx];
        if (!st) return;
        const m = owned.find(x => x.id === o.assignedMachineId) || owned.find(x => x.type === st.machineType);
        if (m) demandByMach[m.id] = (demandByMach[m.id] || 0) + 1;
      });
      // Điều người từ máy không có việc sang máy đang thiếu người và có lệnh chờ
      const poolAvail = Math.max(0, s.totalWorkers - (s.transportWorkers || 0));
      let used = 0;
      const sortedMachs = owned.slice().sort((a, b) => (demandByMach[b.id] || 0) - (demandByMach[a.id] || 0));
      sortedMachs.forEach(m => {
        const want = demandByMach[m.id] > 0 ? m.workersNeeded : Math.min(1, m.workersNeeded);
        const give = Math.min(want, Math.max(0, poolAvail - used));
        m.assignedWorkers = give;
        used += give;
      });
      // Phân phối nốt người dư vào các máy chính
      let rem = poolAvail - used;
      for (const m of sortedMachs) {
        if (rem <= 0) break;
        const cap = m.workersNeeded + 1;
        if (m.assignedWorkers < cap) {
          const add = Math.min(rem, cap - m.assignedWorkers);
          m.assignedWorkers += add;
          rem -= add;
        }
      }
      // AI tự bảo trì máy nếu độ bền < 32% và xưởng sẵn tiền
      owned.forEach(m => {
        if (m.health < 32 && m.stopLeft <= 0 && s.cash > 15000000) {
          maintainMachine(m.id, s);
        }
      });
    }

    // 3. AI THỢ MÁY: Máy nào người chơi không trực tiếp đứng ở vai Thợ máy thì chạy tốc độ Vừa & tự sạch
    s.machines.filter(m => m.owned).forEach(m => {
      const playerStandingHere = (s.role === 'operator' && s.operatorMachineId === m.id);
      if (!playerStandingHere) {
        m.operatorSpeed = 'normal';
        m.dirtiness = Math.max(0, (m.dirtiness || 0) - minutesDelta * 0.2);
      }
    });

    // 4. AI KHO & GIAO: Tự mua giấy khi sắp thiếu, gom gần đầy xe hoặc đơn sát hạn thì xuất xe đi giao
    if (s.role !== 'logistics') {
      const incomingPaperTypes = new Set((s.vehicles || []).filter(v => v.kind === 'in').map(v => v.matId));
      // Tính tổng giấy cần cho đơn đang chờ + kho dự phòng tối thiểu
      Object.values(window.HTData.MATERIALS).forEach(m => {
        if (m.id === 'paper_couche' && s.level < 3) return;
        if (m.id === 'paper_writing' && s.level < 2) return;
        if (incomingPaperTypes.has(m.id)) return;
        const cur = s.inventory[m.id] || 0;
        let pendingNeed = 0;
        s.incomingOrders.forEach(o => { pendingNeed += (o.reqMaterials[m.id] || 0); });
        if (cur < Math.max(m.minAlert, pendingNeed)) {
          const cost = Math.round(m.batchBuy * m.basePrice * (m.category === 'paper_roll' ? s.paperPriceMult : 1));
          if (s.cash > cost + 4000000) buyMaterial(m.id, null, s);
        }
      });

      // Tự ghép chuyến xe tải khi đủ >= 3 kiện hoặc có đơn còn dưới 95 phút nữa tới hạn
      if (s.readyToShipOrders.length > 0) {
        const nowWork = toWorkMinutes(s.day, s.minute);
        const totalReadyCrates = s.readyToShipOrders.reduce((a, o) => a + (o.remainingShipCrates || o.crates || 1), 0);
        const hasUrgent = s.readyToShipOrders.some(o => (o.dueWorkMin - nowWork) <= 110);
        if (totalReadyCrates >= 3 || hasUrgent || s.readyToShipOrders.length >= 2) {
          dispatchDeliveryTrip(false, null, s);
        }
      }
    }
  }

  // ===== CHUYỂN KHÂU KHI XONG BÁO SỐ & VẬN CHUYỂN =====
  function finishStageAndMoveOrder(order, st, s = state) {
    const mach = order.assignedMachineId ? s.machines.find(m => m.id === order.assignedMachineId) : null;
    if (mach) {
      mach.outBufferCrates = Math.max(0, (mach.outBufferCrates || 0) - 1);
      pushBlockFx(mach.id, `✓ ${order.id}`, '#38bdf8', s);
    }

    order.maxStageDefectRate = Math.max(order.maxStageDefectRate || 0, st.defectRate || 0);
    const waste = (st.startupWasteUnits || 0) + Math.round(order.qty * (st.defectRate || 0.01));
    order.wasteUnits = (order.wasteUnits || 0) + waste;

    order.assignedMachineId = null;
    order.currentStageIdx += 1;

    if (order.currentStageIdx >= order.stages.length) {
      // Đã đóng thùng carton xong -> chuyển sang Kho Thành Phẩm chờ ghép chuyến xe tải!
      order.status = 'ready_to_ship';
      order.remainingShipCrates = order.crates;
      s.activeOrders = s.activeOrders.filter(x => x.id !== order.id);
      s.readyToShipOrders.push(order);
      addRadio('packing', s.departments.packing.leaderTitle, `📦 ${order.id} đã đóng xong ${order.crates} kiện thùng carton vàng vào kho Thành Phẩm, sẵn sàng lên xe!`, 'info', null, s);
    }
    syncCargoVisualItems(s);
  }

  function tapReportOrder(orderId, s = state) {
    const order = s.activeOrders.find(o => o.id === orderId);
    if (!order) return { ok: false };
    const st = order.stages[order.currentStageIdx];
    if (!st || !st.awaitingReport) return { ok: false };
    st.awaitingReport = false;
    st.reportWaitLeft = 0;
    s.totalStats.digitalTapReports += 1;
    const mach = order.assignedMachineId ? s.machines.find(m => m.id === order.assignedMachineId) : null;
    const nextSt = order.stages[order.currentStageIdx + 1];
    assignCarrierForOrder(order, st, mach, nextSt ? nextSt.machineType : null, s);
    Snd().playTap();
    checkAchievements(s);
    saveGame(); notify();
    return { ok: true };
  }

  // ===== VÒNG LẶP MÔ PHỎNG CHÍNH (TICK) =====
  function tick(deltaSec, targetState = state) {
    const s = targetState;
    if (!s || s.speed === 0 || s.pausedForModal || s.pendingEvent || s.daySummary || s.yearSummary || s.bankruptPrompt) return;
    // Dừng thời gian ở 3 bước đầu của hướng dẫn Cấp 1 (chuẩn v5.3)
    if (!silentSim && s.tutorialStep >= 1 && s.tutorialStep <= 2) return;

    let importantChange = false;
    // 1 phút game = 0,67s ở 1x => 1.5 phút game / giây thực ở 1x
    const minutesDelta = deltaSec * 1.5 * s.speed;
    s.minute += minutesDelta;

    // Bỏ qua giờ nghỉ trưa 11:00 -> 13:00
    if (s.minute >= MORNING_END && s.minute < AFTERNOON_START) {
      const over = s.minute - MORNING_END;
      s.minute = AFTERNOON_START + over;
      s.nextOrderSpawnMinute += 120;
      s.nextEventMinute += 120;
      if (s.aiLeaderNextTick) s.aiLeaderNextTick += 120;
      importantChange = true;
    }

    // 1. Giảm thời gian chờ các đơn khách đang hỏi (150 phút)
    s.incomingOrders.slice().forEach(o => {
      o.waitExpireLeft -= minutesDelta;
      if (o.waitExpireLeft <= 40 && !o.warnedExpiring) {
        o.warnedExpiring = true;
        importantChange = true;
        addRadio('office', 'Phòng Kinh doanh', `⏰ Khách ${o.customerName} chỉ còn chờ trả lời ${o.id} chưa đầy 40 phút nữa!`, 'warn', null, s);
      }
      if (o.waitExpireLeft <= 0) {
        s.incomingOrders = s.incomingOrders.filter(x => x.id !== o.id);
        importantChange = true;
        addRadio('office', 'Phòng Kinh doanh', `Khách ${o.customerName} hết giờ chờ đã chuyển đơn ${o.id} sang xưởng khác.`, 'info', null, s);
      }
    });

    // 2. Sinh đơn hàng mới theo nhịp Uy tín, Cấp xưởng & Mùa vụ
    if (s.minute >= s.nextOrderSpawnMinute) {
      if (s.incomingOrders.length < 3) {
        const ord = generateOrder({}, s);
        s.incomingOrders.push(ord);
        importantChange = true;
        pushBlockFx('block_office', `📋 ${ord.id}`, '#38bdf8', s);
        Snd().playNewOrder();
        addRadio('office', 'Khách hỏi đơn',
          `${ord.customerName} hỏi đặt ${ord.qty.toLocaleString('vi-VN')} ${ord.unit} ${ord.name} (${ord.feasibility === 'on_time' ? '🟢 Kịp' : '🟠 Dễ trễ'}${ord.isLowball ? ' · Ép giá' : ''}).`,
          ord.feasibility === 'risk_late' ? 'warn' : 'info', null, s);
      }
      const baseWait = randInt(38, 75);
      const repSpeed = 1 / (1 + (clamp(s.reputation, 0, 100) / 100)); // Uy tín 100 nhanh gấp đôi uy tín 0
      const lvlSpeed = Math.max(0.62, 1.08 - s.level * 0.07);
      const seasonMult = s.level >= 3 ? (1 / getSeason(s).demandMult) : 1.0;
      const busyBrake = (s.activeOrders.length > 8) ? 1.45 : 1.0;
      s.nextOrderSpawnMinute = s.minute + Math.max(16, Math.round(baseWait * repSpeed * lvlSpeed * seasonMult * busyBrake));
    }

    // 3. Cập nhật nâng tầng kệ kho & lắp đặt máy
    if (s.rackUpgradeTask) {
      s.rackUpgradeTask.left -= minutesDelta;
      if (s.rackUpgradeTask.left <= 0) {
        s.rackLevel = s.rackUpgradeTask.targetLevel;
        s.rackUpgradeTask = null;
        importantChange = true;
        getWarehouseCapacity(s);
        addRadio('cut_wh', s.departments.cut_wh.leaderTitle, `🏗️ Đã lắp xong Kệ kho Tầng ${s.rackLevel}! Sức chứa kho tăng mạnh!`, 'success', null, s);
      }
    }

    Object.values(s.departments).forEach(d => {
      if (d.moraleBoostLeft > 0) d.moraleBoostLeft = Math.max(0, d.moraleBoostLeft - minutesDelta);
      if (d.moralePenaltyLeft > 0) d.moralePenaltyLeft = Math.max(0, d.moralePenaltyLeft - minutesDelta);
    });

    // 4. Cập nhật tác vụ công nhân/xe nâng đẩy hàng giữa các khâu
    s.transportTasks.forEach(t => { t.left -= minutesDelta; });
    s.transportTasks = s.transportTasks.filter(t => t.left > 0);

    // 5. Cập nhật Xe giấy, Xe giao hàng & chốt đơn tới tay khách
    tickVehiclesAndDeliveries(minutesDelta, s);

    // 6. Chạy AI cho 3 vai người chơi không cầm
    runAiRoles(minutesDelta, s);

    // 7. Tình huống bất ngờ (mỗi 45..95 phút): thuộc vai đang cầm -> mở hộp hỏi; vai khác -> AI tự xử sau 6 phút!
    if (s.aiBackgroundEvent) {
      s.aiBackgroundEvent.left -= minutesDelta;
      if (s.aiBackgroundEvent.left <= 0) {
        const bgEv = s.aiBackgroundEvent.ev;
        s.aiBackgroundEvent = null;
        const aiChoiceIdx = Math.max(0, bgEv.choices.findIndex(c => c.isAiDefault));
        applyEventChoice(bgEv, aiChoiceIdx, true, s);
        importantChange = true;
      }
    }
    if (!silentSim && s.minute >= s.nextEventMinute && s.minute < DAY_END - 35 && s.tutorialStep === 0) {
      s.nextEventMinute = s.minute + randInt(48, 95);
      const pool = [];
      window.HTData.EVENTS.forEach(ev => {
        const belongsToPlayer = (ev.role === s.role) || (s.role === 'operator' && ev.alsoOperator);
        const weight = belongsToPlayer ? 3 : 1; // Vai đang cầm dễ gặp gấp 3!
        for (let i = 0; i < weight; i++) pool.push(ev);
      });
      const chosenEv = pick(pool);
      const belongsToPlayer = (chosenEv.role === s.role) || (s.role === 'operator' && chosenEv.alsoOperator);
      if (belongsToPlayer) {
        s.pendingEvent = chosenEv;
        s.pausedForModal = true;
        Snd().playWarn();
        notify('action');
        return;
      } else {
        s.aiBackgroundEvent = { ev: chosenEv, left: 6 };
      }
    }

    // 8. Chạy từng máy & từng lệnh sản xuất
    const busyMachines = new Set();
    let runningSoundCount = 0;

    // Giảm bộ đếm dừng/chậm/vệ sinh trên từng máy
    s.machines.filter(m => m.owned).forEach(m => {
      if (m.cleaningLeft > 0) {
        m.cleaningLeft = Math.max(0, m.cleaningLeft - minutesDelta);
        m.status = 'cleaning';
        busyMachines.add(m.id);
        if (m.cleaningLeft <= 0) { m.dirtiness = 0; m.status = 'idle'; importantChange = true; }
      } else if (m.stopLeft > 0) {
        m.stopLeft = Math.max(0, m.stopLeft - minutesDelta);
        m.status = 'stopped';
        busyMachines.add(m.id);
        if (m.stopLeft <= 0) { m.status = 'idle'; importantChange = true; }
      }
      if (m.slowLeft > 0) m.slowLeft = Math.max(0, m.slowLeft - minutesDelta);
      if (m.boostLeft > 0) m.boostLeft = Math.max(0, m.boostLeft - minutesDelta);
    });

    s.activeOrders.slice().forEach(order => {
      const st = order.stages[order.currentStageIdx];
      if (!st) return;

      // a) Đang được công nhân/xe nâng đẩy sang khâu kế tiếp
      if (st.waitingTransport) {
        st.transportLeft -= minutesDelta;
        if (st.transportLeft <= 0) {
          st.waitingTransport = false;
          st.transportLeft = 0;
          importantChange = true;
          finishStageAndMoveOrder(order, st, s);
        }
        return;
      }

      // b) Đang chờ báo số liệu (Ghi sổ tay 10..120p vs Chạm báo 1p!)
      if (st.awaitingReport) {
        st.reportWaitLeft -= minutesDelta;
        s.dailyStats.waitingReportMinutes += minutesDelta;
        s.monthStats.waitReportMin += minutesDelta;
        if (order.assignedMachineId) {
          busyMachines.add(order.assignedMachineId);
          const m = s.machines.find(x => x.id === order.assignedMachineId);
          if (m) { m.status = 'waiting_report'; m.stagePct = 100; }
        }
        if (st.reportWaitLeft <= 0) {
          st.awaitingReport = false;
          st.reportWaitLeft = 0;
          importantChange = true;
          const m = order.assignedMachineId ? s.machines.find(x => x.id === order.assignedMachineId) : null;
          const nextSt = order.stages[order.currentStageIdx + 1];
          assignCarrierForOrder(order, st, m, nextSt ? nextSt.machineType : null, s);
        }
        return;
      }

      // c) Chọn máy khả dụng cho khâu hiện tại (hỗ trợ Máy số 2 chạy song song chung hàng đợi!)
      let machine = null;
      if (order.assignedMachineId) {
        const prev = s.machines.find(m => m.id === order.assignedMachineId && m.owned && m.status !== 'broken' && !busyMachines.has(m.id));
        if (prev && prev.type === st.machineType) machine = prev;
      }
      if (!machine) {
        machine = s.machines.find(m => m.owned && m.type === st.machineType && m.status !== 'broken' && !busyMachines.has(m.id));
      }
      if (!machine) return;

      busyMachines.add(machine.id);
      order.assignedMachineId = machine.id;
      machine.currentOrderId = order.id;

      // Nếu bên cạnh máy hết chỗ để hàng đầu ra -> máy phải tạm dừng chờ dọn!
      if ((machine.outBufferCrates || 0) >= (machine.maxOutBufferCrates || 2) + ((s.racks || []).filter(r => r.kind === 'rack_buffer').length)) {
        machine.status = 'blocked_out';
        return;
      }

      const dept = s.departments[machine.deptId];
      const skillTier = dept ? (dept.skillTier || 0) : 0;

      // d) Khâu canh máy trước mỗi lệnh (chạy tiếp cùng mặt hàng giảm còn 40%, riêng dây chuyền vở luôn canh đủ 120p)
      if (!st.setupDone) {
        if (machine.setupTotal <= 0) {
          const sameProdMult = (machine.lastProductId === order.templateId && machine.type !== 'autoline') ? 0.4 : 1.0;
          const skillSetupMult = Math.max(0.65, 1 - skillTier * 0.10);
          machine.setupTotal = Math.max(1, +(st.baseSetupMinutes * sameProdMult * skillSetupMult).toFixed(1));
          machine.setupLeft = machine.setupTotal;
        }
        machine.status = 'setup';
        const effWorkers = getEffectiveMachineWorkers(machine, s);
        if (effWorkers <= 0) return;
        const staffMult = clamp(effWorkers / machine.workersNeeded, 0.25, 1.15);
        machine.setupLeft -= minutesDelta * staffMult;
        if (machine.setupLeft <= 0) {
          st.setupDone = true;
          machine.setupTotal = 0;
          machine.setupLeft = 0;
          machine.lastProductId = order.templateId;
        }
        return;
      }

      // e) Tính tốc độ chạy thật = gốc × bậc máy × sức người × tốc độ thợ × độ bền × tinh thần × mặt bằng
      const effWorkers = getEffectiveMachineWorkers(machine, s);
      if (effWorkers <= 0) {
        machine.status = 'stopped';
        return;
      }
      machine.status = 'running';
      runningSoundCount++;

      const tierMult = Math.pow(1.35, (machine.tier || 1) - 1);
      const rawRatio = effWorkers / machine.workersNeeded;
      const staffMult = rawRatio <= 1 ? rawRatio : Math.min(1.15, 1 + (rawRatio - 1) * 0.15);
      const opSpeedMult = machine.operatorSpeed === 'slow' ? 0.75 : (machine.operatorSpeed === 'fast' ? 1.30 : 1.0);
      const healthMult = machine.health < 40 ? (0.45 + (machine.health / 40) * 0.55) : 1.0;
      const moraleMult = (dept && dept.moraleBoostLeft > 0) ? 1.15 : ((dept && dept.moralePenaltyLeft > 0) ? 0.95 : 1.0);
      const slowPenalty = machine.slowLeft > 0 ? 0.5 : 1.0;
      const boostMult = machine.boostLeft > 0 ? 1.20 : 1.0;
      const layoutMult = clamp((s.layout ? s.layout.efficiency : 100) / 100, 0.8, 1.25);

      const speedCombined = tierMult * staffMult * opSpeedMult * healthMult * moraleMult * slowPenalty * boostMult * layoutMult;
      st.progress += minutesDelta * speedCombined;
      machine.stagePct = Math.min(100, Math.round((st.progress / Math.max(1, st.workRequired)) * 100));

      // Tính tỉ lệ hàng hỏng thực tế của khâu
      const baseDefect = machine.operatorSpeed === 'slow' ? 0.006 : (machine.operatorSpeed === 'fast' ? 0.045 : 0.013);
      const dirtPenalty = ((machine.dirtiness || 0) / 100) * 0.025;
      const lowHealthPenalty = machine.health < 40 ? 0.018 : 0;
      const skillDefectMult = Math.max(0.4, 1 - skillTier * 0.20);
      st.defectRate = Math.max(st.defectRate || 0, +((baseDefect + dirtPenalty + lowHealthPenalty) * skillDefectMult).toFixed(4));

      // Độ bền giảm ~12% sau 1 ngày (480 phút) chạy liên tục
      const wearRate = (12 / 480) * (machine.operatorSpeed === 'fast' ? 1.35 : 1.0);
      machine.health = clamp(machine.health - minutesDelta * wearRate, 0, 100);

      // Máy bẩn dần khi người chơi trực tiếp đứng máy ở vai Thợ máy
      if (s.role === 'operator' && s.operatorMachineId === machine.id) {
        machine.dirtiness = clamp((machine.dirtiness || 0) + minutesDelta * 0.22, 0, 100);
      }

      if (machine.health <= 3 && machine.status !== 'broken') {
        machine.status = 'broken';
        importantChange = true;
        pushBlockFx(machine.id, '⚠️ HỎNG MÁY!', '#ef4444', s);
        addRadio(machine.deptId, dept.leaderTitle, `🚨 ${machine.name} quá mòn đã dừng máy! Cần bảo trì ngay!`, 'danger', {
          type: 'maintain_machine', payload: machine.id, label: `🔧 Bảo trì ${machine.code}`
        }, s);
        return;
      }

      // Cập nhật dự tính phút còn lại của đơn
      const remCur = Math.max(0, st.workRequired - st.progress);
      const remNext = order.stages.slice(order.currentStageIdx + 1).reduce((a, x) => a + x.baseSetupMinutes + x.workRequired, 0);
      order.estRemainingMin = Math.round(remCur + remNext + order.tripMinutes);

      // f) Khi máy chạy xong khâu!
      if (st.progress >= st.workRequired) {
        st.progress = st.workRequired;
        machine.outBufferCrates = (machine.outBufferCrates || 0) + 1;
        machine.unitsToday = (machine.unitsToday || 0) + order.qty;
        importantChange = true;

        const waitTime = s.reportMode === 'digital' ? 1 : (s.level === 1 ? 10 : (s.paperReportDelay || 120));
        s.dailyStats.reportCount += 1;
        s.monthStats.reportCount += 1;
        if (s.reportMode === 'digital') {
          s.totalStats.digitalTapReports += 1;
          s.totalStats.digitalWaitSamples.push(1);
          if (s.totalStats.digitalWaitSamples.length > 40) s.totalStats.digitalWaitSamples.shift();
        } else {
          s.totalStats.paperWaitSamples.push(waitTime);
          if (s.totalStats.paperWaitSamples.length > 40) s.totalStats.paperWaitSamples.shift();
        }

        st.awaitingReport = true;
        st.reportWaitLeft = waitTime;
        machine.status = 'waiting_report';
        machine.stagePct = 100;

        if (waitTime >= 15) {
          addRadio(machine.deptId, dept.leaderTitle,
            `📝 ${order.id} xong "${st.name}" — đang chờ chuyển sổ tay (${waitTime}p). Bấm Chạm báo để chạy tiếp ngay!`,
            'warn', { type: 'tap_report', payload: order.id, label: `✅ Chạm báo xong ${order.id}` }, s);
        }
      }
    });

    // 9. Cấp 6: Chạy lô in Vở Thương Hiệu Nhà Mình nếu đang đặt in
    if (s.level >= 6 && s.ownBrand && s.ownBrand.printingBatch) {
      const batch = s.ownBrand.printingBatch;
      const idleAuto = s.machines.find(m => m.owned && m.type === 'autoline' && !busyMachines.has(m.id) && m.status !== 'broken');
      if (idleAuto) {
        busyMachines.add(idleAuto.id);
        idleAuto.status = 'running';
        idleAuto.currentOrderId = 'VỞ-NHÀ';
        runningSoundCount++;
        batch.progress += minutesDelta * Math.pow(1.35, (idleAuto.tier || 1) - 1);
        idleAuto.stagePct = Math.min(100, Math.round((batch.progress / batch.workRequired) * 100));
        if (batch.progress >= batch.workRequired) {
          s.ownBrand.stockUnits += batch.qty;
          s.ownBrand.printingBatch = null;
          idleAuto.stagePct = 0;
          importantChange = true;
          pushBlockFx(idleAuto.id, `👑 +${batch.qty.toLocaleString('vi-VN')} Vở nhà!`, '#fbbf24', s);
          addRadio('autoline', 'Thương hiệu Vở Nhà', `🎉 Đã in xong ${batch.qty.toLocaleString('vi-VN')} cuốn "${s.ownBrand.designName}" đưa vào kho bán!`, 'success', null, s);
        }
      }
    }

    // Đặt lại trạng thái idle cho các máy không bận
    s.machines.forEach(m => {
      if (m.owned && m.status !== 'broken' && !busyMachines.has(m.id)) {
        m.status = 'idle';
        m.currentOrderId = null;
        m.stagePct = 0;
      }
    });

    Snd().tickHum(runningSoundCount, false);

    // Kiểm tra hạn bài thi nếu đang thi
    if (s.activeExam) evaluateActiveExam(s);

    // Cập nhật nhân vật 2.5D đi lại trên sàn
    if (!silentSim && window.HTActors && window.HTActors.tick) {
      window.HTActors.tick(s, minutesDelta);
    }

    if (s.minute >= DAY_END) {
      finishDay(s);
      importantChange = true;
    }

    if (!silentSim) {
      const nowMs = performance.now();
      if (importantChange) {
        lastTickNotifyAt = nowMs;
        syncCargoVisualItems(s);
        notify('action');
      } else if (nowMs - lastTickNotifyAt >= 260) {
        lastTickNotifyAt = nowMs;
        notify('tick');
      }
    }
  }

  // ===== CUỐI NGÀY: CA ĐÊM (+3H), BÁN VỞ NHÀ MÌNH (CẤP 6), TRẢ LƯƠNG, KHÁCH TRẢ CHẬM & KIỂM TRA VỐN =====
  function finishDay(s = state) {
    s.minute = DAY_END;
    s.daysPlayed = (s.daysPlayed || 0) + 1;
    const lvlSpec = getLevelSpec(s.level);

    // 1. Ca đêm (từ Cấp 5): máy đang dở lệnh chạy thêm 3 giờ (180 phút), trả thêm 0,2tr/người, máy mòn thêm 5%
    if (s.level >= 5 && s.nightShiftEnabled) {
      let nightWorkers = 0;
      s.activeOrders.forEach(o => {
        const st = o.stages[o.currentStageIdx];
        const m = o.assignedMachineId ? s.machines.find(x => x.id === o.assignedMachineId) : null;
        if (st && m && !st.awaitingReport && !st.waitingTransport) {
          st.progress = Math.min(st.workRequired, st.progress + 180 * Math.pow(1.35, (m.tier || 1) - 1));
          m.health = clamp(m.health - 5, 5, 100);
          nightWorkers += (m.assignedWorkers || m.workersNeeded);
        }
      });
      if (nightWorkers > 0) {
        const nightCost = nightWorkers * 200000;
        s.cash -= nightCost;
        s.dailyStats.nightShiftCost = nightCost;
      }
    }

    // 2. Thu tiền khách trả chậm đến hạn hôm nay
    const dueRec = (s.pendingReceivables || []).filter(r => r.dueDay <= s.day);
    dueRec.forEach(r => {
      s.cash += r.amount;
      addRadio('office', 'Kế toán Công nợ', `💵 Khách ${r.customerName} đã thanh toán công nợ đơn ${r.orderId}: +${formatMoneyShort(r.amount)}.`, 'success', null, s);
    });
    s.pendingReceivables = (s.pendingReceivables || []).filter(r => r.dueDay > s.day);

    // 3. Cấp 6: Chốt doanh số bán Vở Thương Hiệu Nhà Mình theo sức mua thị trường
    if (s.level >= 6 && s.ownBrand) {
      const ob = s.ownBrand;
      if (ob.stockUnits > 0) {
        const seasonMult = getSeason(s).demandMult;
        const priceObj = window.HTData.BRAND_PRICES.find(p => p.id === ob.priceTier) || window.HTData.BRAND_PRICES[1];
        const tierObj = window.HTData.BRAND_TIERS[ob.brandTier || 0] || window.HTData.BRAND_TIERS[0];
        const repFactor = 0.6 + (s.reputation / 100) * 0.8;
        const dailyDemand = Math.round(1800 * seasonMult * priceObj.demandMult * ob.freshness * repFactor * tierObj.demandBonus);
        const sold = Math.min(ob.stockUnits, dailyDemand);
        const rev = sold * priceObj.price;
        ob.stockUnits -= sold;
        ob.totalSold += sold;
        s.cash += rev;
        s.dailyStats.revenue += rev;
        s.dailyStats.brandSoldToday = sold;
        s.dailyStats.brandRevenueToday = rev;
        s.monthStats.revenue += rev;
        s.yearStats.revenue += rev;
        s.totalStats.revenue += rev;

        // Phí lưu kho vở tồn
        const holdCost = Math.round(ob.stockUnits * 80);
        s.cash -= holdCost;
        s.dailyStats.otherCost += holdCost;

        // Kiểm tra thăng bậc Thương hiệu vở (tới Vở quốc dân!)
        window.HTData.BRAND_TIERS.forEach(bt => {
          if (bt.tier > ob.brandTier && ob.totalSold >= bt.soldTarget) {
            ob.brandTier = bt.tier;
            s.cash += bt.reward;
            addRadio('office', 'Thương Hiệu Vở Nhà', `👑 THĂNG BẬC THƯƠNG HIỆU "${bt.name}"! Thưởng +${formatMoneyShort(bt.reward)} & sức mua tăng +25%!`, 'success', null, s);
          }
        });
      }
      if (ob.hasDesign) {
        ob.freshness = Math.max(0.35, +(ob.freshness - 0.05).toFixed(2)); // Mẫu cũ đi 5%/ngày, thấp nhất 35%
      }
    }

    // 4. Chi hằng ngày: lương 0,35tr/người + chi phí cố định theo cấp + lãi vay 0,5%/ngày
    const wages = s.totalWorkers * window.HTData.LOGISTICS_CONFIG.workerDailyWage;
    const fixed = lvlSpec.fixedDailyCost;
    const interest = Math.round((s.loanDebt || 0) * 0.005);
    s.cash -= (wages + fixed + interest);
    s.dailyStats.wageCost = wages;
    s.dailyStats.fixedCost = fixed;
    s.dailyStats.interestCost = interest;

    // Cuối ngày nếu uy tín > 60 thì tự giảm nhẹ 1 để đòi hỏi duy trì phong độ (chuẩn v5.3)
    if (s.reputation > 60) s.reputation = Math.max(60, +(s.reputation - 1).toFixed(2));

    // Kiểm tra âm quá mức báo động 2 ngày liên tiếp -> buộc chọn Gom nợ trả dần hoặc Chơi lại
    if (s.cash < -lvlSpec.dangerNegative) s.negativeDaysStreak += 1;
    else s.negativeDaysStreak = 0;

    const totalExp = s.dailyStats.materialCost + wages + fixed + interest + s.dailyStats.maintainCost + s.dailyStats.otherCost + (s.dailyStats.nightShiftCost || 0);
    const netProfit = s.dailyStats.revenue - totalExp;
    s.totalStats.profit += netProfit;

    checkMonthlyGoals(s);
    checkAchievements(s);

    if (silentSim) {
      startNextDay(s);
      return;
    }

    if (s.negativeDaysStreak >= 2) {
      s.bankruptPrompt = true;
      s.pausedForModal = true;
      saveGame();
      return;
    }

    const avgWait = s.dailyStats.reportCount > 0 ? Math.round(s.dailyStats.waitingReportMinutes / s.dailyStats.reportCount) : 0;
    const avgDefect = s.dailyStats.defectSamples > 0 ? +(s.dailyStats.defectRateSum / s.dailyStats.defectSamples).toFixed(2) : 0;

    s.daySummary = {
      day: s.day, month: s.month, year: s.year, levelName: lvlSpec.name, seasonName: getSeason(s).name,
      revenue: s.dailyStats.revenue,
      materialCost: s.dailyStats.materialCost,
      wageCost: wages, fixedCost: fixed, interestCost: interest, nightShiftCost: s.dailyStats.nightShiftCost || 0,
      maintainCost: s.dailyStats.maintainCost, otherCost: s.dailyStats.otherCost,
      netProfit,
      ordersCompleted: s.dailyStats.ordersCompleted,
      ordersOnTime: s.dailyStats.ordersOnTime,
      ordersLate: s.dailyStats.ordersLate,
      ordersReturned: s.dailyStats.ordersReturned,
      avgWaitMin: avgWait,
      avgDefectPct: avgDefect,
      brandSoldToday: s.dailyStats.brandSoldToday,
      brandRevenueToday: s.dailyStats.brandRevenueToday
    };
    s.pausedForModal = true;
    saveGame();
  }

  function checkMonthlyGoals(s = state) {
    s.monthlyGoals.forEach(g => {
      if (g.done) return;
      if (g.id === 'g_ontime') {
        g.progress = s.monthStats.onTimeOrders;
        if (g.progress >= g.target) rewardGoal(g, s);
      } else if (g.id === 'g_rev') {
        g.progress = s.monthStats.revenue;
        if (g.progress >= g.target) rewardGoal(g, s);
      } else if (g.id === 'g_wait') {
        g.progress = s.monthStats.reportCount > 0 ? Math.round(s.monthStats.waitReportMin / s.monthStats.reportCount) : 0;
      } else if (g.id === 'g_defect') {
        g.progress = s.monthStats.defectCount > 0 ? +(s.monthStats.defectSum / s.monthStats.defectCount).toFixed(2) : 0;
      }
    });
  }

  function rewardGoal(g, s = state) {
    g.done = true;
    s.cash += g.reward;
    updateReputation(2, s);
    addRadio('office', 'Mục Tiêu Tháng', `🏆 ĐẠT "${g.label}"! Thưởng +${formatMoneyShort(g.reward)} & +2 Uy tín!`, 'success', null, s);
  }

  function startNextDay(s = state) {
    s.daySummary = null;
    s.pausedForModal = false;
    s.promoToday = false;
    s.day += 1;

    // Reset số chuyến xe trong ngày
    (s.fleet || []).forEach(t => { t.tripsToday = 0; });
    s.machines.forEach(m => { m.unitsToday = 0; });

    // Mỗi 4 ngày = 1 tháng
    if ((s.day - 1) % 4 === 0) {
      // Chốt mục tiêu dưới ngưỡng (chờ báo số <30p hoặc hỏng <1.6%) vào cuối tháng
      s.monthlyGoals.forEach(g => {
        if (!g.done && g.isUnderGoal && s.monthStats.onTimeOrders >= 2) {
          if (g.progress <= g.target) rewardGoal(g, s);
        }
      });

      const prevMonthSnapshot = { ...s.monthStats };
      s.month += 1;
      if (s.month > 12) {
        s.month = 1;
        s.year += 1;
      }

      // Kiểm tra tròn 12 tháng (48 ngày) -> Bảng tổng kết năm!
      if (!silentSim && s.daysPlayed > 0 && s.daysPlayed % 48 === 0) {
        s.yearSummary = {
          yearCount: Math.round(s.daysPlayed / 48),
          level: s.level,
          levelName: getLevelSpec(s.level).name,
          ordersOnTime: s.yearStats.ordersOnTime,
          ordersLate: s.yearStats.ordersLate,
          revenue: s.yearStats.revenue,
          cash: s.cash,
          totalStars: s.totalStars
        };
        s.yearStats = { ordersOnTime: 0, ordersLate: 0, revenue: 0 };
        s.pausedForModal = true;
      }

      s.monthStats = { onTimeOrders: 0, revenue: 0, waitReportMin: 0, reportCount: 0, defectSum: 0, defectCount: 0 };
      s.monthlyGoals = createMonthlyGoals(s, s.month, prevMonthSnapshot);
      const sea = getSeason(s);
      addRadio('office', 'Lịch Mùa Vụ', `📅 Sang ${sea.name}: ${sea.note}`, 'info', null, s);
    }

    s.workerLoans = [];
    s.minute = MORNING_START;
    s.nextOrderSpawnMinute = MORNING_START + 20;
    s.nextEventMinute = MORNING_START + randInt(45, 85);
    s.aiLeaderNextTick = MORNING_START + 5;
    s.dailyStats = createEmptyDailyStats();

    if (s.incomingOrders.length === 0) s.incomingOrders.push(generateOrder({}, s));
    syncCargoVisualItems(s);
    checkAchievements(s);

    if (!silentSim) {
      saveGame();
      notify();
    }
  }

  // ===== HỆ THỐNG 13 THÀNH TÍCH =====
  function checkAchievements(s = state) {
    if (!s) return;
    const unlocked = new Set(s.achievementsUnlocked || []);
    const tryUnlock = (id, cond) => {
      if (!cond || unlocked.has(id)) return;
      unlocked.add(id);
      s.achievementsUnlocked = Array.from(unlocked);
      const def = window.HTData.ACHIEVEMENTS.find(a => a.id === id);
      if (def && !silentSim) {
        addRadio('office', 'Thành Tích Mới', `${def.icon} Mở khóa thành tích "${def.name}": ${def.desc}!`, 'success', null, s);
      }
    };

    tryUnlock('ach_first_order', s.totalStats.ordersCompleted >= 1);
    tryUnlock('ach_streak_15', s.totalStats.onTimeStreak >= 15);
    tryUnlock('ach_tap_100', s.totalStats.digitalTapReports >= 100);
    tryUnlock('ach_loyal_5', Object.values(s.customerLoyalty || {}).some(v => v >= 5));
    tryUnlock('ach_exam_3star', Object.values(s.examStarsByLevel || {}).some(v => v >= 3));
    tryUnlock('ach_10k_notebooks', s.totalStats.schoolNotebooksDelivered >= 10000);
    tryUnlock('ach_skill_3', Object.values(s.departments || {}).some(d => (d.skillTier || 0) >= 3));
    tryUnlock('ach_half_billion', s.cash >= 500000000 && (s.loanDebt || 0) <= 0);
    tryUnlock('ach_fleet_3', (s.fleet || []).length >= 3);
    tryUnlock('ach_national_brand', s.ownBrand && s.ownBrand.brandTier >= 5);
    tryUnlock('ach_10k_own_brand', s.ownBrand && s.ownBrand.totalSold >= 10000);
    tryUnlock('ach_one_year', (s.daysPlayed || 0) >= 48);
    tryUnlock('ach_12_stars', (s.totalStars || 0) >= 12);
  }

  // ===== CHẠY THỬ ĐỐI CHIẾU 2 NGÀY (SỔ TAY vs CHẠM BÁO) TRÊN BẢN SAO CỦA CHÍNH XƯỞNG ĐANG CHƠI =====
  function runTwoDayComparison() {
    if (!state) return null;
    const simulateClone = (mode) => {
      const clone = JSON.parse(JSON.stringify(state));
      clone.reportMode = mode;
      clone.paperReportDelay = state.level === 1 ? 10 : Math.max(30, state.paperReportDelay || 120);
      clone.role = 'operator'; // Để AI Quản lý, Tổ trưởng, Kho-Giao tự chạy công bằng trên cả 2 bản sao!
      clone.speed = 1;
      clone.pausedForModal = false;
      clone.pendingEvent = null;
      clone.daySummary = null;
      clone.yearSummary = null;
      clone.tutorialStep = 0;

      const startRev = clone.totalStats.revenue;
      const startDone = clone.totalStats.ordersCompleted;
      const startOnTime = clone.totalStats.ordersOnTime;
      const startUnits = clone.totalStats.unitsProduced;
      let totalWaitMin = 0;
      let totalReports = 0;

      const targetDays = clone.day + 2;
      let safetySteps = 0;
      while (clone.day < targetDays && safetySteps < 2400) {
        safetySteps++;
        const prevWait = clone.dailyStats.waitingReportMinutes;
        const prevRep = clone.dailyStats.reportCount;
        tick(1.0, clone); // Mỗi bước = 1.5 phút game
        if (clone.dailyStats.waitingReportMinutes >= prevWait) {
          totalWaitMin += (clone.dailyStats.waitingReportMinutes - prevWait);
          totalReports += Math.max(0, clone.dailyStats.reportCount - prevRep);
        }
      }

      return {
        mode,
        delaySetting: mode === 'digital' ? 1 : clone.paperReportDelay,
        ordersDone: clone.totalStats.ordersCompleted - startDone,
        ordersOnTime: clone.totalStats.ordersOnTime - startOnTime,
        unitsProduced: clone.totalStats.unitsProduced - startUnits,
        revenueGain: clone.totalStats.revenue - startRev,
        totalWaitMin: Math.round(totalWaitMin),
        avgWaitMin: totalReports > 0 ? +(totalWaitMin / totalReports).toFixed(1) : (mode === 'digital' ? 1 : clone.paperReportDelay)
      };
    };

    silentSim = true;
    let res = null;
    try {
      const paperRes = simulateClone('paper');
      const digitalRes = simulateClone('digital');
      res = { atClock: `Ngày ${state.day} · ${formatClock(state.minute)}`, paper: paperRes, digital: digitalRes };
      state.abSimResult = res;
    } finally {
      silentSim = false;
    }
    Snd().playSuccess();
    saveGame(); notify();
    return res;
  }

  // ===== XỬ LÝ TÌNH HUỐNG BẤT NGỜ =====
  function applyEventChoice(ev, choiceIdx, isAiAuto = false, s = state) {
    const ch = ev.choices[choiceIdx] || ev.choices[0];
    if (!ch) return;
    const ef = ch.effects || {};

    if (ef.cash) {
      s.cash += ef.cash;
      if (ef.cash < 0) s.dailyStats.otherCost += Math.abs(ef.cash);
    }
    if (ef.reputation) updateReputation(ef.reputation, s);

    if (ef.stopMachineMin) {
      const targetM = (s.role === 'operator' && s.machines.find(m => m.id === s.operatorMachineId))
        || s.machines.find(m => m.owned && m.status === 'running' && m.deptId === ev.deptId)
        || s.machines.find(m => m.owned && m.status === 'running');
      if (targetM) targetM.stopLeft = Math.max(targetM.stopLeft || 0, ef.stopMachineMin);
    }
    if (ef.slowMachineMin) {
      const targetM = s.machines.find(m => m.owned && m.status === 'running') || s.machines.find(m => m.owned);
      if (targetM) targetM.slowLeft = ef.slowMachineMin;
    }
    if (ef.healCutter) {
      s.machines.filter(m => m.owned && (m.type === 'cutter' || m.type === 'trim')).forEach(m => {
        m.health = clamp(m.health + ef.healCutter, 10, 100);
      });
    }
    if (ef.addDefectRate) {
      const ord = s.activeOrders[0];
      if (ord && ord.stages[ord.currentStageIdx]) {
        ord.stages[ord.currentStageIdx].defectRate = (ord.stages[ord.currentStageIdx].defectRate || 0.01) + ef.addDefectRate;
      }
    }
    if (ef.deptBoostMin && s.departments[ev.deptId]) s.departments[ev.deptId].moraleBoostLeft = ef.deptBoostMin;
    if (ef.deptSlowMin && s.departments[ev.deptId]) s.departments[ev.deptId].moralePenaltyLeft = ef.deptSlowMin;

    if (ef.autoLoanIdleWorker) {
      const owned = s.machines.filter(m => m.owned);
      const donor = owned.find(m => m.status === 'idle' && m.assignedWorkers > 1);
      const receiver = owned.find(m => m.deptId === ev.deptId) || owned[0];
      if (donor && receiver && donor.id !== receiver.id) {
        s.workerLoans.push({ id: loanSeq++, fromMachineId: donor.id, toMachineId: receiver.id, fromDept: donor.deptId, toDept: receiver.deptId });
      }
    }
    if (ef.delayActiveOrderMin && s.activeOrders[0]) {
      const st = s.activeOrders[0].stages[s.activeOrders[0].currentStageIdx];
      if (st) st.workRequired += ef.delayActiveOrderMin;
    }
    if (ef.discountActiveOrder && s.activeOrders[0]) {
      s.activeOrders[0].netRevenue = Math.round(s.activeOrders[0].netRevenue * (1 - ef.discountActiveOrder));
    }
    if (ef.reworkOrderBonus && s.activeOrders[0]) {
      const o = s.activeOrders[0];
      o.netRevenue = Math.round(o.netRevenue * (1 + ef.reworkOrderBonus));
      o.currentStageIdx = 0;
      if (o.stages[0]) o.stages[0].progress = 0;
    }
    if (ef.quickPaperKg) {
      spawnPaperTruck('paper_writing', ef.quickPaperKg, window.HTData.MATERIALS.paper_writing, s);
    }
    if (ef.stockPaperBundle) {
      spawnPaperTruck('paper_writing', 1000, window.HTData.MATERIALS.paper_writing, s);
      spawnPaperTruck('paper_couche', 500, window.HTData.MATERIALS.paper_couche, s);
    }
    if (ef.paperPriceMultDelta) {
      s.paperPriceMult = +(clamp(s.paperPriceMult + ef.paperPriceMultDelta, 0.85, 1.45)).toFixed(2);
    }
    if (ef.spawnRushOrderFront || ef.spawnRushOrderNormal) {
      const rushOrd = generateOrder({ isRushCutIn: true }, s);
      s.incomingOrders.unshift(rushOrd);
      acceptOrder(rushOrd.id, rushOrd.recommendedRoute, !!ef.spawnRushOrderFront, s);
    }
    if (ef.promoToday) {
      s.promoToday = true;
      if (s.incomingOrders.length < 3) s.incomingOrders.push(generateOrder({}, s));
    }
    if (ef.riskyPenalty && Math.random() < ef.riskyPenalty.chance) {
      s.cash += ef.riskyPenalty.cash;
      updateReputation(ef.riskyPenalty.reputation, s);
      s.dailyStats.otherCost += Math.abs(ef.riskyPenalty.cash);
      addRadio(ev.deptId, ev.sender, `🚨 Khiếu nại bản quyền xảy ra! Xưởng bị phạt ${formatMoneyShort(Math.abs(ef.riskyPenalty.cash))} & Uy tín ${ef.riskyPenalty.reputation}!`, 'danger', null, s);
      return;
    }

    addRadio(ev.deptId, isAiAuto ? `[AI ${ev.sender}]` : ev.sender, ch.log, 'info', null, s);
  }

  function resolveEvent(choiceIdx) {
    if (!state.pendingEvent) return;
    const ev = state.pendingEvent;
    state.pendingEvent = null;
    state.pausedForModal = false;
    applyEventChoice(ev, choiceIdx, false, state);
    saveGame(); notify();
  }

  // ===== KHÂU NGHẼN NHẤT =====
  function getBottleneck(s = state) {
    const hoursByType = {};
    const names = {};
    window.HTData.MACHINE_CATALOG.forEach(m => { if (!m.isSecondMachine) names[m.type] = m.name; });

    (s.activeOrders || []).forEach(o => {
      for (let i = o.currentStageIdx; i < o.stages.length; i++) {
        const st = o.stages[i];
        const remMin = Math.max(0, st.workRequired - st.progress);
        const cnt = Math.max(1, (s.machines || []).filter(m => m.owned && m.type === st.machineType).length);
        hoursByType[st.machineType] = (hoursByType[st.machineType] || 0) + (remMin / 60) / cnt;
      }
    });
    let topKey = null, topHours = 0;
    Object.keys(hoursByType).forEach(k => {
      if (hoursByType[k] > topHours) { topHours = hoursByType[k]; topKey = k; }
    });
    return topKey ? { key: topKey, name: names[topKey] || topKey, hours: +topHours.toFixed(1) } : null;
  }

  // ===== BẢO TRÌ, NÂNG BẬC MÁY, MUA MÁY SỐ 2, TUYỂN NGƯỜI, VẬN CHUYỂN & THƯƠNG HIỆU VỞ =====
  function getMachineUpgradeCost(m) {
    if ((m.tier || 1) >= 4) return null;
    return Math.round((m.upgradeBaseCost || 50000000) * Math.pow(1.7, (m.tier || 1) - 1));
  }

  function maintainMachine(machineId, s = state) {
    const m = s.machines.find(x => x.id === machineId);
    if (!m || !m.owned) return { ok: false };
    // Giá bảo trì ~ 1% tiền nâng cấp (chuẩn v5.3), dừng máy 20 phút
    const baseUpg = m.upgradeBaseCost || 50000000;
    const cost = Math.max(400000, Math.round(baseUpg * 0.015));
    if (s.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để bảo trì.` };
    s.cash -= cost;
    m.health = 100;
    m.dirtiness = 0;
    m.stopLeft = 20;
    if (m.status === 'broken') m.status = 'stopped';
    s.dailyStats.maintainCost += cost;
    pushBlockFx(m.id, '🔧 Bảo trì 20p', '#34d399', s);
    addRadio(m.deptId, s.departments[m.deptId].leaderTitle, `🔧 Đang bảo trì ${m.code} về 100% độ bền (-${formatMoneyShort(cost)}, dừng 20 phút).`, 'success', null, s);
    saveGame(); notify();
    return { ok: true };
  }

  // ===== DISPATCH TRUNG TÂM =====
  function dispatch(type, payload = {}) {
    if (!state && type !== 'NEW_GAME' && type !== 'LOAD_GAME') return { ok: false };
    const LCFG = window.HTData.LOGISTICS_CONFIG;

    switch (type) {
      case 'SET_ROLE': {
        state.role = payload.role;
        if (payload.machineId) state.operatorMachineId = payload.machineId;
        if (state.tutorialStep === 5) state.tutorialStep = 6;
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'SET_CAMERA_MODE': {
        state.cameraMode = payload.mode;
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'SET_REPORT_MODE': {
        state.reportMode = payload.mode;
        if (payload.paperDelay) state.paperReportDelay = Number(payload.paperDelay);
        addRadio('office', 'Điều độ Xưởng',
          state.reportMode === 'digital'
            ? '📱 Đã bật Chạm báo điện thoại (1 phút) — xong khâu là chuyển hàng ngay!'
            : `📝 Đã chọn Ghi sổ tay (trễ ${state.level === 1 ? 10 : state.paperReportDelay} phút mỗi khâu).`,
          'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'SET_PAPER_DELAY': {
        state.paperReportDelay = Number(payload.minutes) || 120;
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'ACCEPT_ORDER':
        return acceptOrder(payload.orderId, payload.routeMode, !!payload.putAtFront, state);

      case 'CHANGE_ORDER_ROUTE':
        return changeActiveOrderRoute(payload.orderId, payload.routeMode);

      case 'REJECT_ORDER': {
        const idx = state.incomingOrders.findIndex(o => o.id === payload.orderId);
        if (idx === -1) return { ok: false };
        const o = state.incomingOrders.splice(idx, 1)[0];
        addRadio('office', 'Phòng Kinh doanh', `Đã bỏ qua đơn ${o.id} của ${o.customerName}.`, 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'REORDER_ACTIVE': {
        const { orderId, direction, toIndex } = payload;
        const idx = state.activeOrders.findIndex(o => o.id === orderId);
        if (idx === -1) return { ok: false };
        let targetIdx = toIndex !== undefined ? toIndex : (direction === 'up' ? idx - 1 : (direction === 'top' ? 0 : idx + 1));
        targetIdx = clamp(targetIdx, 0, state.activeOrders.length - 1);
        if (targetIdx === idx) return { ok: false };
        const [ord] = state.activeOrders.splice(idx, 1);
        state.activeOrders.splice(targetIdx, 0, ord);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'PRIORITIZE_ORDER':
        return dispatch('REORDER_ACTIVE', { orderId: payload.orderId, direction: 'top' });

      case 'TAP_REPORT':
        return tapReportOrder(payload.orderId, state);

      // --- VAI THỢ MÁY: CHỌN MÁY ĐỨNG, 3 TỐC ĐỘ, VỆ SINH MÁY 4 PHÚT ---
      case 'SELECT_OPERATOR_MACHINE': {
        const m = state.machines.find(x => x.id === payload.machineId && x.owned);
        if (!m) return { ok: false };
        state.operatorMachineId = m.id;
        state.role = 'operator';
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'SET_MACHINE_SPEED': {
        const m = state.machines.find(x => x.id === (payload.machineId || state.operatorMachineId));
        if (!m || !m.owned) return { ok: false };
        m.operatorSpeed = payload.speedMode; // 'slow' | 'normal' | 'fast'
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'CLEAN_MACHINE': {
        const m = state.machines.find(x => x.id === (payload.machineId || state.operatorMachineId));
        if (!m || !m.owned) return { ok: false };
        m.cleaningLeft = 4; // Vệ sinh mất 4 phút
        pushBlockFx(m.id, '🧽 Lau máy 4p', '#38bdf8');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      // --- NHÂN SỰ, ĐIỀU NGƯỜI Ở MÁY, HỌC NGHỀ, BỘ PHẬN VẬN CHUYỂN ---
      case 'HIRE_WORKER': {
        if (state.cash < LCFG.workerHireCost) return { ok: false, msg: 'Cần 4 triệu để tuyển thêm 1 công nhân.' };
        state.cash -= LCFG.workerHireCost;
        state.dailyStats.otherCost += LCFG.workerHireCost;
        state.totalWorkers += 1;
        if (payload.machineId) {
          const m = state.machines.find(x => x.id === payload.machineId && x.owned);
          if (m) m.assignedWorkers = (m.assignedWorkers || 0) + 1;
        }
        // Cứ tuyển thêm 5 người sàn xưởng tự rộng thêm 1 dãy!
        const lvlSpec = getLevelSpec(state.level);
        if ((state.totalWorkers - lvlSpec.startWorkers) > 0 && (state.totalWorkers - lvlSpec.startWorkers) % 5 === 0) {
          state.layout.rows = Math.min(20, state.layout.rows + 1);
          addRadio('office', 'Quản đốc Xưởng', `🏗️ Đội ngũ đông hơn (${state.totalWorkers} người), xưởng tự nới rộng thêm 1 dãy sàn!`, 'success');
        }
        if (window.HTActors && window.HTActors.onWorkerHired) window.HTActors.onWorkerHired(state, payload.deptId || 'finish');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'ADJUST_MACHINE_WORKERS': {
        const m = state.machines.find(x => x.id === payload.machineId && x.owned);
        if (!m) return { ok: false };
        const delta = Number(payload.delta) || 0;
        const wf = getWorkforceSummary(state);
        if (delta > 0) {
          if (wf.idlePool <= 0) return { ok: false, msg: 'Không còn người chờ việc! Hãy bớt người ở máy rảnh hoặc Tuyển thêm (4tr).' };
          m.assignedWorkers = (m.assignedWorkers || 0) + 1;
        } else if (delta < 0 && (m.assignedWorkers || 0) > 0) {
          m.assignedWorkers -= 1;
        }
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'LOAN_WORKER': {
        const { fromMachineId, toMachineId, fromDept, toDept } = payload;
        const mFrom = fromMachineId ? state.machines.find(x => x.id === fromMachineId) : state.machines.find(x => x.owned && x.deptId === fromDept && x.assignedWorkers > 1);
        const mTo = toMachineId ? state.machines.find(x => x.id === toMachineId) : state.machines.find(x => x.owned && x.deptId === toDept);
        if (!mFrom || !mTo || mFrom.id === mTo.id) return { ok: false, msg: 'Hãy chọn 2 máy/khu khác nhau!' };
        const lentOut = state.workerLoans.filter(l => l.fromMachineId === mFrom.id).length;
        if ((mFrom.assignedWorkers || 0) - lentOut <= 0) return { ok: false, msg: `${mFrom.code} không còn người để cho mượn!` };
        state.workerLoans.push({ id: loanSeq++, fromMachineId: mFrom.id, toMachineId: mTo.id, fromDept: mFrom.deptId, toDept: mTo.deptId });
        addRadio(mTo.deptId, state.departments[mTo.deptId].leaderTitle, `📋 Mượn 1 người từ ${mFrom.code} sang phụ ${mTo.code} (trái nghề đạt 60%).`, 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'RETURN_LOAN': {
        state.workerLoans = state.workerLoans.filter(l => l.id !== payload.loanId);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'HIRE_TRANSPORT_WORKER': {
        if (state.level < 2) return { ok: false, msg: 'Lên Cấp 2 (Xưởng gia đình) mới lập được Bộ phận Vận chuyển!' };
        if (state.transportWorkers >= LCFG.maxTransportWorkers) return { ok: false, msg: 'Bộ phận vận chuyển đã đạt tối đa 6 người!' };
        const cost = state.transportWorkers === 0 ? LCFG.transportLeadCost : LCFG.transportMemberCost;
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để tuyển nhân sự vận chuyển.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        state.transportWorkers += 1;
        state.totalWorkers += 1;
        if (window.HTActors && window.HTActors.syncActorsWithFactory) window.HTActors.syncActorsWithFactory(state);
        checkLevelReqMilestones(state);
        addRadio('cut_wh', 'Bộ phận Vận chuyển',
          state.transportWorkers === 1
            ? '🛒 Đã lập Bộ phận Vận chuyển (Trưởng bộ phận 6tr) — Quản lý không phải tự đi đẩy hàng nữa!'
            : `🛒 Tuyển thêm người đẩy hàng (${state.transportWorkers}/6 người)${state.transportWorkers >= 3 ? ' — đủ 3 người cả đội chạy nhanh +20%!' : ''}`,
          'success');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'TRAIN_DEPT_SKILL': {
        const d = state.departments[payload.deptId];
        if (!d) return { ok: false };
        const curTier = d.skillTier || 0;
        if (curTier >= 3) return { ok: false, msg: 'Khu này đã đạt tối đa Bậc 3 tay nghề!' };
        const cost = LCFG.skillTierCosts[curTier];
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để học nghề lên Bậc ${curTier + 1}.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        d.skillTier = curTier + 1;
        addRadio(d.id, d.leaderTitle, `🎓 Học nghề xong! ${d.shortName} lên Bậc ${d.skillTier} (-20% hàng hỏng, canh máy nhanh +10%)!`, 'success');
        checkLevelReqMilestones(state);
        checkAchievements(state);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BOOST_DEPT_SNACK': {
        const d = state.departments[payload.deptId];
        if (!d) return { ok: false };
        if (state.cash < 600000) return { ok: false, msg: 'Cần 0,6 triệu duyệt bữa phụ.' };
        state.cash -= 600000;
        state.dailyStats.otherCost += 600000;
        d.moraleBoostLeft = 120;
        d.moralePenaltyLeft = 0;
        addRadio(d.id, d.leaderTitle, `☕ Đã duyệt bữa phụ cho ${d.shortName} (+15% tốc độ trong 2 giờ)!`, 'success');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      // --- MÁY MÓC: NÂNG BẬC (1..4), MUA MÁY SỐ 2, CA ĐÊM ---
      case 'UPGRADE_MACHINE': {
        const m = state.machines.find(x => x.id === payload.machineId && x.owned);
        if (!m) return { ok: false };
        const cost = getMachineUpgradeCost(m);
        if (!cost) return { ok: false, msg: 'Máy đã đạt Bậc 4 tối đa!' };
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để nâng lên Bậc ${m.tier + 1}.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        m.tier = (m.tier || 1) + 1;
        pushBlockFx(m.id, `⚡ Bậc ${m.tier} (+35%)`, '#38bdf8');
        addRadio(m.deptId, state.departments[m.deptId].leaderTitle, `⚡ Đã nâng ${m.name} lên Bậc ${m.tier} (+35% công suất)!`, 'success');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BUY_SECOND_MACHINE': {
        if (state.level < 5) return { ok: false, msg: 'Lên Cấp 5 (Nhà máy) mới mở đầu tư Máy số 2!' };
        const m = state.machines.find(x => x.id === payload.machineId && !x.owned);
        if (!m) return { ok: false, msg: 'Máy này đã mua rồi.' };
        if (state.cash < m.buyCost) return { ok: false, msg: `Cần ${formatMoneyShort(m.buyCost)} để mua ${m.name}.` };
        state.cash -= m.buyCost;
        state.dailyStats.otherCost += m.buyCost;
        m.owned = true;
        m.health = 100;
        m.tier = 1;
        m.assignedWorkers = 0; // Nhắc người chơi tuyển/điều thêm người cho Máy số 2!
        if (!state.layout.manualArranged) {
          buildAutoLayoutForState(state);
        } else {
          const spot = findFreeSpot(m.id, m.gridW, m.gridH, m.defX, m.defY, state);
          if (spot) state.layout.positions[m.id] = { x: spot.x, y: spot.y, rot: 0 };
          redrawSmartWalkways(state);
          computeLayoutEfficiency(state);
        }
        checkLevelReqMilestones(state);
        addRadio(m.deptId, state.departments[m.deptId].leaderTitle, `🏭 Đã lắp đặt ${m.name}! Hãy tuyển hoặc điều thêm ${m.workersNeeded} người vào đứng máy!`, 'success');
        Snd().playSuccess();
        saveGame(); notify();
        return { ok: true };
      }

      case 'TOGGLE_NIGHT_SHIFT': {
        if (state.level < 5) return { ok: false, msg: 'Cấp 5 mới mở chế độ chạy Ca đêm!' };
        state.nightShiftEnabled = !state.nightShiftEnabled;
        addRadio('office', 'Ban Giám Đốc', state.nightShiftEnabled ? '🌙 Đã BẬT Ca đêm (+3 giờ chạy cuối ngày cho các máy đang dở lệnh).' : '☀️ Đã TẮT Ca đêm.', 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      // --- KHO KỆ, XE NÂNG, ĐỘI XE TẢI & GIAO HÀNG ---
      case 'BUY_FORKLIFT': {
        if (state.forkliftCount >= LCFG.maxForklifts) return { ok: false, msg: 'Xưởng đã có tối đa 4 Xe nâng máy!' };
        if (state.cash < LCFG.forkliftCost) return { ok: false, msg: 'Cần 45 triệu để mua 1 Xe nâng máy.' };
        state.cash -= LCFG.forkliftCost;
        state.dailyStats.otherCost += LCFG.forkliftCost;
        state.forkliftCount += 1;
        computeLayoutEfficiency(state);
        addRadio('cut_wh', 'Kho & Vận chuyển', `🚜 Đã mua Xe nâng máy #${state.forkliftCount} (chở 2 kiện/chuyến, nhanh gấp đôi & mở khóa Kệ tầng 3)!`, 'success');
        Snd().playSuccess();
        saveGame(); notify();
        return { ok: true };
      }

      case 'UPGRADE_RACK': {
        if (state.rackUpgradeTask) return { ok: false, msg: 'Đang lắp thêm tầng kệ, hãy chờ hoàn tất!' };
        const nextLvl = (state.rackLevel || 1) + 1;
        if (nextLvl > 3) return { ok: false, msg: 'Kệ kho đã đạt tối đa 3 tầng!' };
        if (nextLvl === 3 && (state.forkliftCount || 0) <= 0) return { ok: false, msg: 'Tầng 3 bắt buộc phải có ít nhất 1 Xe nâng máy (45tr)!' };
        const rackTiles = (state.racks || []).filter(r => r.kind !== 'rack_buffer').length * 2;
        const perTile = nextLvl === 2 ? LCFG.rackTier2CostPerTile : LCFG.rackTier3CostPerTile;
        const cost = Math.max(6000000, rackTiles * perTile);
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để nâng toàn bộ kho lên Tầng ${nextLvl}.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        state.rackUpgradeTask = { targetLevel: nextLvl, left: 240, total: 240 }; // Lắp mất nửa ngày (240 phút)
        addRadio('cut_wh', state.departments.cut_wh.leaderTitle, `🏗️ Đang thi công nâng kệ kho lên Tầng ${nextLvl} (mất nửa ngày)...`, 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BUY_RACK_AT': {
        const tpl = window.HTData.RACK_CATALOG.find(r => r.id === payload.rackTypeId);
        if (!tpl) return { ok: false };
        if (state.cash < tpl.buyCost) return { ok: false, msg: `Cần ${formatMoneyShort(tpl.buyCost)} để lắp kệ.` };
        const id = (tpl.kind === 'rack_paper' ? 'rack_p' : (tpl.kind === 'rack_finished' ? 'rack_f' : 'rack_b')) + (state.rackSeq++);
        const spot = (payload.x !== undefined && payload.y !== undefined && canPlaceBlock(id, payload.x, payload.y, tpl.gridW, tpl.gridH, state))
          ? { x: payload.x, y: payload.y }
          : findFreeSpot(id, tpl.gridW, tpl.gridH, 3, 1, state);
        if (!spot) return { ok: false, msg: 'Sàn hết chỗ trống, hãy nới sàn xưởng trước!' };
        state.cash -= tpl.buyCost;
        state.dailyStats.otherCost += tpl.buyCost;
        state.racks.push({
          id, kind: tpl.kind, code: tpl.code + ' ' + (state.rackSeq - 1), name: tpl.name + ' #' + (state.rackSeq - 1),
          deptId: tpl.deptId, x: spot.x, y: spot.y, w: tpl.gridW, h: tpl.gridH, rot: 0,
          baseCrates: tpl.baseCrates, storedCrates: 0, refundable: !!tpl.refundable
        });
        getWarehouseCapacity(state);
        computeLayoutEfficiency(state);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'REMOVE_BUFFER_RACK': {
        const idx = state.racks.findIndex(r => r.id === payload.rackId && r.kind === 'rack_buffer');
        if (idx === -1) return { ok: false, msg: 'Chỉ gỡ hoàn tiền được Kệ lẻ bán thành phẩm!' };
        state.racks.splice(idx, 1);
        state.cash += 1000000;
        addRadio('finish', 'Quản lý Mặt bằng', 'Đã gỡ Kệ lẻ và hoàn lại +1 triệu vào quỹ.', 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BUY_TRUCK': {
        const is12 = payload.size === 12;
        if (!is12 && state.level < 3) return { ok: false, msg: 'Cấp 3 mới mua thêm được Xe tải 4 kiện!' };
        if (is12 && state.level < 5) return { ok: false, msg: 'Cấp 5 mới mua được Xe tải lớn 12 kiện!' };
        if (state.fleet.length >= LCFG.maxOwnTrucks) return { ok: false, msg: 'Đội xe nhà đã đạt tối đa 6 chiếc!' };
        const cost = is12 ? LCFG.truck12Cost : LCFG.truck4Cost;
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} để mua xe.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        const num = state.fleet.length + 1;
        state.fleet.push({
          id: 'TRUCK-' + num,
          name: is12 ? `Xe tải lớn 12 kiện #${num}` : `Xe tải nhà 4 kiện #${num}`,
          capacityCrates: is12 ? 12 : 4,
          tripsToday: 0, maxTrips: 4, busy: false, returnLeft: 0, cargoOrders: [], destLabel: ''
        });
        checkLevelReqMilestones(state);
        checkAchievements(state);
        addRadio('packing', 'Đội Xe Giao Hàng', `🚚 Đã tậu thêm ${is12 ? 'Xe tải lớn 12 kiện (120 thùng)' : 'Xe tải 4 kiện (40 thùng)'} vào đội xe nhà!`, 'success');
        Snd().playSuccess();
        saveGame(); notify();
        return { ok: true };
      }

      case 'DISPATCH_DELIVERY':
        return dispatchDeliveryTrip(!!payload.useHired, payload.orderId || null, state);

      case 'HIRE_DELIVERY_TRIP':
        return dispatchDeliveryTrip(true, payload.orderId || null, state);

      // --- VAY VỐN & XỬ LÝ GOM NỢ KHI KIỆT VỐN ---
      case 'BORROW_LOAN': {
        const maxLoan = getLevelSpec(state.level).maxLoan;
        const amt = payload.amount || 50000000;
        if (state.loanDebt + amt > maxLoan) return { ok: false, msg: `Hạn mức vay tối đa ở Cấp ${state.level} là ${formatMoneyShort(maxLoan)}!` };
        state.loanDebt += amt;
        state.cash += amt;
        addRadio('office', 'Ngân hàng', `Đã giải ngân +${formatMoneyShort(amt)} (dư nợ ${formatMoneyShort(state.loanDebt)} / ${formatMoneyShort(maxLoan)}, lãi 0,5%/ngày).`, 'warn');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'REPAY_LOAN': {
        const amt = Math.min(state.loanDebt, payload.amount || 50000000);
        if (amt <= 0) return { ok: false, msg: 'Xưởng không còn nợ vay.' };
        if (state.cash < amt) return { ok: false, msg: 'Chưa đủ tiền mặt trong quỹ để tất toán.' };
        state.loanDebt -= amt;
        state.cash -= amt;
        checkAchievements(state);
        addRadio('office', 'Ngân hàng', `Đã trả ${formatMoneyShort(amt)} nợ gốc (còn nợ ${formatMoneyShort(state.loanDebt)}).`, 'success');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'RESTRUCTURE_DEBT': {
        // Gom nợ trả dần: quỹ về 20 triệu, phần âm chuyển thành nợ vay, mất 20 uy tín
        const deficit = Math.abs(Math.min(0, state.cash)) + 20000000;
        state.loanDebt += deficit;
        state.cash = 20000000;
        state.reputation = clamp(state.reputation - 20, 0, 100);
        state.negativeDaysStreak = 0;
        state.bankruptPrompt = false;
        state.pausedForModal = false;
        addRadio('office', 'Cơ Cấu Nợ', `Đã khoanh nợ trả dần (quỹ về 20 triệu, tổng nợ ${formatMoneyShort(state.loanDebt)}, uy tín -20). Cố gắng vực dậy xưởng!`, 'warn');
        saveGame(); notify();
        return { ok: true };
      }

      // --- BÀI THI LÊN CẤP & CẤP 6 THƯƠNG HIỆU VỞ NHÀ MÌNH ---
      case 'START_EXAM':
        return startLevelExam();

      case 'BRAND_NEW_DESIGN': {
        if (state.level < 6) return { ok: false, msg: 'Lên Cấp 6 mới ra được Thương hiệu Vở nhà mình!' };
        if (state.cash < 15000000) return { ok: false, msg: 'Cần 15 triệu chi phí thiết kế & làm khuôn mẫu vở mới.' };
        state.cash -= 15000000;
        state.dailyStats.otherCost += 15000000;
        state.ownBrand.hasDesign = true;
        state.ownBrand.designCount += 1;
        state.ownBrand.freshness = 1.0;
        if (payload.designName && payload.designName.trim()) {
          state.ownBrand.designName = payload.designName.trim();
        } else {
          const sampleNames = ['Vở Ô Ly Bạc Hà 95 ISO', 'Vở Campus Mùa Thu', 'Vở Chống Lóa Sao Khuê', 'Vở Học Trò Đất Việt'];
          state.ownBrand.designName = sampleNames[state.ownBrand.designCount % sampleNames.length] + ' #' + state.ownBrand.designCount;
        }
        addRadio('office', 'Thương Hiệu Vở Nhà', `🎨 Đã ra mắt bộ mẫu mới "${state.ownBrand.designName}" (Độ mới 100%)! Hãy đặt lệnh in tồn kho để bán hằng ngày.`, 'success');
        Snd().playSuccess();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BRAND_PRINT_BATCH': {
        if (state.level < 6 || !state.ownBrand.hasDesign) return { ok: false, msg: 'Hãy thiết kế mẫu vở mới (-15tr) trước khi in!' };
        if (state.ownBrand.printingBatch) return { ok: false, msg: 'Đang có 1 lô vở nhà chờ chạy trên Dây chuyền!' };
        const qty = Number(payload.qty) || 2000; // 2000 | 5000 | 10000
        const needWrite = Math.ceil(qty * 0.115);
        const needCouche = Math.ceil(qty * 0.025);
        if ((state.inventory.paper_writing || 0) < needWrite || (state.inventory.paper_couche || 0) < needCouche) {
          return { ok: false, msg: `Cần ${needWrite}kg giấy viết & ${needCouche}kg giấy Couche trong kho để in ${qty.toLocaleString('vi-VN')} cuốn!` };
        }
        state.inventory.paper_writing -= needWrite;
        state.inventory.paper_couche -= needCouche;
        consumePaperFIFO('paper_writing', needWrite, state);
        consumePaperFIFO('paper_couche', needCouche, state);
        const workReq = Math.round(90 + (qty / 2000) * 60);
        state.ownBrand.printingBatch = { qty, progress: 0, workRequired: workReq };
        addRadio('autoline', 'Thương Hiệu Vở Nhà', `📚 Đã đưa lô ${qty.toLocaleString('vi-VN')} cuốn "${state.ownBrand.designName}" vào hàng chạy Dây chuyền vở!`, 'info');
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'BRAND_SET_PRICE': {
        if (state.ownBrand) state.ownBrand.priceTier = payload.priceTier || 'fair';
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      // --- MẶT BẰNG, NỚI / THU NHỎ SÀN, DỜI CỔNG 4 CẠNH, CHẠY THỬ 2 NGÀY, HƯỚNG DẪN ---
      case 'EXPAND_AXIS': {
        const axis = payload.axis === 'rows' ? 'rows' : 'cols';
        if (axis === 'cols' && state.layout.cols >= 24) return { ok: false, msg: 'Chiều ngang đã đạt tối đa 24 ô!' };
        if (axis === 'rows' && state.layout.rows >= 20) return { ok: false, msg: 'Chiều dọc đã đạt tối đa 20 ô!' };
        const addedTiles = axis === 'cols' ? state.layout.rows : state.layout.cols;
        const cost = addedTiles * LCFG.expandTileCost; // 0,25 triệu / ô sàn!
        if (state.cash < cost) return { ok: false, msg: `Cần ${formatMoneyShort(cost)} (${addedTiles} ô × 0,25tr) để nới sàn.` };
        state.cash -= cost;
        state.dailyStats.otherCost += cost;
        if (axis === 'cols') state.layout.cols += 1;
        else state.layout.rows += 1;
        redrawSmartWalkways(state);
        computeLayoutEfficiency(state);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'SHRINK_AXIS': {
        const axis = payload.axis === 'rows' ? 'rows' : 'cols';
        const minCols = 10, minRows = 8;
        if (axis === 'cols' && state.layout.cols <= minCols) return { ok: false, msg: `Chiều ngang tối thiểu là ${minCols} ô!` };
        if (axis === 'rows' && state.layout.rows <= minRows) return { ok: false, msg: `Chiều dọc tối thiểu là ${minRows} ô!` };

        const oldCols = state.layout.cols;
        const oldRows = state.layout.rows;
        const newCols = axis === 'cols' ? oldCols - 1 : oldCols;
        const newRows = axis === 'rows' ? oldRows - 1 : oldRows;

        const blocks = getLayoutBlocks(state);
        const snapshot = blocks.map(b => ({ blk: b, x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot }));
        const protruding = blocks.filter(b => b.x + b.w > newCols || b.y + b.h > newRows);

        state.layout.cols = newCols;
        state.layout.rows = newRows;

        const pushed = [];
        let allOk = true;
        const ignoreIds = protruding.map(b => b.id);
        for (const pBlk of protruding) {
          const restIgnore = ignoreIds.filter(id => id !== pBlk.id);
          const prefX = clamp(pBlk.x, 0, Math.max(0, newCols - pBlk.w));
          const prefY = clamp(pBlk.y, 0, Math.max(0, newRows - pBlk.h));
          const spot = findFreeSpot(pBlk.id, pBlk.w, pBlk.h, prefX, prefY, state, restIgnore);
          if (!spot) { allOk = false; break; }
          setBlockTransform(pBlk, spot.x, spot.y, pBlk.w, pBlk.h, pBlk.rot);
          pushed.push(pBlk.code);
        }

        if (!allOk) {
          state.layout.cols = oldCols;
          state.layout.rows = oldRows;
          snapshot.forEach(s0 => setBlockTransform(s0.blk, s0.x, s0.y, s0.w, s0.h, s0.rot));
          return { ok: false, msg: 'Sàn quá chật, không đủ ô trống bên trong để đẩy máy vào khi thu nhỏ!' };
        }

        // Tự kẹp lại 2 Cổng theo mép sàn mới
        ['in', 'out'].forEach(k => {
          const g = state.layout.gates[k];
          if (!g) return;
          const maxP = (g.wall === 'top' || g.wall === 'bottom') ? Math.max(0, newCols - 2) : Math.max(0, newRows - 2);
          g.pos = clamp(g.pos, 0, maxP);
        });
        state.layout.manualArranged = true;
        redrawSmartWalkways(state);
        computeLayoutEfficiency(state);
        syncCargoVisualItems(state);
        Snd().playTap();
        saveGame(); notify();
        return { ok: true, cols: newCols, rows: newRows, pushed };
      }

      case 'MOVE_GATE': {
        const gKey = payload.gateKey === 'out' ? 'out' : 'in';
        const otherKey = gKey === 'in' ? 'out' : 'in';
        const curG = state.layout.gates[gKey] || { wall: gKey === 'in' ? 'top' : 'left', pos: 2 };
        const wall = ['top', 'bottom', 'left', 'right'].includes(payload.wall) ? payload.wall : curG.wall;
        const maxPos = (wall === 'top' || wall === 'bottom') ? Math.max(0, state.layout.cols - 2) : Math.max(0, state.layout.rows - 2);
        const pos = clamp(Number(payload.pos), 0, maxPos);

        // Không cho 2 cổng đè lên nhau nếu cùng 1 cạnh
        const other = state.layout.gates[otherKey];
        if (other && other.wall === wall && Math.abs(other.pos - pos) < 2) {
          return { ok: false, msg: 'Hai cổng không thể đặt đè lên nhau! Hãy chọn ô cách cổng kia ít nhất 2 ô.' };
        }
        state.layout.gates[gKey] = { wall, pos };
        Snd().playTap(); saveGame(); notify();
        return { ok: true, wall, pos };
      }

      case 'TOGGLE_BUBBLES': {
        state.showBubbles = !state.showBubbles;
        saveGame(); notify();
        return { ok: true, showBubbles: state.showBubbles };
      }

      case 'UPDATE_MACHINE_SPEC': {
        const m = state.machines.find(x => x.id === payload.machineId);
        if (!m) return { ok: false };
        if (payload.ratePerHour > 0) m.ratePerHour = Number(payload.ratePerHour);
        if (payload.workersNeeded > 0) m.workersNeeded = Number(payload.workersNeeded);
        if (payload.setupMinutes >= 0) m.setupMinutes = Number(payload.setupMinutes);
        saveGame(); notify();
        return { ok: true };
      }

      case 'RUN_AB_SIM': {
        const res = runTwoDayComparison();
        return { ok: !!res, result: res };
      }

      case 'ADVANCE_TUTORIAL': {
        if (payload.skip) state.tutorialStep = 0;
        else if (state.tutorialStep > 0) {
          state.tutorialStep = state.tutorialStep >= 8 ? 0 : state.tutorialStep + 1;
        }
        Snd().playTap();
        saveGame(); notify();
        return { ok: true };
      }

      case 'CLOSE_YEAR_SUMMARY': {
        state.yearSummary = null;
        state.pausedForModal = !!state.daySummary;
        saveGame(); notify();
        return { ok: true };
      }

      case 'BOOST_MACHINE_TEMP': {
        const m = state.machines.find(x => x.id === payload.machineId);
        if (!m || !m.owned) return { ok: false };
        m.boostLeft = 60;
        pushBlockFx(m.id, '🔥 +20% Tốc độ!', '#fbbf24');
        Snd().playTap(); notify();
        return { ok: true };
      }

      default:
        return { ok: false };
    }
  }

  function rotateBlock(blockId) {
    const blocks = getLayoutBlocks(state);
    const b = blocks.find(x => x.id === blockId);
    if (!b) return { ok: false };
    const nw = b.h, nh = b.w;
    const nx = clamp(b.x, 0, Math.max(0, state.layout.cols - nw));
    const ny = clamp(b.y, 0, Math.max(0, state.layout.rows - nh));
    const colliding = blocks.filter(o => o.id !== blockId && rectsOverlap(nx, ny, nw, nh, o.x, o.y, o.w, o.h));

    const old = { x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot };
    setBlockTransform(b, nx, ny, nw, nh, ((b.rot || 0) + 1) % 2);

    let allOk = true;
    const ignoreSet = colliding.map(c => c.id);
    for (const col of colliding) {
      const restIgnore = ignoreSet.filter(id => id !== col.id);
      const spot = findFreeSpot(col.id, col.w, col.h, col.x, col.y, state, restIgnore);
      if (!spot) { allOk = false; break; }
      setBlockTransform(col, spot.x, spot.y, col.w, col.h, col.rot);
    }
    if (!allOk) {
      setBlockTransform(b, old.x, old.y, old.w, old.h, old.rot);
      colliding.forEach(c => setBlockTransform(c, c.x, c.y, c.w, c.h, c.rot));
      return { ok: false, msg: 'Không đủ chỗ trống để xoay 90°!' };
    }
    state.layout.manualArranged = true;
    redrawSmartWalkways(state);
    computeLayoutEfficiency(state);
    syncCargoVisualItems(state);
    Snd().playTap();
    saveGame(); notify();
    return { ok: true };
  }

  function toggleWalkway(gx, gy, forceVal = null) {
    if (gx < 0 || gy < 0 || gx >= state.layout.cols || gy >= state.layout.rows) return false;
    if (getLayoutBlocks(state).some(b => gx >= b.x && gx < b.x + b.w && gy >= b.y && gy < b.y + b.h)) return false;
    const key = `${gx},${gy}`;
    const set = new Set(state.layout.walkways || []);
    if (forceVal === true) set.add(key);
    else if (forceVal === false) set.delete(key);
    else set.has(key) ? set.delete(key) : set.add(key);
    state.layout.walkways = Array.from(set);
    computeLayoutEfficiency(state);
    saveGame(); notify();
    return true;
  }

  function autoArrangeLayout() {
    buildAutoLayoutForState(state);
    syncCargoVisualItems(state);
    addRadio('office', 'Quản đốc Xưởng', `✨ Đã giao lại cho xưởng tự xếp chuẩn dây chuyền (Hiệu suất ${state.layout.efficiency}%)!`, 'success');
    saveGame(); notify();
  }

  function executeRadioAction(msgId) {
    const msg = state.radioMessages.find(m => m.id === msgId);
    if (!msg || !msg.action) return;
    const act = msg.action;
    let res = { ok: false };
    if (act.type === 'buy_missing') res = buyMissingList(act.payload, state);
    else if (act.type === 'maintain_machine') res = maintainMachine(act.payload, state);
    else if (act.type === 'tap_report') res = tapReportOrder(act.payload, state);
    else if (act.type === 'switch_digital') res = dispatch('SET_REPORT_MODE', { mode: 'digital' });
    if (res && res.ok) { msg.action = null; notify(); }
  }

  // ===== MÃ MẶT BẰNG & MÃ CHUỖI LƯU XƯỞNG MANG SANG ĐIỆN THOẠI KHÁC =====
  function exportLayoutCode() {
    const payload = { c: state.layout.cols, r: state.layout.rows, p: state.layout.positions, w: state.layout.walkways };
    return 'PM53L-' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }

  function importLayoutCode(codeStr) {
    try {
      const clean = codeStr.trim().replace(/^PM(25D|53L)-/, '');
      const parsed = JSON.parse(decodeURIComponent(escape(atob(clean))));
      if (!parsed || !parsed.p) return { ok: false, msg: 'Mã mặt bằng không hợp lệ!' };
      state.layout.cols = clamp(parsed.c || state.layout.cols, 12, 24);
      state.layout.rows = clamp(parsed.r || state.layout.rows, 10, 20);
      state.layout.positions = { ...state.layout.positions, ...parsed.p };
      state.layout.walkways = Array.isArray(parsed.w) ? parsed.w : [];
      state.layout.manualArranged = true;
      computeLayoutEfficiency(state);
      saveGame(); notify();
      return { ok: true };
    } catch (e) {
      return { ok: false, msg: 'Không đọc được Mã mặt bằng này!' };
    }
  }

  // Mã chuỗi 1 dòng mang toàn bộ xưởng sang điện thoại/máy tính khác (chuẩn Mục 22 tài liệu v5.3!)
  function exportSaveCodeString() {
    const compact = { ...state, actors: [], radioMessages: state.radioMessages.slice(0, 12), completedOrders: state.completedOrders.slice(0, 10) };
    const payload = { state: compact, orderSeq, msgSeq, loanSeq };
    return 'VAO-CA-53:' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  }

  function importSaveCodeString(codeStr) {
    try {
      const clean = codeStr.trim().replace(/^VAO-CA-53:/, '');
      const jsonStr = clean.startsWith('{') ? clean : decodeURIComponent(escape(atob(clean)));
      return importSaveJSON(jsonStr);
    } catch (e) {
      return false;
    }
  }

  function setSpeed(spd) { state.speed = spd; notify(); }
  function selectDept(deptId) { state.selectedDeptId = deptId; notify(); }

  function saveGame() {
    if (silentSim || !state) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ state, orderSeq, msgSeq, loanSeq })); } catch (e) {}
  }

  function ensureV53State(s) {
    if (!s || (s.version !== 53 && s.version !== 54)) return false;
    // Khi nâng từ bản cũ (v53) lên v54 -> reset sạch bố cục mặc định sang Văn phòng kính 3x2 & cổng 4 cạnh, giữ nguyên tiền/cấp/máy/đơn!
    if (s.version < 54) {
      s.version = 54;
      s.layout = null;
      buildAutoLayoutForState(s);
      s.actors = [];
    }
    if (!Array.isArray(s.actors) || s.actors.length === 0) {
      if (window.HTActors && window.HTActors.initActors) window.HTActors.initActors(s);
    }
    if (!s.cameraMode) s.cameraMode = 'follow_me';
    applyCustomNamesToState(s);
    computeLayoutEfficiency(s);
    syncCargoVisualItems(s);
    return true;
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.state || (parsed.state.version !== 53 && parsed.state.version !== 54)) return false;
      state = parsed.state;
      orderSeq = parsed.orderSeq || 5301;
      msgSeq = parsed.msgSeq || 1;
      loanSeq = parsed.loanSeq || 1;
      ensureV53State(state);
      state.pausedForModal = !!(state.pendingEvent || state.daySummary || state.yearSummary || state.bankruptPrompt);
      notify();
      return true;
    } catch (e) { return false; }
  }

  function newGame(startLevelOrMode = 1) {
    let startLvl = 1;
    if (startLevelOrMode === 'full') startLvl = 5;
    else if (startLevelOrMode === 'tycoon') startLvl = 1;
    else startLvl = clamp(Number(startLevelOrMode) || 1, 1, 6);

    orderSeq = 5301; msgSeq = 1; loanSeq = 1; cargoSeq = 1;
    fxEvents = [];
    state = createInitialState(startLvl);
    state.version = 54;
    applyCustomNamesToState(state);

    // Tạo sẵn 2-3 đơn khách hỏi đầu ca
    state.incomingOrders.push(generateOrder({}, state), generateOrder({}, state));
    if (startLvl >= 3) state.incomingOrders.push(generateOrder({}, state));

    const spec = getLevelSpec(startLvl);
    addRadio('office', 'Vào Ca Xưởng In',
      `☀️ Bắt đầu ca tại Cấp ${startLvl} — "${spec.name}" (Quỹ ${formatMoneyShort(spec.startCash)}). ${spec.perkText}`,
      'success', null, state);
    saveGame();
    notify();
  }

  function exportSaveJSON() { return JSON.stringify({ state, orderSeq, msgSeq, loanSeq }, null, 2); }
  function importSaveJSON(jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || !parsed.state || (parsed.state.version !== 53 && parsed.state.version !== 54)) return false;
      state = parsed.state;
      orderSeq = parsed.orderSeq || 5301;
      msgSeq = parsed.msgSeq || 1;
      loanSeq = parsed.loanSeq || 1;
      ensureV53State(state);
      saveGame(); notify();
      return true;
    } catch (e) { return false; }
  }

  return {
    getState: () => state,
    getLevelSpec, getSeason, formatMoney, formatMoneyShort, formatClock,
    toWorkMinutes, addWorkMinutes,
    subscribe, newGame, loadGame, saveGame,
    exportSaveJSON, importSaveJSON, exportSaveCodeString, importSaveCodeString,
    tick, setSpeed, selectDept, dispatch,
    acceptOrder, changeActiveOrderRoute,
    rejectOrder: (id) => dispatch('REJECT_ORDER', { orderId: id }),
    tapReportOrder, buyMaterial, buyMissingList, maintainMachine,
    getMachineUpgradeCost, dispatchDeliveryTrip,
    executeRadioAction, resolveEvent, startNextDay,
    checkMissingMaterials, getLayoutBlocks, canPlaceBlock, moveBlock, resizeBlock, rotateBlock,
    getGateAnchorTile, toggleWalkway, autoArrangeLayout, computeLayoutEfficiency,
    exportLayoutCode, importLayoutCode,
    getWarehouseCapacity, getWorkforceSummary, getEffectiveMachineWorkers,
    getBottleneck, getExamRequirementStatus, runTwoDayComparison,
    getCustomNames, saveCustomNames, resetCustomNames,
    pushFx, pushBlockFx, getFxEvents
  };
})();
