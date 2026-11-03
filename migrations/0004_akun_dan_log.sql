-- migrations/0004_akun_dan_log.sql
-- Skema Autentikasi Multi-Akun Berbasis Peran (RBAC) dan Log Aktivitas Audit

-- 1. Tabel akun_admin: Mengelola identitas pengguna (Superadmin & Admin Sekolah)
CREATE TABLE IF NOT EXISTS akun_admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  nama_tampilan TEXT NOT NULL,
  peran TEXT NOT NULL CHECK (peran IN ('admin', 'superadmin')) DEFAULT 'admin',
  sandi_hash TEXT NOT NULL,
  aktif INTEGER NOT NULL DEFAULT 1,
  login_terakhir TEXT,
  dibuat_pada TEXT NOT NULL DEFAULT (datetime('now')),
  diperbarui_pada TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_akun_admin_username ON akun_admin (username);
CREATE INDEX IF NOT EXISTS idx_akun_admin_peran ON akun_admin (peran);

-- 2. Tabel log_aktivitas: Mencatat riwayat audit aktivitas pengelola sistem
CREATE TABLE IF NOT EXISTS log_aktivitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  peran TEXT NOT NULL,
  aksi TEXT NOT NULL,
  detail TEXT,
  dibuat_pada TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_log_aktivitas_waktu ON log_aktivitas (dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS idx_log_aktivitas_username ON log_aktivitas (username);

-- 3. Akun Bawaan (Default Seed Idempoten)
-- Akun 1: Superadmin (superadmin / superadmin123)
-- Akun 2: Admin Sekolah (admin / admin123)
INSERT OR IGNORE INTO akun_admin (id, username, nama_tampilan, peran, sandi_hash, aktif, dibuat_pada, diperbarui_pada)
VALUES 
  (1, 'superadmin', 'Super Administrator', 'superadmin', 'pbkdf2:20000:706175645f73757065725f73616c74:bff0119917fbc49d9f9050f14fa23a31baadd63a914787cf9079ea0b026c5063', 1, datetime('now'), datetime('now')),
  (2, 'admin', 'Admin Pengelola Sekolah', 'admin', 'pbkdf2:20000:706175645f61646d696e5f73616c74:b77b90d751ebbb2444e2812bfe0bd3a908e82ec28f08fb542dc2ba89d53114e8', 1, datetime('now'), datetime('now'));
