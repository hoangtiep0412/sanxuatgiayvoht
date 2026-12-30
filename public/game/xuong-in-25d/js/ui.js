/**
 * Điều phối giao diện & trải nghiệm người dùng v5.3 (HTUI)
 * Chuẩn hóa 100% theo "Vào ca xưởng in v5.3" kết hợp sân khấu 2.5D Isometric:
 * - Màn hình chính trên điện thoại là Xưởng 2.5D toàn màn hình; bảng công việc ẩn, chỉ trượt lên khi chạm 1 trong 5 thẻ đáy,
 *   và TỰ ẨN ngay khi người chơi kéo/chụm 2 ngón xem xưởng!
 * - Góc trên trái: ô nhắc việc lên cấp (đủ điều kiện tự chuyển màu HỒNG nổi bật -> bấm vào thi lên cấp ngay!)
 * - 5 Thẻ công việc đồng bộ Mobile & Desktop:
 *   1. Việc (theo đúng vai đang cầm: Quản lý / Tổ trưởng / Thợ máy 3 tốc độ + lau máy / Kho & Giao ghép chuyến) + Thương hiệu Vở nhà (Cấp 6)
 *   2. Lịch đơn (xem theo Đơn hoặc theo Máy, đổi thứ tự chạy khi là Quản lý, đổi cách làm vở)
 *   3. Tổ máy (nhân sự, Bộ phận vận chuyển, Xe nâng, Khâu nghẽn nhất, nâng Bậc máy 1..4, mua Máy số 2, Ca đêm)
 *   4. Mục tiêu (Đường lên 6 cấp, Bài thi 1–3 sao, 3 Mục tiêu tháng, Tin các tổ báo về, 13 Thành tích, 17 Khách quen)
 *   5. Số liệu (So sánh Sổ tay vs Chạm + Chạy thử 2 ngày trên bản sao xưởng, Sản lượng máy, Vốn vay, Mã chuỗi mang xưởng sang máy khác)
 * - Chạm trực tiếp trên sàn 2.5D: Người ("Vào vị trí này"), Kiện hàng, Máy/Kệ, Cổng Nhập/Xuất, Xe tải
 */

window.HTUI = (() => {
  const E = window.HTEngine;
  const D = window.HTData;

  let activeTab = 'work'; // 'work' | 'schedule' | 'machines' | 'goals' | 'metrics'
  let mobileDrawerOpen = false;
  let scheduleSubView = 'by_order'; // 'by_order' | 'by_machine'
  let goalsSubView = 'exam'; // 'exam' | 'radio' | 'achievements' | 'customers'
  let settingsOpen = false;

  let currentSelection = { type: 'none', blockId: null, actorId: null, vehicleId: null, cargoId: null, gateKey: null };
  let quickAlertAction = null;
  let lastDrawerSig = '';
  let lastInspectorSig = '';
  let toastTimer = null;
  let lastRenderTime = performance.now();

  const $ = (id) => document.getElementById(id);
  const isMobileViewport = () => window.innerWidth <= 960;

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3100);
  }

  function openMobileDrawer(tabName = null) {
    if (tabName) activeTab = tabName;
    mobileDrawerOpen = true;
    lastDrawerSig = '';
    const drawer = $('work-drawer');
    if (drawer) drawer.classList.add('mob-open');
    syncTabButtons();
    if (E.getState()) {
      if (E.getState().tutorialStep === 1 && activeTab === 'work') {
        E.dispatch('ADVANCE_TUTORIAL');
      }
      renderDrawer(E.getState(), 'action');
    }
  }

  function closeMobileDrawer() {
    if (!mobileDrawerOpen) return;
    mobileDrawerOpen = false;
    const drawer = $('work-drawer');
    if (drawer) drawer.classList.remove('mob-open');
    syncTabButtons();
  }

  function syncTabButtons() {
    document.querySelectorAll('.d5-tab').forEach(b => b.classList.toggle('active', b.dataset.mainTab === activeTab));
    document.querySelectorAll('.b5-tab').forEach(b => {
      b.classList.toggle('active', mobileDrawerOpen && b.dataset.mainTab === activeTab);
    });
  }

  function setZenMode(on) {
    document.body.classList.toggle('zen-mode', !!on);
    if ($('zen-topbar')) $('zen-topbar').classList.toggle('hidden', !on);
    if (on) {
      closeMobileDrawer();
      window.HTCanvas.clearSelection();
      showToast('👁️ Chế độ Ngắm xưởng — kéo hoặc chụm 2 ngón để xem cận cảnh!');
    }
    setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
  }

  // ===== THANH ĐỈNH, Ô NHẮC VIỆC LÊN CẤP MÀU HỒNG & HƯỚNG DẪN 8 BƯỚC =====
  function renderTopHudAndGoalPill(state) {
    const cn = E.getCustomNames();
    const lvlSpec = E.getLevelSpec(state.level);
    $('hud-factory-name').textContent = (cn.factoryName && cn.factoryName.trim()) ? cn.factoryName.trim() : 'Xưởng In PrintMaster';
    $('hud-level-badge').textContent = `Cấp ${state.level} · ${lvlSpec.name}`;
    $('hud-clock').textContent = `T${state.month} · Ngày ${state.day} · ${E.formatClock(state.minute)}`;
    $('hud-cash').textContent = E.formatMoneyShort(state.cash);
    $('hud-rep').textContent = `UT ${Math.round(state.reputation)}`;

    document.querySelectorAll('.spd-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.speed) === state.speed);
    });

    document.querySelectorAll('.role-chip').forEach(b => {
      b.classList.toggle('active', b.dataset.role === state.role);
    });

    // Camera icon & bubbles icon trên Watch Rail
    const camObj = D.CAMERA_MODES.find(c => c.id === state.cameraMode) || D.CAMERA_MODES[0];
    if ($('btn-cycle-cam')) {
      $('btn-cycle-cam').textContent = camObj.icon;
      $('btn-cycle-cam').title = `Máy quay: ${camObj.label} (${camObj.desc})`;
    }
    if ($('btn-toggle-bubbles')) $('btn-toggle-bubbles').classList.toggle('active', !!state.showBubbles);

    // Góc trên trái: Ô nhắc việc kế tiếp để lên cấp!
    const goalBtn = $('btn-next-level-pill');
    const examStatus = E.getExamRequirementStatus(state);
    if (goalBtn) {
      goalBtn.classList.remove('ready-exam', 'in-exam');
      if (state.activeExam) {
        const ex = state.activeExam;
        const remMin = Math.max(0, ex.deadlineWorkMin - E.toWorkMinutes(state.day, state.minute));
        goalBtn.classList.add('in-exam');
        goalBtn.textContent = `🏁 Đang thi Cấp ${ex.targetLevel}: Xong ${ex.completedIds.length}/${ex.orderIds.length} đơn · còn ${(remMin / 60).toFixed(1)}h`;
      } else if (!examStatus.hasNext) {
        const bt = D.BRAND_TIERS[state.ownBrand?.brandTier || 0];
        goalBtn.textContent = `👑 Cấp 6 Tối đa · Thương hiệu: ${bt ? bt.name : 'Mới ra mắt'}`;
      } else if (examStatus.allMet) {
        goalBtn.classList.add('ready-exam');
        goalBtn.textContent = `🌸 ĐỦ ĐIỀU KIỆN LÊN CẤP ${examStatus.nextLevel} — Bấm vào đi thi ngay!`;
      } else if (examStatus.onCooldown) {
        goalBtn.textContent = `⏳ Chờ ${Math.ceil(examStatus.cooldownLeftMin)}p nữa để thi lại Cấp ${examStatus.nextLevel}`;
      } else {
        const nextReq = examStatus.list.find(r => !r.done) || examStatus.list[0];
        const curStr = nextReq.key === 'netWorth' ? E.formatMoneyShort(nextReq.current) : nextReq.current.toLocaleString('vi-VN');
        const tarStr = nextReq.key === 'netWorth' ? E.formatMoneyShort(nextReq.target) : nextReq.target.toLocaleString('vi-VN');
        goalBtn.textContent = `🎯 Lên Cấp ${examStatus.nextLevel}: ${nextReq.label} (${curStr}/${tarStr})`;
      }
    }

    // Pill cảnh báo nhanh (chờ báo sổ tay / máy hỏng / hàng tràn lối đi)
    const alertBtn = $('btn-quick-alert-pill');
    if (alertBtn) {
      const waitOrders = state.activeOrders.filter(o => o.stages[o.currentStageIdx]?.awaitingReport && o.stages[o.currentStageIdx]?.reportWaitLeft > 2);
      const brokenM = state.machines.find(m => m.owned && m.status === 'broken');
      quickAlertAction = null;
      alertBtn.className = 'alert-pill';
      if (waitOrders.length > 0) {
        alertBtn.textContent = `✅ Chạm báo xong ngay (${waitOrders.length} máy đang chờ sổ)`;
        alertBtn.classList.add('action');
        quickAlertAction = { type: 'tap_all_reports' };
      } else if (brokenM) {
        alertBtn.textContent = `🚨 ${brokenM.code} hỏng — Chạm bảo trì ngay`;
        alertBtn.classList.add('danger');
        quickAlertAction = { type: 'focus_machine', id: brokenM.id };
      } else if ((state.aisleOverflowCrates || 0) > 0) {
        alertBtn.textContent = `⚠️ Kho chật tràn ${state.aisleOverflowCrates} kiện ra lối đi (người đi chậm!)`;
        quickAlertAction = { type: 'open_logistics' };
      } else {
        alertBtn.classList.add('hidden');
      }
    }

    // Hướng dẫn 8 bước cho Cấp 1
    const tutBanner = $('tutorial-banner');
    if (tutBanner) {
      if (state.tutorialStep >= 1 && state.tutorialStep <= 8) {
        const stepObj = D.TUTORIAL_STEPS[state.tutorialStep - 1];
        $('tut-step-tag').textContent = `Hướng dẫn tân thủ · Bước ${stepObj.step}/8${stepObj.step <= 2 ? ' (Thời gian đang dừng)' : ''}`;
        $('tut-title').textContent = stepObj.title;
        $('tut-text').textContent = stepObj.text;
        tutBanner.classList.remove('hidden');
      } else {
        tutBanner.classList.add('hidden');
      }
    }

    // Badges trên 5 thẻ đáy điện thoại
    const workCount = state.role === 'manager'
      ? state.incomingOrders.length
      : (state.role === 'logistics' ? state.readyToShipOrders.length : state.activeOrders.filter(o => o.stages[o.currentStageIdx]?.awaitingReport).length);
    const bWork = $('badge-tab-work');
    if (bWork) { bWork.textContent = workCount; bWork.classList.toggle('hidden', workCount <= 0); }

    const schedCount = state.activeOrders.length;
    const bSched = $('badge-tab-schedule');
    if (bSched) { bSched.textContent = schedCount; bSched.classList.toggle('hidden', schedCount <= 0); }

    const hasMachWarn = state.machines.some(m => m.owned && (m.status === 'broken' || m.health < 35 || (m.assignedWorkers || 0) === 0));
    if ($('badge-tab-machines')) $('badge-tab-machines').classList.toggle('hidden', !hasMachWarn);
    if ($('badge-tab-goals')) $('badge-tab-goals').classList.toggle('hidden', !(examStatus.hasNext && examStatus.allMet));
  }

  // ===== THẺ NỔI KHI CHẠM NGƯỜI / KIỆN HÀNG / MÁY / KỆ / CỔNG / XE TRÊN XƯỞNG 2.5D =====
  function renderFloatingInspector(state, reason = 'action') {
    const box = $('dept-inspector');
    if (!box) return;
    if (document.activeElement && document.activeElement.closest('#dept-inspector')) return;

    if (currentSelection.type === 'none' || window.HTCanvas.isEditMode()) {
      box.classList.add('hidden');
      lastInspectorSig = 'none';
      return;
    }

    const closeHtml = `<button class="insp-dismiss" id="btn-dismiss-inspector" aria-label="Đóng">✕</button>`;

    // 1. CHẠM NGƯỜI: đang làm gì, đã nói gì, sửa tên, "Vào vị trí này"!
    if (currentSelection.type === 'actor' && currentSelection.actorId) {
      const a = (state.actors || []).find(x => x.id === currentSelection.actorId);
      if (!a) { currentSelection.type = 'none'; box.classList.add('hidden'); return; }
      const sig = `act:${a.id}:${a.name}:${a.taskText}:${a.lastSpeech}`;
      if (reason === 'tick' && sig === lastInspectorSig) return;
      lastInspectorSig = sig;
      const roleLbl = a.role === 'manager' ? '👔 Quản lý'
        : (a.role === 'designer' ? '🎨 Thiết kế'
          : (a.role === 'accountant' ? '💰 Kế toán'
            : (a.role === 'leader' ? '🦺 Tổ trưởng'
              : (a.role === 'transport' ? '🛒 Vận chuyển'
                : (a.role === 'customer' ? '🤝 Khách quen' : '🔧 Thợ máy')))));
      box.classList.remove('hidden');
      box.innerHTML = `
        ${closeHtml}
        <div class="insp-info">
          <h3>
            <span class="tag channel">${roleLbl}</span>
            <input id="inp-rename-actor" type="text" value="${a.name.replace(/"/g, '&quot;')}" style="padding:3px 7px;border-radius:6px;border:1px solid #334155;background:#070b14;color:#fff;font-weight:700;font-size:12px;width:155px;" />
            <button class="btn sm secondary" data-rename-actor="${a.id}">✏️ Lưu</button>
          </h3>
          <p>Đang làm: <b style="color:#f8fafc">${a.taskText}</b><br/>Vừa nói: <i style="color:#93c5fd">"${a.lastSpeech || '...'}"</i></p>
        </div>
        <div class="insp-actions">
          ${a.role === 'designer' ? `<button class="btn sm primary" data-jump-tab="work" data-jump-role="manager">🎨 Mở đơn &amp; Mẫu bìa</button>` : ''}
          ${a.role === 'accountant' ? `<button class="btn sm primary" data-jump-tab="metrics">💰 Mở Sổ quỹ &amp; Công nợ</button>` : ''}
          ${(a.role !== 'customer' && a.role !== 'designer' && a.role !== 'accountant') ? `<button class="btn sm primary" data-assume-actor="${a.id}">🎯 Vào vị trí này</button>` : ''}
          <button class="btn sm" data-follow-actor="${a.id}">🎥 Đi theo</button>
          ${(a.role !== 'designer' && a.role !== 'accountant') ? `<button class="btn sm warn" data-command-actor="${a.id}">🚶 Điều tới máy (+20%)</button>` : ''}
          ${a.role === 'customer'
            ? `<button class="btn sm success" data-interact-actor="${a.id}" data-interact-type="approve_proof">✅ Duyệt mẫu (+1 UT)</button>`
            : `<button class="btn sm success" data-interact-actor="${a.id}" data-interact-type="motivate">👏 Động viên</button>`}
        </div>
      `;
      return;
    }

    // 2. CHẠM KIỆN HÀNG / CUỘN GIẤY TRÊN SÀN: hàng của ai, lệnh nào, ở khâu nào, kịp hay trễ!
    if (currentSelection.type === 'cargo' && currentSelection.cargoId) {
      const c = (state.cargoItems || []).find(x => x.id === currentSelection.cargoId);
      if (!c) { currentSelection.type = 'none'; box.classList.add('hidden'); return; }
      const sig = `cargo:${c.id}:${c.stageName}:${c.onTimeStatus}`;
      if (reason === 'tick' && sig === lastInspectorSig) return;
      lastInspectorSig = sig;
      const badgeCls = c.onTimeStatus === 'late' ? 'danger' : (c.onTimeStatus === 'risk' ? 'warn' : 'ok');
      const badgeTxt = c.onTimeStatus === 'late' ? '🔴 Đang trễ hạn' : (c.onTimeStatus === 'risk' ? '🟠 Dễ trễ / Cần ưu tiên' : '🟢 Đang kịp hạn');
      box.classList.remove('hidden');
      box.innerHTML = `
        ${closeHtml}
        <div class="insp-info">
          <h3>📦 Kiện hàng <b>${c.orderId}</b> <span class="tag ${badgeCls}">${badgeTxt}</span></h3>
          <p>Khách hàng: <b style="color:#fff">${c.customerName}</b> · Mặt hàng: <b>${c.productName}</b> (${c.crates} kiện)<br/>Hiện tại: <span style="color:#7dd3fc">${c.stageName}</span></p>
        </div>
        <div class="insp-actions">
          ${c.orderId !== 'KHO-QUÁ-TẢI' ? `<button class="btn sm primary" data-prioritize-order="${c.orderId}">⬆ Đẩy ưu tiên đầu lịch</button>` : `<button class="btn sm warn" data-jump-tab="work" data-jump-role="logistics">🚚 Mở Kho &amp; Xuất xe</button>`}
        </div>
      `;
      return;
    }

    // 3. CHẠM CỔNG NHẬP / CỔNG XUẤT: xe giấy sắp tới, xe giao đang đi đâu!
    if (currentSelection.type === 'gate' && currentSelection.gateKey) {
      const gk = currentSelection.gateKey;
      const sig = `gate:${gk}:${state.vehicles.length}:${state.inTransitOrders.length}:${state.readyToShipOrders.length}`;
      if (reason === 'tick' && sig === lastInspectorSig) return;
      lastInspectorSig = sig;
      box.classList.remove('hidden');
      if (gk === 'in') {
        const inTrucks = (state.vehicles || []).filter(v => v.kind === 'in');
        const desc = inTrucks.length === 0
          ? 'Hiện không có xe giấy nào ngoài cổng. Có thể đặt mua thêm giấy cuộn / giấy ram.'
          : inTrucks.map(v => `${v.label} (${v.cargoText}) — ${v.waitingSpace ? 'Đang chờ kho trống chỗ!' : (v.state === 'loading' ? 'Đang dỡ vào kho' : 'Đang tiến vào cổng')}`).join(' · ');
        box.innerHTML = `
          ${closeHtml}
          <div class="insp-info">
            <h3><span class="tag warn">⬇ CỔNG NHẬP GIẤY</span> Lịch xe nguyên liệu</h3>
            <p>${desc}</p>
          </div>
          <div class="insp-actions">
            <button class="btn sm primary" data-buy-mat="paper_writing">🧻 Mua 1.000kg Giấy viết (20tr)</button>
            <button class="btn sm" data-buy-mat="paper_digital">📄 Mua 20 ram In nhanh (1,6tr)</button>
          </div>
        `;
      } else {
        const busyFleet = (state.fleet || []).filter(t => t.busy);
        const transitDesc = busyFleet.length === 0
          ? `Đội xe nhà (${state.fleet.length} xe) đang đậu sẵn sàng. Kho TP hiện có ${state.readyToShipOrders.length} đơn chờ xuất.`
          : busyFleet.map(t => `${t.name} đang đi giao ${t.destLabel} (~${Math.ceil(t.returnLeft)}p nữa về)`).join(' · ');
        box.innerHTML = `
          ${closeHtml}
          <div class="insp-info">
            <h3><span class="tag ok">⬆ CỔNG XUẤT HÀNG</span> Điều phối xe tải đi giao</h3>
            <p>${transitDesc}</p>
          </div>
          <div class="insp-actions">
            <button class="btn sm success" id="btn-insp-dispatch-own" ${state.readyToShipOrders.length === 0 ? 'disabled' : ''}>🚚 Cho xe nhà xuất bến (${state.readyToShipOrders.length} đơn)</button>
            <button class="btn sm warn" id="btn-insp-dispatch-hired" ${state.readyToShipOrders.length === 0 ? 'disabled' : ''}>🚛 Gọi xe thuê 12K (3tr)</button>
          </div>
        `;
      }
      return;
    }

    // 4. CHẠM XE TẢI 2.5D
    if (currentSelection.type === 'vehicle' && currentSelection.vehicleId) {
      const v = (state.vehicles || []).find(x => x.id === currentSelection.vehicleId);
      if (!v) { currentSelection.type = 'none'; box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      box.innerHTML = `
        ${closeHtml}
        <div class="insp-info">
          <h3>🚚 ${v.label} <span class="tag ${v.kind === 'in' ? 'warn' : 'ok'}">${v.kind === 'in' ? 'Xe Giấy vào' : 'Xe Giao hàng'}</span></h3>
          <p>Chuyến hàng: <b style="color:#fff">${v.cargoText}</b></p>
        </div>
        <div class="insp-actions">
          <button class="btn sm primary" data-follow-vehicle="${v.id}">🎥 Máy quay đi theo xe</button>
        </div>
      `;
      return;
    }

    // 5. CHẠM MÁY MÓC HOẶC Ô KHO KỆ: đang chạy lệnh gì, bao giờ xong, lệnh nào đang chờ!
    if (currentSelection.type === 'block' && currentSelection.blockId) {
      const b = E.getLayoutBlocks(state).find(x => x.id === currentSelection.blockId);
      if (!b) { currentSelection.type = 'none'; box.classList.add('hidden'); return; }
      box.classList.remove('hidden');

      if (b.rack) {
        const cap = E.getWarehouseCapacity(state);
        box.innerHTML = `
          ${closeHtml}
          <div class="insp-info">
            <h3>📦 ${b.name} <span class="tag channel">Kệ Tầng ${state.rackLevel}</span></h3>
            <p>${b.kind === 'rack_paper'
              ? `Kho giấy hiện chứa: <b>${cap.curPaperCrates}/${cap.maxPaperCrates} kiện</b> (Viết: ${state.inventory.paper_writing}kg · Couche: ${state.inventory.paper_couche}kg · Ram: ${state.inventory.paper_digital}).`
              : (b.kind === 'rack_finished'
                ? `Kho thành phẩm: <b>${cap.curFinCrates}/${cap.maxFinCrates} kiện</b> (${state.readyToShipOrders.length} đơn sẵn sàng lên xe).`
                : 'Kệ lẻ bán thành phẩm giúp máy cạnh bên không bị đầy hàng đầu ra.')}</p>
          </div>
          <div class="insp-actions">
            ${b.kind === 'rack_paper' ? `<button class="btn sm primary" data-buy-mat="paper_writing">🧻 Mua giấy viết (20tr)</button>` : ''}
            ${b.kind === 'rack_finished' && state.readyToShipOrders.length > 0 ? `<button class="btn sm success" id="btn-insp-dispatch-own">🚚 Xuất xe đi giao</button>` : ''}
            ${b.kind === 'rack_buffer' ? `<button class="btn sm danger" data-remove-buffer="${b.id}">↩ Gỡ kệ lẻ (+1tr)</button>` : ''}
          </div>
        `;
        return;
      }

      if (b.machine) {
        const m = b.machine;
        const curOrd = m.currentOrderId ? state.activeOrders.find(o => o.id === m.currentOrderId) : null;
        const curSt = curOrd ? curOrd.stages[curOrd.currentStageIdx] : null;
        const remMin = curSt ? Math.max(0, Math.round(curSt.workRequired - curSt.progress + (m.setupLeft || 0))) : 0;
        const waitingQueue = state.activeOrders.filter(o => o.id !== m.currentOrderId && o.stages[o.currentStageIdx]?.machineType === m.type);
        const upgCost = E.getMachineUpgradeCost(m);
        const sig = `mach:${m.id}:${m.status}:${m.stagePct}:${m.assignedWorkers}:${Math.round(m.health)}:${waitingQueue.length}`;
        if (reason === 'tick' && sig === lastInspectorSig) return;
        lastInspectorSig = sig;

        box.innerHTML = `
          ${closeHtml}
          <div class="insp-info">
            <h3>
              ⚙️ [${m.code}] ${m.name} <span class="tag channel">Bậc ${m.tier}</span>
              <span class="tag ${(m.assignedWorkers || 0) >= m.workersNeeded ? 'ok' : 'warn'}">👷 ${m.assignedWorkers}/${m.workersNeeded} người</span>
              <span class="tag ${m.health < 40 ? 'danger' : 'ok'}">Bền ${Math.round(m.health)}%</span>
            </h3>
            <p>
              ${curOrd
                ? `Đang chạy: <b style="color:#38bdf8">${curOrd.id} (${curOrd.customerName})</b> · Tiến độ <b>${m.stagePct}%</b> (~${remMin}p nữa xong khâu)`
                : 'Hiện máy đang rảnh chờ lệnh.'}
              <br/>Hàng chờ máy này: <b>${waitingQueue.length > 0 ? waitingQueue.map(x => x.id).slice(0, 4).join(', ') : 'Không có'}</b>
            </p>
          </div>
          <div class="insp-actions">
            <button class="btn sm primary" data-stand-machine="${m.id}">🔧 Đứng máy này</button>
            <button class="btn sm" data-adj-worker="${m.id}" data-delta="-1">➖ Người</button>
            <button class="btn sm" data-adj-worker="${m.id}" data-delta="1">➕ Người</button>
            ${m.health < 95 ? `<button class="btn sm warn" data-maint-machine="${m.id}">🛠️ Bảo trì</button>` : ''}
            ${upgCost ? `<button class="btn sm success" data-upgrade-machine="${m.id}">⚡ Nâng Bậc ${m.tier + 1} (${E.formatMoneyShort(upgCost)})</button>` : ''}
          </div>
        `;
        return;
      }

      // Văn phòng Kính (Thiết kế · Kế toán · Quản lý)
      const recTotal = (state.pendingReceivables || []).reduce((a, r) => a + r.amount, 0);
      box.innerHTML = `
        ${closeHtml}
        <div class="insp-info">
          <h3>🏢 Văn Phòng Kính (${b.w}×${b.h} ô)</h3>
          <p>
            🎨 <b>Thiết kế:</b> ${state.incomingOrders.length} đơn mới hỏi · ${state.activeOrders.length} lệnh đang chạy<br/>
            💰 <b>Kế toán:</b> Quỹ <b>${E.formatMoneyShort(state.cash)}</b>${recTotal > 0 ? ` · Công nợ chờ thu ${E.formatMoneyShort(recTotal)}` : ''}<br/>
            👔 <b>Quản lý:</b> ${state.readyToShipOrders.length} đơn sẵn sàng xuất xe
          </p>
        </div>
        <div class="insp-actions">
          <button class="btn sm primary" data-jump-tab="work" data-jump-role="manager">💼 Bàn Quản lý &amp; Thiết kế</button>
          <button class="btn sm success" data-jump-tab="metrics">💰 Sổ quỹ Kế toán</button>
          <button class="btn sm" data-jump-tab="schedule">📋 Lịch đơn</button>
        </div>
      `;
    }
  }

  // ===== RENDER NỘI DUNG 5 THẺ TRONG BẢNG CÔNG VIỆC =====
  function renderWorkTab(state) {
    const roleObj = D.ROLES.find(r => r.id === state.role) || D.ROLES[0];
    let html = `
      <div class="sec-card highlight">
        <div class="sec-head">
          <span class="sec-title">${roleObj.icon} Bạn đang cầm vai: ${roleObj.label}</span>
          <span class="tag ok">3 vai kia AI tự lo</span>
        </div>
        <div class="sec-sub">${roleObj.desc}</div>
      </div>
    `;

    // CẤP 6: KHỐI THƯƠNG HIỆU VỞ NHÀ MÌNH (Hiện ngay đầu thẻ Việc khi đạt Cấp 6!)
    if (state.level >= 6 && state.ownBrand) {
      const ob = state.ownBrand;
      const bt = D.BRAND_TIERS[ob.brandTier || 0];
      const nextBt = D.BRAND_TIERS[(ob.brandTier || 0) + 1];
      html += `
        <div class="sec-card pink">
          <div class="sec-head">
            <span class="sec-title">👑 Thương Hiệu Vở Nhà: ${bt.name} (Bậc ${ob.brandTier}/5)</span>
            <span class="tag pink">Đã bán: ${ob.totalSold.toLocaleString('vi-VN')} cuốn</span>
          </div>
          <div class="sec-sub">
            Mẫu hiện tại: <b style="color:#fff">${ob.hasDesign ? ob.designName : 'Chưa ra mẫu'}</b> · Độ mới: <b>${Math.round(ob.freshness * 100)}%</b> · Tồn kho bán: <b style="color:#34d399">${ob.stockUnits.toLocaleString('vi-VN')} cuốn</b>
            ${nextBt ? `<br/>Mốc kế tiếp "${nextBt.name}": cần ${nextBt.soldTarget.toLocaleString('vi-VN')} cuốn (Thưởng +${E.formatMoneyShort(nextBt.reward)})` : ''}
          </div>
          ${ob.printingBatch ? `<div class="sec-sub" style="color:#7dd3fc">⚙️ Dây chuyền đang in lô ${ob.printingBatch.qty.toLocaleString('vi-VN')} cuốn (${Math.round((ob.printingBatch.progress / ob.printingBatch.workRequired) * 100)}%)...</div>` : ''}
          <div class="row-between">
            <button class="btn sm pink" id="btn-brand-design">🎨 Ra mẫu mới (-15tr)</button>
            <button class="btn sm primary" data-brand-print="2000" ${!ob.hasDesign || ob.printingBatch ? 'disabled' : ''}>📚 In 2.000</button>
            <button class="btn sm primary" data-brand-print="5000" ${!ob.hasDesign || ob.printingBatch ? 'disabled' : ''}>📚 In 5.000</button>
            <button class="btn sm success" data-brand-print="10000" ${!ob.hasDesign || ob.printingBatch ? 'disabled' : ''}>📚 In 10.000</button>
          </div>
          <div class="row-between">
            ${D.BRAND_PRICES.map(p => `<button class="btn sm ${ob.priceTier === p.id ? 'warn' : 'secondary'}" data-brand-price="${p.id}" style="flex:1">${p.label}</button>`).join('')}
          </div>
        </div>
      `;
    }

    // 1. VAI QUẢN LÝ: Duyệt đơn khách hỏi (hiện rõ Kịp / Dễ trễ, Ép giá, 3 cách làm vở, đếm ngược 150p)
    if (state.role === 'manager') {
      const waitReps = state.activeOrders.filter(o => o.stages[o.currentStageIdx]?.awaitingReport);
      if (waitReps.length > 0) {
        html += `
          <div class="sec-card warn">
            <div class="row-between">
              <span class="sec-title">⏳ ${waitReps.length} khâu đang chờ chuyển sổ tay!</span>
              <button class="btn sm warn" id="btn-tap-all-now">✅ Chạm báo tất cả</button>
            </div>
          </div>
        `;
      }

      html += `<div class="sec-title" style="margin-top:2px;">📨 Khách đang hỏi đặt đơn (${state.incomingOrders.length}/3)</div>`;
      if (state.incomingOrders.length === 0) {
        html += `<div class="sec-card"><div class="sec-sub">Đang chờ khách mới liên hệ... Tăng Uy tín sẽ giúp đơn về nhanh và được giá cao hơn!</div></div>`;
      } else {
        html += state.incomingOrders.map(o => {
          const missing = E.checkMissingMaterials(o.reqMaterials, state);
          const matText = Object.keys(o.reqMaterials).map(k => {
            const m = D.MATERIALS[k];
            const ok = (state.inventory[k] || 0) >= o.reqMaterials[k];
            return `<span style="color:${ok ? '#94a3b8' : '#f87171'}">${m.short}: ${o.reqMaterials[k]}${m.unit}</span>`;
          }).join(' · ');
          const profit = o.netRevenue - o.estMatCost;

          return `
            <div class="sec-card ${o.isLowball ? 'warn' : ''}">
              <div class="sec-head">
                <span class="sec-title" style="color:#38bdf8">${o.id} · ${o.customerName} ${o.loyalty > 0 ? '❤️'.repeat(Math.min(3, o.loyalty)) : ''}</span>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  <span class="tag ${o.feasibility === 'on_time' ? 'ok' : 'warn'}">${o.feasibility === 'on_time' ? '🟢 Kịp hạn' : '🟠 Dễ trễ'}</span>
                  ${o.isLowball ? '<span class="tag danger">Ép giá 55%</span>' : ''}
                  ${o.isTightDeadline ? '<span class="tag warn">Hạn gắt +20%</span>' : ''}
                </div>
              </div>
              <div style="font-weight:700;color:#fff;">${o.qty.toLocaleString('vi-VN')} ${o.unit} — ${o.name} (${o.crates} kiện)</div>
              <div class="sec-sub">Tính khách: <b>${o.customerTraitLabel}</b> · Xe đi 1 lượt: <b>${o.tripMinutes}p</b> · Khách chờ: <b style="color:${o.waitExpireLeft < 40 ? '#f87171' : '#fde047'}">${Math.ceil(o.waitExpireLeft)}p</b></div>
              <div class="order-meta">
                <span>Tiền đơn: <strong class="money">${E.formatMoneyShort(o.netRevenue)}</strong></span>
                <span>Lãi sau giấy: <strong style="color:${profit > 0 ? '#38bdf8' : '#f87171'}">${E.formatMoneyShort(profit)}</strong></span>
                <span>Dự tính làm: <strong>~${(o.estMinutes / 60).toFixed(1)} giờ</strong></span>
                <span>Hạn giao: <strong>N${o.dueDay} · ${E.formatClock(o.dueMinute)}</strong></span>
              </div>
              <div class="sec-sub">Giấy cần: ${matText}</div>
              ${o.canUseAutoLine ? `
                <div class="sec-sub" style="color:#a7f3d0">💡 Gợi ý cách làm nhanh nhất: <b>${o.recommendedRoute === 'auto' ? '⚡ Dây chuyền' : (o.recommendedRoute === 'split' ? '✂️ Chia đôi' : '✋ Làm tay')}</b></div>
              ` : ''}
              <div class="row-between">
                ${missing.length > 0
                  ? `<button class="btn sm warn" style="flex:1" data-accept-order="${o.id}">⚠ Thiếu giấy (Nhấn báo mua)</button>`
                  : (o.canUseAutoLine
                    ? `<button class="btn sm ${o.recommendedRoute === 'auto' ? 'primary' : ''}" style="flex:1" data-accept-order="${o.id}" data-route-mode="auto">⚡ Dây chuyền</button>
                       <button class="btn sm ${o.recommendedRoute === 'manual' ? 'primary' : ''}" style="flex:1" data-accept-order="${o.id}" data-route-mode="manual">✋ Làm tay</button>
                       ${o.qty >= 1000 ? `<button class="btn sm ${o.recommendedRoute === 'split' ? 'success' : ''}" data-accept-order="${o.id}" data-route-mode="split">✂️ Chia đôi</button>` : ''}`
                    : `<button class="btn sm primary" style="flex:1" data-accept-order="${o.id}" data-route-mode="manual">✅ Nhận đơn</button>`)
                }
                <button class="btn sm secondary" data-reject-order="${o.id}">Bỏ qua</button>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 2. VAI TỔ TRƯỞNG: Điều người giữa các máy, Mượn người chéo khu, Bữa phụ, Bảo trì nhanh
    else if (state.role === 'leader') {
      const wf = E.getWorkforceSummary(state);
      const bn = E.getBottleneck(state);
      html += `
        <div class="sec-card">
          <div class="row-between">
            <div>
              <div class="sec-title">👷 Nhân sự xưởng: ${wf.total} người (Chờ việc: <b style="color:#34d399">${wf.idlePool}</b>)</div>
              <div class="sec-sub">${bn ? `🔥 Khâu nghẽn nhất: <b>${bn.name} (${bn.hours}h việc)</b>` : '🟢 Dây chuyền đang cân bằng, chưa có khâu nghẽn'}</div>
            </div>
            <button class="btn sm primary" id="btn-hire-worker">➕ Tuyển thợ (4tr)</button>
          </div>
        </div>
      `;
      html += state.machines.filter(m => m.owned).map(m => {
        const eff = E.getEffectiveMachineWorkers(m, state);
        return `
          <div class="sec-card ${m.health < 40 || eff < m.workersNeeded ? 'warn' : ''}">
            <div class="sec-head">
              <span class="sec-title">[${m.code}] ${m.name} (Bậc ${m.tier})</span>
              <span class="tag ${eff >= m.workersNeeded ? 'ok' : 'warn'}">Đứng máy: ${m.assignedWorkers}/${m.workersNeeded} (HL ${eff.toFixed(1)})</span>
            </div>
            <div class="sec-sub">Trạng thái: <b>${m.currentOrderId ? 'Đang chạy ' + m.currentOrderId + ' (' + m.stagePct + '%)' : 'Đang rảnh'}</b> · Độ bền: <b>${Math.round(m.health)}%</b></div>
            <div class="row-between">
              <div style="display:flex;gap:5px;">
                <button class="btn sm" data-adj-worker="${m.id}" data-delta="-1">➖ Bớt người</button>
                <button class="btn sm primary" data-adj-worker="${m.id}" data-delta="1">➕ Thêm người</button>
              </div>
              <div style="display:flex;gap:5px;">
                ${m.health < 95 ? `<button class="btn sm warn" data-maint-machine="${m.id}">🔧 Bảo trì</button>` : ''}
                <button class="btn sm success" data-snack-dept="${m.deptId}">☕ Bữa phụ khu (0,6tr)</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // 3. VAI THỢ MÁY: Đứng trực tiếp 1 máy, chọn 3 tốc độ (Chậm 75% · Vừa 100% · Nhanh 130%), vệ sinh 4p & chạm báo số
    else if (state.role === 'operator') {
      const owned = state.machines.filter(m => m.owned);
      const curM = owned.find(m => m.id === state.operatorMachineId) || owned[0];
      const curOrd = curM && curM.currentOrderId ? state.activeOrders.find(o => o.id === curM.currentOrderId) : null;
      const curSt = curOrd ? curOrd.stages[curOrd.currentStageIdx] : null;

      html += `
        <div class="sec-card">
          <div class="sec-title">🔧 Chọn máy bạn muốn trực tiếp đứng vận hành:</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px;">
            ${owned.map(m => `<button class="btn sm ${curM && curM.id === m.id ? 'primary' : ''}" data-stand-machine="${m.id}">${m.code}${m.currentOrderId ? ' ▶' : ''}</button>`).join('')}
          </div>
        </div>
      `;
      if (curM) {
        html += `
          <div class="sec-card highlight">
            <div class="sec-head">
              <span class="sec-title">⚙️ ${curM.name} (Bậc ${curM.tier})</span>
              <span class="tag ${curM.dirtiness > 50 ? 'warn' : 'ok'}">Độ bẩn lô mực: ${Math.round(curM.dirtiness || 0)}%</span>
            </div>
            <div class="sec-sub">
              ${curOrd ? `Lệnh đang chạy: <b style="color:#fff">${curOrd.id} (${curOrd.customerName})</b> · Khâu: <b>${curSt ? curSt.name : ''}</b> (${curM.stagePct}%)` : 'Máy đang chờ lệnh kế tiếp...'}
              <br/>Độ bền máy: <b>${Math.round(curM.health)}%</b> · Tỉ lệ hỏng hiện tại: <b>${curSt ? ((curSt.defectRate || 0.013) * 100).toFixed(1) : '1.3'}%</b>
            </div>
            <div class="sec-title" style="font-size:11.5px;margin-top:3px;">Tốc độ vận hành (ảnh hưởng trực tiếp tỉ lệ hàng hỏng!):</div>
            <div class="row-between">
              <button class="btn sm ${curM.operatorSpeed === 'slow' ? 'success' : ''}" style="flex:1" data-op-speed="slow" data-mach="${curM.id}">🐢 Chậm 75% (0,6% lỗi)</button>
              <button class="btn sm ${curM.operatorSpeed === 'normal' ? 'primary' : ''}" style="flex:1" data-op-speed="normal" data-mach="${curM.id}">⚙️ Vừa 100% (1,3% lỗi)</button>
              <button class="btn sm ${curM.operatorSpeed === 'fast' ? 'warn' : ''}" style="flex:1" data-op-speed="fast" data-mach="${curM.id}">🚀 Nhanh 130% (4,5% lỗi)</button>
            </div>
            <div class="row-between" style="margin-top:4px;">
              <button class="btn sm" data-clean-machine="${curM.id}" ${curM.cleaningLeft > 0 ? 'disabled' : ''}>🧽 Vệ sinh máy sạch 100% (4 phút)</button>
              ${curSt && curSt.awaitingReport ? `<button class="btn sm warn" data-tap-report="${curOrd.id}">✅ Chạm báo số xong ngay!</button>` : ''}
            </div>
          </div>
        `;
      }
    }

    // 4. VAI KHO & GIAO: Mua 3 loại giấy chuẩn v5.3, xem kệ & tràn lối đi, ghép chuyến xe tải tối đa 4 đơn
    else if (state.role === 'logistics') {
      const cap = E.getWarehouseCapacity(state);
      html += `
        <div class="sec-card ${cap.overflowCrates > 0 ? 'warn' : 'highlight'}">
          <div class="sec-head">
            <span class="sec-title">📦 Sức chứa Kho Kệ (Tầng ${cap.level})</span>
            <span class="tag ${cap.overflowCrates > 0 ? 'danger' : 'ok'}">${cap.overflowCrates > 0 ? `Tràn lối đi: ${cap.overflowCrates} kiện!` : 'Lối đi thông thoáng'}</span>
          </div>
          <div class="sec-sub">
            Kho Giấy (viền cam): <b>${cap.curPaperCrates}/${cap.maxPaperCrates} kiện</b> · Kho Thành Phẩm (viền xanh lá): <b>${cap.curFinCrates}/${cap.maxFinCrates} kiện</b>
            ${state.rackUpgradeTask ? `<br/><span style="color:#fde047">🏗️ Đang lắp Kệ Tầng ${state.rackUpgradeTask.targetLevel} (còn ${Math.ceil(state.rackUpgradeTask.left)}p)...</span>` : ''}
          </div>
          <div class="row-between">
            <button class="btn sm" data-buy-rack="rack_paper">🟧 +Ô Kho Giấy (2tr)</button>
            <button class="btn sm" data-buy-rack="rack_finished">🟩 +Ô Kho TP (2tr)</button>
            ${state.rackLevel < 3 ? `<button class="btn sm success" id="btn-upgrade-rack">⬆️ Thêm tầng kệ</button>` : ''}
          </div>
        </div>

        <div class="sec-card">
          <div class="sec-title">🧻 Nhập Giấy Nguyên Liệu (Giá giấy thị trường: ${Math.round(state.paperPriceMult * 100)}%)</div>
          ${Object.values(D.MATERIALS).map(m => {
            const qty = state.inventory[m.id] || 0;
            const cost = Math.round(m.batchBuy * m.basePrice * (m.category === 'paper_roll' ? state.paperPriceMult : 1));
            return `
              <div class="row-between" style="border-top:1px solid #1e293b;padding-top:6px;">
                <div>
                  <strong style="font-size:12px;">${m.short}</strong> <span class="tag ${qty < m.minAlert ? 'danger' : 'channel'}">Tồn: ${qty.toLocaleString('vi-VN')} ${m.unit}</span>
                  <div class="sec-sub">${m.desc}</div>
                </div>
                <button class="btn sm primary" data-buy-mat="${m.id}">Mua +${m.batchBuy} ${m.unit} (${E.formatMoneyShort(cost)})</button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="sec-card">
          <div class="sec-head">
            <span class="sec-title">🚚 Điều Xe Giao Hàng (Ghép tối đa 4 đơn/chuyến)</span>
            <span class="tag channel">Đội xe nhà: ${state.fleet.length}/6</span>
          </div>
          <div class="sec-sub">
            ${state.fleet.map(t => `• <b>${t.name}</b> (${t.tripsToday}/${t.maxTrips} chuyến): ${t.busy ? `<span style="color:#fde047">Đang đi ${t.destLabel} (~${Math.ceil(t.returnLeft)}p)</span>` : '<span style="color:#34d399">Đậu sẵn sàng</span>'}`).join('<br/>')}
          </div>
          <div class="sec-sub" style="margin-top:3px;">Đơn thành phẩm chờ lên xe: <b>${state.readyToShipOrders.length} đơn</b> (${state.readyToShipOrders.reduce((a, o) => a + (o.remainingShipCrates || o.crates), 0)} kiện)</div>
          <div class="row-between">
            <button class="btn sm success" style="flex:1" id="btn-dispatch-own" ${state.readyToShipOrders.length === 0 ? 'disabled' : ''}>🚚 Cho Xe nhà xuất bến (0,3tr)</button>
            <button class="btn sm warn" style="flex:1" id="btn-dispatch-hired" ${state.readyToShipOrders.length === 0 ? 'disabled' : ''}>🚛 Thuê xe 12 kiện (3tr)</button>
          </div>
          <div class="row-between">
            ${state.level >= 3 ? `<button class="btn sm" data-buy-truck="4">➕ Mua Xe 4 kiện (90tr)</button>` : ''}
            ${state.level >= 5 ? `<button class="btn sm primary" data-buy-truck="12">➕ Mua Xe 12 kiện (200tr)</button>` : ''}
          </div>
        </div>
      `;
    }

    return html;
  }

  // THẺ 2: LỊCH ĐƠN (Theo Đơn hoặc Theo Máy, đổi thứ tự chạy khi là Quản lý, đổi cách làm vở trước khi cắt)
  function renderScheduleTab(state) {
    const nowWork = E.toWorkMinutes(state.day, state.minute);
    let html = `
      <div class="sub-tabs">
        <button class="sub-tab ${scheduleSubView === 'by_order' ? 'active' : ''}" data-sched-view="by_order">📋 Theo lệnh (${state.activeOrders.length})</button>
        <button class="sub-tab ${scheduleSubView === 'by_machine' ? 'active' : ''}" data-sched-view="by_machine">⚙️ Theo từng máy</button>
      </div>
    `;

    if (scheduleSubView === 'by_order') {
      if (state.activeOrders.length === 0 && state.readyToShipOrders.length === 0 && state.inTransitOrders.length === 0) {
        html += `<div class="sec-card"><div class="sec-sub">Chưa có lệnh nào đang sản xuất. Hãy nhận đơn mới ở thẻ "Việc"!</div></div>`;
      }
      html += state.activeOrders.map((o, idx) => {
        const isLate = nowWork > o.dueWorkMin;
        const st = o.stages[o.currentStageIdx];
        const canChangeRoute = o.templateId === 'vo_truong_ghim' && o.currentStageIdx <= 1;
        return `
          <div class="sec-card ${isLate ? 'warn' : (o.isExam ? 'pink' : '')}">
            <div class="sec-head">
              <span class="sec-title">#${idx + 1} · ${o.id} · ${o.customerName}</span>
              <span class="tag ${isLate ? 'danger' : 'channel'}">${isLate ? 'ĐANG TRỄ!' : `Hạn N${o.dueDay} · ${E.formatClock(o.dueMinute)}`}</span>
            </div>
            <div class="sec-sub"><b>${o.qty.toLocaleString('vi-VN')} ${o.unit} ${o.name}</b> (${o.crates} kiện · ${E.formatMoneyShort(o.netRevenue)})</div>
            <div style="display:flex;flex-direction:column;gap:3px;">
              ${o.stages.map((sItem, sIdx) => {
                const pct = Math.min(100, Math.round((sItem.progress / Math.max(1, sItem.workRequired)) * 100));
                const cls = sIdx < o.currentStageIdx ? 'done' : (sIdx === o.currentStageIdx ? 'current' : '');
                return `
                  <div class="stage-row ${cls}">
                    <span class="stage-name">${sIdx < o.currentStageIdx ? '✓ ' : (sIdx === o.currentStageIdx ? '▶ ' : '· ')}${sItem.name}</span>
                    <div class="progress-track"><div class="progress-fill ${sIdx < o.currentStageIdx ? 'ok' : ''}" data-live-bar="${o.id}-${sIdx}" style="width:${pct}%"></div></div>
                    <span data-live-pct="${o.id}-${sIdx}" style="width:28px;text-align:right;color:#94a3b8">${pct}%</span>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="row-between" style="margin-top:2px;">
              <div style="display:flex;gap:4px;">
                ${state.role === 'manager' ? `
                  <button class="btn sm" data-reorder-order="${o.id}" data-dir="top" ${idx === 0 ? 'disabled' : ''} title="Đẩy lên đầu lịch">⏫ Đầu</button>
                  <button class="btn sm" data-reorder-order="${o.id}" data-dir="up" ${idx === 0 ? 'disabled' : ''}>▲</button>
                  <button class="btn sm" data-reorder-order="${o.id}" data-dir="down" ${idx === state.activeOrders.length - 1 ? 'disabled' : ''}>▼</button>
                ` : '<span class="sec-sub">Chuyển sang vai Quản lý để đổi thứ tự</span>'}
              </div>
              <div style="display:flex;gap:4px;">
                ${st && st.awaitingReport ? `<button class="btn sm warn" data-tap-report="${o.id}">✅ Chạm báo</button>` : ''}
                ${canChangeRoute ? `<button class="btn sm secondary" data-switch-route="${o.id}" data-next-route="${o.routeMode === 'auto' ? 'manual' : 'auto'}">🔄 Đổi sang ${o.routeMode === 'auto' ? 'Làm tay' : 'Dây chuyền'}</button>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('');

      if (state.readyToShipOrders.length > 0 || state.inTransitOrders.length > 0) {
        html += `<div class="sec-title">🚚 Thành phẩm chờ giao &amp; Đang trên đường</div>`;
        state.readyToShipOrders.forEach(o => {
          html += `<div class="sec-card"><div class="row-between"><span>📦 <b>${o.id}</b> (${o.customerName} · ${o.crates} kiện) — Chờ trong kho TP</span><button class="btn sm success" data-ship-order="${o.id}">Xuất xe</button></div></div>`;
        });
        state.inTransitOrders.forEach(o => {
          html += `<div class="sec-card"><div class="sec-sub">🚚 <b>${o.id}</b> đang trên xe tới <b>${o.customerName}</b> (~${Math.ceil(o.deliveryEtaLeft)} phút nữa tới nơi)...</div></div>`;
        });
      }
    } else {
      // Xem lịch theo từng Máy
      html += state.machines.filter(m => m.owned).map(m => {
        const running = m.currentOrderId ? state.activeOrders.find(o => o.id === m.currentOrderId) : null;
        const queue = state.activeOrders.filter(o => o.id !== m.currentOrderId && o.stages[o.currentStageIdx]?.machineType === m.type);
        return `
          <div class="sec-card">
            <div class="sec-head">
              <span class="sec-title">[${m.code}] ${m.name}</span>
              <span class="tag ${running ? 'ok' : ''}">${running ? `Đang chạy ${running.id} (${m.stagePct}%)` : 'Đang rảnh'}</span>
            </div>
            <div class="sec-sub">Hàng xếp chờ máy này (${queue.length}): ${queue.length ? queue.map(q => `<b>${q.id}</b> (${q.customerName})`).join(' → ') : 'Trống'}</div>
          </div>
        `;
      }).join('');
    }
    return html;
  }

  // THẺ 3: TỔ MÁY (Nhân sự, Bộ phận vận chuyển, Xe nâng, Khâu nghẽn, Bậc máy 1..4, Học nghề 3 bậc, Máy số 2 & Ca đêm)
  function renderMachinesTab(state) {
    const wf = E.getWorkforceSummary(state);
    const bn = E.getBottleneck(state);
    const LCFG = D.LOGISTICS_CONFIG;

    let html = `
      <div class="sec-card ${bn && bn.hours >= 1.5 ? 'warn' : 'highlight'}">
        <div class="sec-head">
          <span class="sec-title">🔥 Khâu nghẽn nhất: ${bn ? `${bn.name} (${bn.hours}h việc)` : 'Thông thoáng'}</span>
          <span class="tag channel">Tổng thợ: ${wf.total} (Rảnh ${wf.idlePool})</span>
        </div>
        <div class="sec-sub">Lương công nhân: 0,35 triệu/người/ngày · Cứ tuyển thêm 5 người sàn xưởng tự rộng thêm 1 dãy.</div>
        <div class="row-between">
          <button class="btn sm primary" id="btn-hire-worker">➕ Tuyển thợ máy (4tr)</button>
          ${state.level >= 5 ? `<button class="btn sm ${state.nightShiftEnabled ? 'warn' : 'secondary'}" id="btn-toggle-night">🌙 Ca đêm (+3h): ${state.nightShiftEnabled ? 'ĐANG BẬT' : 'Tắt'}</button>` : ''}
        </div>
      </div>

      <div class="sec-card">
        <div class="sec-head">
          <span class="sec-title">🛒 Bộ Phận Vận Chuyển Nội Bộ &amp; Xe Nâng</span>
          <span class="tag ${state.transportWorkers > 0 ? 'ok' : 'warn'}">${state.transportWorkers}/6 người · ${state.forkliftCount}/4 Xe nâng</span>
        </div>
        <div class="sec-sub">
          ${state.level < 2
            ? 'Lên Cấp 2 (Xưởng gia đình) sẽ lập được Bộ phận Vận chuyển chuyên trách (hiện Quản lý tự đi đẩy hàng).'
            : `Người đầu là Trưởng bộ phận (6tr), người sau 4tr. Đủ 3 người cả đội đi nhanh +20%. Xe nâng máy (45tr) chở 2 kiện/chuyến nhanh gấp đôi!`}
        </div>
        ${state.level >= 2 ? `
          <div class="row-between">
            <button class="btn sm primary" id="btn-hire-transport" ${state.transportWorkers >= 6 ? 'disabled' : ''}>
              ➕ Tuyển vận chuyển (${state.transportWorkers === 0 ? '6tr' : '4tr'})
            </button>
            <button class="btn sm warn" id="btn-buy-forklift" ${state.forkliftCount >= 4 ? 'disabled' : ''}>🚜 Mua Xe nâng máy (45tr)</button>
          </div>
        ` : ''}
      </div>
    `;

    // Học nghề cho các khu (Bậc 1..3: 5tr, 10tr, 15tr)
    html += `
      <div class="sec-card">
        <div class="sec-title">🎓 Học Nghề Các Khu (-20% hàng hỏng &amp; canh máy nhanh +10% mỗi bậc)</div>
        ${Object.values(state.departments).filter(d => d.id !== 'office').map(d => {
          const tier = d.skillTier || 0;
          const cost = LCFG.skillTierCosts[tier];
          return `
            <div class="row-between" style="border-top:1px solid #1e293b;padding-top:5px;">
              <span><b style="color:${d.zoneColor}">${d.shortName}</b> · Tay nghề Bậc ${tier}/3</span>
              ${tier < 3 ? `<button class="btn sm" data-train-dept="${d.id}">Học Bậc ${tier + 1} (${E.formatMoneyShort(cost)})</button>` : '<span class="tag ok">Bàn tay vàng ★</span>'}
            </div>
          `;
        }).join('')}
      </div>
    `;

    // Danh sách máy đang sở hữu -> Nâng bậc 1..4 (+35%/bậc)
    html += `<div class="sec-title">⚙️ Dàn Máy Đang Chạy (Nâng bậc +35% tốc độ/bậc)</div>`;
    html += state.machines.filter(m => m.owned).map(m => {
      const upgCost = E.getMachineUpgradeCost(m);
      return `
        <div class="sec-card">
          <div class="sec-head">
            <span class="sec-title">[${m.code}] ${m.name}</span>
            <span class="tag channel">Bậc ${m.tier}/4 · Bền ${Math.round(m.health)}%</span>
          </div>
          <div class="sec-sub">Tốc độ gốc: <b>${m.ratePerHour} ${m.unitLabel}</b> · Người đứng: <b>${m.assignedWorkers}/${m.workersNeeded}</b> · Canh máy: <b>${m.setupMinutes}p</b></div>
          <div class="row-between">
            <div style="display:flex;gap:4px;">
              <button class="btn sm" data-adj-worker="${m.id}" data-delta="-1">➖</button>
              <button class="btn sm" data-adj-worker="${m.id}" data-delta="1">➕ Người</button>
              <button class="btn sm" data-focus-block="${m.id}">👁️ Xem</button>
            </div>
            <div style="display:flex;gap:4px;">
              ${m.health < 95 ? `<button class="btn sm warn" data-maint-machine="${m.id}">🔧 Bảo trì</button>` : ''}
              ${upgCost ? `<button class="btn sm success" data-upgrade-machine="${m.id}">⚡ Bậc ${m.tier + 1} (${E.formatMoneyShort(upgCost)})</button>` : '<span class="tag ok">Bậc 4 Max</span>'}
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Cấp 5: Mở mua 5 dòng Máy số 2 chạy song song!
    const secondCatalog = state.machines.filter(m => m.isSecondMachine && !m.owned);
    if (secondCatalog.length > 0) {
      html += `<div class="sec-title">🏭 Đầu Tư Máy Số 2 Chạy Song Song (${state.level >= 5 ? 'Đã mở khóa' : 'Mở ở Cấp 5'})</div>`;
      html += secondCatalog.map(m => `
        <div class="sec-card">
          <div class="sec-head">
            <span class="sec-title">[${m.code}] ${m.name}</span>
            <span class="tag warn">${E.formatMoneyShort(m.buyCost)}</span>
          </div>
          <div class="sec-sub">${m.desc}</div>
          <button class="btn sm primary" data-buy-second="${m.id}" ${state.level < 5 ? 'disabled' : ''}>
            ${state.level < 5 ? '🔒 Mở ở Cấp 5 (Nhà máy)' : `🛒 Mua &amp; Lắp đặt (${E.formatMoneyShort(m.buyCost)})`}
          </button>
        </div>
      `).join('');
    }

    return html;
  }

  // THẺ 4: MỤC TIÊU (Đường lên 6 cấp & Bài thi, 3 Mục tiêu tháng, Tin các tổ báo về, 13 Thành tích, 17 Khách quen)
  function renderGoalsTab(state) {
    const exSt = E.getExamRequirementStatus(state);
    const unlockedSet = new Set(state.achievementsUnlocked || []);

    let html = `
      <div class="sub-tabs">
        <button class="sub-tab ${goalsSubView === 'exam' ? 'active' : ''}" data-goals-view="exam">🏁 Lên cấp &amp; Tháng</button>
        <button class="sub-tab ${goalsSubView === 'radio' ? 'active' : ''}" data-goals-view="radio">📻 Tin báo</button>
        <button class="sub-tab ${goalsSubView === 'achievements' ? 'active' : ''}" data-goals-view="achievements">🏆 Thành tích (${unlockedSet.size}/13)</button>
        <button class="sub-tab ${goalsSubView === 'customers' ? 'active' : ''}" data-goals-view="customers">🤝 Khách quen</button>
      </div>
    `;

    if (goalsSubView === 'exam') {
      // Khung bài thi & điều kiện lên cấp
      if (state.activeExam) {
        const ex = state.activeExam;
        const remMin = Math.max(0, ex.deadlineWorkMin - E.toWorkMinutes(state.day, state.minute));
        html += `
          <div class="sec-card pink">
            <div class="sec-head">
              <span class="sec-title">🏁 ĐANG THI: ${ex.title}</span>
              <span class="tag pink">Còn ${(remMin / 60).toFixed(1)} giờ</span>
            </div>
            <div class="sec-sub">Tiến độ: Đã giao <b>${ex.completedIds.length}/${ex.orderIds.length} đơn thi</b> · Số đơn trễ: <b>${ex.lateCount}/1</b> (quá 1 đơn trễ sẽ trượt).</div>
          </div>
        `;
      } else if (exSt.hasNext) {
        html += `
          <div class="sec-card ${exSt.allMet ? 'pink' : 'highlight'}">
            <div class="sec-head">
              <span class="sec-title">🚀 Đường lên Cấp ${exSt.nextLevel}: ${E.getLevelSpec(exSt.nextLevel).name}</span>
              <span class="tag channel">Tổng sao: ${state.totalStars} ⭐</span>
            </div>
            <div class="sec-sub">${E.getLevelSpec(exSt.nextLevel).perkText}</div>
            <div style="display:flex;flex-direction:column;gap:4px;margin:4px 0;">
              ${exSt.list.map(r => {
                const curS = r.key === 'netWorth' ? E.formatMoneyShort(r.current) : r.current.toLocaleString('vi-VN');
                const tarS = r.key === 'netWorth' ? E.formatMoneyShort(r.target) : r.target.toLocaleString('vi-VN');
                return `<div class="row-between" style="font-size:11.5px;"><span>${r.done ? '✅' : '⬜'} ${r.label}</span><b>${curS} / ${tarS}</b></div>`;
              }).join('')}
            </div>
            <div class="sec-sub"><b>${exSt.exam.title}</b> (${exSt.exam.orders.length} đơn thi · Hạn ${exSt.exam.timeLimitDays} ngày · Xong trong 75% thời gian không trễ đạt 3⭐)</div>
            <button class="btn ${exSt.allMet ? 'pink' : 'secondary'} full" id="btn-start-exam" ${!exSt.allMet ? 'disabled' : ''}>
              ${exSt.allMet ? `🌸 Bắt đầu "${exSt.exam.title}" ngay!` : (exSt.onCooldown ? `⏳ Chờ ${Math.ceil(exSt.cooldownLeftMin)}p để thi lại` : 'Hoàn thành đủ điều kiện trên để mở bài thi')}
            </button>
          </div>
        `;
      }

      // 3 Mục tiêu tháng
      const sea = E.getSeason(state);
      html += `
        <div class="sec-card">
          <div class="sec-head">
            <span class="sec-title">📅 3 Mục Tiêu ${sea.name}</span>
            <span class="tag channel">Mức cầu: ${sea.demandMult}x</span>
          </div>
          <div class="sec-sub">${sea.note}</div>
          ${state.monthlyGoals.map(g => {
            const valStr = g.id === 'g_rev' ? `${E.formatMoneyShort(g.progress)} / ${E.formatMoneyShort(g.target)}` : `${g.progress} / ${g.target} ${g.unit || ''}`;
            return `
              <div class="row-between" style="border-top:1px solid #1e293b;padding-top:5px;">
                <span style="font-size:11.5px;">${g.done ? '✅' : '🎯'} ${g.label}</span>
                <span class="tag ${g.done ? 'ok' : ''}">${g.done ? `+${E.formatMoneyShort(g.reward)}` : valStr}</span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="sec-card">
          <div class="sec-title">🗺️ Lộ trình 6 Cấp Xưởng</div>
          ${D.LEVELS.map(lv => `
            <div class="row-between" style="font-size:11.5px;opacity:${lv.level <= state.level ? 1 : 0.6}">
              <span>${lv.level < state.level ? '✅' : (lv.level === state.level ? '▶' : '🔒')} <b>Cấp ${lv.level}: ${lv.name}</b></span>
              <span>${state.examStarsByLevel[lv.level] ? '⭐'.repeat(state.examStarsByLevel[lv.level]) : (lv.level === 1 ? 'Khởi đầu' : '')}</span>
            </div>
          `).join('')}
        </div>
      `;
    } else if (goalsSubView === 'radio') {
      html += (state.radioMessages || []).map(m => `
        <div class="radio-msg ${m.level}">
          <div class="row-between" style="font-size:10.5px;color:#94a3b8;">
            <strong style="color:#e2e8f0">${m.sender}</strong>
            <span>N${m.day} · ${m.time}</span>
          </div>
          <div style="font-size:11.5px;color:#cbd5e1;line-height:1.4;">${m.text}</div>
          ${m.action ? `<button class="btn sm warn" style="align-self:flex-start;margin-top:3px;" data-radio-action="${m.id}">⚡ ${m.action.label}</button>` : ''}
        </div>
      `).join('');
    } else if (goalsSubView === 'achievements') {
      html += `<div class="ach-grid">
        ${D.ACHIEVEMENTS.map(a => {
          const ok = unlockedSet.has(a.id);
          return `
            <div class="ach-card ${ok ? 'unlocked' : ''}">
              <span class="ach-ico">${a.icon}</span>
              <div class="ach-info">
                <strong>${a.name} ${ok ? '✓' : ''}</strong>
                <span>${a.desc}</span>
              </div>
            </div>
          `;
        }).join('')}
      </div>`;
    } else {
      // 17 Khách quen & Độ thân 0..5
      html += D.CUSTOMERS.map(c => {
        const loy = (state.customerLoyalty && state.customerLoyalty[c.id]) || 0;
        return `
          <div class="sec-card">
            <div class="sec-head">
              <span class="sec-title">${c.name} <span style="color:#f43f5e">${'❤️'.repeat(loy)}${'🤍'.repeat(5 - loy)}</span></span>
              <span class="tag channel">+${loy * 2}% giá đơn</span>
            </div>
            <div class="sec-sub">${c.group} · Tính: <b>${c.traitLabel}</b> · Xe đi 1 lượt: <b>${c.tripMinutes} phút</b></div>
          </div>
        `;
      }).join('');
    }
    return html;
  }

  // THẺ 5: SỐ LIỆU (So sánh Sổ tay vs Chạm + Nút chạy thử 2 ngày trên bản sao, Vốn vay, Sản lượng máy & Mã chuỗi mang xưởng sang máy khác)
  function renderMetricsTab(state) {
    const lvlSpec = E.getLevelSpec(state.level);
    const pSamples = state.totalStats.paperWaitSamples || [];
    const dSamples = state.totalStats.digitalWaitSamples || [];
    const avgPaper = pSamples.length ? Math.round(pSamples.reduce((a, b) => a + b, 0) / pSamples.length) : (state.level === 1 ? 10 : state.paperReportDelay);
    const avgDigi = dSamples.length ? +(dSamples.reduce((a, b) => a + b, 0) / dSamples.length).toFixed(1) : 1;
    const sim = state.abSimResult;
    const saveCode = E.exportSaveCodeString();

    return `
      <div class="sec-card highlight">
        <div class="sec-head">
          <span class="sec-title">📱 Báo Số Liệu: Ghi Sổ Tay vs Chạm Điện Thoại</span>
          <span class="tag ${state.reportMode === 'digital' ? 'ok' : 'warn'}">${state.reportMode === 'digital' ? 'Đang dùng: Chạm 1p' : `Đang dùng: Sổ ${state.level === 1 ? 10 : state.paperReportDelay}p`}</span>
        </div>
        <div class="sec-sub">Tổ sau chỉ bắt đầu khi số liệu tới quản lý. Chuyển sang Chạm 1 phút giúp xóa bỏ thời gian chết chờ sổ!</div>
        <div class="row-between">
          <button class="btn sm ${state.reportMode === 'digital' ? 'success' : ''}" style="flex:1" data-set-report="digital">📱 Chạm trên điện thoại (1p)</button>
          <button class="btn sm ${state.reportMode === 'paper' ? 'warn' : ''}" style="flex:1" data-set-report="paper">📝 Ghi sổ tay (${state.level === 1 ? '10p' : state.paperReportDelay + 'p'})</button>
        </div>
        ${state.level >= 2 ? `
          <div class="row-between">
            <span class="sec-sub">Chỉnh độ trễ sổ tay:</span>
            <div style="display:flex;gap:4px;">
              ${[10, 30, 60, 120].map(m => `<button class="btn sm ${state.paperReportDelay === m ? 'warn' : 'secondary'}" data-paper-delay="${m}">${m}p</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div class="kpi-mini-grid" style="margin-top:4px;">
          <div class="kpi-mini"><span>Chờ TB Ghi sổ tay</span><strong style="color:#fbbf24">${avgPaper} phút/khâu</strong></div>
          <div class="kpi-mini"><span>Chờ TB Chạm điện thoại</span><strong style="color:#34d399">${avgDigi} phút/khâu</strong></div>
        </div>
        <button class="btn primary full" id="btn-run-ab-sim">🧪 Chạy thử đối chiếu 2 ngày trên bản sao xưởng hiện tại</button>
        ${sim ? `
          <div class="table-scroll" style="margin-top:4px;">
            <table class="data-table">
              <thead><tr><th>Chỉ số (2 ngày)</th><th>📝 Sổ (${sim.paper.delaySetting}p)</th><th>📱 Chạm (1p)</th></tr></thead>
              <tbody>
                <tr><td>Đơn giao xong</td><td>${sim.paper.ordersDone} đơn</td><td><b style="color:#34d399">${sim.digital.ordersDone} đơn</b></td></tr>
                <tr><td>Sản lượng xong</td><td>${sim.paper.unitsProduced.toLocaleString('vi-VN')}</td><td><b style="color:#34d399">${sim.digital.unitsProduced.toLocaleString('vi-VN')}</b></td></tr>
                <tr><td>Tiền hàng thu</td><td>${E.formatMoneyShort(sim.paper.revenueGain)}</td><td><b style="color:#34d399">${E.formatMoneyShort(sim.digital.revenueGain)}</b></td></tr>
                <tr><td>Chờ báo số</td><td style="color:#f87171">${sim.paper.totalWaitMin}p</td><td><b style="color:#34d399">${sim.digital.totalWaitMin}p</b></td></tr>
              </tbody>
            </table>
          </div>
        ` : ''}
      </div>

      <div class="sec-card">
        <div class="sec-head">
          <span class="sec-title">🏦 Quỹ Tiền &amp; Vốn Vay Ngân Hàng</span>
          <span class="tag ${state.loanDebt > 0 ? 'warn' : 'ok'}">Nợ: ${E.formatMoneyShort(state.loanDebt)} / ${E.formatMoneyShort(lvlSpec.maxLoan)}</span>
        </div>
        <div class="sec-sub">Chi cố định Cấp ${state.level}: <b>${E.formatMoneyShort(lvlSpec.fixedDailyCost)}/ngày</b> · Mức âm báo động: <b>-${E.formatMoneyShort(lvlSpec.dangerNegative)}</b> · Lãi vay: 0,5%/ngày.</div>
        ${state.pendingReceivables.length > 0 ? `<div class="sec-sub" style="color:#93c5fd">💳 Công nợ khách trả chậm sắp về: <b>${E.formatMoneyShort(state.pendingReceivables.reduce((a, r) => a + r.amount, 0))}</b> (${state.pendingReceivables.length} đơn)</div>` : ''}
        <div class="row-between">
          <button class="btn sm warn" style="flex:1" id="btn-borrow-50">💵 Vay +50 triệu</button>
          <button class="btn sm success" style="flex:1" id="btn-repay-50" ${state.loanDebt <= 0 ? 'disabled' : ''}>✅ Trả nợ -50 triệu</button>
        </div>
      </div>

      <div class="sec-card">
        <div class="sec-title">⚙️ Sản Lượng Từng Máy Hôm Nay</div>
        ${state.machines.filter(m => m.owned).map(m => `
          <div class="row-between" style="font-size:11.5px;border-top:1px solid #1e293b;padding-top:4px;">
            <span><b>${m.code}</b> · ${m.name}</span>
            <strong>${(m.unitsToday || 0).toLocaleString('vi-VN')} sp</strong>
          </div>
        `).join('')}
      </div>

      <div class="sec-card">
        <div class="sec-title">📲 Mang Xưởng Sang Điện Thoại / Máy Tính Khác</div>
        <div class="sec-sub">Chép mã chuỗi 1 dòng dưới đây gửi qua Zalo/tin nhắn và dán vào máy mới để chơi tiếp ngay không cần tài khoản:</div>
        <input id="inp-portable-save" type="text" readonly value="${saveCode}" style="width:100%;padding:6px 8px;border-radius:7px;border:1px solid #334155;background:#070b14;color:#38bdf8;font-family:monospace;font-size:11px;" />
        <div class="row-between">
          <button class="btn sm primary" id="btn-copy-save-code">📋 Chép mã xưởng</button>
          <button class="btn sm success" id="btn-paste-save-code">📥 Dán mã khôi phục</button>
          <button class="btn sm secondary" id="btn-export-json">⬇ File .json</button>
        </div>
      </div>
    `;
  }

  function renderDrawer(state, reason = 'action') {
    const body = $('drawer-body');
    if (!body) return;
    if (isMobileViewport() && !mobileDrawerOpen) return;
    const ae = document.activeElement;
    if (reason === 'tick' && ae && ae.closest('#drawer-body') && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;

    // Tạo chữ ký cấu trúc để khi tick thường chỉ cập nhật thanh tiến độ mượt mà, không giật cuộn!
    const structSig = [
      activeTab, scheduleSubView, goalsSubView, state.role, state.level, state.operatorMachineId,
      state.reportMode, state.paperReportDelay, state.totalWorkers, state.transportWorkers, state.forkliftCount,
      state.incomingOrders.map(o => o.id).join(','),
      state.activeOrders.map(o => `${o.id}:${o.currentStageIdx}:${o.stages[o.currentStageIdx]?.awaitingReport ? 1 : 0}`).join(','),
      state.readyToShipOrders.map(o => o.id).join(','),
      state.inTransitOrders.length,
      state.radioMessages[0]?.id || 0,
      state.achievementsUnlocked.length,
      state.abSimResult ? state.abSimResult.atClock : ''
    ].join('|');

    if (reason === 'tick' && structSig === lastDrawerSig) {
      if (activeTab === 'schedule' && scheduleSubView === 'by_order') {
        state.activeOrders.forEach(o => {
          const idx = o.currentStageIdx;
          const st = o.stages[idx];
          if (!st) return;
          const pct = Math.min(100, Math.round((st.progress / Math.max(1, st.workRequired)) * 100));
          const bar = body.querySelector(`[data-live-bar="${o.id}-${idx}"]`);
          const lbl = body.querySelector(`[data-live-pct="${o.id}-${idx}"]`);
          if (bar) bar.style.width = `${pct}%`;
          if (lbl) lbl.textContent = `${pct}%`;
        });
      }
      return;
    }

    const prevScroll = body.scrollTop;
    lastDrawerSig = structSig;

    if (activeTab === 'work') body.innerHTML = renderWorkTab(state);
    else if (activeTab === 'schedule') body.innerHTML = renderScheduleTab(state);
    else if (activeTab === 'machines') body.innerHTML = renderMachinesTab(state);
    else if (activeTab === 'goals') body.innerHTML = renderGoalsTab(state);
    else body.innerHTML = renderMetricsTab(state);

    body.scrollTop = prevScroll;
  }

  // ===== MODAL CÀI ĐẶT (4 KIỂU MÁY QUAY, SƠ ĐỒ 2D, ÂM THANH TỪNG KÊNH, SỐ MÁY, ĐỔI TÊN & VÁN MỚI) =====
  function renderSettingsModal(state) {
    if (!settingsOpen || !state) return;
    const body = $('settings-modal-body');
    const snd = window.HTSound.getPrefs();
    const cn = E.getCustomNames();
    const layoutCode = E.exportLayoutCode();

    body.innerHTML = `
      <div class="sec-card highlight">
        <div class="sec-title">🎥 4 Kiểu Máy Quay Tự Động (Chạm hoặc kéo xưởng máy quay tự dừng 8 giây)</div>
        <div class="kpi-mini-grid">
          ${D.CAMERA_MODES.map(cm => `
            <button class="btn ${state.cameraMode === cm.id ? 'primary' : ''}" data-set-cam="${cm.id}" style="justify-content:flex-start;text-align:left;padding:8px 10px;">
              <span>${cm.icon} <b>${cm.label}</b><br/><small style="color:#cbd5e1;font-weight:400">${cm.desc}</small></span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="sec-card">
        <div class="row-between">
          <div>
            <div class="sec-title">📐 Sơ Đồ Sắp Xưởng Nhìn Thẳng Từ Trên Xuống (2D Top-down)</div>
            <div class="sec-sub">Hiệu suất mặt bằng hiện tại: <b>${state.layout.efficiency}%</b> (${state.layout.manualArranged ? 'Đang sắp tay' : 'Xưởng đang tự xếp'})</div>
          </div>
          <button class="btn warn" id="btn-settings-open-2d">📐 Mở sơ đồ 2D</button>
        </div>
        <div class="row-between" style="margin-top:4px;">
          <input id="inp-layout-code" type="text" value="${layoutCode}" style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#070b14;color:#38bdf8;font-family:monospace;font-size:11px;" />
          <button class="btn sm primary" id="btn-copy-layout">📋 Chép mã sơ đồ</button>
          <button class="btn sm success" id="btn-apply-layout">📥 Áp dụng</button>
        </div>
      </div>

      <div class="sec-card">
        <div class="sec-title">🔊 Tắt / Bật Riêng Từng Loại Âm Thanh Xưởng</div>
        <div class="row-between">
          <button class="btn sm ${snd.master ? 'success' : 'secondary'}" data-snd-toggle="master">🔊 Tổng: ${snd.master ? 'Bật' : 'Tắt'}</button>
          <button class="btn sm ${snd.delivery ? 'primary' : 'secondary'}" data-snd-toggle="delivery">🔔 Ting giao hàng: ${snd.delivery ? 'Bật' : 'Tắt'}</button>
          <button class="btn sm ${snd.alerts ? 'primary' : 'secondary'}" data-snd-toggle="alerts">📻 Báo đơn &amp; Sự cố: ${snd.alerts ? 'Bật' : 'Tắt'}</button>
          <button class="btn sm ${snd.hum ? 'warn' : 'secondary'}" data-snd-toggle="hum">⚙️ Tiếng máy rì rì: ${snd.hum ? 'Bật' : 'Tắt'}</button>
        </div>
      </div>

      <div class="sec-card">
        <div class="sec-title">🛠️ Tự Chỉnh Số Liệu Từng Máy (Áp dụng riêng cho xưởng đang chơi)</div>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Máy</th><th>Tốc độ/giờ</th><th>Đủ người</th><th>Canh (p)</th><th>Lưu</th></tr></thead>
            <tbody>
              ${state.machines.filter(m => m.owned).map(m => `
                <tr>
                  <td><b>${m.code}</b></td>
                  <td><input data-spec-rate="${m.id}" type="number" value="${m.ratePerHour}" style="width:68px;padding:4px;background:#070b14;color:#fff;border:1px solid #334155;border-radius:5px;" /></td>
                  <td><input data-spec-workers="${m.id}" type="number" value="${m.workersNeeded}" min="1" max="10" style="width:45px;padding:4px;background:#070b14;color:#fff;border:1px solid #334155;border-radius:5px;" /></td>
                  <td><input data-spec-setup="${m.id}" type="number" value="${m.setupMinutes}" min="0" max="240" style="width:50px;padding:4px;background:#070b14;color:#fff;border:1px solid #334155;border-radius:5px;" /></td>
                  <td><button class="btn sm primary" data-save-spec="${m.id}">Lưu</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="sec-card">
        <div class="sec-title">🎭 Đổi Tên Xưởng &amp; Bắt Đầu Ván Mới Ở Cấp Bất Kỳ</div>
        <div class="row-between">
          <input id="cn-factory" type="text" value="${(cn.factoryName || '').replace(/"/g, '&quot;')}" placeholder="Tên xưởng hiển thị..." style="flex:1;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#070b14;color:#fff;" />
          <button class="btn sm success" id="btn-save-custom-names">✅ Lưu tên</button>
        </div>
        <div class="row-between" style="margin-top:6px;">
          ${D.LEVELS.map(lv => `<button class="btn sm" data-restart-level="${lv.level}">🔄 Ván mới Cấp ${lv.level}</button>`).join('')}
        </div>
      </div>
    `;
  }

  // ===== MODALS: TÌNH HUỐNG BẤT NGỜ, CHỐT CA NGÀY, TỔNG KẾT NĂM & KIỆT VỐN =====
  function renderModals(state) {
    // 1. Tình huống bất ngờ
    const evModal = $('event-modal');
    if (state.pendingEvent) {
      const ev = state.pendingEvent;
      $('event-sender').textContent = `⚡ Tình huống (${D.ROLES.find(r => r.id === ev.role)?.label || 'Xưởng'}): ${ev.sender}`;
      $('event-title').textContent = ev.title;
      $('event-desc').textContent = ev.desc;
      $('event-choices').innerHTML = ev.choices.map((ch, idx) => `
        <button class="choice-btn" data-event-choice="${idx}">
          <strong>${idx + 1}. ${ch.label}</strong>
          <span>${ch.hint}</span>
        </button>
      `).join('');
      evModal.classList.remove('hidden');
    } else {
      evModal.classList.add('hidden');
    }

    // 2. Chốt ca cuối ngày
    const sumModal = $('summary-modal');
    if (state.daySummary && !state.yearSummary && !state.bankruptPrompt) {
      const s = state.daySummary;
      $('summary-title').textContent = `📋 Chốt Ca Ngày ${s.day} · Cấp ${state.level} (${s.levelName})`;
      $('summary-body').innerHTML = `
        <div class="summary-grid">
          <div class="sum-box"><span>Tiền hàng thu</span><strong class="money">${E.formatMoneyShort(s.revenue)}</strong></div>
          <div class="sum-box"><span>Tổng chi phí</span><strong style="color:#f87171">${E.formatMoneyShort(s.materialCost + s.wageCost + s.fixedCost + s.interestCost + s.maintainCost + s.otherCost + s.nightShiftCost)}</strong></div>
          <div class="sum-box"><span>Lãi / Lỗ ròng</span><strong style="color:${s.netProfit >= 0 ? '#38bdf8' : '#f87171'}">${E.formatMoneyShort(s.netProfit)}</strong></div>
          <div class="sum-box"><span>Đúng hạn / Trễ</span><strong>${s.ordersOnTime} đúng · ${s.ordersLate} trễ</strong></div>
        </div>
        <div class="sec-sub">
          Chi tiết chi: Giấy <b>${E.formatMoneyShort(s.materialCost)}</b> · Lương <b>${E.formatMoneyShort(s.wageCost)}</b> · Cố định cấp <b>${E.formatMoneyShort(s.fixedCost)}</b> · Lãi vay <b>${E.formatMoneyShort(s.interestCost)}</b>${s.nightShiftCost > 0 ? ` · Ca đêm <b>${E.formatMoneyShort(s.nightShiftCost)}</b>` : ''}.
          <br/>Thời gian chờ báo số TB: <b>${s.avgWaitMin} phút</b> · Tỉ lệ hỏng TB: <b>${s.avgDefectPct}%</b>${s.ordersReturned > 0 ? ` · <span style="color:#f87171">Khách trả hàng lỗi: ${s.ordersReturned} đơn</span>` : ''}.
          ${s.brandSoldToday > 0 ? `<br/>👑 Bán Vở Thương Hiệu Nhà: <b>${s.brandSoldToday.toLocaleString('vi-VN')} cuốn</b> (+${E.formatMoneyShort(s.brandRevenueToday)})!` : ''}
        </div>
      `;
      sumModal.classList.remove('hidden');
    } else {
      sumModal.classList.add('hidden');
    }

    // 3. Tổng kết 12 tháng hoặc Cảnh báo Kiệt vốn 2 ngày liền (Gom nợ vs Chơi lại)
    const spModal = $('special-modal');
    if (state.bankruptPrompt) {
      const lvlSpec = E.getLevelSpec(state.level);
      $('special-modal-title').textContent = '🚨 Cảnh Báo Kiệt Vốn Lưu Động!';
      $('special-modal-body').innerHTML = `
        <div class="sec-sub" style="font-size:13px;color:#fecaca;">
          Quỹ tiền mặt đã âm quá mức báo động (-${E.formatMoneyShort(lvlSpec.dangerNegative)}) hai ngày liên tiếp! Hãy chọn phương án xử lý:
        </div>
        <div class="sec-card warn">
          <div class="sec-title">1. Gom nợ trả dần (Cơ cấu lại vốn)</div>
          <div class="sec-sub">Đưa quỹ tiền mặt về lại <b>20 triệu</b> để tiếp tục mua giấy chạy đơn, phần âm chuyển thành nợ vay ngân hàng, chịu mất <b>-20 Uy tín</b>.</div>
        </div>
        <div class="sec-card">
          <div class="sec-title">2. Khởi nghiệp lại từ đầu</div>
          <div class="sec-sub">Đóng xưởng cũ và bắt đầu ván mới ở Cấp 1.</div>
        </div>
      `;
      $('special-modal-footer').innerHTML = `
        <button class="btn warn big" id="btn-restructure-debt">🏦 Gom nợ trả dần (-20 UT)</button>
        <button class="btn danger big" data-restart-level="1">🔄 Chơi lại từ Cấp 1</button>
      `;
      spModal.classList.remove('hidden');
    } else if (state.yearSummary) {
      const ys = state.yearSummary;
      $('special-modal-title').textContent = `🏆 Tổng Kết Tròn Năm Thứ ${ys.yearCount} (12 Tháng Vận Hành)`;
      $('special-modal-body').innerHTML = `
        <div class="summary-grid">
          <div class="sum-box"><span>Cấp xưởng</span><strong>Cấp ${ys.level} · ${ys.levelName}</strong></div>
          <div class="sum-box"><span>Đơn đúng hạn / Trễ</span><strong style="color:#34d399">${ys.ordersOnTime} / ${ys.ordersLate}</strong></div>
          <div class="sum-box"><span>Tổng doanh thu năm</span><strong class="money">${E.formatMoneyShort(ys.revenue)}</strong></div>
          <div class="sum-box"><span>Quỹ hiện có &amp; Sao</span><strong>${E.formatMoneyShort(ys.cash)} · ${ys.totalStars}⭐</strong></div>
        </div>
      `;
      $('special-modal-footer').innerHTML = `<button class="btn primary big" id="btn-close-year">🎉 Tiếp tục năm sản xuất mới →</button>`;
      spModal.classList.remove('hidden');
    } else {
      spModal.classList.add('hidden');
    }
  }

  function renderAll(state, reason = 'action') {
    if (!state) return;
    renderTopHudAndGoalPill(state);
    renderFloatingInspector(state, reason);
    renderDrawer(state, reason);
    if (settingsOpen && reason !== 'tick') renderSettingsModal(state);
    renderModals(state);
  }

  function bindEvents() {
    // Tốc độ 0, 1x, 2x, 5x
    document.querySelectorAll('.spd-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const spd = Number(btn.dataset.speed);
        E.setSpeed(spd);
        if (spd >= 2 && E.getState()?.tutorialStep === 7) E.dispatch('ADVANCE_TUTORIAL');
      });
    });

    // Đổi 4 vai chơi
    document.querySelectorAll('.role-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        E.dispatch('SET_ROLE', { role: btn.dataset.role });
        const r = D.ROLES.find(x => x.id === btn.dataset.role);
        if (r) showToast(`${r.icon} Đang cầm vai ${r.label} — 3 vai còn lại AI tự lo!`);
      });
    });

    // 5 thẻ trên Desktop
    document.querySelectorAll('.d5-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.mainTab;
        lastDrawerSig = '';
        syncTabButtons();
        renderDrawer(E.getState(), 'action');
      });
    });

    // 5 thẻ đáy trên Điện thoại (chạm lại thẻ đang mở -> đóng gọn bảng để xem xưởng!)
    document.querySelectorAll('.b5-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.mainTab;
        if (mobileDrawerOpen && activeTab === tab) closeMobileDrawer();
        else openMobileDrawer(tab);
      });
    });

    if ($('btn-close-drawer')) $('btn-close-drawer').addEventListener('click', closeMobileDrawer);

    // Ô nhắc việc lên cấp góc trên trái (đủ điều kiện màu hồng -> bấm vào thi luôn!)
    if ($('btn-next-level-pill')) {
      $('btn-next-level-pill').addEventListener('click', () => {
        const st = E.getExamRequirementStatus(E.getState());
        if (st.hasNext && st.allMet) {
          const res = E.dispatch('START_EXAM');
          if (res.ok) showToast(`🏁 Bắt đầu "${st.exam.title}"! Các đơn thi đã vào đầu lịch!`);
        } else {
          goalsSubView = 'exam';
          if (isMobileViewport()) openMobileDrawer('goals');
          else { activeTab = 'goals'; lastDrawerSig = ''; syncTabButtons(); renderDrawer(E.getState(), 'action'); }
        }
      });
    }

    if ($('btn-quick-alert-pill')) {
      $('btn-quick-alert-pill').addEventListener('click', () => {
        if (!quickAlertAction) return;
        const s = E.getState();
        if (quickAlertAction.type === 'tap_all_reports') {
          const targets = s.activeOrders.filter(o => o.stages[o.currentStageIdx]?.awaitingReport);
          targets.forEach(o => E.dispatch('TAP_REPORT', { orderId: o.id }));
          showToast(`✅ Đã chạm báo xong ${targets.length} máy!`);
        } else if (quickAlertAction.type === 'focus_machine') {
          window.HTCanvas.focusBlock(quickAlertAction.id);
        } else if (quickAlertAction.type === 'open_logistics') {
          E.dispatch('SET_ROLE', { role: 'logistics' });
          if (isMobileViewport()) openMobileDrawer('work');
          else { activeTab = 'work'; syncTabButtons(); renderDrawer(s, 'action'); }
        }
      });
    }

    // Hướng dẫn 8 bước
    if ($('btn-tut-next')) $('btn-tut-next').addEventListener('click', () => E.dispatch('ADVANCE_TUTORIAL'));
    if ($('btn-tut-skip')) $('btn-tut-skip').addEventListener('click', () => E.dispatch('ADVANCE_TUTORIAL', { skip: true }));

    // Cụm nút Watch Rail bên phải sàn xưởng
    if ($('btn-cycle-cam')) {
      $('btn-cycle-cam').addEventListener('click', () => {
        const s = E.getState();
        const idx = D.CAMERA_MODES.findIndex(c => c.id === s.cameraMode);
        const next = D.CAMERA_MODES[(idx + 1) % D.CAMERA_MODES.length];
        window.HTCanvas.setFollowActor(null);
        E.dispatch('SET_CAMERA_MODE', { mode: next.id });
        showToast(`${next.icon} Máy quay: ${next.label} — ${next.desc}`);
      });
    }
    if ($('btn-enter-zen')) $('btn-enter-zen').addEventListener('click', () => setZenMode(true));
    if ($('btn-exit-zen')) $('btn-exit-zen').addEventListener('click', () => setZenMode(false));
    if ($('btn-reset-cam')) {
      $('btn-reset-cam').addEventListener('click', () => {
        window.HTCanvas.resetCamera(true);
        showToast('🎯 Đã căn giữa toàn xưởng!');
      });
    }
    if ($('btn-toggle-bubbles')) {
      $('btn-toggle-bubbles').addEventListener('click', () => {
        const res = E.dispatch('TOGGLE_BUBBLES');
        showToast(res.showBubbles ? '💬 Đã bật lời nói công nhân' : '🔇 Đã ẩn lời nói công nhân');
      });
    }
    if ($('btn-toggle-2d-map')) {
      $('btn-toggle-2d-map').addEventListener('click', () => {
        closeMobileDrawer();
        window.HTCanvas.clearSelection();
        window.HTCanvas.setEditMode(!window.HTCanvas.isEditMode(), 'move');
      });
    }
    if ($('btn-close-2d-map')) {
      $('btn-close-2d-map').addEventListener('click', () => window.HTCanvas.setEditMode(false));
    }

    // Công cụ trên Sơ đồ 2D Top-down
    document.querySelectorAll('[data-edit-tool]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tool = btn.dataset.editTool;
        window.HTCanvas.setEditTool(tool);
        if (tool === 'gate_in') showToast('🚪 Chạm vào bất kỳ cạnh nào (Trên/Dưới/Trái/Phải) để đặt Cổng Nhập!');
        else if (tool === 'gate_out') showToast('🚪 Chạm vào bất kỳ cạnh nào (Trên/Dưới/Trái/Phải) để đặt Cổng Xuất!');
      });
    });
    const doResizeSelected = (dw, dh) => {
      const bid = window.HTCanvas.getSelectedBlockId();
      if (!bid) { showToast('Hãy chạm chọn 1 máy/văn phòng/kệ trên sơ đồ 2D trước khi chỉnh cỡ!'); return; }
      const res = E.resizeBlock(bid, dw, dh);
      if (!res.ok && res.msg) showToast(res.msg);
      else if (res.ok) {
        const extra = (res.displaced && res.displaced.length) ? ` (đã tự dạt ${res.displaced.join(', ')})` : '';
        showToast(`📐 Đã đổi cỡ thành ${res.w}×${res.h} ô${extra}!`);
      }
    };
    $('btn-blk-w-minus').addEventListener('click', () => doResizeSelected(-1, 0));
    $('btn-blk-w-plus').addEventListener('click', () => doResizeSelected(1, 0));
    $('btn-blk-h-minus').addEventListener('click', () => doResizeSelected(0, -1));
    $('btn-blk-h-plus').addEventListener('click', () => doResizeSelected(0, 1));

    $('btn-rotate-block').addEventListener('click', () => {
      const bid = window.HTCanvas.getSelectedBlockId();
      if (!bid) { showToast('Hãy chạm chọn 1 máy/kệ trên sơ đồ 2D trước khi xoay!'); return; }
      const res = E.rotateBlock(bid);
      if (!res.ok && res.msg) showToast(res.msg);
    });
    $('btn-buy-buffer-rack').addEventListener('click', () => {
      const r = D.RACK_CATALOG.find(x => x.id === 'rack_buffer');
      window.HTCanvas.startPlacement({ kind: 'rack', id: r.id, w: 1, h: 1, name: r.name, code: r.code });
      showToast('🟦 Chạm vào ô trống cạnh máy trên sơ đồ 2D để đặt Kệ lẻ (1tr)!');
    });
    $('btn-shrink-cols').addEventListener('click', () => {
      const res = E.dispatch('SHRINK_AXIS', { axis: 'cols' });
      if (!res.ok && res.msg) showToast(res.msg);
      else {
        const pushed = res.pushed && res.pushed.length ? ` (đã đẩy ${res.pushed.join(', ')} vào trong)` : '';
        showToast(`➖ Đã thu hẹp sàn còn ${res.cols}×${res.rows} ô${pushed}!`);
      }
    });
    $('btn-expand-cols').addEventListener('click', () => {
      const res = E.dispatch('EXPAND_AXIS', { axis: 'cols' });
      if (!res.ok && res.msg) showToast(res.msg);
      else showToast('➕ Đã nới rộng thêm 1 cột sàn xưởng!');
    });
    $('btn-shrink-rows').addEventListener('click', () => {
      const res = E.dispatch('SHRINK_AXIS', { axis: 'rows' });
      if (!res.ok && res.msg) showToast(res.msg);
      else {
        const pushed = res.pushed && res.pushed.length ? ` (đã đẩy ${res.pushed.join(', ')} vào trong)` : '';
        showToast(`➖ Đã thu hẹp sàn còn ${res.cols}×${res.rows} ô${pushed}!`);
      }
    });
    $('btn-expand-rows').addEventListener('click', () => {
      const res = E.dispatch('EXPAND_AXIS', { axis: 'rows' });
      if (!res.ok && res.msg) showToast(res.msg);
      else showToast('➕ Đã nới rộng thêm 1 hàng sàn xưởng!');
    });
    $('btn-auto-layout').addEventListener('click', () => {
      E.autoArrangeLayout();
      showToast('✨ Đã giao lại cho xưởng tự xếp chuẩn dây chuyền!');
    });

    // Modal Cài đặt
    $('btn-open-settings').addEventListener('click', () => {
      settingsOpen = true;
      $('settings-modal').classList.remove('hidden');
      renderSettingsModal(E.getState());
    });
    $('settings-modal-close').addEventListener('click', () => {
      settingsOpen = false;
      $('settings-modal').classList.add('hidden');
    });
    $('settings-modal').addEventListener('click', (e) => {
      if (e.target === $('settings-modal')) { settingsOpen = false; $('settings-modal').classList.add('hidden'); }
    });

    // Màn hình chào chọn Cấp 1..6
    document.querySelectorAll('[data-start-level]').forEach(btn => {
      btn.addEventListener('click', () => {
        E.newGame(Number(btn.dataset.startLevel));
        $('welcome-modal').classList.add('hidden');
        setTimeout(() => window.HTCanvas.resetCamera(false), 50);
      });
    });
    $('btn-resume-save').addEventListener('click', () => {
      $('welcome-modal').classList.add('hidden');
      setTimeout(() => window.HTCanvas.resetCamera(false), 50);
    });

    $('btn-next-day').addEventListener('click', () => E.startNextDay());

    // Event delegation toàn cục cho toàn bộ nút động
    document.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const s = E.getState();

      if (t.id === 'btn-dismiss-inspector') {
        window.HTCanvas.clearSelection();
      } else if (t.dataset.schedView) {
        scheduleSubView = t.dataset.schedView;
        lastDrawerSig = '';
        renderDrawer(s, 'action');
      } else if (t.dataset.goalsView) {
        goalsSubView = t.dataset.goalsView;
        lastDrawerSig = '';
        renderDrawer(s, 'action');
      } else if (t.dataset.jumpTab) {
        if (t.dataset.jumpRole) E.dispatch('SET_ROLE', { role: t.dataset.jumpRole });
        if (isMobileViewport()) openMobileDrawer(t.dataset.jumpTab);
        else { activeTab = t.dataset.jumpTab; lastDrawerSig = ''; syncTabButtons(); renderDrawer(s, 'action'); }
      } else if (t.dataset.acceptOrder) {
        const res = E.dispatch('ACCEPT_ORDER', { orderId: t.dataset.acceptOrder, routeMode: t.dataset.routeMode || null });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast(`✅ Đã đưa ${t.dataset.acceptOrder} vào lịch xưởng!`);
      } else if (t.dataset.rejectOrder) {
        E.rejectOrder(t.dataset.rejectOrder);
      } else if (t.dataset.reorderOrder) {
        E.dispatch('REORDER_ACTIVE', { orderId: t.dataset.reorderOrder, direction: t.dataset.dir });
      } else if (t.dataset.prioritizeOrder) {
        E.dispatch('PRIORITIZE_ORDER', { orderId: t.dataset.prioritizeOrder });
        showToast(`⏫ Đã đẩy ${t.dataset.prioritizeOrder} lên đầu lịch!`);
      } else if (t.dataset.switchRoute) {
        const res = E.dispatch('CHANGE_ORDER_ROUTE', { orderId: t.dataset.switchRoute, routeMode: t.dataset.nextRoute });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🔄 Đã đổi cách làm vở!');
      } else if (t.dataset.tapReport) {
        E.dispatch('TAP_REPORT', { orderId: t.dataset.tapReport });
        showToast('✅ Đã chạm báo số xong trong 1 phút!');
      } else if (t.id === 'btn-tap-all-now') {
        const targets = s.activeOrders.filter(o => o.stages[o.currentStageIdx]?.awaitingReport);
        targets.forEach(o => E.dispatch('TAP_REPORT', { orderId: o.id }));
        showToast(`✅ Đã chạm báo xong ${targets.length} khâu!`);
      } else if (t.dataset.standMachine) {
        E.dispatch('SELECT_OPERATOR_MACHINE', { machineId: t.dataset.standMachine });
        window.HTCanvas.focusBlock(t.dataset.standMachine);
        if (isMobileViewport()) openMobileDrawer('work');
        else { activeTab = 'work'; lastDrawerSig = ''; syncTabButtons(); renderDrawer(E.getState(), 'action'); }
        showToast('🔧 Bạn đang trực tiếp đứng vận hành máy này!');
      } else if (t.dataset.opSpeed) {
        E.dispatch('SET_MACHINE_SPEED', { machineId: t.dataset.mach, speedMode: t.dataset.opSpeed });
      } else if (t.dataset.cleanMachine) {
        E.dispatch('CLEAN_MACHINE', { machineId: t.dataset.cleanMachine });
        showToast('🧽 Đang vệ sinh lô mực trong 4 phút...');
      } else if (t.id === 'btn-hire-worker') {
        const res = E.dispatch('HIRE_WORKER');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('👷 Đã tuyển thêm 1 công nhân vào xưởng (-4tr)!');
      } else if (t.dataset.adjWorker) {
        const res = E.dispatch('ADJUST_MACHINE_WORKERS', { machineId: t.dataset.adjWorker, delta: Number(t.dataset.delta) });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.id === 'btn-hire-transport') {
        const res = E.dispatch('HIRE_TRANSPORT_WORKER');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🛒 Đã tăng cường nhân sự Bộ phận Vận chuyển!');
      } else if (t.id === 'btn-buy-forklift') {
        const res = E.dispatch('BUY_FORKLIFT');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🚜 Đã mua Xe nâng máy (chở 2 kiện/chuyến)!');
      } else if (t.dataset.trainDept) {
        const res = E.dispatch('TRAIN_DEPT_SKILL', { deptId: t.dataset.trainDept });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🎓 Đã nâng bậc tay nghề khu sản xuất!');
      } else if (t.dataset.snackDept) {
        const res = E.dispatch('BOOST_DEPT_SNACK', { deptId: t.dataset.snackDept });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('☕ Cả khu tăng +15% tốc độ trong 2 giờ!');
      } else if (t.dataset.maintMachine) {
        const res = E.maintainMachine(t.dataset.maintMachine);
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.upgradeMachine) {
        const res = E.dispatch('UPGRADE_MACHINE', { machineId: t.dataset.upgradeMachine });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.buySecond) {
        const res = E.dispatch('BUY_SECOND_MACHINE', { machineId: t.dataset.buySecond });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🏭 Đã lắp Máy số 2! Nhớ thêm người đứng máy nhé!');
      } else if (t.id === 'btn-toggle-night') {
        const res = E.dispatch('TOGGLE_NIGHT_SHIFT');
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.buyMat) {
        const res = E.buyMaterial(t.dataset.buyMat);
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🚚 Xe chở giấy đang chạy vào Cổng Nhập!');
      } else if (t.dataset.buyRack) {
        const res = E.dispatch('BUY_RACK_AT', { rackTypeId: t.dataset.buyRack });
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('📦 Đã mở rộng thêm ô kho mới!');
      } else if (t.dataset.removeBuffer) {
        const res = E.dispatch('REMOVE_BUFFER_RACK', { rackId: t.dataset.removeBuffer });
        if (res.ok) { window.HTCanvas.clearSelection(); showToast('↩ Đã gỡ Kệ lẻ, hoàn +1 triệu!'); }
      } else if (t.id === 'btn-upgrade-rack') {
        const res = E.dispatch('UPGRADE_RACK');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🏗️ Bắt đầu lắp thêm tầng kệ kho!');
      } else if (t.id === 'btn-dispatch-own' || t.id === 'btn-insp-dispatch-own') {
        const res = E.dispatch('DISPATCH_DELIVERY', { useHired: false });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.id === 'btn-dispatch-hired' || t.id === 'btn-insp-dispatch-hired') {
        const res = E.dispatch('DISPATCH_DELIVERY', { useHired: true });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.shipOrder) {
        const res = E.dispatch('DISPATCH_DELIVERY', { useHired: false, orderId: t.dataset.shipOrder });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.buyTruck) {
        const res = E.dispatch('BUY_TRUCK', { size: Number(t.dataset.buyTruck) });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.id === 'btn-start-exam') {
        const res = E.dispatch('START_EXAM');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('🏁 Bắt đầu bài thi lên cấp!');
      } else if (t.id === 'btn-brand-design') {
        const res = E.dispatch('BRAND_NEW_DESIGN');
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.brandPrint) {
        const res = E.dispatch('BRAND_PRINT_BATCH', { qty: Number(t.dataset.brandPrint) });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.dataset.brandPrice) {
        E.dispatch('BRAND_SET_PRICE', { priceTier: t.dataset.brandPrice });
      } else if (t.dataset.setReport) {
        E.dispatch('SET_REPORT_MODE', { mode: t.dataset.setReport });
      } else if (t.dataset.paperDelay) {
        E.dispatch('SET_PAPER_DELAY', { minutes: Number(t.dataset.paperDelay) });
      } else if (t.id === 'btn-run-ab-sim') {
        showToast('🧪 Đang mô phỏng đối chiếu 2 ngày...');
        setTimeout(() => {
          E.dispatch('RUN_AB_SIM');
          lastDrawerSig = '';
          renderDrawer(E.getState(), 'action');
          showToast('✅ Đã có bảng kết quả chạy thử 2 ngày!');
        }, 30);
      } else if (t.id === 'btn-borrow-50') {
        const res = E.dispatch('BORROW_LOAN', { amount: 50000000 });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.id === 'btn-repay-50') {
        const res = E.dispatch('REPAY_LOAN', { amount: 50000000 });
        if (!res.ok && res.msg) showToast(res.msg);
      } else if (t.id === 'btn-restructure-debt') {
        E.dispatch('RESTRUCTURE_DEBT');
        showToast('🏦 Đã khoanh nợ trả dần, quỹ về 20 triệu!');
      } else if (t.id === 'btn-close-year') {
        E.dispatch('CLOSE_YEAR_SUMMARY');
      } else if (t.id === 'btn-copy-save-code') {
        const inp = $('inp-portable-save');
        if (inp) {
          inp.select();
          navigator.clipboard?.writeText(inp.value).catch(() => {});
          showToast('📋 Đã chép Mã xưởng 1 dòng! Dán ở điện thoại khác để mở ngay.');
        }
      } else if (t.id === 'btn-paste-save-code') {
        const code = window.prompt('Dán Mã xưởng (VAO-CA-53:...) từ máy khác vào đây:');
        if (code && code.trim()) {
          if (E.importSaveCodeString(code)) {
            window.HTCanvas.resetCamera(false);
            showToast('✅ Đã khôi phục xưởng thành công!');
          } else {
            showToast('❌ Mã xưởng không hợp lệ!');
          }
        }
      } else if (t.id === 'btn-export-json') {
        const blob = new Blob([E.exportSaveJSON()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vao-ca-xuong-in-cap${s.level}-ngay${s.day}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (t.dataset.radioAction) {
        E.executeRadioAction(Number(t.dataset.radioAction));
      } else if (t.dataset.eventChoice !== undefined) {
        E.resolveEvent(Number(t.dataset.eventChoice));
      } else if (t.dataset.focusBlock) {
        closeMobileDrawer();
        window.HTCanvas.focusBlock(t.dataset.focusBlock);
      } else if (t.dataset.assumeActor) {
        const res = window.HTActors.assumeActorRole(s, t.dataset.assumeActor);
        if (res.ok && res.actor) {
          E.dispatch('SET_CAMERA_MODE', { mode: 'follow_me' });
          window.HTCanvas.setFollowActor(res.actor.id);
          showToast(`🎯 Đã vào vị trí của ${res.actor.name}!`);
        }
      } else if (t.dataset.renameActor) {
        const inp = $('inp-rename-actor');
        if (inp && window.HTActors.renameActor(s, t.dataset.renameActor, inp.value)) {
          inp.blur();
          lastInspectorSig = '';
          renderFloatingInspector(s, 'action');
          showToast('✏️ Đã lưu tên mới!');
        }
      } else if (t.dataset.followActor) {
        window.HTCanvas.setFollowActor(t.dataset.followActor);
        showToast('🎥 Máy quay đang đi theo nhân vật!');
      } else if (t.dataset.followVehicle) {
        window.HTCanvas.setFollowVehicle(t.dataset.followVehicle);
        showToast('🎥 Máy quay đang đi theo xe tải!');
      } else if (t.dataset.commandActor) {
        window.HTCanvas.startCommandMoveActor(t.dataset.commandActor);
        showToast('🚶 Chạm vào máy muốn thúc +20% hoặc ô sàn bất kỳ!');
      } else if (t.dataset.interactActor) {
        const res = window.HTActors.interactActor(s, t.dataset.interactActor, t.dataset.interactType);
        if (res && res.msg) showToast(res.msg);
      } else if (t.dataset.setCam) {
        window.HTCanvas.setFollowActor(null);
        E.dispatch('SET_CAMERA_MODE', { mode: t.dataset.setCam });
        renderSettingsModal(E.getState());
      } else if (t.id === 'btn-settings-open-2d') {
        settingsOpen = false;
        $('settings-modal').classList.add('hidden');
        closeMobileDrawer();
        window.HTCanvas.setEditMode(true, 'move');
      } else if (t.id === 'btn-copy-layout') {
        const inp = $('inp-layout-code');
        if (inp) { inp.select(); navigator.clipboard?.writeText(inp.value).catch(() => {}); showToast('📋 Đã chép mã mặt bằng!'); }
      } else if (t.id === 'btn-apply-layout') {
        const inp = $('inp-layout-code');
        const res = E.importLayoutCode(inp ? inp.value : '');
        if (!res.ok && res.msg) showToast(res.msg);
        else showToast('✅ Đã áp dụng sơ đồ mặt bằng!');
      } else if (t.dataset.sndToggle) {
        const cur = window.HTSound.getPrefs();
        const k = t.dataset.sndToggle;
        window.HTSound.setChannel(k, !cur[k]);
        renderSettingsModal(E.getState());
      } else if (t.dataset.saveSpec) {
        const mid = t.dataset.saveSpec;
        const rate = document.querySelector(`[data-spec-rate="${mid}"]`)?.value;
        const workers = document.querySelector(`[data-spec-workers="${mid}"]`)?.value;
        const setup = document.querySelector(`[data-spec-setup="${mid}"]`)?.value;
        E.dispatch('UPDATE_MACHINE_SPEC', { machineId: mid, ratePerHour: rate, workersNeeded: workers, setupMinutes: setup });
        showToast('✅ Đã cập nhật thông số máy!');
      } else if (t.id === 'btn-save-custom-names') {
        const factoryName = ($('cn-factory') ? $('cn-factory').value : '').trim();
        const prev = E.getCustomNames();
        E.saveCustomNames({ ...prev, factoryName });
        showToast('✅ Đã lưu tên xưởng!');
      } else if (t.dataset.restartLevel) {
        E.newGame(Number(t.dataset.restartLevel));
        settingsOpen = false;
        $('settings-modal').classList.add('hidden');
        $('special-modal').classList.add('hidden');
        closeMobileDrawer();
        window.HTCanvas.resetCamera(false);
        showToast(`☀️ Đã mở ván mới ở Cấp ${t.dataset.restartLevel}!`);
      }
    });
  }

  function gameLoop(now) {
    const deltaSec = Math.min(0.1, (now - lastRenderTime) / 1000);
    lastRenderTime = now;

    if (E.getState()) {
      // Tạm dừng thời gian khi đang mở Sơ đồ sắp xưởng 2D hoặc Cài đặt (chuẩn Mục 2 tài liệu v5.3!)
      if (!window.HTCanvas.isEditMode() && !settingsOpen) {
        E.tick(deltaSec);
      }
      window.HTCanvas.render(deltaSec);
    }
    requestAnimationFrame(gameLoop);
  }

  function init() {
    window.HTCanvas.init(
      $('factory-canvas'),
      (sel) => {
        // Khi chạm chọn vật thể trên xưởng ở điện thoại -> tự thu bảng đáy để thấy rõ vật thể & thẻ nổi!
        if (isMobileViewport() && sel.type !== 'none') closeMobileDrawer();

        if (sel.type === 'actor' && sel.actor) {
          currentSelection = { type: 'actor', actorId: sel.actor.id, blockId: null, vehicleId: null, cargoId: null, gateKey: null };
        } else if (sel.type === 'cargo' && sel.cargo) {
          currentSelection = { type: 'cargo', cargoId: sel.cargo.id, actorId: null, blockId: null, vehicleId: null, gateKey: null };
        } else if (sel.type === 'gate' && sel.gateKey) {
          currentSelection = { type: 'gate', gateKey: sel.gateKey, actorId: null, blockId: null, vehicleId: null, cargoId: null };
        } else if (sel.type === 'vehicle' && sel.vehicle) {
          currentSelection = { type: 'vehicle', vehicleId: sel.vehicle.id, actorId: null, blockId: null, cargoId: null, gateKey: null };
        } else if (sel.type === 'block' && sel.block) {
          currentSelection = { type: 'block', blockId: sel.block.id, actorId: null, vehicleId: null, cargoId: null, gateKey: null };
          E.selectDept(sel.block.deptId);
        } else {
          currentSelection = { type: 'none', blockId: null, actorId: null, vehicleId: null, cargoId: null, gateKey: null };
        }
        lastInspectorSig = '';
        renderFloatingInspector(E.getState(), 'action');
      },
      ({ editMode, editTool }) => {
        document.body.classList.toggle('mode-2d', !!editMode);
        if ($('map-edit-dock')) $('map-edit-dock').classList.toggle('hidden', !editMode);
        if ($('btn-toggle-2d-map')) $('btn-toggle-2d-map').classList.toggle('warn-active', editMode);
        if (editMode) $('dept-inspector')?.classList.add('hidden');
        document.querySelectorAll('[data-edit-tool]').forEach(b => {
          b.classList.toggle('active-tool', b.dataset.editTool === editTool);
        });
      },
      // Khi người chơi kéo hoặc chụm 2 ngón trên xưởng -> bảng đáy đang mở tự ẩn gọn!
      () => {
        if (isMobileViewport() && mobileDrawerOpen) closeMobileDrawer();
      }
    );

    E.subscribe(renderAll);
    bindEvents();
    syncTabButtons();

    const hasSave = E.loadGame();
    if (hasSave) {
      $('welcome-resume-box').classList.remove('hidden');
    }

    requestAnimationFrame(gameLoop);
  }

  document.addEventListener('DOMContentLoaded', init);
  return { showToast, openMobileDrawer, closeMobileDrawer, setZenMode };
})();
