import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SERVER_PORT = 8807;
const BASE_URL = `http://127.0.0.1:${SERVER_PORT}`;
const PORT_CDP = 9403;
const ARTIFACTS_DIR = "C:\\Users\\ACER\\.gemini\\antigravity\\brain\\2fc11ca1-e28a-41ac-96c4-9f724eaea556\\screenshots";

fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

console.log("=== TANGKAPAN LAYAR TASK D: PENDAFTAR & PENGATURAN (375px & 1280px) ===");

// 1. Baca rahasia dari .dev.vars
let adminRahasia = "";
if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
  const varsContent = fs.readFileSync(path.resolve(rootDir, ".dev.vars"), "utf8");
  for (const line of varsContent.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("ADMIN_RAHASIA=")) {
      adminRahasia = trimmed.substring("ADMIN_RAHASIA=".length).trim();
    }
  }
}

// 2. Siapkan data pendaftar demo di D1 lokal
console.log("Menyiapkan data pendaftar & pengaturan demo di D1...");
const sampleId = "pendaftar-demo-001";
const tmpSql = path.resolve(rootDir, `dist/server/.tmp_demo_seed.sql`);
fs.writeFileSync(
  tmpSql,
  `
  DELETE FROM login_gagal;
  INSERT OR REPLACE INTO pendaftar (id, dibuat_pada, nama_anak, tanggal_lahir, jenjang, nama_ortu, whatsapp, email, catatan, status, email_terkirim, catatan_admin, diubah_pada, diubah_oleh)
  VALUES (
    '${sampleId}',
    datetime('now', '-2 days'),
    'Grace Anugerah Kasih',
    '2021-06-15',
    'KB Sinar Kasih',
    'Bapak Markus Kasih',
    '6281234567890',
    'markus@kasih.test',
    'Mohon informasi seragam dan orientasi sekolah.',
    'baru',
    1,
    'Sudah diverifikasi via telepon. Menunggu jadwal orientasi.',
    datetime('now'),
    'admin'
  );
  DELETE FROM login_gagal;
  INSERT OR REPLACE INTO pendaftar (id, dibuat_pada, nama_anak, tanggal_lahir, jenjang, nama_ortu, whatsapp, email, catatan, status, email_terkirim, catatan_admin, diubah_pada, diubah_oleh)
  VALUES (
    'pendaftar-demo-002',
    datetime('now', '-5 days'),
    'Timothy Emanuel',
    '2021-03-20',
    'KB Sinar Kasih',
    'Ibu Yohana',
    '6281399887766',
    'yohana@kasih.test',
    'Ingin mendaftar program kelas pagi.',
    'dihubungi',
    0,
    'Sedang mengonfirmasi kelengkapan akta lahir.',
    datetime('now'),
    'admin'
  );
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('pendaftaran_buka', 'ya');
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('mulai', '2026-10-01');
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('selesai', '2026-11-30');
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('pengumuman_judul', 'Penerimaan Murid Baru Tahun Ajaran 2026/2027 Telah Dibuka!');
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('pengumuman_isi', 'PAUD Sinar Kasih membuka pendaftaran untuk Kelompok Bermain usia 3-6 tahun. Kuota terbatas.');
  INSERT OR REPLACE INTO pengaturan (kunci, nilai) VALUES ('pesan_tutup', 'Pendaftaran murid baru saat ini sedang ditutup. Silakan hubungi nomor WhatsApp sekolah untuk informasi lebih lanjut.');
  `,
  "utf8"
);

try {
  execSync(`npx wrangler d1 execute DB --local --file="${tmpSql}"`, {
    stdio: "inherit",
    cwd: rootDir,
  });
} finally {
  try {
    if (fs.existsSync(tmpSql)) fs.unlinkSync(tmpSql);
  } catch {}
}

// 3. Jalankan emulator server Cloudflare Workers
console.log("1. Menyalakan server Cloudflare Workers (SSR + D1)...");
const srvArgs = [
  "wrangler",
  "dev",
  "--config",
  "dist/server/wrangler.json",
  "--persist-to",
  ".wrangler/state",
  "--port",
  String(SERVER_PORT),
  "--ip",
  "127.0.0.1",
  "--env-file",
  path.resolve(rootDir, ".dev.vars"),
];

const srvProc = spawn("npx", srvArgs, {
  shell: true,
  cwd: rootDir,
  env: { ...process.env },
});

const stopServer = () => {
  try {
    if (srvProc.pid) {
      if (process.platform === "win32") {
        execSync(`taskkill /pid ${srvProc.pid} /f /t`, { stdio: "ignore" });
      } else {
        srvProc.kill("SIGKILL");
      }
    }
  } catch (_) {}
};

// Tunggu server siap
const start = Date.now();
while (Date.now() - start < 30000) {
  try {
    const r = await fetch(`${BASE_URL}/admin/masuk`);
    if (r.status > 0) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}
console.log("[OK] Server siap di " + BASE_URL);

// 4. Dapatkan cookie autentikasi via API login
console.log("2. Melakukan autentikasi admin...");
const resLogin = await fetch(`${BASE_URL}/api/admin/masuk`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Origin: BASE_URL,
  },
  body: JSON.stringify({ kataSandi: adminRahasia }),
});
const loginRespText = await resLogin.text();
const setCookieHeader = resLogin.headers.get("set-cookie") || "";
const cookieMatch = setCookieHeader.match(/admin_sesi=([^;]+)/);
const signedCookieVal = cookieMatch ? cookieMatch[1] : "";
if (!signedCookieVal) {
  console.error("Gagal mendapatkan cookie autentikasi. Status:", resLogin.status, "Body:", loginRespText);
  stopServer();
  process.exit(1);
}
console.log("[OK] Cookie sesi admin berhasil didapatkan.");

// 5. Jalankan Edge headless dengan remote debugging port
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = path.join(tmpdir(), "edge-cdp-task-d-" + Date.now());
fs.rmSync(profile, { recursive: true, force: true });

const edge = spawn(
  EDGE,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT_CDP}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--disable-gpu",
    "--hide-scrollbars",
    "about:blank",
  ],
  { stdio: "ignore" }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT_CDP}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("Edge CDP tidak merespons");
}

console.log("3. Menghubungkan ke browser Edge CDP...");
const wsUrl = await getWsUrl();
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let seq = 0;
const pending = new Map();
ws.addEventListener("message", (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, (res) => {
      if (res.error) reject(res.error);
      else resolve(res.result);
    });
    ws.send(JSON.stringify({ id, method, params }));
  });

await send("Page.enable");
await send("DOM.enable");
await send("Runtime.enable");
await send("Network.enable");

async function captureShot(url, width, height, filename, fullPage = true) {
  console.log(`Mengambil [${filename}] (${width}x${height}) -> ${url}...`);
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 768,
  });

  await send("Page.navigate", { url });
  await sleep(1500);

  const params = { format: "png" };
  if (fullPage) {
    const layout = await send("Page.getLayoutMetrics");
    const docWidth = Math.ceil(layout.contentSize.width);
    const docHeight = Math.ceil(layout.contentSize.height);
    params.clip = { x: 0, y: 0, width: docWidth, height: docHeight, scale: 1 };
    params.captureBeyondViewport = true;
  }

  const { data } = await send("Page.captureScreenshot", params);
  const outPath = path.join(ARTIFACTS_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(data, "base64"));
  console.log(`  -> Tersimpan: ${outPath} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
}

try {
  // Pasang Cookie Sesi di Browser CDP
  console.log("\nMemasang cookie autentikasi di browser CDP...");
  await send("Network.setCookie", {
    name: "admin_sesi",
    value: signedCookieVal,
    domain: "127.0.0.1",
    path: "/",
    httpOnly: true,
  });

  // A. Daftar Pendaftar /admin/pendaftar
  console.log("\n--- Tangkapan Layar: /admin/pendaftar ---");
  await captureShot(`${BASE_URL}/admin/pendaftar`, 375, 812, "admin-pendaftar-mobile-375.png", true);
  await captureShot(`${BASE_URL}/admin/pendaftar`, 1280, 900, "admin-pendaftar-desktop-1280.png", true);

  // B. Detail Pendaftar /admin/pendaftar/[id]
  console.log("\n--- Tangkapan Layar: /admin/pendaftar/:id ---");
  await captureShot(`${BASE_URL}/admin/pendaftar/${sampleId}`, 375, 812, "admin-pendaftar-detail-mobile-375.png", true);
  await captureShot(`${BASE_URL}/admin/pendaftar/${sampleId}`, 1280, 900, "admin-pendaftar-detail-desktop-1280.png", true);

  // C. Pengaturan Pendaftaran /admin/pengaturan
  console.log("\n--- Tangkapan Layar: /admin/pengaturan ---");
  await captureShot(`${BASE_URL}/admin/pengaturan`, 375, 812, "admin-pengaturan-mobile-375.png", true);
  await captureShot(`${BASE_URL}/admin/pengaturan`, 1280, 900, "admin-pengaturan-desktop-1280.png", true);

  console.log("\n[LULUS] Seluruh 6 tangkapan layar Task D (3 tampilan x 375px & 1280px) berhasil diambil!");
} catch (err) {
  console.error("Gagal mengambil tangkapan layar Task D:", err);
  process.exit(1);
} finally {
  ws.close();
  edge.kill("SIGKILL");
  stopServer();
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {}
}
