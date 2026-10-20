import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const dataDir = path.resolve(rootDir, "src/data");

console.log("\n============================================================");
console.log("   STATUS PELACAKAN DATA & PEMERIKSAAN RILIS");
console.log("              PAUD SINAR KASIH");
console.log("============================================================\n");

// 1. Status Pelacakan File Data JSON
console.log("--- [1/4] STATUS FILE DATA LOKAL ---");
const files = fs.readdirSync(dataDir).filter((file) => file.endsWith(".json"));
let belumAsliCount = 0;
const daftarBelumAsli = [];

for (const file of files) {
  const filePath = path.join(dataDir, file);
  try {
    const content = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const status = content._status || "tidak diketahui";
    const catatan = content._catatan || "-";

    if (status !== "asli") {
      belumAsliCount++;
      const statusLabel =
        status === "sebagian" ? "[SEBAGIAN ASLI]" : "[MASIH DUMMY]";
      daftarBelumAsli.push({ file, status, catatan });
      console.log(`${statusLabel} ${file}`);
      console.log(`   Catatan: ${catatan}\n`);
    } else {
      console.log(`[LENGKAP ASLI] ${file}\n`);
    }
  } catch (err) {
    console.error(`Error membaca ${file}:`, err.message);
  }
}

console.log(
  `Total file belum sepenuhnya asli: ${belumAsliCount} dari ${files.length} file.\n`
);

// 2. Pemeriksaan Variabel WhatsApp Sementara
console.log("--- [2/4] PEMERIKSAAN WHATSAPP TUJUAN SEMENTARA ---");

function readEnvVar(key) {
  if (process.env[key]) return process.env[key].trim();
  const envFiles = [".env", ".dev.vars"];
  for (const f of envFiles) {
    const p = path.join(rootDir, f);
    if (fs.existsSync(p)) {
      const lines = fs.readFileSync(p, "utf-8").split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.replace(/^\uFEFF/, "").trim();
        if (!line || line.startsWith("#")) continue;
        const eq = line.indexOf("=");
        if (eq > 0 && line.slice(0, eq).trim() === key) {
          return line.slice(eq + 1).trim();
        }
      }
    }
  }
  return undefined;
}

const waSementara = readEnvVar("WHATSAPP_TUJUAN_SEMENTARA");
const noTampilan = "0813-3854-7525";
const noTujuanResmi = "6281338547525";

console.log(`Nomor Tampilan di UI          : ${noTampilan} (Kepala Sekolah)`);

if (waSementara && /^62\d+$/.test(waSementara)) {
  console.log(`Nomor Tujuan wa.me lokal saat ini : ${waSementara} (TUJUAN SEMENTARA AKTIF DI LOKAL)`);
  console.log("Status Kesiapan Rilis Lokal   : [BELUM SIAP RILIS] (WHATSAPP_TUJUAN_SEMENTARA sedang aktif)");
  console.log(
    "Peringatan: Sebelum rilis resmi ke publik, hapus/kosongkan variabel WHATSAPP_TUJUAN_SEMENTARA di .dev.vars/.env agar pesan calon wali murid terkirim langsung ke nomor kepala sekolah.\n"
  );
} else {
  console.log(`Nomor Tujuan wa.me lokal saat ini : ${noTujuanResmi} (Nomor Resmi Kepala Sekolah)`);
  console.log("Status Kesiapan Rilis Lokal   : [SIAP] Tujuan WhatsApp di lingkungan lokal menggunakan nomor resmi.\n");
}

console.log("PENTING (PRODUKSI CLOUDFLARE WORKER):");
console.log("Status variabel tujuan WhatsApp sementara di server PRODUKSI tidak dapat dibaca dari lingkungan lokal.");
console.log("Harap periksa pengaturan variabel lingkungan Worker di Cloudflare Dashboard secara manual (lihat butir 2 di bawah).\n");

// 3. Status Perlindungan Mesin Pencari (noindex)
console.log("--- [3/4] STATUS PERLINDUNGAN MESIN PENCARI (NOINDEX) ---");

let noindexMeta = false;
let noindexHeader = false;
let noindexMiddleware = false;

const layoutPath = path.join(rootDir, "src/layouts/Layout.astro");
if (fs.existsSync(layoutPath)) {
  const layoutContent = fs.readFileSync(layoutPath, "utf-8");
  if (layoutContent.includes('name="robots" content="noindex, nofollow"')) {
    noindexMeta = true;
  }
}

const headerPath = path.join(rootDir, "public/_headers");
if (fs.existsSync(headerPath)) {
  const headerContent = fs.readFileSync(headerPath, "utf-8");
  if (headerContent.includes("X-Robots-Tag: noindex, nofollow")) {
    noindexHeader = true;
  }
}

const middlewarePath = path.join(rootDir, "src/middleware.ts");
if (fs.existsSync(middlewarePath)) {
  const middlewareContent = fs.readFileSync(middlewarePath, "utf-8");
  if (
    middlewareContent.includes('"X-Robots-Tag", "noindex, nofollow"') ||
    middlewareContent.includes("'X-Robots-Tag', 'noindex, nofollow'")
  ) {
    noindexMiddleware = true;
  }
}

console.log(
  `Meta robots noindex (Layout.astro) : ${noindexMeta ? "AKTIF (Terlindungi)" : "NONAKTIF (Dapat Terindeks)"}`
);
console.log(
  `Header X-Robots-Tag (public/_headers) : ${noindexHeader ? "AKTIF (Terlindungi)" : "NONAKTIF (Dapat Terindeks)"}`
);
console.log(
  `Header X-Robots-Tag (src/middleware.ts) : ${noindexMiddleware ? "AKTIF (Terlindungi)" : "NONAKTIF (Dapat Terindeks)"}`
);

if (noindexMeta && noindexHeader && noindexMiddleware) {
  console.log(
    "[OK] Situs terlindungi dari perayapan mesin pencari selama proses pengisian data.\n"
  );
} else {
  console.log(
    "[PERINGATAN] Salah satu atau seluruh perlindungan noindex tidak aktif!\n"
  );
}

// 4. Pengingat Manual & Checklist Rilis
console.log("--- [4/4] PENGINGAT MANUAL & CHECKLIST RILIS ---");
console.log("Harap periksa butir berikut sebelum melakukan peluncuran resmi ke publik:");
console.log("  [ ] 1. EMAIL_PENERIMA di Cloudflare Worker Dashboard (Settings > Variables and Secrets):");
console.log("         Harus diisi email resmi sekolah (kbsinarkasih683@gmail.com). Digunakan bersama oleh formulir Pendaftaran dan formulir Kontak.");
console.log("  [ ] 2. WhatsApp Tujuan Sementara di PRODUKSI (Cloudflare Dashboard > Workers > paud-sinar-kasih > Settings > Variables and Secrets):");
console.log("         Periksa pengaturan Worker: pastikan variabel WHATSAPP_TUJUAN_SEMENTARA dihapus atau dikosongkan di dashboard produksi agar tautan WhatsApp di situs mengarah langsung ke nomor kepala sekolah (nilai di Cloudflare tidak bisa dipindai dari lokal).");
console.log("  [ ] 3. Persetujuan Sambutan Kepala Sekolah:");
console.log("         Pastikan teks sambutan telah disetujui resmi oleh Ibu Renier More Lenda, S.Pd.");
console.log("  [ ] 4. Peninjauan Kebijakan Privasi:");
console.log("         Teks draf kebijakan privasi wajib ditinjau dan disetujui oleh pihak sekolah.");
console.log("  [ ] 5. Penetapan Durasi Retensi Data Pendaftar:");
console.log("         Pihak sekolah menetapkan secara resmi berapa lama arsip data pendaftar disimpan di basis data.");
console.log("  [ ] 6. Penunjukan Penanggung Jawab Data (Data Controller):");
console.log("         Sekolah menunjuk penanggung jawab operasional perlindungan data pendaftaran murid.");
console.log("  [ ] 7. Penyimpanan Kredensial Admin di Pengelola Kata Sandi (Password Manager):");
console.log("         Pastikan akun admin sekolah disimpan dalam aplikasi password manager yang aman dan terenkripsi.");
console.log("  [ ] 8. Foto guru, konfirmasi jabatan, dan persetujuan tampil tiap guru:");
console.log("         Lengkapi foto resmi pendidik, konfirmasi spesifik jabatan pengajar, serta pastikan izin tampil nama dan foto disetujui.");
console.log("  [ ] 9. Dokumentasi Foto Asli Fasilitas Fisik (Menyusul):");
console.log("         Tambahkan foto dokumentasi fasilitas fisik resmi setelah diterima dari sekolah.");
console.log("  [ ] 10. Pencabutan Noindex:");
console.log("         Cabut meta noindex dan header X-Robots-Tag hanya ketika situs siap dipublikasikan secara resmi ke publik.\n");
console.log("============================================================\n");
