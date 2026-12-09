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
import { simpanKeArsip } from "../../../lib/sampah";
import {
  KONTEN_DEFINISI,
  validateKontenByType,
} from "../../../konten/skema";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

function generateContentUid(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}

function getTautanSitus(tipe: string, id?: string, slug?: string): string {
  switch (tipe) {
    case "visiMisi":
      return "/visi-misi";
    case "guru":
      return "/guru";
    case "profilSekolah":
      return "/profil";
    case "fasilitas":
      return "/profil#fasilitas";
    case "programBelajar":
    case "programKegiatan":
      return "/program";
    case "keunggulan":
      return "/#keunggulan";
    case "kontak":
      return "/kontak";
    case "kegiatan":
      return slug ? `/kegiatan/${slug}` : id ? `/kegiatan/${id.replace(/^kegiatan-/, "")}` : "/kegiatan";
    default:
      return "/";
  }
}

/**
 * GET: Mengambil data konten atau ringkasan entri untuk dashboard admin
 */
export const GET: APIRoute = async ({ request }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  const url = new URL(request.url);
  const tipe = url.searchParams.get("tipe");
  const id = url.searchParams.get("id");
  const stats = url.searchParams.get("stats") === "1";

  // Mode statistik ringkasan dashboard
  if (stats) {
    try {
      const countsQuery = await db
        .prepare("SELECT tipe, COUNT(*) as count FROM konten GROUP BY tipe")
        .all();
      const countMap: Record<string, number> = {};
      for (const row of (countsQuery?.results as any[]) || []) {
        countMap[row.tipe] = Number(row.count || 0);
      }

      const ringkasan = KONTEN_DEFINISI.map((def) => ({
        tipe: def.tipe,
        label: def.label,
        deskripsi: def.deskripsi,
        tunggal: def.tunggal,
        jumlah: countMap[def.tipe] || 0,
        tautanSitus: getTautanSitus(def.tipe),
      }));

      return new Response(
        JSON.stringify({ ok: true, ringkasan }),
        { status: 200, headers: SECURITY_HEADERS }
      );
    } catch (err: any) {
      return new Response(
        JSON.stringify({ ok: false, kode: "GAGAL_STATS", pesan: err.message }),
        { status: 500, headers: SECURITY_HEADERS }
      );
    }
  }

  // Ambil entri spesifik berdasarkan ID
  if (id) {
    try {
      const row = await db
        .prepare("SELECT id, tipe, data, urutan, tampilkan, diubah_pada FROM konten WHERE id = ?")
        .bind(id)
        .first();

      if (!row) {
        return new Response(
          JSON.stringify({ ok: false, kode: "TIDAK_DITEMUKAN", pesan: "Konten tidak ditemukan." }),
          { status: 404, headers: SECURITY_HEADERS }
        );
      }

      let parsedData = {};
      try {
        parsedData = JSON.parse(row.data);
      } catch {}

      return new Response(
        JSON.stringify({
          ok: true,
          entri: {
            id: row.id,
            tipe: row.tipe,
            data: parsedData,
            urutan: row.urutan,
            tampilkan: Boolean(row.tampilkan),
            diubah_pada: row.diubah_pada,
          },
        }),
        { status: 200, headers: SECURITY_HEADERS }
      );
    } catch (err: any) {
      return new Response(
        JSON.stringify({ ok: false, kode: "GAGAL_KUERI", pesan: err.message }),
        { status: 500, headers: SECURITY_HEADERS }
      );
    }
  }

  // Ambil seluruh entri dari tipe tertentu
  if (tipe) {
    try {
      const rows = await db
        .prepare("SELECT id, tipe, data, urutan, tampilkan, diubah_pada FROM konten WHERE tipe = ? ORDER BY urutan ASC, dibuat_pada ASC")
        .bind(tipe)
        .all();

      const items = ((rows?.results as any[]) || []).map((r) => {
        let parsed = {};
        try {
          parsed = JSON.parse(r.data);
        } catch {}
        return {
          id: r.id,
          tipe: r.tipe,
          data: parsed,
          urutan: r.urutan,
          tampilkan: Boolean(r.tampilkan),
          diubah_pada: r.diubah_pada,
        };
      });

      return new Response(
        JSON.stringify({ ok: true, tipe, items }),
        { status: 200, headers: SECURITY_HEADERS }
      );
    } catch (err: any) {
      return new Response(
        JSON.stringify({ ok: false, kode: "GAGAL_KUERI", pesan: err.message }),
        { status: 500, headers: SECURITY_HEADERS }
      );
    }
  }

  return new Response(
    JSON.stringify({ ok: false, kode: "PARAMETER_KURANG", pesan: "Sertakan parameter tipe, id, atau stats=1." }),
    { status: 400, headers: SECURITY_HEADERS }
  );
};

/**
 * POST: Membuat atau memperbarui konten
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
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, kode: "JSON_TIDAK_VALID", pesan: "Format JSON tidak valid." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const { tipe, id: rawId, data, urutan, tampilkan } = body;

  if (!tipe || !data) {
    return new Response(
      JSON.stringify({ ok: false, kode: "DATA_TIDAK_LENGKAP", pesan: "Kolom tipe dan data wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Validasi ketat berdasarkan skema resmi
  const validasi = validateKontenByType(tipe, data);
  if (!validasi.valid || !validasi.data) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "VALIDASI_GAGAL",
        pesan: "Data yang dimasukkan tidak memenuhi aturan validasi.",
        galat: validasi.galat,
      }),
      { status: 422, headers: SECURITY_HEADERS }
    );
  }

  // Tentukan ID entri secara aman (UID kriptografis untuk koleksi; kunci tetap untuk singleton)
  const isSingleton = ["visiMisi", "profilSekolah", "kontak", "programBelajar"].includes(tipe);
  let contentId = "";

  if (isSingleton) {
    contentId = tipe;
  } else if (
    !rawId ||
    typeof rawId !== "string" ||
    rawId === `${tipe}-baru` ||
    rawId.endsWith("-baru")
  ) {
    contentId = generateContentUid();
  } else {
    // Verifikasi kepemilikan tipe saat mengedit ID yang sudah ada (mencegah cross-type overwrite & ID tebakan buatan klien)
    const existingRow: any = await db
      .prepare("SELECT id, tipe FROM konten WHERE id = ? LIMIT 1")
      .bind(rawId)
      .first();

    if (existingRow) {
      if (existingRow.tipe !== tipe) {
        return new Response(
          JSON.stringify({
            ok: false,
            kode: "TIPE_TIDAK_COCOK",
            pesan: "ID konten tidak cocok dengan modul yang sedang diedit.",
          }),
          { status: 403, headers: SECURITY_HEADERS }
        );
      }
      contentId = rawId;
    } else {
      // Klien mengirim ID yang belum ada -> terbitkan UID kriptografis baru dari server
      contentId = generateContentUid();
    }
  }

  // Penjagaan duplikasi slug khusus untuk kegiatan berulang tahunan
  if (tipe === "kegiatan" && typeof validasi.data?.slug === "string" && validasi.data.slug.trim()) {
    try {
      const existingKegRows = await db
        .prepare("SELECT id, data FROM konten WHERE tipe = 'kegiatan' AND id != ?")
        .bind(contentId)
        .all();

      const usedSlugs = new Set<string>();
      for (const row of (existingKegRows?.results as Array<{ id: string; data: string }>) || []) {
        try {
          const parsed = JSON.parse(row.data);
          if (typeof parsed?.slug === "string" && parsed.slug.trim()) {
            usedSlugs.add(parsed.slug.trim().toLowerCase());
          }
        } catch {}
      }

      const baseSlug = validasi.data.slug.trim().toLowerCase();
      if (usedSlugs.has(baseSlug)) {
        let candidate = "";
        // Prioritas 1: tambahkan tahun 4-digit dari kolom tanggal jika belum ada di akhiran slug
        const tahunMatch = typeof validasi.data.tanggal === "string"
          ? validasi.data.tanggal.match(/\b(20\d{2}|19\d{2})\b/)
          : null;
        if (tahunMatch && !baseSlug.endsWith(`-${tahunMatch[1]}`)) {
          const withYear = `${baseSlug}-${tahunMatch[1]}`;
          if (!usedSlugs.has(withYear)) {
            candidate = withYear;
          }
        }

        // Prioritas 2: akhiran numerik -2, -3, dst.
        if (!candidate) {
          for (let n = 2; n <= 50; n++) {
            const numbered = `${baseSlug}-${n}`;
            if (!usedSlugs.has(numbered)) {
              candidate = numbered;
              break;
            }
          }
        }

        // Prioritas 3 (fallback): 4 karakter awal UID
        if (!candidate) {
          candidate = `${baseSlug}-${contentId.slice(0, 4)}`;
        }

        validasi.data.slug = candidate;
      }
    } catch (err) {
      console.warn("[konten_api] slug_dedup_check_error:", err);
    }
  }

  const cleanJson = JSON.stringify(validasi.data);
  const urutanVal = typeof urutan === "number" ? urutan : typeof validasi.data.urutan === "number" ? validasi.data.urutan : 1;
  const tampilkanVal = tampilkan === false || validasi.data.tampilkan === false ? 0 : 1;

  try {
    await db
      .prepare(`
        INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
        VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'), 'admin')
        ON CONFLICT(id) DO UPDATE SET
          tipe = excluded.tipe,
          data = excluded.data,
          urutan = excluded.urutan,
          tampilkan = excluded.tampilkan,
          diubah_pada = datetime('now'),
          diubah_oleh = 'admin';
      `)
      .bind(contentId, tipe, cleanJson, urutanVal, tampilkanVal)
      .run();

    const adminUser = (locals as any)?.admin || (session?.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
    await recordActivity(
      db,
      adminUser?.username || "admin",
      adminUser?.peran || "admin",
      "Simpan Konten",
      `Menyimpan konten "${tipe}" (${contentId})`
    );

    return new Response(
      JSON.stringify({
        ok: true,
        id: contentId,
        ...(validasi.data?.slug ? { slug: validasi.data.slug } : {}),
        pesan: "Tersimpan",
        tautanSitus: getTautanSitus(tipe, contentId, validasi.data?.slug),
      }),
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err: any) {
    console.error("[konten_api] save_error:", err);
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_SIMPAN", pesan: "Terjadi kesalahan saat menyimpan data ke D1." }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
};

/**
 * PATCH: Pembaruan cepat status tampilan atau urutan
 */
export const PATCH: APIRoute = async ({ request }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ ok: false, kode: "JSON_TIDAK_VALID", pesan: "Format JSON tidak valid." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const { id, tampilkan, urutan } = body;
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_KOSONG", pesan: "ID konten wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  try {
    if (typeof tampilkan === "boolean") {
      await db
        .prepare("UPDATE konten SET tampilkan = ?, diubah_pada = datetime('now'), diubah_oleh = 'admin' WHERE id = ?")
        .bind(tampilkan ? 1 : 0, id)
        .run();
    }

    if (typeof urutan === "number") {
      await db
        .prepare("UPDATE konten SET urutan = ?, diubah_pada = datetime('now'), diubah_oleh = 'admin' WHERE id = ?")
        .bind(urutan, id)
        .run();
    }

    return new Response(
      JSON.stringify({ ok: true, pesan: "Status konten berhasil diperbarui." }),
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err: any) {
    console.error("[konten_api] patch_error:", err);
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_UPDATE", pesan: "Gagal memperbarui status konten." }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
};

/**
 * DELETE: Menghapus entri konten koleksi dengan konfirmasi dua langkah
 */
export const DELETE: APIRoute = async ({ request, locals }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    const url = new URL(request.url);
    body = { id: url.searchParams.get("id"), konfirmasi: url.searchParams.get("konfirmasi") === "true" };
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  const { id, konfirmasi } = body;
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_KOSONG", pesan: "ID konten wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Tolak penghapusan jenis tunggal (profilSekolah, visiMisi, kontak, programBelajar)
  const singletons = ["profilSekolah", "visiMisi", "kontak", "programBelajar"];
  if (singletons.includes(id)) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "TUNGGAL_TIDAK_BISA_DIHAPUS",
        pesan: "Konten utama tunggal tidak dapat dihapus, hanya dapat diedit.",
      }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  if (!konfirmasi) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "BUTUH_KONFIRMASI",
        pesan: "Penghapusan memerlukan konfirmasi dua langkah.",
      }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  try {
    const adminUser = (locals as any)?.admin || (session?.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);

    // Ambil data sebelum dihapus dan simpan ke arsip pemulihan 7 hari
    const existing: any = await db.prepare("SELECT * FROM konten WHERE id = ? LIMIT 1").bind(id).first();
    if (existing) {
      let judul = id;
      try {
        const parsedData = typeof existing.data === "string" ? JSON.parse(existing.data) : existing.data;
        judul = parsedData?.nama || parsedData?.judul || parsedData?.tanya || id;
      } catch {}

      await simpanKeArsip(db, {
        tabelAsal: "konten",
        idDataAsal: id,
        tipe: existing.tipe,
        judulRingkas: String(judul),
        payload: existing,
        dihapusOleh: adminUser?.username || "admin",
      });
    }

    await db.prepare("DELETE FROM konten WHERE id = ?").bind(id).run();
    await recordActivity(
      db,
      adminUser?.username || "admin",
      adminUser?.peran || "admin",
      "Hapus Konten",
      `Menghapus konten ID "${id}" (tersimpan di arsip retensi 7 hari)`
    );

    return new Response(
      JSON.stringify({ ok: true, pesan: "Entri konten berhasil dihapus." }),
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_HAPUS", pesan: err.message }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
};
