import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, "../src/data");

console.log("\n=== STATUS PELACAKAN DATA PAUD SINAR KASIH ===\n");

const files = fs.readdirSync(dataDir).filter((file) => file.endsWith(".json"));
let belumAsliCount = 0;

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
      console.log(`${statusLabel} ${file}`);
      console.log(`   Catatan: ${catatan}\n`);
    }
  } catch (err) {
    console.error(`Error membaca ${file}:`, err.message);
  }
}

if (belumAsliCount === 0) {
  console.log("SELURUH DATA TELAH ASLI! Banner PREVIEW di navbar kini dapat dihapus.");
} else {
  console.log(`Total file belum sepenuhnya asli: ${belumAsliCount} dari ${files.length} file.`);
  console.log("Catatan: Banner PREVIEW di navbar harus tetap dipertahankan sampai semua file berstatus 'asli'.\n");
}
