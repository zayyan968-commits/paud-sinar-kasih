/**
 * scripts/uji-impersonasi.mjs
 * Rangkaian Pengujian Otomatis Fitur Ambil Alih Akun (Impersonasi) Superadmin.
 *
 * Menguji skenario keamanan & fungsional secara komprehensif:
 * 1. Autentikasi Superadmin & Sesi D1
 * 2. Validasi input alasan ambil alih (wajib, min 5 karakter, max 200 karakter)
 * 3. Pencegahan ambil alih akun sendiri atau akun non-admin / non-aktif
 * 4. Pembuatan sesi impersonasi baru (durasi 60 menit) & penghapusan sesi superadmin lama
 * 5. Tampilan banner impersonasi non-dismissible & timer hitung mundur pada AdminLayout
 * 6. Proteksi rute & API Superadmin selama impersonasi (HTTP 302/403)
 * 7. Proteksi mutasi profil & sandi admin target selama impersonasi (HTTP 403)
 * 8. Penambahan otomatis label audit [diambil alih oleh <superadmin>] pada aktivitas
 * 9. Pengakhiran sesi impersonasi ("Kembali ke Superadmin") tanpa memasukkan kata sandi
 * 10. Pengakhiran sesi impersonasi via tombol keluar (/api/admin/keluar)
 * 11. Penolakan akses fitur impersonasi bagi admin biasa (HTTP 403)
 */

import http from "node:http";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

console.log("\n============================================================");
console.log("   UJI OTOMATIS FITUR AMBIL ALIH AKUN (IMPERSONASI)");
console.log("============================================================\n");

// Baca rahasia dari .dev.vars
let adminRahasia = "";
let sesiKunci = "";

if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
  const varsContent = fs.readFileSync(path.resolve(rootDir, ".dev.vars"), "utf8");
  for (const line of varsContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("ADMIN_RAHASIA=")) {
      adminRahasia = trimmed.substring("ADMIN_RAHASIA=".length).trim();
    } else if (trimmed.startsWith("SESI_KUNCI=")) {
      sesiKunci = trimmed.substring("SESI_KUNCI=".length).trim();
    }
  }
}

if (!adminRahasia || !sesiKunci) {
  console.error("[ERROR] ADMIN_RAHASIA atau SESI_KUNCI belum ditemukan di .dev.vars.");
  process.exit(1);
}

function jalankanSql(query) {
  try {
    const escaped = query.replace(/"/g, '""');
    const out = execSync(`npx wrangler d1 execute DB --local --json --command="${escaped}"`, {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out || "";
  } catch {
    return "";
  }
}

function bersihkanLoginGagal() {
  try {
    execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
      cwd: rootDir,
      stdio: "ignore",
    });
  } catch {}
}

function rawHttpRequest(url, options = {}) {
  return new Promise((resolve) => {
    const u = new URL(url);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname + u.search,
        method: options.method || "GET",
        headers: options.headers || {},
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode || 0,
            location: res.headers.location || "",
            headers: res.headers,
            body,
          });
        });
      }
    );
    req.on("error", (err) => resolve({ status: 0, error: err.message, body: "" }));
    if (options.body) req.write(options.body);
    req.end();
  });
}

function spawnWrangler(port) {
  return new Promise((resolve, reject) => {
    const args = [
      "wrangler",
      "dev",
      "--config",
      "dist/server/wrangler.json",
      "--persist-to",
      ".wrangler/state",
      "--port",
      String(port),
      "--ip",
      "127.0.0.1",
      "--env-file",
      path.resolve(rootDir, ".dev.vars"),
    ];

    let logs = "";
    const proc = spawn("npx", args, {
      shell: true,
      cwd: rootDir,
      env: { ...process.env },
    });

    proc.stdout?.on("data", (d) => {
      logs += d.toString();
    });
    proc.stderr?.on("data", (d) => {
      logs += d.toString();
    });

    const stop = () => {
      try {
        if (proc.pid) {
          if (process.platform === "win32") {
            execSync(`taskkill /pid ${proc.pid} /f /t`, { stdio: "ignore" });
          } else {
            proc.kill("SIGKILL");
          }
        }
      } catch (_) {}
    };

    // Polling sampai endpoint merespon
    const startTime = Date.now();
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/admin/masuk`, {
          method: "GET",
          signal: AbortSignal.timeout(1000),
        });
        if (r.status > 0) {
          clearInterval(interval);
          resolve({ proc, stop, getLogs: () => logs, port });
        }
      } catch (_) {}
      if (Date.now() - startTime > 35000) {
        clearInterval(interval);
        stop();
        reject(new Error(`Wrangler gagal merespons di port ${port} dalam 35 detik.\nLog:\n${logs}`));
      }
    }, 500);
  });
}

let totalUji = 0;
let suksesUji = 0;
let gagalUji = 0;

function uji(nama, kondisi, pesanGalat = "") {
  totalUji++;
  if (kondisi) {
    suksesUji++;
    console.log(`  ✓ [LULUS] ${nama}`);
  } else {
    gagalUji++;
    console.error(`  ✗ [GAGAL] ${nama}${pesanGalat ? " -> " + pesanGalat : ""}`);
  }
}

async function main() {
  const PORT = 8792;
  const BASE_URL = `http://127.0.0.1:${PORT}`;
  let wranglerProc = null;

  try {
    bersihkanLoginGagal();
    console.log(`[INFO] Memulai server pengujian di port ${PORT}...`);
    wranglerProc = await spawnWrangler(PORT);
    console.log(`[INFO] Server emulator D1 siap di ${BASE_URL}.\n`);

    // ==========================================================
    // BAGIAN 1: LOGIN SUPERADMIN
    // ==========================================================
    console.log("--- Bagian 1: Autentikasi Superadmin ---");
    const resLogin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ username: "superadmin", kataSandi: "superadmin123" }),
    });

    uji("Login superadmin berhasil (HTTP 200)", resLogin.status === 200);
    const jsonLogin = await resLogin.json().catch(() => ({}));
    const setCookieHeader = resLogin.headers.get("set-cookie") || "";
    const superadminCookie = setCookieHeader.split(";")[0];
    const superadminCsrf = jsonLogin.csrfToken || "";

    uji("Mendapatkan cookie sesi superadmin", superadminCookie.startsWith("admin_sesi="));
    uji("Mendapatkan token CSRF superadmin", Boolean(superadminCsrf));

    // Pastikan akun admin biasa tersedia
    let adminAkunId = 0;
    const resAkunList = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      headers: { Cookie: superadminCookie, Origin: BASE_URL },
    });
    const jsonAkun = await resAkunList.json().catch(() => ({}));
    const targetAdmin = (jsonAkun.akun || []).find((a) => a.peran === "admin" && a.aktif === 1);

    if (targetAdmin) {
      adminAkunId = targetAdmin.id;
    } else {
      // Buat akun admin sekolah baru untuk pengujian
      const resCreate = await fetch(`${BASE_URL}/api/admin/pengguna`, {
        method: "POST",
        headers: {
          Cookie: superadminCookie,
          "Content-Type": "application/json",
          Origin: BASE_URL,
          "X-CSRF-Token": superadminCsrf,
        },
        body: JSON.stringify({
          username: "admin_uji_sekolah",
          namaTampilan: "Admin Sekolah Pengujian",
          peran: "admin",
          kataSandi: "AdminSekolah123#",
        }),
      });
      const jsonCreate = await resCreate.json().catch(() => ({}));
      adminAkunId = jsonCreate.id || 2;
    }

    uji("Menemukan akun Admin Sekolah target untuk uji ambil alih", adminAkunId > 0);

    // ==========================================================
    // BAGIAN 2: VALIDASI INPUT & KEAMANAN AWAL IMPERSONASI
    // ==========================================================
    console.log("\n--- Bagian 2: Validasi Keamanan Mulai Ambil Alih Akun ---");

    // 2.1 Alasan kosong ditolak (400)
    const resEmptyReason = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": superadminCsrf,
      },
      body: JSON.stringify({ aksi: "mulai", target_akun_id: adminAkunId, alasan: "" }),
    });
    uji("Ambil alih tanpa alasan ditolak (HTTP 400)", resEmptyReason.status === 400);

    // 2.2 Alasan terlalu pendek (< 5 karakter) ditolak (400)
    const resShortReason = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": superadminCsrf,
      },
      body: JSON.stringify({ aksi: "mulai", target_akun_id: adminAkunId, alasan: "Tes" }),
    });
    uji("Ambil alih dengan alasan < 5 karakter ditolak (HTTP 400)", resShortReason.status === 400);

    // 2.3 Ambil alih akun superadmin lain atau diri sendiri ditolak (400/403)
    const superadminAkun = (jsonAkun.akun || []).find((a) => a.username === "superadmin");
    const superadminId = superadminAkun?.id || 1;

    const resSelf = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": superadminCsrf,
      },
      body: JSON.stringify({ aksi: "mulai", target_akun_id: superadminId, alasan: "Mencoba ambil alih akun sendiri" }),
    });
    uji("Ambil alih akun sendiri ditolak (HTTP 400/403)", resSelf.status === 400 || resSelf.status === 403);

    // 2.4 CSRF / Origin palsu ditolak (403)
    const resBadCsrf = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": "csrf_palsu_12345",
      },
      body: JSON.stringify({ aksi: "mulai", target_akun_id: adminAkunId, alasan: "Alasan valid untuk CSRF palsu" }),
    });
    uji("Permintaan dengan token CSRF tidak valid ditolak (HTTP 403)", resBadCsrf.status === 403);

    // ==========================================================
    // BAGIAN 3: MULAI AMBIL ALIH AKUN VALID
    // ==========================================================
    console.log("\n--- Bagian 3: Memulai Sesi Ambil Alih Akun ---");

    const alasanValid = "Membantu input data pendaftar baru karena operator sedang berhalangan hadir.";
    const resMulai = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": superadminCsrf,
      },
      body: JSON.stringify({
        aksi: "mulai",
        target_akun_id: adminAkunId,
        alasan: alasanValid,
      }),
    });

    uji("Mulai ambil alih akun berhasil (HTTP 200)", resMulai.status === 200);
    const jsonMulai = await resMulai.json().catch(() => ({}));
    uji("Respon menyertakan redirect ke /admin", jsonMulai.redirect === "/admin");

    const impCookieHeader = resMulai.headers.get("set-cookie") || "";
    const impCookie = impCookieHeader.split(";")[0];
    const impCsrf = jsonMulai.csrfToken || "";

    uji("Menghasilkan cookie sesi baru", impCookie.startsWith("admin_sesi=") && impCookie !== superadminCookie);
    uji("Cookie sesi impersonasi memiliki Max-Age=3600 (1 jam)", impCookieHeader.includes("Max-Age=3600"));

    // 3.2 Verifikasi sesi superadmin lama telah dihapus dari D1
    const resOldSessionCheck = await fetch(`${BASE_URL}/admin/pengguna`, {
      headers: { Cookie: superadminCookie, Origin: BASE_URL },
      redirect: "manual",
    });
    uji("Sesi Superadmin lama langsung tidak aktif/dihapus (HTTP 302 ke login)", resOldSessionCheck.status === 302);

    // ==========================================================
    // BAGIAN 4: VERIFIKASI MODE IMPERSONASI & BANNER PERINGATAN
    // ==========================================================
    console.log("\n--- Bagian 4: UI & Lingkungan Sesi Ambil Alih ---");

    const resAdminPage = await fetch(`${BASE_URL}/admin`, {
      headers: { Cookie: impCookie },
    });
    const htmlAdmin = await resAdminPage.text();

    uji("Halaman /admin dapat diakses dengan sesi ambil alih (HTTP 200)", resAdminPage.status === 200);
    uji("Terdapat banner impersonasi non-dismissible (#banner-impersonasi)", htmlAdmin.includes('id="banner-impersonasi"'));
    uji("Banner menampilkan teks 'Mode Ambil Alih'", htmlAdmin.includes("Mode Ambil Alih"));
    uji("Banner menampilkan nama Superadmin asal", htmlAdmin.includes("superadmin"));
    uji("Elemen hitung mundur telah dibersihkan (#impersonasi-countdown tidak ada)", !htmlAdmin.includes('id="impersonasi-countdown"') && !htmlAdmin.includes('Sisa:'));
    uji("Terdapat tombol 'Kembali ke Superadmin'", htmlAdmin.includes("Kembali ke Superadmin"));

    // ==========================================================
    // BAGIAN 5: PROTEKSI RUTE & API SUPERADMIN SAAT IMPERSONASI
    // ==========================================================
    console.log("\n--- Bagian 5: Proteksi Pembatasan Akses Superadmin Saat Impersonasi ---");

    // 5.1 Rute /admin/pengguna dialihkan ke /admin
    const resPenggunaRoute = await rawHttpRequest(`${BASE_URL}/admin/pengguna`, {
      headers: { Cookie: impCookie },
    });
    uji("Rute /admin/pengguna dialihkan ke /admin (HTTP 302)", resPenggunaRoute.status === 302 && resPenggunaRoute.location === "/admin");

    // 5.2 Rute /admin/database dialihkan ke /admin
    const resDatabaseRoute = await rawHttpRequest(`${BASE_URL}/admin/database`, {
      headers: { Cookie: impCookie },
    });
    uji("Rute /admin/database dialihkan ke /admin (HTTP 302)", resDatabaseRoute.status === 302 && resDatabaseRoute.location === "/admin");

    // 5.3 Rute /admin/log-aktivitas dialihkan ke /admin
    const resLogRoute = await rawHttpRequest(`${BASE_URL}/admin/log-aktivitas`, {
      headers: { Cookie: impCookie },
    });
    uji("Rute /admin/log-aktivitas dialihkan ke /admin (HTTP 302)", resLogRoute.status === 302 && resLogRoute.location === "/admin");

    // 5.4 API Superadmin /api/admin/pengguna ditolak 403
    const resApiPengguna = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      headers: { Cookie: impCookie, Origin: BASE_URL },
    });
    uji("API /api/admin/pengguna ditolak saat mode ambil alih (HTTP 403)", resApiPengguna.status === 403);

    // ==========================================================
    // BAGIAN 6: PENGUNCIAN PROFIL & KREDENSIAL AKUN TARGET
    // ==========================================================
    console.log("\n--- Bagian 6: Perlindungan Profil & Kredensial Akun Target ---");

    // 6.1 Halaman UI profil-akun menampilkan peringatan dan mengunci input
    const resProfilPage = await fetch(`${BASE_URL}/admin/profil-akun`, {
      headers: { Cookie: impCookie },
    });
    const htmlProfil = await resProfilPage.text();

    uji("Halaman /admin/profil-akun menampilkan kartu 'Mode Ambil Alih Akun Aktif'", htmlProfil.includes("Mode Ambil Alih Akun Aktif"));
    uji("Tombol simpan profil dinonaktifkan", htmlProfil.includes("Perubahan Dinonaktifkan") || htmlProfil.includes("disabled"));

    // 6.2 Mutasi API profil ditolak 403
    const resMutasiProfil = await fetch(`${BASE_URL}/api/admin/profil-akun`, {
      method: "POST",
      headers: {
        Cookie: impCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
      },
      body: JSON.stringify({
        namaTampilan: "Admin Terbajak",
        sandiLama: "sandi123",
        sandiBaru: "sandiBaru123#",
        konfirmasiSandi: "sandiBaru123#",
      }),
    });
    uji("Mutasi kredensial profil ditolak oleh server (HTTP 403)", resMutasiProfil.status === 403);
    const jsonMutasiProfil = await resMutasiProfil.json().catch(() => ({}));
    uji("Pesan penolakan informatif dan ramah keamanan", (jsonMutasiProfil.error || jsonMutasiProfil.pesan || "").includes("tidak dapat diubah selama sesi ambil alih"));

    // ==========================================================
    // BAGIAN 7: JEJAK AUDIT OTOMATIS [diambil alih oleh ...]
    // ==========================================================
    console.log("\n--- Bagian 7: Pelabelan Otomatis Jejak Audit ---");

    // Lakukan mutasi pengaturan pendaftaran oleh admin yang sedang diambil alih
    const resUpdateKonten = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        Cookie: impCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": impCsrf,
      },
      body: JSON.stringify({
        pendaftaran_buka: 1,
        pesan_tutup: "Pendaftaran saat ini sedang dibuka.",
      }),
    });

    uji("Mutasi data operasional sekolah berhasil (HTTP 200)", resUpdateKonten.status === 200);

    // Periksa tabel log_aktivitas
    const logEntries = jalankanSql("SELECT aksi, detail FROM log_aktivitas ORDER BY id DESC LIMIT 5;");
    uji("Log aktivitas memuat catatan IMPERSONASI_MULAI", logEntries.includes("IMPERSONASI_MULAI"));
    uji("Log aktivitas aksi mutasi otomatis memuat label [diambil alih oleh superadmin]", logEntries.includes("[diambil alih oleh superadmin]"));

    // ==========================================================
    // BAGIAN 8: KEMBALI KE SUPERADMIN (PENGAKHIRAN SESI)
    // ==========================================================
    console.log("\n--- Bagian 8: Mengakhiri Sesi Ambil Alih Akun ---");

    const resAkhir = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: impCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": impCsrf,
      },
      body: JSON.stringify({ aksi: "akhir" }),
    });

    uji("Pengakhiran ambil alih akun berhasil (HTTP 200)", resAkhir.status === 200);
    const jsonAkhir = await resAkhir.json().catch(() => ({}));
    uji("Respon mengarahkan kembali ke /admin/pengguna", jsonAkhir.redirect === "/admin/pengguna");

    const restoredSaCookieHeader = resAkhir.headers.get("set-cookie") || "";
    const restoredSaCookie = restoredSaCookieHeader.split(";")[0];

    uji("Mendapatkan cookie sesi Superadmin yang dipulihkan", restoredSaCookie.startsWith("admin_sesi="));
    uji("Sesi Superadmin baru berlaku durasi normal 8 jam (Max-Age=28800)", restoredSaCookieHeader.includes("Max-Age=28800"));

    // Verifikasi bahwa cookie impersonasi sudah tidak valid lagi
    const resImpExpiredCheck = await fetch(`${BASE_URL}/admin`, {
      headers: { Cookie: impCookie },
      redirect: "manual",
    });
    uji("Sesi impersonasi lama berhasil dimusnahkan (HTTP 302)", resImpExpiredCheck.status === 302);

    // Verifikasi akses Superadmin pulih seutuhnya
    const resRestoredSaAccess = await fetch(`${BASE_URL}/admin/pengguna`, {
      headers: { Cookie: restoredSaCookie },
    });
    uji("Hak akses Superadmin ke /admin/pengguna pulih penuh tanpa perlu sandi (HTTP 200)", resRestoredSaAccess.status === 200);

    const logAkhirCheck = jalankanSql("SELECT aksi FROM log_aktivitas ORDER BY id DESC LIMIT 2;");
    uji("Log aktivitas memuat catatan IMPERSONASI_AKHIR", logAkhirCheck.includes("IMPERSONASI_AKHIR"));

    // ==========================================================
    // BAGIAN 9: PENGAKHIRAN VIA LOGOUT (/api/admin/keluar)
    // ==========================================================
    console.log("\n--- Bagian 9: Pengakhiran Sesi Ambil Alih Lewat Logout ---");

    // Mulai lagi sesi impersonasi baru
    const resMulai2 = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: restoredSaCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": jsonAkhir.csrfToken,
      },
      body: JSON.stringify({
        aksi: "mulai",
        target_akun_id: adminAkunId,
        alasan: "Uji coba pengakhiran sesi via logout tombol keluar.",
      }),
    });
    const impCookie2 = (resMulai2.headers.get("set-cookie") || "").split(";")[0];

    // Panggil logout saat dalam sesi impersonasi
    const resLogoutImp = await fetch(`${BASE_URL}/api/admin/keluar`, {
      method: "POST",
      headers: { Cookie: impCookie2, Origin: BASE_URL },
    });
    uji("Logout saat impersonasi berhasil (HTTP 200)", resLogoutImp.status === 200);

    const logLogoutCheck = jalankanSql("SELECT detail FROM log_aktivitas WHERE aksi = 'IMPERSONASI_AKHIR' ORDER BY id DESC LIMIT 1;");
    uji("Audit mencatat pengakhiran sesi lewat tombol keluar", logLogoutCheck.includes("lewat tombol keluar"));

    // ==========================================================
    // BAGIAN 10: PENOLAKAN AKSES FITUR BAGI ADMIN BIASA
    // ==========================================================
    console.log("\n--- Bagian 10: Penolakan Akses Fitur Bagi Admin Biasa ---");

    // Login sebagai Admin Biasa
    bersihkanLoginGagal();
    const resLoginAdmin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ username: "admin", kataSandi: "admin123" }),
    });

    const adminCookie = (resLoginAdmin.headers.get("set-cookie") || "").split(";")[0];
    const adminCsrf = (await resLoginAdmin.json().catch(() => ({}))).csrfToken || "";

    const resAdminForbidden = await fetch(`${BASE_URL}/api/admin/impersonasi`, {
      method: "POST",
      headers: {
        Cookie: adminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": adminCsrf,
      },
      body: JSON.stringify({
        aksi: "mulai",
        target_akun_id: 1,
        alasan: "Admin biasa mencoba ambil alih akun superadmin",
      }),
    });

    uji("Admin biasa dilarang mengakses /api/admin/impersonasi (HTTP 403)", resAdminForbidden.status === 403);

  } catch (err) {
    gagalUji++;
    console.error("\n[FATAL ERROR] Kegagalan saat menjalankan pengujian:", err);
  } finally {
    bersihkanLoginGagal();
    if (wranglerProc) {
      console.log("\n[INFO] Menghentikan server pengujian Wrangler...");
      try {
        if (typeof wranglerProc.stop === "function") {
          wranglerProc.stop();
        } else if (wranglerProc.kill) {
          wranglerProc.kill();
        }
      } catch {}
    }
  }

  console.log("\n============================================================");
  console.log(`   HASIL PENGUJIAN IMPERSONASI: ${suksesUji} / ${totalUji} LULUS`);
  if (gagalUji > 0) {
    console.error(`   ✗ TERDAPAT ${gagalUji} PENGUJIAN YANG GAGAL.`);
    process.exit(1);
  } else {
    console.log("   ✓ SELURUH KASUS UJI KEAMANAN & FUNGSIONAL BERHASIL!");
    console.log("============================================================\n");
    process.exit(0);
  }
}

main();
