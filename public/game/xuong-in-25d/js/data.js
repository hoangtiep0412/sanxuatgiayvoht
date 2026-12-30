/**
 * Dữ liệu nền tảng PrintMaster 2.5D × Vào Ca Xưởng In v5.3 (HTData)
 * Kết hợp đồ họa 2.5D Isometric sắc nét với toàn bộ chiều sâu hệ thống v5.3:
 * - 6 Cấp xưởng (Tiệm in nhỏ -> Thương hiệu vở) + 5 Bài thi lên cấp (1–3 sao) + Hướng dẫn 8 bước Cấp 1
 * - Cấp 6: Tự ra Thương hiệu Vở nhà mình (5 bậc tới "Vở quốc dân")
 * - 17 Khách quen có cá tính (Khó tính, Hay gấp, Trả chậm, Bình thường) & khoảng cách giao xe
 * - 10 Mặt hàng & 13 Loại máy chuẩn v5.3 (+5 Máy số 2 ở Cấp 5, Ca đêm)
 * - 13 Tình huống bất ngờ theo vai chơi & 13 Thành tích huy hiệu
 */

window.HTData = (() => {
  const VERSION = '5.3-2.5D';

  const COMPANY = {
    name: 'Nhà Máy In PrintMaster',
    brands: 'PrintMaster Paper & Offset',
    address: 'Khu Công nghiệp In & Bao bì (Mô phỏng 2.5D)'
  };

  // 1. BỐN VAI CHƠI (Người chơi cầm 1 vai, 3 vai còn lại AI tự động lo!)
  const ROLES = [
    {
      id: 'manager', label: 'Quản lý', icon: '👔',
      desc: 'Nhận/bỏ đơn, chọn cách làm vở, sắp thứ tự lệnh, vay vốn & đi thi lên cấp',
      aiDesc: 'AI tự nhận đơn dự tính Kịp hạn, bỏ đơn ép giá, ngưng nhận khi >= 11 lệnh'
    },
    {
      id: 'leader', label: 'Tổ trưởng', icon: '🦺',
      desc: 'Điều người giữa các máy, ký phiếu mượn người chéo khu (60%), bảo trì & xử lý sự cố',
      aiDesc: 'AI tự động điều phối người mỗi 5 phút theo khối lượng việc & khâu nghẽn'
    },
    {
      id: 'operator', label: 'Thợ máy', icon: '🔧',
      desc: 'Trực tiếp đứng 1 máy: chọn 3 tốc độ (Chậm 75% · Vừa 100% · Nhanh 130%), lau máy bẩn (4p) & chạm báo số',
      aiDesc: 'AI tự nhận lệnh kế tiếp, chạy tốc độ Vừa (100%) và giữ máy sạch'
    },
    {
      id: 'logistics', label: 'Kho & Giao', icon: '🚚',
      desc: 'Mua giấy, dỡ xe giấy vào kệ, ghép chuyến giao hàng (tối đa 4 đơn/chuyến) & nâng kệ/xe nâng',
      aiDesc: 'AI tự mua giấy khi sắp thiếu, tự dỡ xe giấy, gom gần đầy xe hoặc sát hạn mới xuất bến'
    }
  ];

  // 2. BỐN CHẾ ĐỘ MÁY QUAY TỰ ĐỘNG (Tạm dừng 8s khi người chơi chạm/kéo bản đồ)
  const CAMERA_MODES = [
    { id: 'follow_me', label: 'Theo tôi', icon: '🎥', desc: 'Đi theo vai đang cầm; có người báo cáo thì lia qua rồi quay lại' },
    { id: 'follow_speaker', label: 'Theo người nói', icon: '💬', desc: 'Lần lượt lia máy quay tới từng người đang trao đổi trên xưởng' },
    { id: 'overview', label: 'Cả xưởng', icon: '🏭', desc: 'Bao quát toàn bộ mặt sàn nhà xưởng và 2 cổng xe' },
    { id: 'free', label: 'Đứng yên', icon: '✋', desc: 'Giữ nguyên góc nhìn tại vị trí bạn kéo tới' }
  ];

  // 3. LỘ TRÌNH 6 CẤP XƯỞNG & ĐIỀU KIỆN BÀI THI LÊN CẤP
  const LEVELS = [
    {
      level: 1, name: 'Tiệm in nhỏ', startCash: 40000000, capitalGrant: 0,
      fixedDailyCost: 2000000, maxLoan: 50000000, dangerNegative: 30000000, monthGoalReward: 4000000,
      cols: 12, rows: 10, startWorkers: 6,
      unlockMachines: ['digital_1', 'stitch_1', 'trim_1', 'pack_1'],
      unlockProducts: ['to_gap_nhanh', 'so_tay_ghim'],
      perkText: 'Khởi đầu tiệm in nhanh & đóng sổ tay; báo sổ tay ở tiệm nhỏ chỉ trễ 10 phút.'
    },
    {
      level: 2, name: 'Xưởng gia đình', startCash: 80000000, capitalGrant: 60000000,
      fixedDailyCost: 3000000, maxLoan: 80000000, dangerNegative: 50000000, monthGoalReward: 6000000,
      cols: 14, rows: 12, startWorkers: 11,
      unlockMachines: ['plate_1', 'cutter_1', 'offset_2c_1'],
      unlockProducts: ['giay_van_phong', 'hoa_don_bieu_mau'],
      perkText: 'Mở Ra kẽm, Cắt lô, In 2 màu & lập được Bộ phận Vận chuyển chuyên trách!'
    },
    {
      level: 3, name: 'Xưởng vở', startCash: 160000000, capitalGrant: 120000000,
      fixedDailyCost: 5000000, maxLoan: 150000000, dangerNegative: 80000000, monthGoalReward: 9000000,
      cols: 16, rows: 13, startWorkers: 18,
      unlockMachines: ['offset_4c_1', 'autoline_1'],
      unlockProducts: ['vo_truong_ghim'],
      perkText: 'Mở In 4 màu, Dây chuyền vở tự động, tính mùa vụ 12 tháng & mua thêm Xe 4 kiện!'
    },
    {
      level: 4, name: 'Nhà in offset', startCash: 220000000, capitalGrant: 120000000,
      fixedDailyCost: 6000000, maxLoan: 150000000, dangerNegative: 80000000, monthGoalReward: 12000000,
      cols: 18, rows: 14, startWorkers: 24,
      unlockMachines: ['laminator_1', 'diecut_1', 'glue_sew_1', 'spiral_1'],
      unlockProducts: ['kep_file_be', 'vo_thep_ep_keo', 'catalogue_ghim', 'so_lo_xo', 'sach_tai_lieu'],
      perkText: 'Đủ dây chuyền gia công: Cán màng, Bế, Ép keo-may, Lò xo & 5 dòng ấn phẩm cao cấp!'
    },
    {
      level: 5, name: 'Nhà máy công nghiệp', startCash: 600000000, capitalGrant: 200000000,
      fixedDailyCost: 10000000, maxLoan: 250000000, dangerNegative: 120000000, monthGoalReward: 15000000,
      cols: 20, rows: 16, startWorkers: 30,
      unlockMachines: [],
      unlockProducts: [],
      perkText: 'Mở khóa mua 5 dòng Máy số 2 chạy song song, Xe tải lớn 12 kiện & chế độ Ca đêm (+3h)!'
    },
    {
      level: 6, name: 'Thương hiệu vở', startCash: 800000000, capitalGrant: 200000000,
      fixedDailyCost: 14000000, maxLoan: 300000000, dangerNegative: 150000000, monthGoalReward: 18000000,
      cols: 22, rows: 16, startWorkers: 34,
      unlockMachines: [],
      unlockProducts: [],
      perkText: 'Tự thiết kế & sản xuất Thương hiệu Vở nhà mình, chinh phục danh hiệu Vở Quốc Dân!'
    }
  ];

  // ĐIỀU KIỆN & BÀI THI LÊN CẤP (Từ Cấp 1->2 tới Cấp 5->6)
  const LEVEL_EXAMS = {
    2: {
      targetLevel: 2,
      title: 'Bài thi lên Cấp 2: Ngày hội phường',
      timeLimitDays: 1.5,
      reqs: [
        { key: 'ordersInLevel', label: 'Giao xong 3 đơn ở cấp này', target: 3 }
      ],
      orders: [
        { productId: 'to_gap_nhanh', qty: 500, customerId: 'tiem_banh_u_nu' },
        { productId: 'to_gap_nhanh', qty: 600, customerId: 'tra_la_non' },
        { productId: 'so_tay_ghim', qty: 100, customerId: 'nha_sach_goc_hem' }
      ]
    },
    3: {
      targetLevel: 3,
      title: 'Bài thi lên Cấp 3: Mùa quyết toán',
      timeLimitDays: 3,
      reqs: [
        { key: 'ordersInLevel', label: 'Giao xong 7 đơn ở cấp này', target: 7 },
        { key: 'transportWorkers', label: 'Có ít nhất 1 nhân sự Bộ phận Vận chuyển', target: 1 },
        { key: 'reputation', label: 'Uy tín xưởng đạt từ 55', target: 55 }
      ],
      orders: [
        { productId: 'giay_van_phong', qty: 600, customerId: 'van_phong_ti_tach' },
        { productId: 'hoa_don_bieu_mau', qty: 300, customerId: 'phong_kham_khoe_re' },
        { productId: 'hoa_don_bieu_mau', qty: 350, customerId: 'xuong_moc_coc_coc' },
        { productId: 'hoa_don_bieu_mau', qty: 250, customerId: 'kho_cong_ty' }
      ]
    },
    4: {
      targetLevel: 4,
      title: 'Bài thi lên Cấp 4: Trước khai giảng',
      timeLimitDays: 3,
      reqs: [
        { key: 'ordersInLevel', label: 'Giao xong 15 đơn ở cấp này', target: 15 },
        { key: 'notebooksInLevel', label: 'Đã giao 18.000 cuốn vở ở cấp này', target: 18000 },
        { key: 'reputation', label: 'Uy tín xưởng đạt từ 64', target: 64 },
        { key: 'loyalCustomers3', label: 'Có 2 khách thân từ bậc 3 trở lên', target: 2 }
      ],
      orders: [
        { productId: 'vo_truong_ghim', qty: 4000, customerId: 'truong_cau_vong' },
        { productId: 'vo_truong_ghim', qty: 3500, customerId: 'truong_dom_dom' },
        { productId: 'vo_truong_ghim', qty: 2500, customerId: 'truong_but_chi' },
        { productId: 'giay_van_phong', qty: 500, customerId: 'kho_cong_ty' }
      ]
    },
    5: {
      targetLevel: 5,
      title: 'Bài thi lên Cấp 5: Bộ ấn phẩm trọn gói',
      timeLimitDays: 4,
      reqs: [
        { key: 'ordersInLevel', label: 'Giao xong 25 đơn ở cấp này', target: 25 },
        { key: 'distinctProducts', label: 'Đã giao đủ 5 loại hàng in hộ khác nhau', target: 5 },
        { key: 'totalSkillTiers', label: 'Tổng bậc học nghề các khu đạt 3', target: 3 },
        { key: 'reputation', label: 'Uy tín xưởng đạt từ 70', target: 70 },
        { key: 'loyalCustomers3', label: 'Có 4 khách thân từ bậc 3 trở lên', target: 4 }
      ],
      orders: [
        { productId: 'vo_truong_ghim', qty: 3000, customerId: 'truong_giay_trang' },
        { productId: 'kep_file_be', qty: 2000, customerId: 'van_phong_ti_tach' },
        { productId: 'vo_thep_ep_keo', qty: 1200, customerId: 'nha_sach_goc_hem' },
        { productId: 'catalogue_ghim', qty: 1000, customerId: 'phong_kham_khoe_re' },
        { productId: 'so_lo_xo', qty: 700, customerId: 'tra_la_non' },
        { productId: 'sach_tai_lieu', qty: 150, customerId: 'truong_la_bang' }
      ]
    },
    6: {
      targetLevel: 6,
      title: 'Bài thi lên Cấp 6: Hợp đồng cả quận',
      timeLimitDays: 5,
      reqs: [
        { key: 'ordersInLevel', label: 'Giao xong 30 đơn ở cấp này', target: 30 },
        { key: 'notebooksInLevel', label: 'Đã giao 45.000 cuốn vở ở cấp này', target: 45000 },
        { key: 'secondMachines', label: 'Đã đầu tư ít nhất 3 Máy số 2', target: 3 },
        { key: 'ownedTrucks', label: 'Sở hữu đội xe nhà từ 3 chiếc', target: 3 },
        { key: 'reputation', label: 'Uy tín xưởng đạt từ 74', target: 74 },
        { key: 'netWorth', label: 'Quỹ ròng (trừ nợ vay) đạt 500 triệu', target: 500000000 }
      ],
      orders: [
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'truong_cau_vong' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'truong_dom_dom' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'truong_but_chi' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'truong_giay_trang' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'truong_dieu_giay' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'dai_ly_mien_bac' },
        { productId: 'vo_truong_ghim', qty: 5000, customerId: 'dai_ly_mien_trung' }
      ]
    }
  };

  // BẬC THƯƠNG HIỆU VỞ NHÀ MÌNH (CẤP 6)
  const BRAND_TIERS = [
    { tier: 0, name: 'Mới ra mắt', soldTarget: 0, reward: 0, demandBonus: 1.0 },
    { tier: 1, name: 'Quen mặt trong quận', soldTarget: 12000, reward: 40000000, demandBonus: 1.25 },
    { tier: 2, name: 'Có tiếng trong tỉnh', soldTarget: 45000, reward: 80000000, demandBonus: 1.5 },
    { tier: 3, name: 'Phủ cả vùng', soldTarget: 110000, reward: 120000000, demandBonus: 1.75 },
    { tier: 4, name: 'Bán khắp cả nước', soldTarget: 220000, reward: 160000000, demandBonus: 2.0 },
    { tier: 5, name: 'Vở quốc dân', soldTarget: 400000, reward: 200000000, demandBonus: 2.25 }
  ];

  const BRAND_PRICES = [
    { id: 'cheap', label: 'Giá mềm (6.000đ)', price: 6000, demandMult: 1.5 },
    { id: 'fair', label: 'Giá chuẩn (7.500đ)', price: 7500, demandMult: 1.0 },
    { id: 'high', label: 'Giá cao cấp (9.500đ)', price: 9500, demandMult: 0.55 }
  ];

  // HƯỚNG DẪN 8 BƯỚC CHO NGƯỜI MỚI BẮT ĐẦU TỪ CẤP 1
  const TUTORIAL_STEPS = [
    { step: 1, title: 'Chào mừng vào ca!', text: 'Bạn đang điều hành Tiệm in nhỏ (Cấp 1). Hãy bấm thẻ "Việc" ở đáy màn hình để xem đơn khách vừa hỏi!' },
    { step: 2, title: 'Nhận đơn đầu tiên', text: 'Chọn 1 đơn có nhãn xanh "Kịp hạn" và bấm "✅ Nhận đơn" để đưa lệnh xuống xưởng.' },
    { step: 3, title: 'Xem công nhân & máy chạy', text: 'Đóng bảng hoặc nhìn ra sàn 2.5D: công nhân sẽ ôm giấy từ kệ sang máy In nhanh, cắt xén rồi đóng thùng!' },
    { step: 4, title: 'Chạm thử vào xưởng', text: 'Chạm trực tiếp vào 1 Công nhân, Máy móc, Kiện hàng hoặc Cổng xe trên sàn 2.5D để xem chi tiết tức thì.' },
    { step: 5, title: 'Trải nghiệm đổi 4 Vai chơi', text: 'Bạn có thể chuyển sang vai Thợ máy (chọn 3 tốc độ chạy & vệ sinh máy) hoặc Kho & Giao — 3 vai còn lại AI tự lo!' },
    { step: 6, title: 'Kiểm tra Giấy & Kho kệ', text: 'Mở thẻ "Tổ máy" hoặc "Việc → Kho & Giao" để xem tồn giấy ram/giấy cuộn và điều xe giao hàng.' },
    { step: 7, title: 'Tăng tốc thời gian', text: 'Dùng nút 2x hoặc 5x trên thanh đỉnh để tua nhanh ca làm việc và đón xe giao hàng thu tiền về quỹ.' },
    { step: 8, title: 'Đi thi lên Cấp 2!', text: 'Giao đủ 3 đơn ở Cấp 1, ô nhắc việc góc trên trái sẽ bật sáng hồng — bấm vào để thi "Ngày hội phường" lên Xưởng gia đình!' }
  ];

  // 4. DANH SÁCH 17 KHÁCH HÀNG CÓ CÁ TÍNH, ĐỘ THÂN (0-5) & THỜI GIAN XE ĐI 1 LƯỢT
  const CUSTOMERS = [
    { id: 'truong_cau_vong', name: 'Trường Cầu Vồng', group: 'Trường học', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 15 },
    { id: 'truong_dom_dom', name: 'Trường Đom Đóm', group: 'Trường học', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 25 },
    { id: 'truong_but_chi', name: 'Trường Bút Chì', group: 'Trường học', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 20 },
    { id: 'truong_giay_trang', name: 'Trường Giấy Trắng', group: 'Trường học', trait: 'strict', traitLabel: 'Khó tính (+8% giá, phạt x2)', tripMinutes: 40 },
    { id: 'truong_dieu_giay', name: 'Trường Diều Giấy', group: 'Trường học', trait: 'rush', traitLabel: 'Hay gấp (+12% giá, hạn ngắn)', tripMinutes: 35 },
    { id: 'truong_hat_mua', name: 'Trường Hạt Mưa', group: 'Trường học', trait: 'slow_pay', traitLabel: 'Trả chậm (sau 2 ngày)', tripMinutes: 60 },
    { id: 'truong_la_bang', name: 'Trường Lá Bàng', group: 'Trường học', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 50 },
    { id: 'tiem_banh_u_nu', name: 'Tiệm bánh Ú Nu', group: 'Cửa hàng · VP', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 10 },
    { id: 'tra_la_non', name: 'Trà Lá Non', group: 'Cửa hàng · VP', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 15 },
    { id: 'nha_sach_goc_hem', name: 'Nhà sách Góc Hẻm', group: 'Cửa hàng · VP', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 20 },
    { id: 'xuong_moc_coc_coc', name: 'Xưởng mộc Cộc Cộc', group: 'Cửa hàng · VP', trait: 'slow_pay', traitLabel: 'Trả chậm (sau 2 ngày)', tripMinutes: 45 },
    { id: 'phong_kham_khoe_re', name: 'Phòng khám Khoẻ Re', group: 'Cửa hàng · VP', trait: 'strict', traitLabel: 'Khó tính (+8% giá, phạt x2)', tripMinutes: 25 },
    { id: 'van_phong_ti_tach', name: 'Văn phòng Tí Tách', group: 'Cửa hàng · VP', trait: 'rush', traitLabel: 'Hay gấp (+12% giá, hạn ngắn)', tripMinutes: 15 },
    { id: 'quan_com_ba_bat', name: 'Quán Cơm Ba Bát', group: 'Cửa hàng · VP', trait: 'rush', traitLabel: 'Hay gấp (+12% giá, hạn ngắn)', tripMinutes: 10 },
    { id: 'kho_cong_ty', name: 'Kho công ty', group: 'Công ty · Đại lý', trait: 'normal', traitLabel: 'Bình thường', tripMinutes: 10 },
    { id: 'dai_ly_mien_bac', name: 'Đại lý miền Bắc', group: 'Công ty · Đại lý', trait: 'slow_pay', traitLabel: 'Trả chậm (sau 2 ngày)', tripMinutes: 110 },
    { id: 'dai_ly_mien_trung', name: 'Đại lý miền Trung', group: 'Công ty · Đại lý', trait: 'strict', traitLabel: 'Khó tính (+8% giá, phạt x2)', tripMinutes: 90 }
  ];

  // 5. GIẤY & VẬT TƯ KHO CHUẨN v5.3 (gọn, trực quan, gắn trực tiếp với kiện hàng trên kệ 2.5D)
  const MATERIALS = {
    paper_writing: {
      id: 'paper_writing', name: 'Cuộn giấy viết (Ruột vở · Văn phòng · Biểu mẫu)', short: 'Cuộn giấy viết',
      category: 'paper_roll', unit: 'kg', batchBuy: 1000, basePrice: 20000, // 1.000 kg = 20 triệu
      kgPerCrate: 500, minAlert: 600, colorTop: '#ffffff', colorSide: '#cbd5e1',
      desc: 'Một lần mua 1.000 kg (2 kiện cuộn 500kg) = 20 triệu. Dùng cho ruột vở, giấy văn phòng, hóa đơn, sách.'
    },
    paper_couche: {
      id: 'paper_couche', name: 'Cuộn giấy Couche / Ivory (Bìa vở · Kẹp file · Catalogue)', short: 'Cuộn Couche/Bìa',
      category: 'paper_roll', unit: 'kg', batchBuy: 500, basePrice: 24000, // 500 kg = 12 triệu
      kgPerCrate: 500, minAlert: 300, colorTop: '#fef9c3', colorSide: '#fde047',
      desc: 'Một lần mua 500 kg (1 kiện cuộn) = 12 triệu. Dùng in bìa 4 màu, kẹp file bế, catalogue, bìa sổ.'
    },
    paper_digital: {
      id: 'paper_digital', name: 'Giấy ram in nhanh SRA3 (Tờ gấp · Sổ tay ghim)', short: 'Giấy ram in nhanh',
      category: 'paper_ream', unit: 'ram', batchBuy: 20, basePrice: 80000, // 20 ram = 1,6 triệu
      kgPerCrate: 20, minAlert: 12, colorTop: '#e0f2fe', colorSide: '#7dd3fc',
      desc: 'Một lần mua 20 ram = 1,6 triệu. Đưa thẳng vào máy In nhanh không cần cắt lô hay ra kẽm.'
    }
  };

  // 6. CÁC KHU SẢN XUẤT TRONG XƯỞNG
  const DEPARTMENTS_INIT = [
    { id: 'office', name: 'Văn phòng & Điều độ', shortName: 'Văn phòng', leaderTitle: 'Anh Minh · Điều độ', zoneColor: '#38bdf8', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'cut_wh', name: 'Khu Kho & Cắt lô', shortName: 'Kho & Cắt lô', leaderTitle: 'Anh Hùng · Tổ trưởng Kho-Cắt', zoneColor: '#f59e0b', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'press', name: 'Khu In (Ra kẽm · In nhanh · 2M · 4M)', shortName: 'Khu In', leaderTitle: 'Anh Tuấn · Tổ trưởng In', zoneColor: '#ec4899', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'autoline', name: 'Khu Dây chuyền Vở', shortName: 'Dây chuyền Vở', leaderTitle: 'Anh Dũng · Trưởng Dây chuyền', zoneColor: '#10b981', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'process', name: 'Khu Gia công (Cán màng · Bế)', shortName: 'Khu Gia công', leaderTitle: 'Anh Khoa · Tổ trưởng Gia công', zoneColor: '#a78bfa', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'finish', name: 'Khu Hoàn thiện (Ghép · Xén · Keo · Lò xo)', shortName: 'Khu Hoàn thiện', leaderTitle: 'Chị Lan · Tổ trưởng Hoàn thiện', zoneColor: '#f97316', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 },
    { id: 'packing', name: 'Khu Đóng gói & Xuất hàng', shortName: 'Khu Đóng gói', leaderTitle: 'Anh Hải · Tổ trưởng Đóng gói', zoneColor: '#14b8a6', skillTier: 0, moraleBoostLeft: 0, moralePenaltyLeft: 0 }
  ];

  // 7. ĐỦ 13 LOẠI MÁY GỐC + 5 MÁY SỐ 2 (CẤP 5) CHUẨN v5.3
  const MACHINE_CATALOG = [
    // --- MỞ Ở CẤP 1 ---
    {
      id: 'digital_1', code: 'IN-NHANH', name: 'Máy In Nhanh Kỹ Thuật Số',
      type: 'digital', visualKind: 'digital_c5200s', deptId: 'press', unlockLevel: 1,
      workersNeeded: 1, ratePerHour: 900, unitLabel: 'tờ/h', setupMinutes: 3, upgradeBaseCost: 50000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 4, defY: 1, height3d: 25,
      desc: 'In nhanh không cần bản kẽm (900 tờ/giờ, 1 người, canh 3 phút).'
    },
    {
      id: 'stitch_1', code: 'GHÉP-GHIM', name: 'Bàn Ghép Bìa & Đóng Ghim #1',
      type: 'stitch', visualKind: 'manual_finish', deptId: 'finish', unlockLevel: 1,
      workersNeeded: 3, ratePerHour: 675, unitLabel: 'cuốn/h', setupMinutes: 2, upgradeBaseCost: 30000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 4, defY: 5, height3d: 20,
      desc: 'Ghép bìa với ruột và đóng ghim gáy (675 cuốn/giờ, 3 người).'
    },
    {
      id: 'trim_1', code: 'CẮT-XÉN', name: 'Máy Cắt Xén Thành Phẩm',
      type: 'trim', visualKind: 'trimmer', deptId: 'finish', unlockLevel: 1,
      workersNeeded: 1, ratePerHour: 2600, unitLabel: 'cuốn/h', setupMinutes: 4, upgradeBaseCost: 50000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 7, defY: 5, height3d: 23,
      desc: 'Xén phẳng 3 cạnh vở, sổ, tờ gấp trước khi đóng thùng (2.600 cuốn/giờ, 1 người).'
    },
    {
      id: 'pack_1', code: 'ĐÓNG-GÓI', name: 'Chuyền Đóng Thùng Carton',
      type: 'pack', visualKind: 'packing', deptId: 'packing', unlockLevel: 1,
      workersNeeded: 3, ratePerHour: 3600, unitLabel: 'sp/h', setupMinutes: 2, upgradeBaseCost: 40000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 7, defY: 8, height3d: 24,
      desc: 'Đóng thếp & vô thùng carton vàng đẩy sang kho thành phẩm chờ xe (3.600 sp/giờ, 3 người).'
    },

    // --- MỞ Ở CẤP 2 ---
    {
      id: 'plate_1', code: 'RA-KẼM', name: 'Máy Ghi Bản Kẽm CTP',
      type: 'plate', visualKind: 'ctp_plate', deptId: 'press', unlockLevel: 2,
      workersNeeded: 1, ratePerHour: 9, unitLabel: 'bản/h', setupMinutes: 4, upgradeBaseCost: 60000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 1, defY: 4, height3d: 24,
      desc: 'Bình trang & ghi bản kẽm nhôm cho máy in Offset 2 màu / 4 màu (9 bản/giờ, 1 người).'
    },
    {
      id: 'cutter_1', code: 'CẮT-LÔ', name: 'Máy Cắt Lô Xả Cuộn #1',
      type: 'cutter', visualKind: 'cutter', deptId: 'cut_wh', unlockLevel: 2,
      workersNeeded: 2, ratePerHour: 6000, unitLabel: 'tờ/h', setupMinutes: 6, upgradeBaseCost: 70000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 7, defY: 1, height3d: 26,
      desc: 'Xả cuộn giấy viết & couche thành tờ phẳng cấp cho máy in (6.000 tờ/giờ, 2 người).'
    },
    {
      id: 'offset_2c_1', code: 'IN-2M', name: 'Máy In Offset 2 Màu #1',
      type: 'offset_2c', visualKind: 'offset_2c', deptId: 'press', unlockLevel: 2,
      workersNeeded: 2, ratePerHour: 7000, unitLabel: 'tờ/h', setupMinutes: 20, upgradeBaseCost: 110000000,
      buyCost: 0, gridW: 3, gridH: 2, defX: 10, defY: 1, height3d: 30,
      desc: 'In ruột vở, biểu mẫu hóa đơn, sách tài liệu tốc độ cao (7.000 tờ/giờ, 2 người, canh 20p).'
    },

    // --- MỞ Ở CẤP 3 ---
    {
      id: 'offset_4c_1', code: 'IN-4M', name: 'Máy In Offset 4 Màu CMYK #1',
      type: 'offset_4c', visualKind: 'offset_4c', deptId: 'press', unlockLevel: 3,
      workersNeeded: 2, ratePerHour: 3000, unitLabel: 'tờ/h', setupMinutes: 30, upgradeBaseCost: 160000000,
      buyCost: 0, gridW: 4, gridH: 2, defX: 10, defY: 4, height3d: 35,
      desc: 'In bìa vở 4 màu, kẹp file, catalogue sắc nét (3.000 tờ/giờ, 2 người, canh 30p).'
    },
    {
      id: 'autoline_1', code: 'DÂY-CHUYỀN', name: 'Dây Chuyền Làm Vở Tự Động #1',
      type: 'autoline', visualKind: 'auto_line', deptId: 'autoline', unlockLevel: 3,
      workersNeeded: 5, ratePerHour: 2000, unitLabel: 'cuốn/h', setupMinutes: 120, startupWasteUnits: 100, upgradeBaseCost: 200000000,
      buyCost: 0, gridW: 4, gridH: 2, defX: 10, defY: 7, height3d: 28,
      desc: 'Chạy thẳng từ cuộn giấy ra vở thành phẩm (2.000 cuốn/h, 5 người; mỗi đơn canh 120p & hao 100 cuốn).'
    },

    // --- MỞ Ở CẤP 4 ---
    {
      id: 'laminator_1', code: 'CÁN-MÀNG', name: 'Máy Cán Màng Nhiệt Tự Động',
      type: 'laminator', visualKind: 'laminator', deptId: 'process', unlockLevel: 4,
      workersNeeded: 1, ratePerHour: 1500, unitLabel: 'tờ/h', setupMinutes: 6, upgradeBaseCost: 50000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 15, defY: 1, height3d: 24,
      desc: 'Cán màng bóng/mờ bảo vệ bìa vở, kẹp file, catalogue, sổ lò xo (1.500 tờ/giờ, 1 người).'
    },
    {
      id: 'diecut_1', code: 'MÁY-BẾ', name: 'Máy Bế Khuôn & Cấn Gân',
      type: 'diecut', visualKind: 'diecut', deptId: 'process', unlockLevel: 4,
      workersNeeded: 1, ratePerHour: 1300, unitLabel: 'tờ/h', setupMinutes: 12, upgradeBaseCost: 60000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 15, defY: 4, height3d: 26,
      desc: 'Bế hình kẹp file tai cài & hộp ấn phẩm (1.300 tờ/giờ, 1 người, canh 12p).'
    },
    {
      id: 'glue_sew_1', code: 'ÉP-KEO', name: 'Máy Ép Keo Đa Lớp & May Chỉ',
      type: 'glue_sew', visualKind: 'sew', deptId: 'finish', unlockLevel: 4,
      workersNeeded: 2, ratePerHour: 1100, unitLabel: 'cuốn/h', setupMinutes: 8, upgradeBaseCost: 60000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 15, defY: 7, height3d: 25,
      desc: 'May chỉ & vào keo gáy vuông cho Vở thếp ép keo và Sách tài liệu (1.100 cuốn/giờ, 2 người).'
    },
    {
      id: 'spiral_1', code: 'LÒ-XO', name: 'Máy Đục Lỗ & Vào Lò Xo',
      type: 'spiral', visualKind: 'spiral', deptId: 'finish', unlockLevel: 4,
      workersNeeded: 2, ratePerHour: 700, unitLabel: 'cuốn/h', setupMinutes: 6, upgradeBaseCost: 45000000,
      buyCost: 0, gridW: 2, gridH: 2, defX: 15, defY: 10, height3d: 23,
      desc: 'Đóng gáy lò xo kẽm cao cấp cho Sổ lò xo (700 cuốn/giờ, 2 người).'
    },

    // --- MÁY SỐ 2 (MUA THÊM TỪ CẤP 5 — CHẠY SONG SONG) ---
    {
      id: 'cutter_2', code: 'CẮT-LÔ #2', name: 'Máy Cắt Lô Xả Cuộn Số 2',
      type: 'cutter', visualKind: 'cutter', deptId: 'cut_wh', unlockLevel: 5, isSecondMachine: true,
      workersNeeded: 2, ratePerHour: 6000, unitLabel: 'tờ/h', setupMinutes: 6, upgradeBaseCost: 70000000,
      buyCost: 110000000, gridW: 2, gridH: 2, defX: 7, defY: 3, height3d: 26,
      desc: 'Máy số 2 chạy song song giảm tải cắt giấy mùa cao điểm (Giá 110 triệu, cần thêm 2 người).'
    },
    {
      id: 'offset_4c_2', code: 'IN-4M #2', name: 'Máy In Offset 4 Màu Số 2',
      type: 'offset_4c', visualKind: 'offset_4c', deptId: 'press', unlockLevel: 5, isSecondMachine: true,
      workersNeeded: 2, ratePerHour: 3000, unitLabel: 'tờ/h', setupMinutes: 30, upgradeBaseCost: 160000000,
      buyCost: 240000000, gridW: 4, gridH: 2, defX: 10, defY: 10, height3d: 35,
      desc: 'Máy in 4 màu số 2 giải phóng khâu nghẽn in bìa (Giá 240 triệu, cần thêm 2 người).'
    },
    {
      id: 'offset_2c_2', code: 'IN-2M #2', name: 'Máy In Offset 2 Màu Số 2',
      type: 'offset_2c', visualKind: 'offset_2c', deptId: 'press', unlockLevel: 5, isSecondMachine: true,
      workersNeeded: 2, ratePerHour: 7000, unitLabel: 'tờ/h', setupMinutes: 20, upgradeBaseCost: 110000000,
      buyCost: 170000000, gridW: 3, gridH: 2, defX: 1, defY: 7, height3d: 30,
      desc: 'Máy in 2 màu số 2 tăng gấp đôi công suất in ruột & sách (Giá 170 triệu, cần thêm 2 người).'
    },
    {
      id: 'autoline_2', code: 'DÂY-CHUYỀN #2', name: 'Dây Chuyền Vở Tự Động Số 2',
      type: 'autoline', visualKind: 'auto_line', deptId: 'autoline', unlockLevel: 5, isSecondMachine: true,
      workersNeeded: 5, ratePerHour: 2000, unitLabel: 'cuốn/h', setupMinutes: 120, startupWasteUnits: 100, upgradeBaseCost: 200000000,
      buyCost: 300000000, gridW: 4, gridH: 2, defX: 10, defY: 13, height3d: 28,
      desc: 'Dây chuyền vở số 2 chinh phục hợp đồng cả quận & in vở thương hiệu riêng (Giá 300 triệu, cần 5 người).'
    },
    {
      id: 'stitch_2', code: 'GHÉP-GHIM #2', name: 'Bàn Ghép Bìa & Ghim Số 2',
      type: 'stitch', visualKind: 'manual_finish', deptId: 'finish', unlockLevel: 5, isSecondMachine: true,
      workersNeeded: 3, ratePerHour: 675, unitLabel: 'cuốn/h', setupMinutes: 2, upgradeBaseCost: 30000000,
      buyCost: 40000000, gridW: 2, gridH: 2, defX: 4, defY: 8, height3d: 20,
      desc: 'Bàn ghép bìa & đóng ghim số 2 hỗ trợ đơn làm tay và catalogue (Giá 40 triệu, cần 3 người).'
    }
  ];

  // 8. ĐỦ 10 MẶT HÀNG & CÁC KHÂU CHUẨN v5.3
  // Mỗi khâu có factor quy đổi số lượng sản phẩm sang đơn vị công việc của máy (tờ, bản kẽm, cuốn)
  const PRODUCT_TEMPLATES = [
    {
      id: 'to_gap_nhanh', name: 'Tờ gấp in nhanh', unlockLevel: 1, unit: 'bản',
      qtyRange: [200, 900], qtyStep: 50, basePrice: 5000, unitsPerCrate: 10000,
      materials: { paper_digital: 0.004 }, // ram / bản
      stages: [
        { machineType: 'digital', name: 'In nhanh', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 0.5 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'so_tay_ghim', name: 'Sổ tay ghim', unlockLevel: 1, unit: 'cuốn',
      qtyRange: [80, 260], qtyStep: 20, basePrice: 17000, unitsPerCrate: 1000,
      materials: { paper_digital: 0.022 },
      stages: [
        { machineType: 'digital', name: 'In nhanh bìa & ruột', unitFactor: 3.0 },
        { machineType: 'stitch', name: 'Ghép bìa, ghim', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'giay_van_phong', name: 'Giấy văn phòng', unlockLevel: 2, unit: 'ram',
      qtyRange: [250, 800], qtyStep: 50, basePrice: 60000, unitsPerCrate: 200,
      materials: { paper_writing: 2.3 }, // kg / ram
      stages: [
        { machineType: 'cutter', name: 'Cắt lô xả ram', unitFactor: 8.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 2.0 }
      ]
    },
    {
      id: 'hoa_don_bieu_mau', name: 'Hoá đơn, biểu mẫu', unlockLevel: 2, unit: 'quyển',
      qtyRange: [120, 400], qtyStep: 20, basePrice: 33000, unitsPerCrate: 500,
      materials: { paper_writing: 0.35 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (2 bản)', fixedUnits: 2 },
        { machineType: 'cutter', name: 'Cắt lô', unitFactor: 4.0 },
        { machineType: 'offset_2c', name: 'In 2 màu', unitFactor: 4.0 },
        { machineType: 'stitch', name: 'Ghép bìa, ghim', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'vo_truong_ghim', name: 'Vở trường ghim', unlockLevel: 3, unit: 'cuốn', isNotebook: true, canUseAutoLine: true,
      qtyRange: [600, 5000], qtyStep: 100, basePrice: 5600, unitsPerCrate: 1000,
      materials: { paper_writing: 0.115, paper_couche: 0.025 },
      // Stages sẽ được sinh động theo 3 cách làm: 'auto' (Dây chuyền), 'manual' (Làm tay), 'split' (Chia đôi)
      stages: []
    },
    {
      id: 'kep_file_be', name: 'Kẹp file bế', unlockLevel: 4, unlockOrderQuota: 0, unit: 'cái',
      qtyRange: [600, 2600], qtyStep: 100, basePrice: 7000, unitsPerCrate: 2000,
      materials: { paper_couche: 0.06 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (4 bản)', fixedUnits: 4 },
        { machineType: 'cutter', name: 'Cắt lô bìa', unitFactor: 0.5 },
        { machineType: 'offset_4c', name: 'In 4 màu', unitFactor: 0.5 },
        { machineType: 'laminator', name: 'Cán màng', unitFactor: 0.5 },
        { machineType: 'diecut', name: 'Bế khuôn tai cài', unitFactor: 0.5 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'vo_thep_ep_keo', name: 'Vở thếp ép keo', unlockLevel: 4, unlockOrderQuota: 2, unit: 'cuốn', isNotebook: true,
      qtyRange: [500, 1400], qtyStep: 100, basePrice: 18000, unitsPerCrate: 400,
      materials: { paper_writing: 0.18, paper_couche: 0.035 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (6 bản)', fixedUnits: 6 },
        { machineType: 'cutter', name: 'Cắt lô giấy', unitFactor: 2.5 },
        { machineType: 'offset_4c', name: 'In bìa 4 màu', unitFactor: 0.35 },
        { machineType: 'offset_2c', name: 'In ruột 2 màu', unitFactor: 2.2 },
        { machineType: 'stitch', name: 'Ghép thếp', unitFactor: 1.0 },
        { machineType: 'glue_sew', name: 'Ép keo, may gáy', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén 3 mặt', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'catalogue_ghim', name: 'Catalogue ghim', unlockLevel: 4, unlockOrderQuota: 5, unit: 'cuốn',
      qtyRange: [400, 1500], qtyStep: 100, basePrice: 15000, unitsPerCrate: 800,
      materials: { paper_couche: 0.13 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (8 bản)', fixedUnits: 8 },
        { machineType: 'cutter', name: 'Cắt lô Couche', unitFactor: 2.0 },
        { machineType: 'offset_4c', name: 'In 4 màu', unitFactor: 1.8 },
        { machineType: 'laminator', name: 'Cán màng bìa', unitFactor: 0.4 },
        { machineType: 'stitch', name: 'Ghép bìa, ghim', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'so_lo_xo', name: 'Sổ lò xo cao cấp', unlockLevel: 4, unlockOrderQuota: 8, unit: 'cuốn',
      qtyRange: [250, 900], qtyStep: 50, basePrice: 25000, unitsPerCrate: 500,
      materials: { paper_writing: 0.19, paper_couche: 0.045 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (6 bản)', fixedUnits: 6 },
        { machineType: 'cutter', name: 'Cắt lô', unitFactor: 2.4 },
        { machineType: 'offset_4c', name: 'In bìa 4 màu', unitFactor: 0.4 },
        { machineType: 'laminator', name: 'Cán màng bìa', unitFactor: 0.4 },
        { machineType: 'offset_2c', name: 'In ruột 2 màu', unitFactor: 2.0 },
        { machineType: 'stitch', name: 'Ghép ruột & bìa', unitFactor: 0.8 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 1.0 },
        { machineType: 'spiral', name: 'Đục lỗ & Vào lò xo', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    },
    {
      id: 'sach_tai_lieu', name: 'Sách, tài liệu', unlockLevel: 4, unlockOrderQuota: 12, unit: 'cuốn',
      qtyRange: [200, 600], qtyStep: 50, basePrice: 38000, unitsPerCrate: 400,
      materials: { paper_writing: 0.32, paper_couche: 0.04 },
      stages: [
        { machineType: 'plate', name: 'Ra kẽm (8 bản)', fixedUnits: 8 },
        { machineType: 'cutter', name: 'Cắt lô', unitFactor: 4.0 },
        { machineType: 'offset_2c', name: 'In trang sách 2 màu', unitFactor: 4.5 },
        { machineType: 'stitch', name: 'Bắt cuốn ghép tay', unitFactor: 1.0 },
        { machineType: 'glue_sew', name: 'Ép keo, may chỉ', unitFactor: 1.0 },
        { machineType: 'trim', name: 'Cắt xén', unitFactor: 1.0 },
        { machineType: 'pack', name: 'Đóng gói', unitFactor: 1.0 }
      ]
    }
  ];

  // 9. MÙA VỤ 12 THÁNG CHUẨN v5.3 (Tính từ Cấp 3)
  const SEASONS = [
    { month: 1, name: 'Tháng 1 (Đầu năm · Sổ & Lịch)', demandMult: 0.85, hotTypes: ['so_lo_xo', 'to_gap_nhanh'], note: 'Sổ, lịch và tờ rơi đầu năm. Vở học sinh chậm.' },
    { month: 2, name: 'Tháng 2 (Sau Tết)', demandMult: 0.75, hotTypes: ['to_gap_nhanh', 'catalogue_ghim'], note: 'Sau Tết vắng đơn, hợp để bảo trì máy và cho thợ học nghề.' },
    { month: 3, name: 'Tháng 3 (Đặt mẫu vở mới)', demandMult: 0.95, hotTypes: ['vo_truong_ghim', 'vo_thep_ep_keo'], note: 'Đại lý bắt đầu đặt vở mẫu mới.' },
    { month: 4, name: 'Tháng 4 (Gửi mẫu bìa trường)', demandMult: 1.10, hotTypes: ['vo_truong_ghim', 'vo_thep_ep_keo'], note: 'Các trường gửi mẫu bìa cho năm học tới.' },
    { month: 5, name: 'Tháng 5 (Vào mùa Vở)', demandMult: 1.20, hotTypes: ['vo_truong_ghim', 'vo_thep_ep_keo'], note: 'Đơn vở bắt đầu dồn về xưởng.' },
    { month: 6, name: 'Tháng 6 (Cao điểm Hè)', demandMult: 1.35, hotTypes: ['vo_truong_ghim', 'vo_thep_ep_keo'], note: 'Cao điểm vở! Giấy cuộn và dây chuyền dễ thiếu.' },
    { month: 7, name: 'Tháng 7 (Đông đơn nhất năm)', demandMult: 1.45, hotTypes: ['vo_truong_ghim', 'vo_thep_ep_keo'], note: 'Đông đơn nhất năm! Giữ đúng hạn giao là thử thách lớn nhất.' },
    { month: 8, name: 'Tháng 8 (Nước rút Khai giảng)', demandMult: 1.35, hotTypes: ['vo_truong_ghim', 'to_gap_nhanh'], note: 'Nước rút trước khai giảng.' },
    { month: 9, name: 'Tháng 9 (Đơn bổ sung đầu năm)', demandMult: 1.05, hotTypes: ['vo_truong_ghim', 'so_lo_xo'], note: 'Đơn bổ sung đầu năm học & sổ giáo án.' },
    { month: 10, name: 'Tháng 10 (Mùa Sổ & Catalogue)', demandMult: 1.00, hotTypes: ['so_lo_xo', 'catalogue_ghim'], note: 'Mùa sổ lò xo và catalogue doanh nghiệp.' },
    { month: 11, name: 'Tháng 11 (Ấn phẩm cuối năm)', demandMult: 1.10, hotTypes: ['so_lo_xo', 'catalogue_ghim', 'to_gap_nhanh'], note: 'Doanh nghiệp đặt quà và ấn phẩm cuối năm.' },
    { month: 12, name: 'Tháng 12 (Tổng kết năm)', demandMult: 1.15, hotTypes: ['so_lo_xo', 'to_gap_nhanh', 'sach_tai_lieu'], note: 'Cao điểm in nhanh, tài liệu và sổ cuối năm.' }
  ];

  // 10. KỆ RỜI, KHO & VẬN CHUYỂN NỘI BỘ + XE TẢI GIAO HÀNG
  const RACK_CATALOG = [
    {
      id: 'rack_paper', code: 'KỆ-GIẤY', name: 'Ô Kho Giấy (Viền cam)',
      kind: 'rack_paper', deptId: 'cut_wh', gridW: 2, gridH: 1, height3d: 22,
      baseCrates: 2, buyCost: 2000000, borderColor: '#f59e0b',
      desc: 'Chứa các kiện giấy cuộn 500kg & ram giấy in nhanh. Có thể nâng tầng kệ (×1.5 / ×2.0).'
    },
    {
      id: 'rack_finished', code: 'KỆ-TP', name: 'Ô Kho Thành Phẩm (Viền xanh lá)',
      kind: 'rack_finished', deptId: 'packing', gridW: 2, gridH: 1, height3d: 20,
      baseCrates: 8, buyCost: 2000000, borderColor: '#22c55e',
      desc: 'Chứa thùng carton vàng thành phẩm chờ ghép chuyến xe tải giao cho khách.'
    },
    {
      id: 'rack_buffer', code: 'KỆ-LẺ', name: 'Kệ Lẻ Bán Thành Phẩm (Viền xanh dương)',
      kind: 'rack_buffer', deptId: 'finish', gridW: 1, gridH: 1, height3d: 18,
      baseCrates: 2, buyCost: 1000000, refundable: true, borderColor: '#38bdf8',
      desc: 'Đặt cạnh máy hay nghẽn để chứa bán thành phẩm, gỡ ra được hoàn lại 100% tiền (1 triệu).'
    }
  ];

  const LOGISTICS_CONFIG = {
    workerHireCost: 4000000,
    workerDailyWage: 350000,
    transportLeadCost: 6000000,
    transportMemberCost: 4000000,
    maxTransportWorkers: 6,
    forkliftCost: 45000000,
    maxForklifts: 4,
    rackTier2CostPerTile: 1500000,
    rackTier3CostPerTile: 2500000,
    expandTileCost: 250000,
    truck4Cost: 90000000,
    truck12Cost: 200000000,
    hireTripCost: 3000000,
    ownTripFuelCost: 300000,
    maxOwnTrucks: 6,
    maxTripsPerTruckDay: 4,
    skillTierCosts: [5000000, 10000000, 15000000]
  };

  const BASE_BLOCKS = [
    { id: 'block_office', code: 'VĂN-PHÒNG', name: 'Văn Phòng Kính (Thiết kế · Kế toán · Quản lý)', kind: 'office', deptId: 'office', gridW: 3, gridH: 2, defX: 0, defY: 0, height3d: 32 }
  ];

  // 11. 13 TÌNH HUỐNG BẤT NGỜ THEO VAI CHƠI (Thuộc vai người chơi -> mở popup; vai khác -> sau 6 phút AI tự xử lý!)
  const EVENTS = [
    {
      id: 'ev_machine_stop', role: 'leader', alsoOperator: true, deptId: 'press',
      sender: 'Tổ trưởng Khu máy', title: 'Máy dừng đột ngột giữa ca!',
      desc: 'Một cụm cơ khí vừa kẹt làm máy khựng lại khi đang chạy dở lệnh. Tổ xin phương án xử lý ngay.',
      choices: [
        { label: 'Gọi thợ chuyên nghiệp sửa ngay (-1,5 triệu · dừng 15p)', hint: 'Nhanh nhất, giữ tiến độ đơn (AI mặc định chọn)', isAiDefault: true, effects: { cash: -1500000, stopMachineMin: 15 }, log: 'Thợ ngoài vào thay linh kiện trong 15 phút, máy chạy êm trở lại.' },
        { label: 'Để anh em trong tổ tự tháo sửa (0 đ · dừng 45p)', hint: 'Tiết kiệm tiền nhưng máy nghỉ lâu hơn', effects: { stopMachineMin: 45 }, log: 'Tổ tự tháo sửa mất 45 phút, không tốn chi phí ngoài.' },
        { label: 'Gượng chạy chậm cho hết lệnh (không dừng · tốc độ còn 50%)', hint: 'Không dừng ngay nhưng máy bò chậm nửa tốc độ trong 2 giờ', effects: { slowMachineMin: 120 }, log: 'Máy chạy cầm chừng nửa tốc độ để ráng qua lệnh gấp.' }
      ]
    },
    {
      id: 'ev_print_defect', role: 'leader', alsoOperator: true, deptId: 'press',
      sender: 'Tổ trưởng Khu In', title: 'Phát hiện lệch màu / bẩn mực trên tờ in!',
      desc: 'Ốc chồng màu hơi trôi khiến tờ in thử bị nhòe nhẹ ở mép. Nếu không canh lại ngay dễ tăng tỉ lệ hàng lỗi.',
      choices: [
        { label: 'Dừng 12 phút canh chỉnh lại tay kê & lô mực', hint: 'An toàn chất lượng, không mất tiền (AI chọn)', isAiDefault: true, effects: { stopMachineMin: 12 }, log: 'Đã dừng 12 phút cân lại ốc chồng màu sắc nét.' },
        { label: 'Thay bộ bản kẽm mới tinh (-0,4 triệu · dừng 20p · +1 Uy tín)', hint: 'Bản in cực nét, khách khen ngợi (+1 Uy tín)', effects: { cash: -400000, stopMachineMin: 20, reputation: 1 }, log: 'Thay bộ kẽm mới sắc lẹm, chất lượng lô hàng vượt chuẩn!' },
        { label: 'Cứ chạy tiếp cho kịp, lọc tờ lỗi sau', hint: 'Không dừng máy nhưng hàng hỏng lệnh này tăng +8% & Uy tín -2', effects: { addDefectRate: 0.08, reputation: -2 }, log: 'Chạy cố không canh lại máy, tỉ lệ phế phẩm tăng cao!' }
      ]
    },
    {
      id: 'ev_short_staff', role: 'leader', deptId: 'finish',
      sender: 'Tổ trưởng Hoàn thiện', title: 'Tổ thiếu người đứng khâu gấp!',
      desc: 'Một công nhân xin nghỉ đột xuất làm bàn hoàn thiện bị hụt người, hàng bán thành phẩm bắt đầu ứ lại.',
      choices: [
        { label: 'Điều tạm 1 người từ khu đang rảnh nhất sang hỗ trợ', hint: 'Người trái nghề đạt 60% năng suất, không tốn tiền (AI chọn)', isAiDefault: true, effects: { autoLoanIdleWorker: true }, log: 'Đã điều 1 công nhân từ khu rảnh sang hỗ trợ kịp thời.' },
        { label: 'Gọi thợ thời vụ bên ngoài vào làm ca này (-0,5 triệu)', hint: 'Đủ người lành nghề ngay trong hôm nay (+15% tốc độ khu 3h)', effects: { cash: -500000, deptBoostMin: 180 }, log: 'Đã thuê thợ thời vụ vào chạy phụ hết công suất ca hôm nay.' },
        { label: 'Chấp nhận làm thiếu người hôm nay', hint: 'Không tốn tiền nhưng khu Hoàn thiện chạy chậm hơn 15% trong 3 giờ', effects: { deptSlowMin: 180 }, log: 'Anh em chia nhau gánh thêm việc nên tốc độ khu giảm nhẹ.' }
      ]
    },
    {
      id: 'ev_count_mismatch', role: 'leader', deptId: 'packing',
      sender: 'Tổ trưởng Đóng gói', title: 'Lệch số lượng bàn giao giữa 2 khâu!',
      desc: 'Phiếu báo chuyển sang 1.000 cuốn nhưng tổ Đóng gói đếm sơ thấy thiếu khoảng vài chục cuốn.',
      choices: [
        { label: 'Hai tổ cùng đếm kiểm lại (chờ 10 phút)', hint: 'Rõ ràng số liệu, không mất tiền (AI chọn)', isAiDefault: true, effects: { delayActiveOrderMin: 10 }, log: 'Hai tổ kiểm lại phát hiện 1 chồng để khuất sau kệ, đủ số lượng!' },
        { label: 'Cho in & đóng bù ngay phần thiếu (-0,3 triệu · chờ 25p)', hint: 'Đảm bảo dư sản lượng đẹp lòng khách (+1 Uy tín)', effects: { cash: -300000, delayActiveOrderMin: 25, reputation: 1 }, log: 'Đã làm bù đủ số lượng kèm thêm vài cuốn dự phòng.' },
        { label: 'Giao luôn số hiện có, trừ giảm giá 5% đơn này', hint: 'Không phải chờ nhưng doanh thu lệnh đang chạy giảm 5%', effects: { discountActiveOrder: 0.05 }, log: 'Khách đồng ý nhận số thực tế và chiết khấu trừ 5% hóa đơn.' }
      ]
    },
    {
      id: 'ev_late_paper_truck', role: 'logistics', deptId: 'cut_wh',
      sender: 'Phụ trách Kho & Giao', title: 'Xe chở giấy cuộn báo kẹt đường về muộn!',
      desc: 'Tài xế nhà cung cấp báo tắc đường vành đai, lô giấy đặt mua sẽ tới trễ khoảng 90 phút.',
      choices: [
        { label: 'Mua gấp lô giấy lẻ kho lân cận (-2,5 triệu · 20p có ngay)', hint: 'Có thêm 500kg giấy viết sau 20 phút, không sợ đứt giấy (AI chọn)', isAiDefault: true, effects: { cash: -2500000, quickPaperKg: 500 }, log: 'Đã lấy nóng 1 cuộn giấy kho lân cận vào Cổng Nhập!' },
        { label: 'Kiên nhẫn chờ xe giấy cũ (0 đ · chậm 90p)', hint: 'Không tốn thêm tiền nếu kho hiện tại vẫn còn đủ giấy chạy', effects: { delayPaperTruckMin: 90 }, log: 'Quyết định giữ tiền mặt, chờ xe giấy nhà cung cấp tới sau.' }
      ]
    },
    {
      id: 'ev_rush_cut_in', role: 'manager', deptId: 'office',
      sender: 'Phòng Kinh doanh', title: 'Khách quen năn nỉ nhận đơn GẤP chen ngang (+35% giá)!',
      desc: 'Khách cần lấy gấp trong hôm nay cho kịp sự kiện và sẵn sàng trả cao hơn 35% đơn giá chuẩn.',
      choices: [
        { label: 'Nhận đơn & đẩy chen lên đầu lịch chạy ngay!', hint: 'Thu lời cao (+35%), các lệnh đang chờ sẽ lùi lại một chút', effects: { spawnRushOrderFront: true }, log: 'Đã nhận đơn gấp giá cao +35% và ưu tiên đưa lên đầu lịch máy!' },
        { label: 'Nhận đơn nhưng xếp cuối lịch theo thứ tự hạn giao', hint: 'An toàn cho các đơn cũ (AI chọn)', isAiDefault: true, effects: { spawnRushOrderNormal: true }, log: 'Đã nhận thêm đơn gấp và xếp vào lịch sản xuất.' },
        { label: 'Từ chối khéo vì lịch xưởng đang kín (-1 Uy tín)', hint: 'Giữ an toàn tuyệt đối cho các đơn hiện tại', effects: { reputation: -1 }, log: 'Đã từ chối đơn chen ngang để bảo đảm đúng hẹn các lệnh đang chạy.' }
      ]
    },
    {
      id: 'ev_customer_change', role: 'manager', deptId: 'office',
      sender: 'Điều độ Văn phòng', title: 'Khách xin sửa nội dung bìa khi vừa ra kẽm!',
      desc: 'Khách gọi điện báo đổi số điện thoại & địa chỉ cơ sở mới trên bìa, xin xưởng xuất lại bản kẽm.',
      choices: [
        { label: 'Đồng ý sửa file & ra kẽm lại (Thu thêm +10% giá đơn)', hint: 'Lệnh lùi nhẹ ở khâu đầu nhưng tăng +10% tiền thu & +2 Uy tín', effects: { reworkOrderBonus: 0.10, reputation: 2 }, log: 'Khách rất cảm kích vì xưởng hỗ trợ sửa bản kẽm kịp thời (+10% giá trị đơn)!' },
        { label: 'Thuyết phục khách giữ mẫu cũ để kịp giờ giao', hint: 'Không chậm tiến độ nhưng khách hơi tiếc (-2 Uy tín, AI chọn)', isAiDefault: true, effects: { reputation: -2 }, log: 'Đã thuyết phục khách giữ bản in hiện tại để đảm bảo tiến độ giao.' }
      ]
    },
    {
      id: 'ev_copyright_check', role: 'manager', deptId: 'office',
      sender: 'Thiết kế – Chế bản', title: 'Hình minh họa trên bìa khách gửi chưa rõ bản quyền!',
      desc: 'File bìa có hình nhân vật tải từ mạng chưa kèm giấy phép sử dụng thương mại.',
      choices: [
        { label: 'Báo khách gửi đổi hình hợp lệ (chờ 40p · +2 Uy tín)', hint: 'Tránh rủi ro 100%, tăng uy tín chuyên nghiệp (AI chọn)', isAiDefault: true, effects: { delayActiveOrderMin: 40, reputation: 2 }, log: 'Khách đã gửi hình có bản quyền thay thế và đánh giá cao sự cẩn thận của xưởng.' },
        { label: 'Đội thiết kế vẽ tặng bộ minh họa gốc mới (-1 triệu · chờ 15p · +3 Uy tín)', hint: 'Nhanh gọn, khách cực kỳ hài lòng (+3 Uy tín)', effects: { cash: -1000000, delayActiveOrderMin: 15, reputation: 3 }, log: 'Họa sĩ xưởng vẽ bộ bìa độc quyền trong 15 phút, khách chốt khen nức nở!' },
        { label: 'Cứ cho in luôn cho kịp lịch', hint: '50% rủi ro bị khiếu nại: phạt 12 triệu & trừ 12 Uy tín!', effects: { riskyPenalty: { chance: 0.5, cash: -12000000, reputation: -12 } }, log: 'Đã cho in mạo hiểm file chưa rõ bản quyền...' }
      ]
    },
    {
      id: 'ev_paper_hike', role: 'logistics', deptId: 'cut_wh',
      sender: 'Thủ kho Giấy', title: 'Giá giấy cuộn thị trường sắp tăng 12%!',
      desc: 'Đại lý bột giấy báo từ chuyến sau giá giấy cuộn sẽ nhích lên 12%. Có thể chốt mua trữ ngay theo giá cũ.',
      choices: [
        { label: 'Mua trữ ngay 1.000kg giấy viết + 500kg Couche giá cũ (-32 triệu)', hint: '50 phút nữa xe giấy chở 3 kiện cập cổng, giữ nguyên giá thị trường', effects: { cash: -32000000, stockPaperBundle: true }, log: 'Đã chốt mua trữ 1,5 tấn giấy giá cũ, xe tải đang trên đường về xưởng!' },
        { label: 'Giữ tiền mặt, mua vừa đủ khi cần (giá sau +12%)', hint: 'Bảo toàn vốn lưu động ngay lúc này (AI chọn)', isAiDefault: true, effects: { paperPriceMultDelta: 0.12 }, log: 'Giữ tiền mặt cho xưởng; giá nhập giấy các chuyến tới tăng 12%.' }
      ]
    },
    {
      id: 'ev_dull_blade', role: 'leader', alsoOperator: true, deptId: 'cut_wh',
      sender: 'Tổ trưởng Cắt & Xén', title: 'Lưỡi dao cắt giấy bị cùn, mép giấy hơi xơ!',
      desc: 'Chạy liên tục nhiều kiện giấy dày làm lưỡi dao mòn, nếu cắt tiếp dễ lẹm kích thước.',
      choices: [
        { label: 'Thay bộ dao hợp kim mới (-1,2 triệu · dừng 15p)', hint: 'Phục hồi độ bền máy cắt & mép cắt phẳng đẹp (AI chọn)', isAiDefault: true, effects: { cash: -1200000, stopMachineMin: 15, healCutter: 30 }, log: 'Đã lắp lưỡi dao mới sắc bén, tốc độ xả giấy mượt mà!' },
        { label: 'Tháo dao tự mài lại tại xưởng (0 đ · dừng 30p)', hint: 'Không tốn tiền, hồi nhẹ độ bền máy', effects: { stopMachineMin: 30, healCutter: 12 }, log: 'Thợ đã mài lại lưỡi dao trong 30 phút.' },
        { label: 'Cố cắt cho xong lệnh đang chạy', hint: 'Không dừng máy nhưng hàng hỏng lệnh này tăng +6%', effects: { addDefectRate: 0.06 }, log: 'Cắt cố bằng dao cùn khiến một số xấp giấy bị xơ mép.' }
      ]
    },
    {
      id: 'ev_snack_request', role: 'leader', deptId: 'finish',
      sender: 'Tổ trưởng Sản xuất', title: 'Anh em trong khu xin duyệt bữa phụ & trà mát!',
      desc: 'Ca chiều đơn dồn nhiều, anh em đề xuất có thêm trà tắc & bánh mì để bứt tốc cho kịp chuyến xe.',
      choices: [
        { label: 'Duyệt ngay bữa phụ cho cả khu (-0,6 triệu · +15% tốc độ 2h)', hint: 'Tinh thần phấn chấn, cả khu chạy nhanh thêm 15% trong 2 giờ (AI chọn)', isAiDefault: true, effects: { cash: -600000, deptBoostMin: 120 }, log: 'Cả khu hào hứng thưởng thức bữa phụ, năng suất tăng vọt +15%!' },
        { label: 'Hẹn gộp thưởng vào cuối tháng (0 đ)', hint: 'Tiết kiệm chi phí nhưng cả khu chạy chậm đi 5% trong 2 giờ', effects: { deptSlowMin: 120 }, log: 'Anh em hơi chùng nhịp làm việc (-5% tốc độ trong 2 giờ).' }
      ]
    },
    {
      id: 'ev_wrong_box_label', role: 'logistics', deptId: 'packing',
      sender: 'Tổ trưởng Đóng gói', title: 'Phát hiện tem dán ngoài thùng carton in nhầm quy cách!',
      desc: 'Lô thùng chuẩn bị đẩy ra Cổng Xuất bị tích nhầm dòng định lượng giấy trên tem nhãn phụ.',
      choices: [
        { label: 'In tem mới trên máy In nhanh & dán lại (-0,2 triệu · chờ 20p)', hint: 'Chuẩn chỉnh 100%, giữ trọn uy tín với đại lý (AI chọn)', isAiDefault: true, effects: { cash: -200000, delayActiveOrderMin: 20 }, log: 'Đã in và dán lại toàn bộ tem thùng chuẩn xác trước khi lên xe.' },
        { label: 'Cứ xuất xe đi luôn cho kịp chuyến (-3 Uy tín)', hint: 'Không trễ giờ xe chạy nhưng khách phàn nàn tem nhãn (-3 Uy tín)', effects: { reputation: -3 }, log: 'Xe xuất bến đúng giờ nhưng khách nhắc nhở chuyện nhầm tem ngoài thùng.' }
      ]
    },
    {
      id: 'ev_rival_discount', role: 'manager', deptId: 'office',
      sender: 'Phòng Kinh doanh', title: 'Xưởng đối thủ cạnh bên vừa tung đợt giảm giá!',
      desc: 'Một vài khách quen gọi hỏi thăm vì thấy xưởng khác đang chào giá thấp hơn thường ngày.',
      choices: [
        { label: 'Giữ nguyên giá, cam kết chất lượng & giao đúng hẹn (+1 Uy tín)', hint: 'Giữ biên lợi nhuận tốt, tăng +1 Uy tín (AI chọn)', isAiDefault: true, effects: { reputation: 1 }, log: 'Khách tin tưởng cam kết đúng hạn và chất lượng ổn định của xưởng ta.' },
        { label: 'Khuyến mãi giảm 5% trong hôm nay để hút ngay đơn mới', hint: 'Có thêm khách đặt đơn mới ngay lập tức, giá đơn hôm nay giảm 5%', effects: { promoToday: true }, log: 'Chương trình ưu đãi 5% trong ngày kéo ngay loạt đơn mới về xưởng!' }
      ]
    }
  ];

  // 12. HỆ THỐNG 13 THÀNH TÍCH HUY HIỆU CHUẨN v5.3
  const ACHIEVEMENTS = [
    { id: 'ach_first_order', icon: '📦', name: 'Đơn đầu tay', desc: 'Giao thành công đơn hàng đầu tiên cho khách' },
    { id: 'ach_streak_15', icon: '⏱️', name: 'Đúng hẹn', desc: 'Giao đúng hạn 15 đơn hàng liên tiếp không trễ' },
    { id: 'ach_tap_100', icon: '📱', name: 'Bỏ sổ tay', desc: 'Hoàn thành 100 khâu báo số nhanh bằng Chạm điện thoại' },
    { id: 'ach_loyal_5', icon: '🤝', name: 'Khách ruột', desc: 'Có một khách quen đạt tối đa 5 bậc thân thiết' },
    { id: 'ach_exam_3star', icon: '🌟', name: 'Thủ khoa', desc: 'Đạt 3 sao tuyệt đối trong một bài thi lên cấp' },
    { id: 'ach_10k_notebooks', icon: '📚', name: 'Vạn cuốn vở', desc: 'Giao lũy kế đủ 10.000 cuốn vở trường' },
    { id: 'ach_skill_3', icon: '🏅', name: 'Bàn tay vàng', desc: 'Đào tạo một khu sản xuất đạt tay nghề Bậc 3' },
    { id: 'ach_half_billion', icon: '💰', name: 'Nửa tỉ trong quỹ', desc: 'Quỹ tiền mặt đạt 500 triệu đồng và không còn nợ vay' },
    { id: 'ach_fleet_3', icon: '🚚', name: 'Đội xe', desc: 'Sở hữu đội xe tải nhà từ 3 chiếc trở lên' },
    { id: 'ach_national_brand', icon: '👑', name: 'Vở quốc dân', desc: 'Đưa thương hiệu vở riêng đạt bậc 5 cao nhất' },
    { id: 'ach_10k_own_brand', icon: '🏷️', name: 'Có tên có tuổi', desc: 'Bán ra thị trường đủ 10.000 cuốn vở mang thương hiệu nhà mình' },
    { id: 'ach_one_year', icon: '🗓️', name: 'Tròn một năm', desc: 'Điều hành xưởng vận hành trọn vẹn 12 tháng (48 ngày)' },
    { id: 'ach_12_stars', icon: '🏆', name: 'Mười hai sao', desc: 'Gom đủ từ 12 sao trở lên qua các kỳ thi lên cấp' }
  ];

  // 13. KHO LỜI NÓI TỰ NHIÊN THEO ĐÚNG VIỆC ĐANG LÀM TRÊN SÀN 2.5D
  const DIALOGUES = {
    setup: [
      'Đang lắp kẽm & canh tay kê chuẩn 5mm!',
      'Chờ em vệ sinh lô mực rồi vào bài mới ngay!',
      'Canh máy kỹ từ đầu đỡ hỏng giấy anh em ơi!'
    ],
    running: [
      'Máy chạy êm ru, màu lên tươi rói!',
      'Giữ đều nhịp nhé, đơn này khách cần đúng hẹn!',
      'Ốc chồng màu khít rịt luôn tổ trưởng ơi!'
    ],
    carry_paper: [
      'Đẩy cuộn giấy mới từ kho ra máy cắt đây!',
      'Nhường lối đi vàng cho xe nâng giấy qua nhé!',
      'Giấy lô mới về trắng mịn quá!'
    ],
    carry_wip: [
      'Chuyển bán thành phẩm sang khâu kế tiếp!',
      'Hàng in xong thơm mùi mực mới, ghép bìa thôi!',
      'Đẩy khay hàng này qua bên hoàn thiện nhé!'
    ],
    carry_box: [
      'Thùng carton vàng đóng xong, xếp vào kho thành phẩm!',
      'Đẩy kiện hàng ra Cổng Xuất bốc lên xe tải!',
      'Đủ kiện rồi bác tài ơi, chuẩn bị xuất bến!'
    ],
    report_paper: [
      'Xong lệnh rồi! Để em ghi vào sổ tay giao ca...',
      'Chờ chuyển sổ tay lên văn phòng mới chạy khâu sau được!',
      'Giá mà bấm chạm điện thoại 1 phút là khỏi chờ sổ 2 tiếng!'
    ],
    report_digital: [
      'Bấm chạm báo số xong ngay trong 1 phút!',
      'Số liệu lên máy quản lý rồi, khâu sau nhận hàng luôn!'
    ],
    blocked_out: [
      'Bên cạnh máy hết chỗ để hàng rồi, chờ xe đẩy dọn bớt!',
      ' Ứ hàng đầu ra rồi tổ vận chuyển ơi, qua chở giúp với!'
    ],
    aisle_clutter: [
      'Kho đầy tràn cả thùng ra lối đi, bước chậm hẳn!',
      'Lối đi vướng hàng quá, phải nới kho hoặc xuất xe sớm thôi!'
    ],
    leader_operator: [
      ['Bài in này canh màu chuẩn chưa em?', 'Dạ nét căng rồi anh, hao hụt dưới 1% luôn!'],
      ['Nhớ lau lô máy định kỳ kẻo lem mực nhé!', 'Em vừa vệ sinh sạch bóng lúc chuyển lệnh rồi ạ!'],
      ['Đơn trường học này giao chung chuyến xe chiều nhé!', 'Vâng, đóng thùng xong là kịp ghép chuyến luôn!']
    ],
    manager_customer: [
      ['Mời anh xem tờ in thử của đơn mới ạ!', 'Màu đẹp và giấy dày dặn lắm, cứ thế chạy nhé!'],
      ['Xưởng chuyển sang báo số 1 chạm nên tiến độ nhanh hẳn!', 'Thảo nào mấy đơn gần đây bên em giao chuẩn giờ thế!']
    ],
    idle_chat: [
      ['Ráng đạt đủ mục tiêu tháng kiếm thưởng lớn anh em!', 'Chuẩn luôn, giữ không trễ đơn nào để lên cấp xưởng mới!'],
      ['Có đội vận chuyển riêng đỡ phải bỏ máy đi bê giấy hẳn!', 'Đi đúng vạch vàng xe nâng lướt nhanh gấp đôi!']
    ]
  };

  return {
    VERSION,
    COMPANY,
    ROLES,
    CAMERA_MODES,
    LEVELS,
    LEVEL_EXAMS,
    BRAND_TIERS,
    BRAND_PRICES,
    TUTORIAL_STEPS,
    CUSTOMERS,
    MATERIALS,
    DEPARTMENTS_INIT,
    MACHINE_CATALOG,
    PRODUCT_TEMPLATES,
    SEASONS,
    RACK_CATALOG,
    LOGISTICS_CONFIG,
    BASE_BLOCKS,
    EVENTS,
    ACHIEVEMENTS,
    DIALOGUES
  };
})();
