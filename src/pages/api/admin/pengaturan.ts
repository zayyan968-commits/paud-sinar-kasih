import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  getSessionCookieFromRequest,
  validateSession,
  validateCsrf,
  recordActivity,
} from "../../../lib/auth";
import {
  getPengaturanPendaftaran,
  savePengaturanPendaftaran,
} from "../../../lib/pendaftar";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

/**
 * GET: Mengambil pengaturan pendaftaran saat ini
 */
export const GET: APIRoute = async ({ request, locals }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci || "");

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  const pengaturan = await getPengaturanPendaftaran(db);

  return new Response(JSON.stringify({ ok: true, data: pengaturan }), {
    status: 200,
    headers: SECURITY_HEADERS,
  });
};

/**
 * POST: Memperbarui pengaturan pendaftaran
 */
export const POST: APIRoute = async ({ request, locals }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci || "");

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, kode: "JSON_TIDAK_VALID", pesan: "Format JSON tidak valid." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Validasi CSRF
  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const result = await savePengaturanPendaftaran(db, body);
  if (!result.ok) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "VALIDASI_GAGAL",
        pesan: "Data pengaturan tidak valid.",
        galat: result.galat,
      }),
      { status: 422, headers: SECURITY_HEADERS }
    );
  }

  const adminUser = (locals as any)?.admin || (session?.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  await recordActivity(
    db,
    adminUser?.username || "admin",
    adminUser?.peran || "admin",
    "Ubah Pengaturan Pendaftaran",
    `Status pendaftaran: ${body.pendaftaran_buka === "ya" ? "Dibuka" : "Ditutup"}`
  );

  return new Response(
    JSON.stringify({ ok: true, pesan: "Pengaturan pendaftaran berhasil disimpan." }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};
