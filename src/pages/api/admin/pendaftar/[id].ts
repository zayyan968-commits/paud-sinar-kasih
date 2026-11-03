import type { APIRoute } from "astro";
import { getDb } from "../../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  getSessionCookieFromRequest,
  validateSession,
  validateCsrf,
  recordActivity,
} from "../../../../lib/auth";
import { simpanKeArsip } from "../../../../lib/sampah";
import {
  getPendaftarById,
  updatePendaftarAdmin,
  deletePendaftar,
} from "../../../../lib/pendaftar";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

/**
 * GET: Mengambil detail pendaftar berdasarkan ID
 */
export const GET: APIRoute = async ({ params, request, locals }) => {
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

  const id = params.id;
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_TIDAK_VALID", pesan: "ID pendaftar wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const item = await getPendaftarById(db, id);
  if (!item) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_DITEMUKAN", pesan: "Data pendaftar tidak ditemukan." }),
      { status: 404, headers: SECURITY_HEADERS }
    );
  }

  return new Response(JSON.stringify({ ok: true, item }), {
    status: 200,
    headers: SECURITY_HEADERS,
  });
};

/**
 * PATCH: Memperbarui status atau catatan admin
 */
export const PATCH: APIRoute = async ({ params, request, locals }) => {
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

  const id = params.id;
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_TIDAK_VALID", pesan: "ID pendaftar wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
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

  const existing = await getPendaftarById(db, id);
  if (!existing) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_DITEMUKAN", pesan: "Data pendaftar tidak ditemukan." }),
      { status: 404, headers: SECURITY_HEADERS }
    );
  }

  const updateRes = await updatePendaftarAdmin(
    db,
    id,
    {
      status: body.status,
      catatan_admin: body.catatan_admin,
    },
    session.username || "admin"
  );

  if (!updateRes.ok) {
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_SIMPAN", pesan: updateRes.pesan }),
      { status: 422, headers: SECURITY_HEADERS }
    );
  }

  return new Response(
    JSON.stringify({ ok: true, pesan: updateRes.pesan || "Data pendaftar berhasil diperbarui." }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};

/**
 * POST: Mendukung pembaruan status atau simulasi aksi form
 */
export const POST: APIRoute = async (context) => {
  return PATCH(context);
};

/**
 * DELETE: Menghapus pendaftar secara permanen
 */
export const DELETE: APIRoute = async ({ params, request, locals }) => {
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

  const id = params.id;
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_TIDAK_VALID", pesan: "ID pendaftar wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Cek CSRF
  let body: any = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text);
    }
  } catch {
    // Abaikan jika tidak ada badan JSON pada permintaan DELETE
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const existing = await getPendaftarById(db, id);
  if (!existing) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_DITEMUKAN", pesan: "Data pendaftar tidak ditemukan." }),
      { status: 404, headers: SECURITY_HEADERS }
    );
  }

  const adminUser = (locals as any)?.admin || (session?.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);

  // Simpan data ke arsip pemulihan sebelum dihapus (retensi 7 hari)
  await simpanKeArsip(db, {
    tabelAsal: "pendaftar",
    idDataAsal: id,
    tipe: "pendaftar",
    judulRingkas: existing.nama_anak ? `${existing.nama_anak} (Ortu: ${existing.nama_orang_tua || "-"})` : id,
    payload: existing,
    dihapusOleh: adminUser?.username || "admin",
  });

  const deleted = await deletePendaftar(db, id);
  if (!deleted) {
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_HAPUS", pesan: "Gagal menghapus data pendaftar dari D1." }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  await recordActivity(
    db,
    adminUser?.username || "admin",
    adminUser?.peran || "admin",
    "Hapus Pendaftar",
    `Menghapus data pendaftar "${existing.nama_anak}" (tersimpan di arsip retensi 7 hari)`
  );

  return new Response(
    JSON.stringify({ ok: true, pesan: "Data pendaftar berhasil dihapus (tersimpan di arsip 7 hari)." }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};
