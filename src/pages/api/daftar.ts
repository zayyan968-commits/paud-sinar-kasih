import type { APIRoute } from "astro";
import { handleDaftarRequest } from "../../utils/handler-daftar";
import { env } from "cloudflare:workers";

export const prerender = false;

export const ALL: APIRoute = async ({ request }) => {
  return handleDaftarRequest(request, env as any);
};
