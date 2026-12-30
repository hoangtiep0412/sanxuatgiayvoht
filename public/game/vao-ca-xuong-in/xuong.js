// BỘ MÁY XƯỞNG: luật chơi, không đụng tới màn hình.
// Mọi thay đổi do người hay máy làm đều đi qua lam(S, việc, dữ liệu),
// nên sau này chơi chung chỉ cần gửi đúng các lệnh đó qua mạng.
const XUONG = (() => {
  const CA = 480; // phút làm việc một ngày: 7:00-11:00 và 13:00-17:00

  const KHU = { kho: 'Kho và cắt', in: 'In', dc: 'Dây chuyền', gc: 'Gia công', ht: 'Hoàn thiện', dg: 'Đóng gói' };

  // Các con số dưới đây là số ước lượng để chơi, người chơi chỉnh được trong Cài đặt.
  const TRE_SO = 120;
  // need: số người đủ máy, v: đơn vị mỗi giờ, canh: phút canh máy, gia: tiền nâng cấp (triệu)
  const MAY = {
    kem: { ten: 'Ra kẽm', khu: 'in', need: 1, v: 9, dv: 'bản', canh: 4, gia: 60 },
    cat: { ten: 'Cắt lô', khu: 'kho', need: 2, v: 6000, dv: 'tờ', canh: 6, gia: 70 },
    in4: { ten: 'In 4 màu', khu: 'in', need: 2, v: 3000, dv: 'tờ', canh: 30, gia: 160 },
    in2: { ten: 'In 2 màu', khu: 'in', need: 2, v: 7000, dv: 'tờ', canh: 20, gia: 110 },
    inn: { ten: 'In nhanh', khu: 'in', need: 1, v: 900, dv: 'tờ', canh: 3, gia: 50 },
    dc: { ten: 'Dây chuyền vở', khu: 'dc', need: 5, v: 2000, dv: 'cuốn', canh: 120, gia: 200 },
    can: { ten: 'Cán màng', khu: 'gc', need: 1, v: 1500, dv: 'tờ', canh: 6, gia: 50 },
    be: { ten: 'Bế', khu: 'gc', need: 1, v: 1300, dv: 'tờ', canh: 12, gia: 60 },
    tay: { ten: 'Ghép bìa, ghim', khu: 'ht', need: 3, v: 675, dv: 'cuốn', canh: 2, gia: 30 },
    keo: { ten: 'Ép keo, may', khu: 'ht', need: 2, v: 1100, dv: 'cuốn', canh: 8, gia: 60 },
    lx: { ten: 'Lò xo', khu: 'ht', need: 2, v: 700, dv: 'cuốn', canh: 6, gia: 45 },
    xen: { ten: 'Cắt xén', khu: 'ht', need: 1, v: 2600, dv: 'cuốn', canh: 4, gia: 50 },
    goi: { ten: 'Đóng gói', khu: 'dg', need: 3, v: 3600, dv: 'cuốn', canh: 2, gia: 40 }
  };
  // Máy mua thêm (số 2, số 3): chạy song song, chung hàng lệnh chờ với máy gốc. gm: giá mua (triệu, số bịa). Thêm máy mới thì nối vào CUỐI danh sách, vì tên người và mã mặt bằng tính theo thứ tự này
  for (const [k, goc, gm] of [['cat2', 'cat', 110], ['in42', 'in4', 240], ['in22', 'in2', 170], ['dc2', 'dc', 300], ['tay2', 'tay', 40],
    ['kem2', 'kem', 80], ['inn2', 'inn', 45], ['can2', 'can', 75], ['be2', 'be', 90], ['keo2', 'keo', 90], ['lx2', 'lx', 65], ['xen2', 'xen', 45], ['goi2', 'goi', 50],
    ['cat3', 'cat', 130], ['in43', 'in4', 290], ['in23', 'in2', 205], ['dc3', 'dc', 360], ['tay3', 'tay', 50], ['kem3', 'kem', 95], ['inn3', 'inn', 55], ['can3', 'can', 90], ['be3', 'be', 110], ['keo3', 'keo', 110], ['lx3', 'lx', 80], ['xen3', 'xen', 55], ['goi3', 'goi', 60]]) MAY[k] = { ...MAY[goc], ten: MAY[goc].ten + ' số ' + k.slice(-1), goc, gm };
  const DS = Object.keys(MAY), loai = k => MAY[k].goc || k;
  // CẤP XƯỞNG: mỗi cấp mở thêm máy (may) và mặt hàng (hang, vị trí trong HANG). nen: chi phí cố định một ngày, von: vốn góp khi lên cấp, noTD: vay tối đa, am: âm quá mức này hai ngày liền là hết vốn
  const CAP = [null,
    { ten: 'Tiệm in nhỏ', may: ['inn', 'tay', 'xen', 'goi'], hang: [2, 9], nen: 2, von: 0, noTD: 50, am: 30, thu: 40, dung: 8, thuong: 4, cau: 1, chu: 'In nhanh, ghép bìa với ruột rồi ghim, cắt xén, đóng gói. Quản lý tự bốc xếp.' },
    { ten: 'Xưởng gia đình', may: ['kem', 'cat', 'in2'], hang: [1, 3], nen: 3, von: 60, noTD: 80, am: 50, thu: 90, dung: 10, thuong: 6, cau: 1, chu: 'Thêm cắt lô, in 2 màu, và lập được bộ phận vận chuyển. Nhiều tổ hơn nên báo số chậm là hàng nằm chờ.' },
    { ten: 'Xưởng vở', may: ['in4', 'dc'], hang: [0], nen: 5, von: 120, noTD: 150, am: 80, thu: 200, dung: 12, thuong: 10, cau: .95, chu: 'Thêm in 4 màu và dây chuyền vở. Mỗi đơn vở phải chọn chạy dây chuyền hay làm tay.' },
    { ten: 'Nhà in offset', may: ['can', 'be', 'keo', 'lx'], hang: [4, 5, 6, 7, 8], nen: 6, von: 120, noTD: 150, am: 80, thu: 260, dung: 14, thuong: 12, cau: .9, chu: 'Thêm cán màng, bế, ép keo, lò xo và nhận in hộ. Nhiều loại đơn chen nhau.' },
    { ten: 'Nhà máy', may: [], hang: [], nen: 10, von: 200, noTD: 250, am: 120, thu: 350, dung: 16, thuong: 15, cau: .75, chu: 'Mua được xe 12 kiện và mở ca đêm. Chi phí mỗi ngày cũng tăng.' },
    { ten: 'Thương hiệu vở', may: [], hang: [], nen: 14, von: 200, noTD: 300, am: 150, thu: 400, dung: 16, thuong: 18, cau: .7, chu: 'Tự ra mẫu vở, in trước mùa rồi bán qua đại lý và sàn.' }];
  const CAPMAY = {}, CAPHANG = {}; CAP.forEach((c, i) => { if (c) { for (const k of c.may) CAPMAY[k] = i; for (const h of c.hang) CAPHANG[h] = i; } });
  const nac = S => CAP[S.cap || 4], bang = (S, d) => (S.cap || 4) >= d;
  const NGUOI = { kem: 1, cat: 2, in4: 2, in2: 2, inn: 1, dc: 5, can: 1, be: 1, tay: 2, keo: 1, lx: 1, xen: 1, goi: 2 };
  const coMay = (S, k) => MAY[k].goc ? !!S.may[k].co : bang(S, CAPMAY[k]), dsCo = S => DS.filter(k => coMay(S, k));

  const GIAY = {
    ruot: { ten: 'Cuộn giấy viết', dv: 'kg', lo: 1000, gia: 20 },
    bia: { ten: 'Cuộn giấy couche', dv: 'kg', lo: 500, gia: 12 },
    ram: { ten: 'Giấy ram in nhanh', dv: 'ram', lo: 20, gia: 1.6 }
  };

  // buoc: [máy, số đơn vị cho một sản phẩm, số cố định]; giay: máy nào dùng bao nhiêu giấy cho một sản phẩm
  const HANG = [
    { ten: 'Vở trường ghim', dv: 'cuốn', q: [600, 5000], gia: 5.6, mo: 0, khach: 't',
      buoc: [['kem', 0, 4], ['cat', 1 / 8], ['in4', 1 / 8], ['dc', 1], ['goi', 1]], giay: { cat: { bia: .022 }, dc: { ruot: .13 } } },
    { ten: 'Giấy văn phòng', dv: 'ram', q: [250, 800], gia: 60, mo: 0, khach: 'v',
      buoc: [['cat', 8], ['goi', 1]], giay: { cat: { ruot: 2.4 } } },
    { ten: 'Tờ gấp in nhanh', dv: 'bản', q: [200, 900], gia: 5, mo: 0, khach: 'v',
      buoc: [['inn', 1], ['xen', 1], ['goi', 1]], giay: { inn: { ram: .004 } } },
    { ten: 'Hoá đơn, biểu mẫu', dv: 'quyển', q: [120, 400], gia: 33, mo: 2, khach: 'v',
      buoc: [['kem', 0, 2], ['cat', 12], ['in2', 12], ['tay', 1], ['xen', 1], ['goi', 1]], giay: { cat: { ruot: .35 } } },
    { ten: 'Kẹp file bế', dv: 'cái', q: [600, 2600], gia: 7, mo: 3, khach: 'v',
      buoc: [['kem', 0, 4], ['cat', .5], ['in4', .5], ['can', .5], ['be', .5], ['goi', 1]], giay: { cat: { bia: .09 } } },
    { ten: 'Vở thếp ép keo', dv: 'cuốn', q: [500, 1400], gia: 18, mo: 5, khach: 'c',
      buoc: [['kem', 0, 4], ['cat', 3], ['in4', 1 / 8], ['in2', 3], ['tay', 1], ['keo', 1], ['xen', 1], ['goi', 1]], giay: { cat: { ruot: .4, bia: .03 } } },
    { ten: 'Catalogue ghim', dv: 'cuốn', q: [400, 1500], gia: 15, mo: 7, khach: 'v',
      buoc: [['kem', 0, 8], ['cat', 1], ['in4', 1], ['can', .15], ['tay', 1], ['xen', 1], ['goi', 1]], giay: { cat: { bia: .25 } } },
    { ten: 'Sổ lò xo', dv: 'cuốn', q: [250, 900], gia: 25, mo: 9, khach: 'c',
      buoc: [['kem', 0, 4], ['cat', 3], ['in4', 1 / 6], ['can', 1 / 6], ['in2', 3], ['tay', 1], ['xen', 1], ['lx', 1], ['goi', 1]], giay: { cat: { ruot: .35, bia: .05 } } },
    { ten: 'Sách, tài liệu', dv: 'cuốn', q: [200, 600], gia: 38, mo: 11, khach: 'v',
      buoc: [['kem', 0, 6], ['cat', 6], ['in2', 6], ['tay', 1], ['keo', 1], ['xen', 1], ['goi', 1]], giay: { cat: { ruot: .6, bia: .03 } } },
    { ten: 'Sổ tay ghim', dv: 'cuốn', q: [80, 260], gia: 17, mo: 0, khach: 'v',
      buoc: [['inn', 4], ['tay', 1], ['xen', 1], ['goi', 1]], giay: { inn: { ram: .009 } } }
  ];
  // Vở trường làm tay: in ruột ở máy 2 màu, xếp, ghim và siết ở cùng một tổ (nặng hơn 1,25 lần), rồi xén, đóng gói
  const VOTAY = { buoc: [['kem', 0, 6], ['cat', 1.125], ['in4', 1 / 8], ['in2', 1], ['tay', 1, 0, 1.25], ['xen', 1], ['goi', 1]], giay: { cat: { bia: .022, ruot: .13 } } };
  const themMang = b => { const i = b.findIndex(x => x[0] === 'in4'); return i < 0 || b.some(x => x[0] === 'can') ? b : [...b.slice(0, i + 1), ['can', b[i][1]], ...b.slice(i + 1)]; };
  const TUYEN = HANG.map((p, h) => ({ dc: [p.buoc, themMang(p.buoc)], tay: h ? [p.buoc, themMang(p.buoc)] : [VOTAY.buoc, themMang(VOTAY.buoc)] }));
  const buocCua = j => TUYEN[j.h][j.tuyen === 'tay' ? 'tay' : 'dc'][j.mang ? 1 : 0], giayCua = j => (j.h === 0 && j.tuyen === 'tay' ? VOTAY : HANG[j.h]).giay || {};
  const nang = (j, i) => buocCua(j)[i][3] || 1;
  const KHACH = {
    t: ['Trường Cầu Vồng', 'Trường Đom Đóm', 'Trường Bút Chì', 'Trường Giấy Trắng', 'Trường Diều Giấy', 'Trường Hạt Mưa', 'Trường Lá Bàng'],
    v: ['Tiệm bánh Ú Nu', 'Trà Lá Non', 'Nhà sách Góc Hẻm', 'Xưởng mộc Cộc Cộc', 'Phòng khám Khoẻ Re', 'Văn phòng Tí Tách', 'Quán Cơm Ba Bát'],
    c: ['Kho công ty', 'Đại lý miền Bắc', 'Đại lý miền Trung']
  };

  // XE GIAO: XA là số phút một lượt tới khách (giả định). Mỗi xe tối đa CHUYEN chuyến một ngày
  const XA = { 'Trường Cầu Vồng': 15, 'Trường Đom Đóm': 25, 'Trường Bút Chì': 20, 'Trường Giấy Trắng': 40, 'Trường Diều Giấy': 35, 'Trường Hạt Mưa': 60, 'Trường Lá Bàng': 50,
    'Tiệm bánh Ú Nu': 10, 'Trà Lá Non': 15, 'Nhà sách Góc Hẻm': 20, 'Xưởng mộc Cộc Cộc': 45, 'Phòng khám Khoẻ Re': 25, 'Văn phòng Tí Tách': 15, 'Quán Cơm Ba Bát': 10, 'Kho công ty': 10, 'Kho vở nhà mình': 10, 'Đại lý miền Bắc': 110, 'Đại lý miền Trung': 90 };
  // HỒ SƠ KHÁCH: khoá luôn là tên gốc. S.tk tên người chơi đặt, S.xk số phút một lượt người chơi chỉnh, S.ks { dung, tre, uy } lịch sử. Xe chạy 30 km mỗi giờ
  const KMPHUT = .5, UYKHACH = { 'Trường Cầu Vồng': 90, 'Trường Đom Đóm': 85, 'Trường Bút Chì': 88, 'Trường Giấy Trắng': 95, 'Trường Diều Giấy': 75, 'Trường Hạt Mưa': 55, 'Trường Lá Bàng': 82,
    'Tiệm bánh Ú Nu': 78, 'Trà Lá Non': 72, 'Nhà sách Góc Hẻm': 88, 'Xưởng mộc Cộc Cộc': 50, 'Phòng khám Khoẻ Re': 94, 'Văn phòng Tí Tách': 80, 'Quán Cơm Ba Bát': 66, 'Kho công ty': 98, 'Đại lý miền Bắc': 58, 'Đại lý miền Trung': 90 };
  const NHOMK = { t: 'Trường học', v: 'Cửa hàng, văn phòng', c: 'Công ty, đại lý' }, nhomK = k => Object.keys(KHACH).find(n => KHACH[n].includes(k));
  const tenK = (S, k) => (S.tk && S.tk[k]) || k, phutK = (S, k) => (S.xk && S.xk[k]) || XA[k] || 30, kmK = (S, k) => phutK(S, k) * KMPHUT;
  const hoSo = (S, k) => { S.ks = S.ks || {}; return S.ks[k] = S.ks[k] || { dung: S.kh[k] || 0, tre: 0, uy: UYKHACH[k] || 80 }; };
  const xemKhach = (S, k) => ({ ten: tenK(S, k), nhom: NHOMK[nhomK(k)] || '', tinh: KTINH[k] || '', than: than(S, k), phut: phutK(S, k), km: kmK(S, k), ...((S.ks || {})[k] || { dung: S.kh[k] || 0, tre: 0, uy: UYKHACH[k] || 80 }) });
  function suaKhach(S, d) { // sửa tên hoặc khoảng cách (km) của khách d.k; đang thi thì khoá
    if (S.ct || !nhomK(d.k)) return false;
    if (d.ten != null) { const t = String(d.ten).replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 26); if (Object.values(KHACH).flat().some(k => k !== d.k && tenK(S, k).toLowerCase() === t.toLowerCase())) return false; S.tk = { ...S.tk }; if (t && t !== d.k) S.tk[d.k] = t; else delete S.tk[d.k]; }
    if (d.km != null) { const n = Number(d.km); if (!(n >= 1 && n <= 100)) return false; S.xk = { ...S.xk }; const p = Math.round(n / KMPHUT); if (p === XA[d.k]) delete S.xk[d.k]; else S.xk[d.k] = p; }
    return true;
  }
  const xa = (S, j) => phutK(S, j.khach), XE = { nho: { ten: 'Xe 4 kiện', suc: 4, gia: 90 }, lon: { ten: 'Xe 12 kiện', suc: 12, gia: 200 }, thue: { ten: 'Xe thuê', suc: 12 }, bagac: { ten: 'Xe ba gác thuê', suc: 2 }, may: { ten: 'Xe máy của quản lý', suc: 1 } }, THUEBG = .5, xeNha = S => S.xeg.filter(x => XE[x.l].gia), giaXe = (S, l) => l === 'nho' && !S.ct && !xeNha(S).length ? 45 : XE[l].gia, CHUYEN = 4, THUE = 3, MAXXE = 6;

  // MÙA VỤ, giả định để chơi: bốn ngày là một tháng, bắt đầu từ tháng 5. cau: mức đặt hàng, hop: loại hàng được hỏi nhiều (vị trí trong HANG)
  const NT = 4, MUA = [
    [.85, [7, 2], 'Sổ, lịch và tờ rơi đầu năm. Vở học sinh chậm.'], [.75, [2, 6], 'Sau Tết vắng đơn, hợp để bảo trì máy và học nghề.'], [.95, [0, 5], 'Đại lý bắt đầu đặt vở mẫu mới.'],
    [1.1, [0, 5], 'Các trường gửi mẫu bìa cho năm học tới.'], [1.2, [0, 5], 'Đơn vở bắt đầu dồn về.'], [1.35, [0, 5], 'Cao điểm vở. Giấy và dây chuyền dễ thiếu.'],
    [1.45, [0, 5], 'Đông đơn nhất năm. Giữ hạn giao là khó nhất.'], [1.35, [0, 2], 'Nước rút trước khai giảng.'], [1.05, [0, 7], 'Đơn bổ sung đầu năm học.'],
    [1, [7, 6], 'Mùa sổ và catalogue.'], [1.1, [7, 6, 2], 'Doanh nghiệp đặt quà và ấn phẩm cuối năm.'], [1.15, [7, 2, 8], 'In nhanh và sổ cuối năm.']];
  const ky = S => Math.floor((ngay(S.t) - 1) / NT), thang = S => (4 + ky(S)) % 12 + 1, mua = S => MUA[thang(S) - 1];

  // MẶT BẰNG: sàn chia ô vuông, mỗi ô chỉ là một thứ: khu máy, kho, kệ, lối đi hoặc ô trống.
  // S.mb không sửa tại chỗ mà luôn thay bằng bản mới, nhờ vậy lưới và đường đi tính một lần rồi dùng lại.
  // CO: cỡ nhỏ nhất [dài, sâu] khi chưa xoay; RONG: cỡ lúc mới dựng
  const CO = { kho: [2, 2], tp: [2, 2], vao: [3, 2], giao: [3, 2], cat: [3, 2], kem: [2, 2], in4: [6, 2], in2: [4, 2], inn: [2, 2],
    dc: [9, 2], can: [3, 2], be: [2, 2], tay: [3, 2], keo: [2, 2], lx: [2, 2], xen: [2, 2], goi: [3, 2] };
  const RONG = { kho: [5, 3], tp: [4, 3], goi: [4, 3] }, TOIDA = 14;
  const GOC = Object.keys(CO); for (const k of DS) if (MAY[k].goc) CO[k] = CO[MAY[k].goc]; CO.vp = [2, 2]; // vp: phòng tiếp khách, dài thêm khi có các phòng của văn phòng
  const MON = Object.keys(CO), monCo = S => MON.filter(k => S.mb.vt[k]), CONG = { vao: 1, giao: 1 }, GH = { w: [10, 28], h: [8, 36] }, GIASAN = .25;
  const coMon = (S, k) => (S.mb.co && S.mb.co[k]) || RONG[k] || CO[k];
  const oc = (x, y) => x + ',' + y, tach = e => e.split(',').map(Number), laO = e => e.includes(',');
  // vt: máy và kho [x, y, xoay]; cổng [cạnh, vị trí dọc cạnh], cạnh t trái, p phải, x phía xa, d phía gần
  const mauGoc = {};
  function mbGoc(cap = 4, vp = true) { const cap0 = cap; cap = Math.floor(cap); const kh = cap0 + (vp ? 'v' : ''); // mặt bằng mẫu của mỗi cấp cũng do phần tự xếp dựng ra
    if (!mauGoc[kh]) { const vt = {}; for (const k of MON) if (k === 'vp' ? vp : !MAY[k] || (!MAY[k].goc && CAPMAY[k] <= cap)) vt[k] = [0, 0, 0]; mauGoc[kh] = xepMB({ w: 16, h: 8, co: {}, duong: [], ke: ['0,0', '0,0', '0,0', '0,0'], vt }); }
    return JSON.parse(JSON.stringify(mauGoc[kh]));
  }
  // TỰ XẾP CẢ XƯỞNG: đặt máy thành từng dãy theo dòng hàng chạy, chừa lối đi giữa các dãy, kệ lẻ dồn về gần kho thành phẩm
  const THUTU = ['kho', 'cat', 'kem', 'inn', 'in4', 'in2', 'dc', 'can', 'be', 'tay', 'keo', 'lx', 'xen', 'goi', 'tp', 'vp'].flatMap(k => [k, ...DS.filter(x => MAY[x].goc === k)]);
  function xepMB(mb) {
    const T = { mb }, day = [[]]; let x = 4;
    for (const k of THUTU) if (mb.vt[k]) { const [L] = coMon(T, k); if (x + L > mb.w) { day.push([]); x = 0; } day[day.length - 1].push([k, x]); x += L + 1; }
    if (x + 3 > mb.w) day.push([]);
    const cao = day.map(d => Math.max(2, ...d.map(a => coMon(T, a[0])[1]))), can = cao.reduce((a, n) => a + n + 1, 0);
    for (let h = Math.max(mb.h, can); h <= GH.h[1]; h++) {
      const vt = { vao: ['t', 0] }; let y = 0, du = h - can;
      day.forEach((d, i) => { for (const [k, x] of d) vt[k] = [x, y, 0]; if (i === day.length - 1) vt.giao = ['p', y]; const g = Math.min(du, 1); du -= g; y += cao[i] + 1 + g; });
      const m = tuDuong({ ...mb, h, vt, ke: [], duong: [] }), kq = mb.ke.length ? themKe(m, mb.ke.length) : m; if (kq) return tuDuong(kq);
    }
    return null;
  }
  function tuXep(S) { const m = xepMB(S.mb); return !!m && doiMB(S, m); }
  function themSan(S, ke = 0) { // xưởng đông người, thêm xe thì rộng thêm một hàng ô
    coXuong(S, S.mb.w, S.mb.h + 1) || coXuong(S, S.mb.w + 1, S.mb.h);
    if (ke) { const m = themKe(S.mb, ke); if (m) doiMB(S, m); }
    if (!S.tay) tuXep(S); else if (!S.duongTay) doiMB(S, tuDuong(S.mb));
  }
  const de = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
  function nhuong(S, k, v, c) { // đặt món k vào v (cỡ c), các món đang nằm đó tự tìm chỗ khác gần nhất; trả về { mb, n } hoặc null
    const co = c ? { ...S.mb.co, [k]: c } : S.mb.co, a = o(S, k, v, c); if (a.x < 0 || a.y < 0 || a.x + a.w > S.mb.w || a.y + a.d > S.mb.h) return null;
    const bi = monCo(S).filter(q => q !== k && de(o(S, q), a)); if (bi.some(q => CONG[q] || dangLap(S, q)) || (CONG[k] && bi.length)) return null;
    const vt = { ...S.mb.vt, [k]: v }; for (const q of bi) delete vt[q]; const keBi = S.mb.ke.filter(e => trong(a, ...tach(e)));
    const T = { mb: { ...S.mb, co, vt, duong: [], ke: S.mb.ke.filter(e => !keBi.includes(e)) } };
    for (const q of bi.sort((m, n) => coMon(S, n)[0] * coMon(S, n)[1] - coMon(S, m)[0] * coMon(S, m)[1])) {
      const [x, y, r] = S.mb.vt[q], p = ganDat(T, q, x, y, r, 1) || ganDat(T, q, x, y, r, 0) || ganDat(T, q, x, y, r ? 0 : 1, 0); if (!p) return null; T.mb = { ...T.mb, vt: { ...T.mb.vt, [q]: p } };
    }
    for (const e of keBi) { const [x, y] = tach(e), n = luoi(T.mb); let hay = null, gan = 1e9; n.forEach((m, i) => { if (m) return; const X = i % T.mb.w, Y = Math.floor(i / T.mb.w), g = Math.hypot(X - x, Y - y); if (g < gan) { gan = g; hay = oc(X, Y); } }); if (!hay) return null; T.mb = { ...T.mb, ke: [...T.mb.ke, hay] }; }
    return { mb: T.mb, n: bi.length, bi };
  }
  function datNhuong(S, k, v, c) {
    if (dangLap(S, k)) return false; const r = nhuong(S, k, v, c); if (!r) return false;
    if (!doiMB(S, S.duongTay ? { ...r.mb, duong: S.mb.duong } : tuDuong(r.mb))) return false; S.tay = 1; return r.n + 1;
  }
  function o(S, k, v = S.mb.vt[k], c = coMon(S, k)) { // các ô món k chiếm
    const [L, B] = c, { w, h } = S.mb;
    if (CONG[k]) { const [c, p] = v; return c === 't' ? { x: 0, y: p, w: L, d: B, c } : c === 'p' ? { x: w - L, y: p, w: L, d: B, c } : c === 'x' ? { x: p, y: 0, w: B, d: L, c } : { x: p, y: h - L, w: B, d: L, c }; }
    return v[2] ? { x: v[0], y: v[1], w: B, d: L, r: 1 } : { x: v[0], y: v[1], w: L, d: B, r: 0 };
  }
  const vung = (k, a) => a;
  const trong = (a, x, y) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.d;
  function hopLe(S, k, v, c, khe = 0) {
    const a = o(S, k, v, c); if (a.x < 0 || a.y < 0 || a.x + a.w > S.mb.w || a.y + a.d > S.mb.h) return false;
    if (S.mb.ke.some(e => trong(a, ...tach(e)))) return false;
    return monCo(S).every(q => { if (q === k) return true; const b = o(S, q); return a.x >= b.x + b.w + khe || b.x >= a.x + a.w + khe || a.y >= b.y + b.d + khe || b.y >= a.y + a.d + khe; });
  }
  function thuDat(S, k, cx, cy) { // đặt tâm món k vào (cx, cy), hút vào ô; cổng hút vào cạnh gần nhất
    const { w, h } = S.mb, kep = (n, b) => Math.max(0, Math.min(b, Math.round(n))); let v;
    if (CONG[k]) {
      const B = CO[k][1], c = [['t', cx], ['p', w - cx], ['x', cy], ['d', h - cy]].sort((a, b) => a[1] - b[1])[0][0];
      v = [c, c === 't' || c === 'p' ? kep(cy - B / 2, h - B) : kep(cx - B / 2, w - B)];
    } else { const a = o(S, k); v = [kep(cx - a.w / 2, w - a.w), kep(cy - a.d / 2, h - a.d), a.r]; }
    return { v, ok: hopLe(S, k, v) || (!CONG[k] && !!nhuong(S, k, v)) };
  }
  function thuCo(S, k, gx, gy) { // kéo góc món k tới (gx, gy): cỡ mới, không nhỏ hơn thân máy
    const a = o(S, k), kep = (n, i) => Math.max(CO[k][i], Math.min(TOIDA, Math.round(n))), c = a.r ? [kep(gy - a.y, 0), kep(gx - a.x, 1)] : [kep(gx - a.x, 0), kep(gy - a.y, 1)];
    return { c, ok: hopLe(S, k, S.mb.vt[k], c) || (!!MAY[k] && !!nhuong(S, k, S.mb.vt[k], c)) };
  }
  function luoi(mb) { // mỗi ô là gì: tên món, 'ke', 'd' lối đi, '' trống
    let r = LUOI.get(mb); if (r) return r; const { w, h } = mb, n = Array(w * h).fill(''), S = { mb };
    for (const k of monCo(S)) { const a = o(S, k); for (let y = a.y; y < a.y + a.d; y++) for (let x = a.x; x < a.x + a.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) n[y * w + x] = k; }
    for (const e of mb.ke) { const [x, y] = tach(e); if (x < w && y < h) n[y * w + x] = 'ke'; }
    for (const e of mb.duong) { const [x, y] = tach(e); if (x < w && y < h && !n[y * w + x]) n[y * w + x] = 'd'; }
    LUOI.set(mb, r = n); return r;
  }
  const LUOI = new WeakMap(), loaiO = (S, e) => { const [x, y] = tach(e); return x < S.mb.w && y < S.mb.h ? luoi(S.mb)[y * S.mb.w + x] : ''; };
  const gonMB = mb => { const n = luoi(mb); return { ...mb, duong: [...new Set(mb.duong)].filter(e => { const [x, y] = tach(e); return x < mb.w && y < mb.h && n[y * mb.w + x] === 'd'; }) }; };
  function doiMB(S, mb) { // đổi mặt bằng, hàng ở ô vừa mất được dời sang ô khác; không đủ chỗ thì không đổi
    const cu = S.mb; S.mb = gonMB(mb); if (!S.lo || xepLo(S)) { if (S.lo) capTam(S); return true; } S.mb = cu; return false;
  }
  function xoay(S, k) { // xoay 90 độ, chật thì tìm chỗ trống gần nhất
    if (CONG[k] || dangLap(S, k)) return false; const [x, y, r] = S.mb.vt[k], v = ganDat(S, k, x, y, r ? 0 : 1);
    return !!v && doiMB(S, { ...S.mb, vt: { ...S.mb.vt, [k]: v } });
  }
  function ganDat(S, k, x, y, r, khe) { // chỗ trống gần (x, y) nhất cho món k
    let hay = null, gan = 1e9;
    for (let a = 0; a < S.mb.w; a++) for (let b = 0; b < S.mb.h; b++) { const e = Math.hypot(a - x, b - y); if (e < gan && hopLe(S, k, [a, b, r], undefined, khe)) { gan = e; hay = [a, b, r]; } }
    return hay;
  }
  function coXuong(S, w, h) {
    if (w < GH.w[0] || w > GH.w[1] || h < GH.h[0] || h > GH.h[1]) return false;
    const T = { mb: { ...S.mb, w, h } }; if (!monCo(T).every(k => hopLe(T, k, T.mb.vt[k])) || T.mb.ke.some(e => { const [x, y] = tach(e); return x >= w || y >= h; })) return false;
    return doiMB(S, T.mb);
  }
  function datThem(S) { // tìm chỗ trống cho máy mua thêm, chật thì nới sàn
    for (const k of [...DS, 'vp']) if ((k === 'vp' ? !S.ct : coMay(S, k)) && !S.mb.vt[k]) {
      const tim = () => { const n = luoi(S.mb), w = S.mb.w; for (const tranh of [1, 0]) for (const r of [0, 1]) for (let y = 0; y < S.mb.h; y++) for (let x = 0; x < w; x++) { if (!hopLe(S, k, [x, y, r])) continue; const a = o(S, k, [x, y, r]); let vuong = 0; for (let b = a.y; b < a.y + a.d; b++) for (let c = a.x; c < a.x + a.w; c++) if (n[b * w + c]) vuong = 1; if (!tranh || !vuong) return [x, y, r]; } };
      let v = tim(), n = 0; while (!v || (n < 3 && S.mb.h < GH.h[1] && phuDuong(S, k, v))) { n++; if (!coXuong(S, S.mb.w, S.mb.h + 1) && !coXuong(S, S.mb.w + 1, S.mb.h)) { if (v) break; return false; } v = tim(); }
      if (!doiMB(S, noiDuong({ ...S.mb, vt: { ...S.mb.vt, [k]: v } }, k))) return false;
    }
    return true;
  }
  // VĂN PHÒNG: bắt đầu là bàn tiếp khách, trả tiền xây thêm phòng và thuê người. cap: cấp mở, dai: số ô dài thêm
  const VP = { kt: { ten: 'Kế toán', cap: 2, gia: 15, dai: 2, nguoi: 1, chu: 'Nhắc khách trả tiền: khách trả chậm chỉ còn một ngày, bớt một nửa số lần khất. Báo lãi từng đơn.' }, tk: { ten: 'Thiết kế', cap: 3, gia: 30, dai: 2, nguoi: 1, chu: 'Duyệt mẫu với khách trước khi in: bớt 80% chuyện khách đổi ý và hình chưa rõ bản quyền.' },
    le: { ten: 'Nhân viên tiếp khách', cap: 3, gia: 12, dai: 0, nguoi: 1, chu: 'Gặp khách thay quản lý, khách không phải chờ.' }, hop: { ten: 'Phòng họp', cap: 4, gia: 40, dai: 3, nguoi: 0, chu: 'Mỗi sáng họp trưởng bộ phận, chọn một việc cả xưởng dồn sức trong ngày.' } }, LUONGVP = .5;
  const kichVP = S => 2 + Object.keys(VP).reduce((a, k) => a + ((S.vp || {})[k] ? VP[k].dai : 0), 0), soVP = S => Object.keys(VP).reduce((a, k) => a + ((S.vp || {})[k] ? VP[k].nguoi : 0), 0);
  function themVP(S) { // đặt lại phòng tiếp khách hay văn phòng theo cỡ mới, chật thì nới sàn
    const cu = S.mb, L = kichVP(S), vt = { ...cu.vt }, co = { ...cu.co }; delete co.vp; if (L > 2) co.vp = [L, 2];
    if (!S.tay) { const m = xepMB({ ...cu, co, vt: { ...vt, vp: [0, 0, 0] } }); if (m && doiMB(S, m)) return true; }
    delete vt.vp; if (doiMB(S, { ...cu, vt, co }) && datThem(S)) return true; S.mb = cu; return false;
  }
  function xayVP(S, k) {
    const p = VP[k]; if (S.ct || S.m0 || !p || (S.vp || {})[k] || !bang(S, p.cap) || S.tien < p.gia) return false; const cu = S.vp; S.vp = { ...S.vp, [k]: 1 }; if (p.dai && !themVP(S)) { S.vp = cu; return false; }
    S.tien -= p.gia; S.nay.chi += p.gia; themNet(S, 'giao'); noi(S, 'Quản lý', `${p.ten} đã vào việc. ${p.chu}`, 'tot'); return true;
  }
  function moMay(S) { // lên cấp: xưởng tự xếp thì dựng lại cả mặt bằng, xưởng đã sắp tay thì chỉ chen máy mới vào chỗ trống
    if (!S.tay) { const vt = { ...S.mb.vt }; for (const k of DS) if (coMay(S, k) && !vt[k]) vt[k] = [0, 0, 0]; const m = xepMB({ ...S.mb, vt }); if (m && doiMB(S, m)) return; }
    const G = mbGoc(S.cap), moi = DS.filter(k => !MAY[k].goc && coMay(S, k) && !S.mb.vt[k]); if (!moi.length) return;
    coXuong(S, Math.max(S.mb.w, G.w), Math.max(S.mb.h, G.h));
    for (const k of moi) {
      let v = hopLe(S, k, G.vt[k]) ? G.vt[k] : ganDat(S, k, G.vt[k][0], G.vt[k][1], 0, 1) || ganDat(S, k, G.vt[k][0], G.vt[k][1], 0, 0);
      while (!v && (coXuong(S, S.mb.w, S.mb.h + 1) || coXuong(S, S.mb.w + 1, S.mb.h))) v = ganDat(S, k, G.vt[k][0], G.vt[k][1], 0, 0);
      if (v) doiMB(S, { ...S.mb, vt: { ...S.mb.vt, [k]: v } });
    }
    let mb = S.mb; for (const c of capDuong()) { const [a, b] = c.split('>'); if ((moi.includes(a) || moi.includes(b)) && mb.vt[a] && mb.vt[b]) mb = vachDuong(mb, a, b); } doiMB(S, mb);
  }
  const phuDuong = (S, k, v) => { const a = o(S, k, v); return S.mb.duong.some(e => trong(a, ...tach(e))); };

  // ĐƯỜNG ĐI: số phút để bước vào từng loại ô. Lối đi nhanh gấp đôi ô trống, ô lối đi bị để hàng thì rất chậm
  const PHUT = { duong: .22, trong: .44, vuong: 1.1, chan: 9 };
  let BAN = {};
  function ban(S) {
    const tam = S.tam || ''; if (BAN.mb === S.mb && BAN.tam === tam) return BAN;
    const n = luoi(S.mb), bi = new Set(tam ? tam.split(';') : []), w = S.mb.w;
    return BAN = { mb: S.mb, tam, nho: {}, gia: n.map((k, i) => k === 'd' ? (bi.has(oc(i % w, Math.floor(i / w))) ? PHUT.vuong : PHUT.duong) : !k || k === 'kho' || k === 'tp' || CONG[k] ? PHUT.trong : PHUT.chan) };
  }
  function oCua(S, e) { // danh sách ô của một nơi: tên món hoặc "x,y"
    const { w, h } = S.mb; if (laO(e)) { const [x, y] = tach(e); return [Math.min(h - 1, y) * w + Math.min(w - 1, x)]; }
    const a = o(S, S.mb.vt[e] ? e : 'kho'), r = []; for (let y = a.y; y < a.y + a.d; y++) for (let x = a.x; x < a.x + a.w; x++) r.push(y * w + x); return r;
  }
  function loang(S, a) { // đường ngắn nhất từ nơi a tới mọi ô
    const B = ban(S); if (B.nho[a]) return B.nho[a]; const { w, h } = S.mb, d = new Float64Array(w * h).fill(1e9), cha = new Int32Array(w * h).fill(-1), q = [];
    for (const i of oCua(S, a)) { d[i] = 0; q.push(i); }
    for (let c = 0; c < q.length; c++) {
      const i = q[c], x = i % w; q[c] = -1; if (i < 0) continue;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && d[i] + B.gia[j] < d[j] - 1e-9) { d[j] = d[i] + B.gia[j]; cha[j] = i; q.push(j); }
    }
    return B.nho[a] = { d, cha, den: {} };
  }
  function toiNoi(S, a, b) { const r = loang(S, a); if (r.den[b]) return r.den[b]; const g = ban(S).gia; let hay = null; for (const i of oCua(S, b)) { const p = r.d[i] - g[i] + PHUT.duong; if (!hay || p < hay.p) hay = { i, p }; } return r.den[b] = hay; }
  const quang = (S, a, b) => a === b ? 0 : Math.max(0, toiNoi(S, a, b).p); // số phút đi bộ từ a tới b
  function duong(S, a, b) { // các ô đi qua, để vẽ người
    if (a === b) return [oCua(S, a)[0]].map(i => [i % S.mb.w + .5, Math.floor(i / S.mb.w) + .5]);
    const t = toiNoi(S, a, b); if (t.ve) return t.ve; const { cha } = loang(S, a), ds = []; for (let i = t.i; i >= 0; i = cha[i]) ds.unshift([i % S.mb.w + .5, Math.floor(i / S.mb.w) + .5]); return t.ve = ds;
  }
  function vachDuong(mb, a, b) { // kẻ thêm lối đi từ a tới b qua các ô trống
    const S = { mb }, n = luoi(mb), them = duong(S, a, b).map(p => oc(p[0] - .5, p[1] - .5)).filter(e => { const [x, y] = tach(e); return !n[y * mb.w + x]; });
    return them.length ? { ...mb, duong: [...mb.duong, ...them] } : mb;
  }
  const noiDuong = (mb, k) => vachDuong(mb, k, 'tp');
  function tuDuong(mb) { // tự xếp lối đi theo đúng dòng hàng chạy
    mb = gonMB({ ...mb, duong: [] });
    for (const c of capDuong()) { const [a, b] = c.split('>'); if (mb.vt[a] && mb.vt[b]) mb = vachDuong(mb, a, b); }
    for (const k of monCo({ mb })) if (MAY[k] && MAY[k].goc) mb = noiDuong(mb, k);
    for (const e of mb.ke) mb = noiDuong(mb, e);
    return gonMB(mb);
  }
  function capDuong() { // các cặp nơi hàng chạy qua
    const cap = new Set(['vao>kho', 'tp>giao', 'giao>vp']);
    for (const p of [...HANG, { buoc: themMang(VOTAY.buoc), giay: VOTAY.giay }]) { const b = p.buoc.map(x => x[0]); b.forEach((k, i) => { if (i) cap.add(b[i - 1] + '>' + k); }); for (const k in p.giay) cap.add('kho>' + k); cap.add(b[b.length - 1] + '>tp'); }
    return cap;
  }
  function themKe(mb, n) { // tự đặt n kệ vào ô trống gần kho thành phẩm
    const S = { mb }, g = luoi(mb), { w, h } = mb, ds = [];
    g.forEach((k, i) => { if (k) return; const x = i % w, y = Math.floor(i / w), canh = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < w && y + b < h && !['', 'd', 'ke'].includes(g[(y + b) * w + x + a])).length; ds.push([quang(S, 'tp', oc(x, y)) + canh, oc(x, y)]); });
    ds.sort((a, b) => a[0] - b[0]); return ds.length < n ? null : { ...mb, ke: [...mb.ke, ...ds.slice(0, n).map(a => a[1])] };
  }
  function nangMB(m) { // mặt bằng kiểu cũ, không có ô: xếp lại theo đúng vị trí tương đối
    const w = Math.min(GH.w[1], Math.max(16, Math.ceil(m.w * 1.6))), h = Math.min(GH.h[1], Math.max(16, Math.ceil(m.h * 1.1))), S = { mb: { w, h, co: {}, duong: [], ke: [], vt: {} } };
    const ks = MON.filter(k => m.vt[k]).sort((a, b) => (CONG[b] || 0) - (CONG[a] || 0) || CO[b][0] * CO[b][1] - CO[a][0] * CO[a][1]);
    for (const k of ks) {
      if (CONG[k]) { const [c, p] = m.vt[k], doc = c === 't' || c === 'p', dai = doc ? h : w; let v = null; for (let i = 0; i < dai && !v; i++) for (const s of [i, -i]) { const q = Math.round(p * dai / (doc ? m.h : m.w)) + s; if (!v && q >= 0 && q <= dai - 2 && hopLe(S, k, [c, q])) v = [c, q]; } S.mb.vt[k] = v; continue; }
      const [x, y, r] = m.vt[k]; let v;
      while (!(v = ganDat(S, k, x * S.mb.w / m.w, y * S.mb.h / m.h, r, 1) || ganDat(S, k, x * S.mb.w / m.w, y * S.mb.h / m.h, r, 0))) S.mb = S.mb.h < GH.h[1] ? { ...S.mb, h: S.mb.h + 1 } : { ...S.mb, w: S.mb.w + 1 };
      S.mb = { ...S.mb, vt: { ...S.mb.vt, [k]: v } };
    }
    const mb = tuDuong(S.mb); return tuDuong(themKe(mb, 6) || mb);
  }
  const hang36 = (mb, ds) => { const r = Array(mb.h).fill(0); for (const e of ds) { const [x, y] = tach(e); r[y] += 2 ** x; } return r.map(n => n.toString(36)).join('.'); };
  const maMB = S => ['MB2', S.mb.w + ',' + S.mb.h, ...monCo(S).map(k => k + ':' + S.mb.vt[k].join(',') + (S.mb.co[k] ? ',' + S.mb.co[k].join(',') : '')), 'D:' + hang36(S.mb, S.mb.duong), 'K:' + hang36(S.mb, S.mb.ke)].join('|');
  function docMa(chu) { // đọc mã mặt bằng người khác gửi; sai chỗ nào là bỏ cả mã. MB1 là mã của bản trước
    const p = String(chu).trim().split('|'), cu = p[0] === 'MB1'; if (!cu && p[0] !== 'MB2') return null; if (p.length < 6 || p.length > MON.length + 4) return null;
    const [w, h] = p[1].split(',').map(Number), vt = {}, co = {}, ds = { D: [], K: [] };
    if (!(Number.isInteger(w) && Number.isInteger(h) && w >= 10 && w <= GH.w[1] && h >= GH.h[0] && h <= GH.h[1])) return null;
    for (const m of p.slice(2)) {
      const [k, r] = m.split(':');
      if (!cu && ds[k]) { const g = String(r).split('.'); if (g.length !== h) return null; for (let y = 0; y < h; y++) { const n = parseInt(g[y], 36); if (!(n >= 0 && n < 2 ** w)) return null; for (let x = 0; x < w; x++) if (Math.floor(n / 2 ** x) % 2) ds[k].push(oc(x, y)); } continue; }
      if (!MON.includes(k) || !r) return null; const a = r.split(','), so = a.slice(CONG[k] ? 1 : 0).map(n => n === '' ? NaN : +n);
      if (so.some(n => !Number.isFinite(n) || (!cu && !Number.isInteger(n)))) return null;
      if (CONG[k]) { if (!/^[tpxd]$/.test(a[0]) || a.length !== 2 || so[0] < 0) return null; vt[k] = [a[0], so[0]]; }
      else { if (so.length !== 3 && (cu || so.length !== 5)) return null; vt[k] = [so[0], so[1], so[2] ? 1 : 0]; if (so.length === 5) { if (so[3] < CO[k][0] || so[4] < CO[k][1] || so[3] > TOIDA || so[4] > TOIDA) return null; co[k] = [so[3], so[4]]; } }
    }
    if (!(cu ? GOC : ['vao', 'kho', 'tp', 'giao']).every(k => vt[k])) return null; if (cu) return nangMB({ w, h, vt });
    const T = { mb: { w, h, vt, co, duong: ds.D, ke: ds.K } }; return monCo(T).every(k => hopLe(T, k, vt[k])) ? gonMB(T.mb) : null;
  }

  // KIỆN VÀ LÔ: mọi thứ nằm trên sàn đều quy ra kiện, lẻ tới 0,01.
  // S.lo: mỗi dòng là một lô { g loại giấy, sl } hoặc { j số lệnh, kien, tp }, o: nơi để ("x,y" hoặc tên máy), ve: đang trên đường
  // quy: bao nhiêu hàng là một kiện, và mỗi ô chứa mấy kiện (g giấy, b bán thành phẩm, t thành phẩm)
  const quyGoc = () => ({ giay: 500, to: 10000, vo: 1000, g: 1, b: 2, t: 4, phi: 100, nghe: 60 }); // phi: số cuốn hỏng mỗi lần chỉnh dây chuyền, nghe: % sức làm của người trái nghề
  const VO = [1000, 200, 10000, 500, 2000, 400, 800, 500, 400, 1000]; // số sản phẩm một kiện theo từng loại hàng
  const tron = n => Math.max(.01, Math.round(n * 100) / 100);
  const kgKien = (S, g) => S.quy.giay * (g === 'ram' ? .4 : 1);
  const kienLo = (S, l) => l.g ? l.sl / kgKien(S, l.g) : l.kien, phan = (S, l) => kienLo(S, l) / S.quy[l.g ? 'g' : l.tp ? 't' : 'b'] / (laO(l.o) ? heSo(S, loaiO(S, l.o)) : 1);
  // S.kc: bậc tầng kệ của hai kho; S.lap: việc lắp đặt đang chờ { k, l: 'nang' | 'noi', o: ô chưa dùng được, cu: cỡ cũ, gia, den }
  const HS = [1, 1.5, 2], GIAO = 2, GIATANG = [1.5, 2.5], heSo = (S, nhom) => S.kc && S.kc[nhom] ? HS[S.kc[nhom] - 1] : 1, dangLap = (S, k) => (S.lap || []).find(x => x.k === k);
  const oKho = (S, k) => oNhom(S, k).length, giaTang = (S, k) => Math.round(oKho(S, k) * (GIATANG[S.kc[k] - 1] || 0));
  function nangKho(S, k) { const g = giaTang(S, k); if (!S.kc[k] || S.kc[k] >= 3 || dangLap(S, k) || S.tien < g || (S.kc[k] === 2 && !S.xn)) return false; S.tien -= g; S.nay.chi += g; S.lap.push({ k, l: 'nang', o: [], gia: g, den: S.t + 240 }); return true; }
  function noiKho(S, k, c) { // đổi cỡ kho: ô thêm ra mất tiền và 120 phút mới dùng được
    if (dangLap(S, k)) return false; const cu = coMon(S, k), truoc = new Set(oNhom(S, k)), moi = []; const a = o(S, k, S.mb.vt[k], c);
    for (let y = a.y; y < a.y + a.d; y++) for (let x = a.x; x < a.x + a.w; x++) if (!truoc.has(oc(x, y))) moi.push(oc(x, y));
    const g = moi.length * GIAO; if (g && S.tien < g) return false; const lap = moi.length ? { k, l: 'noi', o: moi, cu, gia: g, den: S.t + 120 } : null; if (lap) S.lap.push(lap);
    if (!doiMB(S, { ...S.mb, co: { ...S.mb.co, [k]: c } })) { S.lap = S.lap.filter(x => x !== lap); return false; } S.tien -= g; S.nay.chi += g; return true;
  }
  function huyLap(S, k) { const x = dangLap(S, k); if (!x || (x.l === 'noi' && (!hopLe(S, k, S.mb.vt[k], x.cu) || !doiMB(S, { ...S.mb, co: { ...S.mb.co, [k]: x.cu } })))) return false; S.lap = S.lap.filter(a => a !== x); S.tien += x.gia; S.nay.chi -= x.gia; return true; }
  function chayLap(S) { for (const x of S.lap) if (S.t >= x.den) { if (x.l === 'nang') S.kc = { ...S.kc, [x.k]: S.kc[x.k] + 1 }; noi(S, 'Kho', `${x.k === 'kho' ? 'Kho nguyên liệu' : 'Kho thành phẩm'} ${x.l === 'nang' ? 'đã lắp thêm tầng kệ' : 'đã nới xong diện tích'}, dùng được ngay.`, 'tot'); } S.lap = S.lap.filter(x => S.t < x.den); }
  const themO = (S, a, b) => { const n = mb => ['kho', 'tp'].reduce((s, k) => { const r = o({ mb }, k); return s + r.w * r.d; }, 0); return Math.max(0, n(b) - n(a)) * GIAO + Math.max(0, b.ke.length - a.ke.length) * GIAKE + Math.max(0, b.w * b.h - a.w * a.h) * GIASAN; };
  function kienSau(S, j, i) { // số kiện của lệnh j sau bước i; tờ in cộng dồn theo phần nhiều nhất, thành cuốn thì tính theo cuốn
    const b = buocCua(j); let to = 0; for (let x = 0; x <= i; x++) if (MAY[b[x][0]].dv === 'tờ') to = Math.max(to, luong(j, x));
    const k = MAY[b[i][0]]; return tron(k.dv === 'bản' ? .01 : k.dv === 'tờ' ? to / S.quy.to : j.q / (VO[j.h] * S.quy.vo / 1000));
  }
  const loCua = (S, id) => S.lo.filter(l => l.j === id);
  function datLo(S, j, noi, kien, tp) { S.lo = S.lo.filter(l => l.j !== j.id); S.lo.push({ j: j.id, kien, tp: tp ? 1 : 0, o: noi }); }
  const dayO = S => { const d = {}; for (const l of S.lo) d[l.o] = (d[l.o] || 0) + phan(S, l); return d; };
  const choMay = (S, k) => { const [L, B] = coMon(S, k), [a, b] = CO[k]; return Math.ceil(a / 2) + L * B - a * b; }; // số ô để hàng trong khu máy
  function oNhom(S, nhom) { const n = luoi(S.mb), w = S.mb.w, r = []; n.forEach((k, i) => { if (k === nhom) r.push(oc(i % w, Math.floor(i / w))); }); return r; }
  function timO(S, lo, kien, gan, tam, mot) { // xếp kien kiện vào các ô còn chỗ, gần trước; mot: xếp được bao nhiêu hay bấy nhiêu
    const day = dayO(S), ra = [], lap = new Set((S.lap || []).flatMap(x => x.o)); let con = kien;
    for (const nhom of [...{ g: ['kho', 'ke'], b: ['ke'], t: ['tp', 'ke'] }[lo], ...(tam ? ['d'] : [])]) {
      const suc = S.quy[lo] * heSo(S, nhom); let ds = oNhom(S, nhom).filter(e => !lap.has(e)); if (nhom === 'd') { if ((S.tam || '').split(';').length > 7) break; ds = ds.filter(e => !day[e]); }
      for (const e of ds.map(e => [quang(S, gan, e), e]).sort((a, b) => a[0] - b[0])) {
        const vua = Math.min(con, Math.floor((1 - (day[e[1]] || 0)) * suc * 100 + 1e-6) / 100); if (vua < .01) continue;
        ra.push({ o: e[1], kien: vua }); con -= vua; if (con < .005) return ra;
      }
    }
    return mot && ra.length ? ra : null;
  }
  function xepLo(S) { // sau khi đổi mặt bằng: lô nào mất chỗ thì tìm ô khác
    const T = { mb: S.mb, quy: S.quy, tam: S.tam, kc: S.kc, lap: S.lap, lo: [] }, lai = [];
    for (const l of S.lo) (laO(l.o) ? ['kho', 'tp', 'ke', 'd'].includes(loaiO(S, l.o)) : S.mb.vt[l.o]) ? T.lo.push(l) : lai.push(l);
    for (const l of lai) { const k = kienLo(S, l), r = timO(T, l.g ? 'g' : l.tp ? 't' : 'b', k, 'tp', true); if (!r) return false; for (const x of r) T.lo.push({ ...l, o: x.o, ...(l.g ? { sl: l.sl * x.kien / k } : { kien: x.kien }) }); }
    S.lo = T.lo; return true;
  }
  const capTam = S => { S.tam = [...new Set(S.lo.filter(l => laO(l.o) && loaiO(S, l.o) === 'd').map(l => l.o))].sort().join(';'); };
  const tinhKho = S => { for (const g in GIAY) S.kho[g] = S.lo.reduce((s, l) => s + (l.g === g && !l.ve ? l.sl : 0), 0); };
  const sucChua = (S, nhom) => { const ds = oNhom(S, nhom), day = dayO(S); return { co: ds.length, dung: ds.reduce((s, e) => s + (day[e] || 0), 0) }; };
  const giayVe = (S, g) => S.xe.concat(S.toi).reduce((s, x) => s + (x.g === g ? x.sl : 0), 0) + S.lo.reduce((s, l) => s + (l.g === g && l.ve ? l.sl : 0), 0);

  // CHUYẾN CHỞ: thợ máy tự đẩy hàng, lúc đi thì máy thiếu người. S.ng: những người đang đi trong xưởng
  const ron = m => Math.max(0, m.n - (m.di || 0)); // người đang có mặt tại máy
  const xeRanh = S => (S.xn || 0) > S.ng.filter(x => x.cc === 'may' && !x.xong).length;
  function chuyenHang(S, a, b, kien, may = S.xn > 0) { const d = quang(S, a, b) + .15; return kien <= .1 ? { n: 1, leg: d * .7, cc: 'tay' } : may ? { n: Math.ceil(kien / 2 - .001), leg: d * .55, cc: 'may' } : { n: Math.ceil(kien - .001), leg: d, cc: 'xe' }; }
  const phutCho = (S, a, b, kien) => { if (a === b) return 0; const c = chuyenHang(S, a, b, kien); return c.leg * (2 * c.n - 1); };
  // QUẢN LÝ: S.qm máy đang tự đứng, S.gk đang ra gặp khách { t0, den, tu }, S.qd lúc về tới chỗ, S.qtu đi từ đâu. Cuộc thi không dùng tới các mục này
  const noiTiep = S => S.mb.vt.vp ? 'vp' : 'tp', qlNha = S => S.qm && S.mb.vt[S.qm] ? S.qm : noiTiep(S), qlXe = S => S.xeg.some(x => x.l === 'may' && x.c);
  const qlBan = S => !!S.gk || S.ng.some(x => x.k === 'ql') || S.t < (S.qd || 0) || qlXe(S), qlTai = (S, k) => S.qm === k && !qlBan(S);
  const qlDung = S => { const m = S.qm && S.may[S.qm], j = m && m.j && job(S, m.j); return !!j && !(canGiay(j, S.qm) && j.daGiay[loai(S.qm)] !== 1); }; // đang dở tay ở máy
  const BASE = (k, S) => k === 'ql' && S ? qlNha(S) : k === 'vc' || k === 'ql' ? 'tp' : k; // chỗ đứng chờ việc
  // Tính cách hình thành theo việc hay làm, mỗi nét có ba bậc
  const NET = { kheo: ['Khéo tiếp khách', 'Khách chờ lâu hơn 10 phút mỗi bậc mới bực, trả thêm 1,5% mỗi bậc', 'Ra gặp khách sớm'], may: ['Giỏi máy', 'Tự đứng máy nhanh hơn 15% mỗi bậc', 'Tự đứng máy'], xong: ['Xông xáo', 'Tự chở, tự giao nhanh hơn 10% mỗi bậc', 'Tự chở hàng, tự đi giao'], giao: ['Biết giao việc', 'Cả xưởng làm nhanh hơn 2% mỗi bậc', 'Tuyển người, đào tạo, duyệt đề xuất'] }, NETMOC = [3, 10, 25];
  const net = (S, l) => S.ct || !S.net ? 0 : NETMOC.filter(n => (S.net[l] || 0) >= n).length, themNet = (S, l, n = 1) => { if (S.ct) return; S.net = S.net || {}; S.net[l] = (S.net[l] || 0) + n; };
  function xetNet(S) { if (S.ct) return; S.netB = S.netB || {}; for (const l in NET) { const b = net(S, l); if (b > (S.netB[l] || 0)) { S.netB[l] = b; noi(S, 'Quản lý', `Anh em nhận xét quản lý: ${NET[l][0].toLowerCase()}, bậc ${b}. ${NET[l][1]}.`, 'tot'); nghe('net', { l, bac: b }); } } }
  const hopNay = (S, l) => S.hop && S.hop.ngay === ngay(S.t) && S.hop.l === l;
  const vcRanh = S => { for (let i = 0; i < (S.vc || 0); i++) if (!S.ng.some(x => x.k === 'vc' && x.vi === i)) return i; return -1; };
  const vcNhanh = (S, k) => k === 'vc' && S.vc >= 3 ? .8 : 1; // từ ba người trở lên, trưởng bộ phận sắp chuyến nên đi nhanh hơn 20%
  // Chưa có bộ phận vận chuyển thì quản lý chọn người đi chở, S.aicho: 'ql' tự chở, 'ranh' ai rảnh thì đi, hoặc tên một máy, tổ đó rảnh là đi trước
  const aiCho = S => S.aicho && (S.aicho === 'ranh' || (MAY[S.aicho] && coMay(S, S.aicho))) ? S.aicho : 'ql';
  const thoRanh = S => dsCo(S).filter(k => ron(S.may[k]) > 0 && !S.may[k].j).map(k => ({ k, n: ron(S.may[k]) }));
  function nguoiCho(S, ds) { // ai đi chở: thợ ở hai đầu đang rảnh, người chờ việc, tổ khác đang rảnh, rồi mới tới thợ đang chạy máy
    const v = vcRanh(S); if (v >= 0) return 'vc'; const ai = aiCho(S), qlRanh = !S.vc && !qlBan(S) && !qlDung(S); if (qlRanh && ai === 'ql') return 'ql'; // bộ phận vận chuyển; chưa lập thì theo người quản lý đã giao
    ds = ds.filter(k => MAY[k]); const co = k => ron(S.may[k]) > 0, ranh = k => co(k) && !S.may[k].j; if (!S.vc && MAY[ai] && ranh(ai)) return ai;
    return ds.find(ranh) || (S.cho > 0 ? 'cho' : 0) || dsCo(S).filter(ranh).sort((a, b) => quang(S, ds[0] || 'kho', a) - quang(S, ds[0] || 'kho', b))[0] || (qlRanh ? 'ql' : 0) || ds.find(co) || null;
  }
  function taoChuyen(S, l, k, a, b, kien, them) {
    const c = chuyenHang(S, a, b, kien, xeRanh(S)); c.leg *= vcNhanh(S, k) * (k === 'ql' ? 1 - .1 * net(S, 'xong') : 1) * (hopNay(S, 'cho') ? .8 : 1); if (k === 'ql') themNet(S, 'xong', .12); const xa = k && k !== 'cho' ? quang(S, BASE(k, S), a) : 0, den = S.t + xa + c.leg * (2 * c.n - 1);
    const x = { id: S.cid = (S.cid || 0) + 1, l, k, a, b, kien, ...c, xa, t0: S.t, den, ve: den + (k && k !== 'cho' ? quang(S, b, BASE(k, S)) : c.leg), ...(k === 'vc' ? { vi: vcRanh(S) } : {}), ...them };
    if (k === 'cho') S.cho--; else if (S.may[k]) S.may[k].di = (S.may[k].di || 0) + 1;
    S.ng.push(x); return x;
  }
  function dich(S, tu, k) { // một người chuyển từ nơi tu tới máy k, tới nơi mới bắt đầu làm
    const d = quang(S, tu, k); if (d < .1) return; S.may[k].di = (S.may[k].di || 0) + 1;
    S.ng.push({ id: S.cid = (S.cid || 0) + 1, l: 'doi', k, a: tu, b: k, n: 1, leg: d, xa: 0, cc: '', t0: S.t, den: S.t + d, ve: S.t + d });
  }
  function chayChuyen(S) {
    for (const x of S.ng) if (!x.xong && S.t >= x.den) {
      x.xong = 1; for (const l of S.lo) if (l.ve === x.id) delete l.ve;
      if (x.l === 'nhap') tinhKho(S);
      const j = x.j && job(S, x.j);
      if (x.l === 'giay' && j) j.daGiay[x.g] = 1;
      if (x.l === 'hang' && j && j.dang === x.id) { j.dang = 0; const l = loCua(S, j.id)[0]; j.den = j.st === 'giao' || (l && l.o === j.toi) ? 1 : 0; }
    }
    S.ng = S.ng.filter(x => { if (S.t < x.ve) return true; if (x.k === 'cho') S.cho++; else if (S.may[x.k]) S.may[x.k].di = Math.max(0, S.may[x.k].di - 1); return false; });
    for (const j of S.jobs) { // hàng làm xong đang chờ người chở đi
      if (j.den || j.dang || (j.st !== 'cho' && j.st !== 'giao')) continue;
      const ds = loCua(S, j.id); if (!ds.length) { j.den = 1; continue; }
      const a = ds[0].o, kien = tron(ds.reduce((s, l) => s + l.kien, 0)), tp = j.st === 'giao', taiMayNao = !laO(a); let ra = null;
      if (tp) ra = timO(S, 't', kien, a, false) || timO(S, 't', kien, a, true);
      else if (vuaMay(S, j.toi, kien / S.quy.b)) ra = [{ o: j.toi, kien }];
      else if (taiMayNao) ra = timO(S, 'b', kien, j.toi, false) || timO(S, 'b', kien, a, true);
      if (!ra) continue; const k = nguoiCho(S, [a, j.toi]); if (!k) break;
      const x = taoChuyen(S, 'hang', k, a, ra[0].o, kien, { j: j.id, tp: tp ? 1 : 0 }); j.dang = x.id;
      S.lo = S.lo.filter(l => l.j !== j.id); for (const r of ra) S.lo.push({ j: j.id, kien: r.kien, tp: tp ? 1 : 0, o: r.o, ve: x.id });
      if (loaiO(S, laO(ra[0].o) ? ra[0].o : '99,99') === 'd' && motLan(S, 'tam')) noi(S, 'Kho', 'Hết chỗ trên kệ, hàng đang để tạm ra lối đi nên người đi chậm hơn.', 'canh', { chu: `Thêm 2 kệ, ${2 * GIAKE} triệu`, viec: 'themKe', d: { n: 2 } });
    }
    capTam(S);
  }
  const vuaMay = (S, k, p) => { const co = S.lo.reduce((s, l) => s + (l.o === k ? phan(S, l) : 0), 0); return co < .001 || co + p <= choMay(S, k) + .001; };
  const dayRa = (S, k) => S.lo.reduce((s, l) => { if (l.o !== k || !l.j) return s; const j = job(S, l.j); return j && (j.st === 'bao' || j.toi !== k) ? s + phan(S, l) : s; }, 0) >= choMay(S, k) - .001; // hàng xong chưa ai chở đã chật khu máy
  const GIAKE = 1, GIAXN = 45;

  const giayCan = (S, j, k) => { const c = slGiay(S, j, k); let s = 0; for (const g in c) s += c[g] / kgKien(S, g); return tron(s); };
  const layXa = (S, j, k) => canGiay(j, k) && !(j.daGiay || {})[loai(k)] ? quang(S, k, 'kho') + phutCho(S, 'kho', k, giayCan(S, j, k)) : 0; // đi lấy giấy từ kho về máy
  function chonNoi(S, tu, t) { // giao việc cho máy loại t ít việc nhất, gần nhất
    const ds = dsCo(S).filter(k => loai(k) === t), co = ds.filter(k => S.may[k].n), diem = k => quang(S, tu, k) + (S.may[k].j ? 30 : 0) + S.jobs.reduce((s, j) => s + (j.st === 'cho' && j.toi === k ? lau(S, j, j.i) : 0), 0);
    return (co.length ? co : ds).map(k => [diem(k), k]).sort((a, b) => a[0] - b[0])[0][1];
  }
  function duongDi(S, h) { // tổng phút chở hàng của một đơn cỡ vừa loại h, từ kho giấy tới cổng ra
    const j = { h, q: (HANG[h].q[0] + HANG[h].q[1]) / 2 }, b = HANG[h].buoc.map(x => x[0]), c = b.length - 1; let s = phutCho(S, b[c], 'tp', kienSau(S, j, c)) + phutCho(S, 'tp', 'giao', kienSau(S, j, c));
    b.forEach((k, i) => { s += layXa(S, j, k); if (i) s += phutCho(S, b[i - 1], k, kienSau(S, j, i - 1)); }); return s;
  }
  const mayMoi = n => ({ lv: 1, n, di: 0, muon: {}, j: 0, canh: 0, lam: 0, tong: 0, hong: 0, cu: -1, sua: 0, tam: '', toc: 1, ban: 0, giay: false, bao: false, sc: 0, dung: '', st: trongSo() });
  // Số máy người chơi tự chỉnh: S.chinh[máy] = { v tốc độ mỗi giờ, need số người, canh phút canh máy }
  const SOGOC = {}; for (const k of DS) SOGOC[k] = { v: MAY[k].v, need: MAY[k].need, canh: MAY[k].canh };
  const GHSO = { v: [1, 100000], need: [1, 12], canh: [0, 240] };
  const apSo = S => { for (const k of DS) Object.assign(MAY[k], SOGOC[k], (S.chinh || {})[loai(k)]); };
  function chinhSo(S, d) { const g = GHSO[d.ten], n = Number(d.n); if (!g || !SOGOC[d.k] || !Number.isFinite(n) || n < g[0] || n > g[1] || (d.ten === 'need' && !Number.isInteger(n))) return false; const k = loai(d.k); S.chinh = { ...S.chinh, [k]: { ...(S.chinh || {})[k], [d.ten]: n } }; apSo(S); return true; }
  const maXuong = S => 'VX1|' + JSON.stringify(S);
  function docXuong(chu) { // đọc mã xưởng từ máy khác: bỏ ký tự lạ, chạy thử rồi mới nhận
    try {
      const c = String(chu).trim(); if (!c.startsWith('VX1|')) return null;
      const S = JSON.parse(c.slice(4), (k, v) => typeof v === 'string' ? v.replace(/[<>"'&`]/g, '') : v); if (!S || S.v !== 1 || !S.may || !Array.isArray(S.jobs)) return null;
      const chu0 = JSON.stringify(nangCu(S)), T = JSON.parse(chu0), cu = nghe; nghe = () => {};
      try { for (let i = 0; i < 60; i++) tick(T, .5); duTinh(T); maMB(T); if (![T.tien, T.t, T.uy].every(Number.isFinite)) return null; } finally { nghe = cu; }
      return JSON.parse(chu0);
    } catch (_) { return null; }
  }
  function nangCu(S) { // xưởng lưu từ bản trước: thêm những gì còn thiếu
    if (!S) return S; if (!S.cap) { S.tay = 1; S.duongTay = 1; S.cap = DS.some(k => S.may && S.may[k] && S.may[k].co) ? 5 : 4; S.hd = -1; } apSo(S);
    S.capXong = S.capXong || 0; S.capVo = S.capVo || 0; S.capLoai = S.capLoai || []; if (!S.moc) { S.moc = {}; S.mocCu = 1; } S.sao = S.sao || {}; S.kh = S.kh || {}; S.pt = S.pt || []; S.tt = S.tt || {}; S.lt = S.lt || 0; S.vg = S.vg || 0; S.nam = S.nam || { dung: 0, tre: 0, thu: 0 }; S.vo = S.vo || { mau: '', ton: 0, ban: 0, moi: 1, gia: 1, hqua: null }; if (S.hd == null) S.hd = -1; if (S.vc == null) S.vc = 0; if (!S.qt) { S.qt = 2; for (const j of S.jobs || []) if ((j.h === 3 && j.i > 3) || (j.h === 7 && j.i > 5)) j.i++; } S.tn = S.tn || {}; if (!S.mb) { S.mb = mbGoc(); S.treSo = TRE_SO; }
    for (const k of DS) { if (!S.may[k]) S.may[k] = mayMoi(0); if (S.may[k].ben == null) S.may[k].ben = 100; }
    S.tayNghe = S.tayNghe || { kho: 0, in: 0, dc: 0, gc: 0, ht: 0, dg: 0 }; if (S.tayNghe.dg == null) S.tayNghe.dg = S.tayNghe.ht; S.hung = S.hung || {}; S.no = S.no || 0; S.giaG = S.giaG || 1; S.dam = S.dam || []; S.daNoi = S.daNoi || {}; S.did = S.did || 1;
    if (!S.nv) { S.ky = ky(S); S.th = thMoi(); S.nv = taoNV(S); }
    for (const k of DS) S.may[k].muon = S.may[k].muon || {}; S.hoc = (Array.isArray(S.hoc) ? S.hoc : []).filter(x => x && MAY[x.k] && MAY[x.tu] && x.n > 0 && Number.isFinite(x.den)); S.biet = S.biet || {}; for (const k in S.biet) if (!(S.biet[k] > 0)) delete S.biet[k]; S.ks = S.ks || {}; S.tk = S.tk || {}; S.xk = S.xk || {}; for (const k in S.ks) { const h = S.ks[k], so1 = (v, m) => Number.isFinite(+v) ? Math.max(0, +v) : m; S.ks[k] = { dung: so1(h.dung, 0), tre: so1(h.tre, 0), uy: Math.min(100, so1(h.uy, 80)) }; } for (const k in S.xk) if (!(S.xk[k] >= 1 && S.xk[k] <= 200)) delete S.xk[k]; S.vp = S.vp || {}; S.net = S.net || {}; S.netB = S.netB || {}; S.dxDa = S.dxDa || {}; S.lai = S.lai || []; S.gt = S.gt || { to: 1, tho: 1, vc: 1, kho: 1, goi: 1 }; S.pn = S.pn || []; S.kc = S.kc || { kho: 1, tp: 1 }; S.lap = S.lap || []; if (S.quy) S.quy = { ...quyGoc(), ...S.quy };
    if (!S.xeg) { const g = S.xeGiao; S.xeg = [{ id: 0, l: 'nho', n: 0, ngay: 0, c: g && !g.xong ? { di: g.di == null ? S.t : g.di, ve: g.ve, hang: g.ids.map(id => ({ j: id, kien: 1, xa: 25, toi: g.toi })) } : null }]; delete S.xeGiao; }
    if (!S.lo) { // bản 4: xưởng chia ô, hàng nằm thành lô
      S.quy = quyGoc(); S.ng = []; S.xn = 0; S.lo = []; S.tam = ''; if (!S.mb.ke) S.mb = nangMB(S.mb);
      for (const k of DS) S.may[k].di = 0;
      const dat = (l, kien, lo) => { const r = timO(S, lo, kien, lo === 'g' ? 'vao' : 'tp', false, true) || []; let con = kien; for (const x of r) { S.lo.push(l(x.kien / kien, x)); con -= x.kien; } if (con > .005) S.lo.push(l(con / kien, { o: oNhom(S, lo === 'g' ? 'kho' : 'tp')[0], kien: con })); };
      for (const g in GIAY) if (S.kho[g] > 0) { const sl = S.kho[g]; dat((p, x) => ({ g, sl: sl * p, t: S.t, o: x.o }), sl / kgKien(S, g), 'g'); }
      for (const j of S.jobs) {
        const b = buocCua(j); j.den = 1; j.dang = 0; j.toi = null; if (j.giu < S.t + 900) j.giu = Math.min(j.giu || 0, S.t);
        if (j.st === 'giao') dat((p, x) => ({ j: j.id, kien: x.kien, tp: 1, o: x.o }), kienSau(S, j, b.length - 1), 't');
        else if (j.st !== 'xe') { const k = DS.find(x => S.may[x].j === j.id) || (j.st === 'bao' && mayCua(S, j)) || b[j.i][0]; if (j.i || j.st !== 'cho') { j.toi = k; datLo(S, j, k, kienSau(S, j, j.st === 'cho' ? j.i - 1 : j.i)); } }
      }
      tinhKho(S);
    }
    if (!S.ct && S.mb && S.mb.ke && S.lo && !S.mb.vt.vp) themVP(S);
    const thieu = S.mb && S.lo ? DS.filter(k => !MAY[k].goc && coMay(S, k) && !S.mb.vt[k]) : []; if (thieu.length) { for (const k of thieu) if (!S.may[k].n) S.may[k].n = NGUOI[k]; moMay(S); }
    return S;
  }

  // NHIỆM VỤ THÁNG: dung và thu xong là thưởng ngay, cho và hong chốt lúc hết tháng
  const thMoi = () => ({ dung: 0, tre: 0, thu: 0, cho: 0, bao: 0, tot: 0, hong: 0 }), thuong = S => nac(S).thuong;
  const taoNV = (S, cu) => { const f = 1.05 * mua(S)[0] / MUA[(S.ky + 3) % 12][0]; return [{ l: 'dung', can: Math.max(nac(S).dung, Math.min(60, Math.round((cu ? cu.dung : 0) * f))) }, { l: 'thu', can: Math.max(nac(S).thu, Math.round((cu ? cu.thu : 0) * f / 10) * 10) }, S.ky % 2 ? { l: 'hong', can: 1.6 } : { l: 'cho', can: 30 }]; };
  const NV = {
    dung: { chu: n => `Giao đúng hạn ${n.can} đơn`, co: S => S.th.dung, hien: v => so(v) + ' đơn' },
    thu: { chu: n => `Thu ${so(n.can)} triệu tiền hàng`, co: S => S.th.thu, hien: v => tien(v) },
    cho: { chu: n => `Hàng nằm chờ báo số dưới ${n.can} phút mỗi lần giao tổ`, co: S => S.th.bao ? S.th.cho / S.th.bao : 0, hien: v => phut(v), duoi: 1 },
    hong: { chu: n => `Hàng hỏng dưới ${n.can.toLocaleString('vi-VN')}%, không tính phần chỉnh dây chuyền`, co: S => S.th.tot ? S.th.hong / S.th.tot * 100 : 0, hien: v => (Math.round(v * 10) / 10).toLocaleString('vi-VN') + '%', duoi: 1 }
  };
  const datNV = (S, n) => NV[n.l].duoi ? S.th.bao >= 10 && NV[n.l].co(S) < n.can : NV[n.l].co(S) >= n.can;
  function thuongNV(S, n) { n.xong = 1; S.tien += thuong(S); doiUy(S, 2); noi(S, 'Quản lý', `Đạt mục tiêu tháng: ${NV[n.l].chu(n).toLowerCase()}. Thưởng ${thuong(S)} triệu.`, 'tot'); }
  function hetThang(S) {
    for (const n of S.nv) if (!n.xong && NV[n.l].duoi && datNV(S, n)) thuongNV(S, n);
    const kq = { thang: (4 + S.ky) % 12 + 1, nv: S.nv.map(n => ({ ...n, co: NV[n.l].co(S) })), thuong: thuong(S) }; for (const x of ['dung', 'tre', 'thu']) S.nam[x] += S.th[x];
    S.ky = ky(S); S.nv = taoNV(S, S.th); S.th = thMoi(); S.giaG = 1 + (S.giaG - 1) / 2;
    noi(S, 'Quản lý', `Sang tháng ${thang(S)}. ${mua(S)[2]}`); nghe('hetthang', kq); if (S.ky % 12 === 0) { nghe('hetnam', { nam: S.ky / 12, ...S.nam, cap: S.cap, tien: S.tien, sao: tongSao(S) }); S.nam = { dung: 0, tre: 0, thu: 0 }; }
  }

  // BỘ ĐÀM: các tổ báo về, có tin kèm nút chỉ đạo ngay
  function noi(S, ai, chu, muc = '', nut) { S.dam.unshift({ id: S.did++, t: S.t, ai, chu, muc, nut }); S.dam.length = Math.min(S.dam.length, 40); if (nut) nghe('bodam', S.dam[0]); }
  const motLan = (S, khoa) => S.daNoi[khoa] === ngay(S.t) ? false : (S.daNoi[khoa] = ngay(S.t), true); // mỗi chuyện chỉ nhắc một lần một ngày
  function nghen(S) { // loại máy còn nhiều giờ việc nhất tính theo mọi lệnh đã nhận
    const v = {}; for (const j of S.jobs) { if (j.st === 'giao' || j.st === 'xe') continue; buocCua(j).forEach((b, i) => { if (i > j.i || (i === j.i && j.st === 'cho')) v[b[0]] = (v[b[0]] || 0) + lau(S, j, i); }); }
    const ds = Object.entries(v).map(([k, p]) => [k, p / dsCo(S).filter(x => loai(x) === k).length]).sort((a, b) => b[1] - a[1]); return ds.length ? { k: ds[0][0], phut: ds[0][1] } : null;
  }
  const soHai = (S, k) => !S.ct && coMay(S, k) ? DS.find(x => MAY[x].goc === loai(k) && !S.may[x].co) : undefined; // máy cùng loại còn mua được, tối đa ba máy một loại; cuộc thi giữ luật không mua thêm
  const GIAVC = S => S.vc ? 4 : 6, MAXVC = 6;
  function tuyenVC(S) { // người đầu tiên là trưởng bộ phận
    if (!bang(S, 2) || S.vc >= MAXVC || S.tien < GIAVC(S)) return false; const g = GIAVC(S); S.tien -= g; S.nay.chi += g; S.vc++;
    if (S.vc === 1) noi(S, 'Quản lý', 'Đã lập bộ phận vận chuyển, trưởng bộ phận nhận hết việc bốc xếp. Từ nay tôi rảnh tay lo đơn hàng.', 'tot'); else if (S.vc === 3) noi(S, 'Vận chuyển', 'Đủ ba người, trưởng bộ phận chia chuyến nên cả tổ đi nhanh hơn 20%.', 'tot'); return true;
  }
  function nhacViec(S) {
    if (!S.vc && bang(S, 2) && S.t > 200 && S.ng.some(x => x.k === 'ql') && motLan(S, 'lapvc')) noi(S, 'Quản lý', 'Vừa nhận đơn vừa bốc xếp, chạy không kịp thở. Lập bộ phận vận chuyển thôi!', 'canh', { chu: `Thuê trưởng bộ phận, ${GIAVC(S)} triệu`, viec: 'tuyenVC', d: {} });
    for (const k of dsCo(S)) {
      const m = S.may[k], cuaToi = (S.vai === 'to' && MAY[k].khu === S.khu) || (S.vai === 'tho' && S.my === k);
      if (m.ben < 45 && motLan(S, 'ben' + k)) noi(S, MAY[k].ten, `Máy mòn, độ bền còn ${Math.round(m.ben)}%. Để dưới 40% máy chạy chậm và dễ hỏng.`, 'canh', { chu: `Bảo trì, ${tien(giaBT(k))}`, viec: 'baoTri', d: { k } });
      if (m.ben < 30 && !cuaToi && !m.j && S.tien > 0) baoTri(S, k);
    }
    if (S.vai === 'kho') for (const g in GIAY) { const ve = giayVe(S, g), can = tongCan(S, g); if (S.kho[g] + ve < can && motLan(S, 'g' + g + Math.floor(can / GIAY[g].lo))) noi(S, 'Kho', `${GIAY[g].ten} không đủ cho các lệnh đã nhận.`, 'canh', { chu: `Mua ${so(GIAY[g].lo)} ${GIAY[g].dv}, ${tien(giaGiay(S, g))}`, viec: 'mua', d: { g } }); }
    if (S.tien < 0 && S.no < nac(S).noTD && motLan(S, 'tien')) noi(S, 'Kế toán', `Quỹ đang âm ${tien(-S.tien)}. Âm quá ${nac(S).am} triệu hai ngày liền là xưởng hết vốn.`, 'canh', { chu: 'Vay 50 triệu', viec: 'vay', d: {} });
    for (const [nh, ten] of [['kho', 'Kho nguyên liệu'], ['tp', 'Kho thành phẩm']]) { const c = sucChua(S, nh); if (c.dung > c.co * .9 && motLan(S, 'day' + nh)) noi(S, 'Kho', `${ten} sắp hết chỗ, đã dùng ${Math.round(c.dung / c.co * 100)}% số ô.`, 'canh', S.kc[nh] < (S.xn ? 3 : 2) && !dangLap(S, nh) && S.tien >= giaTang(S, nh) ? { chu: `Lắp thêm tầng kệ, ${giaTang(S, nh)} triệu`, viec: 'nangKho', d: { k: nh } } : { chu: `Thêm 2 kệ, ${2 * GIAKE} triệu`, viec: 'themKe', d: { n: 2 } }); }
    { const n = S.jobs.reduce((s, j) => s + (j.st === 'giao' && j.den && !j.lay ? kienCon(S, j) : 0), 0); if (n > 6 && motLan(S, 'choxe')) noi(S, 'Cổng ra', `${Math.round(n)} kiện thành phẩm đang chờ xe, các xe không kịp quay vòng.`, 'canh', bang(S, 5) && S.tien >= XE.lon.gia ? { chu: `Mua xe 12 kiện, ${XE.lon.gia} triệu`, viec: 'muaXe', d: { l: 'lon' } } : { chu: `Thuê một chuyến 12 kiện, ${THUE} triệu`, viec: 'giao', d: { thue: 1 } }); }
    for (const k of dsCo(S)) if (S.may[k].day && motLan(S, 'khu' + k)) noi(S, MAY[k].ten, 'Khu máy chật hàng chưa chở đi, máy phải dừng. Thêm người hoặc nới rộng khu máy.', 'canh');
    const n = nghen(S);
    if (n && n.phut > 420 && motLan(S, 'nghen')) { const h = soHai(S, n.k), g = giaNang(S, n.k); noi(S, MAY[n.k].ten, `Đang nghẽn nhất xưởng: còn khoảng ${phut(n.phut)} việc phía trước.`, 'canh', h && S.tien >= MAY[h].gm ? { chu: `Mua ${MAY[h].ten}, ${so(MAY[h].gm)} triệu`, viec: 'muaMay', d: { k: h } } : S.tien >= g && S.may[n.k].lv < 4 ? { chu: `Nâng cấp máy, ${so(g)} triệu`, viec: 'nangCap', d: { k: n.k } } : undefined); }
    if (S.vai === 'ql') { const dt = duTinh(S), j = S.jobs.find((j, i) => i && j.st === 'cho' && dt.xong[j.id] > j.han + 15); if (j && motLan(S, 'tre' + j.id)) noi(S, 'Quản lý', `Lệnh ${j.id} của ${tenK(S, j.khach)} dự tính trễ ${phut(dt.xong[j.id] - j.han)}.`, 'canh', { chu: 'Cho làm trước', viec: 'xepLai', d: { id: j.id, vt: 0 } }); }
    const h = ngay(S.t); for (const k in S.daNoi) if (S.daNoi[k] < h) delete S.daNoi[k];
  }
  const giaBT = k => Math.max(.5, Math.round(MAY[k].gia / 10) / 10);
  function baoTri(S, k) { const m = S.may[k], g = giaBT(k); if (m.ben > 95 || S.tien < g) return false; S.tien -= g; S.nay.chi += g; m.ben = 100; m.sua = Math.max(m.sua, S.t) + 20; noi(S, MAY[k].ten, 'Bảo trì máy, dừng 20 phút.'); return true; }
  const giaGiay = (S, g) => Math.round(GIAY[g].gia * S.giaG * 10) / 10;

  const chuK = x => MAY[x.k].ten;
  // Tình huống: vai nào xử lý, các cách chọn, cách máy tự chọn (md)
  const TH = {
    hong: { ten: 'Máy dừng đột ngột', vai: 'to', md: 0, chu: (S, x) => `${MAY[x.k].ten} kẹt giấy, báo lỗi rồi dừng giữa lệnh.`,
      chon: [['Gọi thợ sửa ngay', 'Mất 1,5 triệu, dừng 15 phút'], ['Tổ tự sửa', 'Không tốn tiền, dừng 45 phút'], ['Chạy chậm cho hết lệnh', 'Không dừng, tốc độ còn một nửa']] },
    mau: { ten: 'Lỗi in', vai: 'to', md: 0, chu: (S, x) => `${MAY[x.k].ten}: tờ vừa rút ra bị lệch chồng màu.`,
      chon: [['Dừng, canh lại máy', 'Dừng 12 phút'], ['Chạy tiếp, lọc sau', 'Hỏng thêm khoảng 8%, uy tín giảm 2'], ['Thay bộ kẽm mới', 'Mất 0,4 triệu, dừng 20 phút, uy tín tăng 1']] },
    nghi: { ten: 'Thiếu người', vai: 'to', md: 0, chu: (S, x) => `Một người ở tổ ${MAY[x.k].ten} xin nghỉ hết hôm nay.`,
      chon: [['Điều người tổ khác sang', 'Lấy một người ở tổ đang rảnh nhất'], ['Gọi người thời vụ', 'Mất 0,5 triệu, đủ người ngay'], ['Chấp nhận làm thiếu', 'Máy chạy chậm hơn hôm nay']] },
    lech: { ten: 'Lệch số giao nhận', vai: 'to', md: 0, chu: (S, x) => `Lệnh ${x.so}: tổ ${MAY[x.k].ten} đếm thấy thiếu so với số tổ trước giao.`,
      chon: [['Hai tổ đếm lại', 'Lệnh chờ thêm 10 phút'], ['Làm bù phần thiếu', 'Lệnh chờ 25 phút, mất 0,3 triệu'], ['Giao thiếu, giảm giá', 'Không chờ, tiền đơn giảm 5%']] },
    giay: { ten: 'Xe giấy về muộn', vai: 'kho', md: 1, chu: () => 'Nhà cung cấp gọi: xe chở giấy hỏng dọc đường, chậm thêm 90 phút.',
      chon: [['Chờ xe cũ', 'Không tốn thêm, chậm 90 phút'], ['Mua gấp nơi khác', 'Mất thêm 2,5 triệu, 20 phút có giấy']] },
    gap: { ten: 'Đơn gấp chen ngang', vai: 'ql', md: 1, chu: (S, x) => `${tenK(S, x.d.khach)} cần ${so(x.d.q)} ${HANG[x.d.h].dv} ${HANG[x.d.h].ten.toLowerCase()}, trả ${tien(x.d.gia)}, hạn ${gio(x.d.han)}.`,
      chon: [['Nhận, chen lên đầu', 'Các đơn khác lùi lại'], ['Nhận, xếp theo hạn', 'Có thể không kịp nếu máy đang kẹt'], ['Từ chối', 'Uy tín giảm 1']] },
    doi: { ten: 'Khách đổi ý', vai: 'ql', md: 1, chu: (S, x) => `${tenK(S, x.khach)} muốn sửa hình trên lệnh ${x.so}, trong khi kẽm đã ra xong.`,
      chon: [['Sửa và ra kẽm lại', 'Lệnh quay về khâu ra kẽm, thu thêm 10%'], ['Thuyết phục giữ mẫu cũ', 'Chạy tiếp, uy tín giảm 2']] },
    anh: { ten: 'Hình chưa rõ bản quyền', vai: 'ql', md: 0, chu: (S, x) => `Tổ chế bản báo: file lệnh ${x.so} của ${tenK(S, x.khach)} có hình nhân vật hoạt hình, khách chưa đưa giấy cho phép dùng.`,
      chon: [['Nhờ khách đổi hình', 'Lệnh chờ 40 phút, uy tín tăng 2'], ['Tự vẽ hình mới cho khách', 'Mất 1 triệu, chờ 15 phút, uy tín tăng 3'], ['Cứ in cho kịp', 'Một nửa khả năng bị khiếu nại: mất 12 triệu, uy tín giảm 12']] },
    gia: { ten: 'Giấy sắp tăng giá', vai: 'kho', md: 1, chu: () => 'Nhà cung cấp báo giấy cuộn tăng 12% từ hôm nay, chỉ giữ giá cũ cho chuyến này.',
      chon: [['Mua trữ theo giá cũ', '1.000 kg giấy viết và 500 kg couche, 50 phút sau xe tới'], ['Mua vừa đủ dùng', 'Giữ tiền mặt, các chuyến sau đắt hơn 12%']] },
    dao: { ten: 'Dao cùn', vai: 'to', md: 0, chu: (S, x) => `${chuK(x)}: mép giấy bị xơ, dao đã cùn.`,
      chon: [['Thay dao mới', 'Mất 1,2 triệu, dừng 15 phút'], ['Mài tạm', 'Không tốn tiền, dừng 30 phút'], ['Chạy tiếp cho hết lệnh', 'Hỏng thêm khoảng 6%']] },
    phu: { ten: 'Tổ xin bữa phụ', vai: 'to', md: 0, chu: (S, x) => `Khu ${KHU[MAY[x.k].khu]} làm dồn từ sáng, anh em xin một bữa phụ.`,
      chon: [['Duyệt bữa phụ', 'Mất 0,6 triệu, cả khu nhanh thêm 15% trong 2 giờ'], ['Hẹn cuối tháng', 'Không tốn tiền, khu chậm đi 5% trong 2 giờ']] },
    nhan: { ten: 'Nhãn thùng in sai', vai: 'kho', md: 0, chu: (S, x) => `Thùng hàng lệnh ${x.so} của ${tenK(S, x.khach)} dán nhãn ghi sai địa chỉ.`,
      chon: [['In nhãn mới, dán lại', 'Mất 0,2 triệu, chờ 20 phút'], ['Cứ giao đi', 'Uy tín giảm 3']] },
    dt: { ten: 'Xưởng khác giảm giá', vai: 'ql', md: 0, chu: () => 'Một xưởng gần đây vừa giảm giá. Vài khách quen gọi hỏi bạn có giảm theo không.',
      chon: [['Giữ giá, hứa đúng hạn', 'Uy tín tăng 1, đơn mới thưa đi một lúc'], ['Giảm 5% trong một ngày', 'Có ngay khách mới, đơn nhận hôm nay rẻ hơn 5%']] }
  };

  // KHÁCH ĐẾN XƯỞNG: khách chưa quen tới tận nơi (cach 'den'), quản lý phải ra gặp mới xem được đơn (gap: lúc gặp). Khách quen thì gọi điện
  const choGap = d => d.cach === 'den' && !d.gap, DIBO = 3;
  function donToi(S, d) {
    d.mid = S.mid = (S.mid || 0) + 1; const h = (S.ks || {})[d.khach]; if (S.ct || (than(S, d.khach) >= 2 && h && h.dung >= 2)) { if (!S.ct) d.cach = 'goi'; nghe('donmoi', { d }); return; }
    d.cach = 'den'; d.gap = 0; d.luc = S.t + DIBO; nghe('khachden', { d });
  }
  const kienNhan = S => 30 + 10 * net(S, 'kheo'); // khách chờ được bao nhiêu phút mới bực
  function gapXong(S, d, thay) { // thay: người khác tiếp thay, không tính công quản lý
    const w = Math.max(0, S.t - d.luc), qua = w - kienNhan(S); d.gap = S.t || .1;
    if (qua > 0) { const g = Math.min(.12, .02 * Math.ceil(qua / 15)); d.buc = g; d.gia = Math.round(d.gia * (1 - g) * 10) / 10; if (qua > 60) S.kh[d.khach] = Math.max(0, than(S, d.khach) - 1); noi(S, tenK(S, d.khach), `Chờ ${phut(w)} mới có người ra tiếp, bớt giá ${Math.round(g * 100)}% nhé.`, 'canh'); }
    else if (!thay) { themNet(S, 'kheo'); d.gia = Math.round(d.gia * (1 + .015 * net(S, 'kheo')) * 10) / 10; }
    d.luc = S.t; nghe('gapkhach', { d });
  }
  function chayGap(S) {
    const cho = S.moi.filter(d => choGap(d) && S.t >= d.luc); if (S.vai !== 'ql' || S.vp.le) for (const d of cho) if (S.t - d.luc >= 1) gapXong(S, d, 1);
    if (S.gkCho && !S.ng.some(x => x.k === 'ql') && !qlXe(S)) { const tu = S.gkTu && !S.qm ? S.gkTu : qlNha(S); S.gkCho = 0; S.gkTu = ''; S.gk = { t0: S.t, den: S.t + Math.max(.6, quang(S, tu, noiTiep(S)) * .8), tu }; }
    if (S.gk && S.t >= S.gk.den) { S.gk = null; for (const d of S.moi.filter(d => choGap(d) && S.t >= d.luc - DIBO)) gapXong(S, d); if (S.qm) { S.qtu = noiTiep(S); S.qt0 = S.t; S.qd = S.t + quang(S, S.qtu, S.qm); } }
  }
  function chayLay(S) { // khách tự lấy: hàng xong thì báo, một lúc sau khách tới chở về
    for (const j of S.jobs.filter(j => j.lay && j.st === 'giao' && j.den && (j.giu || 0) <= S.t)) {
      if (j.san == null) { j.san = S.t; j.hen = S.t + Math.min(25, 5 + xa(S, j) / 3); }
      if (S.t >= j.hen) { S.lo = S.lo.filter(l => l.j !== j.id); capTam(S); giaoDu(S, j); nghe('khachlay', { j }); }
    }
  }
  // MÀN 0, LẬP NGHIỆP: ba đơn định sẵn để làm quen, thuê dần bốn người đầu tiên
  const M0 = [[2, 400, 'Tiệm bánh Ú Nu', 1, 2.4, 330], [9, 60, 'Trà Lá Non', 0, 1.2, 360], [9, 110, 'Nhà sách Góc Hẻm', 0, 2.1, 420]], M0NG = 4;
  function chayM0(S) {
    const M = S.m0; if (!M) return; if (M.don > S.xong && !S.jobs.length && !S.moi.length) { M.don = S.xong; M.t = S.t + 15; } const n = M.don, truoc = S.jobs.length + S.moi.length;
    if (n < 3 && S.xong >= Math.min(n, 1) && (!truoc || (n === 2 && S.jobs.some(j => j.i >= 2 || j.st === 'giao' || j.st === 'xe'))) && S.t >= (M.t || 1)) { const [h, q, khach, lay, gia, han] = M0[n]; const d = taoDon(S, h, q, false, true); Object.assign(d, { khach, lay, gia, han: Math.ceil((S.t + han) / 15) * 15 }); M.don++; S.moi.push(d); donToi(S, d); M.t = S.t + 5; }
    if (S.xong >= 3 && tongNguoi(S) >= M0NG && !S.jobs.length) { delete S.m0; S.capXong = 0; S.capLoai = []; S.tien += 15; S.hen = S.t + 10; S.evt = S.t + 240; noi(S, 'Quản lý', 'Có khách, có thợ, vậy là thành tiệm in nhỏ rồi. Người quen góp thêm 15 triệu.', 'tot'); xetMoc(S, true); nghe('lencap', { cap: 1, sao: 0 }); }
  }
  function tuDungMay(S) { // quản lý tự sang máy có hàng chờ mà không ai đứng; đơn đầu tiên của màn 0 thì để người chơi tự bấm
    if (S.ct || qlBan(S) || S.gkCho || (S.m0 && S.xong < 1 && S.vai === 'ql') || (S.qm && S.may[S.qm].j)) return; if (S.qm && sanSang(S, S.qm)) return; const k = mayVang(S); if (k) dungMay(S, { k }); else if (S.qm && !S.qgiu && !hangCho(S, S.qm).length) dungMay(S, { k: '' });
  }
  const mayVang = S => dsCo(S).find(k => !S.may[k].n && k !== S.qm && !S.may[k].j && sanSang(S, k) && !dsCo(S).some(x => x !== k && loai(x) === loai(k) && S.may[x].n)) || dsCo(S).find(k => !S.may[k].n && k !== S.qm && S.may[k].j);
  function dungMay(S, d) { if (S.ct || (d.k && !coMay(S, d.k))) return false; const tu = d.tu && !S.qm ? d.tu : qlNha(S); S.qm = d.k || ''; S.qgiu = d.giu ? 1 : 0; if (S.ng.some(x => x.k === 'ql') || qlXe(S) || S.gk) return true; S.qtu = tu; S.qt0 = S.t; S.qd = S.t + quang(S, tu, qlNha(S)); return true; }
  // TRƯỞNG BỘ PHẬN XIN HỖ TRỢ: tắc ở đâu thì trưởng bộ phận đó đến gặp quản lý, đưa vài cách gỡ
  function xetDX(S) {
    if (S.ct || S.m0 || S.thi && S.jobs.length < 3) return; if (S.dx && (S.t > S.dx.het || S.vai !== 'ql')) S.dx = null; if (S.dx || S.vai !== 'ql' || S.t < (S.dxT || 0)) return;
    const moi1 = k => !(S.dxDa[k] > S.t - 300), ds = [], c = (chu, phu, viec, d, gia = 0) => ({ chu, phu, viec, d, gia });
    const tac = dsCo(S).filter(k => hangCho(S, k).length).map(k => [taiMay(S, k), k]).sort((a, b) => b[0] - a[0])[0];
    if (tac && moi1('n' + loai(tac[1])) && (tac[0] > 150 || (tac[0] > 60 && S.may[tac[1]].n < MAY[tac[1]].need))) {
      const k = tac[1], m = S.may[k], thieu = MAY[k].need - m.n, h = soHai(S, k), g = giaNang(S, k), ng = mayNghi(S, k).filter(x => !coViec(S, x.k)), chon = [];
      if (thieu > 0) chon.push(c(`Tuyển ${thieu} người cho ${MAY[k].ten}`, `${thieu * GIATUYEN} triệu, thêm ${tien(thieu * .35)} lương mỗi ngày`, 'tuyenMay', { k, n: thieu }, thieu * GIATUYEN));
      if (ng.length && m.n < toiDa(k)) { const x = ng.sort((a, b) => b.cung - a.cung)[0], n = Math.min(x.n, Math.max(1, thieu)); chon.push(c(`Mượn ${n} người của ${MAY[x.k].ten}`, x.cung ? 'Cùng khu, làm được ngay, không tốn tiền' : `Không tốn tiền, trái nghề nên làm được ${S.quy.nghe}%`, 'dieuSang', { tu: x.k, k, n })); }
      if (h && tac[0] > 150) chon.push(c(`Mua ${MAY[h].ten}, kèm ${MAY[h].need} thợ`, `${so(MAY[h].gm + MAY[h].need * GIATUYEN)} triệu, gỡ hẳn khâu này`, 'muaKem', { k: h }, MAY[h].gm + MAY[h].need * GIATUYEN));
      if (m.lv < 4 && chon.length < 3) chon.push(c(`Nâng cấp ${MAY[k].ten}`, `${so(g)} triệu, nhanh thêm 35%`, 'nangCap', { k }, g));
      if (chon.length) ds.push({ key: 'n' + loai(k), k, ai: 'Tổ trưởng ' + KHU[MAY[k].khu], chu: `${MAY[k].ten} đang dồn ${hangCho(S, k).length} lệnh, khoảng ${phut(tac[0])} việc.${thieu > 0 ? ` Tổ mới có ${m.n}/${MAY[k].need} người.` : ' Tổ đã đủ người mà vẫn không kịp.'} Quản lý tính giúp tôi.`, chon });
    }
    const ket = S.jobs.filter(j => !j.den && !j.dang && S.t - (j.giu || 0) > 12).length;
    if (ket >= 2 && bang(S, 2) && moi1('vc')) { const chon = []; if (S.vc < MAXVC) chon.push(c(S.vc ? 'Thêm một người vận chuyển' : 'Lập bộ phận vận chuyển', `${GIAVC(S)} triệu`, 'tuyenVC', {}, GIAVC(S))); if (S.xn < 4) chon.push(c('Mua xe nâng máy', `${GIAXN} triệu, chở 2 kiện một chuyến`, 'muaXN', {}, GIAXN)); if (!S.vc && aiCho(S) !== 'ranh') chon.push(c('Ai rảnh thì đi chở', 'Không tốn tiền, máy của họ bớt người một lúc', 'giaoCho', { ai: 'ranh' })); ds.push({ key: 'vc', k: 'tp', ai: S.vc ? 'Trưởng vận chuyển' : 'Tổ trưởng', chu: `${ket} lô hàng làm xong đang nằm chờ người chở, tổ sau phải đợi.`, chon }); }
    if (bang(S, 2)) for (const [nh, ten] of [['kho', 'Kho nguyên liệu'], ['tp', 'Kho thành phẩm']]) { const q = sucChua(S, nh); if (q.co && q.dung > q.co * .88 && moi1('k' + nh)) { const chon = []; if (S.kc[nh] < (S.xn ? 3 : 2) && !dangLap(S, nh)) chon.push(c('Lắp thêm tầng kệ', `${giaTang(S, nh)} triệu, nửa ngày xong`, 'nangKho', { k: nh }, giaTang(S, nh))); chon.push(c('Đặt thêm 4 kệ lẻ', `${4 * GIAKE} triệu, dùng được ngay`, 'themKe', { n: 4 }, 4 * GIAKE)); ds.push({ key: 'k' + nh, k: nh, ai: 'Thủ kho', chu: `${ten} đã đầy ${Math.round(q.dung / q.co * 100)}%. Đầy nữa là hàng phải để ra lối đi.`, chon }); } }
    const cho = choXe(S), kx = cho.reduce((a, j) => a + kienCon(S, j), 0); if (bang(S, 2) && kx > 5 && moi1('xe')) { const chon = [], l = bang(S, 5) ? 'lon' : 'nho'; if (xeNha(S).length < MAXXE) chon.push(c(`Mua ${XE[l].ten.toLowerCase()}`, `${giaXe(S, l)} triệu`, 'muaXe', { l }, giaXe(S, l))); if (!dangXep(S)) chon.push(c('Thuê một chuyến xe 12 kiện', `${THUE} triệu`, 'giao', { thue: 1 }, THUE)); if (chon.length) ds.push({ key: 'xe', k: 'tp', ai: 'Phụ trách giao hàng', chu: `${Math.round(kx)} kiện hàng đang chờ xe, ${cho.length} đơn chưa đi được.`, chon }); }
    if (bang(S, 3) && S.th.tot > 3000 && S.th.hong / S.th.tot > .015 && moi1('hong')) { const kh = Object.keys(S.tayNghe).filter(u => S.tayNghe[u] < 3 && dsCo(S).some(k => MAY[k].khu === u)).sort((a, b) => S.tayNghe[a] - S.tayNghe[b])[0]; if (kh) ds.push({ key: 'hong', k: dsCo(S).find(k => MAY[k].khu === kh), ai: 'Tổ trưởng ' + KHU[kh], chu: `Tháng này hàng hỏng ${(Math.round(S.th.hong / S.th.tot * 1000) / 10).toLocaleString('vi-VN')}%. Anh em xin được học thêm nghề.`, chon: [c(`Cho khu ${KHU[kh]} học nghề`, `${5 * (S.tayNghe[kh] + 1)} triệu, bớt 20% hàng hỏng`, 'hocNghe', { khu: kh }, 5 * (S.tayNghe[kh] + 1))] }); }
    if (!ds.length) return; S.dx = { ...ds[0], id: S.cid = (S.cid || 0) + 1, t: S.t, het: S.t + 240 }; S.dxDa[ds[0].key] = S.t; nghe('dexuat', S.dx);
  }
  function traDX(S, d) { const x = S.dx; if (!x) return false; const c = x.chon[d.c]; if (c) { if (c.gia > S.tien || VIEC[c.viec](S, c.d) === false) return false; themNet(S, 'giao'); noi(S, x.ai, `${c.chu}. Cảm ơn quản lý, tổ làm ngay.`, 'tot'); } else noi(S, x.ai, 'Vậy tổ cố thêm, khi nào kẹt quá tôi lại lên gặp.'); S.dx = null; S.dxT = S.t + 75; return true; }
  // VIỆC NÊN LÀM NGAY của quản lý, hiện thành nút lớn trên màn hình xưởng
  function viecNen(S) {
    if (S.ct || S.vai !== 'ql') return []; const r = [], cho = S.moi.filter(d => choGap(d) && S.t >= d.luc - 1);
    if (cho.length && !S.gk && !S.gkCho && !S.vp.le) { const w = Math.max(0, S.t - cho[0].luc); r.push({ l: 'khach', chu: `Ra gặp ${tenK(S, cho[0].khach)}`, phu: w > kienNhan(S) ? `Khách bực rồi, đã chờ ${phut(w)}` : w < 2 ? 'Khách cầm đơn vừa tới' : `Khách đang chờ ${phut(w)}`, viec: 'gapKhach', d: {}, gap: w > kienNhan(S) }); }
    if (S.m0) { const co = tongNguoi(S), dc = S.xong >= 2 ? 4 : S.xong >= 1 && S.jobs.length ? 2 : 0, k = ['inn', 'tay', 'goi', 'xen'][co]; if (co < dc && k && S.tien >= GIATUYEN) r.push({ l: 'thue', chu: `Thuê thợ ${MAY[k].ten}`, phu: `${GIATUYEN} triệu, còn ${tien(S.tien)}`, viec: 'tuyenMay', d: { k, n: 1 } }); }
    const v = mayVang(S); if (v && !(S.qm && S.may[S.qm].j) && !S.gk) r.push({ l: 'may', chu: `Ra đứng máy ${MAY[v].ten}`, phu: 'Hàng đã tới, chưa ai đứng máy', viec: 'dungMay', d: { k: v } });
    const x = choXe(S)[0]; if (x && !xeNha(S).length && !dangXep(S) && kienCon(S, x) <= 1.01 && !qlBan(S) && !qlDung(S)) r.push({ l: 'giao', chu: `Đi giao cho ${tenK(S, x.khach)}`, phu: `Xe máy, ${xa(S, x)} phút một lượt`, viec: 'giao', d: { may: 1 } });
    if (S.dx) r.push({ l: 'dx', chu: `${S.dx.ai} xin gặp`, phu: 'Có chỗ đang tắc, nghe đề xuất', mo: 'dx' });
    if (S.vp.hop && !(S.hop && S.hop.ngay === ngay(S.t)) && S.t % CA < 200) r.push({ l: 'hop', chu: 'Họp đầu ngày', phu: 'Chọn việc cả xưởng dồn sức hôm nay', mo: 'hop' });
    return r.slice(0, 3);
  }

  const HANDON = 150; // đơn mới chờ trả lời bao nhiêu phút
  let nghe = () => {}; // giao diện đăng ký để nhận tin: nghe(loại, dữ liệu)
  // Số ngẫu nhiên: bình thường dùng của trình duyệt; trong cuộc thi thì đơn hàng rút theo hạt giống chung để ai cũng nhận cùng bộ đơn
  let ngau = Math.random;
  const hatGiong = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const maSo = c => { let h = 2166136261; for (const x of c) h = Math.imul(h ^ x.charCodeAt(0), 16777619); return h >>> 0; };
  function voiHat(S, viec) { if (!S.ct) return viec(); ngau = hatGiong(maSo(S.ct.tuan) + 7919 * S.ct.so++); try { return viec(); } finally { ngau = Math.random; } }
  const rd = (a, b) => a + ngau() * (b - a);
  const lay = a => a[Math.floor(ngau() * a.length)];
  const so = n => Math.round(n).toLocaleString('vi-VN');
  const tien = n => (Math.round(n * 10) / 10).toLocaleString('vi-VN') + ' triệu';
  const ngay = t => Math.floor(t / CA) + 1;
  function dongHo(t) {
    const m = Math.floor(t % CA), g = m < 240 ? 420 + m : 540 + m;
    return Math.floor(g / 60) + ':' + String(g % 60).padStart(2, '0');
  }
  let bayGio = 0;
  function gio(t) {
    const d = ngay(t) - ngay(bayGio);
    return dongHo(t) + (d === 0 ? '' : d === 1 ? ' mai' : d > 1 ? ` ngày ${ngay(t)}` : ' hôm trước');
  }
  const phut = p => { p = Math.round(p); return p < 60 ? p + ' phút' : Math.floor(p / 60) + ' giờ' + (p % 60 ? ' ' + (p % 60) : ''); };

  const trongSo = () => ({ tot: 0, hong: 0, chay: 0, dung: 0 });

  function moi(ten, vai, cap = 1, thi) { const m0 = cap === 0; if (m0) cap = 1;
    const may = {}, to = [0, 40, 80, 160, 220, 600, 800];
    for (const k of DS) may[k] = mayMoi(!MAY[k].goc && CAPMAY[k] <= cap ? m0 ? 0 : NGUOI[k] : 0);
    const S = {
      v: 1, v6: 1, cap, ten, vai, mb: mbGoc(cap, !thi), ...(thi ? { ct: { so: 0 } } : {}), t: 0, tien: m0 ? 35 : to[cap], uy: 50, so: 101, sid: 1, jobs: [], moi: [], may, cho: m0 ? 0 : cap < 3 ? 1 : cap < 5 ? 2 : 5,
      kho: { ruot: cap < 2 ? 0 : cap < 3 ? 1000 : 2000, bia: cap < 3 ? 0 : 500, ram: 20 }, xe: [], toi: [],
      bao: 'so', treSo: TRE_SO, hoiSo: false, my: 'inn', khu: 'ht', sc: [], log: [], nghi: [],
      xong: 0, tre: 0, nay: { thu: 0, chi: 0, xong: 0, tre: 0, choBao: 0, lanBao: 0 }, tongBao: { so: [0, 0], cham: [0, 0] },
      vc: cap < 3 ? 0 : cap < 5 ? 1 : 3, tn: {}, hen: cap < 2 ? 30 : 25, evt: cap < 2 ? 260 : 90, dn: 0, hd: -1, gt: m0 ? {} : { to: 1, tho: 1, vc: 1, kho: 1, goi: 1 }, ...(cap < 3 && !thi ? { xeg: [] } : {}), ...(m0 ? { m0: { don: 0 }, hen: 1e9, evt: 1e9 } : {})
    };
    bayGio = 0; nangCu(S);
    if (m0) { noi(S, 'Quản lý', 'Xưởng mới mở: bốn cái máy và một mình tôi. Làm cho khách tin đã.'); return S; }
    if (cap === 1) { const d = taoDon(S, 9, 80, false, true); d.han = 420; d.lay = 0; S.moi.push(d); }
    else {
      themJob(S, taoDon(S, 1, 420, false, true)); themJob(S, taoDon(S, 2, 500, false, true));
      if (cap > 2) { const j = themJob(S, taoDon(S, 0, 2400, false, true)); j.i = 2; j.daGiay = { cat: 1 }; j.toi = 'in4'; datLo(S, j, 'in4', kienSau(S, j, 1)); }
      S.moi.push(taoDon(S, cap > 2 ? 0 : 3, 0, false, true));
    }
    noi(S, 'Quản lý', `Tháng ${thang(S)}. ${bang(S, 3) ? mua(S)[2] : 'Xưởng mới mở, làm cho khách tin đã.'} Đường lên cấp nằm ở đầu thẻ này.`);
    return S;
  }

  // CẤP, BÀI THI, KHÁCH QUEN, THÀNH TÍCH
  function doiUy(S, n) { S.uy = Math.max(0, Math.min(100, S.uy + (n > 0 ? n * (S.uy < 70 ? 1 : S.uy < 85 ? .5 : .25) : n))); } // càng cao càng khó lên
  // don: [mặt hàng, số lượng, khách]; ngay: số ngày làm; cho: được trễ mấy đơn; xong và uy: điều kiện vào thi
  // dk: việc phải xong mới được vào thi, xem DK. don: [mặt hàng, số lượng, khách]; ngay: số ngày làm; cho: được trễ mấy đơn
  // Hai cấp đầu cố ý dễ để làm quen, từ cấp 3 dài dần
  const THI = [null,
    { ten: 'Ngày hội phường', ngay: 1.5, cho: 1, dk: { xong: 3 }, don: [[2, 500, 'Tiệm bánh Ú Nu'], [9, 100, 'Nhà sách Góc Hẻm'], [2, 600, 'Trà Lá Non']], chu: 'Hai quán cần tờ gấp, nhà sách cần sổ tay ghim, cùng kịp ngày hội.' },
    { ten: 'Mùa quyết toán', ngay: 3, cho: 1, dk: { xong: 7, vc: 1, uy: 55 }, don: [[3, 300, 'Phòng khám Khoẻ Re'], [3, 350, 'Văn phòng Tí Tách'], [3, 250, 'Nhà sách Góc Hẻm'], [1, 600, 'Xưởng mộc Cộc Cộc']], chu: 'Ba nơi cần biểu mẫu, một nơi cần giấy, cùng một hạn.' },
    { ten: 'Trước khai giảng', ngay: 3, cho: 1, dk: { xong: 25, vo: 25000, uy: 64, quen: 2 }, don: [[0, 4000, 'Trường Cầu Vồng'], [0, 3500, 'Trường Đom Đóm'], [0, 2500, 'Trường Bút Chì'], [1, 500, 'Trường Lá Bàng']], chu: '10.000 cuốn vở cho ba trường và giấy cho một trường, trước ngày khai giảng.' },
    { ten: 'Bộ ấn phẩm trọn gói', ngay: 4, cho: 1, dk: { xong: 60, loai: 5, nghe: 3, uy: 70, quen: 4 }, don: [[4, 2000, 'Phòng khám Khoẻ Re'], [6, 1000, 'Nhà sách Góc Hẻm'], [7, 700, 'Đại lý miền Bắc'], [5, 1200, 'Đại lý miền Trung'], [0, 3000, 'Trường Lá Bàng'], [8, 150, 'Nhà sách Góc Hẻm']], chu: 'Sáu loại hàng khác nhau, đi qua gần hết các máy.' },
    { ten: 'Hợp đồng cả quận', ngay: 5, cho: 1, dk: { xong: 80, vo: 90000, may2: 5, xe: 3, uy: 74, tien: 500 }, don: ['Trường Cầu Vồng', 'Trường Đom Đóm', 'Trường Bút Chì', 'Trường Giấy Trắng', 'Trường Diều Giấy', 'Trường Hạt Mưa', 'Trường Lá Bàng'].map(k => [0, 5000, k]), chu: '35.000 cuốn vở cho bảy trường, trong lúc đơn thường vẫn về.' }];
  // Từng điều kiện: [tên, tính số đã đạt]. Tính trong cấp hiện tại: xong, vo, loai
  const DK = {
    xong: ['Giao đơn ở cấp này', S => S.capXong], uy: ['Uy tín', S => Math.floor(S.uy)], vc: ['Người ở bộ phận vận chuyển', S => S.vc], vo: ['Cuốn vở đã giao ở cấp này', S => S.capVo],
    quen: ['Khách thân từ bậc 3', S => Object.values(S.kh).filter(n => n >= 3).length], loai: ['Loại hàng in hộ đã giao', S => S.capLoai.filter(h => h >= 4 && h <= 8).length], nghe: ['Tổng bậc tay nghề các khu', S => Object.values(S.tayNghe).reduce((a, b) => a + b, 0)],
    may2: ['Máy đã mua thêm', S => DS.filter(k => MAY[k].goc && S.may[k].co).length], xe: ['Xe nhà', S => xeNha(S).length], tien: ['Quỹ, triệu', S => Math.max(0, Math.floor(S.tien - S.no))] };
  const dkThi = S => { const h = THI[S.cap]; return h ? Object.entries(h.dk).map(([k, can]) => [DK[k][0], Math.min(can, DK[k][1](S)), can, k]) : []; };
  function xetMoc(S, im) { // xong một việc lần đầu thì thưởng một khoản; im: chỉ ghi nhận việc đã đạt sẵn khi vừa lên cấp
    if (S.ct || S.thi || S.m0) return; for (const d of dkThi(S)) if (d[1] >= d[2] && !S.moc[d[3]]) { S.moc[d[3]] = 1; if (!im) { const g = thuong(S); S.tien += g; nghe('moc', { ten: d[0], can: d[2], thuong: g, het: dkThi(S).every(x => x[1] >= x[2]) }); } }
  }
  // Cấp 6 chơi dài: thương hiệu lan rộng theo tổng số vở nhà mình đã bán, mỗi bậc khách hỏi mua nhiều thêm 25%
  const HIEU = [[0, 'Mới ra mắt'], [12000, 'Quen mặt trong quận'], [45000, 'Có tiếng trong tỉnh'], [110000, 'Phủ cả vùng'], [220000, 'Bán khắp cả nước'], [400000, 'Vở quốc dân']];
  const bacHieu = S => HIEU.reduce((a, h, i) => S.vo.ban >= h[0] ? i : a, 0);
  const duocThi = S => !S.ct && !S.m0 && !!THI[S.cap] && !S.thi && S.t >= (S.thiLai || 0) && dkThi(S).every(d => d[1] >= d[2]);
  function batThi(S) {
    if (!duocThi(S)) return false; const h = THI[S.cap], han = S.t + h.ngay * CA;
    S.thi = { bd: S.t, han, n: h.don.length, xong: 0, tre: 0, cho: h.cho };
    for (const [m, q, khach] of h.don) { const d = taoDon(S, m, q, false, true); d.khach = khach; d.han = han; d.lay = 0; if (d.tuyen === 'nua') d.tuyen = 'dc'; themJob(S, d).thi = 1; }
    noi(S, 'Quản lý', `Bắt đầu bài thi "${h.ten}": ${h.don.length} đơn, hạn ${gio(han)}.`, 'tot'); return true;
  }
  function chamThi(S) {
    const T = S.thi; if (!T) return; const qua = S.jobs.filter(j => j.thi && S.t > j.han).length;
    if (T.tre + qua > T.cho) { S.thi = null; S.thiLai = S.t + CA / 2; for (const j of S.jobs) delete j.thi; doiUy(S, -4); noi(S, 'Quản lý', 'Bài thi chưa đạt vì trễ quá số đơn cho phép. Nửa ngày sau thi lại được.', 'canh'); nghe('thirot', { ten: THI[S.cap].ten }); }
    else if (T.xong >= T.n) { const sao = T.tre ? 1 : S.t - T.bd < (T.han - T.bd) * .75 ? 3 : 2; S.sao[S.cap] = sao; S.thi = null; lenCap(S, sao); }
  }
  function lenCap(S, sao) {
    S.cap++; S.capXong = 0; S.capVo = 0; S.capLoai = []; S.moc = {}; const c = nac(S); S.tien += c.von;
    for (const k of c.may) S.may[k].n = NGUOI[k]; moMay(S); if (S.cap === 3 && !xeNha(S).length) S.xeg.push({ id: S.cid = (S.cid || 0) + 1, l: 'nho', n: 0, ngay: 0, c: null }); if (S.cap >= 5) S.cho += 3;
    if (S.cap === 2) { S.hoiSo = false; S.tuSo = S.t; } S.nv = taoNV(S, S.th); S.hen = S.t + 10;
    noi(S, 'Quản lý', `Lên cấp ${S.cap}: ${c.ten}. ${c.chu} Vốn góp thêm ${c.von} triệu.`, 'tot'); xetMoc(S, true); nghe('lencap', { cap: S.cap, sao });
  }
  const tongSao = S => Object.values(S.sao).reduce((a, b) => a + b, 0);
  // Tính khách: kho trễ là mất uy tín gấp đôi; cham trả tiền sau hai ngày; gap hạn ngắn, trả thêm
  const TINH = { kho: ['Khó tính', 'trả thêm 8%, trễ hoặc lỗi thì phạt nặng'], cham: ['Trả chậm', 'giao xong hai ngày mới trả tiền'], gap: ['Hay gấp', 'hạn ngắn, trả thêm 12%'] };
  const KTINH = { 'Trường Giấy Trắng': 'kho', 'Phòng khám Khoẻ Re': 'kho', 'Đại lý miền Trung': 'kho', 'Trường Hạt Mưa': 'cham', 'Xưởng mộc Cộc Cộc': 'cham', 'Đại lý miền Bắc': 'cham', 'Trường Diều Giấy': 'gap', 'Quán Cơm Ba Bát': 'gap', 'Văn phòng Tí Tách': 'gap' };
  const than = (S, k) => S.kh[k] || 0; // độ thân 0 tới 5: đúng hạn +1, trễ -2
  const TT = {
    dau: ['Đơn đầu tay', 'Giao xong đơn đầu tiên', S => S.xong >= 1], hen: ['Đúng hẹn', '15 đơn đúng hạn liên tiếp', S => S.lt >= 15], cham: ['Bỏ sổ tay', '100 lần báo số bằng chạm', S => S.tongBao.cham[1] >= 100],
    ruot: ['Khách ruột', 'Một khách thân đủ 5 bậc', S => Object.values(S.kh).some(n => n >= 5)], thu: ['Thủ khoa', 'Một bài thi đạt 3 sao', S => Object.values(S.sao).includes(3)], van: ['Vạn cuốn vở', 'Giao đủ 10.000 cuốn vở trường', S => S.vg >= 10000],
    nghe: ['Bàn tay vàng', 'Một khu đạt tay nghề bậc 3', S => Object.values(S.tayNghe).some(n => n >= 3)], ti: ['Nửa tỉ trong quỹ', 'Quỹ đạt 500 triệu, không nợ', S => S.tien >= 500 && !S.no && S.xong >= 20], xe: ['Đội xe', 'Có từ 3 xe nhà', S => xeNha(S).length >= 3],
    hieu: ['Vở quốc dân', 'Thương hiệu đạt bậc cao nhất', S => bacHieu(S) >= 5], vo: ['Có tên có tuổi', 'Bán 10.000 cuốn vở nhà mình', S => S.vo.ban >= 10000], nam: ['Tròn một năm', 'Xưởng chạy đủ 12 tháng', S => S.ky >= 12], sao: ['Mười hai sao', 'Gom đủ 12 sao bài thi', S => tongSao(S) >= 12]
  };
  function xetTT(S) { xetMoc(S); if (S.cap === 6 && bacHieu(S) > (S.vo.bac || 0)) { S.vo.bac = bacHieu(S); const g = 40 * S.vo.bac; S.tien += g; nghe('hieu', { bac: S.vo.bac, ten: HIEU[S.vo.bac][1], thuong: g }); }
    for (const k in TT) if (!S.tt[k] && TT[k][2](S)) { S.tt[k] = ngay(S.t); nghe('thanhtich', { ten: TT[k][0], chu: TT[k][1] }); } }
  // CA ĐÊM (cấp 5): cuối ngày các máy đang dở lệnh chạy thêm 3 giờ, trả thêm lương
  function demChay(S, nguoi) {
    if (!S.dem || !bang(S, 5)) return 0; let co = 0;
    for (const k of dsCo(S)) { const m = S.may[k], j = m.j && job(S, m.j); if (!j || m.bao || m.sc || !m.n || (canGiay(j, k) && j.daGiay[loai(k)] !== 1)) continue; co++; let p = 180; const c = Math.min(p, m.canh); m.canh -= c; p -= c; if (m.canh <= 0 && m.phi) { m.hong += m.phi; m.phi = 0; }
      const d = suc(S, k) / 60 * p * sucNguoi(S, m, k) / nang(j, j.i), h = loai(k) === 'kem' ? 0 : d * .015; m.lam = Math.min(m.tong, m.lam + d - h); m.hong += Math.min(h, m.tong * .015); m.ben = Math.max(0, m.ben - 5); }
    return co ? Math.round(nguoi * 2) / 10 : 0;
  }
  // VỞ NHÀ MÌNH (cấp 6): in trước để kho, mỗi ngày bán theo mùa, giá, độ mới của mẫu và uy tín
  const GIAVO = [[6, 1.5, 'Giá rẻ'], [7.5, 1, 'Giá vừa'], [9.5, .55, 'Giá cao']], GIAMAU = 15;
  const cauVo = S => Math.round(1800 * Math.pow(mua(S)[0], 2.5) * GIAVO[S.vo.gia][1] * S.vo.moi * (.4 + S.uy / 125) * (1 + .25 * bacHieu(S)));
  function banVo(S) { const v = S.vo; if (!bang(S, 6) || !v.mau) return; const c = cauVo(S), n = Math.min(v.ton, c), thu = n * GIAVO[v.gia][0] / 1000, giu = v.ton * .00005; v.ton -= n; v.ban += n; v.hqua = { n, thieu: c - n, thu }; v.moi = Math.max(.35, v.moi * .95); S.tien += thu - giu; S.nay.thu += thu; S.nay.chi += giu; S.th.thu += thu; }
  function inVo(S, q) { if (!bang(S, 6) || !S.vo.mau) return false; const d = taoDon(S, 0, q, false, true); Object.assign(d, { khach: 'Kho vở nhà mình', gia: 0, han: S.t + 5 * CA, tuyen: 'dc', lay: 0 }); themJob(S, d).rieng = 1; return true; }
  const tienGiay = (S, d) => { let s = 0; for (const k in giayCua(d)) { const c = slGiay(S, d, k); for (const g in c) s += c[g] * giaGiay(S, g) / GIAY[g].lo; } return s; };
  const tienCong = (S, j) => buocCua(j).reduce((s, b, i) => { const k = b[0]; return s + (luong(j, i) * nang(j, i) / MAY[k].v * 60 + MAY[k].canh) * MAY[k].need * .35 / CA; }, 0); // tiền công ước tính của một đơn
  const canG = (S, g) => g === 'ram' || bang(S, g === 'ruot' ? 2 : 3); // loại giấy đã dùng tới ở cấp này
  const treSoThuc = S => S.m0 ? 1 : S.cap === 1 ? Math.min(10, S.treSo) : S.treSo; // tiệm nhỏ gọi nhau là nghe
  // CUỘC THI TUẦN: ai cũng bắt đầu cùng một xưởng cấp 3, cùng bộ đơn, chơi đúng 3 ngày trong game
  const NGAYTHI = 3, moiThi = tuan => { const S = moi('Xưởng dự thi', 'ql', 3, true); S.ct = { tuan, so: 0, het: NGAYTHI * CA, xong: 0 }; S.jobs = []; S.moi = []; S.lo = S.lo.filter(l => l.g); ngau = hatGiong(maSo(tuan)); try { for (const [h, q] of [[1, 400], [2, 500], [0, 2000]]) themJob(S, taoDon(S, h, q, false, true)); } finally { ngau = Math.random; } S.hen = 15; return S; };
  const phanDiem = S => ({ thu: Math.round(S.th.thu), dung: S.th.dung, tre: S.th.tre, uy: Math.round(S.uy) }), tinhDiem = p => Math.max(0, Math.round(p.thu + p.dung * 20 - p.tre * 30 + p.uy * 2));
  function soSanh(S0) { // chạy thử hai ngày trên bản sao, mọi vai do máy đóng
    const cu = nghe, t0 = bayGio, chay = bao => { let r = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) { const T = JSON.parse(JSON.stringify(S0)); T.vai = 'tho'; T.my = ''; T.bao = bao; T.thi = null; for (const j of T.jobs) delete j.thi; for (const x of T.sc) x.cuaToi = false; for (const k of DS) if (T.may[k].bao) T.may[k].bao = false; const a = [T.xong, T.tre]; T.th = thMoi(); T.tongBao = { so: [0, 0], cham: [0, 0] }; for (let n = 0; n < 1920; n++) tick(T, .5); r[0] += (T.xong - a[0]) / 4; r[1] += (T.tre - a[1]) / 4; r[2] += (T.tongBao[bao][1] ? T.tongBao[bao][0] / T.tongBao[bao][1] : 0) / 4; r[3] += T.nam.thu / 4 + T.th.thu / 4; } return r; };
    nghe = () => {}; try { return { so: chay('so'), cham: chay('cham') }; } finally { nghe = cu; bayGio = t0; }
  }

  function chonHang(S) { const hop = mua(S)[1]; return lay(HANG.flatMap((p, i) => !bang(S, CAPHANG[i]) || (S.cap === 4 && CAPHANG[i] === 4 && p.mo - 3 > S.capXong) ? [] : hop.includes(i) ? [i, i, i] : [i])); }
  function taoDon(S, h, q, gap, hien) { // hien: đơn lành, không ép giá hay hạn gắt
    const p = HANG[h];
    q = q || Math.round(rd(p.q[0], p.q[1]) / 50) * 50;
    const khach = lay(KHACH[p.khach].flatMap(k => Array(2 + than(S, k)).fill(k))), tinh = hien ? '' : KTINH[khach] || '', x = ngau();
    const kieu = hien || gap ? '' : x < .16 ? 'ep' : x < (bang(S, 2) ? .4 : .28) ? 'gat' : ''; // ép giá, hạn gắt
    const d = { h, q, khach, tuyen: 'dc', mang: bang(S, 4) && (h === 0 || h === 5) && ngau() < .35 ? 1 : 0, tinh, kieu };
    const he = (d.mang ? 1.08 : 1) * (gap ? 1.35 : rd(.95, 1.1)) * (.75 + S.uy / 250) * (S.giamDen > S.t ? .95 : 1) * (1 + than(S, khach) * .02) * (tinh === 'kho' ? 1.08 : tinh === 'gap' ? 1.12 : 1) * (kieu === 'ep' ? .55 : kieu === 'gat' ? 1.2 : 1);
    d.gia = Math.round(q * p.gia * he / 100) / 10; d.luc = S.t;
    d.lay = !S.ct && !hien && !gap && p.khach === 'v' && kienDon(S, d) <= 2 && ngau() < .4 ? 1 : 0; // 1: khách tự quay lại lấy hàng
    d.tuyen = goiY(S, d); const kt = soTuyen(S, d)[d.tuyen];
    d.han = Math.ceil((gap ? S.t + Math.max(100, (kt - S.t) * .75) : kt + (kieu === 'gat' ? rd(-110, 25) : tinh === 'gap' ? rd(20, 110) : rd(50, 260))) / 15) * 15;
    return d;
  }
  function thuNhan(S, d, dau) { // thử đưa đơn d vào lịch: giờ xong của nó, và những lệnh đang kịp sẽ thành trễ. dau: chen lên đầu
    const a = { ...d, id: -1, i: 0, st: 'cho', tu: S.t, daGiay: {} }, ds = d.tuyen === 'nua' ? [{ ...a, tuyen: 'dc', q: chiaNua(d.q) }, { ...a, id: -2, tuyen: 'tay', q: d.q - chiaNua(d.q) }] : [a], cu = S.jobs, truoc = duTinh(S).xong;
    let vt = dau ? 0 : cu.findIndex(x => x.han > d.han); if (vt < 0) vt = cu.length; let sau; S.jobs = [...cu.slice(0, vt), ...ds, ...cu.slice(vt)]; try { sau = duTinh(S).xong; } finally { S.jobs = cu; }
    return { xong: Math.max(...ds.map(j => sau[j.id])), tre: cu.filter(j => !j.rieng && truoc[j.id] <= j.han && sau[j.id] > j.han) };
  }
  const NUA = 1000, chiaNua = q => Math.round(q / 100) * 50; // đơn từ 1.000 cuốn mới chia đôi
  function soTuyen(S, d) { // giờ dự tính xong nếu chạy dây chuyền, làm tay, hoặc chia đôi
    const cu = S.jobs, vt = d.id ? cu.indexOf(d) : -1, tinh = ds => { S.jobs = vt < 0 ? cu : [...cu.slice(0, vt), ...ds, ...cu.slice(vt + 1)]; const r = duTinh(S, vt < 0 ? ds : null).xong; S.jobs = cu; return Math.max(...ds.map(j => r[j.id])); };
    const mau = d.id ? d : { ...d, i: 0, st: 'cho', tu: S.t, han: d.han || 0, daGiay: {} }, a = d.id || -1, r = { dc: tinh([{ ...mau, id: a, tuyen: 'dc' }]) };
    if (d.h) return r; r.tay = tinh([{ ...mau, id: a, tuyen: 'tay' }]);
    if (d.q >= NUA && !d.cap && !d.thi && !d.rieng) r.nua = tinh([{ ...mau, id: a, tuyen: 'dc', q: chiaNua(d.q) }, { ...mau, id: -2, tuyen: 'tay', q: d.q - chiaNua(d.q) }]);
    return r;
  }
  function goiY(S, d) { const r = soTuyen(S, d); return r.tay == null ? 'dc' : r.tay < r.dc - 20 && r.tay <= (r.nua || 1e9) + 20 ? 'tay' : r.nua < r.dc - 20 ? 'nua' : 'dc'; }
  const duocDoi = j => j.h === 0 && j.st === 'cho' && j.i <= 1 && !j.daGiay.cat; // chưa cắt giấy thì còn đổi được
  function chiaDoi(S, j) { // tách lệnh làm hai: nửa đầu dây chuyền, nửa sau làm tay
    const q = chiaNua(j.q), b = { ...j, id: S.so++, q: j.q - q, gia: j.gia * (1 - q / j.q), tuyen: 'tay', daGiay: { ...j.daGiay }, cap: j.id };
    j.gia -= b.gia; j.q = q; j.tuyen = 'dc'; j.cap = b.id; S.jobs.splice(S.jobs.indexOf(j) + 1, 0, b); for (const l of loCua(S, j.id)) S.lo.push({ ...l, j: b.id });
  }
  function themJob(S, d, dau) {
    const j = { id: S.so++, h: d.h, tuyen: d.tuyen === 'tay' ? 'tay' : 'dc', mang: d.mang ? 1 : 0, q: d.q, khach: d.khach, gia: d.gia, han: d.han, i: 0, st: 'cho', tu: S.t, giu: 0, daGiay: {}, den: 1, dang: 0, toi: null, tinh: d.tinh || '', ...(d.lay ? { lay: 1 } : {}) };
    let vt = dau ? 0 : S.jobs.findIndex(x => x.han > j.han);
    if (vt < 0) vt = S.jobs.length;
    S.jobs.splice(vt, 0, j); if (d.tuyen === 'nua') chiaDoi(S, j);
    return j;
  }

  const job = (S, id) => S.jobs.find(j => j.id === id);
  const tu = (S, k) => !(S.vai === 'tho' && S.my === k) && !(S.hd >= 0 && S.hd < 4 && k === 'inn'); // máy k có tự chạy không
  const luong = (j, i) => { const b = buocCua(j)[i]; return Math.max(1, Math.ceil(b[1] ? j.q * b[1] : b[2])); };
  // Đúng tốc độ thật khi máy còn bền; chỉ chậm đi khi độ bền dưới 40%
  const suc = (S, k) => { const m = S.may[k], h = S.hung[MAY[k].khu]; return MAY[k].v * (1 + .35 * (m.lv - 1)) * (m.ben < 40 ? .6 + m.ben / 100 : 1) * (h && h[0] > S.t ? h[1] : 1) * (1 + .02 * net(S, 'giao')) * (hopNay(S, 'nhanh') && S.hop.khu === MAY[k].khu ? 1.15 : 1); };
  const canhMay = (S, k) => MAY[k].canh * (1 - .1 * S.tayNghe[MAY[k].khu]);
  const sucNguoi = (S, m, k, n = m.n) => n ? Math.min(1.15, n * (1 - (1 - S.quy.nghe / 100) * Math.min(1, laNghe(S, m, k) / Math.max(1, m.n))) / MAY[k].need) : 0;
  const sanSang = (S, k) => hangCho(S, k).find(j => j.den && (!j.toi || j.toi === k) && (j.giu || 0) <= S.t); // lệnh đã có hàng tại máy k
  const hangCho = (S, k) => coMay(S, k) ? S.jobs.filter(j => j.st === 'cho' && buocCua(j)[j.i][0] === loai(k)) : [];
  const mayCua = (S, j) => j.may && S.may[j.may] ? j.may : buocCua(j)[j.i][0]; // máy đang giữ lệnh j
  // Số phút một bước cần, tính với số người hiện có (chưa có ai thì coi như nửa tổ)
  function lau(S, j, i, giongTruoc, k = buocCua(j)[i][0]) {
    const m = S.may[k];
    const e = Math.max(.5, sucNguoi(S, m, k));
    return Math.max(layXa(S, j, k), canhMay(S, k) * (giongTruoc && loai(k) !== 'dc' ? .4 : 1)) + luong(j, i) * nang(j, i) / (suc(S, k) * e) * 60;
  }

  // Lịch dự tính: chạy tới trước theo thứ tự ưu tiên hiện tại
  function duTinh(S, them) {
    const ds = them ? S.jobs.concat(them) : S.jobs, tre = S.bao === 'so' ? treSoThuc(S) : 1;
    const ranh = {}, cu = {}, xong = {}, doan = {}, v = [];
    const toiSau = (j, i) => { const b = buocCua(j); return phutCho(S, b[i][0], i + 1 < b.length ? b[i + 1][0] : 'tp', kienSau(S, j, i)); };
    const cung = {}; for (const k of dsCo(S)) { ranh[k] = Math.max(S.t, S.may[k].sua); cu[k] = S.may[k].cu; (cung[loai(k)] = cung[loai(k)] || []).push(k); }
    const som = t => cung[t].reduce((a, b) => ranh[b] < ranh[a] ? b : a);
    ds.forEach((j, u) => {
      doan[j.id] = [];
      const b = buocCua(j); let i = j.i, r = Math.max(S.t, j.giu || 0);
      if (j.st === 'chay') {
        const k = mayCua(S, j), m = S.may[k], e = Math.max(.5, sucNguoi(S, m, k));
        const con = m.canh + Math.max(0, m.tong - m.lam) * nang(j, i) / (suc(S, k) * e * m.toc) * 60 + Math.max(0, m.sua - S.t);
        doan[j.id].push([k, S.t, S.t + con]); ranh[k] = S.t + con; r = S.t + con + tre + toiSau(j, i); i++;
      } else if (j.st === 'bao') { r = Math.max(S.t, j.baoLuc || S.t) + toiSau(j, i); i++; }
      else if (j.st === 'xe') { xong[j.id] = Math.max(S.t, ...S.xeg.flatMap(x => x.c ? x.c.hang.filter(h => h.j === j.id).map(h => h.toi) : [])); return; }
      else if (j.st === 'giao') i = b.length;
      else if (!j.den && j.toi) { const l = loCua(S, j.id)[0]; if (l) r += phutCho(S, l.ve ? 'kho' : l.o, j.toi, kienLo(S, l)); }
      v.push({ j, u, i, r });
    });
    for (;;) {
      let hay = null;
      for (const x of v) {
        const b = buocCua(x.j); if (x.i >= b.length) continue;
        const k = som(b[x.i][0]), bd = Math.max(ranh[k], x.r);
        if (!hay || bd < hay.bd || (bd === hay.bd && x.u < hay.x.u)) hay = { x, k, bd };
      }
      if (!hay) break;
      const { x, k, bd } = hay, kt = bd + lau(S, x.j, x.i, cu[k] === x.j.h, k);
      doan[x.j.id].push([k, bd, kt]); ranh[k] = kt; cu[k] = x.j.h; x.r = kt + tre + toiSau(x.j, x.i); x.i++;
    }
    const xe = xeNha(S).map(x => ({ suc: XE[x.l].suc, t: sanXe(S, x) })); if (!xe.length) xe.push({ suc: 12, t: S.t }); // xếp xe theo thứ tự hàng ra
    for (const x of v.sort((a, b) => a.r - b.r)) {
      if (x.j.lay) { xong[x.j.id] = x.r; continue; }
      const j = x.j, kien = (j.st === 'giao' && kienCon(S, j)) || kienSau(S, j, buocCua(j).length - 1), y = xe.reduce((a, b) => b.t < a.t ? b : a), d = xa(S, j); let t = Math.max(x.r, y.t) + phutCho(S, 'tp', 'giao', Math.min(kien, y.suc)) + 20, con = kien;
      while (con > y.suc + .01) { con -= y.suc; t += 2 * d + 15; } xong[j.id] = t + d; y.t = Math.max(y.t, t - 20) + 2 * d * Math.min(1, con / y.suc);
    }
    return { doan, xong };
  }

  const canGiay = (j, k) => giayCua(j)[loai(k)];
  function slGiay(S, j, k) { // số giấy một bước lấy ra, gồm 3% hao và phần chỉnh dây chuyền
    const c = canGiay(j, k); if (!c) return null; const r = {}; for (const g in c) r[g] = c[g] * (j.q * 1.03 + (loai(k) === 'dc' ? S.quy.phi : 0)); return r;
  }
  function tongCan(S, g) { // giấy còn phải dùng cho các lệnh đã nhận
    let s = 0;
    for (const j of S.jobs) for (const k in giayCua(j)) if (!j.daGiay[k]) s += slGiay(S, j, k)[g] || 0;
    return s;
  }
  function layGiay(S, k, j) { // '' là đã có giấy tại máy
    const c = slGiay(S, j, k), t = loai(k); if (!c || j.daGiay[t] === 1) return ''; if (j.daGiay[t]) return 'Đang lấy giấy';
    for (const g in c) if (S.kho[g] < c[g] - .001) return 'Thiếu giấy';
    const ai = nguoiCho(S, [k]); if (!ai) return 'Thợ đang đi chở hàng';
    const kien = giayCan(S, j, k); let tu = null;
    for (const g in c) { let can = c[g]; for (const l of S.lo.filter(l => l.g === g && !l.ve).sort((a, b) => a.t - b.t)) { const lay = Math.min(can, l.sl); l.sl -= lay; can -= lay; tu = tu || l.o; if (can < .001) break; } } // lô vào trước dùng trước
    S.lo = S.lo.filter(l => !l.g || l.sl > .001); tinhKho(S);
    j.daGiay[t] = 2; taoChuyen(S, 'giay', ai, tu, k, kien, { j: j.id, g: t }); return 'Đang lấy giấy';
  }

  function nhanLenh(S, k) {
    const m = S.may[k]; m.day = false; if (m.j) return false;
    if (dayRa(S, k)) { m.day = true; return false; }
    const j = sanSang(S, k);
    if (!j) { // máy cùng loại đang bận mà còn hàng chờ thì kéo bớt sang đây
      if (m.n && !S.jobs.some(x => x.st === 'cho' && x.toi === k)) { const x = hangCho(S, k).find(x => x.den && x.toi && x.toi !== k && (S.may[x.toi].j || !S.may[x.toi].n)); if (x) { x.toi = k; x.den = 0; } }
      return false;
    }
    m.j = j.id; j.may = k; j.toi = k; j.st = 'chay'; m.canh = canhMay(S, k) * (m.cu === j.h && loai(k) !== 'dc' ? .4 : 1); m.phi = j.phi = loai(k) === 'dc' ? S.quy.phi : 0; m.lam = 0; m.hong = 0; m.tong = luong(j, j.i);
    datLo(S, j, k, Math.max(j.i ? kienSau(S, j, j.i - 1) : .01, kienSau(S, j, j.i)));
    m.tam = ''; m.bao = false; m.bd = S.t; m.cham = false; m.themHong = 0; m.dungLan = 0;
    return true;
  }
  function baoSo(S, k, j, tot, hong, cach) { // số liệu tới được quản lý, lệnh sang tổ sau
    S.log.unshift({ t: S.t, k, id: j.id, tot, hong, cach }); S.log.length = Math.min(S.log.length, 40);
    const m = S.may[k]; m.st.tot += tot; m.st.hong += hong; S.nay.lanBao++; S.th.bao++; S.th.tot += tot; S.th.hong += Math.max(0, hong - (j.phi || 0)); if (tot > 50) j.loi = Math.max(j.loi || 0, Math.max(0, hong - (j.phi || 0)) / tot); j.phi = 0;
    S.tongBao[cach][1]++;
    j.i++; j.tu = S.t;
    const b = buocCua(j);
    j.den = 0; j.dang = 0; j.giu = S.t; if (j.i >= b.length) { j.st = 'giao'; j.toi = 'tp'; } else { j.st = 'cho'; j.toi = chonNoi(S, k, b[j.i][0]); }
    nghe('bao', { k, id: j.id, tot, hong });
  }

  const taiMay = (S, k) => { // số phút việc đang nằm chờ trước máy
    let s = 0; for (const j of hangCho(S, k)) s += lau(S, j, j.i); return s / Math.max(1, dsCo(S).filter(x => loai(x) === loai(k)).length);
  };
  function tinhTrang(S, k) {
    const m = S.may[k], cho = hangCho(S, k).length, tai = taiMay(S, k);
    if (m.j && m.dung) return { muc: /^(Đang lấy|Thợ đang)/.test(m.dung) ? 'cho' : 'dung', chu: m.dung, cho, tai };
    if (m.day) return { muc: 'dung', chu: 'Hết chỗ để hàng', cho, tai };
    if (cho && (tai > 100 || cho >= 3)) return { muc: 'tac', chu: `Tắc ${cho} lệnh`, cho, tai };
    if (m.bao) return { muc: 'bao', chu: 'Chờ báo số', cho, tai };
    if (m.j) return { muc: 'chay', chu: m.canh > 0 ? 'Canh máy' : 'Đang chạy', cho, tai };
    if (cho) return { muc: 'cho', chu: !m.n && S.qm !== k ? 'Chưa có người' : sanSang(S, k) ? 'Có lệnh chờ' : 'Hàng đang tới', cho, tai };
    return { muc: 'ranh', chu: 'Trống', cho, tai };
  }

  // MƯỢN NGƯỜI: may[k].muon = { máy nhà: số người }. Cùng khu thì đổi chỗ tự do; khác khu phải có phiếu hai tổ trưởng ký.
  const soMuon = m => { let n = 0; for (const h in m.muon) n += m.muon[h]; return n; };
  // ĐÀO TẠO: S.biet['máy nhà>loại máy'] = số người của máy nhà đã biết đứng loại máy đó; S.hoc = [{ k, tu, n, den }] đang học, chưa xong thì chưa về
  const GIAHOC = 1, PHUTHOC = 240, GIATUYEN = 4;
  const biet = (S, h, k) => ((S.biet || {})[h + '>' + loai(k)]) || 0, dangHoc = (S, k, h) => (S.hoc || []).reduce((s, x) => s + (x.k === k && x.tu === h ? x.n : 0), 0);
  const roi = (S, k) => ron(S.may[k]) - (S.hoc || []).reduce((s, x) => s + (x.k === k ? x.n : 0), 0); // người có mặt và không đang học dở
  const laNghe = (S, m, k) => { let n = 0; for (const h in m.muon) n += Math.max(0, m.muon[h] - biet(S, h, k)); return n; }; // người mượn chưa học nghề
  const chuaBiet = (S, h, k) => Math.max(0, S.may[h].n + DS.reduce((s, x) => s + (S.may[x].muon[h] || 0), 0) - biet(S, h, k) - DS.reduce((s, x) => s + (loai(x) === loai(k) ? dangHoc(S, x, h) : 0), 0));
  const toiDa = k => Math.ceil(MAY[k].need * 1.15 - .001); // thêm hơn nữa cũng không nhanh hơn
  const coViec = (S, k) => !!S.may[k].j || hangCho(S, k).length > 0;
  const mayNghi = (S, k) => dsCo(S).filter(r => r !== k && ranhViec(S, r) && !S.may[r].bao).map(r => ({ k: r, n: roi(S, r), cung: !!k && MAY[r].khu === MAY[k].khu, biet: k ? Math.max(0, biet(S, r, k) - (S.may[k].muon[r] || 0)) : 0 }));
  const mayThieu = S => dsCo(S).filter(k => coViec(S, k) && S.may[k].n < MAY[k].need).map(k => ({ k, n: MAY[k].need - S.may[k].n }));
  function dieuSang(S, d) { // quản lý cho người ở máy đang nghỉ sang máy khác; khác khu thì ghi phiếu mượn để hết việc còn trả về
    const a = S.may[d.tu], b = S.may[d.k]; if (S.ct || !a || !b || d.tu === d.k || !coMay(S, d.k) || !mayNghi(S, d.k).some(x => x.k === d.tu)) return false;
    let n = 0; const c = Math.min(d.n || 1, mayNghi(S, d.k).find(x => x.k === d.tu).n); while (n < c && b.n < toiDa(d.k)) { chuyenNguoi(S, d.tu, d.k); n++; }
    if (n && MAY[d.tu].khu !== MAY[d.k].khu) S.pn = [{ id: S.cid = (S.cid || 0) + 1, k: d.k, tu: d.tu, n, t: S.t, ky: S.t, st: 'muon' }, ...S.pn].filter((x, i) => i < 14 || x.st === 'xin' || x.st === 'muon');
    return n || false;
  }
  function daoTao(S, d) { // vừa học vừa làm ở máy mới: nửa ngày sau thì đứng máy như thợ chính
    if (S.ct || !S.may[d.tu] || !S.may[d.k] || MAY[d.tu].khu === MAY[d.k].khu) return false; const n = Math.min(d.n || 1, chuaBiet(S, d.tu, d.k)); if (n < 1 || S.tien < n * GIAHOC) return false;
    const co = dieuSang(S, { ...d, n }); if (!co) return false; S.tien -= co * GIAHOC; S.nay.chi += co * GIAHOC; (S.hoc = S.hoc || []).push({ k: d.k, tu: d.tu, n: co, den: S.t + PHUTHOC }); return co;
  }
  function xongHoc(S) {
    for (const k of DS) for (const h in S.may[k].muon) { let du = S.may[k].muon[h]; for (const x of S.hoc || []) if (x.k === k && x.tu === h) { x.n = Math.min(x.n, du); du -= x.n; } }
    S.hoc = (S.hoc || []).filter(x => {
      if (!(S.may[x.k].muon[x.tu] > 0) || x.n < 1) return false; if (S.t < x.den) return true;
      const c = x.tu + '>' + loai(x.k); S.biet = { ...S.biet, [c]: ((S.biet || {})[c] || 0) + x.n }; noi(S, MAY[x.k].ten, `${x.n} người của ${MAY[x.tu].ten} đã học xong, từ nay đứng máy này như thợ chính.`, 'tot'); return false;
    });
  }
  function dieuHet(S) { // một lần bấm: người ở mọi máy nghỉ sang các máy có việc mà thiếu người
    if (S.ct) return false; let n = 0;
    for (const { k } of mayThieu(S).sort((a, b) => taiMay(S, b.k) - taiMay(S, a.k))) while (S.may[k].n < MAY[k].need) {
      if (S.cho > 0) { S.cho--; S.may[k].n++; dich(S, 'kho', k); n++; continue; }
      const r = mayNghi(S, k).filter(x => !coViec(S, x.k)).sort((a, b) => (b.cung || b.biet > 0) - (a.cung || a.biet > 0) || quang(S, a.k, k) - quang(S, b.k, k))[0]; if (!r || !dieuSang(S, { tu: r.k, k, n: 1 })) break; n++;
    }
    return n;
  }
  const botMuon = (m, h) => { if (--m.muon[h] <= 0) delete m.muon[h]; };
  const gonMuon = m => { while (soMuon(m) > m.n) botMuon(m, Object.keys(m.muon)[0]); };
  function chuyenNguoi(S, r, k) {
    const a = S.may[r], b = S.may[k]; let nha = r; if (soMuon(a) >= a.n) { nha = Object.keys(a.muon)[0]; botMuon(a, nha); }
    a.n--; b.n++; if (nha !== k && MAY[nha].khu !== MAY[k].khu) b.muon[nha] = (b.muon[nha] || 0) + 1; dich(S, r, k);
  }
  function veNha(S, k, h) {
    botMuon(S.may[k], h); S.may[k].n--; S.may[h].n++; dich(S, k, h);
    if (!S.may[k].muon[h]) for (const p of S.pn) if (p.st === 'muon' && p.k === k && p.tu === h) { p.st = 've'; p.ve = S.t; }
  }
  const ranhViec = (S, r) => roi(S, r) > 0 && !S.may[r].j && !hangCho(S, r).some(j => j.den || (j.toi || r) === r);
  function xinNguoi(S, k, can) { // tổ trưởng khu thiếu người lập phiếu gửi tổ trưởng khu đang rảnh
    if (can < 1 || S.pn.some(p => p.k === k && p.st === 'xin')) return false; const khac = dsCo(S).filter(r => MAY[r].khu !== MAY[k].khu);
    let r = khac.filter(r => ranhViec(S, r)).sort((a, b) => (biet(S, b, k) > 0) - (biet(S, a, k) > 0) || ron(S.may[b]) - ron(S.may[a]) || quang(S, a, k) - quang(S, b, k))[0], n = r ? Math.min(can, roi(S, r)) : 0;
    if (!r && !S.may[k].n) { r = khac.filter(r => S.may[r].n > 1 && ron(S.may[r])).sort((a, b) => S.may[b].n - S.may[a].n)[0]; n = 1; }
    if (!r) return false; const p = { id: S.cid = (S.cid || 0) + 1, k, tu: r, n, t: S.t, st: 'xin' }; p.cuaToi = kyBoiToi(S, p);
    S.pn = [p, ...S.pn].filter((x, i) => i < 14 || x.st === 'xin' || x.st === 'muon');
    if (p.cuaToi) noi(S, 'Tổ trưởng ' + KHU[MAY[k].khu], `Xin mượn ${n} người ở ${MAY[r].ten} sang ${MAY[k].ten}. Có việc lại thì trả về.`, 'canh', { chu: `Ký bàn giao ${n} người`, viec: 'kyPhieu', d: { id: p.id } });
    return true;
  }
  const kyBoiToi = (S, p) => S.vai === 'to' && MAY[p.tu].khu === S.khu;
  function kyPhieu(S, p, ep) {
    const r = S.may[p.tu], m = S.may[p.k]; let n = 0;
    while (n < p.n && roi(S, p.tu) > 0 && m.n < MAY[p.k].need && (ep || ranhViec(S, p.tu) || (!m.n && r.n > 1))) { chuyenNguoi(S, p.tu, p.k); n++; }
    p.st = n ? 'muon' : 'thoi'; if (n) { p.n = n; p.ky = S.t; } return n > 0;
  }
  function dieuNguoi(S) { // các tổ trưởng do máy đóng: dồn người trong khu, thiếu thì xin khu khác, hết việc thì trả người
    const duoc = k => !(S.vai === 'to' && MAY[k].khu === S.khu), viec = {};
    xongHoc(S); for (const k of DS) viec[k] = (S.may[k].j ? 30 : 0) + taiMay(S, k);
    for (const k of DS) for (const h of Object.keys(S.may[k].muon)) {
      const can = (S.may[h].j || sanSang(S, h)) && S.may[h].n < MAY[h].need; if (!can && viec[k]) continue;
      let n = can ? Math.min(S.may[k].muon[h], MAY[h].need - S.may[h].n) : S.may[k].muon[h]; n = Math.min(n, S.may[k].muon[h] - dangHoc(S, k, h)); while (n-- > 0 && ron(S.may[k])) veNha(S, k, h);
    }
    for (const p of S.pn) if (p.st === 'xin') { if (!viec[p.k] || S.t - p.t > 45) p.st = 'thoi'; else if (!p.cuaToi && S.t - p.t >= 3) kyPhieu(S, p); }
    for (const k of DS.filter(k => duoc(k) && viec[k]).sort((a, b) => viec[b] - viec[a])) {
      const m = S.may[k], cung = f => DS.filter(x => x !== k && MAY[x].khu === MAY[k].khu && roi(S, x) > 0 && f(x)).sort((a, b) => S.may[b].n - S.may[a].n)[0];
      while (m.n < MAY[k].need) { if (S.cho > 0) { S.cho--; m.n++; dich(S, 'kho', k); continue; } const r = cung(x => !viec[x]); if (!r) break; chuyenNguoi(S, r, k); }
      if (!m.n) { const r = cung(x => S.may[x].n > 1); if (r) chuyenNguoi(S, r, k); }
      if (m.n < MAY[k].need) xinNguoi(S, k, MAY[k].need - m.n);
    }
  }

  function taoTinhHuong(S) {
    const chay = DS.filter(k => S.may[k].j && !S.may[k].sc && !S.may[k].bao && S.may[k].sua < S.t);
    const co = [];
    const them = (loai, d) => { const n = nguoiXuLy(S, { loai, ...d }) ? 3 : 1; for (let i = 0; i < n; i++) co.push({ loai, ...d }); };
    if (chay.length) them('hong', { k: lay(chay.flatMap(k => S.may[k].ben < 40 ? [k, k, k, k] : [k])) }); // máy mòn dễ hỏng hơn
    const dao = chay.filter(k => loai(k) === 'cat' || loai(k) === 'xen'); if (dao.length) them('dao', { k: lay(dao) });
    const doc = chay.filter(k => !(S.hung[MAY[k].khu] && S.hung[MAY[k].khu][0] > S.t)); if (doc.length && S.t > 200) them('phu', { k: lay(doc) });
    const hinh = S.jobs.filter(j => j.st === 'cho' && j.i === 0 && !j.anh && buocCua(j)[0][0] === 'kem' && HANG[j.h].khach !== 'c'); if (hinh.length && !(S.vp && S.vp.tk && ngau() < .8)) { const j = lay(hinh); them('anh', { so: j.id, khach: j.khach }); }
    const thung = S.jobs.filter(j => j.st === 'giao' && j.den && !j.nhan); if (thung.length) { const j = lay(thung); them('nhan', { so: j.id, khach: j.khach }); }
    if (bang(S, 3) && S.t > 240 && S.giaG < 1.3 && S.tien > 40 && motLan(S, 'xetgia')) them('gia', {});
    if (S.t > 240 && !(S.giamDen > S.t) && motLan(S, 'xetdt')) them('dt', {});
    const may = chay.filter(k => loai(k) === 'in4' || loai(k) === 'in2'); if (may.length) them('mau', { k: lay(may) });
    const dong = DS.filter(k => S.may[k].n > 1 && ron(S.may[k])); if (dong.length && S.nghi.length < 3) them('nghi', { k: lay(dong) });
    const lech = S.jobs.filter(j => j.st === 'cho' && j.i > 0 && !j.lech); if (lech.length) { const j = lay(lech); them('lech', { so: j.id, k: buocCua(j)[j.i][0] }); }
    if (S.xe.some(x => !x.tre)) them('giay', {});
    if (S.jobs.length < 11 && S.t > 120) them('gap', {});
    const doi = S.jobs.filter(j => j.st === 'cho' && j.i > 0 && !j.doi && buocCua(j)[0][0] === 'kem' && ['cat', 'in4', 'in2'].includes(buocCua(j)[j.i][0]));
    if (doi.length && !(S.vp && S.vp.tk && ngau() < .8)) { const j = lay(doi); them('doi', { so: j.id, khach: j.khach }); }
    if (!co.length) return;
    const x = lay(co); x.id = S.sid++; x.t = S.t;
    if (x.loai === 'gap') x.d = taoDon(S, chonHang(S), 0, true);
    if (x.loai === 'anh' || x.loai === 'nhan') { const j = job(S, x.so); j[x.loai] = 1; j.giu = S.t + 999; }
    if (x.loai === 'hong' || x.loai === 'mau' || x.loai === 'dao') S.may[x.k].sc = x.id;
    if (x.loai === 'nghi') { S.may[x.k].n--; gonMuon(S.may[x.k]); S.nghi.push(x.k); }
    if (x.loai === 'lech') { const j = job(S, x.so); j.lech = 1; j.giu = S.t + 999; }
    if (x.loai === 'doi') { const j = job(S, x.so); j.doi = 1; j.giu = S.t + 999; }
    if (x.loai === 'giay') { const c = S.xe.find(c => !c.tre); c.tre = 1; c.den += 90; }
    x.cuaToi = nguoiXuLy(S, x);
    S.sc.push(x); nghe('tinhhuong', x);
  }
  function nguoiXuLy(S, x) { // tình huống này có thuộc vai người chơi đang cầm không
    if (S.vai === 'tho') return (x.loai === 'hong' || x.loai === 'mau' || x.loai === 'dao') && x.k === S.my;
    if (S.vai === 'to') return TH[x.loai].vai === 'to' && MAY[x.k].khu === S.khu;
    return TH[x.loai].vai === S.vai;
  }
  function xuLy(S, id, c) {
    const x = S.sc.find(a => a.id === id); if (!x) return;
    S.sc = S.sc.filter(a => a.id !== id);
    const m = x.k && S.may[x.k], j = x.so && job(S, x.so);
    const chi = n => { S.tien -= n; S.nay.chi += n; }, uy = n => doiUy(S, n);
    if (x.loai === 'hong') { m.sc = 0; if (c === 0) { chi(1.5); m.sua = S.t + 15; } else if (c === 1) m.sua = S.t + 45; else { m.toc = .5; m.cham = true; } }
    if (x.loai === 'mau') { m.sc = 0; if (c === 0) m.sua = S.t + 12; else if (c === 1) { m.themHong = .08; uy(-2); } else { chi(.4); m.sua = S.t + 20; uy(1); } }
    if (x.loai === 'nghi') {
      if (c === 0) {
        if (S.cho > 0) { S.cho--; m.n++; dich(S, 'kho', x.k); }
        else { const r = DS.filter(k => k !== x.k && ron(S.may[k])).sort((a, b) => (S.may[a].j ? 1 : 0) - (S.may[b].j ? 1 : 0) || S.may[b].n - S.may[a].n)[0]; if (r) chuyenNguoi(S, r, x.k); }
      } else if (c === 1) { chi(.5); m.n++; S.thoiVu = (S.thoiVu || 0) + 1; }
    }
    if (x.loai === 'lech' && j) { j.giu = S.t + [10, 25, 0][c]; if (c === 1) chi(.3); if (c === 2) j.gia *= .95; }
    if (x.loai === 'giay' && c === 1) { chi(2.5); const xe = S.xe.find(a => a.tre); if (xe) xe.den = S.t + 20; }
    if (x.loai === 'gap') { if (c === 2) uy(-1); else themJob(S, x.d, c === 0); }
    if (x.loai === 'doi' && j) { j.giu = 0; if (c === 0) { j.i = 0; j.gia *= 1.1; j.toi = null; j.den = 1; j.dang = 0; S.lo = S.lo.filter(l => l.j !== j.id); } else uy(-2); }
    if (x.loai === 'dao') { m.sc = 0; if (c === 0) { chi(1.2); m.sua = S.t + 15; m.ben = Math.min(100, m.ben + 10); } else if (c === 1) m.sua = S.t + 30; else m.themHong = .06; }
    if (x.loai === 'phu') { if (c === 0) chi(.6); S.hung[MAY[x.k].khu] = [S.t + 120, c === 0 ? 1.15 : .95]; }
    if (x.loai === 'nhan' && j) { j.giu = c === 0 ? S.t + 20 : 0; if (c === 0) chi(.2); else uy(-3); }
    if (x.loai === 'gia') { if (c === 0) for (const g of ['ruot', 'bia']) muaGiay(S, g); S.giaG = Math.min(1.4, S.giaG * 1.12); }
    if (x.loai === 'dt') { if (c === 0) { uy(1); S.hen += 70; } else { S.giamDen = S.t + CA; S.hen = S.t + 3; } }
    let sau = '';
    if (x.loai === 'anh' && j) { j.giu = S.t + [40, 15, 0][c]; if (c === 0) uy(2); if (c === 1) { chi(1); uy(3); } if (c === 2 && ngau() < .5) { chi(12); uy(-12); sau = ' Chủ hình đã khiếu nại, xưởng mất 12 triệu.'; } }
    noi(S, x.k ? chuK(x) : { ql: 'Quản lý', kho: 'Kho' }[TH[x.loai].vai], `${TH[x.loai].ten}: ${TH[x.loai].chon[c][0].toLowerCase()}.${sau}`, sau ? 'canh' : '');
    nghe('daxuly', { x, c });
  }

  const choXe = S => S.jobs.filter(j => j.st === 'giao' && j.den && !j.lay && (j.giu || 0) <= S.t); // đã nằm trong kho thành phẩm
  const kienCon = (S, j) => S.lo.reduce((s, l) => s + (l.j === j.id ? l.kien : 0), 0);
  const conChuyen = (S, x) => CHUYEN - (x.ngay === ngay(S.t) ? x.n : 0), xeSan = S => S.xeg.filter(x => !x.c && conChuyen(S, x) > 0), dangXep = S => S.xeg.some(x => x.c && x.c.di > S.t);
  function sanXe(S, x) { const t = x.c ? x.c.ve : S.t; return x.ngay === ngay(t) && x.n >= CHUYEN ? ngay(t) * CA : t; } // lúc xe đi được chuyến kế
  function giaoHang(S, d = {}) { // cổng ra chỉ xếp được một xe mỗi lúc; đơn lớn hơn xe thì đi nhiều chuyến
    if (dangXep(S)) return false; let ds = choXe(S); if (d.may) { if (S.ct || qlBan(S) || qlDung(S)) return false; ds = ds.filter(j => kienCon(S, j) <= 1.01); } if (!ds.length) return false; const tong = ds.reduce((s, j) => s + kienCon(S, j), 0); let x;
    const phi = d.may ? .05 : d.thue === 2 ? THUEBG : d.thue ? THUE : .3; if (d.thue || d.may) { if (S.tien < phi - (S.ct ? 0 : nac(S).am)) return false; x = { id: S.cid = (S.cid || 0) + 1, l: d.may ? 'may' : d.thue === 2 ? 'bagac' : 'thue', n: 0, ngay: 0, c: null }; S.xeg.push(x); }
    else { const r = xeSan(S); x = d.id ? r.find(a => a.id === d.id) : r.find(a => a.l === (tong > 4 ? 'lon' : 'nho')) || r[0]; }
    if (!x) return false; let cho = XE[x.l].suc, di = S.t; const hang = [];
    for (const j of ds) {
      if (cho < .01 || hang.length > 3) break; const l = loCua(S, j.id), n = tron(Math.min(cho, kienCon(S, j))); let b = n;
      const c = taoChuyen(S, 'xuat', d.may ? 'ql' : nguoiCho(S, dsCo(S).filter(k => loai(k) === 'goi')), l[0] ? l[0].o : 'tp', 'giao', n, { j: j.id, tp: 1 }); di = Math.max(di, c.den);
      for (const a of l) { const t = Math.min(b, a.kien); a.kien -= t; b -= t; } S.lo = S.lo.filter(a => a.j !== j.id || a.kien > .006); if (!loCua(S, j.id).length) j.st = 'xe';
      hang.push({ j: j.id, kien: n, xa: xa(S, j) * (d.may ? 1 - .1 * net(S, 'xong') : 1) }); cho -= n;
    }
    hang.sort((a, b) => a.xa - b.xa).forEach((h, i) => { h.toi = di + h.xa + i * 10; });
    capTam(S); x.n = (x.ngay === ngay(S.t) ? x.n : 0) + 1; x.ngay = ngay(S.t); x.c = { di, hang, ve: di + 2 * hang[hang.length - 1].xa + 10 * (hang.length - 1) };
    S.tien -= phi; S.nay.chi += phi; if (d.may) themNet(S, 'xong'); return true;
  }
  function tuGiao(S) { // máy đóng vai kho: gom gần đầy xe mới đi, trừ khi gấp; hết xe mà sắp trễ thì thuê
    const ds = choXe(S); if (!ds.length || dangXep(S)) return; const r = xeSan(S), tong = ds.reduce((s, j) => s + kienCon(S, j), 0);
    if (!S.ct && !xeNha(S).length) { // chưa có xe nhà: quản lý đi xe máy hoặc thuê xe
      const doi = S.t - Math.min(...ds.map(j => j.giu || S.t)), gap = ds.some(j => j.han - S.t - xa(S, j) < 60), dau = kienCon(S, ds[0]), xm = (S.aigiao || 'may') === 'may' && dau <= 1.01;
      if (S.m0 && S.vai === 'ql' && doi < 45) return; if (!gap && doi < (tong > 1.5 ? 10 : 25)) return;
      if (xm && !S.gkCho && !S.moi.some(choGap) && giaoHang(S, { may: 1 })) return; if (!xm || gap || doi > 80) giaoHang(S, { thue: tong <= 2.01 ? 2 : 1 }); return;
    }
    if (r.length) { if (tong >= XE[r[0].l].suc * .7 || ds.some(j => j.han - S.t - xa(S, j) < 90 || S.t - j.tu > 60)) giaoHang(S); return; }
    const som = Math.min(...xeNha(S).map(x => sanXe(S, x))); if (S.tien > 15 && tong > .3 && ds.some(j => som + xa(S, j) + 15 > j.han && S.t - j.tu > 10)) giaoHang(S, { thue: 1 });
  }
  function giaoDu(S, j) { // khách đã nhận đủ hàng của lệnh j
    S.jobs = S.jobs.filter(x => x !== j); if (j.h === 0) { S.vg += j.q; if (!j.rieng) S.capVo += j.q; } if (!S.capLoai.includes(j.h)) S.capLoai.push(j.h);
    if (j.rieng) { S.vo.ton += j.q; noi(S, 'Kho', `${so(j.q)} cuốn vở nhà mình đã vào kho bán.`, 'tot'); return; }
    const hs = hoSo(S, j.khach), tre = (j.lay && j.san != null ? j.san : S.t) - j.han, nua = j.cap && S.jobs.some(x => x.id === j.cap), kho = j.tinh === 'kho' ? 2 : 1; let thu = j.gia; // đơn chia đôi chỉ tính là một đơn, ở nửa giao sau
    if (tre > 0) { thu *= 1 - Math.min(.8, .08 + tre / 60 * .1); doiUy(S, -4 * kho); S.tre++; S.nay.tre++; S.th.tre++; S.lt = 0; hs.tre++; S.kh[j.khach] = Math.max(0, than(S, j.khach) - 2); }
    else if (!nua) { doiUy(S, 2); S.th.dung++; S.lt++; hs.dung++; S.kh[j.khach] = Math.min(5, than(S, j.khach) + 1); }
    const tra = ngau() < Math.min(.6, Math.max(0, (j.loi || 0) - .02) * 8 * (kho > 1 ? 1.5 : 1)); // hỏng nhiều thì khách soi ra lỗi
    if (tra) { thu *= .7; doiUy(S, -3 * kho); noi(S, 'Quản lý', `${tenK(S, j.khach)} trả lại một phần lệnh ${j.id} vì lỗi in, tiền đơn giảm 30%.`, 'canh'); }
    const khat = j.tinh !== 'cham' && !S.ct && !j.thi && ngau() < (100 - hs.uy) / 200 * (S.vp.kt ? .5 : 1); // khách uy tín thấp thỉnh thoảng khất một ngày
    if (j.tinh === 'cham' || khat) S.pt.push({ khach: j.khach, tien: thu, den: S.t + (khat || (S.vp && S.vp.kt) ? 1 : 2) * CA }); else S.tien += thu;
    if (khat) { hs.uy = Math.max(30, hs.uy - 3); noi(S, 'Kế toán', `${tenK(S, j.khach)} xin khất ${tien(thu)}, ngày mai mới trả.`); } else if (j.tinh !== 'cham') hs.uy = Math.min(100, hs.uy + 1);
    if (!S.ct && S.vp.kt) { const g = tienGiay(S, j), cg = tienCong(S, j); S.lai.unshift({ t: S.t, khach: j.khach, h: j.h, q: j.q, thu, giay: g, cong: cg }); S.lai.length = Math.min(S.lai.length, 12); }
    S.nay.thu += thu; S.th.thu += thu; if (!nua || tre > 0) { S.xong++; S.nay.xong++; S.capXong++; }
    if (j.thi && S.thi) { S.thi.xong++; if (tre > 0) S.thi.tre++; }
    nghe('giaoxong', { j, thu, tre, tra }); chamThi(S);
  }
  function chayXe(S) {
    for (const x of S.xeg) if (x.c) { for (const h of x.c.hang) if (!h.xong && S.t >= h.toi) { h.xong = 1; const j = job(S, h.j); if (j && j.st === 'xe' && !S.xeg.some(y => y.c && y.c.hang.some(z => z.j === j.id && !z.xong))) giaoDu(S, j); } if (S.t >= x.c.ve) x.c = null; }
    S.xeg = S.xeg.filter(x => XE[x.l].gia || x.c);
  }
  function muaGiay(S, g) {
    if (S.tien < -nac(S).am) return false; const tg = giaGiay(S, g);
    S.tien -= tg; S.nay.chi += tg; S.xe.push({ g, sl: GIAY[g].lo, den: S.t + 50, tre: 0 }); return true;
  }

  function nhapKho(S) { // dỡ giấy vào ô còn chỗ; hết chỗ thì xe đứng chờ ở cổng
    if (!S.toi.length) return; let co = false;
    for (const x of S.toi) {
      const kg = kgKien(S, x.g), kien = x.sl / kg, r = timO(S, 'g', kien, 'vao', false, true), vao = r ? r.reduce((s, a) => s + a.kien, 0) : 0; if (vao < Math.min(kien - .006, .25)) continue;
      const c = taoChuyen(S, 'nhap', nguoiCho(S, dsCo(S).filter(k => loai(k) === 'cat')), 'vao', r[0].o, tron(vao), { g: x.g }), het = kien - vao < .01;
      for (const a of r) S.lo.push({ g: x.g, sl: het ? x.sl * a.kien / vao : a.kien * kg, t: S.t, o: a.o, ve: c.id });
      x.sl = het ? 0 : x.sl - vao * kg; co = true;
    }
    S.toi = S.toi.filter(x => x.sl > 0); if (co && !S.toi.length) S.xeDi = S.t;
    if (S.toi.length && motLan(S, 'xecho')) noi(S, 'Kho', 'Xe giấy đang chờ ở cổng vì kho nguyên liệu hết chỗ.', 'canh', { chu: `Thêm 2 kệ, ${2 * GIAKE} triệu`, viec: 'themKe', d: { n: 2 } });
    return co;
  }

  const tongNguoi = S => DS.reduce((s, k) => s + S.may[k].n, S.cho + (S.vc || 0) + S.nghi.length + S.ng.filter(x => x.k === 'cho').length);
  function cuoiNgay(S) {
    const nguoi = tongNguoi(S);
    banVo(S); if (S.uy > 60) S.uy -= 1;
    const luongNgay = nguoi * .35 + (S.ct ? 0 : soVP(S) * LUONGVP) + nac(S).nen + demChay(S, nguoi), lai = S.no * .005; S.tien -= luongNgay + lai; S.nay.chi += luongNgay + lai;
    // hết ngày: người nghỉ quay lại, người thời vụ về
    for (const k of S.nghi) S.may[k].n++; S.nghi = [];
    for (; S.thoiVu > 0; S.thoiVu--) { if (S.cho > 0) S.cho--; else { const k = DS.slice().sort((a, b) => S.may[b].n - S.may[a].n)[0]; S.may[k].n--; gonMuon(S.may[k]); } }
    const tk = { ngay: ngay(S.t) - 1, ...S.nay, luong: luongNgay, may: {} };
    for (const k of DS) { tk.may[k] = S.may[k].st; S.may[k].st = trongSo(); }
    S.homQua = tk; S.nay = { thu: 0, chi: 0, xong: 0, tre: 0, choBao: 0, lanBao: 0 };
    nghe('hetngay', tk);
    S.am = S.tien < -nac(S).am ? (S.am || 0) + 1 : 0; if (S.am >= 2) { S.am = 0; nghe('phasan', {}); }
    if (ky(S) !== S.ky) hetThang(S);
  }

  function tick(S, dt) {
    const n0 = ngay(S.t); S.t += dt; bayGio = S.t;
    if (ngay(S.t) > n0) cuoiNgay(S);

    // Đơn mới
    if (S.t >= S.hen) {
      if (S.moi.length < 3) { S.moi.push(voiHat(S, () => taoDon(S, chonHang(S)))); donToi(S, S.moi[S.moi.length - 1]); }
      S.hen = S.t + voiHat(S, () => rd(38, 75)) * (S.jobs.length > 8 ? 1.7 : 1) * (1.6 - S.uy / 125) * nac(S).cau / (bang(S, 3) ? mua(S)[0] : 1);
    }
    if (!S.ct) { chayM0(S); chayGap(S); chayLay(S); }
    for (const d of S.moi) { if (S.m0 || choGap(d)) continue; const con = HANDON - (S.t - d.luc); if (con <= 0) nghe('donmat', { d }); else if (con < 40 && !d.nhac) { d.nhac = 1; nghe('dongap', { d, con }); } }
    S.moi = S.moi.filter(d => S.m0 || choGap(d) || S.t - d.luc < HANDON);
    for (const p of S.pt) if (S.t >= p.den) { S.tien += p.tien; noi(S, 'Kế toán', `${tenK(S, p.khach)} đã trả ${tien(p.tien)} tiền hàng.`, 'tot'); } S.pt = S.pt.filter(p => S.t < p.den);
    chamThi(S); if (S.ct && !S.ct.xong && S.t >= S.ct.het) { S.ct.xong = 1; nghe('hetthi', {}); }
    if (S.mocCu) { delete S.mocCu; xetMoc(S, true); }
    if (S.vai !== 'ql') { const d = S.moi.find(d => S.t - d.luc > 4); if (d) { S.moi = S.moi.filter(x => x !== d); if (S.jobs.length < 11 && d.kieu !== 'ep') { d.tuyen = goiY(S, d); if (soTuyen(S, d)[d.tuyen] <= d.han) themJob(S, d); } } }

    // Kho
    for (const x of S.xe.filter(x => x.den <= S.t)) { S.xe = S.xe.filter(y => y !== x); S.toi.push(x); nghe('xegiay', x); }
    if (S.vai !== 'kho') {
      nhapKho(S);
      for (const g in GIAY) if (canG(S, g)) { const ve = giayVe(S, g); if (S.kho[g] + ve < tongCan(S, g) + GIAY[g].lo * .5) muaGiay(S, g); }
      tuGiao(S);
    }
    chayXe(S); chayLap(S);

    // Người
    chayChuyen(S);
    if (S.t >= S.dn) { dieuNguoi(S); nhacViec(S); xetTT(S); if (!S.ct) { xetNet(S); tuDungMay(S); xetDX(S); } for (const n of S.nv) if (!n.xong && !NV[n.l].duoi && datNV(S, n)) thuongNV(S, n); S.dn = S.t + 5; }

    // Máy
    for (const k of DS) {
      const m = S.may[k]; m.dung = '';
      if (!m.j) { if (!coMay(S, k) || !tu(S, k) || (!m.n && !qlTai(S, k)) || !nhanLenh(S, k)) continue; }
      const j = job(S, m.j);
      if (m.bao) { S.nay.choBao += dt; S.th.cho += dt; S.tongBao.cham[0] += dt; if (tu(S, k)) xongMay(S, k); continue; }
      if (m.tam && tu(S, k)) m.tam = '';
      if (m.tamHet && S.t >= m.tamHet) { m.tam = ''; m.tamHet = 0; m.ban = 0; }
      const giay = layGiay(S, k, j), qt = qlTai(S, k), co = ron(m) + (qt ? 1 : 0);
      m.dung = m.sc ? 'Chờ xử lý' : m.sua > S.t ? 'Đang sửa' : m.tam ? m.tam : !m.n && S.qm !== k ? 'Thiếu người' : !co ? giay === 'Đang lấy giấy' ? giay : m.n ? 'Thợ đang đi chở hàng' : 'Quản lý đang đi vắng' : giay === 'Đang lấy giấy' && m.canh > 0 ? '' : giay;
      if (m.dung) { m.st.dung += dt; m.dungLan = (m.dungLan || 0) + dt; continue; }
      const e = sucNguoi(S, m, k, co) * (qt ? 1 + .15 * net(S, 'may') : 1); if (qt || (S.vai === 'tho' && S.my === k)) themNet(S, 'may', dt / 45); m.st.chay += dt; m.ben = Math.max(0, m.ben - dt * .025);
      if (m.canh > 0) { m.canh -= dt * Math.min(1, e); if (m.canh <= 0 && m.phi) { m.hong += m.phi; m.phi = 0; } continue; }
      if (giay) continue;
      const d = suc(S, k) / 60 * dt * e * m.toc / nang(j, j.i);
      if (tu(S, k)) m.ban = 0; else m.ban = Math.min(100, m.ban + dt * .9 * m.toc);
      const h = loai(k) === 'kem' ? 0 : d * (1 - .2 * S.tayNghe[MAY[k].khu]) * (hopNay(S, 'ky') ? .6 : 1) * ((m.toc > 1.1 ? .045 : m.toc < .9 ? .006 : .013) + (m.themHong || 0) + m.ban * .0008);
      m.lam += d - h; m.hong += h;
      if (m.lam >= m.tong) { m.lam = m.tong; if (tu(S, k)) xongMay(S, k); else { m.bao = true; m.baoTu = S.t; nghe('canbao', { k }); } }
    }
    for (const j of S.jobs) if (j.st === 'bao') {
      j.cachBao = j.cachBao || S.bao; S.nay.choBao += dt; S.th.cho += dt; S.tongBao[j.cachBao][0] += dt;
      if (S.t >= j.baoLuc) baoSo(S, mayCua(S, j), j, j.tot, j.hongSo, j.cachBao);
    }

    // Tình huống
    for (const x of S.sc.slice()) if (!x.cuaToi && S.t - x.t > 6) xuLy(S, x.id, TH[x.loai].md);
    if (S.t >= S.evt) { taoTinhHuong(S); S.evt = S.t + rd(45, 95); }
    if (!S.hoiSo && bang(S, 2) && S.bao === 'so' && S.t > 200 + (S.tuSo || 0)) { S.hoiSo = true; nghe('hoiso', {}); }
  }
  function nhaMay(m, j) { m.cu = j.h; m.j = 0; m.bao = false; m.themHong = 0; if (m.cham) { m.toc = 1; m.cham = false; } }
  function xongMay(S, k) { // máy đóng vai thợ: báo theo cách đang dùng
    const m = S.may[k], j = job(S, m.j);
    datLo(S, j, k, kienSau(S, j, j.i), j.i === buocCua(j).length - 1); j.st = 'bao'; j.tot = m.tong; j.hongSo = Math.round(m.hong); j.cachBao = S.bao; j.baoLuc = S.t + (S.bao === 'so' ? treSoThuc(S) : 1); nhaMay(m, j);
  }

  const VIEC = {
    vai: (S, d) => { S.vai = d.vai; for (const p of S.pn) p.cuaToi = kyBoiToi(S, p); for (const x of S.sc) x.cuaToi = nguoiXuLy(S, x); S.moi.forEach(m => { if (!choGap(m) && S.t - m.luc > 100) m.luc = S.t - 100; }); },
    khu: (S, d) => { S.khu = d.khu; for (const p of S.pn) p.cuaToi = kyBoiToi(S, p); for (const x of S.sc) x.cuaToi = nguoiXuLy(S, x); },
    chonMay: (S, d) => { S.my = d.k; for (const x of S.sc) x.cuaToi = nguoiXuLy(S, x); },
    nhanDon: (S, d) => { const x = S.moi[d.i]; if (!x || (choGap(x) && S.vai === 'ql')) return false; S.moi.splice(d.i, 1); themJob(S, x, d.dau); return true; },
    suaKhach, khachGoc: S => { if (S.ct) return false; S.tk = {}; S.xk = {}; return true; },
    giaoCho: (S, d) => { if (S.vc || !(d.ai === 'ql' || d.ai === 'ranh' || (MAY[d.ai] && coMay(S, d.ai)))) return false; S.aicho = d.ai; return true; },
    chonTuyen: (S, d) => { const x = S.moi[d.i]; if (!x || x.h || !['dc', 'tay', 'nua'].includes(d.t) || (d.t === 'nua' && x.q < NUA)) return false; x.tuyen = d.t; return true; },
    doiTuyen: (S, d) => { const j = job(S, d.id); if (!j || !duocDoi(j)) return false; if (d.t === 'nua') { if (j.q < NUA || j.cap || j.dang || j.thi || j.rieng) return false; chiaDoi(S, j); } else j.tuyen = d.t === 'tay' ? 'tay' : 'dc'; return true; },
    boDon: (S, d) => { S.moi.splice(d.i, 1); },
    xepLai: (S, d) => { const a = S.jobs.findIndex(j => j.id === d.id), b = Math.max(0, Math.min(S.jobs.length - 1, d.vt)); if (a >= 0) { const [j] = S.jobs.splice(a, 1); S.jobs.splice(b, 0, j); } },
    xepHan: S => { S.jobs.sort((a, b) => a.han - b.han); },
    nguoi: (S, d) => { const m = S.may[d.k]; if (d.n > 0 && S.cho > 0) { S.cho--; m.n++; dich(S, 'kho', d.k); } if (d.n < 0) { if (!ron(m)) return false; const h = soMuon(m) >= m.n && Object.keys(m.muon)[0]; if (h) veNha(S, d.k, h); else { S.cho++; m.n--; } } },
    xinNguoi: (S, d) => xinNguoi(S, d.k, MAY[d.k].need - S.may[d.k].n),
    kyPhieu: (S, d) => { const p = S.pn.find(p => p.id === d.id && p.st === 'xin'); return p ? kyPhieu(S, p, true) : false; },
    tuChoi: (S, d) => { const p = S.pn.find(p => p.id === d.id && p.st === 'xin'); if (!p) return false; p.st = 'thoi'; return true; },
    tuyenVC: S => tuyenVC(S),
    datTen: (S, d) => { const t = String(d.ten || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16); S.tn = { ...S.tn }; if (t) S.tn[d.key] = t; else delete S.tn[d.key]; return true; },
    dieuSang, daoTao: (S, d) => { const n = daoTao(S, d); if (n) themNet(S, 'giao'); return n; }, dieuHet, dungMay, traDX,
    gapKhach: (S, d) => { if (S.ct || S.gk || S.gkCho || !S.moi.some(choGap)) return false; S.gkCho = 1; S.gkTu = d.tu || ''; chayGap(S); return true; },
    xayVP: (S, d) => xayVP(S, d.k), aiGiao: (S, d) => { S.aigiao = d.l === 'thue' ? 'thue' : 'may'; },
    hop: (S, d) => { if (!S.vp.hop || !['nhanh', 'ky', 'cho'].includes(d.l)) return false; const n = nghen(S); S.hop = { ngay: ngay(S.t), l: d.l, khu: n ? MAY[n.k].khu : 'ht' }; themNet(S, 'giao', .5); return true; },
    muaKem: (S, d) => { const g = MAY[d.k].gm + MAY[d.k].need * GIATUYEN; if (S.tien < g || VIEC.muaMay(S, d) === false) return false; VIEC.tuyenMay(S, { k: d.k, n: MAY[d.k].need }); return true; },
    choVao: (S, d) => { const m = S.may[d.k]; let n = 0; while (n < (d.n || 1) && S.cho > 0 && m.n < toiDa(d.k)) { S.cho--; m.n++; dich(S, 'kho', d.k); n++; } return n || false; },
    tuyenMay: (S, d) => { const m = S.may[d.k], n = Math.min(d.n || 1, toiDa(d.k) - m.n); if (!coMay(S, d.k) || n < 1 || S.tien < n * GIATUYEN) return false; for (let i = 0; i < n; i++) { VIEC.tuyen(S); S.cho--; m.n++; dich(S, S.m0 ? 'giao' : 'kho', d.k); } if (S.qm === d.k && !m.j) dungMay(S, { k: '' }); nghe('tuyenmay', { k: d.k, n }); return n; },
    tuyen: S => { if (S.tien >= 4) { S.tien -= 4; S.nay.chi += 4; S.cho++; themNet(S, 'giao', .5); S.moiVe = (S.moiVe || 0) + 1; if (S.moiVe % 5 === 0) { themSan(S); noi(S, 'Quản lý', 'Xưởng đông người hơn nên đã rộng thêm một dãy sàn.', 'tot'); } } },
    muaMay: (S, d) => { const m = S.may[d.k], g = MAY[d.k].gm; if (!g || soHai(S, MAY[d.k].goc) !== d.k || S.tien < g) return false; m.co = 1; if (!datThem(S)) { m.co = 0; return false; } if (!S.tay) tuXep(S); S.tien -= g; S.nay.chi += g; noi(S, MAY[d.k].ten, 'Máy đã lắp xong, chung hàng lệnh chờ với máy cũ. Có người đứng là chạy.', 'tot'); return true; },
    baoTri: (S, d) => baoTri(S, d.k),
    hocNghe: (S, d) => { const n = S.tayNghe[d.khu], g = 5 * (n + 1); if (n >= 3 || S.tien < g) return false; S.tien -= g; S.nay.chi += g; S.tayNghe[d.khu]++; return true; },
    vay: S => { if (S.no >= nac(S).noTD) return false; S.no += 50; S.tien += 50; },
    tra: S => { const n = Math.min(50, S.no, S.tien); if (n <= 0) return false; S.no -= n; S.tien -= n; },
    khoanhNo: S => { S.no += 20 - S.tien; S.tien = 20; S.uy = Math.max(0, S.uy - 20); S.am = 0; noi(S, 'Kế toán', 'Đã gom các khoản âm thành nợ trả dần. Quỹ còn 20 triệu.', 'canh'); },
    damNut: (S, d) => { const x = S.dam.find(a => a.id === d.id); if (!x || !x.nut || x.da) return false; if (VIEC[x.nut.viec](S, x.nut.d) === false) return false; x.da = 1; return true; },
    nangCap: (S, d) => { const m = S.may[d.k], g = giaNang(S, d.k); if (m.lv >= 4 || S.tien < g) return false; S.tien -= g; S.nay.chi += g; m.lv++; },
    batDau: S => S.may[S.my].n ? nhanLenh(S, S.my) : false,
    toc: (S, d) => { const m = S.may[S.my]; if (!m.cham) m.toc = d.toc; },
    dung: (S, d) => { const m = S.may[S.my]; m.tam = d.ly; m.tamHet = d.ly === 'Vệ sinh máy' ? S.t + 4 : 0; },
    chayTiep: S => { const m = S.may[S.my]; m.tam = ''; m.tamHet = 0; },
    baoXong: (S, d) => { const m = S.may[S.my], j = job(S, m.j); if (!m.bao || !j) return; const k = S.my, tot = m.tong; datLo(S, j, k, kienSau(S, j, j.i), j.i === buocCua(j).length - 1); nhaMay(m, j); baoSo(S, k, j, tot, d.hong, 'cham'); },
    mua: (S, d) => muaGiay(S, d.g),
    nhapKho: S => nhapKho(S),
    giao: (S, d) => giaoHang(S, d),
    muaXe: (S, d) => { const x = XE[d.l]; if (!x || !x.gia || !bang(S, d.l === 'lon' ? 5 : S.ct ? 3 : 2) || S.tien < giaXe(S, d.l) || xeNha(S).length >= MAXXE) return false; { const g = giaXe(S, d.l); S.tien -= g; S.nay.chi += g; } S.xeg.push({ id: S.cid = (S.cid || 0) + 1, l: d.l, n: 0, ngay: 0, c: null }); themSan(S, 2); noi(S, 'Cổng ra', `${x.ten} mới đã về bãi. Xưởng rộng thêm một dãy sàn và hai kệ để chờ hàng.`, 'tot'); return true; },
    xuLy: (S, d) => xuLy(S, d.id, d.c),
    cachBao: (S, d) => { S.bao = d.bao; S.hoiSo = true; },
    treSo: (S, d) => { if (S.ct) return false; S.treSo = d.phut; },
    dat: (S, d) => datNhuong(S, d.k, d.v),
    tuXep: S => { if (S.lap.length || !tuXep(S)) return false; S.tay = 0; S.duongTay = 0; return true; },
    doiCo: (S, d) => { const [L, B] = d.c; if (CONG[d.k] || d.k === 'vp' || L < CO[d.k][0] || B < CO[d.k][1] || L > TOIDA || B > TOIDA) return false; if (!MAY[d.k]) return hopLe(S, d.k, S.mb.vt[d.k], d.c) ? noiKho(S, d.k, d.c) : false; return datNhuong(S, d.k, S.mb.vt[d.k], d.c); },
    xoay: (S, d) => { const v = S.mb.vt[d.k]; if (CONG[d.k] || !v) return false; if (datNhuong(S, d.k, [v[0], v[1], v[2] ? 0 : 1])) return true; if (!xoay(S, d.k)) return false; S.tay = 1; if (!S.duongTay) doiMB(S, tuDuong(S.mb)); return true; },
    coXuong: (S, d) => { const g = Math.max(0, d.w * d.h - S.mb.w * S.mb.h) * GIASAN; if (S.tien < g || !coXuong(S, d.w, d.h)) return false; S.tien -= g; S.nay.chi += g; return true; },
    batThi: S => batThi(S),
    caDem: S => { if (!bang(S, 5)) return false; S.dem = !S.dem; return true; },
    mauVo: (S, d) => { if (!bang(S, 6) || S.tien < GIAMAU) return false; S.tien -= GIAMAU; S.nay.chi += GIAMAU; S.vo.mau = d.ten; S.vo.moi = 1; return true; },
    giaVo: (S, d) => { S.vo.gia = d.n; }, inVo: (S, d) => inVo(S, d.q),
    oDuong: (S, d) => { const e = oc(d.x, d.y), l = loaiO(S, e); if (d.x < 0 || d.y < 0 || d.x >= S.mb.w || d.y >= S.mb.h || l !== (d.co ? '' : 'd')) return false; S.duongTay = 1; S.tay = 1; return doiMB(S, { ...S.mb, duong: d.co ? [...S.mb.duong, e] : S.mb.duong.filter(a => a !== e) }); },
    chinhSo: (S, d) => S.ct ? false : chinhSo(S, d),
    chinhGoc: S => { S.chinh = {}; apSo(S); },
    tuDuong: S => { S.duongTay = 0; return doiMB(S, tuDuong(S.mb)); },
    xoaDuong: S => (S.duongTay = S.tay = 1) && doiMB(S, { ...S.mb, duong: [] }),
    oKe: (S, d) => { // đặt mất tiền, gỡ được trả lại, nên dời kệ không tốn thêm
      const e = oc(d.x, d.y), l = loaiO(S, e); if (d.x < 0 || d.y < 0 || d.x >= S.mb.w || d.y >= S.mb.h || (d.co ? (l && l !== 'd') || S.tien < GIAKE : l !== 'ke')) return false;
      if (!doiMB(S, { ...S.mb, ke: d.co ? [...S.mb.ke, e] : S.mb.ke.filter(a => a !== e) })) return false; S.tay = 1; S.tien += d.co ? -GIAKE : GIAKE; return true;
    },
    themKe: (S, d) => { if (S.tien < GIAKE * d.n) return false; const dt = S.mb.w * S.mb.h; let m = themKe(S.mb, d.n); if (!m) { if (!coXuong(S, S.mb.w, S.mb.h + 1) && !coXuong(S, S.mb.w + 1, S.mb.h)) return false; m = themKe(S.mb, d.n); } if (!m || !doiMB(S, m)) return false; const g = GIAKE * d.n + (S.mb.w * S.mb.h - dt) * GIASAN; S.tien -= g; S.nay.chi += g; return true; },
    muaXN: S => { if (S.xn >= 4 || S.tien < GIAXN) return false; S.xn++; S.tien -= GIAXN; S.nay.chi += GIAXN; noi(S, 'Kho', 'Xe nâng máy đã về: chở 2 kiện một chuyến, chạy nhanh gần gấp đôi.', 'tot'); return true; },
    quy: (S, d) => { if (S.ct) return false; if (!(d.n > 0) || !(d.ten in quyGoc())) return false; S.quy = { ...S.quy, [d.ten]: d.n }; return true; },
    nangKho: (S, d) => nangKho(S, d.k),
    huyLap: (S, d) => huyLap(S, d.k),
    mbGoc: S => { if (S.lap.length) return false; const cu = S.mb, m = mbGoc(S.cap, false); if (S.vp && kichVP(S) > 2) m.co = { ...m.co, vp: [kichVP(S), 2] }; if (themO(S, cu, m) > S.tien) return false; if (!doiMB(S, m) || !datThem(S)) { S.mb = cu; xepLo(S); return false; } S.tien -= themO(S, cu, m); return true; },
    mbMa: (S, d) => { if (S.lap.length) return false; const m = docMa(d.ma), cu = S.mb; if (!m || themO(S, cu, m) > S.tien) return false; const vt = { ...m.vt }, co = { ...m.co }; delete vt.vp; delete co.vp; if (S.vp && kichVP(S) > 2) co.vp = [kichVP(S), 2]; for (const k in vt) if (MAY[k] && !coMay(S, k)) delete vt[k]; if (!doiMB(S, { ...m, vt, co }) || !datThem(S)) { S.mb = cu; xepLo(S); return false; } S.tien -= themO(S, cu, m); S.tay = S.duongTay = 1; return true; }
  };
  const giaNang = (S, k) => Math.round(MAY[k].gia * Math.pow(1.7, S.may[k].lv - 1));
  const lam = (S, viec, d = {}) => { bayGio = S.t; return VIEC[viec](S, d); };

  const oXem = (S, e) => ({ loai: loaiO(S, e), day: dayO(S)[e] || 0, lo: S.lo.filter(l => l.o === e).map(l => ({ ...l, kien: kienLo(S, l) })) });
  const kienDon = (S, d) => kienSau(S, d, buocCua(d).length - 1);
  return { mayNghi, VP, LUONGVP, kichVP, soVP, NET, NETMOC, net, choGap, kienNhan, viecNen, qlBan, qlTai, qlXe, qlNha, qlDung, noiTiep, xeNha, giaXe, THUEBG, M0NG, tienCong, DIBO, mayThieu, coViec, toiDa, biet, chuaBiet, dangHoc, GIAHOC, PHUTHOC, GIATUYEN, KHACH, kienDon, NHOMK, tenK, xemKhach, thuNhan, aiCho, thoRanh, DK, HIEU, bacHieu, slGiay, giayCua, BASE, GIAVC, MAXVC, NGAYTHI, moiThi, phanDiem, tinhDiem, CAP, nac, bang, CAPHANG, THI, dkThi, duocThi, tongSao, TINH, than, TT, GIAVO, GIAMAU, cauVo, tienGiay, canG, treSoThuc, soSanh, HANDON, GIASAN, thuong, buocCua, soMuon, soTuyen, goiY, duocDoi, NUA, xa, XE, CHUYEN, THUE, MAXXE, kienCon, conChuyen, xeSan, dangXep, heSo, dangLap, giaTang, GIAO, ranhViec, maXuong, docXuong, SOGOC, oXem, oNhom, dayO, sucChua, choMay, loaiO, luoi, coMon, CO, thuCo, duong, ron, sanSang, giayVe, tongNguoi, kienLo, phan, kgKien, xeRanh, GIAKE, GIAXN, NV, thang, mua, nghen, soHai, giaBT, giaGiay, dsCo, monCo, loai, NT, o, vung, thuDat, hopLe, quang, duongDi, maMB, nangCu, choXe, MON, CONG, nhuong, CA, KHU, MAY, DS, GIAY, HANG, TH, moi, tick, lam, duTinh, tinhTrang, hangCho, tongCan, giaNang, luong, job, so, tien, gio, dongHo, ngay, phut, canGiay,
    set nghe(f) { nghe = f; }, dongBo: S => { bayGio = S.t; } };
})();
if (typeof module !== 'undefined') module.exports = XUONG;
