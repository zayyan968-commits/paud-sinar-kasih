/**
 * scripts/lihat-db.mjs
 * Menampilkan daftar seluruh tabel dan isinya dari database Cloudflare D1 lokal
 * dengan format tabel ASCII rapi (teks polos tanpa warna) yang menyesuaikan lebar CMD.
 *
 * Penggunaan di CMD:
 *   node scripts/lihat-db.mjs                -> tampilkan semua tabel & isinya
 *   node scripts/lihat-db.mjs pendaftar      -> tampilkan tabel tertentu saja
 */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const D1_DIR = path.resolve(
  process.cwd(),
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject"
);

function findActiveSqliteFile() {
  if (!fs.existsSync(D1_DIR)) {
    throw new Error("Folder database lokal tidak ditemukan: " + D1_DIR);
  }
  const files = fs
    .readdirSync(D1_DIR)
    .filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite")
    .map((f) => {
      const full = path.join(D1_DIR, f);
      const stat = fs.statSync(full);
      return { full, size: stat.size, mtime: stat.mtimeMs };
    })
    .sort((a, b) => b.size - a.size || b.mtime - a.mtime);

  if (!files.length) {
    throw new Error("File .sqlite database lokal tidak ditemukan.");
  }
  return files[0].full;
}

function formatCell(val, maxLen = 35) {
  if (val === null || val === undefined) return "-";
  if (val instanceof Uint8Array) return `<BLOB ${val.length} bytes>`;
  const str = String(val).replace(/\r?\n/g, " ").replace(/\s+/g, " ").trim();
  if (str.length === 0) return "-";
  if (str.length > maxLen) return str.slice(0, maxLen - 3) + "...";
  return str;
}

function renderHorizontalTable(headers, rows) {
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => r[i].length))
  );
  const line = "+" + widths.map((w) => "-".repeat(w + 2)).join("+") + "+";
  const formatRow = (cells) =>
    "| " + cells.map((c, i) => c.padEnd(widths[i], " ")).join(" | ") + " |";

  const out = [line, formatRow(headers), line];
  for (const r of rows) {
    out.push(formatRow(r));
  }
  out.push(line);
  return out.join("\n");
}

function renderVerticalTables(headers, rawRows, termWidth) {
  const keyWidth = Math.max(5, ...headers.map((h) => h.length));
  const valMaxLen = Math.max(20, termWidth - keyWidth - 7);
  const out = [];

  rawRows.forEach((row, idx) => {
    const pairs = headers.map((h) => [h, formatCell(row[h], valMaxLen)]);
    const valWidth = Math.max(5, ...pairs.map((p) => p[1].length));
    const line =
      "+" + "-".repeat(keyWidth + 2) + "+" + "-".repeat(valWidth + 2) + "+";

    out.push(`-- Baris ${idx + 1} --`);
    out.push(line);
    out.push(
      `| ${"Kolom".padEnd(keyWidth, " ")} | ${"Nilai".padEnd(valWidth, " ")} |`
    );
    out.push(line);
    for (const [k, v] of pairs) {
      out.push(`| ${k.padEnd(keyWidth, " ")} | ${v.padEnd(valWidth, " ")} |`);
    }
    out.push(line);
  });

  return out.join("\n");
}

function printTable(name, rawRows, totalCount, termWidth) {
  const info =
    totalCount > rawRows.length
      ? `${rawRows.length} terbaru dari ${totalCount} baris`
      : `${totalCount} baris`;
  console.log(`\n=== TABEL: ${name} (${info}) ===`);
  if (!rawRows.length) {
    console.log("(kosong)");
    return;
  }

  const headers = Object.keys(rawRows[0]);
  const formattedRows = rawRows.map((r) =>
    headers.map((h) => formatCell(r[h], 28))
  );

  // Hitung lebar total tabel horizontal
  const widths = headers.map((h, i) =>
    Math.max(h.length, ...formattedRows.map((r) => r[i].length))
  );
  const totalWidth = widths.reduce((sum, w) => sum + w + 3, 1);

  if (totalWidth <= termWidth) {
    console.log(renderHorizontalTable(headers, formattedRows));
  } else {
    // Jika kolom terlalu banyak untuk lebar CMD, tampilkan per baris agar garis tidak patah
    console.log(renderVerticalTables(headers, rawRows, termWidth));
  }
}

function main() {
  const filterTable = process.argv[2]?.trim();
  const termWidth = Math.min(process.stdout.columns || 115, 160);
  const dbPath = findActiveSqliteFile();
  const db = new DatabaseSync(dbPath, { readOnly: true });

  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"
    )
    .all();

  if (!filterTable) {
    const summaryRows = tables.map(({ name }, i) => {
      const count = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get().c;
      return [String(i + 1), name, String(count)];
    });
    console.log("\n=== DAFTAR SEMUA TABEL DATABASE LOKAL ===");
    console.log(
      renderHorizontalTable(["No", "Nama Tabel", "Jumlah Baris"], summaryRows)
    );
  }

  const targetTables = filterTable
    ? tables.filter((t) => t.name.toLowerCase() === filterTable.toLowerCase())
    : tables;

  if (filterTable && !targetTables.length) {
    console.log(`Tabel "${filterTable}" tidak ditemukan.`);
    process.exit(1);
  }

  for (const { name } of targetTables) {
    const totalCount = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get().c;
    let rows;
    try {
      rows = db
        .prepare(`SELECT * FROM "${name}" ORDER BY rowid DESC LIMIT 10`)
        .all();
    } catch {
      rows = db.prepare(`SELECT * FROM "${name}" LIMIT 10`).all();
    }
    printTable(name, rows, totalCount, termWidth);
  }

  db.close();
}

main();
