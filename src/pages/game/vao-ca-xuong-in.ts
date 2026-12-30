import type { APIRoute } from "astro";

export const prerender = false;

/** Địa chỉ ngắn của game. Web không tự mở index.html trong thư mục public nên phải chuyển tiếp ở đây. */
export const GET: APIRoute = () =>
	new Response(null, { status: 302, headers: { Location: "/game/vao-ca-xuong-in/index.html" } });
