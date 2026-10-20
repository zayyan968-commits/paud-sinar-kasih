/**
 * src/lib/media.ts
 * Manajemen berkas media (foto) berbasis Cloudflare D1 BLOB tanpa R2.
 * - Verifikasi byte awal berkas WebP (magic bytes RIFF ... WEBP)
 * - Penyimpanan varian 'besar' (~450 KB) dan 'kecil' (~80 KB)
 * - Penyajian media teroptimasi dengan Cache-Control immutable
 */

import { getDb } from "./konten";

export interface MediaItem {
  id: string;
  varian: "besar" | "kecil";
  tipe_mime: string;
  ukuran: number;
  lebar?: number;
  tinggi?: number;
  data: Uint8Array | ArrayBuffer;
  dibuat_pada?: string;
}

/**
 * Memeriksa byte awal (magic bytes) format WebP:
 * Bytes 0-3: 'RIFF' (0x52, 0x49, 0x46, 0x46)
 * Bytes 8-11: 'WEBP' (0x57, 0x45, 0x42, 0x50)
 */
export function verifyWebpBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;

  const isRiff =
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46;   // F

  const isWebp =
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50;  // P

  return isRiff && isWebp;
}

/**
 * Menyimpan dua varian media (besar & kecil) ke D1 tabel `media`
 */
export async function saveMedia(
  db: any,
  id: string,
  besarBytes: Uint8Array,
  kecilBytes: Uint8Array,
  lebarBesar = 0,
  tinggiBesar = 0,
  lebarKecil = 0,
  tinggiKecil = 0
): Promise<{ ok: boolean; id: string; error?: string }> {
  if (!db) return { ok: false, id, error: "Database tidak tersedia." };

  if (!verifyWebpBytes(besarBytes)) {
    return { ok: false, id, error: "Berkas varian besar bukan berkas WebP yang valid." };
  }
  if (!verifyWebpBytes(kecilBytes)) {
    return { ok: false, id, error: "Berkas varian kecil bukan berkas WebP yang valid." };
  }

  // Batas ukuran per berkas di D1 (maksimal 1.5 MB per BLOB)
  const MAX_BLOB_SIZE = 1.5 * 1024 * 1024;
  if (besarBytes.length > MAX_BLOB_SIZE || kecilBytes.length > MAX_BLOB_SIZE) {
    return { ok: false, id, error: "Ukuran berkas melebihi batas aman penyimpanan D1 (1.5 MB)." };
  }

  try {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO media (id, varian, tipe_mime, ukuran, lebar, tinggi, data, dibuat_pada)
      VALUES (?, ?, 'image/webp', ?, ?, ?, ?, datetime('now'))
    `);

    await db.batch([
      stmt.bind(id, "besar", besarBytes.length, lebarBesar, tinggiBesar, besarBytes),
      stmt.bind(id, "kecil", kecilBytes.length, lebarKecil, tinggiKecil, kecilBytes),
    ]);

    return { ok: true, id };
  } catch (err: any) {
    console.warn("[media] save_media_error:", err);
    return { ok: false, id, error: err?.message || "Gagal menyimpan berkas ke database." };
  }
}

/**
 * Mengambil varian media dari D1
 */
export async function getMedia(
  db: any,
  id: string,
  varian: "besar" | "kecil" = "besar"
): Promise<{ data: Uint8Array; tipe_mime: string; ukuran: number } | null> {
  if (!db) return null;

  try {
    // Cari varian yang diminta
    let row = await db
      .prepare("SELECT data, tipe_mime, ukuran FROM media WHERE id = ? AND varian = ?")
      .bind(id, varian)
      .first();

    // Jika varian kecil tidak ditemukan, ambil varian besar sebagai cadangan (atau sebaliknya)
    if (!row) {
      const fallbackVarian = varian === "kecil" ? "besar" : "kecil";
      row = await db
        .prepare("SELECT data, tipe_mime, ukuran FROM media WHERE id = ? AND varian = ?")
        .bind(id, fallbackVarian)
        .first();
    }

    if (!row || !row.data) return null;

    // Convert data to Uint8Array (Cloudflare D1 returns Array or Uint8Array for BLOB)
    let buffer: Uint8Array;
    if (row.data instanceof Uint8Array) {
      buffer = row.data;
    } else if (Array.isArray(row.data)) {
      buffer = new Uint8Array(row.data);
    } else if (typeof row.data === "object" && row.data !== null) {
      // Node.js Buffer or raw ArrayBuffer
      buffer = new Uint8Array(row.data);
    } else {
      return null;
    }

    return {
      data: buffer,
      tipe_mime: row.tipe_mime || "image/webp",
      ukuran: Number(row.ukuran || buffer.length),
    };
  } catch (err) {
    console.warn("[media] get_media_error:", err);
    return null;
  }
}

/**
 * Menghapus foto dari tabel `media`
 */
export async function deleteMedia(db: any, id: string): Promise<boolean> {
  if (!db) return false;
  try {
    await db.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
    return true;
  } catch {
    return false;
  }
}

/**
 * Memeriksa apakah foto sedang dirujuk oleh konten di tabel `konten`
 */
export async function checkMediaReference(db: any, mediaId: string): Promise<Array<{ id: string; tipe: string }>> {
  if (!db) return [];
  try {
    const rows = await db
      .prepare("SELECT id, tipe FROM konten WHERE data LIKE ?")
      .bind(`%${mediaId}%`)
      .all();
    return (rows?.results as Array<{ id: string; tipe: string }>) || [];
  } catch {
    return [];
  }
}

/**
 * Statistik pemakaian media di D1
 */
export async function getMediaStorageStats(db: any): Promise<{ totalFoto: number; totalBytes: number; formattedSize: string }> {
  if (!db) return { totalFoto: 0, totalBytes: 0, formattedSize: "0 KB" };
  try {
    const row = await db
      .prepare("SELECT COUNT(DISTINCT id) as total_foto, SUM(ukuran) as total_bytes FROM media")
      .first();

    const totalFoto = Number(row?.total_foto || 0);
    const totalBytes = Number(row?.total_bytes || 0);

    let formattedSize = "0 KB";
    if (totalBytes > 1024 * 1024) {
      formattedSize = `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
    } else if (totalBytes > 0) {
      formattedSize = `${Math.round(totalBytes / 1024)} KB`;
    }

    return { totalFoto, totalBytes, formattedSize };
  } catch {
    return { totalFoto: 0, totalBytes: 0, formattedSize: "0 KB" };
  }
}
