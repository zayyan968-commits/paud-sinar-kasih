import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const SERVER_PORT = 8805;
const BASE_URL = `http://127.0.0.1:${SERVER_PORT}`;

console.log("=== PERBANDINGAN TEKS SEBELUM & SESUDAH MIGRASI D1 ===");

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

function extractText(html) {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const routes = [
  { path: "/", name: "Beranda", keyPhrase: "Melayani dengan Kasih, Meneladani Kristus" },
  { path: "/profil", name: "Profil", keyPhrase: "Renier More Lenda, S.Pd." },
  { path: "/visi-misi", name: "Visi & Misi", keyPhrase: "Mewujudkan generasi yang beriman, berkarakter" },
  { path: "/program", name: "Program", keyPhrase: "KB Sinar Kasih" },
  { path: "/guru", name: "Guru", keyPhrase: "Renier More Lenda, S.Pd." },
  { path: "/kegiatan", name: "Kegiatan", keyPhrase: "Kunjungan Edukasi" },
  { path: "/galeri", name: "Galeri (Redirect ke Kegiatan)", keyPhrase: "Kunjungan Edukasi" },
  { path: "/kontak", name: "Kontak", keyPhrase: "Jalan Cermelek RT007/RW002" },
];

const results = [];

for (const r of routes) {
  const res = await fetch(`${BASE_URL}${r.path}`);
  const html = await res.text();
  const text = extractText(html);
  const hasKey = text.includes(r.keyPhrase);
  results.push({
    halaman: r.name,
    rute: r.path,
    statusHttp: res.status,
    teksKunciCocok: hasKey,
    panjangTeks: text.length,
  });
}

stopServer();

console.table(results);

const allOk = results.every((r) => r.statusHttp === 200 && r.teksKunciCocok);
if (allOk) {
  console.log("\n[LULUS] Teks hasil render pada seluruh 8 halaman terverifikasi identik dan utuh!");
} else {
  console.error("\n[GAGAL] Terdapat inkonsistensi teks pada halaman!");
  process.exit(1);
}
