/**
 * scripts/seed-konten.mjs
 * Membaca berkas data JSON (src/data/*.json) hasil Prompt A
 * dan menghasilkan berkas SQL idempoten (migrations/seed.sql)
 * untuk seeding Cloudflare D1 lokal maupun jarak jauh.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function readJson(filename) {
  const filePath = path.join(rootDir, "src", "data", filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function escapeSql(str) {
  return str.replace(/'/g, "''");
}

function generateSeedSql(timpa = false) {
  const statements = [];
  statements.push("-- Seed Konten Awal PAUD Sinar Kasih (Idempoten)");
  statements.push("-- Dibuat otomatis oleh scripts/seed-konten.mjs");
  if (timpa) {
    statements.push("-- MODE: TIMPA (ON CONFLICT DO UPDATE)");
  } else {
    statements.push("-- MODE: AMAN (INSERT OR IGNORE - tidak menimpa data yang ada)");
  }
  statements.push("");

  function addRow(id, tipe, dataObj, urutan = null, tampilkan = 1) {
    const dataJson = JSON.stringify(dataObj);
    const escapedData = escapeSql(dataJson);
    const urutanVal = urutan !== null && urutan !== undefined ? urutan : "NULL";
    const tampilkanVal = tampilkan ? 1 : 0;

    let sql = "";
    if (timpa) {
      sql = `INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('${escapeSql(id)}', '${escapeSql(tipe)}', '${escapedData}', ${urutanVal}, ${tampilkanVal}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;`;
    } else {
      sql = `INSERT OR IGNORE INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('${escapeSql(id)}', '${escapeSql(tipe)}', '${escapedData}', ${urutanVal}, ${tampilkanVal}, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder');`;
    }
    statements.push(sql);
  }

  // 1. Profil Sekolah (Tunggal: id = 'profilSekolah')
  const rawSekolah = readJson("dummy-sekolah.json");
  const profilClean = { ...rawSekolah };
  delete profilClean._status;
  delete profilClean._catatan;
  addRow("profilSekolah", "profilSekolah", profilClean, 1, 1);

  // 2. Kontak (Tunggal: id = 'kontak')
  const rawKontak = readJson("dummy-kontak.json");
  const kontakClean = { ...rawKontak };
  delete kontakClean._status;
  delete kontakClean._catatan;
  addRow("kontak", "kontak", kontakClean, 1, 1);

  // 3. Visi Misi (Tunggal: id = 'visiMisi')
  const rawVisiMisi = readJson("dummy-visi-misi.json");
  const visiMisiClean = { ...rawVisiMisi };
  delete visiMisiClean._status;
  delete visiMisiClean._catatan;
  addRow("visiMisi", "visiMisi", visiMisiClean, 1, 1);

  // 4. Program Belajar (Tunggal: id = 'programBelajar')
  const rawProgram = readJson("dummy-program.json");
  const programBelajar = {
    kelompok: rawProgram.kelompok || rawProgram.kelompokBelajar || [],
  };
  addRow("programBelajar", "programBelajar", programBelajar, 1, 1);

  // 5. Program Kegiatan (Koleksi: tipe = 'programKegiatan')
  if (Array.isArray(rawProgram.kegiatan)) {
    for (const item of rawProgram.kegiatan) {
      const id = `prog-keg-${item.id}`;
      addRow(id, "programKegiatan", item, item.urutan, 1);
    }
  }

  // 6. Keunggulan (Koleksi: tipe = 'keunggulan')
  const rawKeunggulan = readJson("dummy-keunggulan.json");
  if (Array.isArray(rawKeunggulan.keunggulan)) {
    for (const item of rawKeunggulan.keunggulan) {
      const id = `keunggulan-${item.id || item.urutan}`;
      addRow(id, "keunggulan", item, item.urutan, 1);
    }
  }

  // 7. Guru & Staf (Koleksi: tipe = 'guru')
  const rawGuru = readJson("dummy-guru.json");
  if (Array.isArray(rawGuru.guruStaf)) {
    for (const item of rawGuru.guruStaf) {
      const id = `guru-${item.id || item.urutan}`;
      addRow(id, "guru", item, item.urutan, item.tampilkan ? 1 : 0);
    }
  }

  // 8. Kegiatan (Koleksi: tipe = 'kegiatan')
  const rawKegiatan = readJson("dummy-kegiatan.json");
  if (Array.isArray(rawKegiatan.kegiatan)) {
    rawKegiatan.kegiatan.forEach((item, index) => {
      const id = `kegiatan-${item.slug}`;
      addRow(id, "kegiatan", item, index + 1, item.tampilkan ? 1 : 0);
    });
  }

  // 9. Fasilitas (Koleksi: tipe = 'fasilitas')
  const rawFasilitas = readJson("dummy-fasilitas.json");
  if (Array.isArray(rawFasilitas.fasilitas)) {
    for (const item of rawFasilitas.fasilitas) {
      const id = `fasilitas-${item.id || item.urutan}`;
      addRow(id, "fasilitas", item, item.urutan, item.tampilkan ? 1 : 0);
    }
  }

  const outPath = path.join(rootDir, "migrations", "seed.sql");
  fs.writeFileSync(outPath, statements.join("\n\n") + "\n", "utf-8");
  console.log(`[seed-konten] Berhasil membuat ${outPath} (${statements.length - 2} baris SQL).`);
  return outPath;
}

import readline from "node:readline";

async function main() {
  const isTimpa = process.argv.includes("--timpa");
  const isYes = process.argv.includes("-y") || process.argv.includes("--yes");

  if (isTimpa && !isYes) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await new Promise((resolve) => {
      rl.question(
        "\n[PERINGATAN] Menjalankan seed dengan opsi --timpa akan MENGHAPUS / MENIMPA perubahan konten yang telah diedit melalui Dashboard Admin.\nApakah Anda yakin ingin melanjutkan? (y/N): ",
        (ans) => {
          rl.close();
          resolve(ans.trim().toLowerCase());
        }
      );
    });

    if (answer !== "y" && answer !== "ya" && answer !== "yes") {
      console.log("[seed-konten] Operasi dibatalkan oleh pengguna.");
      process.exit(0);
    }
  }

  const outPath = generateSeedSql(isTimpa);

  if (process.argv.includes("--apply-local")) {
    console.log("[seed-konten] Menjalankan seed ke D1 lokal...");
    try {
      execSync("npx wrangler d1 execute DB --local --file=migrations/seed.sql", {
        stdio: "inherit",
        cwd: rootDir,
      });
      console.log("[seed-konten] Berhasil mengeksekusi seed ke D1 lokal.");
    } catch (err) {
      console.error("[seed-konten] Gagal mengeksekusi seed lokal:", err.message);
      process.exit(1);
    }
  }
}

main().catch((err) => {
  console.error("[seed-konten] Terjadi kesalahan:", err);
  process.exit(1);
});
