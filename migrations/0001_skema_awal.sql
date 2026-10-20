-- Migrasi 0001: Skema Awal Basis Data PAUD Sinar Kasih (Cloudflare D1)
-- Tabel konten: Menampung seluruh data teks dan model konten profil sekolah
CREATE TABLE IF NOT EXISTS konten (
  id TEXT PRIMARY KEY,
  tipe TEXT NOT NULL,
  data TEXT NOT NULL,
  urutan INTEGER,
  tampilkan INTEGER NOT NULL DEFAULT 1,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diubah_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diubah_oleh TEXT NOT NULL DEFAULT 'sistem'
);

-- Indeks komposit untuk kueri cepat berdasarkan tipe dan urutan
CREATE INDEX IF NOT EXISTS idx_konten_tipe_urutan ON konten (tipe, urutan);

-- Tabel media: Menampung berkas biner/BLOB dan metadata media teroptimasi (Tahap C)
CREATE TABLE IF NOT EXISTS media (
  id TEXT NOT NULL,
  varian TEXT NOT NULL CHECK(varian IN ('besar', 'kecil')),
  tipe_mime TEXT NOT NULL,
  ukuran INTEGER NOT NULL,
  lebar INTEGER,
  tinggi INTEGER,
  data BLOB NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id, varian)
);

CREATE INDEX IF NOT EXISTS idx_media_id ON media (id);
