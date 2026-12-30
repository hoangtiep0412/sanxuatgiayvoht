/**
 * Trình vẽ nhà máy 2.5D Isometric + Sơ đồ 2D Top-down v5.3 (HTCanvas)
 * - Chế độ xem xưởng chính: 2.5D Isometric sắc nét, mượt mà trên mọi màn hình điện thoại & máy tính
 * - Chế độ "Sơ đồ sắp xưởng" (Edit Mode): chuyển sang góc nhìn thẳng từ trên xuống (2D Top-down) cực dễ kéo thả bằng ngón tay trên điện thoại,
 *   kéo máy tới đâu máy vướng tự nhường chỗ tới đó!
 * - 4 chế độ Máy quay tự động thông minh:
 *   1. Theo tôi (follow_me): bám theo vai đang cầm, có tổ báo cáo thì lia qua 3.2s rồi quay lại
 *   2. Theo người nói (follow_speaker): lần lượt lia tới từng nhân vật đang có bóng nói
 *   3. Cả xưởng (overview): bao quát toàn bộ mặt sàn
 *   4. Đứng yên (free): giữ nguyên góc nhìn người chơi kéo tới
 *   -> Khi người chơi chạm hoặc kéo bản đồ: tạm dừng auto-cam trong đúng 8 giây + tự ẩn bảng đáy trên điện thoại!
 * - Chạm trực tiếp được cả 5 nhóm vật thể trên sàn:
 *   1. Nhân vật (Người) · 2. Kiện hàng/Cuộn giấy (`cargo`) · 3. Máy móc/Kệ (`block`) · 4. Cổng Nhập/Xuất (`gate`) · 5. Xe tải (`vehicle`)
 */

window.HTCanvas = (() => {
  let canvas = null;
  let ctx = null;
  let logicalW = 960;
  let logicalH = 600;
  let animTime = 0;

  const TILE_W = 48;
  const TILE_H = 24;
  const cam = { x: 480, y: 120, zoom: 0.96 };
  let hasInitialCamera = false;

  // Chế độ Sơ đồ 2D nhìn thẳng từ trên xuống
  let editMode = false; // true = Sơ đồ 2D Top-down để sắp xưởng!
  let editTool = 'move'; // 'move' | 'walkway'
  let placementItem = null; // { kind: 'rack', id, w, h, name, code }
  let topDownMetrics = { cell: 32, ox: 40, oy: 60 };

  let selectedBlockId = null;
  let selectedActorId = null;
  let selectedVehicleId = null;
  let selectedCargoId = null;
  let selectedGateKey = null; // 'in' | 'out'

  let manualFollowTarget = null; // null | { type: 'actor'|'vehicle', id }
  let autoCamPauseUntil = 0; // Dừng auto-cam 8 giây khi người chơi chạm/kéo!
  let commandMoveActorId = null;

  let hoveredBlockId = null;
  let hoverTile = null;
  let draggingBlock = null;
  let isPanning = false;
  let panStart = { x: 0, y: 0, camX: 0, camY: 0 };
  let pointerMoved = false;
  let pointerDownPos = null;
  let pendingTapOnRelease = false;
  let lastTapTime = 0;
  let isPaintingWalkway = false;
  let paintWalkwayVal = true;

  let onSelectCallback = null;
  let onModeChangeCallback = null;
  let onViewportGestureCallback = null; // Gọi để tự ẩn bảng đang mở trên điện thoại khi kéo/chụm xem xưởng

  function pauseAutoCam(ms = 8000) {
    autoCamPauseUntil = performance.now() + ms;
  }

  function isoToScreen(gx, gy, z = 0) {
    return {
      x: (gx - gy) * (TILE_W / 2) * cam.zoom + cam.x,
      y: (gx + gy) * (TILE_H / 2) * cam.zoom - z * cam.zoom + cam.y
    };
  }

  function screenToIso(sx, sy) {
    const dx = (sx - cam.x) / cam.zoom;
    const dy = (sy - cam.y) / cam.zoom;
    const gx = (dx / (TILE_W / 2) + dy / (TILE_H / 2)) / 2;
    const gy = (dy / (TILE_H / 2) - dx / (TILE_W / 2)) / 2;
    return { x: Math.floor(gx), y: Math.floor(gy), fx: gx, fy: gy };
  }

  function computeTopDownMetrics(state) {
    const cols = state && state.layout ? state.layout.cols : 14;
    const rows = state && state.layout ? state.layout.rows : 12;
    const padX = logicalW < 520 ? 18 : 44;
    const padTop = logicalW < 520 ? 96 : 64;
    const padBot = logicalW < 520 ? 78 : 36;
    const availW = Math.max(180, logicalW - padX * 2);
    const availH = Math.max(180, logicalH - padTop - padBot);
    const cell = Math.max(16, Math.min(44, Math.floor(Math.min(availW / (cols + 1), availH / (rows + 1)))));
    const totalW = cols * cell;
    const totalH = rows * cell;
    topDownMetrics = {
      cell,
      ox: Math.round((logicalW - totalW) / 2),
      oy: Math.round(padTop + (availH - totalH) / 2)
    };
    return topDownMetrics;
  }

  function screenToTopDownTile(sx, sy) {
    const m = topDownMetrics;
    const fx = (sx - m.ox) / m.cell;
    const fy = (sy - m.oy) / m.cell;
    return { x: Math.floor(fx), y: Math.floor(fy), fx, fy };
  }

  function syncCanvasSize() {
    if (!canvas) return false;
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    if (w !== logicalW || h !== logicalH) {
      const prevW = logicalW, prevH = logicalH;
      logicalW = w;
      logicalH = h;
      if (hasInitialCamera && prevW > 0 && prevH > 0) {
        cam.x += (w - prevW) * 0.5;
        cam.y += (h - prevH) * 0.5;
      } else {
        resetCamera(false);
      }
      return true;
    }
    return false;
  }

  function getOverviewCameraTarget(state) {
    const cols = state && state.layout ? state.layout.cols : 14;
    const rows = state && state.layout ? state.layout.rows : 12;
    const spanX = (cols + rows + 4.2) * (TILE_W / 2);
    const spanY = (cols + rows + 4.5) * (TILE_H / 2) + 92;
    const isNarrowMobile = logicalW < 640 && logicalH > logicalW;
    const fitW = (logicalW * (isNarrowMobile ? 1.46 : 0.94)) / spanX;
    const fitH = (logicalH * (isNarrowMobile ? 0.85 : 0.90)) / spanY;
    const targetZoom = Math.max(isNarrowMobile ? 0.72 : 0.54, Math.min(isNarrowMobile ? 1.08 : 1.16, Math.min(fitW, fitH)));
    const cxIso = cols * 0.5 - 0.35;
    const cyIso = rows * 0.5 - 0.25;
    const offsetX = (cxIso - cyIso) * (TILE_W / 2) * targetZoom;
    const offsetY = (cxIso + cyIso) * (TILE_H / 2) * targetZoom;
    return {
      zoom: targetZoom,
      x: logicalW * 0.5 - offsetX,
      y: logicalH * (isNarrowMobile ? 0.43 : 0.50) - offsetY + (isNarrowMobile ? 0 : 8 * targetZoom)
    };
  }

  function resetCamera(pauseAuto = true) {
    manualFollowTarget = null;
    if (pauseAuto) autoCamPauseUntil = 0;
    const state = window.HTEngine.getState();
    const ov = getOverviewCameraTarget(state);
    cam.zoom = ov.zoom;
    cam.x = ov.x;
    cam.y = ov.y;
    hasInitialCamera = true;
    emitMode();
  }

  function setZoom(delta, anchorX = null, anchorY = null) {
    if (editMode) return;
    pauseAutoCam(8000);
    const prev = cam.zoom;
    const next = Math.max(0.45, Math.min(2.35, +(cam.zoom + delta).toFixed(2)));
    if (next === prev) return;
    const ax = anchorX !== null ? anchorX : logicalW / 2;
    const ay = anchorY !== null ? anchorY : logicalH / 2;
    const ratio = next / prev;
    cam.zoom = next;
    cam.x = ax + (cam.x - ax) * ratio;
    cam.y = ay + (cam.y - ay) * ratio;
  }

  function focusGridPoint(gx, gy, targetZoom = null) {
    manualFollowTarget = null;
    pauseAutoCam(8000);
    if (targetZoom) cam.zoom = Math.max(0.55, Math.min(2.1, targetZoom));
    const offsetX = (gx - gy) * (TILE_W / 2) * cam.zoom;
    const offsetY = (gx + gy) * (TILE_H / 2) * cam.zoom;
    cam.x = logicalW * 0.5 - offsetX;
    cam.y = logicalH * 0.52 - offsetY;
    emitMode();
  }

  function focusBlock(blockId) {
    const state = window.HTEngine.getState();
    if (!state) return;
    const b = window.HTEngine.getLayoutBlocks(state).find(x => x.id === blockId);
    if (!b) return;
    clearSelectionFlags();
    selectedBlockId = b.id;
    focusGridPoint(b.x + b.w / 2, b.y + b.h / 2, Math.max(cam.zoom, 1.15));
    if (onSelectCallback) onSelectCallback({ type: 'block', block: b });
  }

  function emitMode() {
    if (onModeChangeCallback) {
      onModeChangeCallback({
        editMode, editTool,
        selectedBlockId, selectedActorId, selectedVehicleId, selectedCargoId, selectedGateKey,
        followTarget: manualFollowTarget,
        placementItem, commandMoveActorId
      });
    }
  }

  function clearSelectionFlags() {
    selectedBlockId = null;
    selectedActorId = null;
    selectedVehicleId = null;
    selectedCargoId = null;
    selectedGateKey = null;
  }

  function clearSelection() {
    clearSelectionFlags();
    if (onSelectCallback) onSelectCallback({ type: 'none' });
    emitMode();
  }

  function setEditMode(on, tool = null) {
    editMode = !!on;
    if (tool) editTool = tool;
    if (!editMode) { draggingBlock = null; placementItem = null; }
    commandMoveActorId = null;
    emitMode();
  }

  function setEditTool(tool) {
    editTool = tool;
    placementItem = null;
    if (tool !== 'move') draggingBlock = null;
    emitMode();
  }

  function startPlacement(item) {
    placementItem = item;
    editMode = true;
    editTool = 'move';
    commandMoveActorId = null;
    emitMode();
  }

  function cancelPlacement() {
    placementItem = null;
    emitMode();
  }

  function setFollowActor(actorId) {
    if (actorId) {
      manualFollowTarget = { type: 'actor', id: actorId };
      clearSelectionFlags();
      selectedActorId = actorId;
      autoCamPauseUntil = 0;
      if (cam.zoom < 1.12) cam.zoom = 1.18;
    } else {
      manualFollowTarget = null;
    }
    emitMode();
  }

  function setFollowVehicle(vehicleId) {
    if (vehicleId) {
      manualFollowTarget = { type: 'vehicle', id: vehicleId };
      clearSelectionFlags();
      selectedVehicleId = vehicleId;
      autoCamPauseUntil = 0;
      if (cam.zoom < 1.08) cam.zoom = 1.15;
    } else {
      manualFollowTarget = null;
    }
    emitMode();
  }

  function startCommandMoveActor(actorId) {
    commandMoveActorId = actorId;
    editMode = false;
    placementItem = null;
    emitMode();
  }

  function getVehicleGridRect(v, idx, gates, cols = 14, rows = 12) {
    const g = (v.kind === 'in' ? gates.in : gates.out) || { wall: v.kind === 'in' ? 'top' : 'left', pos: 4 };
    const wall = ['top', 'bottom', 'left', 'right'].includes(g.wall) ? g.wall : (v.kind === 'in' ? 'top' : 'left');
    const distOut = v.state === 'queued' ? 3.5 + idx * 1.1 : (3.4 * (1 - v.progress) + 0.15);
    if (wall === 'top') return { vx: g.pos + 0.28, vy: -distOut - 1.85, w: 1.44, h: 1.85, wall };
    if (wall === 'bottom') return { vx: g.pos + 0.28, vy: rows + distOut, w: 1.44, h: 1.85, wall };
    if (wall === 'right') return { vx: cols + distOut, vy: g.pos + 0.28, w: 1.85, h: 1.44, wall };
    return { vx: -distOut - 1.85, vy: g.pos + 0.28, w: 1.85, h: 1.44, wall: 'left' };
  }

  function getGateIsoCenter(g, cols, rows, z = 18) {
    const wall = (g && g.wall) || 'top';
    const pos = (g && g.pos) || 0;
    if (wall === 'top') return isoToScreen(pos + 1, 0, z);
    if (wall === 'bottom') return isoToScreen(pos + 1, rows, z);
    if (wall === 'right') return isoToScreen(cols, pos + 1, z);
    return isoToScreen(0, pos + 1, z);
  }

  // ===== HIT-TESTING CHO 2.5D & SƠ ĐỒ 2D TOP-DOWN =====
  function hitTestActor(sx, sy) {
    const state = window.HTEngine.getState();
    if (!state || !state.actors) return null;
    const hitR = Math.max(18, 19 * cam.zoom);
    let best = null, bestDist = hitR;
    for (let i = state.actors.length - 1; i >= 0; i--) {
      const a = state.actors[i];
      const p = isoToScreen(a.x, a.y, 11);
      const d = Math.hypot(sx - p.x, sy - p.y);
      if (d <= bestDist) { bestDist = d; best = a; }
    }
    return best;
  }

  function hitTestCargo(sx, sy) {
    const state = window.HTEngine.getState();
    if (!state || !state.cargoItems) return null;
    const hitR = Math.max(16, 17 * cam.zoom);
    for (let i = state.cargoItems.length - 1; i >= 0; i--) {
      const c = state.cargoItems[i];
      const p = isoToScreen(c.gx, c.gy, 6);
      if (Math.hypot(sx - p.x, sy - p.y) <= hitR) return c;
    }
    return null;
  }

  function hitTestGate(sx, sy) {
    const state = window.HTEngine.getState();
    if (!state || !state.layout || !state.layout.gates) return null;
    const gates = state.layout.gates;
    const cols = state.layout.cols, rows = state.layout.rows;
    const hitR = Math.max(24, 28 * cam.zoom);
    const pIn = getGateIsoCenter(gates.in, cols, rows, 18);
    if (Math.hypot(sx - pIn.x, sy - pIn.y) <= hitR) return 'in';
    const pOut = getGateIsoCenter(gates.out, cols, rows, 18);
    if (Math.hypot(sx - pOut.x, sy - pOut.y) <= hitR) return 'out';
    return null;
  }

  function hitTestVehicle(sx, sy) {
    const state = window.HTEngine.getState();
    if (!state || !state.vehicles || !state.vehicles.length) return null;
    const gates = (state.layout && state.layout.gates) || { in: { wall: 'top', pos: 4 }, out: { wall: 'left', pos: 8 } };
    const hitR = Math.max(24, 28 * cam.zoom);
    for (let i = 0; i < state.vehicles.length; i++) {
      const v = state.vehicles[i];
      const r = getVehicleGridRect(v, i, gates, state.layout.cols, state.layout.rows);
      const p = isoToScreen(r.vx + r.w / 2, r.vy + r.h / 2, 10);
      if (Math.hypot(sx - p.x, sy - p.y) <= hitR) return v;
    }
    return null;
  }

  function hitTestBlock(sx, sy) {
    const state = window.HTEngine.getState();
    if (!state) return null;
    const blocks = window.HTEngine.getLayoutBlocks(state);

    if (editMode) {
      const t = screenToTopDownTile(sx, sy);
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (t.fx >= b.x && t.fx <= b.x + b.w && t.fy >= b.y && t.fy <= b.y + b.h) return b;
      }
      return null;
    }

    const sorted = blocks.slice().sort((a, b) => (b.x + b.y + b.w + b.h) - (a.x + a.y + a.w + a.h));
    for (const b of sorted) {
      const pTop = screenToIso(sx, sy + b.height3d * cam.zoom * 0.6);
      if (pTop.fx >= b.x && pTop.fx <= b.x + b.w && pTop.fy >= b.y && pTop.fy <= b.y + b.h) return b;
      const pBot = screenToIso(sx, sy);
      if (pBot.fx >= b.x && pBot.fx <= b.x + b.w && pBot.fy >= b.y && pBot.fy <= b.y + b.h) return b;
    }
    return null;
  }

  function getLogicalPointer(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (logicalW / rect.width), y: (e.clientY - rect.top) * (logicalH / rect.height) };
  }

  function getTileAtScreen(sx, sy) {
    return editMode ? screenToTopDownTile(sx, sy) : screenToIso(sx, sy);
  }

  function executeTapAt(p) {
    const state = window.HTEngine.getState();
    if (!state) return;
    pauseAutoCam(8000);
    const tile = getTileAtScreen(p.x, p.y);

    // 1. Đang đặt Kệ mới lên sơ đồ
    if (placementItem) {
      const res = window.HTEngine.dispatch('BUY_RACK_AT', { rackTypeId: placementItem.id, x: tile.x, y: tile.y });
      if (res.ok) {
        placementItem = null;
        emitMode();
      }
      return;
    }

    // 2. Đang ra lệnh cho nhân vật đi tới vị trí / máy
    if (commandMoveActorId) {
      const hitB = hitTestBlock(p.x, p.y);
      const targetMachineId = (hitB && hitB.machine) ? hitB.machine.id : null;
      const gx = hitB ? hitB.x + hitB.w / 2 : tile.fx;
      const gy = hitB ? hitB.y + hitB.h + 0.35 : tile.fy;
      window.HTActors.commandActorTo(state, commandMoveActorId, gx, gy, targetMachineId);
      commandMoveActorId = null;
      emitMode();
      return;
    }

    // 3. Ở chế độ xem xưởng 2.5D: chạm Người -> Kiện hàng -> Xe -> Cổng -> Máy/Kệ
    if (!editMode) {
      const hitA = hitTestActor(p.x, p.y);
      if (hitA) {
        clearSelectionFlags();
        selectedActorId = hitA.id;
        if (state.tutorialStep === 4) window.HTEngine.dispatch('ADVANCE_TUTORIAL');
        if (onSelectCallback) onSelectCallback({ type: 'actor', actor: hitA });
        emitMode();
        return;
      }

      const hitC = hitTestCargo(p.x, p.y);
      if (hitC) {
        clearSelectionFlags();
        selectedCargoId = hitC.id;
        if (state.tutorialStep === 4) window.HTEngine.dispatch('ADVANCE_TUTORIAL');
        if (onSelectCallback) onSelectCallback({ type: 'cargo', cargo: hitC });
        emitMode();
        return;
      }

      const hitV = hitTestVehicle(p.x, p.y);
      if (hitV) {
        clearSelectionFlags();
        selectedVehicleId = hitV.id;
        if (state.tutorialStep === 4) window.HTEngine.dispatch('ADVANCE_TUTORIAL');
        if (onSelectCallback) onSelectCallback({ type: 'vehicle', vehicle: hitV });
        emitMode();
        return;
      }

      const hitG = hitTestGate(p.x, p.y);
      if (hitG) {
        clearSelectionFlags();
        selectedGateKey = hitG;
        if (state.tutorialStep === 4) window.HTEngine.dispatch('ADVANCE_TUTORIAL');
        if (onSelectCallback) onSelectCallback({ type: 'gate', gateKey: hitG });
        emitMode();
        return;
      }
    }

    const hitB = hitTestBlock(p.x, p.y);
    if (hitB) {
      clearSelectionFlags();
      selectedBlockId = hitB.id;
      if (state.tutorialStep === 4) window.HTEngine.dispatch('ADVANCE_TUTORIAL');
      if (onSelectCallback) onSelectCallback({ type: 'block', block: hitB });
      emitMode();
      return;
    }

    // Chạm khoảng trống: double-tap zoom nhanh, single-tap bỏ chọn
    if (!editMode) {
      const now = performance.now();
      if (now - lastTapTime < 310) {
        lastTapTime = 0;
        if (cam.zoom < 1.25) setZoom(0.45, p.x, p.y);
        else resetCamera(true);
        return;
      }
      lastTapTime = now;
    }
    if (selectedBlockId || selectedActorId || selectedVehicleId || selectedCargoId || selectedGateKey) {
      clearSelection();
    }
  }

  function hitTestGate2D(sx, sy, state) {
    const m = computeTopDownMetrics(state);
    const { cell, ox, oy } = m;
    const cols = state.layout.cols, rows = state.layout.rows;
    const gates = state.layout.gates || { in: { wall: 'top', pos: 4 }, out: { wall: 'left', pos: 6 } };
    const check = (key, g) => {
      const wall = g.wall || (key === 'in' ? 'top' : 'left');
      let rx = 0, ry = 0, rw = 0, rh = 0;
      if (wall === 'top') { rx = ox + g.pos * cell; ry = oy - 16; rw = cell * 2; rh = 20; }
      else if (wall === 'bottom') { rx = ox + g.pos * cell; ry = oy + rows * cell - 4; rw = cell * 2; rh = 20; }
      else if (wall === 'right') { rx = ox + cols * cell - 4; ry = oy + g.pos * cell; rw = 20; rh = cell * 2; }
      else { rx = ox - 16; ry = oy + g.pos * cell; rw = 20; rh = cell * 2; }
      return sx >= rx - 6 && sx <= rx + rw + 6 && sy >= ry - 6 && sy <= ry + rh + 6;
    };
    if (check('in', gates.in)) return 'in';
    if (check('out', gates.out)) return 'out';
    return null;
  }

  function detectClosestWall2D(tile, cols, rows) {
    const fx = tile.fx, fy = tile.fy;
    const dTop = Math.abs(fy);
    const dBot = Math.abs(rows - fy);
    const dLeft = Math.abs(fx);
    const dRight = Math.abs(cols - fx);
    const minD = Math.min(dTop, dBot, dLeft, dRight);
    if (minD === dTop) return { wall: 'top', pos: Math.max(0, Math.min(cols - 2, Math.floor(fx - 0.5))) };
    if (minD === dBot) return { wall: 'bottom', pos: Math.max(0, Math.min(cols - 2, Math.floor(fx - 0.5))) };
    if (minD === dRight) return { wall: 'right', pos: Math.max(0, Math.min(rows - 2, Math.floor(fy - 0.5))) };
    return { wall: 'left', pos: Math.max(0, Math.min(rows - 2, Math.floor(fy - 0.5))) };
  }

  function handlePrimaryDown(p) {
    const state = window.HTEngine.getState();
    if (!state) return;
    pauseAutoCam(8000);
    if (editMode) computeTopDownMetrics(state);
    const tile = getTileAtScreen(p.x, p.y);

    pointerDownPos = { x: p.x, y: p.y };
    pointerMoved = false;
    pendingTapOnRelease = false;

    if (placementItem || commandMoveActorId) {
      executeTapAt(p);
      return;
    }

    // Trong Sơ đồ 2D: chạm thẳng vào 1 trong 2 Cổng -> chọn ngay công cụ dời cổng đó!
    if (editMode && (editTool === 'gate_in' || editTool === 'gate_out')) {
      const gKey = editTool === 'gate_in' ? 'in' : 'out';
      const target = detectClosestWall2D(tile, state.layout.cols, state.layout.rows);
      const res = window.HTEngine.dispatch('MOVE_GATE', { gateKey: gKey, wall: target.wall, pos: target.pos });
      if (!res.ok && res.msg && window.HTUI && window.HTUI.showToast) window.HTUI.showToast(res.msg);
      return;
    }

    if (editMode && editTool === 'walkway') {
      if (tile.x >= 0 && tile.y >= 0 && tile.x < state.layout.cols && tile.y < state.layout.rows) {
        paintWalkwayVal = !(state.layout.walkways || []).includes(`${tile.x},${tile.y}`);
        isPaintingWalkway = true;
        window.HTEngine.toggleWalkway(tile.x, tile.y, paintWalkwayVal);
      }
      return;
    }

    if (editMode && editTool === 'move') {
      const hitG2 = hitTestGate2D(p.x, p.y, state);
      if (hitG2) {
        editTool = hitG2 === 'in' ? 'gate_in' : 'gate_out';
        emitMode();
        if (window.HTUI && window.HTUI.showToast) {
          window.HTUI.showToast(hitG2 === 'in'
            ? '🚪 Đang chọn Cổng Nhập: chạm vào bất kỳ cạnh nào trong 4 cạnh sàn để đặt!'
            : '🚪 Đang chọn Cổng Xuất: chạm vào bất kỳ cạnh nào trong 4 cạnh sàn để đặt!');
        }
        return;
      }
      const hitB = hitTestBlock(p.x, p.y);
      if (hitB) {
        clearSelectionFlags();
        selectedBlockId = hitB.id;
        if (onSelectCallback) onSelectCallback({ type: 'block', block: hitB });
        emitMode();
        draggingBlock = {
          block: hitB,
          offsetX: Math.max(0, Math.min(hitB.w - 1, tile.x - hitB.x)),
          offsetY: Math.max(0, Math.min(hitB.h - 1, tile.y - hitB.y)),
          targetX: hitB.x, targetY: hitB.y,
          inBounds: true
        };
        return;
      }
      pendingTapOnRelease = true;
      return;
    }

    pendingTapOnRelease = true;
    isPanning = true;
    panStart = { x: p.x, y: p.y, camX: cam.x, camY: cam.y };
  }

  function init(canvasEl, onSelect, onModeChange, onViewportGesture = null) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    onSelectCallback = onSelect;
    onModeChangeCallback = onModeChange;
    onViewportGestureCallback = onViewportGesture;

    syncCanvasSize();
    resetCamera(false);

    if (window.ResizeObserver && canvas.parentElement) {
      const ro = new ResizeObserver(() => {
        const changed = syncCanvasSize();
        if (changed && !manualFollowTarget && !isPanning) {
          if (Math.abs(logicalW - logicalH) > 40) resetCamera(false);
        }
      });
      ro.observe(canvas.parentElement);
    }
    window.addEventListener('orientationchange', () => setTimeout(() => { syncCanvasSize(); resetCamera(false); }, 180));

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (placementItem) { cancelPlacement(); return; }
      if (commandMoveActorId) { commandMoveActorId = null; emitMode(); }
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (editMode) return;
      const p = getLogicalPointer(e);
      setZoom(e.deltaY < 0 ? 0.12 : -0.12, p.x, p.y);
      if (onViewportGestureCallback) onViewportGestureCallback();
    }, { passive: false });

    canvas.addEventListener('mousedown', (e) => {
      const p = getLogicalPointer(e);
      if ((e.button === 2 || e.button === 1) && !editMode) {
        manualFollowTarget = null;
        pauseAutoCam(8000);
        isPanning = true;
        pendingTapOnRelease = false;
        panStart = { x: p.x, y: p.y, camX: cam.x, camY: cam.y };
        emitMode();
        return;
      }
      handlePrimaryDown(p);
    });

    window.addEventListener('mousemove', (e) => {
      if (!canvas) return;
      const p = getLogicalPointer(e);
      const state = window.HTEngine.getState();
      if (!state) return;

      if (isPanning && !editMode) {
        const moved = Math.hypot(p.x - panStart.x, p.y - panStart.y);
        if (moved > 6) {
          if (!pointerMoved && onViewportGestureCallback) onViewportGestureCallback();
          pointerMoved = true;
          pendingTapOnRelease = false;
          pauseAutoCam(8000);
          if (manualFollowTarget) { manualFollowTarget = null; emitMode(); }
          cam.x = panStart.camX + (p.x - panStart.x);
          cam.y = panStart.camY + (p.y - panStart.y);
          canvas.style.cursor = 'grabbing';
        }
        return;
      }

      const tile = getTileAtScreen(p.x, p.y);
      hoverTile = tile;

      if (isPaintingWalkway && editMode && editTool === 'walkway') {
        window.HTEngine.toggleWalkway(tile.x, tile.y, paintWalkwayVal);
        return;
      }
      if (draggingBlock) {
        const tx = clamp(tile.x - draggingBlock.offsetX, 0, state.layout.cols - draggingBlock.block.w);
        const ty = clamp(tile.y - draggingBlock.offsetY, 0, state.layout.rows - draggingBlock.block.h);
        draggingBlock.targetX = tx;
        draggingBlock.targetY = ty;
        draggingBlock.inBounds = true;
        canvas.style.cursor = 'grabbing';
        return;
      }

      if (placementItem || commandMoveActorId || (editMode && editTool === 'walkway')) {
        canvas.style.cursor = 'crosshair';
        return;
      }
      const hitA = !editMode ? hitTestActor(p.x, p.y) : null;
      const hitC = (!editMode && !hitA) ? hitTestCargo(p.x, p.y) : null;
      const hitV = (!editMode && !hitA && !hitC) ? hitTestVehicle(p.x, p.y) : null;
      const hitG = (!editMode && !hitA && !hitC && !hitV) ? hitTestGate(p.x, p.y) : null;
      const hitB = (hitA || hitC || hitV || hitG) ? null : hitTestBlock(p.x, p.y);
      hoveredBlockId = hitB ? hitB.id : null;
      canvas.style.cursor = (hitA || hitC || hitV || hitG || hitB) ? (editMode ? 'grab' : 'pointer') : 'default';
    });

    window.addEventListener('mouseup', () => {
      if (pendingTapOnRelease && !pointerMoved && pointerDownPos) {
        executeTapAt(pointerDownPos);
      }
      isPanning = false;
      pendingTapOnRelease = false;
      pointerDownPos = null;
      isPaintingWalkway = false;
      if (draggingBlock) {
        if (draggingBlock.targetX !== draggingBlock.block.x || draggingBlock.targetY !== draggingBlock.block.y) {
          window.HTEngine.moveBlock(draggingBlock.block.id, draggingBlock.targetX, draggingBlock.targetY);
        }
        draggingBlock = null;
      }
      if (canvas) canvas.style.cursor = 'default';
    });

    window.addEventListener('keydown', (e) => {
      if ((e.key === 'r' || e.key === 'R') && editMode && selectedBlockId) {
        window.HTEngine.rotateBlock(selectedBlockId);
      } else if (e.key === 'Escape') {
        placementItem = null; commandMoveActorId = null; emitMode();
      }
    });

    // Cảm ứng Mobile: Kéo / Chụm 2 ngón (tự ẩn bảng đáy đang mở & tạm dừng auto-cam 8s!)
    let pinchStartDist = 0, pinchStartZoom = 1, pinchStartMid = null, pinchStartCam = null;
    const touchPos = (t) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (t.clientX - rect.left) * (logicalW / rect.width), y: (t.clientY - rect.top) * (logicalH / rect.height) };
    };

    canvas.addEventListener('touchstart', (e) => {
      pauseAutoCam(8000);
      if (e.touches.length === 2 && !editMode) {
        e.preventDefault();
        if (onViewportGestureCallback) onViewportGestureCallback();
        isPanning = false;
        pendingTapOnRelease = false;
        draggingBlock = null;
        manualFollowTarget = null;
        const p0 = touchPos(e.touches[0]), p1 = touchPos(e.touches[1]);
        pinchStartDist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
        pinchStartZoom = cam.zoom;
        pinchStartMid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
        pinchStartCam = { x: cam.x, y: cam.y };
        emitMode();
      } else if (e.touches.length === 1) {
        e.preventDefault();
        const p = touchPos(e.touches[0]);
        hoverTile = getTileAtScreen(p.x, p.y);
        handlePrimaryDown(p);
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      const state = window.HTEngine.getState();
      if (!state) return;
      if (e.touches.length === 2 && !editMode && pinchStartDist > 0 && pinchStartMid && pinchStartCam) {
        e.preventDefault();
        pauseAutoCam(8000);
        const p0 = touchPos(e.touches[0]), p1 = touchPos(e.touches[1]);
        const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
        const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
        const nextZoom = Math.max(0.45, Math.min(2.35, +(pinchStartZoom * (dist / pinchStartDist)).toFixed(3)));
        const ratio = nextZoom / pinchStartZoom;
        cam.zoom = nextZoom;
        cam.x = mid.x + (pinchStartCam.x - pinchStartMid.x) * ratio;
        cam.y = mid.y + (pinchStartCam.y - pinchStartMid.y) * ratio;
      } else if (e.touches.length === 1) {
        e.preventDefault();
        const p = touchPos(e.touches[0]);
        hoverTile = getTileAtScreen(p.x, p.y);
        if (isPanning && !editMode) {
          const moved = Math.hypot(p.x - panStart.x, p.y - panStart.y);
          if (moved > 8) {
            if (!pointerMoved && onViewportGestureCallback) onViewportGestureCallback();
            pointerMoved = true;
            pendingTapOnRelease = false;
            pauseAutoCam(8000);
            if (manualFollowTarget) { manualFollowTarget = null; emitMode(); }
            cam.x = panStart.camX + (p.x - panStart.x);
            cam.y = panStart.camY + (p.y - panStart.y);
          }
        } else if (isPaintingWalkway && editMode && editTool === 'walkway') {
          window.HTEngine.toggleWalkway(hoverTile.x, hoverTile.y, paintWalkwayVal);
        } else if (draggingBlock) {
          draggingBlock.targetX = clamp(hoverTile.x - draggingBlock.offsetX, 0, state.layout.cols - draggingBlock.block.w);
          draggingBlock.targetY = clamp(hoverTile.y - draggingBlock.offsetY, 0, state.layout.rows - draggingBlock.block.h);
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
      if (e.touches.length === 0) {
        if (pendingTapOnRelease && !pointerMoved && pointerDownPos) {
          executeTapAt(pointerDownPos);
        }
        pinchStartDist = 0; pinchStartMid = null; pinchStartCam = null;
        isPanning = false; pendingTapOnRelease = false; pointerDownPos = null;
        isPaintingWalkway = false;
        if (draggingBlock) {
          if (draggingBlock.targetX !== draggingBlock.block.x || draggingBlock.targetY !== draggingBlock.block.y) {
            window.HTEngine.moveBlock(draggingBlock.block.id, draggingBlock.targetX, draggingBlock.targetY);
          }
          draggingBlock = null;
        }
      }
    });
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // ===== CHẾ ĐỘ SƠ ĐỒ SẮP XƯỞNG 2D NHÌN THẲNG TỪ TRÊN XUỐNG (TOP-DOWN) =====
  function renderTopDown2D(state) {
    const m = computeTopDownMetrics(state);
    const { cell, ox, oy } = m;
    const cols = state.layout.cols;
    const rows = state.layout.rows;
    const gates = state.layout.gates || { in: { pos: 4 }, out: { pos: 6 } };

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Khung nền sàn
    ctx.fillStyle = '#111a2e';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(ox, oy, cols * cell, rows * cell);
    ctx.strokeRect(ox, oy, cols * cell, rows * cell);

    // Lưới ô sàn
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? 'rgba(30,41,59,0.55)' : 'rgba(15,23,42,0.55)';
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        ctx.strokeStyle = 'rgba(71,85,105,0.35)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }

    // Vạch lối đi vàng
    (state.layout.walkways || []).forEach(k => {
      const [wx, wy] = k.split(',').map(Number);
      if (wx >= 0 && wy >= 0 && wx < cols && wy < rows) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fillRect(ox + wx * cell + 1, oy + wy * cell + 1, cell - 2, cell - 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
        ctx.beginPath();
        ctx.arc(ox + (wx + 0.5) * cell, oy + (wy + 0.5) * cell, Math.max(2, cell * 0.1), 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // Vẽ Cổng Nhập & Cổng Xuất trên bất kỳ cạnh nào trong 4 cạnh (Trên / Dưới / Trái / Phải)
    const drawGate2D = (g, label, bgCol, textCol, isAct) => {
      const wall = (g && g.wall) || 'top';
      const pos = (g && g.pos) || 0;
      ctx.save();
      ctx.fillStyle = bgCol;
      ctx.strokeStyle = isAct ? '#ffffff' : 'rgba(255,255,255,0.4)';
      ctx.lineWidth = isAct ? 2 : 1;
      ctx.font = '800 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      if (wall === 'top') {
        ctx.fillRect(ox + pos * cell, oy - 13, cell * 2, 13);
        ctx.strokeRect(ox + pos * cell, oy - 13, cell * 2, 13);
        ctx.fillStyle = textCol;
        ctx.fillText(label, ox + (pos + 1) * cell, oy - 3);
      } else if (wall === 'bottom') {
        ctx.fillRect(ox + pos * cell, oy + rows * cell, cell * 2, 13);
        ctx.strokeRect(ox + pos * cell, oy + rows * cell, cell * 2, 13);
        ctx.fillStyle = textCol;
        ctx.fillText(label, ox + (pos + 1) * cell, oy + rows * cell + 10);
      } else if (wall === 'right') {
        ctx.fillRect(ox + cols * cell, oy + pos * cell, 14, cell * 2);
        ctx.strokeRect(ox + cols * cell, oy + pos * cell, 14, cell * 2);
        ctx.translate(ox + cols * cell + 10, oy + (pos + 1) * cell);
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = textCol;
        ctx.fillText(label, 0, 0);
      } else {
        ctx.fillRect(ox - 14, oy + pos * cell, 14, cell * 2);
        ctx.strokeRect(ox - 14, oy + pos * cell, 14, cell * 2);
        ctx.translate(ox - 4, oy + (pos + 1) * cell);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = textCol;
        ctx.fillText(label, 0, 0);
      }
      ctx.restore();
    };
    drawGate2D(gates.in, '⬇ NHẬP', '#d97706', '#fef3c7', editTool === 'gate_in');
    drawGate2D(gates.out, '⬆ XUẤT', '#0d9488', '#ccfbf1', editTool === 'gate_out');

    // Vẽ các khối máy, văn phòng & kệ kho (viền cam = giấy, xanh lá = TP, xanh dương = kệ lẻ)
    const blocks = window.HTEngine.getLayoutBlocks(state);
    blocks.forEach(b => {
      const isDraggingThis = draggingBlock && draggingBlock.block.id === b.id;
      const isSel = selectedBlockId === b.id;
      const dept = state.departments[b.deptId] || { zoneColor: '#64748b' };
      let stroke = dept.zoneColor;
      let fill = 'rgba(30, 41, 59, 0.92)';
      if (b.kind === 'rack_paper') { stroke = '#f59e0b'; fill = 'rgba(120, 53, 15, 0.45)'; }
      else if (b.kind === 'rack_finished') { stroke = '#22c55e'; fill = 'rgba(6, 78, 59, 0.45)'; }
      else if (b.kind === 'rack_buffer') { stroke = '#38bdf8'; fill = 'rgba(12, 74, 110, 0.5)'; }

      ctx.save();
      if (isDraggingThis) ctx.globalAlpha = 0.3;
      const rx = ox + b.x * cell + 2, ry = oy + b.y * cell + 2;
      const rw = b.w * cell - 4, rh = b.h * cell - 4;
      ctx.fillStyle = fill;
      ctx.strokeStyle = isSel ? '#ffffff' : stroke;
      ctx.lineWidth = isSel ? 2.5 : 1.8;
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 6); ctx.fill(); ctx.stroke();

      let label = b.code;
      if (cell < 22) {
        label = label.replace('KHO-GIẤY ', 'G').replace('KHO-TP ', 'TP').replace('KỆ-LẺ ', 'L').replace('VĂN-PHÒNG', 'VP');
      }
      ctx.fillStyle = '#f8fafc';
      const fontSize = Math.max(7.5, Math.min(11, Math.floor(cell * 0.34)));
      ctx.font = `800 ${fontSize}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(label, rx + rw / 2, ry + rh / 2 + fontSize * 0.34, Math.max(12, rw - 3));
      ctx.restore();
    });

    // Bóng khối đang kéo thả (máy bị đè sẽ tự nhường chỗ khi thả tay!)
    if (draggingBlock) {
      const db = draggingBlock;
      const rx = ox + db.targetX * cell + 2, ry = oy + db.targetY * cell + 2;
      const rw = db.block.w * cell - 4, rh = db.block.h * cell - 4;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(db.block.code, rx + rw / 2, ry + rh / 2 + 4, Math.max(14, rw - 4));
    } else if (placementItem && hoverTile) {
      const rx = ox + hoverTile.x * cell + 2, ry = oy + hoverTile.y * cell + 2;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.4)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, placementItem.w * cell - 4, placementItem.h * cell - 4);
    }

    // Tiêu đề hướng dẫn trên Sơ đồ 2D (tự rút gọn trên màn hình nhỏ để không tràn viền)
    const tip = placementItem
      ? `📦 Đặt ${placementItem.code}: Chạm vào ô trống`
      : (editTool === 'walkway'
        ? (logicalW < 520 ? '🚧 Chạm/kéo vẽ lối đi vàng (đi nhanh x2)' : '🚧 Chạm/kéo để vẽ hoặc xóa lối đi vàng (đi nhanh gấp đôi)')
        : (logicalW < 520
          ? `📐 2D (${cols}×${rows} · ${state.layout.efficiency}%): Kéo máy tự nhường chỗ`
          : `📐 SƠ ĐỒ 2D (${cols}×${rows} ô · Mặt bằng ${state.layout.efficiency}%): Kéo máy tới chỗ mới, máy vướng tự nhường chỗ!`));
    ctx.save();
    ctx.font = `800 ${logicalW < 520 ? 11 : 12}px Inter, sans-serif`;
    const bw = Math.min(logicalW - 20, ctx.measureText(tip).width + 24);
    const bx = (logicalW - bw) / 2;
    const by = 12;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.96)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 28, 14); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(tip, logicalW / 2, by + 18, bw - 14);
    ctx.restore();
  }

  // ===== CÁC HÀM VẼ 2.5D ISOMETRIC SẮC NÉT =====
  function drawIsoTile(gx, gy, fill, stroke = null) {
    const p0 = isoToScreen(gx, gy, 0), p1 = isoToScreen(gx + 1, gy, 0), p2 = isoToScreen(gx + 1, gy + 1, 0), p3 = isoToScreen(gx, gy + 1, 0);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawIsoFootprint(gx, gy, gw, gh, fill, stroke, lineW = 2) {
    const p0 = isoToScreen(gx, gy, 0), p1 = isoToScreen(gx + gw, gy, 0), p2 = isoToScreen(gx + gw, gy + gh, 0), p3 = isoToScreen(gx, gy + gh, 0);
    ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW; ctx.stroke(); }
  }

  function drawIsoBox(gx, gy, gw, gh, zBase, height, topCol, leftCol, rightCol, strokeCol = null) {
    const zT = zBase + height;
    const t0 = isoToScreen(gx, gy, zT), t1 = isoToScreen(gx + gw, gy, zT), t2 = isoToScreen(gx + gw, gy + gh, zT), t3 = isoToScreen(gx, gy + gh, zT);
    const b1 = isoToScreen(gx + gw, gy, zBase), b2 = isoToScreen(gx + gw, gy + gh, zBase), b3 = isoToScreen(gx, gy + gh, zBase);

    ctx.beginPath(); ctx.moveTo(t3.x, t3.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(b3.x, b3.y); ctx.closePath();
    ctx.fillStyle = leftCol; ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.8; ctx.stroke(); }

    ctx.beginPath(); ctx.moveTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(b1.x, b1.y); ctx.closePath();
    ctx.fillStyle = rightCol; ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 0.8; ctx.stroke(); }

    ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.lineTo(t2.x, t2.y); ctx.lineTo(t3.x, t3.y); ctx.closePath();
    ctx.fillStyle = topCol; ctx.fill();
    if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawPaperRoll25D(gx, gy, z, rScale, colTop, colSide, spin = false, heightPx = 10) {
    const pBot = isoToScreen(gx, gy, z);
    const pTop = isoToScreen(gx, gy, z + heightPx);
    const rx = 8.5 * rScale * cam.zoom;
    const ry = 4.5 * rScale * cam.zoom;

    ctx.fillStyle = colSide;
    ctx.beginPath();
    ctx.ellipse(pBot.x, pBot.y, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(pTop.x - rx, pTop.y);
    ctx.ellipse(pTop.x, pTop.y, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = colTop;
    ctx.beginPath();
    ctx.ellipse(pTop.x, pTop.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(pTop.x, pTop.y, rx * 0.28, ry * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (spin) {
      const ang = animTime * 6.5;
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pTop.x + Math.cos(ang) * rx * 0.85, pTop.y + Math.sin(ang) * ry * 0.85);
      ctx.stroke();
    }
  }

  // Thùng carton vàng thành phẩm chuẩn nhận diện v5.3
  function drawCrate25D(gx, gy, gw, gh, z, h = 6.5) {
    drawIsoBox(gx, gy, gw, gh, z, h, '#fde047', '#d97706', '#92400e', '#fef9c3');
    const a = isoToScreen(gx + gw * 0.15, gy + gh * 0.5, z + h + 0.3);
    const b = isoToScreen(gx + gw * 0.85, gy + gh * 0.5, z + h + 0.3);
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.75)';
    ctx.lineWidth = Math.max(1, 1.5 * cam.zoom);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  function drawVehicle25D(v, idx, gates, cols, rows) {
    const { vx, vy, w, h, wall } = getVehicleGridRect(v, idx, gates, cols, rows);
    const isSel = selectedVehicleId === v.id;
    const isMoving = v.state === 'arriving' || v.state === 'leaving';
    const bounce = isMoving ? Math.abs(Math.sin(animTime * 14 + idx)) * 1.1 : 0;
    const isVert = (wall === 'top' || wall === 'bottom');

    drawIsoFootprint(vx + 0.1, vy + 0.1, w, h, 'rgba(0,0,0,0.45)', isSel ? '#38bdf8' : null);

    const wheelOffsets = isVert
      ? [[0.2, 0.35], [0.2, h - 0.35], [w - 0.2, 0.35], [w - 0.2, h - 0.35]]
      : [[0.35, 0.2], [w - 0.35, 0.2], [0.35, h - 0.2], [w - 0.35, h - 0.2]];
    ctx.fillStyle = '#090e1a';
    wheelOffsets.forEach(([ox, oy]) => {
      const wp = isoToScreen(vx + ox, vy + oy, 2);
      ctx.beginPath(); ctx.ellipse(wp.x, wp.y, 4 * cam.zoom, 2.5 * cam.zoom, 0, 0, Math.PI * 2); ctx.fill();
    });

    const isIn = v.kind === 'in';
    const bedCol = isIn ? ['#d97706', '#b45309', '#78350f', '#fde68a'] : ['#0f766e', '#115e59', '#042f2e', '#5eead4'];
    const cabCol = isIn ? ['#e2e8f0', '#94a3b8', '#475569', '#f8fafc'] : ['#5eead4', '#14b8a6', '#0f766e', '#ccfbf1'];

    if (isVert) {
      const cabAtTop = (wall === 'top');
      const bedY = cabAtTop ? vy + 0.58 : vy;
      const cabY = cabAtTop ? vy : vy + h - 0.62;
      drawIsoBox(vx, bedY, w, h - 0.58, 3 + bounce, 6, bedCol[0], bedCol[1], bedCol[2], bedCol[3]);
      if (isIn) {
        const rolls = Math.min(3, Math.max(0, v.loadedOnTruck !== undefined ? v.loadedOnTruck : 2));
        for (let r = 0; r < rolls; r++) {
          drawPaperRoll25D(vx + 0.35 + (r % 2) * 0.72, bedY + 0.32 + Math.floor(r / 2) * 0.52, 9 + bounce, 0.65, '#ffffff', '#cbd5e1', false, 8);
        }
      } else {
        const crates = Math.min(4, Math.max(0, v.loadedOnTruck !== undefined ? v.loadedOnTruck : 2));
        for (let c = 0; c < crates; c++) {
          drawCrate25D(vx + 0.14 + (c % 2) * 0.58, bedY + 0.12 + Math.floor(c / 2) * 0.52, 0.48, 0.48, 9 + bounce, 6.5);
        }
      }
      drawIsoBox(vx + 0.08, cabY, w - 0.16, 0.62, 3 + bounce, 15, cabCol[0], cabCol[1], cabCol[2], cabCol[3]);
      drawIsoBox(vx + 0.18, cabY + (cabAtTop ? 0.05 : 0.32), w - 0.36, 0.25, 11 + bounce, 5, '#38bdf8', '#0284c7', '#0369a1');
    } else {
      const cabAtLeft = (wall === 'left');
      const bedX = cabAtLeft ? vx + 0.6 : vx;
      const cabX = cabAtLeft ? vx : vx + w - 0.64;
      drawIsoBox(bedX, vy, w - 0.6, h, 3 + bounce, 6, bedCol[0], bedCol[1], bedCol[2], bedCol[3]);
      if (isIn) {
        const rolls = Math.min(3, Math.max(0, v.loadedOnTruck !== undefined ? v.loadedOnTruck : 2));
        for (let r = 0; r < rolls; r++) {
          drawPaperRoll25D(bedX + 0.34 + Math.floor(r / 2) * 0.52, vy + 0.35 + (r % 2) * 0.72, 9 + bounce, 0.65, '#ffffff', '#cbd5e1', false, 8);
        }
      } else {
        const crates = Math.min(4, Math.max(0, v.loadedOnTruck !== undefined ? v.loadedOnTruck : 2));
        for (let c = 0; c < crates; c++) {
          drawCrate25D(bedX + 0.1 + (c % 2) * 0.54, vy + 0.14 + Math.floor(c / 2) * 0.58, 0.48, 0.48, 9 + bounce, 6.5);
        }
      }
      drawIsoBox(cabX, vy + 0.08, 0.64, h - 0.16, 3 + bounce, 15, cabCol[0], cabCol[1], cabCol[2], cabCol[3]);
      drawIsoBox(cabX + (cabAtLeft ? 0.06 : 0.33), vy + 0.18, 0.25, h - 0.36, 11 + bounce, 5, '#e0f2fe', '#38bdf8', '#0284c7');
    }

    if (isMoving) {
      for (let p = 0; p < 2; p++) {
        const t = (animTime * 1.8 + p * 0.5) % 1;
        const puffX = isVert ? vx + 0.2 : vx + 0.5 + t * 0.6;
        const puffY = isVert ? vy + 0.3 - t * 0.6 : vy + 0.2;
        const sp = isoToScreen(puffX, puffY, 16 + t * 14);
        ctx.fillStyle = `rgba(203, 213, 225, ${(1 - t) * 0.42})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, (3 + t * 5) * cam.zoom, 0, Math.PI * 2); ctx.fill();
      }
    }

    const lp = isoToScreen(vx + w / 2, vy + h / 2, 27 + bounce);
    const txt = v.waitingSpace
      ? '⏳ Kho giấy đầy!'
      : (v.state === 'queued'
        ? '⏳ Xếp hàng'
        : (v.state === 'loading'
          ? (v.kind === 'in' ? `⬇ Dỡ ${v.cargoText}` : `⬆ Bốc ${v.cargoText}`)
          : (v.state === 'leaving' ? `🚚 Đi giao!` : `🚚 ${v.label}`)));
    ctx.save();
    ctx.font = `700 ${Math.max(8, Math.round(9.2 * cam.zoom))}px Inter, sans-serif`;
    const tw = Math.min(185, ctx.measureText(txt).width + 12);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = v.waitingSpace ? '#ef4444' : (v.kind === 'in' ? '#f59e0b' : '#2dd4bf');
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(lp.x - tw / 2, lp.y - 11, tw, 17, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = v.waitingSpace ? '#fca5a5' : '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(txt.length > 26 ? txt.slice(0, 25) + '…' : txt, lp.x, lp.y + 1);
    ctx.restore();
  }

  function drawGateRoad25D(g, cols, rows) {
    const wall = (g && g.wall) || 'top';
    const pos = (g && g.pos) || 0;
    let rx, ry, rw, rh, a, b;
    if (wall === 'top') {
      rx = pos - 0.35; ry = -5.2; rw = 2.7; rh = 5.2;
      a = isoToScreen(pos + 1, -4.9, 0); b = isoToScreen(pos + 1, -0.2, 0);
    } else if (wall === 'bottom') {
      rx = pos - 0.35; ry = rows; rw = 2.7; rh = 5.2;
      a = isoToScreen(pos + 1, rows + 0.2, 0); b = isoToScreen(pos + 1, rows + 4.9, 0);
    } else if (wall === 'right') {
      rx = cols; ry = pos - 0.35; rw = 5.2; rh = 2.7;
      a = isoToScreen(cols + 0.2, pos + 1, 0); b = isoToScreen(cols + 4.9, pos + 1, 0);
    } else {
      rx = -5.2; ry = pos - 0.35; rw = 5.2; rh = 2.7;
      a = isoToScreen(-4.9, pos + 1, 0); b = isoToScreen(-0.2, pos + 1, 0);
    }
    drawIsoFootprint(rx, ry, rw, rh, '#1b2232', '#334155', 1.2);
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.32)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
  }

  function drawGateFrame25D(gKey, g, cols, rows, isOpen) {
    const wall = (g && g.wall) || (gKey === 'in' ? 'top' : 'left');
    const pos = (g && g.pos) || 0;
    const isIn = gKey === 'in';
    const isSel = selectedGateKey === gKey;
    const borderCol = isSel ? '#ffffff' : (isIn ? '#f59e0b' : '#22c55e');
    const fillOpen = isIn ? '#2e1a05' : '#042f2e';
    const shutterCol = isIn ? '#92400e' : '#14532d';
    const lblCol = isIn ? '#fcd34d' : '#86efac';
    const lblText = isIn ? '⬇ CỔNG NHẬP GIẤY' : '⬆ CỔNG XUẤT HÀNG';
    const isBackWall = (wall === 'top' || wall === 'left');
    const gateH = isBackWall ? 34 : 18;
    const gShutter = isOpen ? 6 : (gateH - 3);

    let p0, p1;
    if (wall === 'top') { p0 = { x: pos, y: 0 }; p1 = { x: pos + 2, y: 0 }; }
    else if (wall === 'bottom') { p0 = { x: pos, y: rows }; p1 = { x: pos + 2, y: rows }; }
    else if (wall === 'right') { p0 = { x: cols, y: pos }; p1 = { x: cols, y: pos + 2 }; }
    else { p0 = { x: 0, y: pos }; p1 = { x: 0, y: pos + 2 }; }

    const s0 = isoToScreen(p0.x, p0.y, 0), s1 = isoToScreen(p1.x, p1.y, 0);
    const s1t = isoToScreen(p1.x, p1.y, gateH), s0t = isoToScreen(p0.x, p0.y, gateH);
    ctx.save();
    if (!isBackWall) ctx.globalAlpha = 0.78;
    ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.lineTo(s1t.x, s1t.y); ctx.lineTo(s0t.x, s0t.y); ctx.closePath();
    ctx.fillStyle = isOpen ? fillOpen : '#090d16'; ctx.fill();
    ctx.strokeStyle = borderCol; ctx.lineWidth = isSel ? 2.8 : 2; ctx.stroke();

    if (isBackWall) {
      const s0b = isoToScreen(p0.x, p0.y, gateH - gShutter), s1b = isoToScreen(p1.x, p1.y, gateH - gShutter);
      ctx.beginPath(); ctx.moveTo(s0b.x, s0b.y); ctx.lineTo(s1b.x, s1b.y); ctx.lineTo(s1t.x, s1t.y); ctx.lineTo(s0t.x, s0t.y); ctx.closePath();
      ctx.fillStyle = shutterCol; ctx.fill();
    }
    ctx.restore();

    if (!isOpen) {
      const lbl = getGateIsoCenter(g, cols, rows, gateH + 5);
      ctx.save();
      ctx.fillStyle = lblCol;
      ctx.font = `800 ${Math.max(8, Math.round(9.2 * cam.zoom))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(lblText, lbl.x, lbl.y);
      ctx.restore();
    }
  }

  function drawFactoryShellAndGates(state) {
    const cols = state.layout.cols;
    const rows = state.layout.rows;
    const gates = state.layout.gates || { in: { wall: 'top', pos: 4 }, out: { wall: 'left', pos: 8 } };

    // Vẽ đường nhựa cho cả 2 cổng (hỗ trợ cả 4 cạnh!)
    drawGateRoad25D(gates.in, cols, rows);
    drawGateRoad25D(gates.out, cols, rows);

    // Xe ở tường sau (top/left) vẽ trước nền xưởng để tạo chiều sâu tự nhiên
    (state.vehicles || []).forEach((v, idx) => {
      const g = v.kind === 'in' ? gates.in : gates.out;
      if (!g || g.wall === 'top' || g.wall === 'left') drawVehicle25D(v, idx, gates, cols, rows);
    });

    drawIsoBox(0, 0, cols, rows, -10, 10, '#162033', '#0f172a', '#090e1a', '#26344d');

    const wallH = 44;
    const w0 = isoToScreen(0, 0, 0), w1 = isoToScreen(cols, 0, 0), w1t = isoToScreen(cols, 0, wallH), w0t = isoToScreen(0, 0, wallH);
    ctx.beginPath(); ctx.moveTo(w0.x, w0.y); ctx.lineTo(w1.x, w1.y); ctx.lineTo(w1t.x, w1t.y); ctx.lineTo(w0t.x, w0t.y); ctx.closePath();
    ctx.fillStyle = '#131d31'; ctx.fill(); ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.2; ctx.stroke();

    const w2 = isoToScreen(0, rows, 0), w2t = isoToScreen(0, rows, wallH);
    ctx.beginPath(); ctx.moveTo(w0.x, w0.y); ctx.lineTo(w2.x, w2.y); ctx.lineTo(w2t.x, w2t.y); ctx.lineTo(w0t.x, w0t.y); ctx.closePath();
    ctx.fillStyle = '#0f172a'; ctx.fill(); ctx.strokeStyle = '#334155'; ctx.stroke();

    const inOpen = (state.vehicles || []).some(v => v.kind === 'in' && (v.state === 'arriving' || v.state === 'loading'));
    const outOpen = (state.vehicles || []).some(v => v.kind === 'out' && (v.state === 'arriving' || v.state === 'loading'));
    drawGateFrame25D('in', gates.in, cols, rows, inOpen);
    drawGateFrame25D('out', gates.out, cols, rows, outOpen);

    // Biển tên xưởng + Cấp xưởng trên tường
    const cn = window.HTEngine.getCustomNames ? window.HTEngine.getCustomNames() : {};
    const lvlName = window.HTEngine.getLevelSpec(state.level).name.toUpperCase();
    const factorySign = (cn.factoryName && cn.factoryName.trim())
      ? `${cn.factoryName.trim().toUpperCase()} · CẤP ${state.level}`
      : `CẤP ${state.level}: ${lvlName} · PRINTMASTER 2.5D`;
    const signP = isoToScreen(cols * 0.68, 0, wallH * 0.65);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.font = `800 ${Math.max(8.5, Math.round(10.5 * cam.zoom))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(factorySign, signP.x, signP.y);

    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const checker = (x + y) % 2 === 0 ? 'rgba(30, 41, 59, 0.48)' : 'rgba(15, 23, 42, 0.48)';
        drawIsoTile(x, y, checker, 'rgba(51, 65, 85, 0.24)');
      }
    }

    // Xe ở tường trước (bottom/right) vẽ sau nền xưởng để nổi rõ phía trước!
    (state.vehicles || []).forEach((v, idx) => {
      const g = v.kind === 'in' ? gates.in : gates.out;
      if (g && (g.wall === 'bottom' || g.wall === 'right')) drawVehicle25D(v, idx, gates, cols, rows);
    });
  }

  function drawWalkways(state) {
    (state.layout.walkways || []).forEach(key => {
      const [x, y] = key.split(',').map(Number);
      if (x >= state.layout.cols || y >= state.layout.rows) return;
      drawIsoTile(x, y, 'rgba(30, 41, 59, 0.92)', 'rgba(245, 158, 11, 0.58)');
      const c = isoToScreen(x + 0.5, y + 0.5, 0);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(1.4, 2 * cam.zoom), 0, Math.PI * 2); ctx.fill();
    });
  }

  // Vẽ các kiện hàng/cuộn giấy rời trên sàn 2.5D (cạnh máy & hàng tràn lối đi — chạm xem được ngay!)
  function drawCargoItem25D(c) {
    const isSel = selectedCargoId === c.id;
    const z = cam.zoom;
    if (isSel) {
      const p = isoToScreen(c.gx, c.gy, 0);
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 13 * z, 6.5 * z, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (c.kind === 'overflow_box') {
      drawCrate25D(c.gx - 0.28, c.gy - 0.28, 0.56, 0.56, 0, 7.5);
      const p = isoToScreen(c.gx, c.gy, 13);
      ctx.fillStyle = '#fca5a5';
      ctx.font = `800 ${Math.max(8, Math.round(8.5 * z))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ Chật kho', p.x, p.y);
    } else if (c.kind === 'wip_pallet' || c.kind === 'wip_active') {
      // Pallet gỗ + chồng giấy bán thành phẩm cạnh máy
      drawIsoBox(c.gx - 0.26, c.gy - 0.26, 0.52, 0.52, 0, 2, '#92400e', '#78350f', '#451a03');
      const topCol = c.onTimeStatus === 'late' ? '#fecaca' : (c.onTimeStatus === 'risk' ? '#fef08a' : '#f8fafc');
      drawIsoBox(c.gx - 0.22, c.gy - 0.22, 0.44, 0.44, 2, c.kind === 'wip_pallet' ? 6 : 4, topCol, '#cbd5e1', '#94a3b8');
    }
  }

  function drawBlock25D(b, state) {
    const dept = state.departments[b.deptId] || { zoneColor: '#94a3b8' };
    const mach = b.machine;
    const isSelected = selectedBlockId === b.id;
    const isHovered = hoveredBlockId === b.id;
    const isBroken = mach && mach.status === 'broken';
    const isWaitRep = mach && mach.status === 'waiting_report';
    const isBlockedOut = mach && mach.status === 'blocked_out';
    const isSetup = mach && mach.status === 'setup';
    const isCleaning = mach && mach.status === 'cleaning';
    const isBoosted = mach && mach.boostLeft > 0;
    const isPlayerStation = mach && state.role === 'operator' && state.operatorMachineId === mach.id;
    const isRunning = mach ? mach.status === 'running' : false;

    drawIsoFootprint(b.x + 0.14, b.y + 0.14, b.w, b.h, 'rgba(0, 0, 0, 0.34)', null);

    // Chuẩn nhận diện v5.3: Ô kho viền cam = giấy, viền xanh lá = thành phẩm, viền xanh dương = kệ lẻ!
    let borderCol = dept.zoneColor;
    if (b.kind === 'rack_paper') borderCol = '#f59e0b';
    else if (b.kind === 'rack_finished') borderCol = '#22c55e';
    else if (b.kind === 'rack_buffer') borderCol = '#38bdf8';
    else if (isBroken) borderCol = '#ef4444';
    else if (isBlockedOut || isWaitRep) borderCol = '#fbbf24';
    else if (isSelected || isPlayerStation) borderCol = '#38bdf8';
    else if (isRunning) borderCol = '#22c55e';

    const padColor = isSelected
      ? 'rgba(56, 189, 248, 0.34)'
      : (isPlayerStation ? 'rgba(14, 165, 233, 0.24)' : (isBoosted ? 'rgba(251, 191, 36, 0.22)' : (isHovered ? 'rgba(148, 163, 184, 0.2)' : 'rgba(15, 23, 42, 0.56)')));
    drawIsoFootprint(b.x, b.y, b.w, b.h, padColor, borderCol, (b.rack || isSelected || isPlayerStation) ? 2.4 : 1.8);

    const pad = 0.12;
    const bx = b.x + pad, by = b.y + pad, bw = b.w - pad * 2, bh = b.h - pad * 2;
    const horiz = bw >= bh;
    let rackFillBadge = '';

    if (b.kind === 'office') {
      // VĂN PHÒNG KÍNH TRONG SUỐT (Tầng 1: sàn sáng, vách kính hậu & 3 bàn Thiết kế · Kế toán · Quản lý)
      drawIsoFootprint(bx, by, bw, bh, 'rgba(226, 232, 240, 0.22)', '#38bdf8', 1.8);
      // Vách lưng kính mảnh (phía sau, không che nhân vật bên trong)
      const gh = 26;
      const p00 = isoToScreen(bx, by, 0), p10 = isoToScreen(bx + bw, by, 0), p01 = isoToScreen(bx, by + bh, 0);
      const p00t = isoToScreen(bx, by, gh), p10t = isoToScreen(bx + bw, by, gh), p01t = isoToScreen(bx, by + bh, gh);
      ctx.save();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.15)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p10t.x, p10t.y); ctx.lineTo(p00t.x, p00t.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p00.x, p00.y); ctx.lineTo(p01.x, p01.y); ctx.lineTo(p01t.x, p01t.y); ctx.lineTo(p00t.x, p00t.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();

      // 3 Bàn làm việc: Thiết kế (tím) · Kế toán (xanh ngọc) · Quản lý (xanh dương)
      const hasDesignWork = (state.incomingOrders && state.incomingOrders.length > 0) || (state.activeOrders && state.activeOrders.length > 0);
      const hasAccWork = (state.pendingReceivables && state.pendingReceivables.length > 0) || (state.dailyStats && state.dailyStats.ordersCompleted > 0);
      const blink = Math.sin(animTime * 5) > 0;
      const desks = [
        { key: 'Thiết kế', frac: 0.20, monCol: hasDesignWork && blink ? '#e879f9' : '#a855f7', topCol: '#cbd5e1' },
        { key: 'Kế toán', frac: 0.50, monCol: hasAccWork && blink ? '#34d399' : '#10b981', topCol: '#cbd5e1' },
        { key: 'Quản lý', frac: 0.80, monCol: blink ? '#38bdf8' : '#0ea5e9', topCol: '#e2e8f0' }
      ];
      desks.forEach(dk => {
        const dx = horiz ? bx + bw * dk.frac - 0.26 : bx + Math.min(0.45, bw * 0.28);
        const dy = horiz ? by + Math.min(0.48, bh * 0.34) : by + bh * dk.frac - 0.26;
        const dw = horiz ? Math.min(0.56, bw * 0.24) : Math.min(0.48, bw * 0.34);
        const dh = horiz ? Math.min(0.44, bh * 0.28) : Math.min(0.56, bh * 0.24);
        drawIsoBox(dx, dy, dw, dh, 0, 5.5, dk.topCol, '#94a3b8', '#475569', '#f8fafc');
        // Màn hình máy tính phát sáng khi có việc
        drawIsoBox(dx + dw * 0.22, dy + dh * 0.15, dw * 0.55, dh * 0.22, 5.5, 4.5, dk.monCol, '#1e293b', '#0f172a', dk.monCol);
        if (cam.zoom >= 0.88) {
          const lp = isoToScreen(dx + dw / 2, dy + dh + 0.12, 11);
          ctx.save();
          ctx.font = `700 ${Math.max(7.5, Math.round(8.2 * cam.zoom))}px Inter, sans-serif`;
          ctx.fillStyle = dk.monCol;
          ctx.textAlign = 'center';
          ctx.fillText(dk.key, lp.x, lp.y);
          ctx.restore();
        }
      });
    } else if (b.kind === 'rack_paper') {
      // Ô KHO GIẤY VIỀN CAM: cuộn tròn trên từng tầng kệ (1..3)
      const racks = Math.max(1, Math.min(3, state.rackLevel || 1));
      const cap = (b.rack && b.rack.capacityCrates) || (2 * racks);
      const cur = (b.rack && b.rack.storedCrates) || 0;
      rackFillBadge = `${cur}/${cap}`;
      for (let lv = 0; lv < racks; lv++) {
        const zShelf = lv * 10;
        drawIsoBox(bx, by, bw, bh, zShelf, 2.6, '#78350f', '#451a03', '#271001', '#f59e0b');
        const rollsOnTier = Math.max(0, Math.min(2, cur - lv * 2));
        for (let i = 0; i < rollsOnTier; i++) {
          const rx = horiz ? bx + 0.42 + i * 0.85 : bx + bw / 2;
          const ry = horiz ? by + bh / 2 : by + 0.42 + i * 0.85;
          drawPaperRoll25D(rx, ry, zShelf + 2.6, 0.76, i % 2 === 0 ? '#ffffff' : '#fef9c3', '#cbd5e1', false, 7.2);
        }
      }
    } else if (b.kind === 'rack_finished') {
      // Ô KHO THÀNH PHẨM VIỀN XANH LÁ: thùng carton vàng xếp tầng
      drawIsoBox(bx, by, bw, bh, 0, 3.5, '#14532d', '#064e3b', '#022c22', '#22c55e');
      const cap = (b.rack && b.rack.capacityCrates) || 8;
      const crates = Math.min(8, Math.max(0, (b.rack && b.rack.storedCrates) || 0));
      rackFillBadge = `${crates}/${cap}`;
      for (let i = 0; i < crates; i++) {
        const layer = Math.floor(i / 4);
        const slot = i % 4;
        const cx = bx + 0.08 + (slot % 2) * (bw * 0.48);
        const cy = by + 0.08 + Math.floor(slot / 2) * (bh * 0.46);
        drawCrate25D(cx, cy, Math.max(0.32, bw * 0.42), Math.max(0.32, bh * 0.42), 3.5 + layer * 7.2, 6.6);
      }
    } else if (b.kind === 'rack_buffer') {
      // KỆ LẺ VIỀN XANH DƯƠNG
      drawIsoBox(bx, by, bw, bh, 0, 3.5, '#0c4a6e', '#075985', '#082f49', '#38bdf8');
      drawIsoBox(bx + 0.12, by + 0.12, bw - 0.24, bh - 0.24, 3.5, 5, '#e0f2fe', '#bae6fd', '#7dd3fc');
    } else if (b.kind === 'ctp_plate') {
      // MÁY GHI BẢN KẼM CTP (Mở ở Cấp 2)
      drawIsoBox(bx, by, bw, bh, 0, 14, '#334155', '#1e293b', '#0f172a', '#60a5fa');
      drawIsoBox(bx + 0.18, by + 0.18, bw - 0.36, bh - 0.36, 14, 4, '#93c5fd', '#3b82f6', '#1d4ed8');
      if (isRunning) {
        const lx = bx + 0.2 + ((Math.sin(animTime * 8) + 1) * 0.5) * (bw - 0.4);
        drawIsoBox(lx, by + 0.18, 0.12, bh - 0.36, 18.2, 1.5, '#f472b6', '#ec4899', '#be185d');
      }
    } else if (b.kind === 'trimmer') {
      // MÁY CẮT XÉN THÀNH PHẨM
      drawIsoBox(bx, by, bw, bh, 0, 11, '#475569', '#334155', '#1e293b', '#fb923c');
      drawIsoBox(bx + 0.15, by + 0.15, bw - 0.3, bh - 0.3, 11, 4, '#f8fafc', '#e2e8f0', '#cbd5e1');
      const knifeZ = isRunning ? 14 + Math.abs(Math.sin(animTime * 9)) * 6 : 17;
      drawIsoBox(bx + 0.15, by + bh * 0.45, bw - 0.3, 0.18, knifeZ, 7, '#f97316', '#ea580c', '#9a3412');
    } else if (b.kind === 'cutter') {
      drawIsoBox(bx, by, bw, bh, 0, 10, '#475569', '#334155', '#1e293b', '#94a3b8');
      drawPaperRoll25D(bx + 0.42, by + bh / 2, 10, 0.92, '#ffffff', '#cbd5e1', isRunning);
      drawIsoBox(bx + bw * 0.36, by + 0.16, bw * 0.56, bh - 0.32, 10, 4.5, '#f8fafc', '#e2e8f0', '#cbd5e1');
      if (isRunning) {
        const t = (animTime * 2.2) % 1;
        drawIsoBox(bx + bw * (0.48 + t * 0.3), by + 0.24, 0.36, bh - 0.48, 14.8, 1.5, '#ffffff', '#bae6fd', '#7dd3fc');
      }
      const bladeZ = isRunning ? 14.5 + Math.abs(Math.sin(animTime * 10)) * 7.5 : 17.5;
      drawIsoBox(bx + bw * 0.56, by + 0.08, 0.22, bh - 0.16, bladeZ, 8, '#facc15', '#d97706', '#92400e');
    } else if (b.kind === 'offset_4c') {
      drawIsoBox(bx, by, bw, bh, 0, 10, '#334155', '#1e293b', '#0f172a', '#64748b');
      const inH = isRunning ? 9 - ((animTime * 1.4) % 2.2) : 9;
      drawIsoBox(bx + 0.08, by + 0.2, horiz ? 0.5 : bw - 0.4, horiz ? bh - 0.4 : 0.5, 10, inH, '#ffffff', '#e2e8f0', '#cbd5e1');
      const cmyk = [
        ['#22d3ee', '#06b6d4', '#0e7490'], ['#f472b6', '#ec4899', '#be185d'],
        ['#facc15', '#eab308', '#a16207'], ['#64748b', '#334155', '#0f172a']
      ];
      cmyk.forEach((cols, ci) => {
        const pulse = isRunning ? Math.sin(animTime * 10 + ci * 1.2) * 2.6 : 0;
        if (horiz) {
          const ux = bx + 0.65 + ci * ((bw - 1.35) / 4);
          drawIsoBox(ux, by + 0.16, (bw - 1.55) / 4, bh - 0.32, 10, 21 + pulse, cols[0], cols[1], cols[2], '#e2e8f0');
        } else {
          const uy = by + 0.65 + ci * ((bh - 1.35) / 4);
          drawIsoBox(bx + 0.16, uy, bw - 0.32, (bh - 1.55) / 4, 10, 21 + pulse, cols[0], cols[1], cols[2], '#e2e8f0');
        }
      });
      const outStack = isRunning ? 6 + ((animTime * 1.8) % 6.5) : 8;
      if (horiz) {
        drawIsoBox(bx + bw - 0.62, by + 0.22, 0.52, bh - 0.44, 10, outStack, '#fef9c3', '#e2e8f0', '#94a3b8');
        if (isRunning) {
          const st = (animTime * 3.4) % 1;
          drawIsoBox(bx + bw - 0.95 + st * 0.38, by + 0.26, 0.34, bh - 0.52, 10 + outStack + 2.5 - st * 2.2, 1, '#ffffff', '#f472b6', '#38bdf8');
        }
      } else {
        drawIsoBox(bx + 0.22, by + bh - 0.62, bw - 0.44, 0.52, 10, outStack, '#fef9c3', '#e2e8f0', '#94a3b8');
      }
    } else if (b.kind === 'offset_2c') {
      drawIsoBox(bx, by, bw, bh, 0, 10, '#334155', '#1e293b', '#0f172a', '#64748b');
      drawIsoBox(bx + 0.1, by + 0.2, 0.45, bh - 0.4, 10, 8, '#ffffff', '#e2e8f0', '#cbd5e1');
      const cols2 = [['#60a5fa', '#2563eb', '#1d4ed8'], ['#64748b', '#334155', '#0f172a']];
      cols2.forEach((cols, ci) => {
        const pulse = isRunning ? Math.sin(animTime * 9 + ci * 1.4) * 2.4 : 0;
        if (horiz) drawIsoBox(bx + 0.65 + ci * ((bw - 1.15) / 2), by + 0.18, (bw - 1.4) / 2, bh - 0.36, 10, 18 + pulse, cols[0], cols[1], cols[2], '#cbd5e1');
        else drawIsoBox(bx + 0.18, by + 0.65 + ci * ((bh - 1.15) / 2), bw - 0.36, (bh - 1.4) / 2, 10, 18 + pulse, cols[0], cols[1], cols[2], '#cbd5e1');
      });
    } else if (b.kind === 'digital_c5200s') {
      drawIsoBox(bx, by, bw, bh, 0, 17, '#e2e8f0', '#94a3b8', '#64748b', '#38bdf8');
      drawIsoBox(bx + 0.15, by + 0.15, bw * 0.55, bh - 0.3, 17, 5, isRunning ? '#22d3ee' : '#334155', '#0284c7', '#0369a1');
      if (isRunning) {
        const scan = (Math.sin(animTime * 7) + 1) * 0.5;
        drawIsoBox(bx + 0.18 + scan * (bw * 0.44), by + 0.18, 0.12, bh - 0.36, 22.2, 1.5, '#67e8f9', '#22d3ee', '#06b6d4');
      }
      drawIsoBox(bx + bw - 0.5, by + 0.2, 0.38, 0.45, 17, 9, '#38bdf8', '#0284c7', '#0f172a');
    } else if (b.kind === 'auto_line') {
      drawIsoBox(bx, by, bw, bh, 0, 12, '#10b981', '#059669', '#047857', '#6ee7b7');
      drawPaperRoll25D(bx + 0.38, by + bh / 2, 12, 0.78, '#ffffff', '#cbd5e1', isRunning);
      for (let i = 0; i < 5; i++) {
        const t = isRunning ? ((animTime * 1.15 + i * 0.2) % 1) : (i * 0.2);
        const vx = horiz ? bx + 0.65 + t * (bw - 1.15) : bx + bw / 2 - 0.18;
        const vy = horiz ? by + bh / 2 - 0.18 : by + 0.65 + t * (bh - 1.15);
        drawIsoBox(vx, vy, 0.32, 0.32, 12, 5, '#ffffff', '#bae6fd', '#38bdf8');
      }
      const headZ = isRunning ? 12 + Math.abs(Math.sin(animTime * 8)) * 3 : 12;
      drawIsoBox(horiz ? bx + bw - 0.5 : bx + 0.2, horiz ? by + 0.15 : by + bh - 0.5, horiz ? 0.42 : bw - 0.4, horiz ? bh - 0.3 : 0.42, headZ, 11, '#34d399', '#059669', '#065f46');
    } else if (b.kind === 'laminator') {
      drawIsoBox(bx, by, bw, bh, 0, 12, '#8b5cf6', '#6d28d9', '#4c1d95', '#ddd6fe');
      drawPaperRoll25D(bx + bw / 2, by + bh / 2, 12, 0.85, '#e0f2fe', '#7dd3fc', isRunning);
    } else if (b.kind === 'diecut') {
      drawIsoBox(bx, by, bw, bh, 0, 13, '#f59e0b', '#b45309', '#78350f', '#fde68a');
      const pressZ = isRunning ? 13 + Math.abs(Math.sin(animTime * 7)) * 6 : 16;
      drawIsoBox(bx + 0.25, by + 0.25, bw - 0.5, bh - 0.5, pressZ, 7, '#fef08a', '#eab308', '#a16207');
    } else if (b.kind === 'sew' || b.kind === 'spiral') {
      const topC = b.kind === 'sew' ? '#f43f5e' : '#06b6d4';
      const leftC = b.kind === 'sew' ? '#be123c' : '#0e7490';
      drawIsoBox(bx, by, bw, bh, 0, 13, topC, leftC, '#1e293b', '#f8fafc');
      const stitch = isRunning ? Math.abs(Math.sin(animTime * 9)) * 2.5 : 0;
      drawIsoBox(bx + 0.3, by + 0.3, bw - 0.6, bh - 0.6, 13 + stitch, 7, '#ffffff', '#e2e8f0', '#94a3b8');
    } else if (b.kind === 'manual_finish') {
      drawIsoBox(bx, by, bw, bh, 0, 11, '#fb923c', '#ea580c', '#c2410c', '#fed7aa');
      const lift = isRunning ? Math.abs(Math.sin(animTime * 6)) * 4 : 0;
      drawIsoBox(bx + 0.22, by + 0.22, 0.62, 0.62, 11, 8 + lift, '#fef3c7', '#fde68a', '#f59e0b');
      drawIsoBox(bx + bw - 0.72, by + 0.25, 0.5, 0.5, 11, 6, '#ffffff', '#cbd5e1', '#94a3b8');
    } else if (b.kind === 'packing') {
      drawIsoBox(bx, by, bw, bh, 0, 6, '#334155', '#1e293b', '#0f172a', '#22c55e');
      drawCrate25D(bx + 0.2, by + 0.25, 0.55, 0.55, 6, 8);
      if (isRunning) {
        const shift = Math.sin(animTime * 4) * 0.15;
        drawCrate25D(bx + bw - 0.75 + shift, by + 0.25, 0.52, 0.52, 6, 8);
      }
    }

    // Khói cảnh báo khi máy mòn < 35% / hỏng / quá bẩn (> 65%)
    if (mach && (isBroken || mach.health < 35 || (mach.dirtiness || 0) > 65)) {
      for (let s = 0; s < 3; s++) {
        const t = (animTime * 1.1 + s * 0.33) % 1;
        const sp = isoToScreen(b.x + b.w / 2 + Math.sin(animTime * 3 + s) * 0.15, b.y + b.h / 2, b.height3d + 4 + t * 24);
        ctx.fillStyle = isBroken ? `rgba(239, 68, 68, ${(1 - t) * 0.55})` : `rgba(148, 163, 184, ${(1 - t) * 0.45})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, (3.5 + t * 6.5) * cam.zoom, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Nhãn chấm màu trạng thái trên máy (máy có chuyện hiện rõ chữ cảnh báo!)
    const topCenter = isoToScreen(b.x + b.w / 2, b.y + b.h / 2, b.height3d + 10);
    ctx.save();
    const tierStars = (mach && (mach.tier || 1) > 1) ? '★'.repeat(mach.tier - 1) : '';
    const hasTrouble = isBroken || isWaitRep || isBlockedOut || (mach && (mach.assignedWorkers || 0) === 0);
    const isImportant = isRunning || isSetup || isCleaning || hasTrouble || isSelected || isPlayerStation || !!rackFillBadge;
    const compactMode = cam.zoom < 0.85 && !isImportant;

    let labelText = `${b.code}${tierStars}`;
    if (isBroken) labelText = `${b.code} · ⚠ HỎNG`;
    else if (isWaitRep) labelText = `${b.code} · ⏳ CHỜ SỔ`;
    else if (isBlockedOut) labelText = `${b.code} · 📦 ĐẦY HÀNG`;
    else if (isCleaning) labelText = `${b.code} · 🧽 ĐANG LAU`;
    else if (isSetup) labelText = `${b.code} · 🔧 CANH MÁY`;
    else if (mach && (mach.assignedWorkers || 0) === 0) labelText = `${b.code} · 👷 0 NGƯỜI`;
    else if (rackFillBadge) labelText = `${b.code} · ${rackFillBadge}`;
    else if (isRunning && mach.stagePct > 0) labelText = `${b.code}${tierStars} ${mach.stagePct}%`;

    const fSize = compactMode ? 8 : Math.max(8, Math.round(9.6 * Math.min(1.08, cam.zoom)));
    const pillH = compactMode ? 13 : Math.max(14, Math.round(16.5 * Math.min(1.05, cam.zoom)));
    ctx.font = `700 ${fSize}px Inter, sans-serif`;
    const tw = ctx.measureText(labelText).width + (compactMode ? 13 : 18);
    const lx = topCenter.x - tw / 2;
    const ly = topCenter.y - pillH * 0.6;

    ctx.globalAlpha = compactMode ? 0.72 : 0.96;
    ctx.fillStyle = isBroken ? 'rgba(153, 27, 27, 0.95)' : (hasTrouble ? 'rgba(180, 83, 9, 0.94)' : 'rgba(15, 23, 42, 0.88)');
    ctx.strokeStyle = hasTrouble ? '#fbbf24' : borderCol;
    ctx.lineWidth = (isSelected || isPlayerStation) ? 1.9 : 1.05;
    ctx.beginPath(); ctx.roundRect(lx, ly, tw, pillH, pillH / 2); ctx.fill(); ctx.stroke();

    const ledColor = isBroken ? (Math.floor(animTime * 6) % 2 === 0 ? '#ef4444' : '#7f1d1d')
      : (hasTrouble ? '#fbbf24' : (isSetup || isCleaning ? '#38bdf8' : (isRunning ? '#22c55e' : '#64748b')));
    ctx.fillStyle = ledColor;
    ctx.beginPath(); ctx.arc(lx + (compactMode ? 6 : 8), ly + pillH / 2, compactMode ? 2.4 : 3, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left';
    ctx.fillText(labelText, lx + (compactMode ? 10.5 : 14), ly + pillH * 0.72);

    if (mach) {
      const bwBar = Math.max(32, tw - 6);
      const bxBar = topCenter.x - bwBar / 2;
      let byBar = ly + pillH + 2;
      if (isRunning && mach.stagePct > 0) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(bxBar, byBar, bwBar, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bxBar, byBar, (bwBar * mach.stagePct) / 100, 4);
        byBar += 5;
      } else if (isSetup && mach.setupTotal > 0) {
        const sPct = clamp(1 - mach.setupLeft / mach.setupTotal, 0, 1);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(bxBar, byBar, bwBar, 3.5);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bxBar, byBar, bwBar * sPct, 3.5);
        byBar += 5;
      }
      if (mach.health < 90 || isSelected || isPlayerStation) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(bxBar, byBar, bwBar, 3);
        ctx.fillStyle = mach.health > 50 ? '#10b981' : (mach.health > 25 ? '#f59e0b' : '#ef4444');
        ctx.fillRect(bxBar, byBar, (bwBar * mach.health) / 100, 3);
      }
    }
    ctx.restore();
  }

  function drawActor25D(a, state) {
    const isMoving = (Array.isArray(a.path) && a.path.length > 0) || Math.hypot(a.tx - a.x, a.ty - a.y) > 0.1;
    const isHeavyCarry = (a.carrying === 'paper' || a.carrying === 'wip' || a.carrying === 'box');
    const cadence = isHeavyCarry ? 9.5 : 13;
    const stride = isMoving ? Math.sin(animTime * cadence + a.x * 3) : 0;
    const bob = isMoving ? Math.abs(stride) * (isHeavyCarry ? 2.1 : 3.2) : (a.activity === 'operate' || a.activity === 'repair' ? Math.abs(Math.sin(animTime * 5 + a.y)) * 1.1 : 0);
    const p = isoToScreen(a.x, a.y, 0);
    const z = cam.zoom;
    const dir = a.facing || 1;
    const leanX = isHeavyCarry ? dir * 2.0 * z : 0;
    const isSel = selectedActorId === a.id;
    const playerRoleAct = window.HTActors.getPlayerRoleActor ? window.HTActors.getPlayerRoleActor(state) : null;
    const isCurrentRoleHero = playerRoleAct && playerRoleAct.id === a.id;

    ctx.save();
    if (isSel || isCurrentRoleHero) {
      const pulse = 1 + Math.sin(animTime * 6) * 0.12;
      ctx.strokeStyle = isSel ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 11.5 * z * pulse, 5.8 * z * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Nếu nhân viên vận chuyển đang lái XE NÂNG MÁY (có càng nâng & đúng loại hàng đang chở!)
    if (a.carrying === 'forklift') {
      drawIsoBox(a.x - 0.28, a.y - 0.28, 0.56, 0.56, 0, 8, '#facc15', '#eab308', '#ca8a04', '#fef08a');
      const forkLiftZ = 3 + Math.abs(Math.sin(animTime * 2.5)) * 1.5;
      if (a.carryShape === 'paper') {
        drawPaperRoll25D(a.x + dir * 0.3, a.y + 0.05, forkLiftZ, 0.52, '#ffffff', '#cbd5e1', false, 6);
      } else {
        drawCrate25D(a.x + dir * 0.22 - 0.18, a.y - 0.18, 0.38, 0.38, forkLiftZ, 5.8);
      }
    }

    // Bóng đổ dưới chân
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (isHeavyCarry ? 7.8 : 6.8) * z, 3.4 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Đôi chân (bước ngắn & vững hơn khi bê nặng)
    const stepAmp = isHeavyCarry ? 1.7 : 2.3;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(1.5, 2.3 * z);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 1.8 * z, p.y - 4.5 * z);
    ctx.lineTo(p.x - (1.8 + stride * stepAmp) * z, p.y - 0.5 * z);
    ctx.moveTo(p.x + 1.8 * z, p.y - 4.5 * z);
    ctx.lineTo(p.x + (1.8 + stride * stepAmp) * z, p.y - 0.5 * z);
    ctx.stroke();

    const bodyY = p.y - (8.5 + bob) * z;
    const armSwing = isMoving ? stride * 2.2 : (a.activity === 'operate' || a.activity === 'repair' ? Math.sin(animTime * 9) * 2.4 : 0);

    // TAY TRONG (khi bê hàng nặng -> đưa ra trước đỡ phía sau kiện hàng!)
    if (isHeavyCarry) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(1.4, 2.0 * z);
      ctx.beginPath();
      ctx.moveTo(p.x + leanX + dir * 2.4 * z, bodyY - 2.6 * z);
      ctx.lineTo(p.x + leanX + dir * 7.8 * z, bodyY - 1.2 * z);
      ctx.stroke();
    }

    // Thân áo (nghiêng nhẹ về trước khi bê hàng nặng)
    ctx.fillStyle = a.shirtColor;
    ctx.beginPath();
    ctx.roundRect(p.x + leanX * 0.6 - 4.6 * z, bodyY - 5 * z, 9.2 * z, 10.5 * z, 3 * z);
    ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1; ctx.stroke();

    // Đầu & Mũ
    const headY = bodyY - 9.2 * z;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x + leanX, headY, 4.3 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 0.9; ctx.stroke();

    ctx.fillStyle = a.hatColor;
    ctx.beginPath();
    ctx.arc(p.x + leanX, headY - 1.7 * z, 4.5 * z, Math.PI, 0);
    ctx.fill();

    // KIỆN HÀNG CẦM TRÊN TAY (đúng hình dạng từng khâu!)
    const itemX = p.x + leanX + dir * (isHeavyCarry ? 6.8 : 5.2) * z;
    const itemY = bodyY - 1.4 * z;
    if (a.carrying === 'paper') {
      // Cuộn giấy trắng tròn có lõi xám & đai cam
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.roundRect(itemX - 4.6 * z, itemY - 3.6 * z, 9.2 * z, 6.8 * z, 2.5 * z); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.ellipse(itemX + dir * 3.6 * z, itemY - 0.2 * z, 2.0 * z, 3.3 * z, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.ellipse(itemX + dir * 3.6 * z, itemY - 0.2 * z, 0.8 * z, 1.3 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.2 * z;
      ctx.beginPath(); ctx.moveTo(itemX - 0.6 * z, itemY - 3.5 * z); ctx.lineTo(itemX - 0.6 * z, itemY + 3.1 * z); ctx.stroke();
    } else if (a.carrying === 'wip') {
      // Chồng giấy in / bán thành phẩm xếp lớp nhiều màu CMYK
      const colsStack = ['#38bdf8', '#f472b6', '#facc15', '#ffffff'];
      for (let ly = 0; ly < 4; ly++) {
        ctx.fillStyle = colsStack[ly];
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 0.7;
        ctx.fillRect(itemX - 4.4 * z, itemY + (1.8 - ly * 1.65) * z, 8.8 * z, 1.7 * z);
        ctx.strokeRect(itemX - 4.4 * z, itemY + (1.8 - ly * 1.65) * z, 8.8 * z, 1.7 * z);
      }
    } else if (a.carrying === 'box') {
      // Thùng carton nâu 3D buộc dây đai vàng
      ctx.fillStyle = '#d97706'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 0.9;
      ctx.fillRect(itemX - 4.6 * z, itemY - 4.0 * z, 9.2 * z, 7.6 * z);
      ctx.strokeRect(itemX - 4.6 * z, itemY - 4.0 * z, 9.2 * z, 7.6 * z);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(itemX - 4.6 * z, itemY - 4.0 * z, 9.2 * z, 2.0 * z);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.1 * z;
      ctx.beginPath();
      ctx.moveTo(itemX, itemY - 4.0 * z); ctx.lineTo(itemX, itemY + 3.6 * z);
      ctx.moveTo(itemX - 4.6 * z, itemY - 0.2 * z); ctx.lineTo(itemX + 4.6 * z, itemY - 0.2 * z);
      ctx.stroke();
    } else if (a.carrying === 'proof') {
      ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 0.8;
      ctx.fillRect(itemX - 2.5 * z, bodyY - 3 * z, 5 * z, 6 * z);
      ctx.strokeRect(itemX - 2.5 * z, bodyY - 3 * z, 5 * z, 6 * z);
    } else if (a.carrying === 'clipboard') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(itemX - 2 * z, bodyY - 2.5 * z, 4.2 * z, 5.2 * z);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(itemX - 1.3 * z, bodyY - 1.7 * z, 2.8 * z, 3.6 * z);
    } else if (a.carrying === 'wrench') {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.8 * z;
      ctx.beginPath(); ctx.moveTo(itemX - 2 * z, bodyY + 1 * z); ctx.lineTo(itemX + 3.5 * z, bodyY - 4 * z); ctx.stroke();
    }

    // TAY NGOÀI (khi bê nặng -> ôm vòng bên ngoài kiện hàng, nắm chặt mép kiện!)
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = Math.max(1.4, 2.0 * z);
    ctx.beginPath();
    if (isHeavyCarry) {
      ctx.moveTo(p.x + leanX * 0.5 - dir * 1.2 * z, bodyY - 1.8 * z);
      ctx.lineTo(itemX - dir * 1.2 * z, itemY + 1.4 * z);
      ctx.lineTo(itemX + dir * 2.2 * z, itemY + 0.4 * z);
    } else {
      ctx.moveTo(p.x + dir * 3.8 * z, bodyY - 2 * z);
      ctx.lineTo(p.x + dir * (6.2 * z), bodyY + (1 + armSwing) * z);
    }
    ctx.stroke();

    if (a.emote && a.emote.expiresAt > Date.now()) {
      ctx.font = `${Math.max(11, Math.round(13 * z))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(a.emote.icon, p.x + leanX, headY - 9 * z - Math.abs(Math.sin(animTime * 6)) * 3);
    }

    if (isSel || isCurrentRoleHero || a.role === 'customer' || (z >= 1.05 && (a.role === 'manager' || a.role === 'designer' || a.role === 'accountant' || a.role === 'transport'))) {
      const shortName = a.name.length > 18 ? a.name.slice(0, 17) + '…' : a.name;
      ctx.font = `700 ${Math.max(8, Math.round(9 * z))}px Inter, sans-serif`;
      ctx.fillStyle = isSel ? '#38bdf8' : (isCurrentRoleHero ? '#34d399' : '#fde047');
      ctx.textAlign = 'center';
      ctx.fillText(shortName, p.x, p.y + 10.5 * z);
    }
    ctx.restore();
  }

  function drawActorBubbles(state) {
    if (!state.showBubbles) return;
    const now = Date.now();
    const placedRects = [];
    const isNarrow = logicalW < 520;
    const maxW = isNarrow ? Math.min(200, logicalW - 44) : Math.min(230, logicalW - 24);
    const maxBubbles = isNarrow ? 2 : 4;

    const speaking = (state.actors || [])
      .filter(a => a.bubble && a.bubble.expiresAt >= now)
      .sort((a, b) => {
        const aPri = a.id === selectedActorId ? 1 : 0;
        const bPri = b.id === selectedActorId ? 1 : 0;
        if (aPri !== bPri) return bPri - aPri;
        return b.bubble.expiresAt - a.bubble.expiresAt;
      })
      .slice(0, maxBubbles);

    speaking.forEach(a => {
      const p = isoToScreen(a.x, a.y, 28);
      ctx.save();
      ctx.font = isNarrow ? '600 9.8px Inter, sans-serif' : '600 10.5px Inter, sans-serif';
      const txt = a.bubble.text;

      let lines = [txt];
      if (ctx.measureText(txt).width + 16 > maxW) {
        const words = txt.split(' ');
        let l1 = '', l2 = '';
        for (const w of words) {
          if (!l2 && ctx.measureText((l1 ? l1 + ' ' : '') + w).width + 16 <= maxW) l1 = l1 ? l1 + ' ' + w : w;
          else l2 = l2 ? l2 + ' ' + w : w;
        }
        lines = l2 ? [l1, l2] : [l1];
      }
      const lineW = Math.max(...lines.map(l => ctx.measureText(l).width));
      const tw = Math.min(maxW, lineW + 14);
      const th = lines.length === 2 ? (isNarrow ? 30 : 33) : (isNarrow ? 19 : 21);

      let bx = Math.max(8, Math.min(logicalW - tw - 48, p.x - tw / 2));
      let by = Math.max(82, p.y - th - 6);

      for (const r of placedRects) {
        if (!(bx + tw < r.x || bx > r.x + r.w || by + th < r.y || by > r.y + r.h)) {
          by = Math.max(82, r.y - th - 5);
        }
      }
      placedRects.push({ x: bx, y: by, w: tw, h: th });

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = a.shirtColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx, by, tw, th, 9); ctx.fill(); ctx.stroke();

      const tipX = Math.max(bx + 10, Math.min(bx + tw - 10, p.x));
      ctx.beginPath();
      ctx.moveTo(tipX - 3.5, by + th - 0.5);
      ctx.lineTo(tipX + 3.5, by + th - 0.5);
      ctx.lineTo(tipX, by + th + 4.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      if (lines.length === 1) {
        ctx.fillText(lines[0], bx + tw / 2, by + (isNarrow ? 12.8 : 14));
      } else {
        ctx.fillText(lines[0], bx + tw / 2, by + (isNarrow ? 12 : 13));
        ctx.fillText(lines[1], bx + tw / 2, by + (isNarrow ? 23.5 : 26));
      }
      ctx.restore();
    });
  }

  function drawFxEvents() {
    if (!window.HTEngine.getFxEvents) return;
    const events = window.HTEngine.getFxEvents();
    if (!events.length) return;
    const now = performance.now();
    ctx.save();
    ctx.font = `800 ${Math.max(10.5, Math.round(11.5 * Math.min(1.2, cam.zoom)))}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    events.forEach(ev => {
      const t = Math.min(1, (now - ev.createdAt) / ev.duration);
      const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      const p = isoToScreen(ev.gx, ev.gy, ev.z + t * 28);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = 'rgba(9, 14, 26, 0.78)';
      const tw = ctx.measureText(ev.text).width + 12;
      ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 12, tw, 18, 9); ctx.fill();
      ctx.fillStyle = ev.color || '#34d399';
      ctx.fillText(ev.text, p.x, p.y + 1);
    });
    ctx.restore();
  }

  // ===== ĐIỀU KHIỂN 4 CHẾ ĐỘ MÁY QUAY TỰ ĐỘNG THÔNG MINH =====
  function updateSmartCamera(state) {
    if (editMode || isPanning) return;
    const nowPerf = performance.now();

    // 1. Nếu người chơi khóa tay vào 1 nhân vật/xe cụ thể
    if (manualFollowTarget) {
      let fx = null, fy = null, fz = 10;
      if (manualFollowTarget.type === 'actor') {
        const a = (state.actors || []).find(x => x.id === manualFollowTarget.id);
        if (a) { fx = a.x; fy = a.y; }
      } else if (manualFollowTarget.type === 'vehicle') {
        const idx = (state.vehicles || []).findIndex(v => v.id === manualFollowTarget.id);
        if (idx !== -1) {
          const gates = (state.layout && state.layout.gates) || { in: { pos: 4 }, out: { pos: 8 } };
          const r = getVehicleGridRect(state.vehicles[idx], idx, gates);
          fx = r.vx + r.w / 2; fy = r.vy + r.h / 2; fz = 12;
        } else {
          manualFollowTarget = null;
          emitMode();
        }
      }
      if (fx !== null) {
        const curP = isoToScreen(fx, fy, fz);
        cam.x += (logicalW / 2 - curP.x) * 0.085;
        cam.y += (logicalH / 2 - curP.y) * 0.085;
      }
      return;
    }

    // 2. Nếu người chơi vừa chạm/kéo bản đồ -> tạm dừng auto-cam trong 8 giây!
    if (nowPerf < autoCamPauseUntil) return;

    const mode = state.cameraMode || 'follow_me';
    if (mode === 'free') return;

    if (mode === 'overview') {
      const ov = getOverviewCameraTarget(state);
      cam.zoom += (ov.zoom - cam.zoom) * 0.06;
      cam.x += (ov.x - cam.x) * 0.06;
      cam.y += (ov.y - cam.y) * 0.06;
      return;
    }

    if (mode === 'follow_speaker') {
      const nowMs = Date.now();
      const speaker = (state.actors || [])
        .filter(a => a.bubble && a.bubble.expiresAt > nowMs)
        .sort((a, b) => (b.bubble.startedAt || 0) - (a.bubble.startedAt || 0))[0];
      if (speaker) {
        const targetZ = Math.max(cam.zoom, 1.05);
        cam.zoom += (targetZ - cam.zoom) * 0.04;
        const curP = isoToScreen(speaker.x, speaker.y, 10);
        cam.x += (logicalW / 2 - curP.x) * 0.065;
        cam.y += (logicalH / 2 - curP.y) * 0.065;
      }
      return;
    }

    if (mode === 'follow_me') {
      // Nếu vừa có tổ trưởng báo cáo (trong vòng 3.2 giây) -> ghé máy quay qua tổ đó rồi quay lại!
      if (state.lastReportSpotlight && (Date.now() - state.lastReportSpotlight.at) < 3200 && state.lastReportSpotlight.deptId) {
        const repBlock = window.HTEngine.getLayoutBlocks(state).find(b => b.deptId === state.lastReportSpotlight.deptId);
        if (repBlock) {
          const curP = isoToScreen(repBlock.x + repBlock.w / 2, repBlock.y + repBlock.h / 2, 12);
          cam.x += (logicalW / 2 - curP.x) * 0.065;
          cam.y += (logicalH / 2 - curP.y) * 0.065;
          return;
        }
      }
      const hero = window.HTActors.getPlayerRoleActor ? window.HTActors.getPlayerRoleActor(state) : null;
      if (hero) {
        const curP = isoToScreen(hero.x, hero.y, 10);
        cam.x += (logicalW / 2 - curP.x) * 0.055;
        cam.y += (logicalH / 2 - curP.y) * 0.055;
      }
    }
  }

  function render(deltaSec) {
    if (!canvas || !ctx) return;
    syncCanvasSize();
    const state = window.HTEngine.getState();
    if (!state || !state.layout) return;

    if (state.speed > 0 && !state.pausedForModal) animTime += deltaSec * Math.max(1, state.speed * 0.65);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Chế độ Sơ đồ sắp xưởng 2D Top-down!
    if (editMode) {
      renderTopDown2D(state);
      ctx.restore();
      return;
    }

    updateSmartCamera(state);

    const grad = ctx.createRadialGradient(logicalW / 2, logicalH / 2, 50, logicalW / 2, logicalH / 2, Math.max(logicalW, logicalH) * 0.72);
    grad.addColorStop(0, '#121f38'); grad.addColorStop(1, '#070b14');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, logicalW, logicalH);

    drawFactoryShellAndGates(state);
    drawWalkways(state);

    // Gộp Khối máy/Kệ + Kiện hàng trên sàn + Nhân vật + Vách kính trước Văn phòng theo chiều sâu Isometric
    const blocks = window.HTEngine.getLayoutBlocks(state);
    const renderList = [];
    blocks.forEach(b => {
      if (b.kind === 'office') {
        // Nền + 3 bàn Văn phòng kính vẽ trước nhân vật bên trong
        renderList.push({ type: 'block', depth: b.x + b.y + 0.05, obj: b });
        // Vách kính trước trong suốt + cửa kính vẽ sau nhân vật bên trong!
        renderList.push({ type: 'office_glass_front', depth: b.x + b.y + b.w + b.h - 0.05, obj: b });
      } else {
        renderList.push({ type: 'block', depth: b.x + b.y + (b.w + b.h) * 0.5, obj: b });
      }
    });
    (state.cargoItems || []).filter(c => c.kind !== 'finished_box').forEach(c => {
      renderList.push({ type: 'cargo', depth: c.gx + c.gy + 0.12, obj: c });
    });
    (state.actors || []).forEach(a => renderList.push({ type: 'actor', depth: a.x + a.y + 0.16, obj: a }));
    renderList.sort((a, b) => a.depth - b.depth);

    renderList.forEach(item => {
      if (item.type === 'block') drawBlock25D(item.obj, state);
      else if (item.type === 'office_glass_front') {
        const b = item.obj;
        const pad = 0.12, bx = b.x + pad, by = b.y + pad, bw = b.w - pad * 2, bh = b.h - pad * 2;
        const gh = 26;
        const p10 = isoToScreen(bx + bw, by, 0), p11 = isoToScreen(bx + bw, by + bh, 0), p01 = isoToScreen(bx, by + bh, 0);
        const p10t = isoToScreen(bx + bw, by, gh), p11t = isoToScreen(bx + bw, by + bh, gh), p01t = isoToScreen(bx, by + bh, gh);
        // Cửa kính mở ở giữa cạnh trước (by + bh)
        const dA = isoToScreen(bx + bw * 0.36, by + bh, 0), dB = isoToScreen(bx + bw * 0.64, by + bh, 0);
        const dAt = isoToScreen(bx + bw * 0.36, by + bh, gh), dBt = isoToScreen(bx + bw * 0.64, by + bh, gh);
        ctx.save();
        // Kính mặt phải
        ctx.fillStyle = 'rgba(125, 211, 252, 0.15)';
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p11t.x, p11t.y); ctx.lineTo(p10t.x, p10t.y); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Kính mặt trước (chừa khoảng cửa kính mở ở giữa)
        ctx.beginPath(); ctx.moveTo(p01.x, p01.y); ctx.lineTo(dA.x, dA.y); ctx.lineTo(dAt.x, dAt.y); ctx.lineTo(p01t.x, p01t.y); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dB.x, dB.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p11t.x, p11t.y); ctx.lineTo(dBt.x, dBt.y); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Khung trên cửa kính + vệt ánh sáng phản chiếu kính
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(dAt.x, dAt.y); ctx.lineTo(dBt.x, dBt.y); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p10.x + (p11.x - p10.x) * 0.25, p10t.y + 4);
        ctx.lineTo(p10.x + (p11.x - p10.x) * 0.55, p11.y - 4);
        ctx.stroke();
        ctx.restore();
      }
      else if (item.type === 'cargo') drawCargoItem25D(item.obj);
      else drawActor25D(item.obj, state);
    });

    drawFxEvents();
    drawActorBubbles(state);

    if (commandMoveActorId) {
      ctx.save();
      const txt = '🚶 Chạm vào máy để thúc +20% hoặc chạm ô sàn bất kỳ';
      ctx.font = '800 11px Inter, sans-serif';
      const bw = Math.min(logicalW - 24, ctx.measureText(txt).width + 22);
      const bx = (logicalW - bw) / 2;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.94)';
      ctx.beginPath(); ctx.roundRect(bx, logicalW < 520 ? 86 : 14, bw, 25, 12); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.textAlign = 'center';
      ctx.fillText(txt, logicalW / 2, (logicalW < 520 ? 86 : 14) + 16.5);
      ctx.restore();
    }

    ctx.restore();
  }

  return {
    init, render, setZoom, resetCamera, focusGridPoint, focusBlock,
    setEditMode, setEditTool, startPlacement, cancelPlacement,
    setFollowActor, setFollowVehicle, startCommandMoveActor, clearSelection, pauseAutoCam,
    getSelectedBlockId: () => selectedBlockId,
    getSelectedActorId: () => selectedActorId,
    getSelectedVehicleId: () => selectedVehicleId,
    getFollowTarget: () => manualFollowTarget,
    isEditMode: () => editMode
  };
})();
