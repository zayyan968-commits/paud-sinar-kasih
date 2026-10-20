import type { APIRoute } from "astro";
import { handleKontakRequest } from "../../utils/handler-kontak";
import { env } from "cloudflare:workers";

export const prerender = false;

export const ALL: APIRoute = async ({ request }) => {
  return handleKontakRequest(request, env as any);
};
