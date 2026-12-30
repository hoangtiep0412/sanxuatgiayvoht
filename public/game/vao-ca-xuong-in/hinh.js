// HÌNH XƯỞNG: vẽ xưởng nhìn chéo bằng khối 3D. Chỉ đọc dữ liệu xưởng, không sửa.
const HINH = (() => {
  // Toạ độ xưởng (x sang phải, y về phía người xem, z lên cao) đổi ra màn hình
  let EX = [34, 9], EY = [-9, 27], EZ = 26; // khi sắp xưởng đổi sang sơ đồ nhìn thẳng từ trên xuống: EX [34, 0], EY [0, 34], EZ 0
  let NX = 10, NY = 20, ox = null, SS = null, nhap = null, sua = false; // ox: gốc món đang vẽ xoay; nhap: món đang kéo
  let c, g, dpr = 1, W = 0, H = 0, phong = 1, px = 0, py = 0, gio = 0, tinh = false;
  const P = (x, y, z = 0) => { if (ox) { const u = x - ox[0]; x = ox[0] + y - ox[1]; y = ox[1] + u; } return Q(x, y, z); };
  const Q = (x, y, z) => [(x * EX[0] + y * EY[0]) * phong + px, (x * EX[1] + y * EY[1] - z * EZ) * phong + py];

  const CAO = { kho: .75, tp: .75, vao: 1.6, giao: 1.6, cat: 1.4, kem: 1.2, in4: 1.6, in2: 1.5, dc: 1.3, can: 1.3, be: 1.5, inn: 1.3, tay: 1, keo: 1.3, lx: 1.1, xen: 1.5, goi: 1.1, vp: 1.2 };
  for (const k of XUONG.DS) if (XUONG.MAY[k].goc) CAO[k] = CAO[XUONG.MAY[k].goc];
  const O = k => XUONG.o(SS, k, nhap && nhap.k === k ? nhap.v : undefined, nhap && nhap.k === k ? nhap.c : undefined);
  const TEN = { kho: 'Kho nguyên liệu', tp: 'Kho thành phẩm', vao: 'Cổng vào', giao: 'Cổng ra', vp: 'Bàn tiếp khách' };
  const tenVP = S => S.vp && (S.vp.kt || S.vp.tk || S.vp.hop) ? 'Văn phòng' : 'Bàn tiếp khách';
  const SAN = { kho: '#efe4cf', in: '#d3e9f4', dc: '#fbdcea', gc: '#e2dcf3', ht: '#e1e8d2', dg: '#cdebe5', vp: '#f6dfb0' };
  const MAU = { chay: '#00a0dc', tac: '#d6006e', dung: '#d6006e', cho: '#e07a00', bao: '#e07a00', ranh: '#8d8a80' };

  const nho = {};
  function dam(m, k) { // làm đậm hoặc nhạt một màu
    const id = m + k; if (nho[id]) return nho[id];
    const n = parseInt(m.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return nho[id] = `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
  }
  function da(ds, mau) { g.fillStyle = mau; g.beginPath(); ds.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); }
  function hop(x, y, z, w, d, h, m) {
    da([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], dam(m, ox ? .66 : .84));
    da([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], dam(m, ox ? .84 : .66));
    da([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], m);
  }
  const bong = (x, y, w, d) => da([P(x - .05, y + .1), P(x + w + .22, y + .1), P(x + w + .22, y + d + .16), P(x - .05, y + d + .16)], 'rgba(30,25,20,.16)');
  function cuon(x, y, z, r, len, m, quay = 0, N = 18) { // lô giấy, trục nằm ngang theo x
    const a = i => i / N * Math.PI * 2, q = (i, xx) => P(xx, y + Math.cos(a(i)) * r, z + r + Math.sin(a(i)) * r);
    for (let i = 0; i < N; i++) {
      const s = Math.sin(a(i + .5)), k = Math.cos(a(i + .5)); if (s * .8 + k * .6 < -.12) continue;
      da([q(i, x), q(i + 1, x), q(i + 1, x + len), q(i, x + len)], dam(m, Math.round((.78 + s * .2) * 20) / 20));
    }
    const mat = []; for (let i = 0; i < N; i++) mat.push(q(i, x + len)); da(mat, dam(m, .7));
    const loi = []; for (let i = 0; i < 10; i++) { const b = i / 10 * 6.283; loi.push(P(x + len, y + Math.cos(b) * r * .25, z + r + Math.sin(b) * r * .25)); } da(loi, '#6b4a2b');
    if (quay) { const b = quay, p1 = P(x + len, y + Math.cos(b) * r * .35, z + r + Math.sin(b) * r * .35), p2 = P(x + len, y + Math.cos(b) * r * .9, z + r + Math.sin(b) * r * .9); g.strokeStyle = '#6b4a2b'; g.lineWidth = 1.4 * phong; g.beginPath(); g.moveTo(...p1); g.lineTo(...p2); g.stroke(); }
  }
  const THUNG = '#f7bd1e';
  function thung(x, y, z, w, d, h) { // thùng carton vàng: thân, băng keo giữa nắp, nhãn trắng mặt trước
    hop(x, y, z, w, d, h, THUNG); const a = x + w * .42, b = x + w * .58;
    da([P(a, y, z + h), P(b, y, z + h), P(b, y + d, z + h), P(a, y + d, z + h)], '#fff0bd'); da([P(a, y + d, z + h), P(b, y + d, z + h), P(b, y + d, z + h * .62), P(a, y + d, z + h * .62)], '#ffe08a');
    if (w > .3) da([P(x + w * .64, y + d, z + h * .5), P(x + w * .92, y + d, z + h * .5), P(x + w * .92, y + d, z + h * .2), P(x + w * .64, y + d, z + h * .2)], '#fffdf6');
  }
  function chong(x, y, z, w, d, n, m = '#fffdf6') { if (n <= 0) return; hop(x, y, z, w, d, n, m); }
  function pallet(x, y, n, m) { hop(x, y, 0, .62, .5, .1, '#c08a4a'); if (m === THUNG) { const t = Math.max(1, Math.min(4, Math.round(n))); for (let i = 0; i < t; i++) thung(x + .05 + (i % 2) * .27, y + .05, .1 + Math.floor(i / 2) * .3, .25, .42, .28); } else if (m === '#fff8e6') cuon(x + .06, y + .25, .1, .24, .5, m, 0, 12); else hop(x + .05, y + .04, .1, .52, .42, .22 + n * .08, m || '#fffdf6'); }
  let mat = []; // người vừa vẽ ở khung hình này, để đặt lời nói lên đầu
  let vatLo = []; // hàng vừa vẽ, để biết ngón tay chạm trúng lô nào
  const ghiLo = (x, y, z, r, d) => { const [a, b] = P(x, y, z); vatLo.push({ a, b, r: r * phong, ...d }); };
  function nguoi(x, y, ao, nhip = 0, id, lam, mu = '#ffcf14', toc) {
    const [a, b] = P(x, y), s = phong * 1.05, n = tinh ? 0 : Math.abs(Math.sin(nhip)) * 1.6 * s;
    if (id && SS) { id.ll = lyLich(SS, id); if (id.ll[2] === dangChon || id.ll[2] === toiLa) { g.strokeStyle = id.ll[2] === dangChon ? '#d6006e' : '#ffce1a'; g.lineWidth = 3; g.beginPath(); g.ellipse(a, b, 11 * s, 5 * s, 0, 0, 7); g.stroke(); } }
    g.fillStyle = 'rgba(30,25,20,.2)'; g.beginPath(); g.ellipse(a + 2 * s, b, 6.5 * s, 2.8 * s, 0, 0, 7); g.fill();
    g.fillStyle = '#2b2a33'; g.fillRect(a - 3.6 * s, b - 7 * s, 3 * s, 7 * s); g.fillRect(a + .6 * s, b - 7 * s, 3 * s, 7 * s);
    g.fillStyle = ao; g.beginPath(); g.roundRect(a - 5 * s, b - 18 * s - n, 10 * s, 12 * s, 3.6 * s); g.fill();
    g.fillStyle = dam(ao, .8); g.fillRect(a + 2 * s, b - 15 * s - n, 3 * s, 8 * s);
    if (id) mat.push({ ...id, a, b: b - 29 * s });
    if (phong > .7) { const v = lam && !tinh ? Math.sin(nhip * 1.4) * 3 : 0; g.strokeStyle = dam(ao, .72); g.lineCap = 'round'; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(a - 4.6 * s, b - 15 * s - n); g.lineTo(a - (lam ? 7.5 : 6) * s, b - (lam ? 11 + v : 9) * s - n); g.moveTo(a + 4.6 * s, b - 15 * s - n); g.lineTo(a + (lam ? 7.5 : 6) * s, b - (lam ? 11 - v : 9) * s - n); g.stroke(); g.lineCap = 'butt'; }
    g.fillStyle = '#f0b98d'; g.beginPath(); g.arc(a, b - 21.5 * s - n, 4.4 * s, 0, 7); g.fill();
    g.fillStyle = mu; g.beginPath(); g.arc(a, b - 22.6 * s - n, 4.7 * s, Math.PI, 0); g.fill(); if (!toc) g.fillRect(a - 5.6 * s, b - 23 * s - n, 11.2 * s, 1.5 * s);
  }
  const AO = { kho: '#8a5a2b', in: '#0089bd', dc: '#d6006e', gc: '#6a4fb3', ht: '#4b6b2f', dg: '#12756a' };
  const XAM = '#cfd3d6', THEP = '#e7eaec', DEN = '#3a3d45';

  // Từng máy; ch: đang chạy, t: thời gian chạy hình, q: phần việc đã xong 0..1
  const VE = {
    cat(x, y, w, d, S, ch, t, q) {
      cuon(x, y + .6, .1, .5, .9, '#fff8e6', ch ? t * 3 : 0); hop(x + .95, y + .1, 0, .5, 1.1, .95, '#ee8a1d'); hop(x + 1.02, y + .2, .95, .36, .9, .12, DEN);
      hop(x + 1.5, y + .25, 0, .95, .85, .28, XAM); chong(x + 1.6, y + .32, .28, .75, .7, .06 + q * .5);
    },
    kem(x, y, w, d, S, ch, t) {
      hop(x, y, 0, 1.05, 1.1, .8, THEP); hop(x + .1, y + .15, .8, .8, .7, .1, '#00a0dc');
      hop(x + 1.05, y + .15, 0, .5, .8, .4, XAM); const s = ch ? (t * .4 % 1) * .4 : .35; da([P(x + 1.05, y + .2, .46), P(x + 1.05 + s, y + .2, .46), P(x + 1.05 + s, y + .9, .46), P(x + 1.05, y + .9, .46)], '#7fb9d0');
    },
    in4(x, y, w, d, S, ch, t, q) { mayin(x, y, 4, ['#00a0dc', '#d6006e', '#ffcf14', '#2b2a33'], ch, t, q); },
    in2(x, y, w, d, S, ch, t, q) { mayin(x, y, 2, ['#00a0dc', '#2b2a33'], ch, t, q); },
    dc(x, y, w, d, S, ch, t, q, k) {
      cuon(x, y + .55, .05, .52, .8, '#fff8e6', ch ? t * 4 : 0);
      hop(x + .9, y + .2, 0, 8.1, .75, .32, '#9aa1a8');
      const kh2 = [[1, .8, .9, '#00a0dc'], [2.6, .7, .75, '#ffffff'], [4.1, .75, 1, '#d6006e'], [5.7, .6, .8, '#ffffff'], [7.1, .7, 1.05, '#ffcf14']];
      for (let i = 0; i < 9; i++) { const u = ((i / 9 + (ch ? t * .06 : 0)) % 1) * 7.6; if (!ch && !S.may[k].j) break; const xx = x + 1.1 + u; if (kh2.some(o => xx > x + o[0] - .3 && xx < x + o[0] + o[1])) continue; hop(xx, y + .34, .32, .34, .46, u < 2.6 ? .04 : .13, u < 4 ? '#fffdf6' : ['#00a0dc', '#d6006e', '#ffcf14'][i % 3]); }
      for (const [a, b, h, m] of kh2) { hop(x + a, y + .1, 0, b, .95, h, m); hop(x + a + .1, y + .25, h, b - .2, .5, .07, DEN); }
    },
    can(x, y, w, d, S, ch, t, q) { hop(x, y + .1, 0, 1.5, .95, .55, '#6a4fb3'); cuon(x + .25, y + .55, .55, .24, .95, '#c9eef5', ch ? t * 4 : 0); hop(x + 1.5, y + .2, 0, .75, .75, .25, XAM); chong(x + 1.58, y + .26, .25, .6, .6, .05 + q * .4, '#bfe6f3'); },
    be(x, y, w, d, S, ch, t) { hop(x, y + .1, 0, 1, 1, .5, '#6a4fb3'); const a = ch ? Math.abs(Math.sin(t * 3)) * .28 : .28; hop(x + .06, y + .16, .55 + a, .88, .88, .3, '#8c74cf'); hop(x + 1.05, y + .2, 0, .8, .8, .24, XAM); hop(x + 1.15, y + .28, .24, .5, .6, .2, '#f3b25e'); },
    inn(x, y, w, d, S, ch, t, q) { hop(x, y, 0, 1.25, .95, .85, '#f4f5f6'); hop(x + .1, y + .2, .85, .65, .6, .16, DEN); hop(x + .85, y + .62, .85, .32, .25, .3, '#00a0dc'); hop(x + 1.25, y + .15, .3, .55, .65, .06, XAM); chong(x + 1.3, y + .2, .36, .44, .52, .03 + q * .3); },
    tay(x, y, w, d, S, ch, t) { for (let i = 0; i < 2; i++) { const xx = x + i * 1.55; hop(xx, y + .2, 0, 1.35, .9, .4, '#d9a760'); chong(xx + .1, y + .3, .4, .35, .5, .22); chong(xx + .55, y + .3, .4, .35, .5, .14, '#00a0dc'); chong(xx + .95, y + .3, .4, .3, .5, ch ? .1 + (t * .15 % .3) : .1, '#d6006e'); } },
    keo(x, y, w, d, S, ch, t) { hop(x, y, 0, 1.15, 1.05, .6, '#4b6b2f'); hop(x + .15, y + .1, .6, .85, .4, .45, '#e8c94a'); hop(x + 1.15, y + .15, 0, .75, .8, .35, XAM); const s = ch ? (t * .5 % 1) * .4 : .1; hop(x + 1.18 + s, y + .25, .35, .28, .5, .26, '#d6006e'); },
    lx(x, y, w, d, S, ch, t) {
      hop(x, y + .1, 0, 1.6, .9, .45, '#d9a760'); hop(x + .12, y + .25, .45, .7, .55, .16, '#ffcf14');
      g.strokeStyle = '#3a3d45'; g.lineWidth = 1.3 * phong; for (let i = 0; i < 6; i++) { const [a, b] = P(x + .2 + i * .11, y + .25, .64); g.beginPath(); g.ellipse(a, b, 1.6 * phong, 3 * phong, .3, 0, 7); g.stroke(); }
      hop(x + 1, y + .3, .45, .4, .45, ch ? .3 + Math.abs(Math.sin(t * 3)) * .12 : .3, THEP);
    },
    xen(x, y, w, d, S, ch, t) { hop(x, y + .05, 0, 1.4, 1.1, .5, THEP); chong(x + .4, y + .35, .5, .6, .6, .18); hop(x, y + .1, .5, .18, .5, .85, '#d6006e'); hop(x + 1.2, y + .1, .5, .18, .5, .85, '#d6006e'); const a = ch ? Math.abs(Math.sin(t * 2.4)) * .3 : .3; hop(x + .18, y + .28, .72 + a, 1.02, .08, .24, '#aab2b8'); hop(x, y + .1, 1.35, 1.38, .5, .16, '#d6006e'); },
    goi(x, y, w, d, S, ch, t, q) { hop(x, y + .15, 0, 1.5, .95, .4, '#d9a760'); thung(x + .15, y + .3, .4, .5, .5, .36); chong(x + .85, y + .3, .4, .4, .5, .2, '#00a0dc'); for (let i = 0; i < 1 + Math.floor(q * 5); i++) thung(x + 1.65 + (i % 2) * .45, y + .55, Math.floor(i / 2) * .36, .42, .45, .34); }
  };
  const NV = { le: ['Cô Út', 'Tiếp khách', '#c4005f'], kt: ['Chị Năm', 'Kế toán', '#12756a'], tk: ['Anh Bảy', 'Thiết kế', '#6a4fb3'] };
  VE.vp = (x, y, w, d, S) => { // bàn tiếp khách, rồi lần lượt kế toán, thiết kế, phòng họp
    const v = S.vp || {}, ban = (a, m) => { hop(a, y + .55, 0, 1.2, .5, .42, '#d9a760'); hop(a + .35, y + .62, .42, .42, .08, .34, DEN); hop(a + .38, y + .7, .46, .36, .01, .24, m); }, vach = a => hop(a, y - .02, 0, .06, 1.5, .5, '#b9dcea');
    hop(x + .1, y + .5, 0, 1.45, .5, .5, '#c4005f'); hop(x + .06, y + .46, .5, 1.53, .58, .06, '#fffdf6'); hop(x + .25, y + .6, .56, .28, .22, .03, '#fff'); hop(x + 1.15, y + .62, .56, .16, .16, .2, '#4b6b2f');
    if (v.le) nguoi(x + .75, y + .35, NV.le[2], 1, { id: 'nvle', q: { nv: 'le', dao: 1 } }, true, '#3a2a20', 1);
    let a = x + 1.95;
    if (v.kt) { vach(a - .14); nguoi(a + .55, y + .4, NV.kt[2], gio * 3, { id: 'nvkt', q: { nv: 'kt', dao: 1 } }, true, '#2b2a33', 1); ban(a, '#8fe0c0'); hop(a + .9, y + .1, 0, .45, .35, .95, XAM); a += 2; }
    if (v.tk) { vach(a - .14); nguoi(a + .55, y + .4, NV.tk[2], gio * 3, { id: 'nvtk', q: { nv: 'tk', dao: 1 } }, true, '#6b4a2b', 1); ban(a, '#ff8ec4'); da([P(a + .95, y + .04, .5), P(a + 1.6, y + .04, .5), P(a + 1.6, y + .04, 1.1), P(a + .95, y + .04, 1.1)], '#fffdf6'); da([P(a + 1.02, y + .05, .62), P(a + 1.28, y + .05, .62), P(a + 1.28, y + .05, 1), P(a + 1.02, y + .05, 1)], '#00a0dc'); a += 2; }
    if (v.hop) { vach(a - .14); for (let i = 0; i < 3; i++) hop(a + .3 + i * .75, y + .22, 0, .34, .26, .3, '#6a4fb3'); hop(a + .1, y + .5, 0, 2.3, .62, .4, '#d9a760'); hop(a + .5, y + .7, .4, .4, .25, .02, '#fff'); hop(a + 1.4, y + .66, .4, .4, .25, .02, '#fff'); for (let i = 0; i < 3; i++) hop(a + .3 + i * .75, y + 1.2, 0, .34, .26, .3, '#6a4fb3'); }
  };
  const MAUG = { ruot: '#fff8e6', bia: '#d5ecf7', ram: '#f3f6f8' };
  // Ô để hàng: ô sơn trên sàn, pallet gỗ và khung thấp ngang hông người. Trống thì gần như phẳng, có hàng mới nổi lên
  const KE = { kho: ['#d9822b', '#f3dcbc'], tp: ['#5b8a35', '#dbe8c8'], ke: ['#0079a8', '#cfe7f3'] };
  function ke(x, y, lo, S, nhom) {
    const [m, nen] = KE[nhom] || KE.ke, bac = S.kc[nhom] || 1, suc = 4 + bac * 2, mon = [];
    for (const l of lo) if (!l.ve) { const n = Math.max(1, Math.round(XUONG.phan(S, l) * suc)); for (let i = 0; i < n && mon.length < suc; i++) mon.push(l); }
    const o = (u, v, w, d, c) => da([P(x + u, y + v), P(x + u + w, y + v), P(x + u + w, y + v + d), P(x + u, y + v + d)], c);
    o(.05, .05, .9, .9, m); o(.09, .09, .82, .82, nen); // vạch sơn quanh ô
    const a = x + .15, b = y + .15; for (let i = 0; i < 3; i++) hop(a + .02, b + .04 + i * .27, 0, .66, .1, .05, '#a87440'); for (let i = 0; i < 4; i++) hop(a + i * .185, b, .05, .145, .7, .035, '#d8a566'); // pallet nan gỗ
    const H = .1 + bac * .13, cot = (u, v) => hop(x + u, y + v, 0, .055, .055, H, m);
    cot(.08, .08); cot(.865, .08); hop(x + .1, y + .09, H - .05, .8, .03, .04, m);
    for (let i = 0; i < mon.length; i++) { // hai cột, hai hàng, chồng dần lên
      const l = mon[i], t = Math.floor(i / 4), u = a + .02 + (i % 2) * .34, v = b + .03 + (Math.floor(i / 2) % 2) * .33, z = .085 + t * .19;
      if (l.g && l.g !== 'ram') cuon(u, v + .15, z, .115, .3, MAUG[l.g], 0, 12); else if (l.g) { hop(u, v, z, .3, .29, .16, MAUG.ram); hop(u, v + .1, z + .16, .3, .08, .004, '#00a0dc'); } else if (l.tp) thung(u, v, z, .3, .29, .18); else { hop(u, v, z, .3, .29, .13, '#fffdf6'); hop(u, v + .11, z + .13, .3, .05, .004, '#d6006e'); }
    }
    cot(.08, .865); cot(.865, .865); if (mon.length) ghiLo(x + .5, y + .5, .25, 17, { o: x + ',' + y });
  }
  function cong(k, r, S) { // cổng và xe tải; xe luôn quay đầu ra ngoài
    const vao = k === 'vao', mau = vao ? '#0079a8' : '#c4005f', doc = r.c === 'x' || r.c === 'd', nguoc = r.c === 't' || r.c === 'x', a = doc ? { c: r.c, x: r.x + .25, y: r.y + (r.c === 'd' ? .1 : 0), w: 1.5, d: 2.9 } : { c: r.c, x: r.x + (r.c === 'p' ? .1 : 0), y: r.y + .25, w: 2.9, d: 1.5 };
    hop(a.x + .05, a.y + .05, 0, a.w - .1, a.d - .1, .03, '#c9ccc4');
    const L = 2.9, B = 1.5, b = (u, v, z, lu, lv, h, m) => { const p = nguoc ? L - u - lu : u; doc ? hop(a.x + v, a.y + p, z, lv, lu, h, m) : hop(a.x + p, a.y + v, z, lu, lv, h, m); };
    const khungCong = () => { b(L - .14, -.02, 0, .14, .14, 1.45, mau); b(L - .14, B - .12, 0, .14, .14, 1.45, mau); b(L - .16, -.04, 1.45, .18, B + .08, .24, mau); };
    let lech = 9; const xg = S.xeg.filter(x => x.l !== 'may');
    if (vao) { const toi = Math.min(...S.xe.map(x => x.den)) - S.t; lech = S.toi.length || S.ng.some(x => x.l === 'nhap' && !x.xong) ? 0 : S.xeDi != null && S.t - S.xeDi < 6 ? Math.max(0, S.t - S.xeDi - 3) : toi < 3 ? toi : 9; }
    else lech = xg.some(x => !x.c || x.c.di >= S.t) ? 0 : Math.min(...xg.map(x => Math.max(0, Math.min(S.t - x.c.di, x.c.ve - S.t))));
    if (nguoc) khungCong();
    if (lech < 3) {
      const u = lech * .9, day = vao ? S.toi.length || S.ng.some(x => x.l === 'nhap' && !x.xong) || lech > 0 && S.xe.length : xg.some(x => x.c && x.c.di >= S.t - 3), than = () => { // thùng xe hở, nhìn thấy hàng bên trong
        b(.1 + u, .3, .22, 1.8, .95, .16, vao ? '#ee8a1d' : '#00a0dc'); b(.1 + u, .3, .38, 1.8, .06, .6, '#f4f5f6');
        if (day) for (let i = 0; i < 3; i++) { const q = nguoc ? L - (.2 + u + i * .56) - .5 : .2 + u + i * .56, X = doc ? a.x + .45 : a.x + q, Y = doc ? a.y + q : a.y + .45; if (vao) cuon(X, Y + .35, .38, .3, .48, '#fff8e6', 0, 12); else { thung(X, Y, .38, .46, .62, .34); if (i < 2) thung(X, Y, .72, .46, .62, .34); } }
        b(.1 + u, 1.19, .38, 1.8, .06, .2, '#f4f5f6'); }, dau = () => { b(1.95 + u, .35, .22, .65, .85, .68, vao ? '#ee8a1d' : '#00a0dc'); b(2.3 + u, .5, .5, .31, .7, .3, '#20303a'); };
      g.globalAlpha = Math.max(0, 1 - lech / 3); if (nguoc) { dau(); than(); } else { than(); dau(); }
      for (const r of [.4, 1.2, 2.15]) { const p = nguoc ? L - r - u : r + u, [X, Y] = doc ? P(a.x + 1.27, a.y + p, .16) : P(a.x + p, a.y + 1.27, .16); g.fillStyle = '#22242a'; g.beginPath(); g.arc(X, Y, 4.8 * phong, 0, 7); g.fill(); g.fillStyle = '#b9bec4'; g.beginPath(); g.arc(X, Y, 1.8 * phong, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    if (!nguoc) khungCong();
    if (!vao) for (const x of S.xeg) if (x.l === 'may' && x.c) { const u = Math.min(S.t - x.c.di, x.c.ve - S.t); if (u < 2.5) xeMay(a.x + .5 + Math.max(0, u) * 1.1, a.y + a.d + .1, u >= 0); }
  }
  function xeMay(x, y, co) { hop(x - .35, y - .1, .16, .8, .2, .2, '#c4005f'); hop(x - .3, y - .2, .4, .4, .4, .34, THUNG); for (const u of [-.28, .36]) { const [a, b] = P(x + u, y + .1, .1); g.fillStyle = '#22242a'; g.beginPath(); g.arc(a, b, 4.6 * phong, 0, 7); g.fill(); } if (co) nguoi(x + .2, y, '#27408b', 0, { id: 'qlxe', q: { k: 'ql', dao: 1 } }, true, '#fff'); }
  function mayin(x, y, n, muc, ch, t, q) {
    hop(x, y + .15, 0, .7, .9, .3, XAM); chong(x + .08, y + .22, .3, .55, .72, .55 - q * .45);
    hop(x + .7, y + .1, 0, n * .98, 1, .42, '#7f878e');
    for (let i = 0; i < n; i++) { const a = x + .8 + i * .98; hop(a, y, 0, .72, 1.15, 1.12, THEP); hop(a + .1, y + .15, 1.12, .52, .8, .16, muc[i]); hop(a + .12, y + 1.15, .35, .48, .02, .4, muc[i]); }
    if (ch) for (let i = 0; i < n; i++) { const u = (t * 1.6 + i * .25) % 1; const a = x + .62 + i * .98 + u * .2; da([P(a, y + .25, .5), P(a + .2, y + .25, .5), P(a + .2, y + 1.02, .5), P(a, y + 1.02, .5)], '#fffdf6'); }
    const e = x + .75 + n * .98; hop(e, y + .15, 0, .72, .9, .2, XAM); chong(e + .07, y + .22, .2, .55, .72, .05 + q * .62);
  }

  let hienTen = false; // bật thì hiện tên mọi máy, tắt thì chỉ máy có chuyện
  
  let daVe = []; // khung các nhãn đã vẽ, nhãn sau tránh nhãn trước
  const gapNhan = (S, k) => XUONG.MAY[k] ? +['tac', 'dung', 'bao'].includes(XUONG.tinhTrang(S, k).muc) : +(k === 'vao' ? S.toi.length > 0 : k === 'tp' && S.jobs.some(j => j.st === 'giao' && j.den) || k === 'vp' && S.moi.some(XUONG.choGap));
  function nhan(k, S, chon) {
    if (sua) { // sơ đồ: tên nằm giữa khu, dài quá thì xuống dòng
      const { x, y, w, d } = O(k), [a, b] = P(x + w / 2, y + d / 2), rong = w * EX[0] * phong - 4, dong = ['']; g.font = `600 ${rong < 60 ? 11 : 12.5}px "Be Vietnam Pro",system-ui,sans-serif`;
      for (const t of (k === 'vp' ? tenVP(S) : TEN[k] || XUONG.MAY[k].ten).split(' ')) { const c = dong[dong.length - 1], n = c ? c + ' ' + t : t; if (c && g.measureText(n).width > rong) dong.push(t); else dong[dong.length - 1] = n; }
      const W2 = Math.max(...dong.map(t => g.measureText(t).width)) + 8, H2 = dong.length * 14 + 4; g.fillStyle = chon ? '#1b1a20' : '#fffffff0'; g.beginPath(); g.roundRect(a - W2 / 2, b - H2 / 2, W2, H2, 5); g.fill();
      g.fillStyle = chon ? '#fff' : '#1b1a20'; g.textAlign = 'center'; g.textBaseline = 'middle'; dong.forEach((t, i) => g.fillText(t, a, b - H2 / 2 + 10 + i * 14)); g.textAlign = 'start'; return;
    }
    const { x, y, w, d } = O(k), [a, b] = P(x + w / 2, y + d / 2, CAO[k] + .32);
    let ten = TEN[k], mau = MAU.ranh, phu = '';
    if (k === 'kho') { const thieu = Object.keys(XUONG.GIAY).some(z => S.kho[z] < XUONG.tongCan(S, z) * .5); mau = thieu ? MAU.cho : MAU.chay; }
    else if (k === 'vao') { mau = S.toi.length ? MAU.cho : S.xe.length ? MAU.chay : MAU.ranh; phu = S.toi.length ? 'Xe giấy tới' : ''; }
    else if (k === 'giao') mau = S.xeg.some(x => x.c) ? MAU.chay : MAU.ranh;
    else if (k === 'tp') { const n = S.jobs.filter(j => j.st === 'giao' && j.den).length; mau = n ? MAU.cho : MAU.ranh; phu = n ? `${n} đơn chờ giao` : ''; }
    else if (k === 'vp') { const n = S.moi.filter(d => XUONG.choGap(d) && S.t >= d.luc).length; ten = tenVP(S); mau = n ? MAU.cho : MAU.ranh; phu = n ? `${n} khách chờ gặp` : ''; }
    else { ten = XUONG.MAY[k].ten; const s = XUONG.tinhTrang(S, k); mau = MAU[s.muc]; if (s.muc === 'tac' || s.muc === 'dung' || s.muc === 'bao') phu = s.chu; }
    if (!chon && !sua && !hienTen && !phu && (S.cap || 4) > 2 && phong < 1.35 && mau !== MAU.cho) { // máy bình thường: chấm màu, máy đang chạy thì chấm xanh
      if (mau === MAU.ranh) return; g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 6.5, 0, 7); g.fill(); g.fillStyle = mau; g.beginPath(); g.arc(a, b, 4.2, 0, 7); g.fill(); return;
    }
    if (!chon && ((xem === 'theo' || xem === 'toi') && !hienTen && !phu || a < -10 || a > W + 10 || b < 0 || b > H + 30)) return; // đang ngắm hoặc máy ngoài khung thì bỏ nhãn
    g.font = '600 13px "Be Vietnam Pro",system-ui,sans-serif';
    const r = Math.max(g.measureText(ten).width + 14, phu ? g.measureText(phu).width : 0) + 14, cao = phu ? 37 : 21;
    const L = Math.max(3, Math.min(W - r - 3, a - r / 2)), T = b - cao;
    if (!chon && daVe.some(q => L < q[0] + q[2] - 3 && q[0] < L + r - 3 && T < q[1] + q[3] - 3 && q[1] < T + cao - 3)) { // hết chỗ thì chỉ để chấm màu
      if (daVe.some(q => a > q[0] - 7 && a < q[0] + q[2] + 7 && b > q[1] - 7 && b < q[1] + q[3] + 7)) return;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); g.fillStyle = mau; g.beginPath(); g.arc(a, b, 4.5, 0, 7); g.fill(); return;
    }
    daVe.push([L, T, r, cao]);
    g.fillStyle = phu ? mau : '#fff'; g.beginPath(); g.roundRect(L, T, r, cao, 6); g.fill();
    if (chon) { g.strokeStyle = '#1b1a20'; g.lineWidth = 2.5; g.stroke(); }
    g.fillStyle = phu ? '#fff' : mau; g.beginPath(); g.arc(L + 11, T + 10.5, 4, 0, 7); g.fill();
    g.fillStyle = phu ? '#fff' : '#1b1a20'; g.textBaseline = 'middle'; g.fillText(ten, L + 20, T + 11.5);
    if (phu) g.fillText(phu, L + 8, T + 27);
  }

  const di = []; // phiếu báo đang bay về quản lý
  const giua = (ds, u) => { // điểm ở phần u của đường đi, kèm hướng
    const n = ds.length - 1; if (n < 1) return { x: ds[0][0], y: ds[0][1], dx: 0, dy: 1 }; const p = Math.max(0, Math.min(.9999, u)) * n, i = Math.floor(p), a = ds[i], b = ds[i + 1];
    return { x: a[0] + (b[0] - a[0]) * (p - i), y: a[1] + (b[1] - a[1]) * (p - i), dx: b[0] - a[0], dy: b[1] - a[1] };
  };
  function viTri(S, q) { // người q đang ở đâu, có hàng trên tay không
    const t = S.t - q.t0, D = (a, b, u) => giua(XUONG.duong(S, a, b), u);
    if (t < q.xa) return { ...D(XUONG.BASE(q.k, S), q.a, t / q.xa), co: 0 };
    if (S.t < q.den) { const e = (t - q.xa) / q.leg, i = Math.floor(e); return i % 2 ? { ...D(q.b, q.a, e - i), co: 0 } : { ...D(q.a, q.b, e - i), co: 1 }; }
    return { ...D(q.b, q.k && q.k !== 'cho' ? XUONG.BASE(q.k, S) : q.a, (S.t - q.den) / Math.max(.01, q.ve - q.den)), co: 0 };
  }
  function diBo(S, q, p) { // vẽ người đang đi, đẩy xe hoặc ôm hàng
    const mu = q.k === 'ql' || q.tt || (q.k === 'vc' && !q.vi) ? '#ffffff' : '#ffcf14', ao = q.k === 'ql' ? '#27408b' : q.k === 'vc' ? '#ee6a1d' : q.k && XUONG.MAY[q.k] ? AO[XUONG.MAY[q.k].khu] : q.k ? AO.kho : q.to || '#5f5b51', hang = q.g ? MAUG[q.g] || (q.g === 'inn' ? MAUG.ram : MAUG.ruot) : q.tp ? THUNG : '#fffdf6', x = p.x + p.dx * .42, y = p.y + p.dy * .42;
    const lo2 = q.g && q.g !== 'ram' && q.g !== 'inn', cho = (a, b, z, w, d, h) => lo2 ? cuon(a, b + d / 2, z, Math.min(.27, d / 2 + .02), w, hang, 0, 12) : q.tp ? thung(a, b, z, w, d, h) : hop(a, b, z, w, d, h, hang);
    const xe = () => { if (q.cc === 'may') { hop(p.x - .28, p.y - .25, .08, .56, .5, .42, '#ee8a1d'); hop(p.x - .24, p.y - .22, 1.05, .48, .44, .05, DEN); p.co ? cho(x - .3, y - .25, .1, .6, .5, .5) : hop(x - .3, y - .25, .1, .6, .5, .06, '#c08a4a'); } else if (q.cc === 'xe') { hop(x - .3, y - .25, .04, .6, .5, .08, '#c4005f'); if (p.co) cho(x - .26, y - .22, .12, .52, .44, .42); } else if (q.cc === 'tay' && p.co) cho(x - .14, y - .12, .42, .28, .24, .2); };
    if (p.co && q.l !== 'doi') ghiLo(x, y, .35, 15, { q });
    if (p.dx + p.dy < 0) { xe(); nguoi(p.x, p.y, ao, gio * 9 + (+q.id || q.id.length), { id: 'q' + q.id, q, co: p.co }, false, mu); } else { nguoi(p.x, p.y, ao, gio * 9 + (+q.id || q.id.length), { id: 'q' + q.id, q, co: p.co }, false, mu); xe(); }
  }
  let tuan = {}; // người đi lại: tổ trưởng áo trắng và những người đang chờ việc
  function diTuan(S, dt) { // tổ trưởng đi khắp xưởng; quản lý và tổ vận chuyển chưa có chuyến thì quanh quẩn gần kho; người chờ việc đi dạo
    const ks = XUONG.dsCo(S), gan = ['tp', 'kho', 'tp', 'goi'].filter(k => S.mb.vt[k]), ds0 = S.m0 ? [] : [{ id: 'tt', to: '#f4f5f6', tt: 1 }], cu = tuan, ra = []; tuan = {};
    const ql = !S.ct && quanLy(S); if (ql) { ra.push(ql); delete cu.ql; } else if (!S.ng.some(x => x.k === 'ql') && !XUONG.qlXe(S)) ds0.push({ id: 'ql', k: 'ql', gan: !S.vc });
    for (let i = 0; i < (S.vc || 0); i++) if (!S.ng.some(x => x.k === 'vc' && x.vi === i)) ds0.push({ id: 'vc' + i, k: 'vc', vi: i, gan: 1 });
    for (let i = 0; i < Math.min(4, S.cho); i++) ds0.push({ id: 'cho' + i, to: '#5f7f8c', ch: i });
    for (const q of ds0) {
      const o = q.gan ? gan : ks, moi = a => { const c = o.filter(k => k !== a && S.mb.vt[k]); return c[Math.floor(Math.random() * c.length)] || 'tp'; };
      let t = cu[q.id]; if (!t || t.mb !== S.mb || !S.mb.vt[t.a] || !S.mb.vt[t.b]) { const a = q.k === 'ql' && S.mb.vt.vp ? 'vp' : q.gan ? 'tp' : moi(''); t = { a, b: moi(a), u: 0, mb: S.mb, nghi: Math.random() * 3 }; }
      const ds = XUONG.duong(S, t.a, t.b); if (t.nghi > 0) t.nghi -= dt; else t.u += dt * (q.tt ? 1.3 : .8) / Math.max(1, ds.length - 1);
      q.dao = 1; q.cc = ''; q.nghi = t.nghi > 0;
      if (t.u >= 1) { t = { a: t.b, b: moi(t.b), u: 0, mb: S.mb, nghi: 2 + Math.random() * 5 }; ra.push({ q, ...giua([ds[ds.length - 1]], 0) }); } else ra.push({ q, ...giua(t.nghi > 0 ? [ds[0]] : ds, t.u) });
      tuan[q.id] = t;
    }
    return ra;
  }

  // QUẢN LÝ khi có việc cụ thể: đang ra gặp khách, đang đi tới máy, hoặc tự đứng máy
  let oQL = ''; // ô quản lý vừa đứng, để đi tiếp từ đúng chỗ đó
  function quanLy(S) {
    if (S.ng.some(x => x.k === 'ql') || XUONG.qlXe(S)) return null; const q = { id: 'ql', k: 'ql', dao: 1, cc: '' }, nha = XUONG.qlNha(S), D = (a, b, u) => giua(XUONG.duong(S, a, b), Math.max(0, Math.min(1, u)));
    if (S.gk) return { q, ...D(S.gk.tu, XUONG.noiTiep(S), (S.t - S.gk.t0) / Math.max(.1, S.gk.den - S.gk.t0)) };
    if (S.t < (S.qd || 0) && S.qtu) return { q, ...D(S.qtu, nha, (S.t - S.qt0) / Math.max(.1, S.qd - S.qt0)) };
    if (S.qm && S.mb.vt[S.qm]) { const a = O(S.qm), u = .4 + XUONG.ron(S.may[S.qm]) * .6, v = 1.74; q.may = S.qm; return { q, x: a.r ? a.x + v : a.x + u, y: a.r ? a.y + u : a.y + v, dx: 0, dy: 0 }; }
    if (S.moi.some(XUONG.choGap) || S.m0) { const a = O(XUONG.noiTiep(S)); return { q, x: a.x + .15, y: a.y + 1.3, dx: 0, dy: 0 }; }
    return null;
  }
  // KHÁCH: người cầm đơn tới, khách quay lại lấy hàng, và trưởng bộ phận lên xin gặp
  const AOK = ['#d6006e', '#0079a8', '#6a4fb3', '#4b6b2f', '#ee6a1d', '#12756a', '#8a5a2b'], TOCK = ['#2b2a33', '#6b4a2b', '#3a2a20', '#8d8a80'], maK = t => { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  let khachCu = {}, khachVe = []; // khách vừa xong việc thì đi ra cổng
  function khach(S) {
    if (S.ct || !S.mb.vt.vp) return []; const ra = [], a = O('vp'), nay = {}, w = a.w, DB = XUONG.DIBO, D = (p, q, u) => giua(XUONG.duong(S, p, q), Math.max(0, Math.min(1, u)));
    const cho = (id, ten, luc, them, i) => { const q = { id, kh: ten, dao: 1, cc: '', ...them }; nay[id] = q; if (S.t < luc) ra.push({ q, ...D('giao', 'vp', 1 - (luc - S.t) / DB) }); else ra.push({ q, x: a.x + 1.35 + (i % 3) * .55 - (a.r ? .3 : 0), y: a.y + 1.62 + Math.floor(i / 3) * .3, dx: 0, dy: 0 }); };
    let i = 0; for (const d of S.moi) if (XUONG.choGap(d)) cho('kh' + d.mid, d.khach, d.luc, { don: 1, mid: d.mid, buc: S.t - d.luc > XUONG.kienNhan(S) }, i++);
    for (const j of S.jobs) if (j.lay && j.hen != null && S.t > j.hen - DB) cho('kl' + j.id, j.khach, j.hen, { lay: j.id }, i++);
    if (S.dx) { const q = { id: 'dx', dxai: S.dx.ai, dao: 1, cc: '' }, u = (S.t - S.dx.t) / 4, k = S.mb.vt[S.dx.k] ? S.dx.k : 'tp'; ra.push(u < 1 ? { q, ...D(k, 'vp', u) } : { q, x: a.x + .35, y: a.y + 1.78, dx: 0, dy: 0 }); }
    for (const id in khachCu) if (!nay[id]) khachVe.push({ ...khachCu[id], don: 0, thung: khachCu[id].lay ? 1 : 0, ve: S.t }); khachCu = nay;
    khachVe = khachVe.filter(q => S.t - q.ve < DB && S.t >= q.ve); for (const q of khachVe) ra.push({ q, ...D('vp', 'giao', (S.t - q.ve) / DB) });
    return ra;
  }
  function veKhach(p) {
    const q = p.q, di2 = p.dx || p.dy, nhip = di2 ? gio * 9 : gio * 1.5 + maK(q.id) % 7;
    if (q.dxai) { nguoi(p.x, p.y, '#f4f5f6', nhip, { id: q.id, q }, true, '#ffffff'); return; }
    const h = maK(q.kh); nguoi(p.x, p.y, AOK[h % AOK.length], nhip, { id: q.id, q }, true, TOCK[(h >> 3) % TOCK.length], 1);
    if (q.don) { hop(p.x + .1, p.y + .12, .42, .22, .03, .28, '#fffdf6'); hop(p.x + .13, p.y + .15, .5, .15, .005, .03, '#00a0dc'); } else if (q.thung) thung(p.x - .16, p.y + .1, .36, .34, .28, .26);
    if (q.buc) { const [a, b] = P(p.x, p.y, 1.45); g.fillStyle = '#d6006e'; g.beginPath(); g.arc(a + 9 * phong, b, 6 * phong, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(a + 8 * phong, b - 3.6 * phong, 2 * phong, 4.4 * phong); g.fillRect(a + 8 * phong, b + 1.8 * phong, 2 * phong, 2 * phong); }
  }

  // LỜI NÓI: phóng gần thì nghe công nhân trò chuyện theo đúng việc đang xảy ra; nhìn xa chỉ nghe báo cáo
  const NOI = {
    chay: { cat: ['Cắt đều tay nhé!', 'Lô này giấy đẹp ghê', 'Coi chừng mép dao'], kem: ['Kẽm nét căng', 'Ra bản nào chắc bản đó'], in4: ['Chồng màu chuẩn rồi!', 'Xanh, hồng, vàng, đen, đủ cả', 'Mực hơi đậm, giảm chút'], in2: ['Dòng kẻ thẳng tắp', 'Máy này chạy êm thật'], inn: ['Tờ rơi nóng hổi đây', 'Hết giấy khay này nhớ thêm'],
      dc: ['Vở ra đều như đếm', 'Để ý ghim lệch nghe', 'Bìa vào khớp rồi', 'Thích nhất lúc nó chạy đều'], can: ['Màng căng, không bọt', 'Bìa bóng loáng'], be: ['Bập, bập, bập', 'Khuôn bế ăn sắc lắm'], tay: ['Xếp, vuốt, ghim!', 'Đếm lại mười cuốn một', 'Tay em nhanh nhất tổ nè'], keo: ['Keo còn nóng, đừng sờ', 'Gáy thẳng, đẹp'], lx: ['Xoắn lò xo vui tay ghê'], xen: ['Xén ba mặt là nuột', 'Mép phẳng lì luôn'], goi: ['Thùng vàng tới đây!', 'Dán băng keo cho chắc', 'Đủ cuốn rồi, đóng nắp'] },
    ranh: ['Trưa nay ăn gì ta?', 'Rảnh tay, quét máy cái đã', 'Uống miếng nước đi', 'Tối nay đá banh không?', 'Chờ hàng tổ trước nè', 'Máy nghỉ, người cũng nghỉ chút'], cho: ['Lệnh tới rồi, lên máy thôi!', 'Hàng đang về kìa'], tac: ['Hàng dồn quá trời!', 'Ai rảnh qua phụ với!'], dung: ['Máy đứng rồi, gọi tổ trưởng!', 'Để em xem kẹt chỗ nào'], canh: ['Canh máy chút, sắp xong', 'Chỉnh thêm nửa vạch nữa'], bao: ['Xong rồi, ai ghi số giùm?'],
    lo: ['Cuộn lô tới, nhường đường!', 'Nặng ghê, đẩy từ từ', 'Giấy mới về thơm phức'], thung: ['Thùng vàng ra xe nè!', 'Nhẹ tay, hàng của khách'], hang: ['Chuyển hàng qua tổ sau', 'Tránh giùm em chút!'], khong: ['Quay lại lấy chuyến nữa', 'Đi nhanh kẻo trễ'],
    ql: ['Vừa nhận đơn vừa bốc xếp, mệt nghỉ!', 'Tôi làm được, để đó cho tôi!', 'Xe tới chưa, tôi ra dỡ hàng', 'Khi nào lập tổ vận chuyển được ta?'], ql2: ['Đơn nào gấp thì làm trước nhé', 'Khoẻ hẳn từ lúc có tổ vận chuyển', 'Để tôi gọi khách chốt đơn'], vc: ['Tổ vận chuyển có mặt!', 'Có chuyến nào nữa không?', 'Xe kéo sẵn sàng rồi'], vcT: ['Chuyến này em đi, chuyến sau tới tụi bây', 'Lối đi thoáng là chở nhanh', 'Hàng xuất để riêng một bên nha'],
    tt: ['Tổ mình chạy tốt lắm!', 'Nhớ báo số nha anh em', 'Chỗ này cần thêm người không?', 'Giữ lối đi cho thoáng nhé'], di: ['Có việc gì kêu em nha', 'Đi một vòng cho giãn chân', 'Ai cần phụ không?']
  };
  const NOIK = { don: ['Có ai không ạ?', 'Mình muốn đặt in ít hàng', 'Mẫu mình cầm theo đây', 'Xưởng làm kịp không ta?'], buc: ['Chờ hơi lâu rồi đó nha', 'Quản lý đâu rồi ta?', 'Bận quá thì bớt giá cho mình nghe'], lay: ['Mình tới lấy hàng nè', 'Hàng thơm mùi mực mới'], ve: ['Cảm ơn xưởng nha!', 'Hẹn gặp lại'] };
  const NOINV = { le: ['Mời anh chị ngồi uống nước', 'Dạ xưởng nghe đây ạ'], kt: ['Đơn này lời được bao nhiêu ta?', 'Để em gọi nhắc khách trả tiền', 'Sổ sách khớp rồi'], tk: ['Mẫu này thêm chừa xén ba li', 'Khách duyệt mẫu rồi mới in nha', 'Màu này in ra sẽ đậm hơn'] };
  const NOIQL = { m0: ['Một mình cân hết!', 'Khách tới là có việc', 'Làm xong đơn này là thuê thêm người', 'Máy của mình, tự tay mình chạy'], kheo: ['Để tôi pha trà mời khách', 'Khách vui là đơn tới'], may: ['Nghe tiếng máy là biết khoẻ hay yếu', 'Để tôi chạy máy này cho'], xong: ['Chạy cái ù là tới!', 'Để đó tôi chở cho lẹ'], giao: ['Việc này giao em, tôi tin', 'Mỗi người một việc là êm'] };
  let loi = [], henNoi = 1.5; const lay = a => a[Math.floor(Math.random() * a.length)];
  function cauNoi(S, m) {
    if (m.q && m.q.nv) return lay(NOINV[m.q.nv]); if (m.q && m.q.dxai) return Math.random() < .5 ? 'Quản lý ơi, tôi xin gặp chút' : 'Tổ tôi đang kẹt, tính giúp với'; if (m.q && m.q.kh) return lay(NOIK[m.q.ve != null ? 've' : m.q.buc ? 'buc' : m.q.lay ? 'lay' : 'don']);
    if (m.q && m.q.k === 'ql' && !S.ct) { if (S.gk) return 'Tôi ra ngay đây!'; if (S.m0 && Math.random() < .8) return lay(NOIQL.m0); const n = Object.keys(XUONG.NET).filter(l => XUONG.net(S, l)); if (n.length && Math.random() < .5) return lay(NOIQL[lay(n)]); }
    if (m.q) { const q = m.q; if (q.tt) { const tac = XUONG.dsCo(S).find(k => XUONG.tinhTrang(S, k).muc === 'tac'); return tac && Math.random() < .5 ? `${XUONG.MAY[tac].ten} đang dồn hàng!` : S.thi && Math.random() < .5 ? `Thi còn ${S.thi.n - S.thi.xong} đơn nữa, cố lên!` : lay(NOI.tt); } if (q.dao && q.k === 'ql') return lay(S.vc ? NOI.ql2 : NOI.ql); if (q.dao && q.k === 'vc') return lay(q.vi ? NOI.vc : NOI.vcT); if (q.k === 'ql' && m.co && Math.random() < .4) return NOI.ql[0]; if (q.to) return lay(NOI.di); if (!m.co) return lay(NOI.khong); return lay(q.g ? NOI.lo : q.tp ? NOI.thung : NOI.hang); }
    const s = XUONG.tinhTrang(S, m.k), M = S.may[m.k], t = XUONG.loai(m.k);
    if (s.muc === 'chay') { if (M.canh > 0) return lay(NOI.canh); const con = Math.round(M.tong - M.lam); return Math.random() < .3 && con > 20 ? `Còn ${XUONG.so(con)} ${XUONG.MAY[m.k].dv} nữa thôi` : lay(NOI.chay[t]); }
    return lay(NOI[s.muc] || NOI.ranh);
  }
  // TÊN NGƯỜI: tên gọi vui, tự đặt, mỗi chỗ đứng một tên cố định
  const HO = ['Tí', 'Bống', 'Mít', 'Cò', 'Sóc', 'Gạo', 'Bắp', 'Na', 'Tôm', 'Cua', 'Mận', 'Khoai', 'Bưởi', 'Nhím', 'Đậu', 'Sen', 'Ngô', 'Ốc', 'Chanh', 'Thỏ', 'Dừa', 'Bông', 'Kẹo', 'Quýt', 'Vịt', 'Mơ', 'Tép', 'Lúa', 'Hến', 'Sữa', 'Me', 'Cốm', 'Cải', 'Ếch', 'Nấm', 'Mây', 'Gừng', 'Chíp', 'Táo', 'Cam', 'Bún', 'Ổi', 'Tiêu', 'Cún', 'Vừng', 'Nụ', 'Sáo', 'Rơm', 'Xoài', 'Chè', 'Lạc', 'Mực', 'Bơ', 'Tằm', 'Hạt', 'Bí', 'Đào', 'Nho', 'Hành', 'Sấu'];
  const tenO = (k, i) => HO[(Math.max(0, XUONG.DS.indexOf(k)) * 5 + i) % HO.length];
  function lyLich(S, m) { // [tên, việc, khoá]: khoá gắn với chỗ làm, tên người chơi đặt lưu ở S.tn theo khoá này
    let key, ten, viec; const q = m.q;
    if (m.k) { key = m.k + ':' + m.i; ten = tenO(m.k, m.i); viec = XUONG.MAY[m.k].ten; }
    else if (q.nv) { key = 'nv:' + q.nv; ten = NV[q.nv][0]; viec = NV[q.nv][1]; }
    else if (q.dxai) { key = 'dx'; ten = q.dxai; viec = 'Xin gặp quản lý'; }
    else if (q.kh) return [XUONG.tenK(S, q.kh), 'Khách hàng', 'kh:' + q.id];
    else if (q.tt) { key = 'tt'; ten = 'Bác Ba'; viec = 'Tổ trưởng'; }
    else if (q.k === 'ql') { key = 'ql'; ten = 'Anh Tư'; viec = 'Quản lý'; }
    else if (q.k === 'vc') { key = 'vc:' + (q.vi || 0); ten = HO[HO.length - 13 - (q.vi || 0)]; viec = q.vi ? 'Vận chuyển' : 'Trưởng vận chuyển'; }
    else if (q.ch != null) { key = 'cho:' + q.ch; ten = HO[HO.length - 2 - q.ch]; viec = 'Chờ việc'; }
    else if (!XUONG.MAY[q.k]) { key = 'phu:' + q.id % 5; ten = HO[HO.length - 7 - q.id % 5]; viec = 'Phụ kho'; }
    else { const i = XUONG.ron(S.may[q.k]) + S.ng.filter(x => x.k === q.k).indexOf(q); key = q.k + ':' + i; ten = tenO(q.k, i); viec = XUONG.MAY[q.k].ten; }
    return [(S.tn && S.tn[key]) || ten, viec, key];
  }
  const soNoi = {}; // khoá người -> những câu vừa nói
  function ghiNoi(S, m, chu) { const k = lyLich(S, m)[2], d = soNoi[k] = soNoi[k] || []; d.unshift({ t: S.t, chu }); d.length = Math.min(d.length, 6); }
  let toiLa = '', dangChon = '', ghe = null, gheXong = -99; // toiLa: người đang điều khiển; dangChon: người đang mở thẻ; ghe: máy quay ghé người báo cáo
  let choNoi = []; // báo cáo đang chờ tới lượt máy quay
  const DAI = 4.6;
  function chonNguoi(S) { // ưu tiên máy có chuyện, người đang chở, máy đang chạy, và chỗ chưa vừa xem
    const c = mat.filter(m => m.k !== vuaXem); if (!c.length) return mat[0]; const nang = m => m.q ? (m.co ? 5 : m.q.tt ? 3 : 1.5) : { tac: 5, dung: 6, bao: 5, chay: 4, cho: 2 }[XUONG.tinhTrang(S, m.k).muc] || .5;
    let t = c.reduce((a, m) => a + nang(m), 0) * Math.random(); return c.find(m => (t -= nang(m)) <= 0) || c[0];
  }
  let vuaXem = '';
  function noiChuyen(S, dt, chay) {
    for (const l of loi) l.t -= dt; loi = loi.filter(l => l.t > 0);
    const theo = xem === 'theo', gan = phong > 1.05, trongKhung = m => m.a > 10 && m.a < W - 10 && m.b > 40 && m.b < H + 10;
    if (chay && (henNoi -= dt) < 0) {
      if (theo) { if (!loi.length) { let m, l = choNoi.shift(); if (l && (m = mat.find(x => x.k === l.k))) loi.push({ ...l, id: m.id, t: DAI }); else if ((m = chonNguoi(S))) loi.push({ id: m.id, k: m.k, chu: cauNoi(S, m), t: DAI }); if (m && loi[0]) ghiNoi(S, m, loi[0].chu); vuaXem = m ? m.k : ''; henNoi = DAI + .5; } }
      else { henNoi = gan ? .9 + Math.random() * 1.3 : 5 + Math.random() * 4; const c = mat.filter(m => trongKhung(m) && !loi.some(l => l.id === m.id || (m.k && l.k === m.k))); if (c.length && loi.length < (gan ? 3 : 1)) { const m = lay(c); loi.push({ id: m.id, k: m.k, chu: cauNoi(S, m), t: DAI }); ghiNoi(S, m, loi[loi.length - 1].chu); } }
    }
    // tên trên đầu: phóng gần thì ai cũng có, nhìn xa thì chỉ người đang nói
    const da2 = [], noi = new Set(), va = (x, y, w, h) => da2.some(q => x < q[0] + q[2] && q[0] < x + w && y < q[1] + q[3] && q[1] < y + h);
    g.textBaseline = 'middle';
    for (const l of loi) {
      const m = mat.find(x => x.id === l.id) || (l.k && mat.find(x => x.k === l.k)); if (!m || !trongKhung(m)) continue;
      const [ten, viec] = m.ll || lyLich(S, m); g.font = '600 14px "Be Vietnam Pro",system-ui,sans-serif';
      const dong = ['']; for (const t of l.chu.split(' ')) { const c = dong[dong.length - 1], n = c ? c + ' ' + t : t; if (c && g.measureText(n).width > 170) dong.push(t); else dong[dong.length - 1] = n; }
      const w1 = Math.max(...dong.map(t => g.measureText(t).width)); g.font = '800 13px "Be Vietnam Pro",system-ui,sans-serif'; const w = Math.max(w1, g.measureText(`${ten}, ${viec}`).width) + 22, h = dong.length * 18 + 30, x = Math.max(5, Math.min(W - w - 5, m.a - w * .35)), y = Math.max(4, m.b - h - 6);
      if (va(x, y, w, h)) continue; da2.push([x, y, w, h]); noi.add(m.id); const nx = Math.max(x + 14, Math.min(x + w - 14, m.a));
      g.globalAlpha = Math.max(0, Math.min(1, l.t * 3, (DAI - l.t) * 5 + .1)); g.fillStyle = l.xong ? '#0079a8' : '#fff'; g.strokeStyle = '#1b1a20'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(x, y, w, h, 11); g.fill(); g.stroke(); g.beginPath(); g.moveTo(nx - 6, y + h - 1); g.lineTo(nx, y + h + 7); g.lineTo(nx + 6, y + h - 1); g.fill(); g.stroke(); g.fillRect(nx - 6, y + h - 3, 12, 3);
      g.fillStyle = l.xong ? '#ffe27a' : '#c4005f'; g.fillText(`${ten}, ${viec}`, x + 11, y + 15); g.font = '600 14px "Be Vietnam Pro",system-ui,sans-serif'; g.fillStyle = l.xong ? '#fff' : '#1b1a20'; dong.forEach((t, i) => g.fillText(t, x + 11, y + 34 + i * 18)); g.globalAlpha = 1;
    }
    if (phong > .92) { g.font = '700 12px "Be Vietnam Pro",system-ui,sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
      for (const m of mat.slice().sort((a, b) => b.b - a.b)) { if (noi.has(m.id) || !trongKhung(m)) continue; const t = (m.ll || lyLich(S, m))[0] + ((m.ll || [])[2] === toiLa ? ' (bạn)' : ''), w = g.measureText(t).width + 4; let y = m.b - 4; if (va(m.a - w / 2, y - 7, w, 14)) { y -= 13; if (va(m.a - w / 2, y - 7, w, 14)) continue; } da2.push([m.a - w / 2, y - 7, w, 14]); g.strokeStyle = '#fffdf6'; g.lineWidth = 3.5; g.strokeText(t, m.a, y); g.fillStyle = '#1b1a20'; g.fillText(t, m.a, y); }
      g.textAlign = 'start'; }
  }
  function hoBao(k, chu) { // máy vừa xong: đang theo người nói thì xếp hàng chờ máy quay, không thì hiện ngay
    if (sua || !SS || !SS.mb.vt[k]) return; if (xem === 'theo') { choNoi = choNoi.filter(l => l.k !== k).slice(-1); choNoi.push({ k, chu, xong: 1 }); if (loi[0] && !loi[0].xong && loi[0].t > 1.2 && loi[0].t < DAI - 2) { loi[0].t = 1.2; henNoi = Math.min(henNoi, 1.3); } return; }
    const m = mat.find(x => x.k === k); if (m) ghiNoi(SS, m, chu);
    loi = loi.filter(l => l.k !== k); if (loi.length > 3) loi.shift(); loi.push({ id: k + 0, k, chu, t: DAI, xong: 1 }); if (xem === 'toi' && m && !ghe && gio - gheXong > 9) ghe = { id: m.id, k, t: DAI };
  }

  // CHẾ ĐỘ XEM: toi = đi theo người đang điều khiển, có người báo cáo thì ghé qua rồi quay lại; theo = máy quay tới người đang nói; toan = thấy cả xưởng; tudo = để yên chỗ người chơi kéo tới
  let xem = 'toi', nghiToi = 0; const nghiQuay = p => { nghiToi = performance.now() + p; };
  function luot(S, dt) {
    let m = dangChon && mat.find(x => x.ll && x.ll[2] === dangChon);
    if (ghe && (ghe.t -= dt) <= 0) { ghe = null; gheXong = gio; }
    if (!m) { const l = xem === 'toi' ? ghe : loi[0]; m = l && (mat.find(x => x.id === l.id) || (l.k && mat.find(x => x.k === l.k))); }
    if (!m && xem === 'toi') m = mat.find(x => x.ll && x.ll[2] === toiLa) || mat.find(x => x.ll && x.ll[2].split(':')[0] === toiLa.split(':')[0]);
    if (!m) return;
    const f = tinh ? 1 : 1 - Math.pow(.13, dt), dich = W > 560 ? 1.75 : 1.5, z = phong + (dich - phong) * f * .7, X = m.a, Y = m.b; px = X - (X - px) * z / phong; py = Y - (Y - py) * z / phong; phong = z; daChinh = true; const [sx, sy] = san(X, Y), gx = .26 + .48 * Math.max(0, Math.min(1, sx / NX)), gy = .32 + .4 * Math.max(0, Math.min(1, sy / NY)); // người ở mép xưởng thì lệch khung để không lộ nhiều nền trống
    px += (W * gx - X) * f; py += (H * gy - Y) * f; kep();
  }
  let thuTu = { mb: null, ds: [] }; // thứ tự vẽ từ xa tới gần, chỉ xếp lại khi mặt bằng đổi
  const sau = (a, b) => (a.y + a.d <= b.y + .01 && b.x + b.w > a.x + .01) || (a.x + a.w <= b.x + .01 && b.y + b.d > a.y + .01);
  function xepVe(S) {
    if (!nhap && thuTu.mb === S.mb) return thuTu.ds;
    const con = XUONG.monCo(S).filter(k => k !== 'kho' && k !== 'tp').map(k => ({ k, v: O(k) })), ds = [];
    for (const nhom of ['kho', 'tp']) { const a = O(nhom); for (let y = a.y; y < a.y + a.d; y++) for (let x = a.x; x < a.x + a.w; x++) con.push({ o: x + ',' + y, nhom, v: { x, y, w: 1, d: 1 } }); }
    for (const e of S.mb.ke) { const [x, y] = e.split(',').map(Number); con.push({ o: e, nhom: 'ke', v: { x, y, w: 1, d: 1 } }); }
    while (con.length) { let i = con.findIndex(b => !con.some(a => a !== b && sau(a.v, b.v))); if (i < 0) i = 0; ds.push(con.splice(i, 1)[0]); }
    thuTu = { mb: nhap ? null : S.mb, ds }; return ds;
  }
  function phieu(k) { if (SS && SS.mb.vt[k] && di.length < 8) { const v = O(k); di.push({ a: [v.x + v.w / 2, v.y], u: 0, l: 'phieu' }); } }

  function ve(S, dt, chon, chay) {
    if ((xem === 'toi' || xem === 'theo' || dangChon) && !sua && performance.now() > nghiToi) luot(S, dt); mat = []; vatLo = []; SS = S;
    gio += chay ? dt : 0; SS = S;
    if (S.mb.w !== NX || S.mb.h !== NY) { NX = S.mb.w; NY = S.mb.h; vua(); }
    if (nhap) keoTiep();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // nền xưởng dày, bóng đổ, các phân khu
    da([P(-.2, .4, -.4), P(NX + .9, .4, -.4), P(NX + .9, NY + .7, -.4), P(-.2, NY + .7, -.4)], 'rgba(90,60,0,.22)');
    hop(-.2, -.2, -.35, NX + .4, NY + .4, .35, '#f6f3ea');
    if (sua) { // lưới sàn khi đang sắp xưởng
      g.strokeStyle = 'rgba(60,50,30,.17)'; g.lineWidth = 1; g.beginPath();
      for (let i = 0; i <= NX; i++) { g.moveTo(...P(i, 0)); g.lineTo(...P(i, NY)); } for (let i = 0; i <= NY; i++) { g.moveTo(...P(0, i)); g.lineTo(...P(NX, i)); } g.stroke();
    }
    for (const k of XUONG.monCo(S)) { const v = XUONG.vung(k, O(k)), dang = sua && chon === k; da([P(v.x + .04, v.y + .04), P(v.x + v.w - .04, v.y + .04), P(v.x + v.w - .04, v.y + v.d - .04), P(v.x + .04, v.y + v.d - .04)], dang ? (nhap && !nhap.ok ? '#f08aa8' : '#ffe27a') : SAN[XUONG.MAY[k] ? XUONG.MAY[k].khu : k === 'tp' ? 'dg' : k === 'vp' ? 'vp' : 'kho']); }
    // lối đi: nền xám xanh, viền vàng ở mép
    const n = XUONG.luoi(S.mb), la = (x, y) => x >= 0 && y >= 0 && x < NX && y < NY && n[y * NX + x] === 'd';
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) if (la(x, y)) {
      da([P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)], '#ccd3d3');
      if (!la(x, y - 1)) da([P(x, y + .03), P(x + 1, y + .03), P(x + 1, y + .11), P(x, y + .11)], '#f2b705'); if (!la(x, y + 1)) da([P(x, y + .89), P(x + 1, y + .89), P(x + 1, y + .97), P(x, y + .97)], '#f2b705');
      if (!la(x - 1, y)) da([P(x + .03, y), P(x + .11, y), P(x + .11, y + 1), P(x + .03, y + 1)], '#f2b705'); if (!la(x + 1, y)) da([P(x + .89, y), P(x + .97, y), P(x + .97, y + 1), P(x + .89, y + 1)], '#f2b705');
    }
    // tường sau và tường trái
    hop(-.2, -.35, 0, NX + .4, .15, 1.5, '#ffffff');
    for (let i = 0; i < Math.floor(NX / 2); i++) da([P(.5 + i * 2, -.2, .55), P(1.9 + i * 2, -.2, .55), P(1.9 + i * 2, -.2, 1.2), P(.5 + i * 2, -.2, 1.2)], '#8fd3ee');
    hop(-.35, -.35, 0, .15, NY + .55, .55, '#ffffff');

    const lo = {}; for (const l of S.lo) (lo[l.o] = lo[l.o] || []).push(l); // hàng theo nơi để
    const mon = k => {
      const a = O(k); if (a.c) return cong(k, a, S);
      const [w, d] = a.r ? [a.d, a.w] : [a.w, a.d], { x, y } = a, m = S.may[k], j = m && m.j, muc = m ? XUONG.tinhTrang(S, k).muc : '';
      ox = a.r ? [x, y] : null;
      const nen = mau => da([P(x + .04, y + .04), P(x + w - .04, y + .04), P(x + w - .04, y + d - .04), P(x + .04, y + d - .04)], mau), [bl] = XUONG.CO[k], X0 = x + .1, Y0 = y + .08;
      if (!sua && (muc === 'tac' || muc === 'dung')) nen('rgba(214,0,110,' + (tinh ? .3 : .24 + Math.sin(Date.now() / 260) * .1) + ')');
      else if (!sua && (muc === 'cho' || muc === 'bao')) nen('rgba(255,150,0,.28)');
      bong(X0, Y0, bl - .3, 1.1);
      VE[VE[k] ? k : XUONG.loai(k)](X0, Y0, w, d, S, !!j && !m.dung && !m.bao && chay, gio, j && m.tong ? Math.min(1, m.lam / m.tong) : 0, k);
      if (m) {
        const chay2 = j && !m.dung && chay, co = sua ? 0 : Math.min(5, XUONG.ron(m)); // người đầu tiên đi dọc máy khi máy chạy
        for (let i = 0; i < co; i++) nguoi(x + .4 + i * Math.min(.66, (bl - .55) / Math.max(1, co - 1)) + (chay2 && !i && !tinh ? (Math.sin(gio * .7 + bl) * .5 + .5) * Math.max(0, bl - 1.2 - co * .3) : 0), y + 1.62 + (i ? 0 : .12), AO[XUONG.MAY[k].khu], chay2 ? gio * 5 + i * 1.3 : i * 1.3, { id: k + i, k, i }, chay2);
        let e = 0; const cot = Math.floor((w - .1) / .72), hang = Math.floor((d - 1.35) / .6); // kiện hàng để trong khu máy, xếp từ góc phải
        for (const l of lo[k] || []) if (!l.ve) for (let q = XUONG.kienLo(S, l); q > .004 && e < cot * hang; q -= 1, e++) ghiLo(x + w - .37 - (e % cot) * .72, y + d - .33 - Math.floor(e / cot) * .6, .25, 13, { lo: l }), pallet(x + w - .68 - (e % cot) * .72, y + d - .58 - Math.floor(e / cot) * .6, Math.max(0, Math.min(1, q)) * 4, l.tp ? THUNG : '#fffdf6');
      }
      ox = null;
    };
    // Vẽ từ xa tới gần, người đi lại chen đúng lớp
    const cho = sua ? [] : S.ng.map(q => ({ q, ...viTri(S, q) })); if (!sua && !tinh) cho.push(...diTuan(S, chay ? dt : 0)); else if (!sua && !S.ct) { const q = quanLy(S); if (q) cho.push(q); }
    if (!sua) { cho.push(...khach(S)); const q = cho.find(p => p.q && p.q.k === 'ql'); if (q) oQL = Math.max(0, Math.min(NX - 1, Math.floor(q.x))) + ',' + Math.max(0, Math.min(NY - 1, Math.floor(q.y))); }
    for (const l of S.lo) if (!l.ve && l.o.includes(',') && XUONG.loaiO(S, l.o) === 'd') { const [a, b] = l.o.split(',').map(Number); cho.push({ x: a + .5, y: b + .5, dx: 0, dy: 0, dong: l }); }
    cho.sort((a, b) => a.y - b.y || a.x - b.x);
    const veDi = p => p.dong ? (ghiLo(p.x, p.y, .2, 15, { o: p.dong.o }), 0) || pallet(p.x - .3, p.y - .2, Math.min(6, XUONG.kienLo(S, p.dong) * 3), p.dong.tp ? THUNG : p.dong.g ? '#fff8e6' : '#fffdf6') : p.q.kh || p.q.dxai ? veKhach(p) : diBo(S, p.q, p);
    for (const t of xepVe(S)) { for (let i = 0; i < cho.length; i++) if (sau({ x: cho[i].x - .2, y: cho[i].y - .2, w: .4, d: .3 }, t.v)) { veDi(cho[i]); cho.splice(i--, 1); } if (t.k) mon(t.k); else ke(t.v.x, t.v.y, lo[t.o] || [], S, t.nhom); }
    cho.forEach(veDi);
    daVe = []; if (chon) nhan(chon, S, true);
    XUONG.monCo(S).filter(k => k !== chon).sort((a, b) => gapNhan(S, b) - gapNhan(S, a)).forEach(k => nhan(k, S, false));
    if (!sua) noiChuyen(S, dt, chay);
    for (const o of di) {
      o.u += dt;
      if (o.l === 'phieu') { const [a, b] = P(o.a[0], o.a[1], 1.6), u = Math.min(1, o.u), e = u * u; const X = a + (W / 2 - a) * e, Y = b + (-20 - b) * e; g.save(); g.translate(X, Y); g.rotate(-.2 + u * .5); g.fillStyle = '#00a0dc'; g.fillRect(-10, -12, 20, 25); g.fillStyle = '#fff'; g.fillRect(-8, -10, 16, 21); g.strokeStyle = '#00a0dc'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-4, 0); g.lineTo(-1, 4); g.lineTo(5, -4); g.stroke(); g.restore(); }
    }
    for (let i = di.length; i--;) if (di[i].u >= 1) di.splice(i, 1);
    if (sua && chon && !XUONG.CONG[chon]) { const [a, b] = nam(); g.fillStyle = '#fff'; g.strokeStyle = '#1b1a20'; g.lineWidth = 3; g.beginPath(); g.arc(a, b, 11, 0, 7); g.fill(); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(a - 4, b - 4); g.lineTo(a + 4, b + 4); g.moveTo(a + 4, b); g.lineTo(a + 4, b + 4); g.lineTo(a, b + 4); g.stroke(); } // núm kéo góc để đổi cỡ
  }

  const nam = () => { const a = O(suaChon); return P(a.x + a.w, a.y + a.d); };
  const co = () => [NX * EX[0] + NY * -EY[0], NX * EX[1] + NY * EY[1]];
  function kep() { // không cho kéo xưởng ra khỏi màn hình
    const [KW, KH] = co();
    const L = px + NY * EY[0] * phong, T = py - 45 * phong, w = KW * phong, h = (KH + 60) * phong, le = 60;
    if (w <= W) px += Math.max(0, -L) + Math.min(0, W - (L + w)); else px += Math.min(0, le - L) + Math.max(0, W - le - (L + w));
    if (h <= H) py += Math.max(0, -T) + Math.min(0, H - (T + h)); else py += Math.min(0, le - T) + Math.max(0, H - le - (T + h));
  }
  let daChinh = false; // người chơi đã tự kéo hoặc phóng thì giữ nguyên khung nhìn
  function vua() { // vừa khung, ưu tiên thấy hết chiều ngang
    const [KW, KH] = co();
    phong = Math.max(.76, Math.min((W - 14) / KW, 1.9), Math.min((H - 20) / (KH + 60), 1.9) * .6);
    if (sua) phong = Math.max(.5, Math.min((W - 14) / KW, 1.9));
    else if (xem === 'toan') phong = Math.min((W - 14) / KW, (H - 20) / (KH + 60), 2);
    else if (W > H && W > 560) phong = Math.min((H - 16) / (KH + 60), (W - 16) / KW, 2);
    px = (W - KW * phong) / 2 - NY * EY[0] * phong; py = sua ? (KH * phong < H - 60 ? 50 + (H - 60 - KH * phong) / 2 : 54) : (KH + 60) * phong < H ? (H - (KH + 60) * phong) / 2 + 45 * phong : 50 * phong; kep();
  }
  function khung() { const r = c.getBoundingClientRect(); if (!r.width || !r.height) return; const cu = W; W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; if (Math.abs(cu - W) > 2 || !daChinh) vua(); else kep(); }
  function toi(k) { if (!SS || !SS.mb.vt[k]) return; daChinh = true; nghiQuay(7000); const v = O(k), [a, b] = P(v.x + v.w / 2, v.y + v.d / 2, .5); px += W / 2 - a; py += H / 2 - b; kep(); }
  function trung(X, Y) { // chạm trúng máy nào
    let hay = null, gan = 1e9;
    if (dungCu) return null;
    for (const t of xepVe(SS)) if (t.o && !(sua && t.nhom === 'ke')) { const { x, y } = t.v, [a, b] = P(x + .5, y + .5, .7), l = 21 * phong; if (Math.abs(X - a) < l && Math.abs(Y - b) < l * 1.4) { const e = Math.hypot(X - a, Y - b); if (e < gan) { gan = e; hay = sua ? t.nhom : t.o; } } }
    for (const k of XUONG.monCo(SS)) { if (k === 'kho' || k === 'tp') continue; const { x, y, w, d } = O(k), h = CAO[k], a = P(x, y, h + 1), b = P(x + w, y + d + .5), l = Math.min(a[0], P(x, y + d)[0]) - 6, r = b[0] + 12; if (X >= l && X <= r && Y >= a[1] && Y <= b[1] + 6) { const e = Math.abs(Y - (a[1] + b[1]) / 2); if (e < gan) { gan = e; hay = k; } } }
    return hay;
  }
  function vatTai(X, Y) { // ngón tay chạm trúng người hay lô hàng nào, gần nhất theo tỉ lệ
    let hay = null, gan = 1; const thu1 = (dx, dy, rx, ry, v) => { const e = Math.hypot(dx / rx, dy / ry); if (e < gan) { gan = e; hay = v; } }, s = phong * 1.05;
    for (const m of mat) if (m.ll) thu1(X - m.a, Y - (m.b + 15 * s), Math.max(13, 9 * s), Math.max(20, 17 * s), { l: 'nguoi', key: m.ll[2] });
    for (const v of vatLo) thu1(X - v.a, Y - v.b, Math.max(12, v.r), Math.max(12, v.r), { l: 'hang', o: v.o, j: v.q ? v.q.j : v.lo ? v.lo.j : 0, g: v.q ? v.q.g : 0, q: v.q ? v.q.id : 0 });
    return hay;
  }
  function thongTin(key) { const m = mat.find(x => x.ll && x.ll[2] === key); return { key, ten: m && m.ll[0], viec: m && m.ll[1], k: m && m.k, i: m && m.i, q: m && m.q, co: m && m.co, noi: soNoi[key] || [] }; }
  function thu(f, X, Y) { const n = Math.max(.45, Math.min(2.6, phong * f)); px = X - (X - px) * n / phong; py = Y - (Y - py) * n / phong; phong = n; daChinh = true; kep(); }

  /* sắp xưởng: chạm để chọn, kéo món đang chọn để dời */
  const san = (X, Y) => { const a = (X - px) / phong, b = (Y - py) / phong; const D = EX[0] * EY[1] - EY[0] * EX[1]; return [(EY[1] * a - EY[0] * b) / D, (EX[0] * b - EX[1] * a) / D]; };
  let suaChon = null, xongKeo = () => {}, dungCu = '', toO = () => {}, oTruoc = ''; // dungCu: đang tô ô nào (duong, xoaDuong, ke, xoaKe)
  const toTai = p => { const [a, b] = san(...p), e = Math.floor(a) + ',' + Math.floor(b); if (e !== oTruoc) { oTruoc = e; toO(Math.floor(a), Math.floor(b)); } };
  function keoTiep() { // gọi mỗi khung hình, kéo sát mép thì sàn tự trôi
    const [X, Y] = nhap.tay, m = 34, v = 5;
    if (nhap.dong) { if (X < m) px += v; if (X > W - m) px -= v; if (Y < m) py += v; if (Y > H - m) py -= v; kep(); }
    const [a, b] = san(X, Y); if (nhap.keoCo) { const t = XUONG.thuCo(SS, nhap.k, a, b); nhap.c = t.c; nhap.ok = t.ok; return; }
    const t = XUONG.thuDat(SS, nhap.k, a + nhap.lx, b + nhap.ly); nhap.v = t.v; nhap.ok = t.ok;
  }

  function gan(canvas, chamMay) {
    c = canvas; g = c.getContext('2d'); tinh = matchMedia('(prefers-reduced-motion: reduce)').matches;
    new ResizeObserver(khung).observe(c); khung();
    const ng = new Map(); let daBao = false, di0 = 0, kc = 0, giuaHai = null;
    const vt = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener('pointerdown', e => { ng.set(e.pointerId, vt(e)); nghiQuay(8000); di0 = ng.size > 1 ? 99 : 0; kc = 0; if (ng.size === 1) daBao = false;
      if (ng.size > 1) { nhap = null; oTruoc = ''; giuaHai = null; }
      else if (sua && dungCu) { oTruoc = ''; toTai(vt(e)); }
      else if (sua && suaChon && !XUONG.CONG[suaChon] && Math.hypot(vt(e)[0] - nam()[0], vt(e)[1] - nam()[1]) < 24) nhap = { k: suaChon, v: SS.mb.vt[suaChon], c: XUONG.coMon(SS, suaChon), keoCo: true, ok: true, tay: vt(e) };
      else if (sua && suaChon && trung(...vt(e)) === suaChon) { const a = O(suaChon), [X, Y] = san(...vt(e)); nhap = { k: suaChon, v: SS.mb.vt[suaChon], ok: true, tay: vt(e), lx: a.x + a.w / 2 - X, ly: a.y + a.d / 2 - Y }; }
      try { c.setPointerCapture(e.pointerId); } catch (_) {} });
    c.addEventListener('pointermove', e => {
      const o = ng.get(e.pointerId); if (!o) return; nghiQuay(8000); const n = vt(e);
      if (nhap) { di0 += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]); nhap.tay = n; if (di0 > 8) nhap.dong = true; }
      else if (ng.size === 1 && sua && dungCu) toTai(n);
      else if (ng.size === 1) { px += n[0] - o[0]; py += n[1] - o[1]; di0 += Math.abs(n[0] - o[0]) + Math.abs(n[1] - o[1]); if (di0 > 9) { daChinh = true; if (!daBao && !sua) { daBao = true; chamMay(null, true); } } kep(); }
      ng.set(e.pointerId, n);
      if (ng.size === 2) { const [a, b] = [...ng.values()], k = Math.hypot(a[0] - b[0], a[1] - b[1]); const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (giuaHai) { px += m[0] - giuaHai[0]; py += m[1] - giuaHai[1]; } giuaHai = m; if (kc) thu(k / kc, ...m); kc = k; }
    });
    const tha = e => { const o = ng.get(e.pointerId); ng.delete(e.pointerId); kc = 0; giuaHai = null;
      if (nhap) { const q = nhap; if (q.dong && e.type === 'pointerup') keoTiep(); nhap = null; if (q.dong) { if (e.type === 'pointerup') xongKeo(q.k, q.v, q.ok, q.keoCo && q.c); return; } }
      if (o && e.type === 'pointerup' && di0 < 9) { chamMay(trung(...o), false, sua ? null : vatTai(...o)); } };
    c.addEventListener('pointerup', tha); c.addEventListener('pointercancel', tha);
    c.addEventListener('wheel', e => { e.preventDefault(); nghiQuay(8000); thu(e.deltaY < 0 ? 1.12 : .89, ...vt(e)); }, { passive: false });
  }
  return { oQL: () => oQL, tenVP, thongTin, toiLa: k => { toiLa = k; }, chon: k => { if (k !== dangChon) { dangChon = k; if (k) nghiToi = 0; } }, veToi: () => { nghiToi = 0; ghe = null; }, ten: b => { hienTen = b; }, hoBao, xem: x => { xem = x; nghiToi = 0; loi = []; henNoi = .3; daChinh = false; vua(); }, toanCanh: () => { nghiQuay(3500); daChinh = false; vua(); },  gan, ve, phieu, toi, sua: (b, k, f, t) => { if (b !== sua) { sua = b; EX = b ? [34, 0] : [34, 9]; EY = b ? [0, 34] : [-9, 27]; EZ = b ? 0 : 26; daChinh = false; vua(); } suaChon = k; if (f) xongKeo = f; if (t) toO = t; if (b) di.length = 0; else { nhap = null; dungCu = ''; } }, cu: c => { dungCu = c; }, thu: f => (nghiQuay(8000), thu)(f, W / 2, H / 2) };
})();
