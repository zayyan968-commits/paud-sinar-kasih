/**
 * scripts/uji-pendaftaran-d1.mjs
 * Rangkaian Uji Otomatis Menyeluruh Task D:
 * Pendaftar di Database D1, Buka-Tutup Pendaftaran, Pengaturan, & Dashboard Admin
 *
 * Cakupan (>= 45 kasus uji):
 * 1. Simpan pendaftar ke Cloudflare D1 & pengiriman arsip email ke EMAIL_PENERIMA
 * 2. Logika persistensi ganda (Dual Persistence & Archive Permutations: 4 kombinasi hasil)
 * 3. Buka-Tutup pendaftaran & pengumuman beranda berdasarkan pengaturan D1 (WITA UTC+8)
 * 4. Proteksi rute admin, autentikasi sesi, dan CSRF protection
 * 5. Operasi CRUD pendaftar (list, filter, search, detail, status, catatan admin, permanent delete 2-step)
 * 6. CRUD pengaturan pendaftaran & validasi sisi server
 * 7. Pagination 25 item/halaman & pencarian nama anak/ortu
 * 8. Pencegahan SQL Injection & XSS escaping pada HTML SSR
 * 9. Kebersihan log console emulator dari data pribadi (Zero PII logging)
 * 10. Kepatuhan UI (responsive desktop/mobile, tanpa dialog popup modal pengunci layar)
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
console.log("   UJI OTOMATIS TASK D: PENDAFTAR D1 & BUKA-TUTUP");
console.log("============================================================\n");

// 1. Pastikan folder dist sudah siap
if (!fs.existsSync(path.resolve(rootDir, "dist"))) {
  console.log("Folder dist belum ada, menjalankan build terlebih dahulu...");
  execSync("npm run build", { stdio: "inherit", cwd: rootDir });
}

// 2. Baca kredensial admin dan email dari .dev.vars
let adminRahasia = "";
let sesiKunci = "";
let emailPenerima = "kbsinarkasih683@gmail.com";
let emailApiKey = "re_test_mock_key_d1";

if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
  const varsContent = fs.readFileSync(path.resolve(rootDir, ".dev.vars"), "utf8");
  for (const rawLine of varsContent.split("\n")) {
    const line = rawLine.replace(/^\uFEFF/, "").trim();
    if (line.startsWith("ADMIN_RAHASIA=")) {
      adminRahasia = line.substring("ADMIN_RAHASIA=".length).trim();
    } else if (line.startsWith("SESI_KUNCI=")) {
      sesiKunci = line.substring("SESI_KUNCI=".length).trim();
    } else if (line.startsWith("EMAIL_PENERIMA=")) {
      emailPenerima = line.substring("EMAIL_PENERIMA=".length).trim();
    } else if (line.startsWith("EMAIL_API_KEY=")) {
      emailApiKey = line.substring("EMAIL_API_KEY=".length).trim();
    }
  }
}

// 3. Setup Mock Resend Server
const MOCK_PORT = 4054;
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}/emails`;

let mockState = {
  mode: "sukses", // 'sukses', '500', 'timeout', '403'
  requestCount: 0,
  lastPayload: null,
};

const mockServer = http.createServer(async (req, res) => {
  mockState.requestCount++;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString("utf8");

  try {
    mockState.lastPayload = JSON.parse(body);
  } catch {
    mockState.lastPayload = body;
  }

  if (mockState.mode === "timeout") {
    setTimeout(() => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id: "mock_timeout" }));
    }, 11500);
    return;
  }

  if (mockState.mode === "500") {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ statusCode: 500, message: "Internal Server Error Mock" }));
    return;
  }

  if (mockState.mode === "403") {
    res.writeHead(403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ statusCode: 403, message: "Forbidden Mock" }));
    return;
  }

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ id: `msg_mock_${Date.now()}` }));
});

await new Promise((resolve) => {
  mockServer.listen(MOCK_PORT, "127.0.0.1", resolve);
});
console.log(`[OK] Mock Resend server aktif di ${MOCK_URL}`);

// Helper Eksekusi SQL di D1 lokal melalui file sementara
function executeSqlLocal(sql) {
  const tmpSql = path.resolve(rootDir, `dist/server/.tmp_sql_${Date.now()}_${Math.random().toString(36).slice(2)}.sql`);
  fs.writeFileSync(tmpSql, sql, "utf8");
  try {
    execSync(`npx wrangler d1 execute DB --local --file="${tmpSql}"`, {
      stdio: "ignore",
      cwd: rootDir,
    });
  } finally {
    try {
      if (fs.existsSync(tmpSql)) fs.unlinkSync(tmpSql);
    } catch {}
  }
}

// 4. Helper Emulator Wrangler
function spawnWrangler(port, customBindings = []) {
  return new Promise((resolve, reject) => {
    const tmpEnvFile = path.resolve(rootDir, `dist/server/.tmp_d1_test_${port}.env`);
    const envMap = {};

    // 1. Baca base .dev.vars
    if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
      const baseContent = fs.readFileSync(path.resolve(rootDir, ".dev.vars"), "utf8");
      for (const rawLine of baseContent.split("\n")) {
        const line = rawLine.replace(/^\uFEFF/, "").trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx > 0) {
          const k = line.slice(0, eqIdx).trim();
          const v = line.slice(eqIdx + 1).trim();
          envMap[k] = v;
        }
      }
    }

    // 2. Default & override
    envMap["PENDAFTARAN_AKTIF"] = "true";
    envMap["EMAIL_API_URL"] = MOCK_URL;

    for (const b of customBindings) {
      const eqIdx = b.indexOf("=");
      if (eqIdx > 0) {
        const k = b.slice(0, eqIdx).trim();
        const v = b.slice(eqIdx + 1).trim();
        envMap[k] = v;
      }
    }

    const lines = [];
    for (const [k, v] of Object.entries(envMap)) {
      lines.push(`${k}=${v}`);
    }

    fs.writeFileSync(tmpEnvFile, lines.join("\n"), "utf8");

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
      tmpEnvFile,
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

    const checkInterval = setInterval(() => {
      if (logs.includes("Ready on") || logs.includes(`http://127.0.0.1:${port}`)) {
        clearInterval(checkInterval);
        resolve({
          proc,
          stop: () => {
            try {
              proc.kill("SIGTERM");
            } catch {}
            try {
              if (fs.existsSync(tmpEnvFile)) fs.unlinkSync(tmpEnvFile);
            } catch {}
          },
          getLogs: () => logs,
          clearLogs: () => {
            logs = "";
          },
        });
      }
    }, 200);

    setTimeout(() => {
      clearInterval(checkInterval);
      try {
        proc.kill();
      } catch {}
      try {
        if (fs.existsSync(tmpEnvFile)) fs.unlinkSync(tmpEnvFile);
      } catch {}
      reject(new Error(`Wrangler emulator timeout pada port ${port}. Log:\n${logs}`));
    }, 25000);
  });
}

// Rekapitulasi Uji
let totalUji = 0;
let totalLolos = 0;
let totalGagal = 0;

function uji(deskripsi, kondisi, rincian = "") {
  totalUji++;
  if (kondisi) {
    totalLolos++;
    console.log(`  [PASS] ${deskripsi}`);
  } else {
    totalGagal++;
    console.error(`  [FAIL] ${deskripsi}`);
    if (rincian) console.error(`         Rincian: ${rincian}`);
  }
}

function getUniqueLetters(len = 6) {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  let s = "";
  for (let i = 0; i < len; i++) {
    s += letters[Math.floor(Math.random() * letters.length)];
  }
  return s.toUpperCase();
}

// Payload Uji Dasar Pendaftaran Murid
function getPayloadDaftarValid(extra = {}) {
  return {
    namaAnak: "Timothy Anugerah Kasih",
    tanggalLahir: "2021-06-15",
    jenjang: "KB Sinar Kasih",
    namaOrtu: "Bapak Markus Kasih",
    whatsapp: "081234567890",
    email: "markus@kasih.test",
    catatan: "Mohon informasi jadwal seragam.",
    persetujuan: true,
    situs_web: "",
    dibuka: Date.now() - 5000, // 5 detik lalu (lolos anti-spam waktu)
    ...extra,
  };
}

async function runAllTests() {
  const PORT = 8797;
  console.log(`[1/3] Menyiapkan basis data D1 lokal & membersihkan data uji...`);

  // Bersihkan login_gagal dan data pendaftar uji di D1 lokal
  try {
    executeSqlLocal(`
      DELETE FROM login_gagal;
      DELETE FROM pendaftar WHERE nama_anak LIKE '%Kasih%' OR nama_anak LIKE '%Uji%' OR nama_anak LIKE '%XSS%';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('pendaftaran_buka', 'ya') ON CONFLICT(kunci) DO UPDATE SET nilai = 'ya';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('mulai', '') ON CONFLICT(kunci) DO UPDATE SET nilai = '';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('selesai', '') ON CONFLICT(kunci) DO UPDATE SET nilai = '';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('pengumuman_judul', '') ON CONFLICT(kunci) DO UPDATE SET nilai = '';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('pengumuman_isi', '') ON CONFLICT(kunci) DO UPDATE SET nilai = '';
      INSERT INTO pengaturan (kunci, nilai) VALUES ('pesan_tutup', 'Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.') ON CONFLICT(kunci) DO UPDATE SET nilai = 'Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.';
    `);
  } catch (e) {
    console.warn("Peringatan inisialisasi D1:", e.message);
  }

  console.log(`[2/3] Menyalakan emulator Cloudflare Workers (SSR + D1) di port ${PORT}...`);
  const emulator = await spawnWrangler(PORT);
  console.log(`[OK] Emulator aktif di port ${PORT}\n`);

  const BASE_URL = `http://127.0.0.1:${PORT}`;
  let adminCookie = "";
  let csrfToken = "";

  try {
    // ========================================================
    // BAGIAN 1: AUTENTIKASI ADMIN & KEAMANAN RUTE BARU
    // ========================================================
    console.log("--- Bagian 1: Autentikasi Admin & Proteksi Rute Pendaftaran ---");

    // 1.1 Rute API pendaftar tanpa cookie ditolak 401
    const resNoAuthList = await fetch(`${BASE_URL}/api/admin/pendaftar`);
    uji("GET /api/admin/pendaftar tanpa autentikasi ditolak (HTTP 401)", resNoAuthList.status === 401);

    const resNoAuthDetail = await fetch(`${BASE_URL}/api/admin/pendaftar/pendaftar-12345`);
    uji("GET /api/admin/pendaftar/:id tanpa autentikasi ditolak (HTTP 401)", resNoAuthDetail.status === 401);

    const resNoAuthPatch = await fetch(`${BASE_URL}/api/admin/pendaftar/pendaftar-12345`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "dihubungi" }),
    });
    uji("PATCH /api/admin/pendaftar/:id tanpa autentikasi ditolak (HTTP 401)", resNoAuthPatch.status === 401);

    const resNoAuthDel = await fetch(`${BASE_URL}/api/admin/pendaftar/pendaftar-12345`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
    });
    uji("DELETE /api/admin/pendaftar/:id tanpa autentikasi ditolak (HTTP 401)", resNoAuthDel.status === 401);

    const resNoAuthGetSet = await fetch(`${BASE_URL}/api/admin/pengaturan`);
    uji("GET /api/admin/pengaturan tanpa autentikasi ditolak (HTTP 401)", resNoAuthGetSet.status === 401);

    const resNoAuthPostSet = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pendaftaran_buka: "ya" }),
    });
    uji("POST /api/admin/pengaturan tanpa autentikasi ditolak (HTTP 401)", resNoAuthPostSet.status === 401);

    // 1.2 Login admin untuk mendapatkan sesi valid
    const resLogin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ kataSandi: adminRahasia }),
    });
    const jsonLogin = await resLogin.json();
    const setCookie = resLogin.headers.get("set-cookie") || "";
    const m = setCookie.match(/admin_sesi=([^;]+)/);
    adminCookie = m ? `admin_sesi=${m[1]}` : "";
    csrfToken = jsonLogin.csrfToken || "";

    uji("Login admin berhasil (HTTP 200)", resLogin.status === 200 && Boolean(csrfToken));
    uji("Cookie sesi admin valid diperoleh", Boolean(adminCookie));

    // 1.3 Proteksi CSRF pada rute mutasi admin
    const resNoCsrfPatch = await fetch(`${BASE_URL}/api/admin/pendaftar/pendaftar-12345`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: BASE_URL },
      body: JSON.stringify({ status: "dihubungi" }),
    });
    uji("PATCH /api/admin/pendaftar/:id tanpa CSRF ditolak (HTTP 403 CSRF_DITOLAK)", resNoCsrfPatch.status === 403);

    const resBadCsrfPatch = await fetch(`${BASE_URL}/api/admin/pendaftar/pendaftar-12345`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: BASE_URL },
      body: JSON.stringify({ status: "dihubungi", csrf_token: "token_palsu_12345" }),
    });
    uji("PATCH /api/admin/pendaftar/:id dengan CSRF token salah ditolak (HTTP 403)", resBadCsrfPatch.status === 403);

    const resNoCsrfPostSet = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie, Origin: BASE_URL },
      body: JSON.stringify({ pendaftaran_buka: "ya" }),
    });
    uji("POST /api/admin/pengaturan tanpa CSRF ditolak (HTTP 403 CSRF_DITOLAK)", resNoCsrfPostSet.status === 403);

    const resForeignOrigin = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: "https://situs-penyerang.com",
      },
      body: JSON.stringify({ pendaftaran_buka: "ya", csrf_token: csrfToken }),
    });
    uji("POST mutasi dengan Origin asing ditolak (HTTP 403)", resForeignOrigin.status === 403);

    // ========================================================
    // BAGIAN 2: LOGIKA PERSISTENSI GANDA (DUAL PERSISTENCE)
    // ========================================================
    console.log("\n--- Bagian 2: Logika Persistensi Ganda & Pengiriman Email ---");

    // 2.1 Kasus A: DB Sukses + Email Sukses -> 200, email_terkirim = 1
    mockState.mode = "sukses";
    mockState.requestCount = 0;
    mockState.lastPayload = null;

    const uniqueChildNameA = `Anak Kasih Sukses ${getUniqueLetters()}`;
    const payloadA = getPayloadDaftarValid({ namaAnak: uniqueChildNameA });

    const resA = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(payloadA),
    });
    const jsonA = await resA.json();

    uji("Kasus A: DB & email berhasil merespons HTTP 200 { ok: true }", resA.status === 200 && jsonA.ok === true, `status=${resA.status}, json=${JSON.stringify(jsonA)}`);
    uji("Kasus A: Mock server Resend menerima payload email", mockState.requestCount === 1);
    uji("Kasus A: Format waktu pengiriman memuat WITA", mockState.lastPayload?.text?.includes("WITA"));

    // Periksa status data tersimpan di D1 via API admin
    const resListA = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent(uniqueChildNameA)}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonListA = await resListA.json();
    const itemA = jsonListA.items?.find((p) => p.nama_anak === uniqueChildNameA);

    uji("Kasus A: Data tersimpan di D1 dengan status 'baru'", itemA && itemA.status === "baru");
    uji("Kasus A: Kolom email_terkirim bernilai 1 (sukses terkirim)", itemA && itemA.email_terkirim === 1);
    uji("Kasus A: Nomor WhatsApp dinormalisasi diawali 62", itemA && itemA.whatsapp.startsWith("62"));

    // 2.2 Kasus B: DB Sukses + Email Gagal (Mock 500) -> 200, email_terkirim = 0
    mockState.mode = "500";
    mockState.requestCount = 0;

    const uniqueChildNameB = `Anak Kasih EmailGagal ${getUniqueLetters()}`;
    const payloadB = getPayloadDaftarValid({ namaAnak: uniqueChildNameB });

    const resB = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(payloadB),
    });
    const jsonB = await resB.json();

    uji("Kasus B: DB sukses & email gagal TETAP merespons HTTP 200 ke pengunjung", resB.status === 200 && jsonB.ok === true);

    const resListB = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent(uniqueChildNameB)}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonListB = await resListB.json();
    const itemB = jsonListB.items?.find((p) => p.nama_anak === uniqueChildNameB);

    uji("Kasus B: Data tetap tersimpan aman di D1", Boolean(itemB));
    uji("Kasus B: Kolom email_terkirim bernilai 0 (tanda email gagal kirim)", itemB && itemB.email_terkirim === 0);
    uji("Kasus B: Ringkasan admin mencatat pendaftar dengan email belum terkirim", jsonListB.statusCounts?.emailBelumTerkirim >= 1);

    // 2.3 Kasus C: DB Sukses + Email Timeout (~10 detik AbortController) -> 200, email_terkirim = 0
    mockState.mode = "timeout";
    const uniqueChildNameC = `Anak Kasih Timeout ${getUniqueLetters()}`;
    const payloadC = getPayloadDaftarValid({ namaAnak: uniqueChildNameC });

    console.log("   Menjalankan uji timeout email Resend (~10 detik)...");
    const startTimeC = Date.now();
    const resC = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(payloadC),
    });
    const elapsedC = Date.now() - startTimeC;
    const jsonC = await resC.json();

    uji("Kasus C: Email timeout tetap mengembalikan HTTP 200 ke pengunjung", resC.status === 200 && jsonC.ok === true);
    uji("Kasus C: Waktu timeout ditangani sekitar 10 detik", elapsedC >= 9500 && elapsedC <= 14000);

    const resListC = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent(uniqueChildNameC)}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonListC = await resListC.json();
    const itemC = jsonListC.items?.find((p) => p.nama_anak === uniqueChildNameC);
    uji("Kasus C: Tersimpan di D1 dengan email_terkirim = 0", itemC && itemC.email_terkirim === 0);

    // Kembalikan mock ke sukses
    mockState.mode = "sukses";

    // ========================================================
    // BAGIAN 3: BUKA-TUTUP PENDAFTARAN & PENGATURAN D1
    // ========================================================
    console.log("\n--- Bagian 3: Buka-Tutup Pendaftaran & Pengaturan Jadwal WITA ---");

    // 3.1 Ambil pengaturan pendaftaran awal
    const resGetSetting = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      headers: { Cookie: adminCookie },
    });
    const jsonGetSetting = await resGetSetting.json();
    uji("GET /api/admin/pengaturan berhasil (HTTP 200)", resGetSetting.status === 200 && jsonGetSetting.ok === true);
    uji("Pengaturan memuat kunci pendaftaran_buka", "pendaftaran_buka" in (jsonGetSetting.data || {}));

    // 3.2 Ubah pendaftaran menjadi TUTUP lewat saklar utama
    const pesanTutupKhusus = "Pendaftaran telah ditutup untuk libur semester genap.";
    const resTutup = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "tidak",
        pesan_tutup: pesanTutupKhusus,
        csrf_token: csrfToken,
      }),
    });
    const jsonTutup = await resTutup.json();
    uji("Simpan pengaturan saklar pendaftaran TUTUP berhasil (HTTP 200)", resTutup.status === 200, `status=${resTutup.status}, json=${JSON.stringify(jsonTutup)}`);

    // 3.3 Formulir publik menolak pengiriman saat ditutup (HTTP 403 DITUTUP)
    const resDaftarTutup = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(getPayloadDaftarValid({ namaAnak: "Anak Uji Tutup" })),
    });
    const jsonDaftarTutup = await resDaftarTutup.json();
    uji("Pendaftaran saat tutup ditolak HTTP 403 { kode: DITUTUP }", resDaftarTutup.status === 403 && jsonDaftarTutup.kode === "DITUTUP");
    uji("Pesan penutupan khusus tercantum dalam respon 403", jsonDaftarTutup.pesan?.includes("libur semester genap"));

    // 3.4 Halaman SSR /daftar menampilkan panel ditutup & menyembunyikan formulir
    const resPageDaftarTutup = await fetch(`${BASE_URL}/daftar`);
    const htmlPageDaftarTutup = await resPageDaftarTutup.text();
    uji("Halaman SSR /daftar menampilkan teks 'Pendaftaran Sedang Ditutup'", htmlPageDaftarTutup.includes("Pendaftaran Sedang Ditutup"));
    uji("Halaman SSR /daftar menampilkan pesan penutupan khusus", htmlPageDaftarTutup.includes(pesanTutupKhusus));
    uji("Halaman SSR /daftar menyembunyikan elemen <form id=\"form-pendaftaran\">", !htmlPageDaftarTutup.includes('id="form-pendaftaran"'));

    // 3.5 Buka kembali pendaftaran dengan rentang tanggal WITA masa depan (belum mulai)
    const resJadwalDepan = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        mulai: "2099-01-01",
        selesai: "2099-12-31",
        csrf_token: csrfToken,
      }),
    });
    uji("Atur jadwal pendaftaran tanggal masa depan (2099) berhasil", resJadwalDepan.status === 200);

    const resDaftarDepan = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(getPayloadDaftarValid({ namaAnak: "Anak Masa Depan" })),
    });
    const jsonDaftarDepan = await resDaftarDepan.json();
    uji("Pendaftaran sebelum tanggal mulai ditolak HTTP 403 DITUTUP", resDaftarDepan.status === 403 && jsonDaftarDepan.kode === "DITUTUP");
    uji("Alasan penolakan memuat keterangan tanggal mulai WITA", jsonDaftarDepan.pesan?.includes("2099-01-01"));

    // 3.6 Pendaftaran dengan tanggal selesai di masa lalu (sudah lewat)
    await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        mulai: "2020-01-01",
        selesai: "2020-06-30",
        csrf_token: csrfToken,
      }),
    });

    const resDaftarLewat = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(getPayloadDaftarValid({ namaAnak: "Anak Masa Lalu" })),
    });
    uji("Pendaftaran setelah tanggal selesai ditolak HTTP 403 DITUTUP", resDaftarLewat.status === 403);

    // 3.7 Atur pengumuman beranda & buka pendaftaran normal
    const judulPengumumanUji = "Penerimaan Murid Baru 2026/2027 Dibuka!";
    const isiPengumumanUji = "Gelombang 1 dibuka untuk anak usia 3-6 tahun. Dapatkan potongan biaya pendaftaran.";

    const resBukaNormal = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        mulai: "",
        selesai: "",
        pengumuman_judul: judulPengumumanUji,
        pengumuman_isi: isiPengumumanUji,
        csrf_token: csrfToken,
      }),
    });
    uji("Buka pendaftaran normal & isi pengumuman beranda berhasil (HTTP 200)", resBukaNormal.status === 200);

    // 3.8 Verifikasi pengumuman tampil di Beranda SSR
    const resBeranda = await fetch(`${BASE_URL}/`);
    const htmlBeranda = await resBeranda.text();
    uji("Beranda SSR menampilkan judul pengumuman pendaftaran", htmlBeranda.includes(judulPengumumanUji));
    uji("Beranda SSR menampilkan isi pengumuman pendaftaran", htmlBeranda.includes(isiPengumumanUji));
    uji("Beranda SSR memuat tombol CTA 'Daftar Sekarang' mengarah ke /daftar", htmlBeranda.includes('href="/daftar"'));

    // 3.9 Validasi Server: tanggal selesai < tanggal mulai ditolak 422
    const resValidasiTanggal = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        mulai: "2026-10-15",
        selesai: "2026-10-10",
        csrf_token: csrfToken,
      }),
    });
    uji("Tanggal selesai < tanggal mulai ditolak (HTTP 422 VALIDASI_GAGAL)", resValidasiTanggal.status === 422);

    // 3.10 Validasi Server: panjang karakter berlebih ditolak 422
    const resValidasiPanjang = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        pengumuman_judul: "A".repeat(160), // max 150
        csrf_token: csrfToken,
      }),
    });
    uji("Judul pengumuman > 150 karakter ditolak (HTTP 422)", resValidasiPanjang.status === 422);

    // 3.11 Kembalikan teks pengumuman resmi PAUD Sinar Kasih
    await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        pendaftaran_buka: "ya",
        mulai: "",
        selesai: "",
        pengumuman_judul: "Penerimaan Murid Baru Tahun Ajaran 2026/2027 Dibuka!",
        pengumuman_isi: "PAUD Sinar Kasih membuka pendaftaran murid baru untuk Kelompok Bermain (usia 3–6 tahun). Pembelajaran holistik, berbasis budi pekerti kasih, dan lingkungan ramah anak. Segera daftarkan putra-putri Anda melalui formulir online.",
        pesan_tutup: "Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.",
        csrf_token: csrfToken,
      }),
    });

    // ========================================================
    // BAGIAN 4: CRUD PENDAFTAR, STATUS, CATATAN & 2-STEP DELETE
    // ========================================================
    console.log("\n--- Bagian 4: Operasi Admin Pendaftar, Catatan & 2-Step Hapus ---");

    // 4.1 Kirim pendaftar baru untuk diuji pengelolaannya
    const targetChild = `Grace Kasih Uji ${getUniqueLetters()}`;
    const targetPhone = "081399887766";
    const resTarget = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(getPayloadDaftarValid({ namaAnak: targetChild, whatsapp: targetPhone })),
    });
    uji("Pengiriman pendaftar target berhasil (HTTP 200)", resTarget.status === 200);

    // 4.2 Admin mencari data pendaftar target berdasarkan nama anak
    const resCari = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent(targetChild)}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonCari = await resCari.json();
    const pendaftarTarget = jsonCari.items?.[0];

    uji("Pencarian nama anak mengembalikan pendaftar yang cocok", pendaftarTarget && pendaftarTarget.nama_anak === targetChild);
    uji("ID pendaftar berupa format acak tanpa data pribadi", pendaftarTarget && pendaftarTarget.id.startsWith("pendaftar-"));

    const targetId = pendaftarTarget?.id;

    // 4.3 Detail pendaftar spesifik via API
    const resDetail = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonDetail = await resDetail.json();
    uji("GET detail pendaftar berhasil (HTTP 200)", resDetail.status === 200 && jsonDetail.item?.id === targetId);

    // 4.4 Halaman SSR detail pendaftar memuat link WhatsApp aktif
    const resPageDetail = await fetch(`${BASE_URL}/admin/pendaftar/${targetId}`, {
      headers: { Cookie: adminCookie },
    });
    const htmlPageDetail = await resPageDetail.text();
    uji("Halaman SSR detail merespons HTTP 200", resPageDetail.status === 200);
    uji("Halaman detail menyajikan link tautan wa.me/62...", htmlPageDetail.includes("https://wa.me/621399887766") || htmlPageDetail.includes("wa.me/62"));
    uji("Halaman detail memuat area form catatan internal admin", htmlPageDetail.includes('name="catatan_admin"'));

    // 4.5 Perbarui status pendaftar menjadi 'dihubungi'
    const resPatchStatus = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        status: "dihubungi",
        catatan_admin: "Sudah dihubungi via WA hari Selasa.",
        csrf_token: csrfToken,
      }),
    });
    uji("Update status & catatan admin berhasil (HTTP 200)", resPatchStatus.status === 200);

    // Verifikasi data terupdate di D1
    const resVerifyUpdate = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonVerify = await resVerifyUpdate.json();
    uji("Status terverifikasi berubah menjadi 'dihubungi'", jsonVerify.item?.status === "dihubungi");
    uji("Catatan internal admin tersimpan di basis data", jsonVerify.item?.catatan_admin === "Sudah dihubungi via WA hari Selasa.");

    // 4.6 Perbarui status menjadi 'selesai'
    const resPatchSelesai = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({
        status: "selesai",
        csrf_token: csrfToken,
      }),
    });
    uji("Update status menjadi 'selesai' berhasil (HTTP 200)", resPatchSelesai.status === 200);

    // 4.7 Verifikasi mekanisme 2-Step Hapus Permanen (Inline tanpa modal dialog)
    uji("Halaman detail bebas dari dialog modal (<dialog)", !htmlPageDetail.includes("<dialog"));
    uji("Halaman detail memuat tombol konfirmasi inline langkah 2", htmlPageDetail.includes("btn-konfirmasi-hapus") || htmlPageDetail.includes("Konfirmasi"));

    // Eksekusi hapus permanen via DELETE API
    const resDelTarget = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Cookie: adminCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ csrf_token: csrfToken }),
    });
    uji("DELETE /api/admin/pendaftar/:id berhasil (HTTP 200)", resDelTarget.status === 200);

    // Verifikasi data pendaftar telah hilang permanen
    const resCheckGone = await fetch(`${BASE_URL}/api/admin/pendaftar/${targetId}`, {
      headers: { Cookie: adminCookie },
    });
    uji("Pendaftar yang dihapus mengembalikan 404 TIDAK_DITEMUKAN", resCheckGone.status === 404);

    // ========================================================
    // BAGIAN 5: PAGINASI 25 ITEM/HALAMAN & PENCARIAN
    // ========================================================
    console.log("\n--- Bagian 5: Paginasi 25 Item/Halaman, Pencarian, & Filter ---");

    // Sisipkan 30 data pendaftar uji secara batch di D1
    console.log("   Menyiapkan 30 entri pendaftar untuk uji paginasi 25/halaman...");
    const batchInserts = [];
    for (let i = 1; i <= 30; i++) {
      const padNum = String(i).padStart(2, "0");
      const testId = `pendaftar-batch-${padNum}-${Date.now().toString(36)}`;
      const nama = `Murid Batch Kasih ${padNum}`;
      const ortu = `Orang Tua Batch ${padNum}`;
      const statusP = i <= 10 ? "baru" : i <= 20 ? "dihubungi" : "selesai";
      const emailSent = i % 2 === 0 ? 1 : 0;
      batchInserts.push(`INSERT INTO pendaftar (id, dibuat_pada, nama_anak, tanggal_lahir, jenjang, nama_ortu, whatsapp, email, catatan, status, email_terkirim, diubah_pada, diubah_oleh) VALUES ('${testId}', datetime('now', '-${i} minutes'), '${nama}', '2021-01-01', 'KB Sinar Kasih', '${ortu}', '62812345678${padNum}', NULL, NULL, '${statusP}', ${emailSent}, datetime('now'), 'test_suite');`);
    }

    try {
      executeSqlLocal(batchInserts.join("\n"));
    } catch (e) {
      console.warn("Gagal batch insert pendaftar:", e.message);
    }

    // 5.1 Uji Halaman 1 Paginasi: harus memuat tepat 25 entri
    const resPage1 = await fetch(`${BASE_URL}/api/admin/pendaftar?page=1&limit=25`, {
      headers: { Cookie: adminCookie },
    });
    const jsonPage1 = await resPage1.json();
    uji("Halaman 1 paginasi menyajikan tepat 25 entri", jsonPage1.items?.length === 25);
    uji("Total entri >= 30 dan totalPages >= 2", jsonPage1.total >= 30 && jsonPage1.totalPages >= 2);
    uji("Halaman 1 memiliki indikator hasNext = true", jsonPage1.hasNext === true);
    uji("Halaman 1 memiliki indikator hasPrev = false", jsonPage1.hasPrev === false);

    // 5.2 Uji Halaman 2 Paginasi: harus memuat sisa entri (> 0)
    const resPage2 = await fetch(`${BASE_URL}/api/admin/pendaftar?page=2&limit=25`, {
      headers: { Cookie: adminCookie },
    });
    const jsonPage2 = await resPage2.json();
    uji("Halaman 2 menyajikan sisa data pendaftar", jsonPage2.items?.length >= 5);
    uji("Halaman 2 memiliki indikator hasPrev = true", jsonPage2.hasPrev === true);

    // 5.3 Pencarian nama orang tua
    const resCariOrtu = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent("Orang Tua Batch 15")}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonCariOrtu = await resCariOrtu.json();
    uji("Pencarian berdasarkan nama orang tua berhasil", jsonCariOrtu.items?.some((p) => p.nama_ortu.includes("Batch 15")));

    // 5.4 Filter status pendaftar
    const resFilterBaru = await fetch(`${BASE_URL}/api/admin/pendaftar?status=baru`, {
      headers: { Cookie: adminCookie },
    });
    const jsonFilterBaru = await resFilterBaru.json();
    const allBaru = jsonFilterBaru.items?.every((p) => p.status === "baru");
    uji("Filter status 'baru' hanya menampilkan pendaftar berstatus 'baru'", allBaru && jsonFilterBaru.items?.length > 0);

    // ========================================================
    // BAGIAN 6: KEAMANAN SQL INJECTION, XSS ESCAPING & ZERO PII
    // ========================================================
    console.log("\n--- Bagian 6: Keamanan SQL Injection, XSS, & Zero PII Logging ---");

    // 6.1 Parameterized queries mencegah SQL Injection pada pencarian
    const sqlInjectionPayload = "' OR '1'='1' -- ";
    const resSqliSearch = await fetch(`${BASE_URL}/api/admin/pendaftar?q=${encodeURIComponent(sqlInjectionPayload)}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonSqliSearch = await resSqliSearch.json();
    uji("Pencarian dengan payload SQLi ditangani secara aman (HTTP 200)", resSqliSearch.status === 200 && jsonSqliSearch.ok === true);
    uji("Payload SQLi tidak membocorkan seluruh data (kueri tidak bocor)", jsonSqliSearch.items?.length === 0);

    // 6.2 SQL Injection pada parameter status
    const resSqliStatus = await fetch(`${BASE_URL}/api/admin/pendaftar?status=${encodeURIComponent("baru' OR 1=1 --")}`, {
      headers: { Cookie: adminCookie },
    });
    const jsonSqliStatus = await resSqliStatus.json();
    uji("Filter status dengan payload SQLi ditangani secara aman tanpa crash", resSqliStatus.status === 200);

    // 6.3 XSS Escaping pada SSR
    const xssPayloadCatatan = "<script>alert('XSS Kasih')</script>";
    const uniqueChildNameXss = `Anak Kasih XSS ${getUniqueLetters()}`;
    const resXssDaftar = await fetch(`${BASE_URL}/api/daftar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify(getPayloadDaftarValid({ namaAnak: uniqueChildNameXss, catatan: xssPayloadCatatan })),
    });
    uji("Input dengan karakter khusus/XSS di catatan diterima validasi", resXssDaftar.status === 200);

    // Periksa tampilan SSR pada halaman daftar admin
    const resPageListAdmin = await fetch(`${BASE_URL}/admin/pendaftar?q=${encodeURIComponent(uniqueChildNameXss)}`, {
      headers: { Cookie: adminCookie },
    });
    const htmlPageListAdmin = await resPageListAdmin.text();
    uji("Payload XSS di-escape pada HTML SSR dan TIDAK dieksekusi", !htmlPageListAdmin.includes("<script>alert('XSS Kasih')</script>"));

    // 6.4 Zero PII Logging: verifikasi log console emulator tidak memuat data pribadi
    const serverLogs = emulator.getLogs();
    uji("Nama anak sensitif unik TIDAK tercatat di log console emulator", !serverLogs.includes(uniqueChildNameA));
    uji("Nomor telepon orang tua unik TIDAK tercatat di log console emulator", !serverLogs.includes(targetPhone));
    uji("API key email TIDAK bocor ke log console emulator", !serverLogs.includes(emailApiKey));

    // ========================================================
    // BAGIAN 7: KEPATUHAN UI & RESPONSIVITAS DESKOP/MOBILE
    // ========================================================
    console.log("\n--- Bagian 7: Kepatuhan Desain UI & Responsivitas Layout ---");

    const resPagePendaftarHtml = await fetch(`${BASE_URL}/admin/pendaftar`, {
      headers: { Cookie: adminCookie },
    });
    const htmlPendaftar = await resPagePendaftarHtml.text();

    uji("Daftar pendaftar menyajikan kontainer tabel desktop (hidden md:block)", htmlPendaftar.includes("hidden md:block"), `status=${resPagePendaftarHtml.status}, body=${htmlPendaftar.slice(0, 300)}`);
    uji("Daftar pendaftar menyajikan kontainer kartu responsif mobile (md:hidden)", htmlPendaftar.includes("md:hidden"));
    uji("Navigasi admin memuat tautan Pendaftar", htmlPendaftar.includes('href="/admin/pendaftar"'));
    uji("Navigasi admin memuat tautan Pengaturan Pendaftaran", htmlPendaftar.includes('href="/admin/pengaturan"'));
    uji("Elemen teks memenuhi standar minimal 15px (text-[15px] / text-copy / text-small)", htmlPendaftar.includes("text-[15px]") || htmlPendaftar.includes("text-small"));

    // Bersihkan pendaftar batch uji setelah pengujian selesai
    try {
      executeSqlLocal("DELETE FROM pendaftar WHERE id LIKE 'pendaftar-batch%' OR nama_anak LIKE '%Kasih%' OR nama_anak LIKE '%XSS%';");
    } catch {}

  } finally {
    emulator.stop();
    mockServer.close();
    console.log("\n[OK] Emulator dan mock server dihentikan.");
  }

  // ========================================================
  // REKAPITULASI HASIL AKHIR
  // ========================================================
  console.log("\n============================================================");
  console.log("            RINGKASAN HASIL PENGUJIAN TASK D");
  console.log("============================================================");
  console.log(`Total Pengujian : ${totalUji}`);
  console.log(`LULUS (PASS)    : ${totalLolos}`);
  console.log(`GAGAL (FAIL)    : ${totalGagal}`);

  if (totalGagal === 0 && totalUji >= 45) {
    console.log(`\n[SELESAI] Seluruh ${totalUji} pengujian Task D lolos 100% tanpa catatan!\n`);
    process.exit(0);
  } else {
    console.error(`\n[GAGAL] Terdapat ${totalGagal} pengujian yang gagal dari ${totalUji} kasus uji.\n`);
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Fatal error dalam suite uji Task D:", err);
  process.exit(1);
});
