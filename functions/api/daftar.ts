import { handleDaftarRequest, type HandlerEnv } from "../../src/utils/handler-daftar";

/**
 * Cloudflare Pages Function untuk endpoint POST /api/daftar
 */
export const onRequest: PagesFunction<HandlerEnv> = async (context) => {
  return handleDaftarRequest(context.request, context.env);
};
