import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const PORT = 8801;

console.log("=== PENGUJIAN C: BUKTI UPDATE LANGSUNG D1 TANPA BUILD ULANG ===");

// 1. Jalankan wrangler dev dengan persistensi terhubung ke .wrangler/state
const args = [
  "wrangler",
  "dev",
  "--config",
  "dist/server/wrangler.json",
  "--persist-to",
  ".wrangler/state",
  "--port",
  String(PORT),
  "--ip",
  "127.0.0.1",
  "--var",
  "PENDAFTARAN_AKTIF:true",
];

const proc = spawn("npx", args, {
  shell: true,
  cwd: rootDir,
  env: { ...process.env },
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

// Tunggu server siap
const start = Date.now();
while (Date.now() - start < 20000) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/visi-misi`);
    if (r.status === 200) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

// 2. Ambil teks awal sebelum perubahan D1
const r1 = await fetch(`http://127.0.0.1:${PORT}/visi-misi`);
const text1 = await r1.text();
const originalMisi = "Mengembangkan nilai-nilai keagamaan melalui pembiasaan dalam kehidupan sehari-hari.";
const matchAwal = text1.includes(originalMisi);
console.log("1. Respon awal memuat teks asli dari D1:", matchAwal);

// 3. Ubah satu baris di D1 lokal langsung melalui SQL
console.log("2. Menjalankan perintah SQL UPDATE langsung ke D1 lokal...");
const updatedMisi = "Mengembangkan nilai-nilai keagamaan dan moral kasih (D1 Live Updated Tanpa Rebuild)";
execSync(
  `npx wrangler d1 execute DB --local --command="UPDATE konten SET data = json_set(data, '$.misi[0]', '${updatedMisi}') WHERE id = 'visiMisi';"`,
  { cwd: rootDir, stdio: "pipe" }
);

// 4. Ambil teks kembali dari server yang sedang berjalan (TANPA REBUILD, TANPA RESTART)
const r2 = await fetch(`http://127.0.0.1:${PORT}/visi-misi`);
const text2 = await r2.text();
const matchUpdated = text2.includes(updatedMisi);
console.log("3. Respon kedua LANGSUNG memuat teks hasil update D1:", matchUpdated);

// 5. Kembalikan data D1 ke semula menggunakan seed
console.log("4. Mengembalikan data D1 lokal ke semula...");
execSync("npx wrangler d1 execute DB --local --file=migrations/seed.sql", {
  cwd: rootDir,
  stdio: "pipe",
});

const r3 = await fetch(`http://127.0.0.1:${PORT}/visi-misi`);
const text3 = await r3.text();
const matchReverted = text3.includes(originalMisi);
console.log("5. Respon ketiga setelah restore kembali normal:", matchReverted);

stop();

if (matchAwal && matchUpdated && matchReverted) {
  console.log("\n[LULUS] Bukti update langsung D1 tanpa build ulang terverifikasi 100%!");
} else {
  console.error("\n[GAGAL] Bukti update langsung D1 gagal!");
  process.exit(1);
}
