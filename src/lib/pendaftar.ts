/**
 * src/lib/pendaftar.ts
 * Lapisan akses data untuk sistem pendaftar dan pengaturan pendaftaran.
 * - Berbasis Cloudflare D1
 * - Waktu operasional pendaftaran dievaluasi dalam Waktu Indonesia Tengah (WITA, UTC+8)
 * - Tanpa dependensi pihak ketiga baru
 * - Tidak menyimpan data pribadi di luar kolom yang ditentukan
 */

import { getDb } from "./konten";

export interface PengaturanPendaftaran {
  pendaftaran_buka: "ya" | "tidak";
  mulai: string; // Format YYYY-MM-DD
  selesai: string; // Format YYYY-MM-DD
  pengumuman_judul: string;
  pengumuman_isi: string;
  pesan_tutup: string;
}

export interface PendaftarItem {
  id: string;
  dibuat_pada: string;
  nama_anak: string;
  tanggal_lahir: string;
  jenjang: string;
  nama_ortu: string;
  whatsapp: string;
  email: string | null;
  catatan: string | null;
  status: "baru" | "dihubungi" | "selesai";
  catatan_admin: string | null;
  email_terkirim: number; // 0 atau 1
  diubah_pada: string;
  diubah_oleh: string;
}

export const DEFAULT_PENGATURAN: PengaturanPendaftaran = {
  pendaftaran_buka: "ya",
  mulai: "",
  selesai: "",
  pengumuman_judul: "Penerimaan Murid Baru Tahun Ajaran 2026/2027 Dibuka!",
  pengumuman_isi:
    "PAUD Sinar Kasih membuka pendaftaran murid baru untuk Kelompok Bermain (usia 3–6 tahun). Pembelajaran holistik, berbasis budi pekerti kasih, dan lingkungan ramah anak. Segera daftarkan putra-putri Anda melalui formulir online.",
  pesan_tutup:
    "Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.",
};

/**
 * Menghitung waktu sekarang dalam zona WITA (UTC+8)
 */
export function getNowWita(): { date: Date; dateStr: string; timeStr: string } {
  const now = new Date();
  // Waktu WITA adalah UTC + 8 jam
  const witaTime = new Date(now.getTime() + 8 * 3600 * 1000);
  const dateStr = witaTime.toISOString().slice(0, 10); // Format YYYY-MM-DD
  const timeStr = witaTime.toISOString().slice(11, 19); // Format HH:mm:ss
  return { date: witaTime, dateStr, timeStr };
}

/**
 * Evaluasi apakah jendela pendaftaran sedang terbuka atau tertutup
 */
export function isJendelaPendaftaranBuka(
  pengaturan: PengaturanPendaftaran,
  customDateWita?: string
): { buka: boolean; alasan: string; kode?: "STATUS_TUTUP" | "BELUM_MULAI" | "SUDAH_SELESAI" } {
  // 1. Periksa saklar utama pendaftaran
  if (pengaturan.pendaftaran_buka !== "ya") {
    return {
      buka: false,
      alasan: pengaturan.pesan_tutup || DEFAULT_PENGATURAN.pesan_tutup,
      kode: "STATUS_TUTUP",
    };
  }

  // 2. Periksa rentang tanggal WITA jika diisi
  const todayWita = customDateWita || getNowWita().dateStr;

  if (pengaturan.mulai && todayWita < pengaturan.mulai) {
    return {
      buka: false,
      alasan: `Pendaftaran belum dibuka. Periode pendaftaran dimulai pada ${pengaturan.mulai} (WITA).`,
      kode: "BELUM_MULAI",
    };
  }

  if (pengaturan.selesai && todayWita > pengaturan.selesai) {
    return {
      buka: false,
      alasan: pengaturan.pesan_tutup || "Periode pendaftaran telah berakhir.",
      kode: "SUDAH_SELESAI",
    };
  }

  return { buka: true, alasan: "" };
}

/**
 * Mengambil pengaturan pendaftaran dari D1
 */
export async function getPengaturanPendaftaran(dbParam?: any): Promise<PengaturanPendaftaran> {
  const db = dbParam || (await getDb());
  if (!db) return { ...DEFAULT_PENGATURAN };

  try {
    const rows = await db.prepare("SELECT kunci, nilai FROM pengaturan").all();
    const map: Record<string, string> = {};
    for (const r of (rows?.results as any[]) || []) {
      map[r.kunci] = typeof r.nilai === "string" ? r.nilai : "";
    }

    return {
      pendaftaran_buka: map.pendaftaran_buka === "tidak" ? "tidak" : "ya",
      mulai: map.mulai || "",
      selesai: map.selesai || "",
      pengumuman_judul: map.pengumuman_judul || "",
      pengumuman_isi: map.pengumuman_isi || "",
      pesan_tutup: map.pesan_tutup || DEFAULT_PENGATURAN.pesan_tutup,
    };
  } catch (err) {
    console.error("[pendaftar] get_pengaturan_error:", err);
    return { ...DEFAULT_PENGATURAN };
  }
}

/**
 * Menyimpan pembaruan pengaturan pendaftaran ke D1
 */
export async function savePengaturanPendaftaran(
  dbParam: any,
  data: Partial<PengaturanPendaftaran>
): Promise<{ ok: boolean; galat?: Record<string, string> }> {
  const galat: Record<string, string> = {};

  const bukaVal = data.pendaftaran_buka === "tidak" ? "tidak" : "ya";
  const mulaiVal = typeof data.mulai === "string" ? data.mulai.trim() : "";
  const selesaiVal = typeof data.selesai === "string" ? data.selesai.trim() : "";
  const judulVal = typeof data.pengumuman_judul === "string" ? data.pengumuman_judul.trim() : "";
  const isiVal = typeof data.pengumuman_isi === "string" ? data.pengumuman_isi.trim() : "";
  const pesanTutupVal =
    typeof data.pesan_tutup === "string" && data.pesan_tutup.trim()
      ? data.pesan_tutup.trim()
      : DEFAULT_PENGATURAN.pesan_tutup;

  // Validasi tanggal
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (mulaiVal && !dateRegex.test(mulaiVal)) {
    galat.mulai = "Format tanggal mulai tidak valid (gunakan YYYY-MM-DD).";
  }
  if (selesaiVal && !dateRegex.test(selesaiVal)) {
    galat.selesai = "Format tanggal selesai tidak valid (gunakan YYYY-MM-DD).";
  }
  if (mulaiVal && selesaiVal && selesaiVal < mulaiVal) {
    galat.selesai = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  }

  // Validasi panjang
  if (judulVal.length > 150) galat.pengumuman_judul = "Judul pengumuman maksimal 150 karakter.";
  if (isiVal.length > 1000) galat.pengumuman_isi = "Isi pengumuman maksimal 1000 karakter.";
  if (pesanTutupVal.length > 500) galat.pesan_tutup = "Pesan pendaftaran ditutup maksimal 500 karakter.";

  if (Object.keys(galat).length > 0) {
    return { ok: false, galat };
  }

  const db = dbParam || (await getDb());
  if (!db) {
    return { ok: false, galat: { _umum: "Basis data D1 tidak tersedia." } };
  }

  try {
    const stmts = [
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("pendaftaran_buka", bukaVal),
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("mulai", mulaiVal),
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("selesai", selesaiVal),
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("pengumuman_judul", judulVal),
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("pengumuman_isi", isiVal),
      db.prepare("INSERT INTO pengaturan (kunci, nilai) VALUES (?, ?) ON CONFLICT(kunci) DO UPDATE SET nilai = excluded.nilai").bind("pesan_tutup", pesanTutupVal),
    ];

    await db.batch(stmts);
    return { ok: true };
  } catch (err: any) {
    console.error("[pendaftar] save_pengaturan_error:", err);
    return { ok: false, galat: { _umum: "Gagal menyimpan pengaturan ke D1." } };
  }
}

/**
 * Memasukkan pendaftar baru ke D1
 */
export async function insertPendaftar(
  dbParam: any,
  data: {
    namaAnak: string;
    tanggalLahir: string;
    jenjang: string;
    namaOrtu: string;
    whatsapp: string;
    email?: string;
    catatan?: string;
  }
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const db = dbParam || (await getDb());
  if (!db) return { ok: false, error: "Database tidak tersedia." };

  const id = `pendaftar-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const nowUtc = new Date().toISOString();

  // Pastikan format nomor WhatsApp diawali 62
  let waClean = data.whatsapp.replace(/\D/g, "");
  if (waClean.startsWith("0")) waClean = `62${waClean.slice(1)}`;
  if (!waClean.startsWith("62")) waClean = `62${waClean}`;

  try {
    await db
      .prepare(`
        INSERT INTO pendaftar (
          id, dibuat_pada, nama_anak, tanggal_lahir, jenjang,
          nama_ortu, whatsapp, email, catatan, status,
          catatan_admin, email_terkirim, diubah_pada, diubah_oleh
        ) VALUES (
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, 'baru',
          NULL, 0, ?, 'pendaftar'
        )
      `)
      .bind(
        id,
        nowUtc,
        data.namaAnak.trim(),
        data.tanggalLahir.trim(),
        data.jenjang.trim(),
        data.namaOrtu.trim(),
        waClean,
        data.email?.trim() || null,
        data.catatan?.trim() || null,
        nowUtc
      )
      .run();

    return { ok: true, id };
  } catch (err: any) {
    // Catat HANYA kode galat umum tanpa data pribadi (Zero PII logging)
    console.error("[pendaftar] db_insert_error");
    return { ok: false, error: "Gagal menyimpan pendaftar ke basis data." };
  }
}

/**
 * Menandai email arsip pendaftar berhasil terkirim
 */
export async function markPendaftarEmailSent(dbParam: any, id: string): Promise<boolean> {
  const db = dbParam || (await getDb());
  if (!db || !id) return false;

  try {
    await db
      .prepare("UPDATE pendaftar SET email_terkirim = 1 WHERE id = ?")
      .bind(id)
      .run();
    return true;
  } catch {
    return false;
  }
}

export interface PendaftarQueryOptions {
  page?: number;
  limit?: number;
  q?: string;
  status?: string;
}

export interface PendaftarQueryResult {
  items: PendaftarItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  statusCounts: {
    semua: number;
    baru: number;
    dihubungi: number;
    selesai: number;
    emailBelumTerkirim: number;
  };
}

/**
 * Mengambil daftar pendaftar dengan filter, pencarian, dan pagination
 */
export async function getPendaftarList(
  dbParam: any,
  options: PendaftarQueryOptions = {}
): Promise<PendaftarQueryResult> {
  const db = dbParam || (await getDb());
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(options.limit) || 25));
  const offset = (page - 1) * limit;

  const emptyResult: PendaftarQueryResult = {
    items: [],
    total: 0,
    page: 1,
    limit,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
    statusCounts: { semua: 0, baru: 0, dihubungi: 0, selesai: 0, emailBelumTerkirim: 0 },
  };

  if (!db) return emptyResult;

  try {
    // 1. Hitung total per status untuk pill filter
    const countQuery = await db
      .prepare(`
        SELECT
          COUNT(*) as semua,
          SUM(CASE WHEN status = 'baru' THEN 1 ELSE 0 END) as baru,
          SUM(CASE WHEN status = 'dihubungi' THEN 1 ELSE 0 END) as dihubungi,
          SUM(CASE WHEN status = 'selesai' THEN 1 ELSE 0 END) as selesai,
          SUM(CASE WHEN email_terkirim = 0 THEN 1 ELSE 0 END) as emailBelumTerkirim
        FROM pendaftar
      `)
      .first();

    const statusCounts = {
      semua: Number(countQuery?.semua || 0),
      baru: Number(countQuery?.baru || 0),
      dihubungi: Number(countQuery?.dihubungi || 0),
      selesai: Number(countQuery?.selesai || 0),
      emailBelumTerkirim: Number(countQuery?.emailBelumTerkirim || 0),
    };

    // 2. Susun kueri dinamis yang aman dari SQL Injection
    const whereClauses: string[] = [];
    const bindParams: any[] = [];

    // Filter status
    if (options.status && options.status !== "semua") {
      whereClauses.push("status = ?");
      bindParams.push(options.status);
    }

    // Pencarian nama anak atau orang tua
    if (options.q && options.q.trim()) {
      whereClauses.push("(nama_anak LIKE ? OR nama_ortu LIKE ?)");
      const searchParam = `%${options.q.trim()}%`;
      bindParams.push(searchParam, searchParam);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // 3. Hitung total yang cocok dengan filter
    const totalCountQuery = await db
      .prepare(`SELECT COUNT(*) as count FROM pendaftar ${whereSql}`)
      .bind(...bindParams)
      .first();

    const total = Number(totalCountQuery?.count || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    // 4. Ambil data halaman ini
    const dataRows = await db
      .prepare(`
        SELECT
          id, dibuat_pada, nama_anak, tanggal_lahir, jenjang,
          nama_ortu, whatsapp, email, catatan, status,
          catatan_admin, email_terkirim, diubah_pada, diubah_oleh
        FROM pendaftar
        ${whereSql}
        ORDER BY dibuat_pada DESC
        LIMIT ? OFFSET ?
      `)
      .bind(...bindParams, limit, offset)
      .all();

    const items = ((dataRows?.results as any[]) || []).map((r) => ({
      id: r.id,
      dibuat_pada: r.dibuat_pada,
      nama_anak: r.nama_anak,
      tanggal_lahir: r.tanggal_lahir,
      jenjang: r.jenjang,
      nama_ortu: r.nama_ortu,
      whatsapp: r.whatsapp,
      email: r.email || null,
      catatan: r.catatan || null,
      status: r.status as "baru" | "dihubungi" | "selesai",
      catatan_admin: r.catatan_admin || null,
      email_terkirim: Number(r.email_terkirim || 0),
      diubah_pada: r.diubah_pada,
      diubah_oleh: r.diubah_oleh,
    }));

    return {
      items,
      total,
      page,
      limit,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
      statusCounts,
    };
  } catch (err) {
    console.error("[pendaftar] get_list_error:", err);
    return emptyResult;
  }
}

/**
 * Mengambil detail pendaftar berdasarkan ID
 */
export async function getPendaftarById(dbParam: any, id: string): Promise<PendaftarItem | null> {
  const db = dbParam || (await getDb());
  if (!db || !id) return null;

  try {
    const row = await db
      .prepare(`
        SELECT
          id, dibuat_pada, nama_anak, tanggal_lahir, jenjang,
          nama_ortu, whatsapp, email, catatan, status,
          catatan_admin, email_terkirim, diubah_pada, diubah_oleh
        FROM pendaftar
        WHERE id = ?
      `)
      .bind(id)
      .first();

    if (!row) return null;

    return {
      id: row.id,
      dibuat_pada: row.dibuat_pada,
      nama_anak: row.nama_anak,
      tanggal_lahir: row.tanggal_lahir,
      jenjang: row.jenjang,
      nama_ortu: row.nama_ortu,
      whatsapp: row.whatsapp,
      email: row.email || null,
      catatan: row.catatan || null,
      status: row.status as "baru" | "dihubungi" | "selesai",
      catatan_admin: row.catatan_admin || null,
      email_terkirim: Number(row.email_terkirim || 0),
      diubah_pada: row.diubah_pada,
      diubah_oleh: row.diubah_oleh,
    };
  } catch (err) {
    console.error("[pendaftar] get_by_id_error:", err);
    return null;
  }
}

/**
 * Memperbarui status atau catatan admin pada pendaftar
 */
export async function updatePendaftarAdmin(
  dbParam: any,
  id: string,
  data: { status?: string; catatan_admin?: string },
  diubahOleh = "admin"
): Promise<{ ok: boolean; pesan?: string }> {
  const db = dbParam || (await getDb());
  if (!db || !id) return { ok: false, pesan: "Database atau ID tidak valid." };

  const validStatus = ["baru", "dihubungi", "selesai"];
  if (data.status && !validStatus.includes(data.status)) {
    return { ok: false, pesan: "Status pendaftar harus salah satu dari: baru, dihubungi, selesai." };
  }

  const nowUtc = new Date().toISOString();

  try {
    if (data.status && typeof data.catatan_admin === "string") {
      await db
        .prepare(`
          UPDATE pendaftar
          SET status = ?, catatan_admin = ?, diubah_pada = ?, diubah_oleh = ?
          WHERE id = ?
        `)
        .bind(data.status, data.catatan_admin.trim(), nowUtc, diubahOleh, id)
        .run();
    } else if (data.status) {
      await db
        .prepare("UPDATE pendaftar SET status = ?, diubah_pada = ?, diubah_oleh = ? WHERE id = ?")
        .bind(data.status, nowUtc, diubahOleh, id)
        .run();
    } else if (typeof data.catatan_admin === "string") {
      await db
        .prepare("UPDATE pendaftar SET catatan_admin = ?, diubah_pada = ?, diubah_oleh = ? WHERE id = ?")
        .bind(data.catatan_admin.trim(), nowUtc, diubahOleh, id)
        .run();
    }

    return { ok: true, pesan: "Data pendaftar berhasil diperbarui." };
  } catch (err: any) {
    console.error("[pendaftar] update_admin_error:", err);
    return { ok: false, pesan: "Gagal memperbarui data pendaftar di D1." };
  }
}

/**
 * Menghapus pendaftar secara permanen
 */
export async function deletePendaftar(dbParam: any, id: string): Promise<boolean> {
  const db = dbParam || (await getDb());
  if (!db || !id) return false;

  try {
    await db.prepare("DELETE FROM pendaftar WHERE id = ?").bind(id).run();
    return true;
  } catch (err) {
    console.error("[pendaftar] delete_error:", err);
    return false;
  }
}

/**
 * Format umur data relatif dalam bahasa Indonesia ("3 hari lalu", "Hari ini", dsb.)
 */
export function formatUmurData(isoUtcString: string): string {
  try {
    const then = new Date(isoUtcString).getTime();
    const now = Date.now();
    const diffSec = Math.max(0, Math.floor((now - then) / 1000));

    if (diffSec < 60) return "Baru saja";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} menit lalu`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Kemarin";
    if (diffDays < 7) return `${diffDays} hari lalu`;
    const diffWeeks = Math.floor(diffDays / 7);
    if (diffWeeks < 5) return `${diffWeeks} minggu lalu`;
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths < 12) return `${diffMonths} bulan lalu`;
    return `${Math.floor(diffDays / 365)} tahun lalu`;
  } catch {
    return "-";
  }
}

/**
 * Format tanggal dalam format ramah pembaca Indonesia
 */
export function formatTanggalWita(isoUtcString: string): string {
  try {
    const d = new Date(isoUtcString);
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d) + " WITA";
  } catch {
    return isoUtcString;
  }
}
