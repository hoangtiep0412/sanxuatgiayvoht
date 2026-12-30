/**
 * LOẠT BÀI GIỚI THIỆU & HƯỚNG DẪN CHƠI GAME "VÀO CA XƯỞNG IN 2.5D (v5.3)"
 * Dùng cho chuyên mục /huong-dan-game, trang /bai-viet và khối cuối trang chủ.
 */

export interface MucBai {
	id: string;
	tieuDe: string;
	doan: string[];
	danhSach?: string[];
	bang?: {
		cot: string[];
		hang: string[][];
	};
	ghiNho?: string;
}

export interface BaiGame {
	slug: string;
	nhom: "gioi-thieu" | "huong-dan-man";
	nhanNhom: string;
	nhanMan: string;
	tieuDe: string;
	moTa: string;
	phutDoc: number;
	capBatDau?: number;
	mauThe: string;
	muc: MucBai[];
}

export const LINK_CHOI_GAME_25D = "/game/xuong-in-25d/index.html";

export const CAC_BAI_GAME: BaiGame[] = [
	{
		slug: "gioi-thieu-xuong-in-25d",
		nhom: "gioi-thieu",
		nhanNhom: "Giới thiệu tổng quan",
		nhanMan: "Tổng quan 2.5D",
		tieuDe: "Giới thiệu Vào Ca Xưởng In 2.5D: Từ tiệm in nhỏ tới thương hiệu vở quốc dân",
		moTa: "Toàn cảnh trò chơi mô phỏng nhà máy in 2.5D trực tiếp trên trình duyệt điện thoại và máy tính: máy chạy thật, thợ đi giao hàng thật, 6 cấp xưởng và 10 mặt hàng in ấn.",
		phutDoc: 4,
		capBatDau: 1,
		mauThe: "#a9dcf5",
		muc: [
			{
				id: "game-nay-la-gi",
				tieuDe: "1. Vì sao có trò chơi Xưởng in 2.5D?",
				doan: [
					"Đọc bài viết giúp bạn hiểu nguyên lý in offset và cách đóng một cuốn vở, nhưng bước vào điều hành một xưởng in thật lại có thêm hàng chục câu hỏi thực tế: nhận đơn nào để không vỡ tiến độ, vì sao máy in xong rồi mà tổ sau vẫn ngồi chờ, hay kho giấy chật thì lối đi bị kẹt ra sao.",
					"Vào Ca Xưởng In 2.5D (v5.3) mô phỏng trọn vẹn nhịp sống đó trên một mặt sàn 2.5D sinh động. Bạn chơi trực tiếp trên điện thoại hoặc máy tính mà không cần cài đặt hay đăng ký tài khoản."
				],
				ghiNho: "Mẹo nhanh: Nếu mới chơi lần đầu, hãy chọn Cấp 1 (Tiệm in nhỏ) — game có sẵn 8 bước hướng dẫn từng nút bấm và tự dừng thời gian ở các bước đầu."
			},
			{
				id: "nhung-diem-noi-bat",
				tieuDe: "2. Năm điểm khác biệt lớn nhất của bản 2.5D v5.3",
				doan: [
					"Khác với những game bấm số đơn thuần, mọi hoạt động trong Xưởng in 2.5D đều diễn ra trực quan ngay trước mắt bạn:"
				],
				danhSach: [
					"Vận chuyển nội bộ thật: Công nhân và xe nâng tự đi trên lối đi vàng để chở giấy từ kho tới máy cắt, từ máy in sang máy ghim, rồi đưa thùng thành phẩm ra kho xuất.",
					"4 vai chơi linh hoạt: Bạn có thể cầm vai Quản lý, Tổ trưởng, Thợ máy hoặc Kho & Giao — 3 vai còn lại sẽ có AI phụ trách tự động.",
					"4 kiểu máy quay thông minh: Theo tôi, Theo người nói, Cả xưởng và Đứng yên. Chạm hoặc kéo màn hình bất cứ lúc nào máy quay sẽ tự dừng 8 giây để bạn soi kỹ từng góc xưởng.",
					"Chạm trực tiếp vào mọi thứ trên sàn: Bấm vào công nhân để xem việc đang làm (và bấm 'Vào vị trí này' để cầm vai đó), bấm vào kiện hàng trên sàn để xem thuộc đơn nào, bấm vào 2 cổng Nhập/Xuất để xem lịch xe.",
					"Giao diện riêng cho điện thoại: Toàn màn hình là sàn xưởng 2.5D; 5 thẻ việc nằm gọn dưới đáy (Việc, Lịch đơn, Tổ máy, Mục tiêu, Số liệu) và tự ẩn xuống ngay khi bạn chạm kéo xem xưởng."
				]
			},
			{
				id: "lo-trinh-6-cap",
				tieuDe: "3. Lộ trình phát triển từ Cấp 1 đến Cấp 6",
				doan: [
					"Bạn có thể đi từ con số nhỏ nhất là Tiệm in nhỏ rồi thi lên từng cấp, hoặc chọn xuất phát ngay ở bất kỳ cấp nào để trải nghiệm dây chuyền lớn."
				],
				bang: {
					cot: ["Cấp", "Tên xưởng", "Quỹ đầu", "Điểm mở khóa chính"],
					hang: [
						["Cấp 1", "Tiệm in nhỏ", "40 triệu", "In nhanh, Ghép ghim, Cắt xén, Đóng gói + 8 bước tân thủ"],
						["Cấp 2", "Xưởng gia đình", "80 triệu", "Ra kẽm, Cắt lô, In 2 màu & lập Tổ vận chuyển"],
						["Cấp 3", "Xưởng vở", "160 triệu", "In 4 màu, Dây chuyền vở tự động & 12 mùa vụ"],
						["Cấp 4", "Nhà in offset", "220 triệu", "Cán màng, Máy bế, Ép keo, Đóng lò xo & đủ 10 mặt hàng"],
						["Cấp 5", "Nhà máy lớn", "600 triệu", "Đầu tư Máy số 2, Xe tải 12 kiện & bật Ca đêm"],
						["Cấp 6", "Thương hiệu vở", "800 triệu", "Tự ra mẫu bìa, in tồn kho & đua bậc Vở quốc dân"]
					]
				}
			},
			{
				id: "luu-xuong-chuyen-may",
				tieuDe: "4. Lưu tự động & mang xưởng sang điện thoại khác",
				doan: [
					"Trò chơi tự lưu ngay trên trình duyệt sau mỗi thao tác. Nếu muốn chơi tiếp xưởng của mình từ máy tính sang điện thoại (hoặc ngược lại), hãy mở thẻ Số liệu → bấm Chép mã xưởng để lấy chuỗi 1 dòng bắt đầu bằng VAO-CA-53:..., gửi qua tin nhắn rồi dán ở máy mới là mở ra đúng nguyên xưởng của bạn."
				]
			}
		]
	},
	{
		slug: "huong-dan-4-vai-choi-va-van-chuyen",
		nhom: "gioi-thieu",
		nhanNhom: "Giới thiệu tính năng",
		nhanMan: "4 Vai & Vận chuyển",
		tieuDe: "Hướng dẫn 4 vai chơi (Quản lý, Tổ trưởng, Thợ máy, Kho & Giao) và vận chuyển thật",
		moTa: "Hiểu rõ quyền hạn từng vai, cách AI hỗ trợ 3 vai còn lại, bí quyết đứng máy 3 tốc độ, chống kẹt vùng đệm ra và ghép chuyến xe tải giao tối đa 4 đơn.",
		phutDoc: 5,
		mauThe: "#ffc83d",
		muc: [
			{
				id: "bon-vai-choi",
				tieuDe: "1. Bốn vai chơi và cơ chế AI hỗ trợ",
				doan: [
					"Trong một xưởng in thực tế không ai làm thay hết mọi việc cùng lúc. Ở thẻ Việc, bạn chỉ cần chọn 1 trong 4 vai ở thanh trên cùng — 3 vai còn lại lập tức được AI tự lo gọn gàng theo đúng quy tắc:"
				],
				bang: {
					cot: ["Vai chơi", "Việc bạn trực tiếp làm", "Khi giao cho AI"],
					hang: [
						["Quản lý", "Nhận/bỏ đơn, chọn cách làm vở (Dây chuyền / Làm tay / Chia đôi), sắp thứ tự lệnh, vay vốn, đi thi lên cấp, làm thương hiệu vở", "AI tự chọn đơn kịp hạn có lãi và giữ nhịp xưởng"],
						["Tổ trưởng", "Tuyển thợ, điều thợ giữa các máy, đào tạo tay nghề, thưởng bánh nước giải mệt, chỉnh nhân sự theo khâu nghẽn", "AI tự giữ máy đủ người khi có thợ rảnh"],
						["Thợ máy", "Đứng trực tiếp 1 máy: chọn tốc độ (Chậm / Vừa / Nhanh), lau máy bẩn (4 phút), bấm báo số liệu ngay khi xong khâu", "AI chạy máy ở tốc độ Vừa và tự xử lý cơ bản"],
						["Kho & Giao", "Mua giấy cuộn/ram, nâng kệ kho lên tầng 2–3, mua xe nâng, ghép chuyến xe tải 4 kiện / 12 kiện hoặc thuê xe ngoài", "AI tự mua giấy khi thiếu và điều xe giao khi đủ kiện"]
					]
				},
				ghiNho: "Mẹo hay: Bạn có thể chạm thẳng vào bất kỳ công nhân nào đang đi trên sàn 2.5D rồi bấm nút 'Vào vị trí này' để chuyển ngay sang vai của người đó!"
			},
			{
				id: "vai-tho-may-3-toc-do",
				tieuDe: "2. Bí quyết khi cầm vai Thợ máy: 3 tốc độ và lau máy bẩn",
				doan: [
					"Khi tự đứng máy, bạn có quyền chỉnh tốc độ chạy máy tùy tình huống đơn hàng:"
				],
				danhSach: [
					"Chậm (75% tốc độ · 0,6% phế phẩm): Dùng cho đơn của khách Khó tính hoặc các đơn lớn cần giữ tỷ lệ lỗi cực thấp để không bị trả hàng.",
					"Vừa (100% tốc độ · 1,3% phế phẩm): Chế độ cân bằng nhất cho đa số đơn hàng thường ngày.",
					"Nhanh (130% tốc độ · 4,5% phế phẩm): Cứu nguy khi đơn sắp trễ hạn! Tuy nhiên chạy Nhanh làm máy bẩn rất nhanh và tăng rủi ro bị khách trả hàng lỗi nếu khâu tệ nhất vượt 2% phế phẩm."
				],
				ghiNho: "Máy chạy lâu sẽ tích bụi mực (độ bẩn tăng dần). Hãy bấm nút Lau máy (mất 4 phút) giữa các mẻ in để giữ chất lượng ổn định."
			},
			{
				id: "van-chuyen-va-tran-kho",
				tieuDe: "3. Vận chuyển thật giữa các khâu & cách tránh tràn kho",
				doan: [
					"Hàng in xong ở một máy sẽ nằm ở vùng đệm ra cạnh máy. Nếu vùng đệm ra đầy mà chưa có người hoặc xe nâng tới chở đi, máy sẽ tạm dừng dù còn nhiều đơn chờ phía sau.",
					"Tương tự, nếu Kho giấy (viền cam) hoặc Kho thành phẩm (viền xanh lá) chật kín, kiện hàng thừa sẽ tràn ra lối đi và làm toàn bộ công nhân đi chậm hẳn lại. Hãy nâng cấp kệ lên tầng 2–3, thêm Kệ lẻ (viền xanh dương) ở gần máy nghẽn, hoặc tuyển thêm Tổ vận chuyển & mua Xe nâng từ Cấp 2 trở lên."
				]
			},
			{
				id: "ghep-chuyen-giao-hang",
				tieuDe: "4. Ghép chuyến giao hàng thông minh (tối đa 4 đơn/chuyến)",
				doan: [
					"Đơn hàng đóng thùng xong chưa tính là giao thành công ngay — xe tải phải chạy tới tận nơi khách hàng thì tiền mới về và đơn mới tính đúng hạn hay trễ hạn.",
					"Xe 4 kiện (và xe 12 kiện ở Cấp 5) có thể gom tối đa 4 đơn trong một chuyến, tự động ưu tiên giao cho khách gần nhất trước rồi mới đi tiếp (+10 phút cho mỗi điểm dừng). Gom các đơn cùng hướng hoặc gần nhau giúp tiết kiệm rất nhiều thời gian xe chạy."
				]
			}
		]
	},
	{
		slug: "huong-dan-so-do-2d-va-bao-so-lieu",
		nhom: "gioi-thieu",
		nhanNhom: "Giới thiệu tính năng",
		nhanMan: "Sơ đồ 2D & Báo số",
		tieuDe: "Mẹo sắp xếp Sơ đồ 2D Top-down & Đối chiếu 2 ngày: Ghi sổ tay vs Chạm điện thoại",
		moTa: "Cách bố trí mặt bằng xưởng trên Sơ đồ 2D tự nhường chỗ, vẽ lối đi vàng đi nhanh gấp đôi và chạy mô phỏng đối chiếu 2 ngày trên chính xưởng của bạn.",
		phutDoc: 4,
		mauThe: "#c9c2f5",
		muc: [
			{
				id: "so-do-2d-tu-nhuong-cho",
				tieuDe: "1. Sơ đồ sắp xưởng 2D nhìn thẳng từ trên xuống",
				doan: [
					"Bấm biểu tượng thước ê-ke màu vàng ở mép phải sàn xưởng (hoặc vào Cài đặt → Mở sơ đồ 2D), toàn bộ xưởng sẽ chuyển sang bản vẽ 2D phẳng nhìn thẳng từ trên xuống giúp bạn sắp xếp cực dễ trên điện thoại.",
					"Điểm tiện nhất của bản v5.3 là tính năng tự nhường chỗ: bạn chỉ cần kéo một máy thả thẳng vào vị trí đang có máy khác, máy bị đè sẽ tự động dịch sang ô trống gần nhất và hệ thống tính lại hiệu suất mặt bằng ngay lập tức."
				],
				danhSach: [
					"Nguyên tắc dòng chảy 1 chiều: Xếp Kho giấy gần Cổng Nhập → Cắt lô / Ra kẽm → Nhóm Máy in → Dây chuyền vở / Ghim / Cắt xén → Đóng gói → Kho Thành phẩm sát Cổng Xuất.",
					"Vẽ lối đi vàng: Dùng công cụ 'Vẽ lối đi' để mở trục hành lang thẳng nối các máy chính. Công nhân và xe nâng đi trên ô vàng nhanh gấp đôi bình thường!",
					"Đặt Kệ lẻ (1 triệu): Đặt 1–2 kệ xanh dương cạnh máy chạy nhanh (như In 4 màu hoặc Cắt xén) để làm vùng đệm, tránh máy bị dừng vì đầy hàng chờ chở."
				]
			},
			{
				id: "so-tay-vs-cham-dien-thoai",
				tieuDe: "2. Tại sao chuyển từ Ghi sổ tay sang Chạm điện thoại tăng sản lượng vọt lên?",
				doan: [
					"Trong thực tế nhiều xưởng nhỏ, khi tổ in làm xong một công đoạn, thợ ghi vào sổ giấy rồi chờ cuối giờ hoặc 10–120 phút sau mới báo lên quản lý để tổ sau biết mà nhận hàng làm tiếp. Khoảng thời gian chờ đó gọi là thời gian chết chờ báo số.",
					"Khi bạn bật chế độ Chạm trên điện thoại (1 phút) trong thẻ Số liệu, tổ sau nhận lệnh ngay sau 1 phút. Thời gian chờ báo số giảm từ hàng chục phút xuống gần như bằng 0."
				]
			},
			{
				id: "chay-thu-doi-chieu-2-ngay",
				tieuDe: "3. Dùng nút 'Chạy thử đối chiếu 2 ngày' trên chính xưởng của bạn",
				doan: [
					"Không cần đoán mò! Ở thẻ Số liệu, bạn bấm nút Chạy thử đối chiếu 2 ngày trên bản sao xưởng hiện tại. Hệ thống sẽ tạo ra 2 bản sao giống hệt xưởng bạn đang chơi (cùng máy móc, nhân sự, đơn hàng) rồi cho AI chạy song song 2 ngày: một bản dùng Sổ tay, một bản dùng Chạm điện thoại.",
					"Sau chưa tới 1 giây, bảng so sánh sẽ hiện rõ số đơn giao xong, sản lượng hoàn thành, tiền hàng thu về và tổng số phút máy phải nằm chờ báo số của cả hai cách làm."
				],
				ghiNho: "Ngoài ra, bạn có thể vào biểu tượng Cài đặt (⚙️) để tự chỉnh tốc độ/giờ, số người đủ và thời gian canh máy cho từng loại máy nếu muốn thử nghiệm kịch bản xưởng thực tế của riêng mình."
			}
		]
	},
	{
		slug: "huong-dan-cap-1-tiem-in-nho",
		nhom: "huong-dan-man",
		nhanNhom: "Hướng dẫn từng màn",
		nhanMan: "Màn 1 · Cấp 1",
		tieuDe: "Hướng dẫn Cấp 1 (Tiệm in nhỏ): 8 bước tân thủ & Mẹo đạt 3 sao Ngày hội phường",
		moTa: "Làm quen với nhịp ca sáng 7:00–11:00, ca chiều 13:00–17:00, cách đọc nhãn Kịp hạn / Dễ trễ và hoàn thành bài thi Ngày hội phường trong 75% thời gian.",
		phutDoc: 4,
		capBatDau: 1,
		mauThe: "#ffc83d",
		muc: [
			{
				id: "tong-quan-cap-1",
				tieuDe: "1. Bạn có gì khi bắt đầu Cấp 1?",
				doan: [
					"Cấp 1 là giai đoạn làm quen nhẹ nhàng nhất. Xưởng khởi điểm có quỹ 40 triệu, chi phí cố định chỉ 2 triệu/ngày, với 4 máy cơ bản: In nhanh (IN-NHANH), Ghép ghim (GHÉP-GHIM), Cắt xén (CẮT-XÉN) và Đóng gói (ĐÓNG-GÓI).",
					"Hai mặt hàng chính bạn sẽ nhận là Tờ gấp in nhanh và Sổ tay ghim — cả hai đều dùng Giấy ram in nhanh và quay vòng rất nhanh trong ngày."
				]
			},
			{
				id: "cach-choi-nhanh-hieu-qua",
				tieuDe: "2. Ba thói quen vàng ngay từ Ngày 1",
				doan: [
					"Hãy đi qua 8 bước hướng dẫn (3 bước đầu game tự dừng thời gian để bạn đọc thoải mái), sau đó giữ 3 thói quen sau:"
				],
				danhSach: [
					"Chỉ nhận đơn có nhãn xanh 'Kịp hạn': Tránh nhận đơn bị ép giá 55% nếu quỹ chưa thiếu, và để ý khách 'Trả chậm' (2 ngày sau mới thu được tiền).",
					"Theo dõi nút mục tiêu góc trên trái: Khi bạn giao xong đủ 3 đơn ở Cấp 1, ô mục tiêu góc trên trái sẽ tự đổi sang màu hồng nổi bật — bấm thẳng vào đó để vào thi lên Cấp 2.",
					"Chuyển sang báo số bằng Chạm điện thoại (1p) ở thẻ Số liệu càng sớm càng tốt để các khâu nối nhau liên tục không bị khựng."
				]
			},
			{
				id: "meo-thi-cap-2",
				tieuDe: "3. Mẹo qua Bài thi lên Cấp 2: Ngày hội phường (3 sao)",
				doan: [
					"Bài thi yêu cầu giao xong 3 đơn thi (2 đơn Tờ gấp in nhanh + 1 đơn Sổ tay ghim) trong hạn 1,5 ngày làm việc. Nếu hoàn thành trong vòng 75% thời gian và không trễ đơn nào, bạn nhận trọn 3 sao!"
				],
				ghiNho: "Trước khi bấm Bắt đầu thi, hãy kiểm tra Kho giấy đảm bảo còn dư ít nhất 15–20 ram giấy in nhanh và đừng nhận thêm đơn ngoài quá sát giờ thi để máy chạy hết công suất cho 3 đơn thi."
			}
		]
	},
	{
		slug: "huong-dan-cap-2-xuong-gia-dinh",
		nhom: "huong-dan-man",
		nhanNhom: "Hướng dẫn từng màn",
		nhanMan: "Màn 2 · Cấp 2",
		tieuDe: "Hướng dẫn Cấp 2 (Xưởng gia đình): Mở Ra kẽm, In 2 màu & Lập Tổ vận chuyển",
		moTa: "Bước chuyển từ in kỹ thuật số sang in offset 2 màu dùng giấy cuộn, cách tuyển Tổ vận chuyển để giải phóng quản lý và vượt qua bài thi Khai trương.",
		phutDoc: 4,
		capBatDau: 2,
		mauThe: "#a9dcf5",
		muc: [
			{
				id: "diem-moi-cap-2",
				tieuDe: "1. Có gì mới ở Cấp 2 (Xưởng gia đình)?",
				doan: [
					"Lên Cấp 2, xưởng mở khóa 3 máy công nghiệp quan trọng: Máy Cắt lô (CẮT-LÔ), Máy Ra kẽm (RA-KẼM) và Máy In Offset 2 màu (IN-2M). Lúc này bạn bắt đầu dùng thêm Cuộn giấy viết và Cuộn giấy Couche/Bìa thay vì chỉ dùng giấy ram.",
					"Đặc biệt, bạn đã mở khóa được Bộ phận Vận chuyển chuyên trách trong thẻ Tổ máy!"
				]
			},
			{
				id: "tranh-nghen-cap-2",
				tieuDe: "2. Cách xử lý điểm nghẽn thường gặp ở Cấp 2",
				doan: [
					"Ở Cấp 1, Quản lý phải tự chạy đi khuân hàng giữa các máy nên khi sang Cấp 2 nhiều đơn lớn hơn, việc tự khuân sẽ khiến máy phải chờ hàng rất lâu."
				],
				danhSach: [
					"Tuyển ngay 1–2 nhân viên Tổ vận chuyển trong thẻ Tổ máy để có người chuyên chở giữa Cắt lô → In 2M → Ghép ghim → Đóng gói.",
					"Mở Sơ đồ 2D kiểm tra xem Cắt lô và Ra kẽm đã nằm gần Kho giấy chưa; vẽ 1 đường lối đi vàng xuyên qua giữa xưởng để người chở hàng chạy nhanh gấp đôi.",
					"Chú ý thời gian canh máy: In offset có thời gian canh bài (ra kẽm & chỉnh màu) nên hãy ưu tiên nhận các đơn số lượng vừa đến lớn để bù chi phí canh máy."
				]
			},
			{
				id: "meo-thi-cap-3",
				tieuDe: "3. Chuẩn bị cho Bài thi lên Cấp 3",
				doan: [
					"Trước khi bấm vào thi, hãy kiểm tra mục tiêu ở thẻ Mục tiêu (số đơn hoàn thành, tỷ lệ đúng hạn, nâng cấp hoặc nhân sự yêu cầu). Tích trữ sẵn Cuộn giấy viết và Cuộn Couche trên kệ để không bị chờ xe giấy giữa lúc đang thi."
				],
				ghiNho: "Nếu thấy cảnh báo 'Kho chật tràn kiện ra lối đi', hãy vào vai Kho & Giao nâng cấp Kệ kho lên Tầng 2 ngay — sức chứa tăng gấp đôi mà không tốn thêm diện tích sàn."
			}
		]
	},
	{
		slug: "huong-dan-cap-3-xuong-vo",
		nhom: "huong-dan-man",
		nhanNhom: "Hướng dẫn từng màn",
		nhanMan: "Màn 3 · Cấp 3",
		tieuDe: "Hướng dẫn Cấp 3 (Xưởng vở): Dây chuyền vở, In 4 màu & Chiến thuật 3 cách làm vở",
		moTa: "Làm chủ Dây chuyền vở tự động và In 4 màu, biết chính xác khi nào chọn Dây chuyền, Làm tay hay Chia đôi để không bao giờ trễ đơn mùa tựu trường.",
		phutDoc: 5,
		capBatDau: 3,
		mauThe: "#ffab9a",
		muc: [
			{
				id: "ba-cach-lam-vo",
				tieuDe: "1. Bí quyết chọn giữa 3 cách làm vở: Dây chuyền · Làm tay · Chia đôi",
				doan: [
					"Từ Cấp 3, bạn sở hữu Máy In Offset 4 màu (IN-4M) và Dây chuyền vở tự động (DÂY-CHUYỀN) — trái tim của một xưởng làm vở học sinh. Khi có đơn vở trường ghim, game cho phép bạn chọn 1 trong 3 phương án sản xuất:"
				],
				bang: {
					cot: ["Cách làm", "Quy trình máy", "Khi nào nên chọn?"],
					hang: [
						["Dây chuyền", "In 4M (bìa) + Dây chuyền tự động (kẻ dòng, gấp, ghim, xén)", "Khi Dây chuyền đang rảnh — nhanh nhất, ít tốn nhân công nhất"],
						["Làm tay", "Cắt lô → In 2M/4M → Ghép ghim → Cắt xén thủ công", "Khi Dây chuyền đang kẹt 2–3 đơn lớn và nhóm máy lẻ đang rảnh"],
						["Chia đôi", "Chạy song song cả Dây chuyền lẫn nhóm máy lẻ", "Khi nhận đơn số lượng rất lớn hoặc đơn gấp (+20%) cần giao sát giờ"]
					]
				},
				ghiNho: "Trong thẻ Việc, mỗi đơn vở đều có dòng 'Gợi ý cách làm nhanh nhất' do hệ thống tính toán theo lịch máy hiện tại — bạn có thể bấm theo gợi ý đó hoặc đổi cách làm ngay cả khi đơn đã vào lệnh."
			},
			{
				id: "nhip-12-mua-vu",
				tieuDe: "2. Bắt nhịp 12 mùa vụ trong năm",
				doan: [
					"Từ Cấp 3 trở đi, thị trường có đủ 12 tháng mùa vụ: mùa cao điểm tựu trường (tháng 7–9) đơn vở học sinh đổ về dày đặc với giá tốt, còn những tháng thấp điểm nên tranh thủ nâng cấp máy, mở rộng sàn hoặc luyện tay nghề thợ.",
					"Đừng quên để ý thẻ Tổ máy → mục 'Khâu nghẽn nhất': nếu hệ thống báo IN-4M hoặc DÂY-CHUYỀN đang nghẽn đỏ, hãy dồn thợ phụ hoặc thưởng bánh nước (+tốc độ tạm thời) cho đúng tổ đó."
				]
			}
		]
	},
	{
		slug: "huong-dan-cap-4-nha-in-offset",
		nhom: "huong-dan-man",
		nhanNhom: "Hướng dẫn từng màn",
		nhanMan: "Màn 4 · Cấp 4",
		tieuDe: "Hướng dẫn Cấp 4 (Nhà in offset): Đủ 10 mặt hàng, Gia công sau in & Chống trả hàng lỗi",
		moTa: "Vận hành đồng bộ Cán màng, Máy bế, Ép keo, Đóng lò xo, quản trị khách hàng Khó tính và giữ phế phẩm dưới 2% để bảo vệ uy tín và doanh thu.",
		phutDoc: 5,
		capBatDau: 4,
		mauThe: "#c9c2f5",
		muc: [
			{
				id: "du-10-mat-hang",
				tieuDe: "1. Mở khóa toàn bộ 10 mặt hàng & 4 máy gia công sau in",
				doan: [
					"Cấp 4 là lúc xưởng của bạn trở thành một Nhà in offset thực thụ với 4 máy gia công mới: Cán màng (CÁN-MÀNG), Máy bế hộp (MÁY-BẾ), Máy Ép keo gáy vuông (ÉP-KEO) và Máy Đóng lò xo (LÒ-XO).",
					"Lúc này đơn hàng có giá trị cao hơn rất nhiều (vở lò xo, sách bìa ép keo, hộp giấy bế khuôn, catalogue cán màng...) nhưng số công đoạn cũng dài hơn — đòi hỏi bạn phải điều phối thứ tự đơn hợp lý."
				]
			},
			{
				id: "chong-tra-hang-loi",
				tieuDe: "2. Luật kiểm soát chất lượng & chống khách trả hàng lỗi",
				doan: [
					"Mỗi công đoạn chạy máy đều có tỷ lệ phế phẩm riêng. Nếu công đoạn tệ nhất của một đơn vượt quá 2% lỗi, đơn đó có nguy cơ bị khách kiểm hàng trả về — khiến bạn mất 30% doanh thu đơn đó và bị trừ Uy tín rất nặng (đặc biệt khách 'Khó tính' phạt gấp đôi Uy tín!)."
				],
				danhSach: [
					"Bảo dưỡng định kỳ các máy chạy nhiều (như IN-4M, CÁN-MÀNG, ÉP-KEO) khi độ bền xuống dưới 65%.",
					"Đào tạo tay nghề cho các tổ gia công trong thẻ Tổ máy để giảm phế phẩm tự nhiên.",
					"Khi cầm vai Thợ máy cho đơn khách Khó tính, tuyệt đối tránh bật tốc độ Nhanh (4,5% lỗi) — hãy chạy Chậm hoặc Vừa và lau máy sạch trước khi in."
				]
			},
			{
				id: "quan-ly-dong-tien-cap-4",
				tieuDe: "3. Giữ dòng tiền an toàn & dùng vốn vay đúng lúc",
				doan: [
					"Chi phí cố định Cấp 4 tăng lên cùng quỹ lương nhiều thợ hơn. Nếu gặp nhiều đơn khách 'Trả chậm' (2 ngày sau tiền mới về) đúng lúc cần mua giấy lớn, bạn có thể vào thẻ Số liệu vay tạm 50 triệu (lãi 0,5%/ngày) rồi trả ngay khi công nợ về. Tránh để quỹ âm sâu 2 ngày liên tiếp dẫn tới phải khoanh nợ."
				]
			}
		]
	},
	{
		slug: "huong-dan-cap-5-va-cap-6-thuong-hieu-vo",
		nhom: "huong-dan-man",
		nhanNhom: "Hướng dẫn từng màn",
		nhanMan: "Màn 5 & 6 · Đỉnh cao",
		tieuDe: "Hướng dẫn Cấp 5 & Cấp 6: Máy số 2, Ca đêm & Xây dựng Thương hiệu Vở Quốc Dân",
		moTa: "Cách phá vỡ trần công suất bằng Máy số 2 và Ca đêm ở Cấp 5, sau đó làm chủ thị trường bán lẻ vở thương hiệu riêng ở Cấp 6 để lên bậc Vở Quốc Dân.",
		phutDoc: 5,
		capBatDau: 5,
		mauThe: "#ffc83d",
		muc: [
			{
				id: "cap-5-nha-may-lon",
				tieuDe: "1. Cấp 5 (Nhà máy lớn): Phá nghẽn với Máy số 2, Xe 12 kiện & Ca đêm",
				doan: [
					"Khi đơn hàng dồn dập ở Cấp 5, nâng cấp tốc độ 1 chiếc máy đơn lẻ là không đủ. Bạn mở khóa 3 vũ khí quy mô nhà máy:"
				],
				danhSach: [
					"Đầu tư Máy số 2 (tối đa 5 loại máy chủ lực): Xem mục 'Khâu nghẽn nhất' ở thẻ Tổ máy — máy nào kẹt lâu nhất thì mua thêm chiếc số 2 cho máy đó trước (thường là IN-4M hoặc DÂY-CHUYỀN).",
					"Xe tải 12 kiện: Chở gấp 3 lần xe thường, gom 4 đơn lớn trong một chuyến xuất cổng mà không bị dồn thùng ở Kho Thành phẩm.",
					"Bật Ca đêm: Khi vào mùa cao điểm hoặc đang làm bài thi lớn, bật Ca đêm giúp xưởng chạy xuyên đêm để xử lý hết tồn đọng — nhớ cân đối chi phí tăng ca để vẫn giữ lãi dương."
				]
			},
			{
				id: "cap-6-thuong-hieu-vo",
				tieuDe: "2. Cấp 6 (Thương hiệu vở): Tự ra mẫu bìa & bán vở nhà mình",
				doan: [
					"Đỉnh cao của trò chơi là Cấp 6 — bên cạnh việc nhận gia công cho 17 khách quen, bạn mở hẳn dòng Thương hiệu Vở Nhà Mình ngay trong thẻ Việc (vai Quản lý):"
				],
				danhSach: [
					"Ra mẫu bìa mới (-15 triệu): Mỗi lần ra mẫu mới, độ mới (Freshness) quay về 100%, giúp sức mua bán lẻ tăng vọt.",
					"In lô tồn kho trên Dây chuyền: Chọn in 2.000, 5.000 hoặc 10.000 cuốn để nạp vào kho bán lẻ mỗi ngày.",
					"Chọn 3 mức giá bán: Giá mềm (6.000đ — bán siêu nhanh, cày số lượng lên bậc thương hiệu), Giá chuẩn (7.500đ — cân bằng doanh thu & tốc độ), Giá cao cấp (9.500đ — lãi dày nhất khi độ mới còn cao trên 70%)."
				]
			},
			{
				id: "bi-quyet-vo-quoc-dan",
				tieuDe: "3. Mẹo giữ độ mới & leo 5 bậc tới 'Vở Quốc Dân'",
				doan: [
					"Độ mới mẫu bìa giảm 5% mỗi ngày (tối đa giảm xuống đáy 35%). Khi độ mới tụt xuống khoảng 45–50%, tốc độ bán lẻ chậm lại rõ rệt — đó là lúc đẹp nhất để chi 15 triệu ra mẫu bìa mới đón đầu mùa bán tiếp theo.",
					"Cứ đạt đủ mốc tổng số cuốn bán ra, thương hiệu của bạn sẽ thăng hạng qua 5 bậc từ Mới ra mắt → Quen mặt trong quận → Nổi tiếng thành phố → Phủ sóng miền → Vở Quốc Dân kèm tiền thưởng lớn ở mỗi cột mốc!"
				],
				ghiNho: "Chiến thuật leo nhanh: Dùng Giá mềm (6.000đ) kết hợp in lô 10.000 cuốn liên tục khi Dây chuyền rảnh để đẩy sản lượng bán ra thật nhanh, sau đó khi đã lên bậc cao và có mẫu bìa mới 100%, chuyển sang Giá chuẩn hoặc Giá cao cấp để thu lãi khủng."
			}
		]
	}
];

export function timBaiGame(slug: string): BaiGame | undefined {
	return CAC_BAI_GAME.find((b) => b.slug === slug);
}
