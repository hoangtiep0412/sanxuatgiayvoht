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

## Không được đổi

- Khoá lưu `vao-ca-xuong-in-5` (xưởng), `vao-ca-xuong-in-thi` (lượt thi), `vao-ca-xuong-in-cai` (cài đặt), `vcxi-ma` (mã người chơi).
- Cách tính tuần ở `tuanNay()` phải giống nhau giữa game và `diem.ts`. Cách tính điểm cũng vậy (`tinhDiem`).
- Khi có người đang thi, đừng đổi số máy hay giá giữa tuần: điểm cũ và mới sẽ không công bằng. Nên đổi vào thứ Hai.

## Lưu ý

- Kho mã công khai: không ghi tên nhân viên, khách hàng, giá, lương thật.
- Bảng xếp hạng chỉ lưu biệt danh, mã ngẫu nhiên và các con số tính điểm. Game chạy trên máy người chơi nên vẫn có thể gian lận; muốn trao thưởng thì cần xem lại điểm bằng tay.
- Xoá một dòng xấu: `DELETE FROM game_diem WHERE tuan = '...' AND ten = '...'` trong D1 của web.
