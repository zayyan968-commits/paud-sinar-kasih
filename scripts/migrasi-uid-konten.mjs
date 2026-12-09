/**
 * scripts/migrasi-uid-konten.mjs
 * Mengubah seluruh ID koleksi pada tabel `konten` yang masih berupa angka/slug tebakan
 * (mis. guru-1, fasilitas-1, keunggulan-1, kegiatan-*, prog-keg-*) menjadi UID kriptografis 20-hex.
 *
 * Penggunaan:
 *   node scripts/migrasi-uid-konten.mjs           -> migrasi database D1 LOKAL
 *   node scripts/migrasi-uid-konten.mjs --remote  -> migrasi database D1 PRODUKSI (Cloudflare)
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";

const isRemote = process.argv.includes("--remote");
const dbName = isRemote ? "paud_sinar_kasih_db" : "DB";
const flag = isRemote ? "--remote" : "--local";

const SINGLETONS = new Set(["visiMisi", "profilSekolah", "kontak", "programBelajar"]);
const UID_REGEX = /^[0-9a-f]{20}$/;

function runD1Json(sql) {
  const escaped = sql.replace(/"/g, '\\"');
  const cmd = `npx wrangler d1 execute ${dbName} ${flag} --json --command="${escaped}"`;
  const raw = execSync(cmd, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
  const parsed = JSON.parse(raw);
  return parsed[0]?.results || [];
}

function main() {
  console.log(`[MIGRASI UID] Target database: ${dbName} (${flag})`);
  const rows = runD1Json("SELECT id, tipe FROM konten ORDER BY tipe, id;");

  const toMigrate = rows.filter((r) => !SINGLETONS.has(r.tipe) && !UID_REGEX.test(r.id));
  if (!toMigrate.length) {
    console.log("[OK] Seluruh ID koleksi sudah menggunakan UID kriptografis. Tidak ada yang perlu diubah.");
    return;
  }

  console.log(`[INFO] Ditemukan ${toMigrate.length} entri konten koleksi yang akan dimigrasi ke UID...`);

  const statements = [];
  for (const row of toMigrate) {
    const newUid = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    const oldEsc = row.id.replace(/'/g, "''");
    statements.push(`UPDATE konten SET id = '${newUid}' WHERE id = '${oldEsc}';`);
    statements.push(`UPDATE arsip_terhapus SET id_data_asal = '${newUid}' WHERE tabel_asal = 'konten' AND id_data_asal = '${oldEsc}';`);
    console.log(`  - [${row.tipe}] ${row.id}  -->  ${newUid}`);
  }

  const batchSql = statements.join(" ");
  runD1Json(batchSql);
  console.log(`[SELESAI] ${toMigrate.length} entri berhasil dimigrasi ke UID kriptografis!`);
}

main();
