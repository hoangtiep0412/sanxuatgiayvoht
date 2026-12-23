/** Tạo id và mục lục từ các tiêu đề h2 trong bài. */
type Khoi = { _type: string; _key?: string; style?: string; children?: { text?: string }[]; [k: string]: unknown };

export const NGUON = "nguồn tham khảo";

export function chuCua(khoi: Khoi): string {
	return (khoi.children ?? []).map((c) => c.text ?? "").join("").replace(/\s+/g, " ").trim();
}

function boDau(chu: string): string {
	return (
		chu
			.toLowerCase()
			.replace(/đ/g, "d")
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "muc"
	);
}

/**
 * `tuyChon` là ô "Mục lục" của bài (không bắt buộc), mỗi dòng một mục:
 *   Tiêu đề h2 | id | chữ ngắn trong mục lục
 * Tiêu đề nào không có trong ô này thì id và chữ được tự sinh.
 */
export function taoMucLuc(tieuDe: string[], tuyChon?: string | null) {
	const rieng = new Map<string, { id?: string; chu?: string }>();
	for (const dong of (tuyChon ?? "").split("\n")) {
		const [h2, id, chu] = dong.split("|").map((x) => x.trim());
		if (h2) rieng.set(h2, { id, chu });
	}
	const daDung = new Set<string>();
	return tieuDe.map((h2) => {
		const r = rieng.get(h2);
		const goc = r?.id || boDau(h2);
		let id = goc;
		for (let i = 2; daDung.has(id); i++) id = `${goc}-${i}`;
		daDung.add(id);
		return { id, chu: r?.chu || h2 };
	});
}

/** Tách bài thành phần chính và phần "Nguồn tham khảo" ở cuối, gắn sẵn id cho h2. */
export function tachBai(noiDung: Khoi[] | null | undefined, tuyChon?: string | null) {
	const khoi = (noiDung ?? []).map((k) => ({ ...k }));
	const laH2 = (k: Khoi) => k._type === "block" && k.style === "h2" && chuCua(k) !== "";
	const cat = khoi.findIndex((k) => laH2(k) && chuCua(k).toLowerCase() === NGUON);
	const than = cat < 0 ? khoi : khoi.slice(0, cat);
	const nguon = cat < 0 ? [] : khoi.slice(cat);
	const h2 = than.filter(laH2);
	const mucLuc = taoMucLuc(h2.map(chuCua), tuyChon);
	h2.forEach((k, i) => (k.idTieuDe = mucLuc[i].id));
	return { than, nguon, mucLuc };
}
