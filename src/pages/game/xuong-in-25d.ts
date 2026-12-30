import type { APIRoute } from "astro";

export const prerender = false;

/** Địa chỉ ngắn của game 2.5D. Web không tự mở index.html trong thư mục public nên chuyển tiếp tại đây. */
export const GET: APIRoute = () =>
	new Response(null, { status: 302, headers: { Location: "/game/xuong-in-25d/index.html" } });
