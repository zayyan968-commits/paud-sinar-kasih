/**
 * scripts/uji-admin.mjs
 * Rangkaian Uji Otomatis Lengkap Dashboard Admin PAUD Sinar Kasih (>= 60 kasus uji).
 *
 * Menguji secara menyeluruh di runtime Cloudflare Workers (SSR + D1):
 * 1. Autentikasi, Sesi D1, & Pembatasan Laju (Rate Limiting)
 * 2. Proteksi CSRF & Origin
 * 3. Operasi CRUD untuk seluruh 9 tipe konten & refleksi langsung ke halaman SSR publik
 * 4. Validasi skema, perlindungan XSS, dan keamanan SQL injection
 * 5. Pengelolaan foto & media WebP (magic bytes, varian besar/kecil, pencegahan hapus berkas terpakai)
 * 6. Kepatuhan arahan dosen (tanpa modal popup pengunci layar, font minimal 15px, header noindex, respons 503 jika konfigurasi belum diatur)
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
console.log("   UJI OTOMATIS DASHBOARD ADMIN (SSR + CLOUDFLARE D1)");
console.log("============================================================\n");

// Pastikan dist sudah ada
if (!fs.existsSync(path.resolve(rootDir, "dist"))) {
  console.error("[ERROR] Folder 'dist' belum dibuat. Jalankan 'npm run build' terlebih dahulu.");
  process.exit(1);
}

// Baca variabel rahasia dari .dev.vars untuk pengujian lokal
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

// Helper permintaan HTTP langsung untuk memeriksa status dan header mentah (seperti 302 redirect)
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

// Helper untuk menjalankan dan mematikan Wrangler emulator
function spawnWrangler(port, customBindings = []) {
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
    ];

    let tmpEnvFile = null;
    if (customBindings.length > 0) {
      tmpEnvFile = path.resolve(rootDir, `dist/server/.tmp_admin_test_${port}.env`);
      const lines = [];
      for (const b of customBindings) {
        const eqIdx = b.indexOf("=");
        if (eqIdx > 0) {
          const k = b.slice(0, eqIdx);
          const v = b.slice(eqIdx + 1);
          lines.push(`${k}=${v}`);
          args.push("--var", `${k}:${v}`);
        }
      }
      fs.writeFileSync(tmpEnvFile, lines.join("\n"), "utf8");
      args.push("--env-file", tmpEnvFile);
    } else if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
      args.push("--env-file", path.resolve(rootDir, ".dev.vars"));
    }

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
        if (tmpEnvFile && fs.existsSync(tmpEnvFile)) {
          fs.unlinkSync(tmpEnvFile);
        }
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
      } catch (_) {
        if (Date.now() - startTime > 30000) {
          clearInterval(interval);
          stop();
          reject(new Error(`Wrangler gagal siap di port ${port} dalam 30 detik.\nLog:\n${logs}`));
        }
      }
    }, 500);

    proc.on("error", (err) => {
      clearInterval(interval);
      reject(err);
    });

    proc.on("exit", (code) => {
      if (code !== 0 && Date.now() - startTime < 5000) {
        clearInterval(interval);
        reject(new Error(`Wrangler berhenti prematur dengan kode ${code}.\nLog:\n${logs}`));
      }
    });
  });
}

// Pelacak hasil pengujian
let totalUji = 0;
let totalLulus = 0;
let totalGagal = 0;

function uji(deskripsi, kondisi, rincianGalat = "") {
  totalUji++;
  if (kondisi) {
    totalLulus++;
    console.log(`  [PASS] ${deskripsi}`);
  } else {
    totalGagal++;
    console.error(`  [FAIL] ${deskripsi}`);
    if (rincianGalat) console.error(`         Rincian: ${rincianGalat}`);
  }
}

// Magic bytes WebP dummy valid (RIFF ... WEBP VP8 )
function buatWebpBuffer(panjangData = 32) {
  const header = Buffer.from([
    0x52, 0x49, 0x46, 0x46, // 'RIFF'
    0x20, 0x00, 0x00, 0x00, // file size (dummy)
    0x57, 0x45, 0x42, 0x50, // 'WEBP'
    0x56, 0x50, 0x38, 0x20, // 'VP8 '
    0x04, 0x00, 0x00, 0x00, // chunk size
    0x00, 0x00, 0x00, 0x00  // data
  ]);
  const extra = Buffer.alloc(panjangData, 0xAA);
  return Buffer.concat([header, extra]);
}

async function runTestSuite() {
  const PORT_UTAMA = 8794;
  try {
    execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
      stdio: "ignore",
      cwd: rootDir,
    });
  } catch {}

  console.log(`[1/2] Menyalakan emulator Cloudflare Workers (SSR + D1) di port ${PORT_UTAMA}...`);
  const emulator = await spawnWrangler(PORT_UTAMA);
  console.log(`[OK] Emulator aktif di port ${PORT_UTAMA}\n`);
  await new Promise((r) => setTimeout(r, 1000));

  const BASE_URL = `http://127.0.0.1:${PORT_UTAMA}`;
  let sessionCookie = "";
  let csrfToken = "";

  try {
    // ========================================================
    // SUITE 1: AUTENTIKASI, SESI D1, DAN PEMBATASAN LAJU
    // ========================================================
    console.log("--- Bagian 1: Autentikasi, Sesi D1, & Pembatasan Laju ---");

    // 1.1 Login gagal - kata sandi kosong
    const resKosong = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ kataSandi: "" }),
    });
    const jsonKosong = await resKosong.json();
    uji("Login dengan kata sandi kosong ditolak (HTTP 401)", resKosong.status === 401 && jsonKosong.kode === "LOGIN_DITOLAK");

    // 1.2 Login gagal - kata sandi salah
    const resSalah = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ kataSandi: "kata_sandi_salah_total_12345" }),
    });
    const jsonSalah = await resSalah.json();
    uji("Login dengan kata sandi salah ditolak (HTTP 401)", resSalah.status === 401 && jsonSalah.kode === "LOGIN_DITOLAK");

    // 1.3 Login gagal - format bukan JSON/Form
    const resMalformed = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "text/plain", Origin: BASE_URL },
      body: "bukan json",
    });
    uji("Login dengan format bukan JSON/Form ditolak (HTTP 401)", resMalformed.status === 401);

    // 1.4 Akses halaman admin tanpa login diarahkan ke login (302)
    const rawNoAuthAdmin = await rawHttpRequest(`${BASE_URL}/admin`);
    uji(
      "Akses /admin tanpa login diarahkan ke /admin/masuk (HTTP 302)",
      rawNoAuthAdmin.status === 302 && rawNoAuthAdmin.location === "/admin/masuk",
      `Status: ${rawNoAuthAdmin.status}, Location: ${rawNoAuthAdmin.location}`
    );

    // 1.5 Akses API terlindungi tanpa cookie (401)
    const resNoAuthApi = await fetch(`${BASE_URL}/api/admin/konten?stats=1`);
    uji("Akses /api/admin/konten tanpa cookie ditolak (HTTP 401)", resNoAuthApi.status === 401);

    // 1.6 Akses API dengan cookie tanda tangan palsu/rusak (401)
    const resBadCookieApi = await fetch(`${BASE_URL}/api/admin/konten?stats=1`, {
      headers: { Cookie: "admin_sesi=sesi_palsu_tanpa_tanda_tangan_sah" },
    });
    uji("Akses dengan cookie tanda tangan rusak ditolak (HTTP 401)", resBadCookieApi.status === 401);

    // 1.7 Login berhasil dengan kata sandi benar
    const resLogin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ kataSandi: adminRahasia }),
    });
    const jsonLogin = await resLogin.json();
    const setCookieHeader = resLogin.headers.get("set-cookie") || "";
    const cookieMatch = setCookieHeader.match(/admin_sesi=([^;]+)/);
    sessionCookie = cookieMatch ? `admin_sesi=${cookieMatch[1]}` : "";
    csrfToken = jsonLogin.csrfToken || "";

    uji("Login kata sandi benar berhasil (HTTP 200)", resLogin.status === 200 && jsonLogin.ok === true);
    uji("Respon login menyertakan CSRF token", typeof csrfToken === "string" && csrfToken.length > 10);
    uji("Set-Cookie memuat flag HttpOnly dan SameSite=Strict", setCookieHeader.includes("HttpOnly") && setCookieHeader.includes("SameSite=Strict"));

    // 1.8 Akses dashboard terlindungi dengan cookie sah (HTTP 200)
    const resAdminHtml = await fetch(`${BASE_URL}/admin`, {
      headers: { Cookie: sessionCookie },
    });
    const htmlAdmin = await resAdminHtml.text();
    uji("Akses /admin dengan cookie sah berhasil (HTTP 200)", resAdminHtml.status === 200 && htmlAdmin.includes("Pusat Pengelolaan Konten"));

    // 1.9 Akses /admin/masuk saat sudah login diarahkan ke /admin (302)
    const rawMasukLoggedIn = await rawHttpRequest(`${BASE_URL}/admin/masuk`, {
      headers: { Cookie: sessionCookie },
    });
    uji("Akses /admin/masuk saat sudah login dialihkan ke /admin (HTTP 302)", rawMasukLoggedIn.status === 302 && rawMasukLoggedIn.location === "/admin");

    // 1.10 Akses API statistik konten (HTTP 200)
    const resStats = await fetch(`${BASE_URL}/api/admin/konten?stats=1`, {
      headers: { Cookie: sessionCookie },
    });
    const jsonStats = await resStats.json();
    uji("API ringkasan /api/admin/konten?stats=1 menyajikan 9 tipe konten", resStats.status === 200 && Array.isArray(jsonStats.ringkasan) && jsonStats.ringkasan.length === 9);

    // 1.11 Logout melalui POST /api/admin/keluar
    const resLogout = await fetch(`${BASE_URL}/api/admin/keluar`, {
      method: "POST",
      headers: { Cookie: sessionCookie, Origin: BASE_URL },
    });
    const logoutCookie = resLogout.headers.get("set-cookie") || "";
    uji("Logout POST berhasil (HTTP 200)", resLogout.status === 200);
    uji("Logout membersihkan cookie (Max-Age=0)", logoutCookie.includes("Max-Age=0"));

    // 1.12 Cookie lama tidak bisa digunakan kembali setelah logout
    const resAfterLogout = await fetch(`${BASE_URL}/api/admin/konten?stats=1`, {
      headers: { Cookie: sessionCookie },
    });
    uji("Sesi yang sudah di-logout ditolak pada akses berikutnya (HTTP 401)", resAfterLogout.status === 401);

    // 1.13 Logout melalui GET /api/admin/keluar mengalihkan ke /admin/masuk
    const rawLogoutGet = await rawHttpRequest(`${BASE_URL}/api/admin/keluar`);
    uji("Logout GET mengalihkan ke /admin/masuk (HTTP 302)", rawLogoutGet.status === 302 && rawLogoutGet.location === "/admin/masuk");

    // 1.14 Login kembali untuk mendapatkan sesi baru
    const resLogin2 = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ kataSandi: adminRahasia }),
    });
    const jsonLogin2 = await resLogin2.json();
    const setCookieHeader2 = resLogin2.headers.get("set-cookie") || "";
    sessionCookie = `admin_sesi=${setCookieHeader2.match(/admin_sesi=([^;]+)/)[1]}`;
    csrfToken = jsonLogin2.csrfToken;
    uji("Login ulang berhasil menghasilkan sesi baru yang aktif", resLogin2.status === 200 && Boolean(csrfToken));

    // 1.15 Pembatasan Laju (Rate Limiting) - simulasi dari IP khusus uji
    const TEST_IP = "198.51.100.77";
    let countFailed = 0;
    for (let i = 0; i < 5; i++) {
      const r = await fetch(`${BASE_URL}/api/admin/masuk`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": TEST_IP },
        body: JSON.stringify({ kataSandi: "sandi_salah" }),
      });
      if (r.status === 401) countFailed++;
    }
    uji("Mencatat 5 kegagalan berturut-turut pada IP uji", countFailed === 5);

    // Percobaan ke-6 harus terkunci / ditolak rate limit
    const resLocked = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": TEST_IP },
      body: JSON.stringify({ kataSandi: adminRahasia }), // Meskipun sandi benar, IP terkunci
    });
    uji("Percobaan login setelah 5x gagal diblokir rate limit (HTTP 401)", resLocked.status === 401);

    // ========================================================
    // SUITE 2: PROTEKSI CSRF & ORIGIN
    // ========================================================
    console.log("\n--- Bagian 2: Proteksi CSRF & Origin ---");

    // 2.1 Permintaan mutasi tanpa Origin ditolak 403
    const resNoOrigin = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ tipe: "visiMisi", data: { visi: "Uji" } }),
    });
    const jsonNoOrigin = await resNoOrigin.json().catch(() => ({}));
    uji("Mutasi tanpa header Origin ditolak (HTTP 403)", resNoOrigin.status === 403);

    // 2.2 Permintaan mutasi dengan Origin asing ditolak 403
    const resBadOrigin = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
        Origin: "https://hacker-evil-website.com",
        "X-CSRF-Token": csrfToken,
      },
      body: JSON.stringify({ tipe: "visiMisi", data: { visi: "Uji" } }),
    });
    uji("Mutasi dengan Origin asing ditolak (HTTP 403)", resBadOrigin.status === 403);

    // 2.3 Permintaan mutasi tanpa CSRF token ditolak 403
    const resNoCsrf = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
        Origin: BASE_URL,
      },
      body: JSON.stringify({ tipe: "visiMisi", data: { visi: "Uji" } }),
    });
    uji("Mutasi tanpa CSRF token ditolak (HTTP 403 CSRF_DITOLAK)", resNoCsrf.status === 403);

    // 2.4 Permintaan mutasi dengan CSRF token salah ditolak 403
    const resWrongCsrf = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
        Origin: BASE_URL,
        "X-CSRF-Token": "token_csrf_palsu_12345",
      },
      body: JSON.stringify({ tipe: "visiMisi", data: { visi: "Uji" } }),
    });
    uji("Mutasi dengan CSRF token salah ditolak (HTTP 403 CSRF_DITOLAK)", resWrongCsrf.status === 403);

    // Helper request admin yang sah
    const adminHeaders = () => ({
      "Content-Type": "application/json",
      Cookie: sessionCookie,
      Origin: BASE_URL,
      "X-CSRF-Token": csrfToken,
    });

    // ========================================================
    // SUITE 3: CRUD 9 TIPE KONTEN & REFLEKSI SSR LANGSUNG
    // ========================================================
    console.log("\n--- Bagian 3: CRUD 9 Tipe Konten & Refleksi Langsung ke Publik ---");

    // 3.1 Tipe 1: Visi Misi
    const resGetVisi = await fetch(`${BASE_URL}/api/admin/konten?id=visiMisi`, {
      headers: { Cookie: sessionCookie },
    });
    const existingVisiData = (await resGetVisi.json())?.entri?.data;

    const timestampUji = Date.now();
    const visiUji = `Mewujudkan generasi anak berkarakter Kristus yang cerdas dan ceria (Uji ${timestampUji})`;
    const resVisi = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "visiMisi",
        id: "visiMisi",
        data: {
          visi: visiUji,
          misi: [
            "Menyelenggarakan pembelajaran berbasis kasih.",
            "Mengembangkan kemandirian dan kreativitas anak."
          ],
        },
      }),
    });
    uji("Simpan perubahan visi & misi berhasil (HTTP 200)", resVisi.status === 200);

    // Refleksi SSR di /visi-misi
    const resVisiSsr = await fetch(`${BASE_URL}/visi-misi`);
    const htmlVisiSsr = await resVisiSsr.text();
    uji("Perubahan visi baru langsung tampil di halaman SSR /visi-misi tanpa rebuild", htmlVisiSsr.includes(visiUji));

    // Tolak hapus singleton visiMisi
    const resDelVisi = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: "visiMisi", konfirmasi: true }),
    });
    uji("Penghapusan konten tunggal visiMisi ditolak (HTTP 400 TUNGGAL_TIDAK_BISA_DIHAPUS)", resDelVisi.status === 400);

    // 3.2 Tipe 2: Kegiatan
    const slugKegiatan = `kegiatan-uji-lapangan-${timestampUji}`;
    const judulKegiatan = `Field Trip Anak Uji ${timestampUji}`;
    const resBuatKegiatan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "kegiatan",
        id: `kegiatan-${slugKegiatan}`,
        data: {
          slug: slugKegiatan,
          judul: judulKegiatan,
          tanggal: "15 Oktober 2026",
          kategoriProgram: "kegiatan-rutin",
          ringkasan: "Kegiatan observasi lapangan pengenalan tanaman dan bunga.",
          deskripsi: "Anak-anak belajar mengenali tanaman dengan bimbingan guru dan wali murid.",
          foto: [
            {
              gambar: {
                sumber: "berkas",
                path: "/images/galeri/field-school-pengenalan-profesi-1.jpg",
              },
              keterangan: "Foto kunjungan belajar profesi anak-anak",
            },
          ],
          tampilkan: true,
          urutan: 99,
        },
      }),
    });
    const jsonBuatKegiatan = await resBuatKegiatan.json().catch(() => ({}));
    const idKegiatanCreated = jsonBuatKegiatan.id || `kegiatan-${slugKegiatan}`;
    uji("Tambah kegiatan baru berhasil (HTTP 200)", resBuatKegiatan.status === 200 && /^[0-9a-f]{20}$/.test(idKegiatanCreated));

    // Refleksi di /kegiatan dan /kegiatan/[slug]
    const resKegiatanList = await fetch(`${BASE_URL}/kegiatan`);
    const htmlKegiatanList = await resKegiatanList.text();
    uji("Kegiatan baru langsung tampil di daftar halaman SSR /kegiatan", htmlKegiatanList.includes(judulKegiatan));

    const resKegiatanDetail = await fetch(`${BASE_URL}/kegiatan/${slugKegiatan}`);
    const htmlKegiatanDetail = await resKegiatanDetail.text();
    uji("Halaman detail kegiatan SSR merespon HTTP 200 dan memuat konten", resKegiatanDetail.status === 200 && htmlKegiatanDetail.includes(judulKegiatan));

    // Toggle sembunyikan kegiatan (tampilkan = false)
    const resToggleKegiatan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "PATCH",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idKegiatanCreated, tampilkan: false }),
    });
    uji("PATCH ubah tampilkan = false pada kegiatan berhasil (HTTP 200)", resToggleKegiatan.status === 200);

    const resKegiatanHidden = await fetch(`${BASE_URL}/kegiatan`);
    const htmlKegiatanHidden = await resKegiatanHidden.text();
    uji("Kegiatan yang disembunyikan TIDAK tampil di daftar SSR /kegiatan", !htmlKegiatanHidden.includes(judulKegiatan));

    // Tolak hapus tanpa konfirmasi
    const resDelNoKonfir = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idKegiatanCreated, konfirmasi: false }),
    });
    uji("Hapus kegiatan tanpa konfirmasi ditolak (HTTP 400 BUTUH_KONFIRMASI)", resDelNoKonfir.status === 400);

    // Hapus dengan konfirmasi
    const resDelKegiatan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idKegiatanCreated, konfirmasi: true }),
    });
    uji("Hapus kegiatan dengan konfirmasi berhasil (HTTP 200)", resDelKegiatan.status === 200);

    // 3.3 Tipe 3: Guru
    const namaGuruUji = `Ibu Maria Uji ${timestampUji}`;
    const resBuatGuru = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "guru",
        id: "guru-baru",
        data: {
          nama: namaGuruUji,
          jabatan: "Pengajar Kelompok A",
          kategori: "pengajar",
          pendidikan: "S.Pd. PAUD",
          urutan: 99,
          tampilkan: true,
          foto: {
            sumber: "berkas",
            path: "/placeholders/placeholder-foto-guru.svg",
          },
        },
      }),
    });
    const jsonBuatGuru = await resBuatGuru.json().catch(() => ({}));
    const idGuruUji = jsonBuatGuru.id;
    uji("Tambah guru baru berhasil (HTTP 200)", resBuatGuru.status === 200 && /^[0-9a-f]{20}$/.test(idGuruUji));

    const resGuruSsr = await fetch(`${BASE_URL}/guru`);
    const htmlGuruSsr = await resGuruSsr.text();
    uji("Guru baru langsung tampil di halaman SSR /guru", htmlGuruSsr.includes(namaGuruUji));

    // Hapus guru uji
    const resDelGuru = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idGuruUji, konfirmasi: true }),
    });
    uji("Hapus guru uji berhasil (HTTP 200)", resDelGuru.status === 200);

    // 3.4 Tipe 4: Profil Sekolah
    // Ambil data profilSekolah yang ada, perbarui moto, lalu simpan
    const resGetProfil = await fetch(`${BASE_URL}/api/admin/konten?id=profilSekolah`, {
      headers: { Cookie: sessionCookie },
    });
    const jsonGetProfil = await resGetProfil.json();
    const existingProfilData = jsonGetProfil.entri?.data || {};

    const motoUji = `Melayani dengan Kasih dan Ketulusan (Uji ${timestampUji})`;
    const updatedProfilData = {
      ...existingProfilData,
      moto: motoUji,
    };

    const resProfil = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "profilSekolah",
        id: "profilSekolah",
        data: updatedProfilData,
      }),
    });
    uji("Update profil sekolah berhasil (HTTP 200)", resProfil.status === 200);

    const resProfilSsr = await fetch(`${BASE_URL}/profil`);
    const htmlProfilSsr = await resProfilSsr.text();
    uji("Moto profil baru langsung tampil di halaman SSR /profil", htmlProfilSsr.includes(motoUji));

    const resDelProfil = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: "profilSekolah", konfirmasi: true }),
    });
    uji("Penghapusan singleton profilSekolah ditolak (HTTP 400)", resDelProfil.status === 400);

    // 3.5 Tipe 5: Fasilitas
    const namaFasilitasUji = `Laboratorium Cilik ${timestampUji}`;
    const resBuatFasilitas = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "fasilitas",
        id: "fasilitas-baru",
        data: {
          nama: namaFasilitasUji,
          deskripsi: "Ruang eksperimen sains sederhana ramah anak.",
          urutan: 99,
          tampilkan: true,
        },
      }),
    });
    const jsonBuatFasilitas = await resBuatFasilitas.json().catch(() => ({}));
    const idFasilitasUji = jsonBuatFasilitas.id;
    uji("Tambah fasilitas baru berhasil (HTTP 200)", resBuatFasilitas.status === 200 && /^[0-9a-f]{20}$/.test(idFasilitasUji));

    const resFasilitasSsr = await fetch(`${BASE_URL}/profil`);
    const htmlFasilitasSsr = await resFasilitasSsr.text();
    uji("Fasilitas baru tampil di halaman SSR /profil", htmlFasilitasSsr.includes(namaFasilitasUji));

    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idFasilitasUji, konfirmasi: true }),
    });

    // 3.6 Tipe 6: Program Belajar
    // Ambil data programBelajar yang ada, perbarui deskripsi / nama kelompok, lalu simpan
    const resGetProg = await fetch(`${BASE_URL}/api/admin/konten?id=programBelajar`, {
      headers: { Cookie: sessionCookie },
    });
    const jsonGetProg = await resGetProg.json();
    const existingProgData = jsonGetProg.entri?.data || { kelompok: [] };
    const namaKelompokUji = `KB Sinar Kasih (Uji ${timestampUji})`;

    const updatedProgData = {
      kelompok: [
        {
          id: "kb-sinar-kasih",
          nama: namaKelompokUji,
          rentangUsia: "3 - 6 Tahun",
          jadwal: "Senin - Jumat, 08.00 - 11.00 WITA",
          fokus: ["Karakter Kristiani", "Sosialisasi"],
        },
      ],
    };

    const resProgBelajar = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "programBelajar",
        id: "programBelajar",
        data: updatedProgData,
      }),
    });
    uji("Update program belajar berhasil (HTTP 200)", resProgBelajar.status === 200);

    const resProgSsr = await fetch(`${BASE_URL}/program`);
    const htmlProgSsr = await resProgSsr.text();
    uji("Program belajar baru langsung tampil di halaman SSR /program", htmlProgSsr.includes(namaKelompokUji));

    const resDelProgBelajar = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: "programBelajar", konfirmasi: true }),
    });
    uji("Penghapusan singleton programBelajar ditolak (HTTP 400)", resDelProgBelajar.status === 400);

    // 3.7 Tipe 7: Program Kegiatan
    const namaProgKegUji = `Senam Ceria Anak ${timestampUji}`;
    const resBuatProgKeg = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "programKegiatan",
        id: "programKegiatan-baru",
        data: {
          nama: namaProgKegUji,
          jenis: "rutin",
          urutan: 99,
        },
      }),
    });
    const jsonBuatProgKeg = await resBuatProgKeg.json().catch(() => ({}));
    const idProgKegUji = jsonBuatProgKeg.id;
    uji("Tambah program kegiatan berhasil (HTTP 200)", resBuatProgKeg.status === 200 && Boolean(idProgKegUji));

    const resProgKegSsr = await fetch(`${BASE_URL}/program`);
    const htmlProgKegSsr = await resProgKegSsr.text();
    uji("Program kegiatan baru tampil di halaman SSR /program", htmlProgKegSsr.includes(namaProgKegUji));

    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idProgKegUji, konfirmasi: true }),
    });

    // 3.8 Tipe 8: Keunggulan
    const judulKeunggulanUji = `Kurikulum Karakter Kasih ${timestampUji}`;
    const resBuatKeunggulan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "keunggulan",
        id: "keunggulan-baru",
        data: {
          judul: judulKeunggulanUji,
          deskripsi: "Penanaman nilai budi pekerti dan empati sejak dini.",
          urutan: 99,
        },
      }),
    });
    const jsonBuatKeunggulan = await resBuatKeunggulan.json().catch(() => ({}));
    const idKeunggulanUji = jsonBuatKeunggulan.id;
    uji("Tambah keunggulan baru berhasil (HTTP 200)", resBuatKeunggulan.status === 200 && Boolean(idKeunggulanUji));

    const resBerandaSsr = await fetch(`${BASE_URL}/`);
    const htmlBerandaSsr = await resBerandaSsr.text();
    uji("Keunggulan baru tampil di Beranda SSR /", htmlBerandaSsr.includes(judulKeunggulanUji));

    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idKeunggulanUji, konfirmasi: true }),
    });

    // 3.9 Tipe 9: Kontak
    // Ambil data kontak yang ada, perbarui catatanLokasi / alamat, lalu simpan
    const resGetKontak = await fetch(`${BASE_URL}/api/admin/konten?id=kontak`, {
      headers: { Cookie: sessionCookie },
    });
    const jsonGetKontak = await resGetKontak.json();
    const existingKontakData = jsonGetKontak.entri?.data || {};

    const updatedKontakData = {
      ...existingKontakData,
      catatanLokasi: `Dekat Kantor Walikota Kupang (Uji ${timestampUji})`,
    };

    const resKontak = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "kontak",
        id: "kontak",
        data: updatedKontakData,
      }),
    });
    uji("Update kontak berhasil (HTTP 200)", resKontak.status === 200);

    const resKontakSsr = await fetch(`${BASE_URL}/kontak`);
    const htmlKontakSsr = await resKontakSsr.text();
    uji("Kontak yang diperbarui tampil di halaman SSR /kontak", htmlKontakSsr.includes(`Uji ${timestampUji}`));

    const resDelKontak = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: "kontak", konfirmasi: true }),
    });
    uji("Penghapusan singleton kontak ditolak (HTTP 400)", resDelKontak.status === 400);

    // Pulihkan data singleton ke keadaan awal agar database lokal tetap bersih
    if (existingVisiData) {
      await fetch(`${BASE_URL}/api/admin/konten`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ tipe: "visiMisi", id: "visiMisi", data: existingVisiData }),
      });
    }
    if (existingProfilData && existingProfilData.namaSekolah) {
      await fetch(`${BASE_URL}/api/admin/konten`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ tipe: "profilSekolah", id: "profilSekolah", data: existingProfilData }),
      });
    }
    if (existingProgData && existingProgData.kelompok?.length > 0) {
      await fetch(`${BASE_URL}/api/admin/konten`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ tipe: "programBelajar", id: "programBelajar", data: existingProgData }),
      });
    }
    if (existingKontakData && existingKontakData.alamat) {
      await fetch(`${BASE_URL}/api/admin/konten`, {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ tipe: "kontak", id: "kontak", data: existingKontakData }),
      });
    }

    // ========================================================
    // SUITE 4: VALIDASI SKEMA, XSS, DAN SQL INJECTION
    // ========================================================
    console.log("\n--- Bagian 4: Validasi Skema, Proteksi XSS, & SQL Injection ---");

    // 4.1 Validasi kolom wajib kosong (Guru tanpa nama)
    const resValNamaKosong = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "guru",
        data: { jabatan: "Pengajar" },
      }),
    });
    const jsonValNama = await resValNamaKosong.json();
    uji("Validasi guru tanpa nama ditolak (HTTP 422 VALIDASI_GAGAL)", resValNamaKosong.status === 422 && Boolean(jsonValNama.galat?.nama));

    // 4.2 Validasi tautan gambar tidak aman (http alih-alih https)
    const resValHttp = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "guru",
        data: {
          nama: "Guru Uji HTTP",
          jabatan: "Pengajar",
          foto: { sumber: "luar", url: "http://insecure-cdn.com/foto.jpg" },
        },
      }),
    });
    uji("Tautan luar dengan protokol tidak aman http:// ditolak (HTTP 422)", resValHttp.status === 422);

    // 4.3 Validasi batas panjang teks (nama kegiatan > 120 karakter)
    const resValPanjang = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "kegiatan",
        data: {
          slug: "kegiatan-panjang",
          judul: "A".repeat(160),
          ringkasan: "Ringkasan",
        },
      }),
    });
    uji("Teks melebihi batas panjang karakter ditolak (HTTP 422)", resValPanjang.status === 422);

    // 4.4 Proteksi XSS - Tag script disimpan aman dan di-escape saat render SSR publik
    const xssPayload = '<script>alert("xss-uji")</script>';
    const idXssKegiatan = `kegiatan-xss-test-${timestampUji}`;
    const resXssPost = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "kegiatan",
        id: "kegiatan-baru",
        data: {
          slug: `xss-test-${timestampUji}`,
          judul: `Judul XSS ${xssPayload}`,
          tanggal: "15 Oktober 2026",
          ringkasan: "Uji XSS",
          foto: [
            {
              gambar: { sumber: "berkas", path: "/placeholders/placeholder-kegiatan.svg" },
              keterangan: "Foto uji",
            },
          ],
          tampilkan: true,
        },
      }),
    });
    const jsonXssKegiatan = await resXssPost.json().catch(() => ({}));
    const actualXssId = jsonXssKegiatan.id || idXssKegiatan;

    const resXssSsr = await fetch(`${BASE_URL}/kegiatan`);
    const htmlXssSsr = await resXssSsr.text();
    uji("Payload tag <script> di-escape di HTML publik SSR (&lt;script&gt;)", htmlXssSsr.includes("&lt;script&gt;alert(&quot;xss-uji&quot;)&lt;/script&gt;") && !htmlXssSsr.includes('<script>alert("xss-uji")</script>'));

    // Bersihkan entri XSS
    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: actualXssId, konfirmasi: true }),
    });

    // 4.5 Keamanan SQL Injection pada query parameter
    const resSqlInj = await fetch(`${BASE_URL}/api/admin/konten?tipe=' OR '1'='1`, {
      headers: { Cookie: sessionCookie },
    });
    const jsonSqlInj = await resSqlInj.json();
    uji("Payload SQL Injection pada parameter tipe ditangani aman (HTTP 200 dengan 0 item)", resSqlInj.status === 200 && Array.isArray(jsonSqlInj.items) && jsonSqlInj.items.length === 0);

    const resSqlInjId = await fetch(`${BASE_URL}/api/admin/konten?id=' UNION SELECT 1,2,3,4,5,6,7,8 --`, {
      headers: { Cookie: sessionCookie },
    });
    uji("Payload SQL Injection pada parameter ID ditangani aman tanpa error (HTTP 404 TIDAK_DITEMUKAN)", resSqlInjId.status === 404);

    // ========================================================
    // SUITE 5: PENGELOLAAN FOTO & MEDIA WEBP
    // ========================================================
    console.log("\n--- Bagian 5: Pengelolaan Foto & Media WebP di D1 ---");

    // 5.1 Unggah WebP valid (dua varian Base64)
    const dummyWebpBesar = buatWebpBuffer(1024);
    const dummyWebpKecil = buatWebpBuffer(256);
    const idMediaUji = `foto_uji_${timestampUji}`;

    const resUpload = await fetch(`${BASE_URL}/api/admin/media`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        id: idMediaUji,
        besarBase64: dummyWebpBesar.toString("base64"),
        kecilBase64: dummyWebpKecil.toString("base64"),
        lebarBesar: 1200,
        tinggiBesar: 800,
        lebarKecil: 400,
        tinggiKecil: 266,
      }),
    });
    const jsonUpload = await resUpload.json();
    uji("Unggah foto WebP valid berhasil (HTTP 200)", resUpload.status === 200 && jsonUpload.ok === true);
    uji("Respon unggah menyertakan path /media/[id]", jsonUpload.path === `/media/${idMediaUji}`);

    // 5.2 Penyajian varian besar dengan Cache-Control immutable
    const resServeBesar = await fetch(`${BASE_URL}/media/${idMediaUji}`);
    const cacheHeader = resServeBesar.headers.get("cache-control") || "";
    uji("Penyajian /media/[id] varian besar merespon HTTP 200", resServeBesar.status === 200);
    uji("Content-Type foto adalah image/webp", resServeBesar.headers.get("content-type")?.includes("image/webp"));
    uji("Header Cache-Control memuat public, max-age=31536000, immutable", cacheHeader.includes("immutable") && cacheHeader.includes("31536000"));

    // 5.3 Penyajian varian kecil
    const resServeKecil = await fetch(`${BASE_URL}/media/${idMediaUji}?varian=kecil`);
    uji("Penyajian /media/[id]?varian=kecil berhasil (HTTP 200)", resServeKecil.status === 200);

    // 5.4 Unggah ditolak jika byte awal bukan format WebP
    const fakeBytes = Buffer.from("BUKAN_WEBP_HEADER_PALSU_1234567890");
    const resFakeUpload = await fetch(`${BASE_URL}/api/admin/media`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        id: `foto_palsu_${timestampUji}`,
        besarBase64: fakeBytes.toString("base64"),
        kecilBase64: fakeBytes.toString("base64"),
      }),
    });
    uji("Unggah berkas bukan WebP ditolak (HTTP 422 FORMAT_TIDAK_VALID)", resFakeUpload.status === 422);

    // 5.5 Unggah tanpa data foto ditolak 400
    const resEmptyUpload = await fetch(`${BASE_URL}/api/admin/media`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({ id: "kosong" }),
    });
    uji("Unggah tanpa berkas ditolak (HTTP 400 DATA_TIDAK_LENGKAP)", resEmptyUpload.status === 400);

    // 5.6 Perlindungan foto yang masih dirujuk dalam konten
    const resGuruFotoRef = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        tipe: "guru",
        id: "guru-baru",
        data: {
          nama: "Guru Uji Referensi Media",
          jabatan: "Pengajar",
          kategori: "pengajar",
          foto: { sumber: "media", id: idMediaUji, path: `/media/${idMediaUji}` },
        },
      }),
    });
    const jsonGuruFotoRef = await resGuruFotoRef.json().catch(() => ({}));
    const idGuruFotoRef = jsonGuruFotoRef.id;

    const resDelRefMedia = await fetch(`${BASE_URL}/api/admin/media`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idMediaUji, force: false }),
    });
    uji("Hapus foto yang masih dirujuk ditolak (HTTP 409 MEDIA_MASIH_DIRUJUK)", resDelRefMedia.status === 409);

    // Bersihkan rujukan guru uji
    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idGuruFotoRef, konfirmasi: true }),
    });

    // 5.7 Hapus foto yang sudah tidak dirujuk
    const resDelMedia = await fetch(`${BASE_URL}/api/admin/media`, {
      method: "DELETE",
      headers: adminHeaders(),
      body: JSON.stringify({ id: idMediaUji, force: false }),
    });
    uji("Hapus foto yang tidak lagi dirujuk berhasil (HTTP 200)", resDelMedia.status === 200);

    // 5.8 Akses foto yang sudah dihapus menghasilkan 404
    const resMedia404 = await fetch(`${BASE_URL}/media/${idMediaUji}`);
    uji("Akses /media/[id] yang telah dihapus menghasilkan HTTP 404", resMedia404.status === 404);

    // ========================================================
    // SUITE 6: HEADER KEAMANAN, AKSESIBILITAS, & ARAHAN DOSEN
    // ========================================================
    console.log("\n--- Bagian 6: Header Keamanan, Aksesibilitas, & Kepatuhan UI ---");

    // 6.1 Header keamanan ketat pada rute admin
    const resAdminSecurity = await fetch(`${BASE_URL}/admin`, {
      headers: { Cookie: sessionCookie },
    });
    const csp = resAdminSecurity.headers.get("content-security-policy") || "";
    const xFrame = resAdminSecurity.headers.get("x-frame-options") || "";
    const xRobots = resAdminSecurity.headers.get("x-robots-tag") || "";
    uji("Header Content-Security-Policy terpasang pada /admin", csp.includes("default-src 'self'"));
    uji("Header X-Frame-Options bernilai DENY", xFrame === "DENY");
    uji("Header X-Robots-Tag bernilai noindex, nofollow", xRobots.includes("noindex"));

    // 6.2 Periksa font minimal 15px pada antarmuka admin
    const resFormHtml = await fetch(`${BASE_URL}/admin/guru/baru`, {
      headers: { Cookie: sessionCookie },
    });
    const htmlForm = await resFormHtml.text();
    uji("Halaman formulir admin memuat CSS global situs", htmlForm.includes("global.css") || htmlForm.includes("Plus Jakarta Sans") || htmlForm.includes("font-sans"));
    uji("Elemen form menggunakan teks minimal 15px (text-[15px] atau text-base)", htmlForm.includes("text-[15px]") || htmlForm.includes("text-base"));

    // 6.3 Bebas dari modal popup yang mengunci layar (dialog fixed inset-0)
    uji("Antarmuka koleksi tidak menggunakan dialog pop-up yang mengunci layar", !htmlAdmin.includes("<dialog") && !htmlAdmin.includes("modal-backdrop"));

    // 6.4 Sidebar tetap (sticky) dan bersih dari kartu modul di bawah
    uji("Sidebar admin menggunakan class sticky top-16 dan overflow-y-auto", htmlAdmin.includes("sticky top-16") && htmlAdmin.includes("overflow-y-auto"));
    uji("Halaman /admin tidak lagi menampilkan kartu 'Modul Konten Website'", !htmlAdmin.includes("heading-konten") && !htmlAdmin.includes("Modul Konten Website"));

    // 6.5 Verifikasi seluruh tautan Sidebar kiri menghasilkan HTTP 200
    const sidebarUrls = [
      "/admin",
      "/admin/pendaftar",
      "/admin/pengaturan",
      "/admin/kegiatan",
      "/admin/guru",
      "/admin/programBelajar",
      "/admin/programKegiatan",
      "/admin/keunggulan",
      "/admin/fasilitas",
      "/admin/profilSekolah",
      "/admin/kepala-sekolah",
      "/admin/visiMisi",
      "/admin/faq",
      "/admin/kontak",
    ];

    let semuaSidebarOk = true;
    for (const urlPath of sidebarUrls) {
      const res = await fetch(`${BASE_URL}${urlPath}`, {
        headers: { Cookie: sessionCookie },
        redirect: "follow",
      });
      if (res.status !== 200) {
        semuaSidebarOk = false;
        console.error(`[GAGAL LINK SIDEBAR] ${urlPath} menghasilkan status HTTP ${res.status}`);
      }
    }
    uji("Seluruh tautan menu Sidebar kiri valid dan merespons HTTP 200", semuaSidebarOk);

    // 6.6 Verifikasi tombol melayang WhatsApp publik berbentuk kapsul memanjang dengan logo & teks jelas
    const resPublicHome = await fetch(`${BASE_URL}/`, { redirect: "follow" });
    const htmlPublicHome = await resPublicHome.text();
    const hasWaCapsule = htmlPublicHome.includes("rounded-full") && htmlPublicHome.includes("px-4 py-3") && htmlPublicHome.includes("WhatsApp");
    const hasWaSvg = htmlPublicHome.includes("M.057 24l1.687-6.163");
    uji("Tombol WhatsApp publik berbentuk kapsul memanjang dengan logo resmi dan teks WhatsApp jelas", resPublicHome.status === 200 && hasWaCapsule && hasWaSvg);

    // 6.7 Kebersihan log dari kata sandi dan rahasia
    const serverLogs = emulator.getLogs();
    uji("Kata sandi admin TIDAK pernah bocor ke log console emulator", !serverLogs.includes(adminRahasia));
    uji("Kunci sesi SESI_KUNCI TIDAK pernah bocor ke log console emulator", !serverLogs.includes(sesiKunci));

    // ========================================================
    // 6.8 PENGUJIAN SISTEM AUTENTIKASI BERBASIS ROLE (RBAC) & PERLENGKAPAN BARU
    // ========================================================
    console.log("\n--- Pengujian Fitur RBAC (Superadmin vs Admin Sekolah) & Pelengkap ---");

    // 6.8.1 Tombol Masuk Admin di Navbar Publik
    const resPubNav = await fetch(`${BASE_URL}/`, { redirect: "follow" });
    const htmlPubNav = await resPubNav.text();
    const hasMasukAdminBtn = htmlPubNav.includes("/admin/masuk") && (htmlPubNav.includes("Masuk Admin") || htmlPubNav.includes("Masuk"));
    uji("Tautan subtle 'Masuk' tersedia di kanan atas navigasi publik", hasMasukAdminBtn);

    // 6.8.2 Tombol navigasi publik saat sesi aktif
    const resPubNavWithSession = await fetch(`${BASE_URL}/`, {
      headers: { Cookie: sessionCookie },
      redirect: "follow",
    });
    const htmlPubNavWithSession = await resPubNavWithSession.text();
    const hasDashboardAdminBtn = htmlPubNavWithSession.includes("/admin") && (htmlPubNavWithSession.includes("Dashboard Admin") || htmlPubNavWithSession.includes("Dashboard"));
    uji("Tautan subtle navigasi publik berubah menjadi 'Dashboard' saat memiliki sesi login aktif", hasDashboardAdminBtn);

    // 6.8.3 Login Superadmin dengan username + password
    const resLoginSuperadmin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.99" },
      body: JSON.stringify({ username: "superadmin", kataSandi: "superadmin123" }),
    });
    const jsonLoginSuperadmin = await resLoginSuperadmin.json();
    const csrfSuperadmin = jsonLoginSuperadmin.csrfToken || "";
    const setCookieSuper = resLoginSuperadmin.headers.get("set-cookie") || "";
    const superMatch = setCookieSuper.match(/admin_sesi=([^;]+)/);
    const superadminCookie = superMatch ? `admin_sesi=${superMatch[1]}` : "";
    uji(
      "Login Superadmin (username: superadmin) berhasil (HTTP 200)",
      resLoginSuperadmin.status === 200 && jsonLoginSuperadmin.ok === true && jsonLoginSuperadmin.peran === "superadmin"
    );

    // 6.8.4 Login Admin Sekolah dengan username + password
    const resLoginAdmin = await fetch(`${BASE_URL}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: BASE_URL, "X-Forwarded-For": "198.51.100.99" },
      body: JSON.stringify({ username: "admin", kataSandi: "admin123" }),
    });
    const jsonLoginAdmin = await resLoginAdmin.json();
    const csrfAdmin = jsonLoginAdmin.csrfToken || "";
    const setCookieAdmin = resLoginAdmin.headers.get("set-cookie") || "";
    const adminMatch = setCookieAdmin.match(/admin_sesi=([^;]+)/);
    const adminSekolahCookie = adminMatch ? `admin_sesi=${adminMatch[1]}` : "";
    uji(
      "Login Admin Sekolah (username: admin) berhasil (HTTP 200)",
      resLoginAdmin.status === 200 && jsonLoginAdmin.ok === true && jsonLoginAdmin.peran === "admin"
    );

    // 6.8.5 Akses halaman khusus Superadmin
    const resPagePengguna = await fetch(`${BASE_URL}/admin/pengguna`, { headers: { Cookie: superadminCookie } });
    const resPageDatabase = await fetch(`${BASE_URL}/admin/database`, { headers: { Cookie: superadminCookie } });
    const resPageLog = await fetch(`${BASE_URL}/admin/log-aktivitas`, { headers: { Cookie: superadminCookie } });
    const resPageProfil = await fetch(`${BASE_URL}/admin/profil-akun`, { headers: { Cookie: superadminCookie } });

    uji("Superadmin dapat mengakses halaman Kelola Akun (/admin/pengguna)", resPagePengguna.status === 200);
    uji("Superadmin dapat mengakses halaman Penggunaan Database (/admin/database)", resPageDatabase.status === 200);
    uji("Superadmin dapat mengakses halaman Log Aktivitas (/admin/log-aktivitas)", resPageLog.status === 200);
    uji("Superadmin dapat mengakses halaman Profil Akun (/admin/profil-akun)", resPageProfil.status === 200);

    // 6.8.6 Pembatasan akses role Admin Sekolah
    const resAdminHtmlView = await fetch(`${BASE_URL}/admin`, { headers: { Cookie: adminSekolahCookie } });
    const htmlAdminView = await resAdminHtmlView.text();
    const adminHasNoSuperMenu = !htmlAdminView.includes("/admin/pengguna") && !htmlAdminView.includes("/admin/database");
    uji("Menu Sistem & Superadmin disembunyikan dari sidebar untuk role Admin Sekolah", adminHasNoSuperMenu);

    const rawAdminToPengguna = await rawHttpRequest(`${BASE_URL}/admin/pengguna`, { headers: { Cookie: adminSekolahCookie } });
    uji("Admin Sekolah diarahkan/ditolak (HTTP 302/403) saat mencoba mengakses /admin/pengguna", rawAdminToPengguna.status === 302 || rawAdminToPengguna.status === 403);

    const rawAdminToDatabase = await rawHttpRequest(`${BASE_URL}/admin/database`, { headers: { Cookie: adminSekolahCookie } });
    uji("Admin Sekolah diarahkan/ditolak (HTTP 302/403) saat mencoba mengakses /admin/database", rawAdminToDatabase.status === 302 || rawAdminToDatabase.status === 403);

    const resAdminApiForbidden = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      method: "POST",
      headers: { Cookie: adminSekolahCookie, "Content-Type": "application/json", Origin: BASE_URL },
      body: JSON.stringify({ username: "test_hacker", namaTampilan: "Test", kataSandi: "123456" }),
    });
    uji("Admin Sekolah ditolak HTTP 403 saat memanggil API /api/admin/pengguna", resAdminApiForbidden.status === 403);

    // 6.8.7 Operasi Akun oleh Superadmin (Create, Patch, Delete)
    const testUsername = `guru_uji_${Date.now().toString(36)}`;
    const resCreateUser = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      method: "POST",
      headers: { Cookie: superadminCookie, "Content-Type": "application/json", Origin: BASE_URL, "X-CSRF-Token": csrfSuperadmin },
      body: JSON.stringify({
        username: testUsername,
        namaTampilan: "Ibu Guru Uji",
        peran: "admin",
        kataSandi: "katasandi123",
      }),
    });
    const jsonCreateUser = await resCreateUser.json().catch(() => ({}));
        const createdUserId = jsonCreateUser.id;
    uji("Superadmin berhasil membuat akun admin baru (HTTP 201)", resCreateUser.status === 201 && jsonCreateUser.success === true && Boolean(createdUserId));

    const resPatchUser = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      method: "PATCH",
      headers: { Cookie: superadminCookie, "Content-Type": "application/json", Origin: BASE_URL, "X-CSRF-Token": csrfSuperadmin },
      body: JSON.stringify({
        id: createdUserId,
        namaTampilan: "Ibu Guru Uji Diperbarui",
      }),
    });
    const jsonPatchUser = await resPatchUser.json();
    uji("Superadmin berhasil mengubah nama akun admin (HTTP 200)", resPatchUser.status === 200 && jsonPatchUser.success === true);

    const resDeleteUser = await fetch(`${BASE_URL}/api/admin/pengguna`, {
      method: "DELETE",
      headers: { Cookie: superadminCookie, "Content-Type": "application/json", Origin: BASE_URL, "X-CSRF-Token": csrfSuperadmin },
      body: JSON.stringify({ id: createdUserId }),
    });
    const jsonDeleteUser = await resDeleteUser.json();
    uji("Superadmin berhasil menghapus akun admin uji (HTTP 200)", resDeleteUser.status === 200 && jsonDeleteUser.success === true);

    // 6.8.8 Pembersihan Database oleh Superadmin
    const resBersihkanDb = await fetch(`${BASE_URL}/api/admin/database/bersihkan`, {
      method: "POST",
      headers: { Cookie: superadminCookie, Origin: BASE_URL, "X-CSRF-Token": csrfSuperadmin },
    });
    const jsonBersihkanDb = await resBersihkanDb.json();
        uji("Superadmin berhasil menjalankan pembersihan database (/api/admin/database/bersihkan) (HTTP 200)", resBersihkanDb.status === 200 && jsonBersihkanDb.success === true);

    // 6.8.9 Unduh Data Pendaftar dalam format CSV / Excel
        const resUnduhCsv = await fetch(`${BASE_URL}/api/admin/pendaftar/unduh`, {
      headers: { Cookie: superadminCookie },
    });
    const csvBuffer = await resUnduhCsv.arrayBuffer();
    const csvBytes = new Uint8Array(csvBuffer);
    const hasUtf8Bom = csvBytes[0] === 0xef && csvBytes[1] === 0xbb && csvBytes[2] === 0xbf;
    const csvText = new TextDecoder("utf-8").decode(csvBytes);
    const isCsvValid = resUnduhCsv.status === 200 &&
      (resUnduhCsv.headers.get("content-type") || "").includes("text/csv") &&
      hasUtf8Bom &&
      csvText.includes("Nama Anak") &&
      csvText.includes("Nomor WhatsApp");
    uji("Endpoint unduh data pendaftar (/api/admin/pendaftar/unduh) merespons HTTP 200 dengan CSV ber-BOM UTF-8", isCsvValid);

    // 6.8.10 Pengujian Pemisahan Menu Superadmin vs Admin
    const rawSuperToAdmin = await rawHttpRequest(`${BASE_URL}/admin`, { headers: { Cookie: superadminCookie } });
    uji("Superadmin diarahkan otomatis ke /admin/pengguna saat membuka /admin (HTTP 302)", rawSuperToAdmin.status === 302 && rawSuperToAdmin.location === "/admin/pengguna");

    const resSuperHtmlView = await fetch(`${BASE_URL}/admin/pengguna`, { headers: { Cookie: superadminCookie } });
    const htmlSuperView = await resSuperHtmlView.text();
    const superHasNoSchoolMenu = !htmlSuperView.includes('href="/admin/pendaftar"') && !htmlSuperView.includes('href="/admin/kegiatan"');
    uji("Menu operasional sekolah (Pendaftar, Kegiatan) disembunyikan dari sidebar untuk role Superadmin", superHasNoSchoolMenu);

    // 6.8.11 Pengujian Soft-delete, Arsip Terhapus, & Undo (Pemulihan Data)
    // a. Buat kegiatan dummy
    const dummyKegiatanId = `kegiatan-arsip-${Date.now()}`;
    const dummyTitle = `Kegiatan Uji Arsip ${Date.now()}`;
    const resCreateKegiatan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "POST",
      headers: {
        Cookie: adminSekolahCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": csrfAdmin,
      },
      body: JSON.stringify({
        tipe: "kegiatan",
        id: dummyKegiatanId,
        data: {
          slug: `arsip-${Date.now()}`,
          judul: dummyTitle,
          tanggal: "03 November 2026",
          kategoriProgram: "kegiatan-rutin",
          ringkasan: "Ringkasan uji coba arsip terhapus",
          deskripsi: "Deskripsi kegiatan uji coba pemulihan data terhapus.",
          foto: [
            {
              gambar: {
                sumber: "berkas",
                path: "/images/galeri/field-school-pengenalan-profesi-1.jpg",
              },
              keterangan: "Foto uji coba",
            },
          ],
          tampilkan: true,
          urutan: 99,
        },
      }),
    });
    const jsonCreateKegiatan = await resCreateKegiatan.json().catch(() => ({}));
    const actualDummyKegiatanId = jsonCreateKegiatan.id || dummyKegiatanId;
    uji("Admin berhasil membuat data kegiatan dummy untuk pengujian arsip (HTTP 200)", resCreateKegiatan.status === 200 && jsonCreateKegiatan.ok === true);

    // b. Admin menghapus kegiatan dummy -> data masuk ke arsip_terhapus
    const resHapusKegiatan = await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: {
        Cookie: adminSekolahCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": csrfAdmin,
      },
      body: JSON.stringify({ id: actualDummyKegiatanId, konfirmasi: true }),
    });
    const jsonHapusKegiatan = await resHapusKegiatan.json().catch(() => ({}));
    uji("Penghapusan data konten mencadangkan data ke arsip_terhapus (HTTP 200)", resHapusKegiatan.status === 200 && jsonHapusKegiatan.ok === true);

    // c. Superadmin melihat data di halaman log-aktivitas / daftar arsip
    const resPageLogWithArsip = await fetch(`${BASE_URL}/admin/log-aktivitas`, { headers: { Cookie: superadminCookie } });
    const htmlLogWithArsip = await resPageLogWithArsip.text();
    const arsipMatch = htmlLogWithArsip.match(/data-id="(\d+)"[^>]*data-judul="[^"]*Kegiatan Uji Arsip/);
    const arsipId = arsipMatch ? Number(arsipMatch[1]) : 0;
    uji("Halaman Log Aktivitas memuat item arsip terhapus dengan ID valid", arsipId > 0 && htmlLogWithArsip.includes(dummyTitle));

    // d. Role Admin Sekolah DITOLAK memulihkan sampah (HTTP 403)
    const resForbiddenPulihkan = await fetch(`${BASE_URL}/api/admin/sampah/pulihkan`, {
      method: "POST",
      headers: {
        Cookie: adminSekolahCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": csrfAdmin,
      },
      body: JSON.stringify({ id: arsipId }),
    });
    uji("Admin Sekolah ditolak (HTTP 403) saat mencoba memulihkan arsip data", resForbiddenPulihkan.status === 403);

    // e. Superadmin memulihkan (Undo) data kegiatan dari arsip
    const resPulihkan = await fetch(`${BASE_URL}/api/admin/sampah/pulihkan`, {
      method: "POST",
      headers: {
        Cookie: superadminCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": csrfSuperadmin,
      },
      body: JSON.stringify({ id: arsipId }),
    });
    const jsonPulihkan = await resPulihkan.json().catch(() => ({}));
    uji("Superadmin berhasil memulihkan data (Undo) dari arsip_terhapus (HTTP 200)", resPulihkan.status === 200 && jsonPulihkan.success === true);

    // f. Verifikasi data kegiatan yang dipulihkan kembali ada di sistem
    const resPageKegiatan = await fetch(`${BASE_URL}/kegiatan`);
    const htmlKegiatan = await resPageKegiatan.text();
    uji("Data kegiatan yang dipulihkan kembali ada di sistem (HTTP 200)", resPageKegiatan.status === 200 && htmlKegiatan.includes(dummyTitle));

    // g. Hapus kembali kegiatan dummy
    await fetch(`${BASE_URL}/api/admin/konten`, {
      method: "DELETE",
      headers: {
        Cookie: adminSekolahCookie,
        "Content-Type": "application/json",
        Origin: BASE_URL,
        "X-CSRF-Token": csrfAdmin,
      },
      body: JSON.stringify({ id: actualDummyKegiatanId, konfirmasi: true }),
    });

    // Cari ID arsip baru setelah dihapus ulang
    const resPageLog2 = await fetch(`${BASE_URL}/admin/log-aktivitas`, { headers: { Cookie: superadminCookie } });
    const htmlLog2 = await resPageLog2.text();
    const arsipMatch2 = htmlLog2.match(/data-id="(\d+)"[^>]*data-judul="[^"]*Kegiatan Uji Arsip/);
    const arsipId2 = arsipMatch2 ? Number(arsipMatch2[1]) : 0;

    // h. Superadmin menghapus arsip secara permanen
    if (arsipId2 > 0) {
      const resHapusPermanen = await fetch(`${BASE_URL}/api/admin/sampah/hapus-permanen`, {
        method: "POST",
        headers: {
          Cookie: superadminCookie,
          "Content-Type": "application/json",
          Origin: BASE_URL,
          "X-CSRF-Token": csrfSuperadmin,
        },
        body: JSON.stringify({ id: arsipId2 }),
      });
      const jsonHapusPermanen = await resHapusPermanen.json().catch(() => ({}));
      uji("Superadmin berhasil menghapus permanen data di arsip_terhapus (HTTP 200)", resHapusPermanen.status === 200 && jsonHapusPermanen.success === true);
    }

  } finally {
    try {
      execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
        stdio: "ignore",
        cwd: rootDir,
      });
    } catch {}
    emulator.stop();
    console.log("\n[OK] Emulator Suite Utama dihentikan.");
  }

  // ========================================================
  // SUITE 7: PENGUJIAN KONFIGURASI RAHASIA HILANG (503)
  // ========================================================
  console.log("\n--- Bagian 7: Pengujian Konfigurasi Rahasia Hilang (503) ---");
  const PORT_MISSING = 8795;
  console.log(`Menyalakan emulator tanpa ADMIN_RAHASIA di port ${PORT_MISSING}...`);

  const emulatorMissing = await spawnWrangler(PORT_MISSING, [
    "PENDAFTARAN_AKTIF=true",
    "RESEND_API_KEY=test_mock_key",
    "EMAIL_PENERIMA=test@sinarkasih.sch.id",
    // ADMIN_RAHASIA dan SESI_KUNCI sengaja tidak disertakan
  ]);

  try {
    const resMissingLogin = await fetch(`http://127.0.0.1:${PORT_MISSING}/api/admin/masuk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: `http://127.0.0.1:${PORT_MISSING}` },
      body: JSON.stringify({ kataSandi: "coba" }),
    });
    const jsonMissing = await resMissingLogin.json();
    uji("API login merespon HTTP 503 saat rahasia belum dikonfigurasi", resMissingLogin.status === 503 && jsonMissing.kode === "LAYANAN_TIDAK_SIAP");

    const resMissingPage = await fetch(`http://127.0.0.1:${PORT_MISSING}/admin/masuk`);
    const htmlMissingPage = await resMissingPage.text();
    uji("Halaman /admin/masuk merespon ramah saat rahasia belum dikonfigurasi", resMissingPage.status === 503 && htmlMissingPage.includes("Layanan Belum Dikonfigurasi"));

  } finally {
    emulatorMissing.stop();
    console.log("[OK] Emulator Suite Konfigurasi Hilang dihentikan.");

    // Bersihkan catatan login_gagal agar tidak memblokir sesi lokal dev
    try {
      execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
        stdio: "ignore",
        cwd: rootDir,
      });
    } catch {}
  }

  // ========================================================
  // RINGKASAN AKHIR
  // ========================================================
  console.log("\n============================================================");
  console.log("                 RINGKASAN HASIL PENGUJIAN");
  console.log("============================================================");
  console.log(`Total Pengujian : ${totalUji}`);
  console.log(`LULUS (PASS)    : ${totalLulus}`);
  console.log(`GAGAL (FAIL)    : ${totalGagal}`);

  if (totalGagal > 0) {
    console.error(`\n[GAGAL] Terdapat ${totalGagal} pengujian yang tidak lulus!`);
    process.exit(1);
  } else {
    console.log(`\n[SELESAI] Seluruh ${totalLulus} pengujian dashboard admin lolos 100%!`);
    process.exit(0);
  }
}

runTestSuite().catch((err) => {
  console.error("Fatal error dalam suite uji admin:", err);
  process.exit(1);
});
