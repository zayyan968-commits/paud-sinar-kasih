import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  getSessionCookieFromRequest,
  validateSession,
  createSession,
  destroySession,
  createSessionCookieHeader,
  clearSessionCookieHeader,
  validateCsrf,
  recordActivity,
  DURASI_SESI_NORMAL_DETIK,
  DURASI_SESI_IMPERSONASI_DETIK,
} from "../../../lib/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);

  if (!cookie || !sesiKunci) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "TIDAK_TEROTENTIKASI",
        pesan: "Sesi tidak ditemukan atau belum login.",
      }),
      { status: 401, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  const session = await validateSession(db, cookie, sesiKunci);
  if (!session) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "SESI_KEDALUWARSA",
        pesan: "Sesi telah kedaluwarsa. Silakan masuk kembali.",
      }),
      { status: 401, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  let body: Record<string, any> = {};
  const contentType = request.headers.get("content-type") || "";
  const isFormSubmit =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  if (isFormSubmit) {
    const formData = await request.formData().catch(() => new FormData());
    body = Object.fromEntries(formData.entries());
  } else {
    body = await request.json().catch(() => ({}));
  }

  // 1. Validasi CSRF dan Origin
  const csrfCheck = await validateCsrf(request, session, body);
  if (!csrfCheck.valid) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "CSRF_DITOLAK",
        pesan: csrfCheck.alasan || "Permintaan ditolak karena kegagalan validasi CSRF atau Origin.",
      }),
      { status: 403, headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  const aksi = (body.aksi || "").trim();

  // -------------------------------------------------------------
  // AKSI: MULAI AMBIL ALIH AKUN
  // -------------------------------------------------------------
  if (aksi === "mulai") {
    // Hanya Superadmin yang tidak sedang dalam sesi impersonasi yang boleh memulai
    if (session.peran !== "superadmin" || session.data?.impersonator) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKSES_DITOLAK",
          pesan: "Hanya Superadmin yang berwenang mengambil alih akun.",
        }),
        { status: 403, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Pembatasan frekuensi (rate limit): maks 10x mulai per 10 menit
    try {
      const rlRow: any = await db
        .prepare(
          "SELECT COUNT(*) as total FROM log_aktivitas WHERE username = ? AND aksi = 'IMPERSONASI_MULAI' AND dibuat_pada >= datetime('now', '-10 minutes')"
        )
        .bind(session.username)
        .first();

      if (rlRow && Number(rlRow.total || 0) >= 10) {
        return new Response(
          JSON.stringify({
            ok: false,
            kode: "BATAS_PERCOBAAN_TERLAMPAUI",
            pesan: "Batas percobaan ambil alih akun tercapai (maksimal 10 kali per 10 menit). Silakan coba beberapa saat lagi.",
          }),
          { status: 429, headers: { "Content-Type": "application/json; charset=utf-8" } }
        );
      }
    } catch (err) {
      console.warn("[impersonasi] rate_limit_check_error:", err);
    }

    // Validasi alasan (wajib diisi, min 5 max 200 karakter)
    const alasanRaw = typeof body.alasan === "string" ? body.alasan.trim() : "";
    if (!alasanRaw || alasanRaw.length < 5) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "VALIDASI_GAGAL",
          pesan: "Alasan ambil alih wajib diisi minimal 5 karakter.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }
    if (alasanRaw.length > 200) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "VALIDASI_GAGAL",
          pesan: "Alasan ambil alih maksimal 200 karakter.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Sanitasi teks alasan
    const sanitasiAlasan = alasanRaw
      .replace(/[<>&"]/g, (c: string) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c] || c));

    // Validasi target_akun_id
    const targetId = Number(body.target_akun_id || body.akun_id);
    if (!targetId || isNaN(targetId)) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "VALIDASI_GAGAL",
          pesan: "ID akun target tidak valid.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Cegah ambil alih akun sendiri
    if (targetId === session.akun_id) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKSI_TIDAK_DIIZINKAN",
          pesan: "Tidak dapat mengambil alih akun sendiri.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Cari akun target di basis data
    let target: any = null;
    try {
      target = await db
        .prepare("SELECT id, username, nama_tampilan, peran, aktif FROM akun_admin WHERE id = ?")
        .bind(targetId)
        .first();
    } catch (err: any) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "KESALAHAN_SERVER",
          pesan: "Gagal memverifikasi akun target.",
        }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    if (!target) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKUN_TIDAK_DITEMUKAN",
          pesan: "Akun pengelola sekolah tidak ditemukan.",
        }),
        { status: 404, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    if (target.aktif !== 1) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKUN_NONAKTIF",
          pesan: "Akun target sedang dinonaktifkan sehingga tidak dapat diambil alih.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    if (target.peran !== "admin") {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "AKSI_TIDAK_DIIZINKAN",
          pesan: "Hanya akun dengan peran Admin Sekolah yang dapat diambil alih.",
        }),
        { status: 403, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Catat riwayat audit: IMPERSONASI_MULAI
    await recordActivity(
      db,
      session.username,
      session.peran,
      "IMPERSONASI_MULAI",
      `Mengambil alih akun ${target.username} (${target.nama_tampilan}). Alasan: ${sanitasiAlasan}`
    );

    // Buat data sesi baru atas nama admin target dengan penanda impersonator
    const mulaiIso = new Date().toISOString();
    const newSessionData = {
      akun_id: target.id,
      username: target.username,
      nama_tampilan: target.nama_tampilan,
      peran: "admin",
      impersonator: {
        akun_id: session.akun_id,
        username: session.username,
        nama_tampilan: session.nama_tampilan,
        mulai: mulaiIso,
        alasan: sanitasiAlasan,
      },
    };

    const newSession = await createSession(
      db,
      sesiKunci,
      newSessionData,
      DURASI_SESI_IMPERSONASI_DETIK
    );

    // Hapus sesi superadmin lama dari D1
    await destroySession(db, cookie, sesiKunci);

    const isHttps = request.url.startsWith("https:");
    const setCookieHeader = createSessionCookieHeader(
      newSession.signedCookie,
      isHttps,
      DURASI_SESI_IMPERSONASI_DETIK
    );

    if (isFormSubmit) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: "/admin",
          "Set-Cookie": setCookieHeader,
          "Cache-Control": "no-store",
        },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        pesan: `Berhasil mengambil alih akun ${target.nama_tampilan}.`,
        redirect: "/admin",
        csrfToken: newSession.csrfToken,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Set-Cookie": setCookieHeader,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // -------------------------------------------------------------
  // AKSI: AKHIRI AMBIL ALIH AKUN
  // -------------------------------------------------------------
  if (aksi === "akhir") {
    const impersonator = session.data?.impersonator || (locals as any)?.impersonator;

    if (!impersonator || !impersonator.akun_id) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "BUKAN_SESI_IMPERSONASI",
          pesan: "Tidak ada sesi ambil alih akun yang sedang aktif.",
        }),
        { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    // Validasi akun Superadmin asal masih ada, aktif, dan perannya superadmin
    let saRow: any = null;
    try {
      saRow = await db
        .prepare("SELECT id, username, nama_tampilan, peran, aktif FROM akun_admin WHERE id = ?")
        .bind(impersonator.akun_id)
        .first();
    } catch (err: any) {
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "KESALAHAN_SERVER",
          pesan: "Gagal memverifikasi akun Superadmin asal.",
        }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } }
      );
    }

    if (!saRow || saRow.aktif !== 1 || saRow.peran !== "superadmin") {
      // Akun Superadmin asal sudah tidak aktif/dihapus, bersihkan sesi
      await destroySession(db, cookie, sesiKunci);
      return new Response(
        JSON.stringify({
          ok: false,
          kode: "SUPERADMIN_TIDAK_VALID",
          pesan: "Akun Superadmin asal sudah tidak aktif atau tidak ditemukan.",
        }),
        {
          status: 403,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Set-Cookie": clearSessionCookieHeader(),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Catat log aktivitas: IMPERSONASI_AKHIR
    await recordActivity(
      db,
      saRow.username,
      saRow.peran,
      "IMPERSONASI_AKHIR",
      `Mengakhiri sesi ambil alih akun ${session.username} (${session.nama_tampilan})`
    );

    // Buat sesi superadmin baru (durasi normal 8 jam)
    const newSuperadminSession = await createSession(
      db,
      sesiKunci,
      {
        akun_id: saRow.id,
        username: saRow.username,
        nama_tampilan: saRow.nama_tampilan,
        peran: "superadmin",
      },
      DURASI_SESI_NORMAL_DETIK
    );

    // Hapus sesi impersonasi dari D1
    await destroySession(db, cookie, sesiKunci);

    const isHttps = request.url.startsWith("https:");
    const setCookieHeader = createSessionCookieHeader(
      newSuperadminSession.signedCookie,
      isHttps,
      DURASI_SESI_NORMAL_DETIK
    );

    if (isFormSubmit) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: "/admin/pengguna",
          "Set-Cookie": setCookieHeader,
          "Cache-Control": "no-store",
        },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        pesan: "Sesi ambil alih berhasil diakhiri. Kembali ke akun Superadmin.",
        redirect: "/admin/pengguna",
        csrfToken: newSuperadminSession.csrfToken,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Set-Cookie": setCookieHeader,
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return new Response(
    JSON.stringify({
      ok: false,
      kode: "AKSI_TIDAK_VALID",
      pesan: "Aksi tidak dikenali.",
    }),
    { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } }
  );
};
