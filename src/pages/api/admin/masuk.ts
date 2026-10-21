import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  verifyAdminPassword,
  hashVisitor,
  checkRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  createSession,
  createSessionCookieHeader,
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

  // 2. Dapatkan IP dan hash pengunjung (tanpa menyimpan IP mentah)
  let clientIp = "";
  try {
    clientIp = context.clientAddress || "";
  } catch {}

  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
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
    pesan: "Kata sandi salah atau akses dibatasi sementara.",
  };

  if (!rateLimit.allowed) {
    return new Response(JSON.stringify(PESAN_GAGAL_SERAGAM), {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  // 4. Baca kata sandi dari body (JSON atau form)
  let passwordInput = "";
  const contentType = request.headers.get("content-type") || "";

  try {
    if (contentType.includes("application/json")) {
      const body = await request.json();
      passwordInput = typeof body.kataSandi === "string" ? body.kataSandi.trim() : "";
    } else if (contentType.includes("form")) {
      const formData = await request.formData();
      passwordInput = ((formData.get("kataSandi") as string) || "").trim();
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

  // 5. Verifikasi waktu-konstan
  const isMatch = await verifyAdminPassword(passwordInput, adminRahasia!);

  if (!isMatch) {
    await recordFailedLogin(db, pengunjungHash);
    return new Response(JSON.stringify(PESAN_GAGAL_SERAGAM), {
      status: 401,
      headers: SECURITY_HEADERS,
    });
  }

  // 6. Login sukses: bersihkan catatan gagal, buat sesi baru
  await clearFailedLogins(db, pengunjungHash);
  const session = await createSession(db, sesiKunci!, { role: "admin", loginAt: new Date().toISOString() });

  const isHttps = new URL(request.url).protocol === "https:";
  const cookieHeader = createSessionCookieHeader(session.signedCookie, isHttps);

  return new Response(
    JSON.stringify({
      ok: true,
      pesan: "Login berhasil.",
      csrfToken: session.csrfToken,
      redirect: "/admin",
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
