-- migrations/0003_pendaftar_pengaturan.sql
-- Skema tabel pendaftar dan pengaturan pendaftaran PAUD Sinar Kasih

-- 1. Tabel Pendaftar
-- Dilarang menyimpan IP, user agent, atau kolom di luar yang ditentukan
CREATE TABLE IF NOT EXISTS pendaftar (
  id TEXT PRIMARY KEY,
  dibuat_pada TEXT NOT NULL,
  nama_anak TEXT NOT NULL,
  tanggal_lahir TEXT NOT NULL,
  jenjang TEXT NOT NULL,
  nama_ortu TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  email TEXT,
  catatan TEXT,
  status TEXT NOT NULL DEFAULT 'baru',
  catatan_admin TEXT,
  email_terkirim INTEGER NOT NULL DEFAULT 0,
  diubah_pada TEXT NOT NULL,
  diubah_oleh TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pendaftar_dibuat_pada ON pendaftar (dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS idx_pendaftar_status ON pendaftar (status);

-- 2. Tabel Pengaturan (Buka/Tutup, Tanggal WITA, Pengumuman, Pesan Tutup)
CREATE TABLE IF NOT EXISTS pengaturan (
  kunci TEXT PRIMARY KEY,
  nilai TEXT
);

-- Nilai bawaan pengaturan pendaftaran
INSERT OR IGNORE INTO pengaturan (kunci, nilai) VALUES
  ('pendaftaran_buka', 'ya'),
  ('mulai', ''),
  ('selesai', ''),
  ('pengumuman_judul', ''),
  ('pengumuman_isi', ''),
  ('pesan_tutup', 'Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.');
