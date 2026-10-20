-- Migrasi 0002: Autentikasi Admin, Sesi di D1, dan Pembatasan Percobaan Login
-- Tabel sesi: Menampung data sesi aktif admin tanpa menggunakan Cloudflare KV
CREATE TABLE IF NOT EXISTS sesi (
  id TEXT PRIMARY KEY,
  csrf_token TEXT NOT NULL,
  dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  kedaluwarsa_pada DATETIME NOT NULL,
  data TEXT
);

CREATE INDEX IF NOT EXISTS idx_sesi_kedaluwarsa ON sesi (kedaluwarsa_pada);

-- Tabel login_gagal: Pembatasan laju percobaan (rate limiting) per hash pengunjung dan global
-- Tanpa menyimpan IP mentah (hashing menggunakan garam harian)
CREATE TABLE IF NOT EXISTS login_gagal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pengunjung_hash TEXT NOT NULL,
  waktu DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_login_gagal_pengunjung_waktu ON login_gagal (pengunjung_hash, waktu);
CREATE INDEX IF NOT EXISTS idx_login_gagal_waktu ON login_gagal (waktu);
