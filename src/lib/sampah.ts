/**
 * Modul Cadangan Penghapusan (Recycle Bin / Arsip Terhapus) dengan Retensi 7 Hari
 * Mendukung fitur Undo / Pemulihan bagi Superadmin dan Pembersihan Otomatis setelah 7 hari
 */

import { recordActivity } from "./auth";

export interface ArsipItem {
  id: number;
  tabel_asal: "konten" | "pendaftar";
  id_data_asal: string;
  tipe_atau_kelompok: string | null;
  judul_ringkas: string;
  payload_json: string;
  dihapus_oleh: string;
  dihapus_pada: string;
  kedaluwarsa_pada: string;
}

/**
 * Menyimpan snapshot data sebelum dihapus ke dalam arsip_terhapus dengan masa retensi 7 hari
 */
export async function simpanKeArsip(
  db: any,
  item: {
    tabelAsal: "konten" | "pendaftar";
    idDataAsal: string;
    tipe?: string;
    judulRingkas: string;
    payload: any;
    dihapusOleh: string;
  }
): Promise<void> {
  if (!db) return;
  try {
    const payloadStr = typeof item.payload === "string" ? item.payload : JSON.stringify(item.payload);
    await db
      .prepare(`
        INSERT INTO arsip_terhapus (
          tabel_asal,
          id_data_asal,
          tipe_atau_kelompok,
          judul_ringkas,
          payload_json,
          dihapus_oleh,
          dihapus_pada,
          kedaluwarsa_pada
        ) VALUES (
          ?,
          ?,
          ?,
          ?,
          ?,
          ?,
          datetime('now'),
          datetime('now', '+7 days')
        )
      `)
      .bind(
        item.tabelAsal,
        item.idDataAsal,
        item.tipe || null,
        item.judulRingkas.slice(0, 150),
        payloadStr,
        item.dihapusOleh || "admin"
      )
      .run();
  } catch (err) {
    console.warn("[sampah] simpan_ke_arsip_gagal:", err);
  }
}

/**
 * Membersihkan secara otomatis item arsip yang masa berlakunya sudah lewat 7 hari
 */
export async function bersihkanArsipKedaluwarsa(db: any): Promise<number> {
  if (!db) return 0;
  try {
    const res = await db
      .prepare("DELETE FROM arsip_terhapus WHERE kedaluwarsa_pada <= datetime('now')")
      .run();
    return res.meta?.changes || 0;
  } catch (err) {
    console.warn("[sampah] pembersihan_arsip_gagal:", err);
    return 0;
  }
}

/**
 * Mengambil daftar data yang sedang tersimpan di arsip (belum kedaluwarsa)
 */
export async function ambilDaftarArsip(db: any): Promise<ArsipItem[]> {
  if (!db) return [];
  try {
    await bersihkanArsipKedaluwarsa(db);
    const res = await db
      .prepare("SELECT * FROM arsip_terhapus WHERE kedaluwarsa_pada > datetime('now') ORDER BY dihapus_pada DESC")
      .all();
    return (res.results as ArsipItem[]) || [];
  } catch (err) {
    console.warn("[sampah] ambil_daftar_arsip_gagal:", err);
    return [];
  }
}

/**
 * Memulihkan data dari arsip_terhapus kembali ke tabel asalnya (konten / pendaftar)
 */
export async function pulihkanDataTerhapus(
  db: any,
  idArsip: number,
  dipulihkanOleh: string = "superadmin",
  peran: string = "superadmin"
): Promise<{ ok: boolean; pesan: string; judul?: string }> {
  if (!db) return { ok: false, pesan: "Basis data tidak tersedia." };

  try {
    const item: ArsipItem | null = await db
      .prepare("SELECT * FROM arsip_terhapus WHERE id = ? LIMIT 1")
      .bind(idArsip)
      .first();

    if (!item) {
      return { ok: false, pesan: "Data arsip tidak ditemukan atau sudah kedaluwarsa." };
    }

    const snapshot = JSON.parse(item.payload_json);

    if (item.tabel_asal === "konten") {
      // Pulihkan ke tabel konten
      const contentId = item.id_data_asal;
      const tipe = item.tipe_atau_kelompok || snapshot.tipe || "konten";
      const dataJson = typeof snapshot.data === "string" ? snapshot.data : JSON.stringify(snapshot.data || snapshot);
      const urutan = typeof snapshot.urutan === "number" ? snapshot.urutan : 1;
      const tampilkan = snapshot.tampilkan === 0 ? 0 : 1;

      await db
        .prepare(`
          INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
          VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'), ?)
          ON CONFLICT(id) DO UPDATE SET
            tipe = excluded.tipe,
            data = excluded.data,
            urutan = excluded.urutan,
            tampilkan = excluded.tampilkan,
            diubah_pada = datetime('now'),
            diubah_oleh = excluded.diubah_oleh
        `)
        .bind(contentId, tipe, dataJson, urutan, tampilkan, dipulihkanOleh)
        .run();
    } else if (item.tabel_asal === "pendaftar") {
      // Pulihkan ke tabel pendaftar
      const p = snapshot;
      await db
        .prepare(`
          INSERT INTO pendaftar (
            id, nama_anak, nama_orang_tua, nomor_whatsapp, tanggal_lahir,
            jenis_kelamin, status, catatan_admin, email_terkirim, dibuat_pada, diubah_pada
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            nama_anak = excluded.nama_anak,
            nama_orang_tua = excluded.nama_orang_tua,
            nomor_whatsapp = excluded.nomor_whatsapp,
            tanggal_lahir = excluded.tanggal_lahir,
            jenis_kelamin = excluded.jenis_kelamin,
            status = excluded.status,
            catatan_admin = excluded.catatan_admin,
            email_terkirim = excluded.email_terkirim,
            diubah_pada = datetime('now')
        `)
        .bind(
          item.id_data_asal,
          p.nama_anak || item.judul_ringkas,
          p.nama_orang_tua || "",
          p.nomor_whatsapp || "",
          p.tanggal_lahir || null,
          p.jenis_kelamin || null,
          p.status || "baru",
          p.catatan_admin || null,
          p.email_terkirim ?? 1
        )
        .run();
    }

    // Hapus dari arsip_terhapus setelah berhasil dipulihkan
    await db
      .prepare("DELETE FROM arsip_terhapus WHERE id = ?")
      .bind(idArsip)
      .run();

    // Catat log aktivitas
    await recordActivity(
      db,
      dipulihkanOleh,
      peran,
      "Pemulihan Data (Undo)",
      `Memulihkan data "${item.judul_ringkas}" (${item.tabel_asal})`
    );

    return { ok: true, pesan: `Data "${item.judul_ringkas}" berhasil dikembalikan.`, judul: item.judul_ringkas };
  } catch (err: any) {
    console.error("[sampah] pulihkan_data_gagal:", err);
    return { ok: false, pesan: "Gagal memulihkan data: " + (err.message || String(err)) };
  }
}

/**
 * Menghapus permanen suatu item dari arsip_terhapus secara langsung
 */
export async function hapusPermanenData(
  db: any,
  idArsip: number,
  dihapusOleh: string = "superadmin",
  peran: string = "superadmin"
): Promise<{ ok: boolean; pesan: string }> {
  if (!db) return { ok: false, pesan: "Basis data tidak tersedia." };

  try {
    const item: ArsipItem | null = await db
      .prepare("SELECT * FROM arsip_terhapus WHERE id = ? LIMIT 1")
      .bind(idArsip)
      .first();

    if (!item) {
      return { ok: false, pesan: "Data sudah tidak ada di arsip." };
    }

    await db
      .prepare("DELETE FROM arsip_terhapus WHERE id = ?")
      .bind(idArsip)
      .run();

    await recordActivity(
      db,
      dihapusOleh,
      peran,
      "Hapus Permanen",
      `Menghapus permanen data "${item.judul_ringkas}" (${item.tabel_asal}) dari arsip`
    );

    return { ok: true, pesan: `Data "${item.judul_ringkas}" telah dihapus permanen.` };
  } catch (err: any) {
    console.error("[sampah] hapus_permanen_gagal:", err);
    return { ok: false, pesan: "Gagal menghapus permanen: " + (err.message || String(err)) };
  }
}

/**
 * Memeriksa apakah suatu ID atau path media masih tercantum di arsip_terhapus yang aktif
 */
export async function isMediaInArsip(db: any, mediaId: string): Promise<boolean> {
  if (!db || !mediaId) return false;
  try {
    const rows = await db
      .prepare("SELECT payload_json FROM arsip_terhapus WHERE kedaluwarsa_pada > datetime('now')")
      .all();
    for (const r of (rows.results as any[]) || []) {
      if (typeof r.payload_json === "string" && r.payload_json.includes(mediaId)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
