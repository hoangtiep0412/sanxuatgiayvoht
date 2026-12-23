import type { ContentEntry, InferCollectionData } from "emdash";
import { ANH_CHIA_SE } from "../cau-hinh";
import baiWebCu from "../du-lieu/bai-web-cu.json";

export type Bai = ContentEntry<InferCollectionData<"posts">>;

/** Các ô thêm của bài viết, có thể chưa được tạo trong trang quản trị. */
interface OThem {
	mo_ta_the?: string | null;
	muc_luc?: string | null;
	doc_tiep?: string | null;
	phut_doc?: number | null;
}

/** Ô nào chưa có trong trang quản trị thì các bài chuyển từ web cũ lấy ở du-lieu/bai-web-cu.json. */
export function oThem(bai: Bai): OThem {
	const o = bai.data as unknown as OThem;
	const cu = (baiWebCu as Record<string, OThem>)[bai.id];
	return {
		mo_ta_the: o.mo_ta_the || cu?.mo_ta_the,
		muc_luc: o.muc_luc || cu?.muc_luc,
		doc_tiep: o.doc_tiep || cu?.doc_tiep,
		phut_doc: o.phut_doc || cu?.phut_doc,
	};
}

export const linkBai = (bai: Bai) => `/bai/${bai.id}`;

/** 2026-12-16 theo giờ Việt Nam, dùng cho thuộc tính datetime. */
export const ngayMay = (d: Date) =>
	new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);

/** 16/12/2026 theo giờ Việt Nam. */
export const ngayViet = (d: Date) => ngayMay(d).split("-").reverse().join("/");

/** Ảnh bìa: ảnh trong kho mã có `src`, ảnh tải lên từ trang quản trị có `storageKey`. */
export function anhBia(bai: Bai) {
	const anh = bai.data.featured_image as
		| { src?: string; id?: string; alt?: string; width?: number; height?: number; meta?: { storageKey?: string } }
		| undefined;
	if (!anh) return null;
	const khoa = anh.meta?.storageKey ?? anh.id;
	const src = anh.src || (khoa ? `/_emdash/api/media/file/${khoa}` : "");
	if (!src) return null;
	return { src, alt: anh.alt ?? "", width: anh.width ?? 1536, height: anh.height ?? 864 };
}

/** Ảnh chia sẻ: /hinh/bia/ten-bai.webp dùng /hinh/chia-se/ten-bai.jpg, còn lại dùng chính ảnh bìa. */
export function anhChiaSe(bai: Bai) {
	const src = anhBia(bai)?.src;
	if (!src) return ANH_CHIA_SE;
	return src.replace(/^\/hinh\/bia\/(.+)\.\w+$/, "/hinh/chia-se/$1.jpg");
}

/** Gom mọi đoạn chữ trong bài (đoạn văn, bảng, khung) để ước lượng thời gian đọc. */
function gomChu(nut: unknown): string {
	if (Array.isArray(nut)) return nut.map(gomChu).join(" ");
	if (!nut || typeof nut !== "object") return "";
	const o = nut as Record<string, unknown>;
	if (o._type === "span") return typeof o.text === "string" ? o.text : "";
	if (typeof o.html === "string") return o.html.replace(/<[^>]+>/g, " ");
	return Object.values(o).map(gomChu).join(" ");
}

export function phutDoc(bai: Bai) {
	const daGhi = oThem(bai).phut_doc;
	if (daGhi) return daGhi;
	const soChu = gomChu(bai.data.content).split(/\s+/).filter(Boolean).length;
	return Math.max(1, Math.round(soChu / 200));
}
