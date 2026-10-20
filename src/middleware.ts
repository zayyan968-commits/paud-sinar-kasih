import { defineMiddleware } from "astro:middleware";
import { requestCache } from "./lib/konten";
import { env } from "cloudflare:workers";

export const onRequest = defineMiddleware(async (context, next) => {
  // Simpan instance env Cloudflare Workers ke global context agar dapat diakses komponen
  (globalThis as any).__CF_ENV__ = env;

  // Jalankan siklus permintaan di dalam AsyncLocalStorage requestCache
  return requestCache.run(new Map(), async () => {
    const response = await next();

    // Pasang header keamanan & privasi standar untuk semua respons server-rendered dan API
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

    // Pastikan halaman konten server-rendered tidak di-cache oleh browser/perantara
    // agar setiap pembaruan D1 langsung tampil tanpa menunggu masa kedaluwarsa
    if (!response.headers.has("Cache-Control")) {
      response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    }

    return response;
  });
});
