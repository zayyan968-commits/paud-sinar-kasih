import { handleKontakRequest, type HandlerEnv } from "../../src/utils/handler-kontak";

/**
 * Cloudflare Pages Function untuk endpoint POST /api/kontak
 * Menerima formulir pesan/pertanyaan dari /kontak dan meneruskannya ke Resend API.
 */
export const onRequest: PagesFunction<HandlerEnv> = async (context) => {
  return handleKontakRequest(context.request, context.env);
};
