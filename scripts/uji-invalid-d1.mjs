import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const PORT = 8802;

console.log("=== PENGUJIAN E: DATA TIDAK VALID DI D1 DILEWATI SECARA AMAN ===");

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

const tmpSql = path.resolve(rootDir, "dist/server/.tmp_query.sql");

const stop = () => {
  try {
    if (fs.existsSync(tmpSql)) fs.unlinkSync(tmpSql);
    if (proc.pid) {
      if (process.platform === "win32") {
        execSync(`taskkill /pid ${proc.pid} /f /t`, { stdio: "ignore" });
      } else {
        proc.kill("SIGKILL");
      }
    }
  } catch (_) {}
};

function runSql(sql) {
  fs.writeFileSync(tmpSql, sql, "utf8");
  execSync(`npx wrangler d1 execute DB --local --file="dist/server/.tmp_query.sql"`, {
    cwd: rootDir,
    stdio: "pipe",
  });
}

// Tunggu server siap
const start = Date.now();
while (Date.now() - start < 20000) {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/guru`);
    if (r.status === 200) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

// 2. Masukkan data guru tidak valid (nama kosong, tautan http bukan https)
console.log("1. Menyisipkan entri guru tidak valid ke D1 (kolom wajib kosong & url http)...");
const invalidGuruJson = JSON.stringify({
  nama: "", // kosong (tidak valid)
  jabatan: "Pengajar Tamu",
  foto: { sumber: "berkas", path: "/placeholders/placeholder-foto-guru.svg" },
  sosialMedia: [{ platform: "Web", url: "http://insecure-http.com" }], // http bukan https (tidak valid)
  urutan: 99,
  tampilkan: true,
}).replace(/'/g, "''");

runSql(`INSERT OR REPLACE INTO konten (id, tipe, data, urutan, tampilkan) VALUES ('guru-invalid-test', 'guru', '${invalidGuruJson}', 99, 1);`);

// 3. Request ke halaman /guru
const resGuru = await fetch(`http://127.0.0.1:${PORT}/guru`);
const htmlGuru = await resGuru.text();
const is200 = resGuru.status === 200;
const notContained = !htmlGuru.includes("insecure-http.com") && !htmlGuru.includes("Pengajar Tamu");
console.log("2. Halaman /guru tetap berstatus HTTP 200:", is200);
console.log("3. Entri tidak valid otomatis dilewati dan tidak merusak tampilan:", notContained);

// Hapus entri uji tidak valid
runSql(`DELETE FROM konten WHERE id = 'guru-invalid-test';`);

// 4. Uji singleton rusak: buat profilSekolah tidak valid (nama kosong)
console.log("4. Menguji penanganan singleton rusak pada D1 (profilSekolah invalid)...");
runSql(`UPDATE konten SET data = '{"namaResmi":""}' WHERE id = 'profilSekolah';`);

const resProfil = await fetch(`http://127.0.0.1:${PORT}/profil`);
const htmlProfil = await resProfil.text();
const isProfil200 = resProfil.status === 200;
const hasFallbackName = htmlProfil.includes("PAUD Sinar Kasih") || htmlProfil.includes("PAUD SINAR KASIH");
console.log("5. Halaman /profil tetap berstatus HTTP 200 dengan fallback JSON aman:", isProfil200 && hasFallbackName);

// Pulihkan data D1 ke kondisi semula dari seed
execSync("npx wrangler d1 execute DB --local --file=migrations/seed.sql", {
  cwd: rootDir,
  stdio: "pipe",
});

stop();

if (is200 && notContained && isProfil200 && hasFallbackName) {
  console.log("\n[LULUS] Seluruh skenario data tidak valid di D1 tertangani dengan aman 100%!");
} else {
  console.error("\n[GAGAL] Penanganan data tidak valid di D1 gagal!");
  process.exit(1);
}
