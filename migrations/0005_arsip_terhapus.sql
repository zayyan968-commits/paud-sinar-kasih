-- migrations/0005_arsip_terhapus.sql
-- Mekanisme Cadangan Penghapusan (Recycle Bin / Arsip Terhapus) dengan Retensi 7 Hari

CREATE TABLE IF NOT EXISTS arsip_terhapus (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tabel_asal TEXT NOT NULL CHECK (tabel_asal IN ('konten', 'pendaftar')),
  id_data_asal TEXT NOT NULL,
  tipe_atau_kelompok TEXT,
  judul_ringkas TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  dihapus_oleh TEXT NOT NULL,
  dihapus_pada TEXT NOT NULL DEFAULT (datetime('now')),
  kedaluwarsa_pada TEXT NOT NULL DEFAULT (datetime('now', '+7 days'))
);

CREATE INDEX IF NOT EXISTS idx_arsip_terhapus_tabel ON arsip_terhapus (tabel_asal, id_data_asal);
CREATE INDEX IF NOT EXISTS idx_arsip_terhapus_kedaluwarsa ON arsip_terhapus (kedaluwarsa_pada);
