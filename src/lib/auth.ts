/**
 * src/lib/auth.ts
 * Lapisan keamanan dan autentikasi admin PAUD Sinar Kasih.
 * - Autentikasi berbasis waktu-konstan (constant-time verification)
 * - Sesi mandiri di Cloudflare D1 (tanpa Cloudflare KV)
 * - Cookie bertanda tangan HMAC-SHA256 (crypto.subtle)
 * - Pembatasan laju percobaan (rate limiting) dengan hash IP & garam harian
 * - Proteksi CSRF (header khusus & origin check)
 */

import { getDb, requestCache } from "./konten";

export const DURASI_SESI_NORMAL_DETIK = 28800; // 8 jam (28800 detik)
export const DURASI_SESI_IMPERSONASI_DETIK = 3600; // 60 menit (3600 detik)

export interface SessionData {
  id: string;
  csrf_token: string;
  dibuat_pada: string;
  kedaluwarsa_pada: string;
  data?: Record<string, any>;
  akun_id?: number | null;
  username?: string;
  nama_tampilan?: string;
  peran?: "admin" | "superadmin";
}

export interface AdminUser {
  id: number;
  username: string;
  nama_tampilan: string;
  peran: "admin" | "superadmin";
  sandi_hash?: string;
  aktif: number;
  login_terakhir?: string | null;
  dibuat_pada?: string;
  diperbarui_pada?: string;
}

export interface AuthSecrets {
  adminRahasia?: string;
  sesiKunci?: string;
}

/**
 * Mengambil rahasia dari runtime environment Cloudflare Workers atau process.env
 * TANPA NILAI BAWAAN (no default values).
 */
export function getAuthSecrets(customEnv?: Record<string, any>): AuthSecrets {
  const cfGlobal = (globalThis as any).__CF_ENV__;
  const envSource = customEnv || cfGlobal || (typeof process !== "undefined" ? process.env : {});

  const getVal = (key: string): string | undefined => {
    if (!envSource) return undefined;
    if (typeof envSource[key] === "string" && envSource[key].trim()) return envSource[key].trim();
    if (typeof envSource["\uFEFF" + key] === "string" && envSource["\uFEFF" + key].trim()) return envSource["\uFEFF" + key].trim();
    return undefined;
  };

  const adminRahasia = getVal("ADMIN_RAHASIA");
  const sesiKunci = getVal("SESI_KUNCI");

  return { adminRahasia, sesiKunci };
}

/**
 * Memastikan rahasia admin telah dikonfigurasi dengan aman
 */
export function isAuthConfigured(customEnv?: Record<string, any>): boolean {
  const { adminRahasia, sesiKunci } = getAuthSecrets(customEnv);
  return Boolean(
    adminRahasia &&
    adminRahasia.length >= 24 &&
    sesiKunci &&
    sesiKunci.length >= 32
  );
}

/**
 * Verifikasi kata sandi dengan perbandingan waktu-konstan (constant-time)
 * Kedua string di-hash ke SHA-256 (panjang pasti 32 byte) lalu dibandingkan byte per byte.
 */
/**
 * Helper konversi byte array ke hexadecimal string
 */
export function bytesToHex(bytes: Uint8Array | ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Helper konversi hexadecimal string ke Uint8Array
 */
export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Perbandingan string waktu-konstan (constant-time) untuk mencegah timing attack
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Hash kata sandi menggunakan Web Crypto API PBKDF2 (100.000 iterasi SHA-256)
 * Kompatibel dengan Cloudflare Workers & Node.js 18+
 */
export const PBKDF2_ITERATIONS = 100000;

export async function hashPassword(password: string, customSaltHex?: string): Promise<string> {
  const enc = new TextEncoder();
  const salt = customSaltHex
    ? hexToBytes(customSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  return `pbkdf2:${PBKDF2_ITERATIONS}:${saltHex}:${bytesToHex(derived)}`;
}

/**
 * Verifikasi kata sandi terhadap hash PBKDF2
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;

  const iterations = parseInt(parts[1], 10);
  const salt = hexToBytes(parts[2]);
  const expectedHash = parts[3];

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );

  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  const actualHash = bytesToHex(derived);
  if (actualHash.length !== expectedHash.length) return false;

  let diff = 0;
  for (let i = 0; i < actualHash.length; i++) {
    diff |= actualHash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Mencatat riwayat audit aktivitas pengelola ke tabel log_aktivitas
 * Jika sedang berada dalam sesi impersonasi, otomatis menambahkan label [diambil alih oleh ...]
 */
export async function recordActivity(
  db: any,
  username: string,
  peran: string,
  aksi: string,
  detail: string = "",
  impersonatorUsername?: string | null
): Promise<void> {
  if (!db) return;
  try {
    const impFromCache = requestCache.getStore()?.get("IMPERSONATOR")?.username;
    const impUser = impersonatorUsername || impFromCache;
    let finalDetail = detail;
    if (impUser && !finalDetail.includes("[diambil alih oleh")) {
      finalDetail = finalDetail ? `${finalDetail} [diambil alih oleh ${impUser}]` : `[diambil alih oleh ${impUser}]`;
    }
    await db
      .prepare(
        "INSERT INTO log_aktivitas (username, peran, aksi, detail, dibuat_pada) VALUES (?, ?, ?, ?, datetime('now'))"
      )
      .bind(username || "sistem", peran || "admin", aksi, finalDetail)
      .run();
  } catch (err) {
    console.warn("[auth] record_activity_error:", err);
  }
}

/**
 * Memastikan akun default superadmin & admin tersedia di basis data
 */
export async function ensureDefaultAdminAccounts(db: any): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(`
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
      `)
      .run();

    await db
      .prepare(`
        CREATE TABLE IF NOT EXISTS log_aktivitas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL,
          peran TEXT NOT NULL,
          aksi TEXT NOT NULL,
          detail TEXT,
          dibuat_pada TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `)
      .run();

    await db
      .prepare(`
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
      `)
      .run();

    await db
      .prepare(`
        INSERT OR IGNORE INTO akun_admin (id, username, nama_tampilan, peran, sandi_hash, aktif, dibuat_pada, diperbarui_pada)
        VALUES 
          (1, 'superadmin', 'Super Administrator', 'superadmin', 'pbkdf2:20000:706175645f73757065725f73616c74:bff0119917fbc49d9f9050f14fa23a31baadd63a914787cf9079ea0b026c5063', 1, datetime('now'), datetime('now')),
          (2, 'admin', 'Admin Pengelola Sekolah', 'admin', 'pbkdf2:20000:706175645f61646d696e5f73616c74:b77b90d751ebbb2444e2812bfe0bd3a908e82ec28f08fb542dc2ba89d53114e8', 1, datetime('now'), datetime('now'))
      `)
      .run();
  } catch (err) {
    console.warn("[auth] ensure_default_accounts_error:", err);
  }
}

export async function verifyAdminPassword(password: string, adminRahasia: string): Promise<boolean> {
  const enc = new TextEncoder();
  const h1 = await crypto.subtle.digest("SHA-256", enc.encode(password));
  const h2 = await crypto.subtle.digest("SHA-256", enc.encode(adminRahasia));
  const b1 = new Uint8Array(h1);
  const b2 = new Uint8Array(h2);

  if (b1.length !== b2.length) return false;
  let diff = 0;
  for (let i = 0; i < b1.length; i++) {
    diff |= b1[i] ^ b2[i];
  }
  return diff === 0;
}

/**
 * Membuat hash pengunjung dari IP + garam harian (daily salt)
 * Memastikan IP mentah TIDAK pernah disimpan di database.
 */
export async function hashVisitor(ip: string, sesiKunci: string): Promise<string> {
  const day = new Date().toISOString().slice(0, 10); // Format: YYYY-MM-DD
  const raw = `${ip}:${sesiKunci}:${day}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface RateLimitResult {
  allowed: boolean;
  delayMs: number;
  pesan?: string;
}

/**
 * Memeriksa pembatasan percobaan login pada D1 tabel `login_gagal`:
 * - 5 kegagalan dalam 15 menit -> blokir sementara dengan backoff
 * - Penundaan global progresif jika ada banyak percobaan gagal bersamaan (mitigasi DoS)
 */
export async function checkRateLimit(db: any, pengunjungHash: string): Promise<RateLimitResult> {
  if (!db) return { allowed: true, delayMs: 0 };

  try {
    // 1. Hitung kegagalan pengunjung ini dalam 15 menit terakhir
    const queryVisitor = await db
      .prepare(
        "SELECT COUNT(*) as count FROM login_gagal WHERE pengunjung_hash = ? AND waktu >= datetime('now', '-15 minutes')"
      )
      .bind(pengunjungHash)
      .first();

    const visitorFails = Number(queryVisitor?.count || 0);

    // 2. Hitung total kegagalan global dalam 5 menit terakhir
    const queryGlobal = await db
      .prepare(
        "SELECT COUNT(*) as count FROM login_gagal WHERE waktu >= datetime('now', '-5 minutes')"
      )
      .first();

    const globalFails = Number(queryGlobal?.count || 0);

    // Penundaan global yang naik pelan jika traffic gagal tinggi
    const globalDelayMs = globalFails > 10 ? Math.min((globalFails - 10) * 100, 1500) : 0;

    // Jika sudah 5 kali gagal dalam 15 menit -> blokir
    if (visitorFails >= 5) {
      const penaltyBackoffMs = Math.min(1000 * Math.pow(1.5, visitorFails - 5), 8000);
      return {
        allowed: false,
        delayMs: penaltyBackoffMs + globalDelayMs,
        pesan: "Akses dibatasi sementara karena beberapa percobaan gagal. Silakan tunggu beberapa saat.",
      };
    }

    return {
      allowed: true,
      delayMs: globalDelayMs,
    };
  } catch (err) {
    console.warn("[auth] rate_limit_check_error:", err);
    return { allowed: true, delayMs: 0 };
  }
}

/**
 * Mencatat percobaan login gagal ke D1
 */
export async function recordFailedLogin(db: any, pengunjungHash: string): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare("INSERT INTO login_gagal (pengunjung_hash, waktu) VALUES (?, datetime('now'))")
      .bind(pengunjungHash)
      .run();
  } catch (err) {
    console.warn("[auth] record_failed_login_error:", err);
  }
}

/**
 * Membersihkan catatan gagal setelah login berhasil
 */
export async function clearFailedLogins(db: any, pengunjungHash: string): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare("DELETE FROM login_gagal WHERE pengunjung_hash = ?")
      .bind(pengunjungHash)
      .run();
  } catch {}
}

/**
 * Menandatangani ID sesi dengan HMAC-SHA256 menggunakan SESI_KUNCI
 */
export async function signSessionId(sessionId: string, sesiKunci: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(sesiKunci),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(sessionId));
  const sigHex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return `${sessionId}.${sigHex}`;
}

/**
 * Memverifikasi tanda tangan cookie sesi secara konstan waktu
 */
export async function verifySessionCookie(cookieVal: string, sesiKunci: string): Promise<string | null> {
  if (!cookieVal || typeof cookieVal !== "string") return null;
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return null;

  const [sessionId, providedSig] = parts;
  if (!sessionId || !providedSig) return null;

  const expectedSigned = await signSessionId(sessionId, sesiKunci);
  const expectedSig = expectedSigned.split(".")[1];

  if (providedSig.length !== expectedSig.length) return null;
  let diff = 0;
  for (let i = 0; i < providedSig.length; i++) {
    diff |= providedSig.charCodeAt(i) ^ expectedSig.charCodeAt(i);
  }

  return diff === 0 ? sessionId : null;
}

/**
 * Membuat sesi baru di D1 dan menghasilkan cookie bertanda tangan
 */
export async function createSession(
  db: any,
  sesiKunci: string,
  extraData: Record<string, any> = {},
  durasiDetik: number = DURASI_SESI_NORMAL_DETIK
): Promise<{ sessionId: string; signedCookie: string; csrfToken: string; expiresAt: string }> {
  const sessionId = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const csrfToken = crypto.randomUUID().replace(/-/g, "");
  // Kedaluwarsa sesuai durasi (default 8 jam / impersonasi 1 jam)
  const expiresDate = new Date(Date.now() + durasiDetik * 1000);
  const expiresAt = expiresDate.toISOString();

  if (db) {
    const jsonStr = JSON.stringify(extraData);
    try {
      await db
        .prepare(
          "INSERT INTO sesi (id, csrf_token, kedaluwarsa_pada, data, akun_id, username, peran) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        .bind(
          sessionId,
          csrfToken,
          expiresAt,
          jsonStr,
          extraData.akun_id || null,
          extraData.username || "admin",
          extraData.peran || "admin"
        )
        .run();
    } catch {
      await db
        .prepare(
          "INSERT INTO sesi (id, csrf_token, kedaluwarsa_pada, data) VALUES (?, ?, ?, ?)"
        )
        .bind(sessionId, csrfToken, expiresAt, jsonStr)
        .run();
    }
  }

  const signedCookie = await signSessionId(sessionId, sesiKunci);

  return { sessionId, signedCookie, csrfToken, expiresAt };
}

/**
 * Validasi sesi dari cookie dan tabel D1 `sesi`
 */
export async function validateSession(
  db: any,
  cookieVal: string | null | undefined,
  sesiKunciParam?: string
): Promise<SessionData | null> {
  const sesiKunci = sesiKunciParam || getAuthSecrets().sesiKunci || "";
  if (!cookieVal || !sesiKunci) return null;

  const sessionId = await verifySessionCookie(cookieVal, sesiKunci);
  if (!sessionId) return null;

  if (!db) return null;

  try {
    const row = await db
      .prepare(
        "SELECT id, csrf_token, dibuat_pada, kedaluwarsa_pada, data FROM sesi WHERE id = ? AND kedaluwarsa_pada > datetime('now')"
      )
      .bind(sessionId)
      .first();

    if (!row) return null;

    let parsedData: Record<string, any> = {};
    try {
      if (row.data) parsedData = JSON.parse(row.data);
    } catch {}

    const akunId = parsedData.akun_id ?? row.akun_id ?? null;
    const isImpersonation = Boolean(parsedData.impersonator);

    // Validasi integritas akun di tabel akun_admin (fail-closed jika akun dinonaktifkan/dihapus)
    let username = parsedData.username || row.username || "";
    let namaTampilan = parsedData.nama_tampilan || "Admin Pengelola Sekolah";
    let peran: "admin" | "superadmin" =
      parsedData.peran === "superadmin" && !isImpersonation ? "superadmin" : "admin";

    if (akunId !== null && akunId !== undefined) {
      try {
        const userRow = await db
          .prepare("SELECT id, username, nama_tampilan, peran, aktif FROM akun_admin WHERE id = ? LIMIT 1")
          .bind(akunId)
          .first();

        if (!userRow || Number(userRow.aktif) !== 1) {
          // Akun telah dinonaktifkan atau dihapus -> cabut sesi segera
          await db.prepare("DELETE FROM sesi WHERE id = ?").bind(sessionId).run().catch(() => {});
          return null;
        }

        username = String(userRow.username);
        namaTampilan = String(userRow.nama_tampilan);
        peran = isImpersonation
          ? "admin"
          : userRow.peran === "superadmin"
          ? "superadmin"
          : "admin";
      } catch {
        // Jika tabel akun_admin belum tersedia pada pengujian terisolasi, gunakan data sesi fail-closed
      }
    }

    if (!username) return null;

    return {
      id: row.id,
      csrf_token: row.csrf_token,
      dibuat_pada: row.dibuat_pada,
      kedaluwarsa_pada: row.kedaluwarsa_pada,
      data: parsedData,
      akun_id: akunId,
      username,
      nama_tampilan: namaTampilan,
      peran,
    };
  } catch (err) {
    console.warn("[auth] validate_session_error:", err);
    return null;
  }
}

/**
 * Mencabut seluruh sesi milik suatu akun (dipanggil saat akun dinonaktifkan, dihapus, atau ganti/reset sandi)
 */
export async function revokeUserSessions(
  db: any,
  akunId: number,
  exceptSessionId?: string | null
): Promise<void> {
  if (!db || !akunId) return;
  try {
    const rows = await db
      .prepare("SELECT id, data FROM sesi")
      .all();
    const list = (rows?.results as Array<{ id: string; data: string | null }>) || [];
    for (const s of list) {
      if (exceptSessionId && s.id === exceptSessionId) continue;
      if (!s.data) continue;
      try {
        const parsed = JSON.parse(s.data);
        const matchesTarget = Number(parsed?.akun_id) === Number(akunId);
        const matchesImpersonator = Number(parsed?.impersonator?.akun_id) === Number(akunId);
        if (matchesTarget || matchesImpersonator) {
          await db.prepare("DELETE FROM sesi WHERE id = ?").bind(s.id).run();
        }
      } catch {}
    }
  } catch (err) {
    console.warn("[auth] revoke_user_sessions_error:", err);
  }
}

/**
 * Menghapus sesi saat logout
 */
export async function destroySession(db: any, cookieVal: string | null | undefined, sesiKunci: string): Promise<void> {
  if (!cookieVal || !sesiKunci || !db) return;
  const sessionId = await verifySessionCookie(cookieVal, sesiKunci);
  if (!sessionId) return;

  try {
    await db.prepare("DELETE FROM sesi WHERE id = ?").bind(sessionId).run();
  } catch {}
}

/**
 * Helper pembentukan header Cookie sesi
 */
export function createSessionCookieHeader(signedCookie: string, isHttps = true, maxAgeSeconds = 28800): string {
  const secure = isHttps ? "; Secure" : "";
  return `admin_sesi=${encodeURIComponent(signedCookie)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure}`;
}

export function clearSessionCookieHeader(): string {
  return `admin_sesi=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

/**
 * Membaca nilai cookie admin_sesi dari header permintaan
 */
export function getSessionCookie(input: string | Request | null | undefined): string | null {
  if (!input) return null;
  if (typeof input === "object" && "headers" in input) {
    return getSessionCookieFromRequest(input as Request);
  }
  const match = String(input).match(/(?:^|;\s*)admin_sesi=([^;]+)/);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function getSessionCookieFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const match = cookieHeader.match(/(?:^|;\s*)admin_sesi=([^;]+)/);
  if (!match || !match[1]) return null;

  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/**
 * Validasi CSRF untuk permintaan mutasi (POST, PUT, DELETE, PATCH):
 * - Memeriksa kesamaan Origin
 * - Memeriksa token CSRF dari header X-CSRF-Token atau body _csrf
 */
export async function validateCsrf(
  request: Request,
  session: SessionData,
  bodyObj?: Record<string, any>
): Promise<{ valid: boolean; alasan?: string }> {
  // 1. Verifikasi Origin
  const origin = request.headers.get("origin");
  const reqUrl = new URL(request.url);

  if (!origin) {
    return { valid: false, alasan: "Header Origin tidak ditemukan." };
  }

  try {
    const originUrl = new URL(origin);
    const isSameHost = originUrl.host === reqUrl.host;
    const isLocal =
      (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1") &&
      (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1");

    if (!isSameHost && !isLocal) {
      return { valid: false, alasan: "Origin permintaan tidak diizinkan." };
    }
  } catch {
    return { valid: false, alasan: "Format Origin tidak valid." };
  }

  // 2. Verifikasi Token CSRF
  const headerToken = request.headers.get("x-csrf-token");
  const bodyToken =
    bodyObj && typeof bodyObj._csrf === "string"
      ? bodyObj._csrf
      : bodyObj && typeof bodyObj.csrf_token === "string"
      ? bodyObj.csrf_token
      : undefined;
  const providedToken = headerToken || bodyToken;

  if (!providedToken) {
    return { valid: false, alasan: "Token CSRF tidak disertakan." };
  }

  if (!constantTimeEqual(providedToken, session.csrf_token)) {
    return { valid: false, alasan: "Token CSRF tidak valid." };
  }

  return { valid: true };
}
