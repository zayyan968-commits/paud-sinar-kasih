import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  verifyAdminPassword,
  verifyPassword,
  hashVisitor,
  checkRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  createSession,
  createSessionCookieHeader,
  recordActivity,
  ensureDefaultAdminAccounts,
} from "../../../lib/auth";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export const POST: APIRoute = async (context) => {
  const { request } = context;

  // 1. Verifikasi kelengkapan konfigurasi admin (503 jika belum diatur)
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "LAYANAN_TIDAK_SIAP",
        pesan: "Layanan administrasi belum dikonfigurasi. Hubungi administrator sistem.",
      }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const { adminRahasia, sesiKunci } = getAuthSecrets();
  const db = await getDb();

  // Pastikan akun bawaan (superadmin & admin) tersedia
  await ensureDefaultAdminAccounts(db);

  // 2. Dapatkan IP dan hash pengunjung (tanpa menyimpan IP mentah)
  let clientIp = "";
  try {
    clientIp = context.clientAddress || "";
  } catch {}

  // Di produksi (domain publik), SELALU prioritaskan cf-connecting-ip dari Cloudflare edge (anti IP spoofing).
  // Di lingkungan lokal (localhost/127.0.0.1), izinkan x-forwarded-for agar skrip uji lokal dapat mensimulasikan IP berbeda.
  const isLocalReq =
    new URL(request.url).hostname === "localhost" ||
    new URL(request.url).hostname === "127.0.0.1";
  const ip = isLocalReq
    ? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      clientIp ||
      "127.0.0.1"
    : request.headers.get("cf-connecting-ip")?.trim() ||
      clientIp ||
      "127.0.0.1";

  const pengunjungHash = await hashVisitor(ip, sesiKunci!);

  // 3. Periksa pembatasan laju percobaan (rate limiting & DoS delay)
  const rateLimit = await checkRateLimit(db, pengunjungHash);
  if (rateLimit.delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, Math.min(rateLimit.delayMs, 8000)));
  }

  // Pesan galat seragam untuk mencegah enumerasi
  const PESAN_GAGAL_SERAGAM = {
    ok: false,
    kode: "LOGIN_DITOLAK",
    pesan: "Username atau kata sandi salah, atau akun sedang dinonaktifkan.",
  };

  if (!rateLimit.allowed) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "BATAS_PERCOBAAN_TERLAMPAUI",
        pesan:
          rateLimit.pesan ||
          "Akses dibatasi sementara karena beberapa percobaan login gagal. Silakan tunggu beberapa saat.",
      }),
      {
        status: 401,
        headers: SECURITY_HEADERS,
      }
    );
  }

  // 4. Baca username dan kata sandi dari body (JSON atau form)
  let usernameInput = "";
  let passwordInput = "";
  const contentType = request.headers.get("content-type") || "";

  try {
    if (contentType.includes("application/json")) {
      const body = await request.json();
      usernameInput = typeof body.username === "string" ? body.username.trim() : "";
      passwordInput =
        typeof body.kataSandi === "string"
          ? body.kataSandi.trim()
          : typeof body.password === "string"
          ? body.password.trim()
          : "";
    } else if (contentType.includes("form")) {
      const formData = await request.formData();
      usernameInput = ((formData.get("username") as string) || "").trim();
      passwordInput =
        ((formData.get("kataSandi") as string) || (formData.get("password") as string) || "").trim();
    }
  } catch {
    await recordFailedLogin(db, pengunjungHash);
    return new Response(JSON.stringify(PESAN_GAGAL_SERAGAM), {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  if (!passwordInput) {
    await recordFailedLogin(db, pengunjungHash);
    return new Response(JSON.stringify(PESAN_GAGAL_SERAGAM), {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  // 5. Verifikasi Kredensial Multi-Akun (RBAC) & Kompatibilitas Mundur
  let matchedUser: {
    id: number;
    username: string;
    nama_tampilan: string;
    peran: "admin" | "superadmin";
  } | null = null;

  if (usernameInput) {
    // 5.a Login dengan Username Spesifik — murni dari tabel akun_admin (tanpa hardcoded backdoor)
    try {
      const userRow = await db
        .prepare(
          "SELECT id, username, nama_tampilan, peran, sandi_hash, aktif FROM akun_admin WHERE username = ? COLLATE NOCASE"
        )
        .bind(usernameInput)
        .first();

      if (userRow && Number(userRow.aktif) === 1 && userRow.sandi_hash) {
        const isValid = await verifyPassword(passwordInput, userRow.sandi_hash);
        if (isValid) {
          matchedUser = {
            id: Number(userRow.id),
            username: String(userRow.username),
            nama_tampilan: String(userRow.nama_tampilan),
            peran: userRow.peran === "superadmin" ? "superadmin" : "admin",
          };
        }
      }
    } catch (err) {
      console.warn("[masuk] db_user_query_error:", err);
    }
  } else {
    // 5.b Kompatibilitas Mundur: Login hanya dengan ADMIN_RAHASIA dari env (tanpa hardcoded password)
    if (adminRahasia && (await verifyAdminPassword(passwordInput, adminRahasia))) {
      try {
        const adminRow = await db
          .prepare("SELECT id, username, nama_tampilan, peran, aktif FROM akun_admin WHERE username = 'admin' LIMIT 1")
          .first();
        if (!adminRow || Number(adminRow.aktif) === 1) {
          matchedUser = {
            id: adminRow ? Number(adminRow.id) : 2,
            username: adminRow ? String(adminRow.username) : "admin",
            nama_tampilan: adminRow ? String(adminRow.nama_tampilan) : "Admin Pengelola Sekolah",
            peran: "admin",
          };
        }
      } catch {
        matchedUser = {
          id: 2,
          username: "admin",
          nama_tampilan: "Admin Pengelola Sekolah",
          peran: "admin",
        };
      }
    }
  }

  // Jika tidak ada akun yang cocok
  if (!matchedUser) {
    await recordFailedLogin(db, pengunjungHash);
    return new Response(JSON.stringify(PESAN_GAGAL_SERAGAM), {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  // 6. Login sukses:
  // - Bersihkan riwayat kegagalan rate limit
  await clearFailedLogins(db, pengunjungHash);

  // - Perbarui login_terakhir di akun_admin
  try {
    await db
      .prepare("UPDATE akun_admin SET login_terakhir = datetime('now') WHERE id = ?")
      .bind(matchedUser.id)
      .run();
  } catch {}

  // - Catat audit ke log_aktivitas
  await recordActivity(
    db,
    matchedUser.username,
    matchedUser.peran,
    "Login Sistem",
    `Berhasil masuk ke Dashboard Admin sebagai ${matchedUser.peran}`
  );

  // - Buat sesi di D1
  const session = await createSession(db, sesiKunci!, {
    akun_id: matchedUser.id,
    username: matchedUser.username,
    nama_tampilan: matchedUser.nama_tampilan,
    peran: matchedUser.peran,
    loginAt: new Date().toISOString(),
  });

  const isHttps = new URL(request.url).protocol === "https:";
  const cookieHeader = createSessionCookieHeader(session.signedCookie, isHttps);

  return new Response(
    JSON.stringify({
      ok: true,
      pesan: "Login berhasil.",
      csrfToken: session.csrfToken,
      peran: matchedUser.peran,
      user: {
        username: matchedUser.username,
        nama_tampilan: matchedUser.nama_tampilan,
        peran: matchedUser.peran,
      },
      redirect: matchedUser.peran === "superadmin" ? "/admin/pengguna" : "/admin",
    }),
    {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        "Set-Cookie": cookieHeader,
      },
    }
  );
};
