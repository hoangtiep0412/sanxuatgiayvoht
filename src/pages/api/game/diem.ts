/**
 * BẢNG XẾP HẠNG CUỘC THI TUẦN của game "Vào ca xưởng in".
 * GET  /api/game/diem        -> 20 người đứng đầu tuần này
 * POST /api/game/diem        -> nộp điểm, giữ điểm cao nhất của mỗi máy trong tuần
 *
 * Chỉ lưu biệt danh, mã ngẫu nhiên của trình duyệt và các con số tính điểm. Không lưu địa chỉ IP.
 * Điểm được máy chủ tính lại từ các con số, nhưng game chạy trên máy người chơi nên người rành kỹ thuật vẫn gian lận được:
 * dùng để vui, đừng dùng để trao thưởng lớn.
 */
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

export const prerender = false;

const SO_HANG = 20;
const TOI_DA_MOT_TUAN = 5000;
const NGUON_CHO_PHEP = ["https://sanxuatgiayvoht.pages.dev"];
/** So nguyên dấu, để không chặn nhầm tên lành như "Các Bạn" hay "Bưởi". */
const TU_CAM = /(^|[ ._-])(địt|đụ|lồn|cặc|buồi|đéo|đĩ|đm|dm|đmm|vcl|clm)($|[ ._-])/iu;

const db = () => (env as unknown as { DB: D1Database }).DB;

let daTao: Promise<unknown> | null = null;
const taoBang = () =>
	(daTao ??= db()
		.prepare(
			"CREATE TABLE IF NOT EXISTS game_diem (tuan TEXT NOT NULL, ma TEXT NOT NULL, ten TEXT NOT NULL, diem INTEGER NOT NULL, thu INTEGER NOT NULL, dung INTEGER NOT NULL, tre INTEGER NOT NULL, uy INTEGER NOT NULL, luc TEXT NOT NULL, PRIMARY KEY (tuan, ma))",
		)
		.run()
		.catch((e) => {
			daTao = null;
			throw e;
		}));

/** Mã tuần theo giờ Việt Nam, ví dụ 2026-W53. Phải khớp hàm tuanNay() trong game. */
function tuanNay(bayGio = Date.now()) {
	const d = new Date(bayGio + 7 * 36e5);
	const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
	t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
	const tuan = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
	return `${t.getUTCFullYear()}-W${String(tuan).padStart(2, "0")}`;
}

function tra(request: Request, data: unknown, status = 200) {
	const h = new Headers({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", Vary: "Origin" });
	const nguon = request.headers.get("Origin");
	if (nguon && NGUON_CHO_PHEP.includes(nguon)) {
		h.set("Access-Control-Allow-Origin", nguon);
		h.set("Access-Control-Allow-Headers", "Content-Type");
		h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
	}
	return new Response(status === 204 ? null : JSON.stringify(data), { status, headers: h });
}

type Hang = { ten: string; diem: number; dung: number; ma: string };

async function bangTuan(tuan: string, ma = "") {
	const { results } = await db()
		.prepare("SELECT ten, diem, dung, ma FROM game_diem WHERE tuan = ? ORDER BY diem DESC, luc ASC LIMIT ?")
		.bind(tuan, SO_HANG)
		.all<Hang>();
	return { tuan, hang: results.map(({ ma: m, ...h }) => ({ ...h, toi: !!ma && m === ma })) };
}

export const OPTIONS: APIRoute = ({ request }) => tra(request, null, 204);

export const GET: APIRoute = async ({ request }) => {
	try {
		await taoBang();
		return tra(request, await bangTuan(tuanNay()));
	} catch {
		return tra(request, { loi: "Bảng xếp hạng đang bận, thử lại sau." }, 503);
	}
};

export const POST: APIRoute = async ({ request }) => {
	const loi = (chu: string, status = 400) => tra(request, { loi: chu }, status);
	const chu = await request.text();
	if (chu.length > 1000) return loi("Dữ liệu quá dài.");
	let d: Record<string, unknown>;
	try {
		d = JSON.parse(chu);
	} catch {
		return loi("Dữ liệu không đúng.");
	}
	if (!d || typeof d !== "object") return loi("Dữ liệu không đúng.");

	const ten = String(d.ten ?? "").normalize("NFC").replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 20);
	if (ten.length < 2) return loi("Tên cần ít nhất 2 chữ.");
	if (ten.replace(/\D/g, "").length >= 6) return loi("Đừng ghi số điện thoại vào tên.");
	if (TU_CAM.test(ten) || /www|http|\.(com|vn|net)/i.test(ten)) return loi("Chọn tên khác giúp nhé.");

	const ma = String(d.ma ?? "");
	if (!/^[\w-]{8,36}$/.test(ma)) return loi("Dữ liệu không đúng.");
	const tuan = tuanNay();
	if (d.tuan !== tuan) return loi("Tuần thi này đã khép lại, vào thi lượt mới nhé.");

	const so = [d.thu, d.dung, d.tre, d.uy].map(Number);
	const TRAN = [1500, 60, 60, 100];
	if (so.some((n, i) => !Number.isInteger(n) || n < 0 || n > TRAN[i])) return loi("Điểm không hợp lệ.");
	const [thu, dung, tre, uy] = so;
	const diem = Math.max(0, thu + dung * 20 - tre * 30 + uy * 2);

	try {
		await taoBang();
		const dem = await db().prepare("SELECT COUNT(*) AS n FROM game_diem WHERE tuan = ?").bind(tuan).first<{ n: number }>();
		const daCo = await db().prepare("SELECT 1 AS x FROM game_diem WHERE tuan = ? AND ma = ?").bind(tuan, ma).first();
		if (!daCo && (dem?.n ?? 0) >= TOI_DA_MOT_TUAN) return loi("Bảng tuần này đã đầy.", 429);
		await db()
			.prepare(
				"INSERT INTO game_diem (tuan, ma, ten, diem, thu, dung, tre, uy, luc) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT (tuan, ma) DO UPDATE SET ten = excluded.ten, diem = excluded.diem, thu = excluded.thu, dung = excluded.dung, tre = excluded.tre, uy = excluded.uy, luc = excluded.luc WHERE excluded.diem > game_diem.diem",
			)
			.bind(tuan, ma, ten, diem, thu, dung, tre, uy, new Date().toISOString())
			.run();
		const hang = await db()
			.prepare("SELECT 1 + COUNT(*) AS n FROM game_diem WHERE tuan = ?1 AND diem > (SELECT diem FROM game_diem WHERE tuan = ?1 AND ma = ?2)")
			.bind(tuan, ma)
			.first<{ n: number }>();
		return tra(request, { ...(await bangTuan(tuan, ma)), bac: hang?.n ?? null });
	} catch {
		return tra(request, { loi: "Chưa lưu được điểm, bấm nộp lại giúp." }, 503);
	}
};
