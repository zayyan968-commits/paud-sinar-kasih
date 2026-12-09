import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../lib/db";
import {
  getSessionCookie,
  validateSession,
  validateCsrf,
  hashPassword,
  recordActivity,
  revokeUserSessions,
} from "../../../lib/auth";

export const prerender = false;

// Helper verifikasi sesi superadmin
async function checkSuperadmin(request: Request, locals: App.Locals) {
  const cookieHeader = request.headers.get("Cookie");
  const token = getSessionCookie(cookieHeader);
  const db = await resolveDb(locals);

  if (!token) return { ok: false, status: 401, error: "Sesi tidak ditemukan" };

  const session = await validateSession(db, token);
  if (!session) return { ok: false, status: 401, error: "Sesi tidak valid" };

  const admin = (locals as any)?.admin || (session.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  if (!admin || admin.peran !== "superadmin") {
    return { ok: false, status: 403, error: "Hanya Superadmin yang berhak mengakses fitur ini" };
  }

  return { ok: true, db, admin, token, session };
}

// GET: Ambil daftar seluruh akun admin
export const GET: APIRoute = async ({ request, locals }) => {
  const auth = await checkSuperadmin(request, locals);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { db } = auth;
  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const rows = await db
      .prepare(
        "SELECT id, username, nama_tampilan, peran, aktif, login_terakhir, dibuat_pada, diperbarui_pada FROM akun_admin ORDER BY id ASC"
      )
      .all();

    return new Response(JSON.stringify({ success: true, akun: rows.results || [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("[pengguna] GET error:", err);
    return new Response(JSON.stringify({ error: "Gagal mengambil data akun" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

// POST: Buat akun admin baru
export const POST: APIRoute = async ({ request, locals }) => {
  const auth = await checkSuperadmin(request, locals);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { db, admin } = auth;
  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Format data tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, auth.session!, body);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { username, namaTampilan, peran, kataSandi } = body;

  if (!username || !namaTampilan || !kataSandi) {
    return new Response(JSON.stringify({ error: "Username, Nama Tampilan, dan Kata Sandi wajib diisi" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const trimmedUsername = String(username).trim().toLowerCase();
  if (!/^[a-z0-9_-]{3,30}$/.test(trimmedUsername)) {
    return new Response(
      JSON.stringify({ error: "Username hanya boleh huruf kecil, angka, garis bawah, dan tanda minus (3-30 karakter)" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (String(kataSandi).length < 8) {
    return new Response(JSON.stringify({ error: "Kata sandi minimal 8 karakter" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const roleValue = peran === "superadmin" ? "superadmin" : "admin";

  try {
    // Cek duplikasi username
    const existing = await db
      .prepare("SELECT id FROM akun_admin WHERE username = ? LIMIT 1")
      .bind(trimmedUsername)
      .first();

    if (existing) {
      return new Response(JSON.stringify({ error: `Username "${trimmedUsername}" sudah digunakan.` }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }

    const hashed = await hashPassword(kataSandi);
    const result = await db
      .prepare(
        "INSERT INTO akun_admin (username, nama_tampilan, peran, sandi_hash, aktif, dibuat_pada, diperbarui_pada) VALUES (?, ?, ?, ?, 1, datetime('now'), datetime('now'))"
      )
      .bind(trimmedUsername, namaTampilan.trim(), roleValue, hashed)
      .run();

    await recordActivity(
      db,
      admin.username,
      admin.peran,
      "Buat Akun Admin",
      `Membuat akun "${trimmedUsername}" dengan peran ${roleValue}`
    );

    return new Response(
      JSON.stringify({
        success: true,
        message: `Akun "${trimmedUsername}" berhasil dibuat.`,
        id: result.meta?.last_row_id,
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[pengguna] POST error:", err);
    return new Response(JSON.stringify({ error: "Gagal membuat akun admin" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

// PATCH: Perbarui akun admin (nama, username, status aktif, atau reset kata sandi)
export const PATCH: APIRoute = async ({ request, locals }) => {
  const auth = await checkSuperadmin(request, locals);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { db, admin } = auth;
  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Format data tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, auth.session!, body);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id, username, namaTampilan, peran, aktif, kataSandiBaru } = body;

  if (!id) {
    return new Response(JSON.stringify({ error: "ID akun wajib disertakan" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const targetAccount: any = await db
      .prepare("SELECT * FROM akun_admin WHERE id = ? LIMIT 1")
      .bind(id)
      .first();

    if (!targetAccount) {
      return new Response(JSON.stringify({ error: "Akun tidak ditemukan" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Proteksi: jangan izinkan menonaktifkan akun sendiri atau superadmin aktif terakhir
    if (aktif !== undefined && Number(aktif) === 0) {
      if (targetAccount.username === admin.username) {
        return new Response(JSON.stringify({ error: "Anda tidak dapat menonaktifkan akun Anda sendiri" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (targetAccount.peran === "superadmin") {
        const activeSuperadmins: any = await db
          .prepare("SELECT COUNT(*) as total FROM akun_admin WHERE peran = 'superadmin' AND aktif = 1")
          .first();
        if (activeSuperadmins && activeSuperadmins.total <= 1) {
          return new Response(
            JSON.stringify({ error: "Tidak dapat menonaktifkan satu-satunya superadmin yang aktif" }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }
      }
    }

    // Pembaruan data
    let newUsername = targetAccount.username;
    if (username && username.trim() !== targetAccount.username) {
      const trimmed = username.trim().toLowerCase();
      if (!/^[a-z0-9_-]{3,30}$/.test(trimmed)) {
        return new Response(JSON.stringify({ error: "Format username baru tidak valid" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const checkDup = await db
        .prepare("SELECT id FROM akun_admin WHERE username = ? AND id != ? LIMIT 1")
        .bind(trimmed, id)
        .first();
      if (checkDup) {
        return new Response(JSON.stringify({ error: `Username "${trimmed}" sudah digunakan` }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        });
      }
      newUsername = trimmed;
    }

    const newNama = namaTampilan !== undefined ? namaTampilan.trim() : targetAccount.nama_tampilan;
    const newPeran = peran === "superadmin" || peran === "admin" ? peran : targetAccount.peran;
    const newAktif = aktif !== undefined ? (Number(aktif) ? 1 : 0) : targetAccount.aktif;

    // Proteksi: jangan izinkan menurunkan peran diri sendiri atau superadmin aktif terakhir
    if (targetAccount.peran === "superadmin" && newPeran !== "superadmin") {
      if (targetAccount.username === admin.username) {
        return new Response(JSON.stringify({ error: "Anda tidak dapat menurunkan peran akun Anda sendiri" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      const activeSuperadmins: any = await db
        .prepare("SELECT COUNT(*) as total FROM akun_admin WHERE peran = 'superadmin' AND aktif = 1")
        .first();
      if (activeSuperadmins && activeSuperadmins.total <= 1) {
        return new Response(
          JSON.stringify({ error: "Tidak dapat menurunkan peran satu-satunya superadmin yang aktif" }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    let newHash = targetAccount.sandi_hash;
    let passwordChanged = false;
    if (kataSandiBaru !== undefined && String(kataSandiBaru).trim().length > 0) {
      if (String(kataSandiBaru).trim().length < 8) {
        return new Response(JSON.stringify({ error: "Kata sandi baru minimal 8 karakter" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      newHash = await hashPassword(String(kataSandiBaru).trim());
      passwordChanged = true;
    }

    await db
      .prepare(
        "UPDATE akun_admin SET username = ?, nama_tampilan = ?, peran = ?, sandi_hash = ?, aktif = ?, diperbarui_pada = datetime('now') WHERE id = ?"
      )
      .bind(newUsername, newNama, newPeran, newHash, newAktif, id)
      .run();

    // Cabut sesi aktif milik akun target jika dinonaktifkan, ganti peran, atau reset sandi
    if (newAktif === 0 || newPeran !== targetAccount.peran || passwordChanged) {
      await revokeUserSessions(db, Number(id));
    }

    await recordActivity(
      db,
      admin.username,
      admin.peran,
      "Ubah Akun Admin",
      `Memperbarui akun ID ${id} (${targetAccount.username} -> ${newUsername})`
    );

    return new Response(
      JSON.stringify({ success: true, message: `Akun "${newUsername}" berhasil diperbarui.` }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[pengguna] PATCH error:", err);
    return new Response(JSON.stringify({ error: "Gagal memperbarui akun" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

// DELETE: Hapus akun admin
export const DELETE: APIRoute = async ({ request, locals }) => {
  const auth = await checkSuperadmin(request, locals);
  if (!auth.ok) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { db, admin } = auth;
  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Format data tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, auth.session!, body);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id } = body;
  if (!id) {
    return new Response(JSON.stringify({ error: "ID akun wajib disertakan" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const targetAccount: any = await db
      .prepare("SELECT * FROM akun_admin WHERE id = ? LIMIT 1")
      .bind(id)
      .first();

    if (!targetAccount) {
      return new Response(JSON.stringify({ error: "Akun tidak ditemukan" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (targetAccount.username === admin.username) {
      return new Response(JSON.stringify({ error: "Anda tidak dapat menghapus akun Anda sendiri saat sedang aktif" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (targetAccount.peran === "superadmin") {
      const superadminCount: any = await db
        .prepare("SELECT COUNT(*) as total FROM akun_admin WHERE peran = 'superadmin'")
        .first();
      if (superadminCount && superadminCount.total <= 1) {
        return new Response(JSON.stringify({ error: "Tidak dapat menghapus satu-satunya akun superadmin" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    await db.prepare("DELETE FROM akun_admin WHERE id = ?").bind(id).run();
    await revokeUserSessions(db, Number(id));

    await recordActivity(
      db,
      admin.username,
      admin.peran,
      "Hapus Akun Admin",
      `Menghapus akun "${targetAccount.username}" (Peran: ${targetAccount.peran})`
    );

    return new Response(
      JSON.stringify({ success: true, message: `Akun "${targetAccount.username}" berhasil dihapus.` }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[pengguna] DELETE error:", err);
    return new Response(JSON.stringify({ error: "Gagal menghapus akun" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
