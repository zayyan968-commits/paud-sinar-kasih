import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SERVER_PORT = 8804;
const BASE_URL = `http://127.0.0.1:${SERVER_PORT}`;
const PORT_CDP = 9401;
const ARTIFACTS_DIR = "C:\\Users\\ACER\\.gemini\\antigravity\\brain\\2fc11ca1-e28a-41ac-96c4-9f724eaea556\\screenshots";

fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

console.log("=== PENGUJIAN B: TANGKAPAN LAYAR 8 HALAMAN (375px & 1280px) ===");

// 1. Jalankan emulator server Cloudflare Workers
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
  "--var",
  "PENDAFTARAN_AKTIF:true",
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
while (Date.now() - start < 20000) {
  try {
    const r = await fetch(`${BASE_URL}/`);
    if (r.status === 200) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}
console.log("[OK] Server siap di " + BASE_URL);

// 2. Jalankan Edge headless dengan remote debugging port
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const profile = path.join(tmpdir(), "edge-cdp-task-b-" + Date.now());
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

console.log("2. Menghubungkan ke browser Edge CDP...");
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

const pagesToCapture = [
  { name: "beranda", route: "/" },
  { name: "profil", route: "/profil" },
  { name: "visi-misi", route: "/visi-misi" },
  { name: "program", route: "/program" },
  { name: "guru", route: "/guru" },
  { name: "kegiatan", route: "/kegiatan" },
  { name: "galeri", route: "/galeri" },
  { name: "kontak", route: "/kontak" },
];

try {
  for (const p of pagesToCapture) {
    await captureShot(`${BASE_URL}${p.route}`, 375, 812, `${p.name}-mobile-375.png`, true);
    await captureShot(`${BASE_URL}${p.route}`, 1280, 900, `${p.name}-desktop-1280.png`, true);
  }
  console.log("\n[LULUS] Seluruh 16 tangkapan layar (8 halaman x 375 & 1280px) berhasil diambil!");
} catch (err) {
  console.error("Gagal mengambil tangkapan layar:", err);
  process.exit(1);
} finally {
  ws.close();
  edge.kill("SIGKILL");
  stopServer();
  try {
    fs.rmSync(profile, { recursive: true, force: true });
  } catch {}
}
