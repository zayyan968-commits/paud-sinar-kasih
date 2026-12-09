import { defineMiddleware } from "astro:middleware";
import { requestCache, getDb } from "./lib/konten";
import { env } from "cloudflare:workers";
import {
  isAuthConfigured,
  getAuthSecrets,
  getSessionCookieFromRequest,
  validateSession,
  destroySession,
  clearSessionCookieHeader,
} from "./lib/auth";

export const onRequest = defineMiddleware(async (context, next) => {
  // Simpan instance env Cloudflare Workers ke global context agar dapat diakses komponen
  (globalThis as any).__CF_ENV__ = env;

  const pathname = context.url.pathname;

  // Baca sesi jika ada cookie sesi di permintaan mana pun (termasuk halaman publik)
  const cookie = getSessionCookieFromRequest(context.request);
  let session = null;

  if (cookie) {
    try {
      const db = env?.DB || (await getDb());
      const { sesiKunci } = getAuthSecrets();
      session = await validateSession(db, cookie, sesiKunci || "");
      if (session) {
        // Deteksi sesi impersonasi (ambil alih akun)
        const impersonator = session.data?.impersonator || null;
        if (impersonator) {
          // Validasi integritas: pastikan Superadmin asli masih ada, aktif, dan perannya superadmin
          const saRow = await db
            .prepare("SELECT id, aktif, peran FROM akun_admin WHERE id = ?")
            .bind(impersonator.akun_id)
            .first();

          if (!saRow || saRow.aktif !== 1 || saRow.peran !== "superadmin") {
            // Sesi impersonasi batal karena akun Superadmin telah dinonaktifkan atau dihapus
            await destroySession(db, cookie, sesiKunci || "");
            session = null;
            context.locals.session = null;
            context.locals.admin = undefined as any;
            context.locals.impersonator = null;

            if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
              if (pathname.startsWith("/api/admin")) {
                return new Response(
                  JSON.stringify({
                    ok: false,
                    kode: "SESI_KEDALUWARSA",
                    pesan: "Sesi ambil alih dibatalkan karena akun Superadmin asal tidak lagi aktif.",
                  }),
                  {
                    status: 401,
                    headers: {
                      "Content-Type": "application/json; charset=utf-8",
                      "Set-Cookie": clearSessionCookieHeader(),
                    },
                  }
                );
              }
              const redirectRes = context.redirect("/admin/masuk");
              redirectRes.headers.set("Set-Cookie", clearSessionCookieHeader());
              return redirectRes;
            }
          } else {
            context.locals.impersonator = impersonator;
          }
        }

        if (session) {
          context.locals.session = session;
          context.locals.admin = {
            id: session.akun_id,
            username: session.username || "admin",
            nama_tampilan: session.nama_tampilan || "Pengelola Sekolah",
            peran: session.peran || "admin",
          };
        }
      }
    } catch {
      // Abaikan galat pembacaan sesi di rute publik
    }
  }

  // 1. Pemeriksaan Keamanan Akses Rute Admin di Middleware
  if (pathname.startsWith("/admin")) {
    const configured = isAuthConfigured();

    // Jika rahasia admin belum dikonfigurasi
    if (!configured) {
      return new Response(
        `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Layanan Belum Dikonfigurasi | PAUD Sinar Kasih</title>
</head>
<body style="font-family: system-ui, sans-serif; background: #FAF7F2; color: #0F172A; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px;">
  <div style="background: white; border: 1px solid #CBD5E1; border-radius: 12px; padding: 32px; max-width: 480px; text-align: center;">
    <h1 style="font-size: 20px; margin-bottom: 12px;">Layanan Belum Dikonfigurasi</h1>
    <p style="font-size: 15px; color: #475569; line-height: 1.6; margin: 0;">
      Layanan administrasi belum dikonfigurasi. Hubungi administrator sistem untuk mengatur variabel keamanan di server.
    </p>
  </div>
</body>
</html>`,
        {
          status: 503,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex, nofollow",
          },
        }
      );
    }

    if (pathname === "/admin/masuk") {
      // Jika sudah login dan membuka /admin/masuk, alihkan ke dashboard /admin
      if (session) {
        return context.redirect("/admin");
      }
    } else {
      // Halaman admin lainnya memerlukan sesi aktif
      if (!session) {
        return context.redirect("/admin/masuk");
      }

      // 1.b Proteksi Halaman Khusus Superadmin:
      // Pengguna dengan peran 'admin' biasa dialihkan ke /admin
      const isSuperadminRoute =
        pathname.startsWith("/admin/pengguna") ||
        pathname.startsWith("/admin/database") ||
        pathname.startsWith("/admin/log-aktivitas");

      if (isSuperadminRoute && session.peran !== "superadmin") {
        return context.redirect("/admin");
      }
    }
  }

  // 2. Proteksi Rute API Khusus Superadmin
  if (
    pathname.startsWith("/api/admin/pengguna") ||
    pathname.startsWith("/api/admin/database") ||
    pathname.startsWith("/api/admin/sampah")
  ) {
    if (!session || session.peran !== "superadmin") {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKSES_DITOLAK",
          pesan: "Aksi ini memerlukan hak akses Superadmin.",
        }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }
      );
    }
  }

  // 3. Proteksi Rute API Impersonasi (Ambil Alih Akun)
  if (pathname.startsWith("/api/admin/impersonasi")) {
    if (!session) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "TIDAK_TEROTENTIKASI",
          pesan: "Sesi tidak ditemukan atau telah berakhir.",
        }),
        {
          status: 401,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }
      );
    }
    if (session.peran !== "superadmin" && !context.locals.impersonator) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKSES_DITOLAK",
          pesan: "Aksi ini memerlukan hak akses Superadmin.",
        }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }
      );
    }
  }

  // 4. Proteksi Mutasi Profil Akun Saat Sesi Impersonasi Aktif
  if (
    context.locals.impersonator &&
    pathname.startsWith("/api/admin/profil-akun") &&
    context.request.method !== "GET"
  ) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "AKSES_DITOLAK",
        pesan: "Profil dan kredensial admin asli tidak dapat diubah selama sesi ambil alih akun.",
      }),
      {
        status: 403,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // Jalankan siklus permintaan di dalam AsyncLocalStorage requestCache
  return requestCache.run(new Map(), async () => {
    const store = requestCache.getStore();
    if (store && context.locals.impersonator) {
      store.set("IMPERSONATOR", context.locals.impersonator);
    }

    const response = await next();

    // Pasang header keamanan & privasi standar untuk semua respons server-rendered dan API
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (context.url.protocol === "https:") {
      response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }

    // Header keamanan khusus untuk rute admin vs publik
    if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
      response.headers.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self';"
      );
      response.headers.set("X-Frame-Options", "DENY");
    } else {
      response.headers.set("X-Frame-Options", "SAMEORIGIN");
    }

    // Pengecualian Cache-Control:
    // /media/* disimpan publik dan tak berubah (immutable) karena berkas ber-ID statis
    // Seluruh halaman konten dan API tetap no-store agar pembaruan D1 langsung tampil
    if (pathname.startsWith("/media/")) {
      response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
    } else {
      response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
    }

    return response;
  });
});
