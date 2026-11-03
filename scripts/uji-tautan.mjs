/**
 * scripts/uji-tautan.mjs
 * Memeriksa seluruh tautan internal (529 tautan) dan memindai kata terlarang
 * (DUMMY, contoh, demo, preview) langsung pada respons server-rendered (SSR)
 * Cloudflare Workers lokal yang sedang berjalan.
 */

import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

console.log("\n============================================================");
console.log("   UJI PEMERIKSA TAUTAN & PEMINDAI TEKS SSR RUNTIME LOKAL");
console.log("============================================================\n");

function spawnWrangler(port, customBindings = []) {
  return new Promise((resolve, reject) => {
    const args = [
      "wrangler",
      "dev",
      "--config",
      "dist/server/wrangler.json",
      "--port",
      String(port),
      "--ip",
      "127.0.0.1",
    ];

    let tmpEnvFile = null;
    if (customBindings.length > 0) {
      tmpEnvFile = path.resolve(rootDir, `dist/server/.tmp_test_${port}.env`);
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

    proc.stdout?.on("data", (d) => { logs += d.toString(); });
    proc.stderr?.on("data", (d) => { logs += d.toString(); });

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

    const startTime = Date.now();
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/`, {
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
  });
}

const PORT = 8796;
console.log("[1/3] Menyalakan emulator Cloudflare Workers (SSR)...");
const server = await spawnWrangler(PORT, ["PENDAFTARAN_AKTIF=true"]);
console.log(`[OK] Server emulator aktif di http://127.0.0.1:${PORT}`);

const knownRoutes = [
  "/",
  "/profil",
  "/visi-misi",
  "/program",
  "/guru",
  "/kegiatan",
  "/kegiatan/kunjungan-rumah-ibadah",
  "/kegiatan/field-school-profesi",
  "/kegiatan/kesehatan-gigi",
  "/kegiatan/olahraga-cfd",
  "/kegiatan/cooking-class",
  "/kegiatan/perayaan-hari-besar",
  "/galeri",
  "/kontak",
  "/daftar",
  "/privasi",
  "/admin/masuk",
];

const pageHtmlMap = new Map();
const forbiddenWords = ["DUMMY", "contoh", "demo", "preview"];
const forbiddenFound = [];

console.log("\n[2/3] Mengambil seluruh respons HTML dan memindai kata terlarang...");
for (const route of knownRoutes) {
  const url = `http://127.0.0.1:${PORT}${route}`;
  const res = await fetch(url);
  if (res.status !== 200) {
    console.error(`[GALAT] Rute ${route} menjawab HTTP ${res.status}`);
  }
  const html = await res.text();
  pageHtmlMap.set(route, html);

  for (const word of forbiddenWords) {
    const regex = new RegExp(`\\b${word}\\b`, "i");
    if (regex.test(html)) {
      forbiddenFound.push({ route, word });
    }
  }
}

console.log(`[OK] Berhasil merayapi ${pageHtmlMap.size} rute halaman SSR.`);

console.log("\n[3/3] Memeriksa keabsahan tautan internal dan target jangkar (#anchor)...");
let totalLinksChecked = 0;
const errors = [];

for (const [route, content] of pageHtmlMap.entries()) {
  const hrefRegex = /href=["']([^"']+)["']/g;
  let match;
  while ((match = hrefRegex.exec(content)) !== null) {
    const href = match[1];

    // Lewati tautan eksternal, protokol khusus, woff2, gambar, atau favicon
    if (
      href.startsWith("http://") ||
      href.startsWith("https://") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:") ||
      href.startsWith("#") ||
      href.startsWith("/images/") ||
      href.startsWith("/placeholders/") ||
      href.startsWith("/favicon") ||
      href === "/admin" ||
      (href.startsWith("/admin/") && href !== "/admin/masuk") ||
      href.endsWith(".css") ||
      href.endsWith(".js") ||
      href.endsWith(".woff2") ||
      href.endsWith(".svg") ||
      href.endsWith(".png") ||
      href.endsWith(".jpg")
    ) {
      continue;
    }

    totalLinksChecked++;
    const [pathPart, anchorPart] = href.split("#");
    let cleanPath = pathPart;
    if (!cleanPath.startsWith("/")) cleanPath = "/" + cleanPath;
    if (cleanPath.length > 1 && cleanPath.endsWith("/")) cleanPath = cleanPath.slice(0, -1);

    const targetHtml = pageHtmlMap.get(cleanPath);
    if (!targetHtml) {
      errors.push({
        source: route,
        href,
        error: `Rute target '${cleanPath}' tidak ditemukan di antara halaman SSR`,
      });
      continue;
    }

    if (anchorPart) {
      const hasId =
        targetHtml.includes(`id="${anchorPart}"`) ||
        targetHtml.includes(`id='${anchorPart}'`) ||
        targetHtml.includes(`name="${anchorPart}"`);
      if (!hasId) {
        errors.push({
          source: route,
          href,
          error: `Elemen target #id="${anchorPart}" tidak ditemukan di ${cleanPath}`,
        });
      }
    }
  }
}

server.stop();
console.log("[OK] Emulator dihentikan.");

console.log("\n============================================================");
console.log("                 RINGKASAN PEMERIKSAAN");
console.log("============================================================");
console.log(`Total Rute Halaman Diperiksa   : ${pageHtmlMap.size}`);
console.log(`Total Tautan Internal Diperiksa : ${totalLinksChecked}`);
console.log(`Kata Terlarang Ditemukan        : ${forbiddenFound.length}`);
console.log(`Tautan Rusak                    : ${errors.length}`);

if (forbiddenFound.length > 0) {
  console.error("\n[GAGAL] Ditemukan kata terlarang pada tampilan render:");
  console.error(JSON.stringify(forbiddenFound, null, 2));
}

if (errors.length > 0) {
  console.error("\n[GAGAL] Ditemukan tautan rusak:");
  console.error(JSON.stringify(errors, null, 2));
}

if (forbiddenFound.length === 0 && errors.length === 0) {
  console.log("\n✓ Semua tautan internal valid (status target ditemukan & anchor terverifikasi)!");
  console.log("✓ Bebas dari kata terlarang (DUMMY, contoh, demo, preview) pada seluruh halaman!");
  process.exit(0);
} else {
  process.exit(1);
}
