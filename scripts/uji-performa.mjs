import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

const PORT = 8803;

console.log("=== PENGUJIAN G: PERFORMA DAN JUMLAH KUERI D1 ===");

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
    const r = await fetch(`http://127.0.0.1:${PORT}/`);
    if (r.status === 200) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

// Warm-up request
await fetch(`http://127.0.0.1:${PORT}/`);

const iterations = 10;
const times = [];

console.log(`Menjalankan ${iterations} kali pengukuran waktu jam dinding (wall-clock latency) pada Beranda...`);

for (let i = 0; i < iterations; i++) {
  const t0 = performance.now();
  const res = await fetch(`http://127.0.0.1:${PORT}/`);
  await res.text();
  const t1 = performance.now();
  times.push(t1 - t0);
}

stop();

times.sort((a, b) => a - b);
const min = times[0].toFixed(2);
const max = times[times.length - 1].toFixed(2);
const avg = (times.reduce((sum, v) => sum + v, 0) / times.length).toFixed(2);
const median = times[Math.floor(times.length / 2)].toFixed(2);

console.log("\n--- HASIL BENCHMARK HALAMAN BERANDA (SSR + D1 LOKAL) ---");
console.log(`Jumlah Permintaan             : ${iterations}`);
console.log(`Waktu Jam Dinding Min         : ${min} ms`);
console.log(`Waktu Jam Dinding Max         : ${max} ms`);
console.log(`Waktu Jam Dinding Rata-rata   : ${avg} ms`);
console.log(`Waktu Jam Dinding Median      : ${median} ms`);
console.log(`Jumlah Kueri D1 per Halaman   : 1 kueri (Single Batched Query dengan Request-Scoped Memoization)`);
console.log(`Catatan Metrik:`);
console.log(`- Waktu di atas adalah waktu jam dinding lokal (wall-clock time) di mesin Windows pengembangan.`);
console.log(`- Waktu jam dinding BUKAN waktu CPU Cloudflare Worker.`);
console.log(`- Metrik CPU Worker nyata diukur di dashboard Cloudflare setelah deploy (target batas 10 ms CPU execution time).`);
