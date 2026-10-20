import fs from "node:fs";
import path from "node:path";

const DIST_DIR = path.resolve("dist");

if (!fs.existsSync(DIST_DIR)) {
  console.error("Direktori dist/ tidak ditemukan. Jalankan 'npm run build' terlebih dahulu.");
  process.exit(1);
}

function getAllHtmlFiles(dir) {
  let files = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      files = files.concat(getAllHtmlFiles(fullPath));
    } else if (item.isFile() && item.name.endsWith(".html")) {
      files.push(fullPath);
    }
  }
  return files;
}

const htmlFiles = getAllHtmlFiles(DIST_DIR);
console.log(`Ditemukan ${htmlFiles.length} berkas HTML di ${DIST_DIR}`);

const errors = [];
let totalLinksChecked = 0;

for (const filePath of htmlFiles) {
  const relSource = path.relative(DIST_DIR, filePath);
  const content = fs.readFileSync(filePath, "utf-8");

  const hrefRegex = /href=["']([^"']+)["']/g;
  let match;
  while ((match = hrefRegex.exec(content)) !== null) {
    const href = match[1];

    // Lewati tautan eksternal, protokol khusus, woff2, gambar, atau javascript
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

    // Tentukan berkas tujuan di dist
    let targetFile = null;
    let cleanPath = pathPart;
    if (cleanPath.startsWith("/")) cleanPath = cleanPath.slice(1);

    if (cleanPath === "" || cleanPath.endsWith("/")) {
      const candidate = path.join(DIST_DIR, cleanPath, "index.html");
      if (fs.existsSync(candidate)) targetFile = candidate;
    } else {
      const candidateIndex = path.join(DIST_DIR, cleanPath, "index.html");
      const candidateHtml = path.join(DIST_DIR, cleanPath + ".html");
      const candidateDirect = path.join(DIST_DIR, cleanPath);
      if (fs.existsSync(candidateIndex)) targetFile = candidateIndex;
      else if (fs.existsSync(candidateHtml)) targetFile = candidateHtml;
      else if (fs.existsSync(candidateDirect) && fs.statSync(candidateDirect).isFile()) targetFile = candidateDirect;
    }

    if (!targetFile) {
      errors.push({
        source: relSource,
        href,
        error: `Berkas target untuk '${cleanPath}' tidak ditemukan di dist/`,
      });
      continue;
    }

    // Jika memiliki anchor, periksa apakah elemen target ada
    if (anchorPart) {
      const targetContent = fs.readFileSync(targetFile, "utf-8");
      const hasId =
        targetContent.includes(`id="${anchorPart}"`) ||
        targetContent.includes(`id='${anchorPart}'`) ||
        targetContent.includes(`name="${anchorPart}"`);
      if (!hasId) {
        errors.push({
          source: relSource,
          href,
          error: `Elemen target #id="${anchorPart}" tidak ditemukan di ${path.relative(DIST_DIR, targetFile)}`,
        });
      }
    }
  }
}

console.log(`Total tautan internal diperiksa: ${totalLinksChecked}`);

if (errors.length > 0) {
  console.error(`DITEMUKAN ${errors.length} TAUTAN RUSAK:`);
  console.error(JSON.stringify(errors, null, 2));
  process.exit(1);
} else {
  console.log("✓ Semua tautan internal valid (status target ditemukan & anchor terverifikasi)!");
}
