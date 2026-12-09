import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../lib/db";
import {
  getSessionCookie,
  validateSession,
  validateCsrf,
  verifyPassword,
  hashPassword,
  recordActivity,
  revokeUserSessions,
} from "../../../lib/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const cookieHeader = request.headers.get("Cookie");
  const token = getSessionCookie(cookieHeader);
  const db = await resolveDb(locals);

  if (!token) {
    return new Response(JSON.stringify({ error: "Sesi tidak ditemukan" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const session = await validateSession(db, token);
  if (!session) {
    return new Response(JSON.stringify({ error: "Sesi tidak valid atau telah kedaluwarsa" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawSessionData = (locals as any)?.admin || (session.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  const currentUsername = rawSessionData?.username || "admin";
  const currentRole = rawSessionData?.peran || "admin";

  // Tolak perubahan profil jika sedang dalam sesi impersonasi
  const isImpersonating = Boolean(
    (locals as any)?.impersonator ||
    session.data?.impersonator ||
    (typeof session.data === "string" && session.data.includes('"impersonator"'))
  );

  if (isImpersonating) {
    return new Response(
      JSON.stringify({
        error: "Profil dan kredensial admin asli tidak dapat diubah selama sesi ambil alih akun.",
      }),
      {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Format permintaan tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { namaTampilan, sandiLama, sandiBaru, konfirmasiSandi } = body;

  if (!isD1Available(db)) {
    return new Response(
      JSON.stringify({ error: "Basis data D1 belum terhubung" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    // 1. Ambil data akun saat ini dari tabel akun_admin
    const userRow: any = await db
      .prepare("SELECT * FROM akun_admin WHERE username = ? LIMIT 1")
      .bind(currentUsername)
      .first();

    if (!userRow) {
      return new Response(JSON.stringify({ error: "Akun pengguna tidak ditemukan di basis data" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    let updatedNama = userRow.nama_tampilan;

    // 2. Pembaruan Nama Tampilan jika ada
    if (typeof namaTampilan === "string" && namaTampilan.trim().length > 0) {
      const trimmed = namaTampilan.trim();
      if (trimmed.length > 50) {
        return new Response(JSON.stringify({ error: "Nama tampilan maksimal 50 karakter" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      updatedNama = trimmed;
      await db
        .prepare("UPDATE akun_admin SET nama_tampilan = ?, diperbarui_pada = datetime('now') WHERE id = ?")
        .bind(updatedNama, userRow.id)
        .run();

      await recordActivity(
        db,
        currentUsername,
        currentRole,
        "Ubah Nama Tampilan",
        `Mengubah nama tampilan menjadi "${updatedNama}"`
      );
    }

    // 3. Pembaruan Kata Sandi jika diisi
    if (sandiBaru || sandiLama) {
      if (!sandiLama) {
        return new Response(JSON.stringify({ error: "Kata sandi saat ini harus diisi" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (!sandiBaru || sandiBaru.length < 8) {
        return new Response(JSON.stringify({ error: "Kata sandi baru minimal 8 karakter" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (sandiBaru !== konfirmasiSandi) {
        return new Response(JSON.stringify({ error: "Konfirmasi kata sandi baru tidak cocok" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Verifikasi kata sandi lama
      const isOldValid = await verifyPassword(sandiLama, userRow.sandi_hash);
      if (!isOldValid) {
        return new Response(JSON.stringify({ error: "Kata sandi saat ini salah" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const newHash = await hashPassword(sandiBaru);
      await db
        .prepare("UPDATE akun_admin SET sandi_hash = ?, diperbarui_pada = datetime('now') WHERE id = ?")
        .bind(newHash, userRow.id)
        .run();

      // Cabut seluruh sesi lain milik akun ini agar perangkat lain wajib login ulang
      await revokeUserSessions(db, Number(userRow.id), session.id);

      await recordActivity(
        db,
        currentUsername,
        currentRole,
        "Ubah Kata Sandi",
        "Pengguna berhasil memperbarui kata sandi pribadinya"
      );
    }

    // Perbarui data sesi di database jika nama berubah
    const updatedSessionData = JSON.stringify({
      akun_id: userRow.id,
      username: currentUsername,
      nama_tampilan: updatedNama,
      peran: currentRole,
    });

    try {
      await db
        .prepare("UPDATE sesi SET data = ? WHERE id = ?")
        .bind(updatedSessionData, session.id)
        .run();
    } catch {
      // Abaikan jika pembaruan sesi json gagal
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Profil akun dan kata sandi berhasil diperbarui",
        namaTampilan: updatedNama,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[profil-akun] POST error:", err);
    return new Response(
      JSON.stringify({ error: "Gagal memperbarui profil" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
