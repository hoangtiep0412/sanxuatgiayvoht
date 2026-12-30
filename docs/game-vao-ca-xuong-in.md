# Game "Vào ca xưởng in"

Địa chỉ: `/game/vao-ca-xuong-in/index.html` (địa chỉ ngắn `/game/vao-ca-xuong-in` tự chuyển tới đây) · Bảng xếp hạng: `/api/game/diem`

## Các file

| File | Việc |
|---|---|
| `public/game/vao-ca-xuong-in/phien-ban.js` | Số phiên bản và danh sách thay đổi, hiện trong Cài đặt của game |
| `public/game/vao-ca-xuong-in/xuong.js` | Luật chơi: `MAY` máy, `HANG` mặt hàng và các khâu, `CAP` cấp xưởng, `THI` bài thi, `TH` tình huống, `VIEC` mọi thao tác |
| `public/game/vao-ca-xuong-in/hinh.js` | Hình vẽ, máy quay, lời nói (`NOI`), tên người (`HO`), chạm người và hàng (`vatTai`) |
| `public/game/vao-ca-xuong-in/index.html` | Giao diện: thẻ, thẻ thông tin (`theHtml`), cuộc thi, âm thanh |
| `src/pages/api/game/diem.ts` | Nhận và xếp hạng điểm, bảng `game_diem` trong D1 |

## Nâng một phiên bản

1. Tạo nhánh mới từ `main`, sửa đúng file cần sửa.
2. Thêm một mục trên cùng của `phien-ban.js`. Sửa nhỏ tăng số sau (5.2 lên 5.3), đổi lớn tăng số đầu (6.0).
3. Thêm trường mới cho xưởng thì đặt giá trị mặc định trong `nangCu(S)`, nếu không xưởng người chơi đã lưu sẽ hỏng.
4. Thêm, bớt khâu trong `HANG` thì chỉnh `j.i` của lệnh đang làm dở trong `nangCu(S)` (xem đoạn `S.qt`).
5. Chạy `pnpm build`, mở thử trên điện thoại, rồi gộp vào `main`. Cloudflare tự dựng web.
6. Có lỗi thì hoàn tác commit đó trên `main`, web quay lại bản trước.

## Chỉnh độ khó và độ dài của cấp

- Điều kiện vào thi nằm ở `dk` trong `THI` (`xuong.js`). Tên và cách đếm từng điều kiện ở `DK`.
- Thêm điều kiện mới thì thêm cả lời chỉ dẫn ở `CACH` và `CONLAI` (`index.html`).
- Bậc thương hiệu của cấp 6 ở `HIEU`.
- Nhịp đã thử bằng máy chơi tự động, người chọn đơn cẩn thận và báo bằng chạm: cấp 1 khoảng 1 ngày trong game, cấp 2 khoảng 2, cấp 3 khoảng 9, cấp 4 khoảng 13, cấp 5 khoảng 34. Một ngày là 64 giây ở tốc độ 5x.

## Khách và hộp đơn mới

- Khoá của khách luôn là tên gốc trong `KHACH`. Đổi tên gốc là mất lịch sử của khách đó trong các xưởng đã lưu. Tên người chơi đặt nằm ở `S.tk`, số phút xe chạy ở `S.xk`, lịch sử và uy tín ở `S.ks`. Khi hiện tên phải gọi `tenK`.
- Uy tín ban đầu của từng khách ở `UYKHACH`. Khả năng khất tiền một ngày là (100 − uy tín) / 200, không áp dụng trong cuộc thi và đơn bài thi.
- Hộp đơn mới: `moDon`, `veDon`, `bamDon` (`index.html`). Tính thử ảnh hưởng tới lịch: `thuNhan` (`xuong.js`).
- Người đi chở khi chưa có bộ phận vận chuyển: `S.aicho`, chọn trong `nguoiCho`.

## Máy mua thêm và đào tạo

- Máy số 2, số 3 khai báo ở dòng ngay dưới `MAY`. Thêm máy mới phải nối vào cuối danh sách đó: tên công nhân tính theo thứ tự trong `DS`.
- So tên loại máy thì dùng `loai(k)`, đừng so thẳng `k === 'xen'`, vì `k` có thể là `xen2`.
- `S.biet['xen>in4']` là số người của máy Cắt xén đã biết đứng In 4 màu. `S.hoc` là những người đang học. Người đang học không bị rút đi nơi khác (`roi`).
- Mua máy, đào tạo và điều người bằng tay đều khoá trong cuộc thi tuần, để điểm trong tuần so được với nhau.

## Màn 0, khách đến xưởng, văn phòng (bản 6.0)

- Màn 0 không phải là cấp riêng: `S.cap` vẫn bằng 1, có thêm `S.m0`. Kịch bản ba đơn ở `M0`, `chayM0`.
- Khách đến tận nơi: đơn có `cach: 'den'`, `gap` bằng 0 là chưa gặp (`choGap`). Quản lý ra gặp qua việc `gapKhach`, tính trong `chayGap`. Khách tự lấy hàng: `lay: 1`, tính trong `chayLay`.
- Vị trí quản lý: `S.qm` máy đang đứng, `S.gk` đang ra gặp khách, `S.qd` lúc về tới chỗ. Trạng thái bận hỏi qua `qlBan`, `qlTai`, `qlDung`.
- Nút lớn trên màn hình lấy từ `viecNen` (`xuong.js`), vẽ ở `veGoi` (`index.html`).
- Phòng tiếp khách và văn phòng là món `vp` trên mặt bằng, dài thêm theo `VP`. Tính cách: `NET`, `NETMOC`. Đề xuất của trưởng bộ phận: `xetDX`, `traDX`.
- Lời giới thiệu nhân vật: `GT`. Vai và thẻ nào ẩn: `moVai`, `moTab`.
- Mọi phần trên đều tắt khi có `S.ct`, để điểm thi tuần không đổi. Sửa luật thì chạy cùng một hạt giống trên bản cũ và bản mới rồi so điểm.
- Xưởng cất đi khi chơi lại từ màn 0 nằm ở khoá `vao-ca-xuong-in-cu`.

## Không được đổi

- Khoá lưu `vao-ca-xuong-in-5` (xưởng), `vao-ca-xuong-in-thi` (lượt thi), `vao-ca-xuong-in-cai` (cài đặt), `vcxi-ma` (mã người chơi).
- Cách tính tuần ở `tuanNay()` phải giống nhau giữa game và `diem.ts`. Cách tính điểm cũng vậy (`tinhDiem`).
- Khi có người đang thi, đừng đổi số máy hay giá giữa tuần: điểm cũ và mới sẽ không công bằng. Nên đổi vào thứ Hai.

## Lưu ý

- Kho mã công khai: không ghi tên nhân viên, khách hàng, giá, lương thật.
- Bảng xếp hạng chỉ lưu biệt danh, mã ngẫu nhiên và các con số tính điểm. Game chạy trên máy người chơi nên vẫn có thể gian lận; muốn trao thưởng thì cần xem lại điểm bằng tay.
- Xoá một dòng xấu: `DELETE FROM game_diem WHERE tuan = '...' AND ten = '...'` trong D1 của web.
