/* NÚT ĐỔI NỀN SÁNG / TỐI (cuối file: tự đóng menu cấp 2)
   Đây là đoạn JavaScript duy nhất của web. Xóa file này thì web vẫn chạy,
   chỉ mất chức năng đổi nền và tự đóng menu cấp 2.

   Cách hoạt động:
   1. Lần đầu vào web: theo chế độ sáng/tối của máy người xem.
   2. Bấm nút: đổi nền và ghi nhớ trong trình duyệt của người đó. */

const trang = document.documentElement;          // thẻ <html>

function docLuaChonCu() {
  try { return localStorage.getItem("nen"); }    // "sang", "toi" hoặc chưa có
  catch { return null; }                         // trình duyệt chặn ghi nhớ
}

function datNen(nen) {
  trang.dataset.nen = nen;                       // CSS đọc giá trị này ở mục 2
  const nut = document.querySelector(".nut-nen");
  if (nut) nut.textContent = nen === "toi" ? "Nền sáng" : "Nền tối";
}

const mayDangToi = matchMedia("(prefers-color-scheme: dark)").matches;
datNen(docLuaChonCu() || (mayDangToi ? "toi" : "sang"));

// Chờ trang tải xong mới có nút để gắn thao tác bấm
document.addEventListener("DOMContentLoaded", () => {
  datNen(trang.dataset.nen);
  document.querySelector(".nut-nen")?.addEventListener("click", () => {
    const nenMoi = trang.dataset.nen === "toi" ? "sang" : "toi";
    datNen(nenMoi);
    try { localStorage.setItem("nen", nenMoi); } catch {}
  });
});

// MENU CẤP 2: tự đóng khi bấm ra ngoài, chọn xong một mục, hoặc nhấn Esc
document.addEventListener("click", (e) => {
  document.querySelectorAll(".menu-con[open]").forEach((m) => {
    if (!m.contains(e.target) || e.target.closest("a")) m.open = false;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".menu-con[open]").forEach((m) => { m.open = false; m.querySelector("summary").focus(); });
});
