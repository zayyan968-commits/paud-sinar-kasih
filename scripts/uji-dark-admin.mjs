/**
 * scripts/uji-dark-admin.mjs
 * Pengujian & Audit Otomatis Mode Malam (Dark Mode) Area Admin & Superadmin PAUD Sinar Kasih.
 *
 * Menggunakan Playwright untuk:
 * 1. Login sebagai Admin Sekolah dan Superadmin.
 * 2. Mengaktifkan dark mode via localStorage['admin-theme'] = 'dark'.
 * 3. Mengunjungi seluruh 17+ halaman admin (termasuk pendaftar, detail pendaftar, tipe konten, detail konten).
 * 4. Menguji state interaktif: radio cards buka/tutup, modal ubah akun, modal reset sandi, konfirmasi hapus 2 langkah, alert notifikasi, template cepat, tabel hover.
 * 5. Menghitung computed style: Effective Background Luminance (<= 0.5) dan WCAG AA Text Contrast Ratio (>= 4.5:1 / 3.0:1).
 * 6. Mengambil screenshot tampilan desktop (1440px) dan mobile (375px) di setiap halaman.
 */

import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const port = 8798;
const baseUrl = `http://127.0.0.1:${port}`;
const screenshotDir = path.resolve(rootDir, "screenshots/dark-audit");

console.log("\n============================================================");
console.log("   AUDIT OTOMATIS MODE MALAM DASHBOARD ADMIN (PLAYWRIGHT)");
console.log("============================================================\n");

// Pastikan direktori screenshot ada
if (!fs.existsSync(screenshotDir)) {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

// Helper untuk menjalankan dan mematikan Wrangler emulator
function spawnWrangler(port) {
  return new Promise((resolve, reject) => {
    const args = [
      "wrangler",
      "dev",
      "--config",
      "dist/server/wrangler.json",
      "--persist-to",
      ".wrangler/state",
      "--port",
      String(port),
      "--ip",
      "127.0.0.1",
    ];

    if (fs.existsSync(path.resolve(rootDir, ".dev.vars"))) {
      args.push("--env-file", path.resolve(rootDir, ".dev.vars"));
    }

    let logs = "";
    const proc = spawn("npx", args, {
      shell: true,
      cwd: rootDir,
      env: { ...process.env },
    });

    proc.stdout?.on("data", (d) => { logs += d.toString(); });
    proc.stderr?.on("data", (d) => { logs += d.toString(); });

    const stop = () => {
      try {
        if (proc.pid) {
          spawn("taskkill", ["/pid", proc.pid.toString(), "/f", "/t"]);
        }
      } catch (_) {}
    };

    let attempts = 0;
    const maxAttempts = 50;
    const interval = setInterval(() => {
      attempts++;
      const req = http.get(baseUrl + "/", (res) => {
        clearInterval(interval);
        resolve({ proc, stop });
      });
      req.on("error", () => {
        if (attempts >= maxAttempts) {
          clearInterval(interval);
          stop();
          reject(new Error("Emulator gagal merespons dalam waktu 25 detik.\n" + logs));
        }
      });
      req.end();
    }, 500);
  });
}

// In-browser audit script to evaluate effective background and contrast ratio
async function auditPageElements(page, pageName, stateName = "normal") {
  return await page.evaluate(({ pageName, stateName }) => {
    function parseRgb(colorStr) {
      if (!colorStr) return null;
      const m = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return {
        r: parseInt(m[1], 10),
        g: parseInt(m[2], 10),
        b: parseInt(m[3], 10),
        a: m[4] !== undefined ? parseFloat(m[4]) : 1
      };
    }

    function luminance(r, g, b) {
      const [sR, sG, sB] = [r, g, b].map(v => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * sR + 0.7152 * sG + 0.0722 * sB;
    }

    function contrastRatio(l1, l2) {
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    }

    function getEffectiveBg(el) {
      let cur = el;
      const layers = [];
      while (cur && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        const bg = parseRgb(style.backgroundColor);
        if (bg && bg.a > 0) {
          layers.push(bg);
          if (bg.a === 1) break;
        }
        cur = cur.parentElement;
      }
      // Dark page default #0B1220 = rgb(11, 18, 32)
      let res = { r: 11, g: 18, b: 32, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) {
        const l = layers[i];
        res = {
          r: Math.round(l.r * l.a + res.r * (1 - l.a)),
          g: Math.round(l.g * l.a + res.g * (1 - l.a)),
          b: Math.round(l.b * l.a + res.b * (1 - l.a)),
          a: 1
        };
      }
      return res;
    }

    const issues = [];
    const allEls = document.querySelectorAll("main *, aside *, header *, footer *");

    allEls.forEach((el) => {
      // Hanya elemen yang terlihat
      if (el.offsetWidth === 0 || el.offsetHeight === 0) return;
      const style = window.getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0") return;

      // Jangan audit SVG path langsung atau canvas
      const tag = el.tagName.toLowerCase();
      if (["svg", "path", "circle", "rect", "line", "polyline", "polygon", "g", "img"].includes(tag)) return;

      // 1. Cek Luminansi Latar Belakang (harus <= 0.5 di area konten admin)
      const bg = getEffectiveBg(el);
      const bgLum = luminance(bg.r, bg.g, bg.b);

      // Cek apakah elemen ini memiliki latar sendiri yang terlalu terang
      const ownBg = parseRgb(style.backgroundColor);
      if (ownBg && ownBg.a > 0.5) {
        const ownLum = luminance(ownBg.r, ownBg.g, ownBg.b);
        if (ownLum > 0.5) {
          issues.push({
            type: "LUMINANCE_TOO_HIGH",
            page: pageName,
            state: stateName,
            tag,
            id: el.id || "",
            className: el.className ? String(el.className).slice(0, 80) : "",
            text: (el.textContent || "").trim().slice(0, 40),
            bg: `rgb(${ownBg.r}, ${ownBg.g}, ${ownBg.b})`,
            luminance: ownLum.toFixed(3),
            message: `Latar belakang elemen terlalu terang (${ownLum.toFixed(2)} > 0.50)`
          });
        }
      }

      // 2. Cek Kontras Teks
      // Elemen yang memiliki text node langsung
      const hasDirectText = Array.from(el.childNodes).some(
        n => n.nodeType === Node.TEXT_NODE && n.textContent.trim().length > 0
      );

      if (hasDirectText) {
        const text = el.textContent.trim();
        const color = parseRgb(style.color);
        if (color) {
          const textLum = luminance(color.r, color.g, color.b);
          const ratio = contrastRatio(textLum, bgLum);

          const fontSize = parseFloat(style.fontSize) || 16;
          const fontWeight = parseInt(style.fontWeight, 10) || 400;
          const isLarge = fontSize >= 24 || (fontSize >= 18.5 && fontWeight >= 700);
          const minRatio = isLarge ? 3.0 : 4.5;

          if (ratio < minRatio) {
            // Pengecualian khusus yang valid:
            // - Tombol badge/dot status murni
            // - Elemen disabled
            const isDisabled = el.hasAttribute("disabled") || el.getAttribute("aria-disabled") === "true";
            if (!isDisabled) {
              issues.push({
                type: "LOW_CONTRAST",
                page: pageName,
                state: stateName,
                tag,
                id: el.id || "",
                className: el.className ? String(el.className).slice(0, 80) : "",
                text: text.slice(0, 50),
                ratio: ratio.toFixed(2),
                minRatio,
                textColor: style.color,
                bgColor: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
                fontSize: `${fontSize}px (weight: ${fontWeight})`,
                message: `Kontras teks ${ratio.toFixed(2)}:1 di bawah standar ${minRatio}:1`
              });
            }
          }
        }
      }
    });

    return issues;
  }, { pageName, stateName });
}

async function runAudit() {
  try {
    execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
      stdio: "ignore",
      cwd: rootDir,
    });
  } catch {}

  console.log("[1/4] Menyalakan emulator Cloudflare Workers di port " + port + "...");
  const emulator = await spawnWrangler(port);
  console.log("[OK] Emulator aktif di " + baseUrl);

  let browser;
  try {
    console.log("[2/4] Meluncurkan browser Playwright (Chromium/Edge)...");
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const allIssues = [];

    // Helper untuk set cookie sesi dari API login secara langsung & handal
    async function loginAs(username, password) {
      const res = await fetch(`${baseUrl}/api/admin/masuk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: baseUrl,
          "X-Forwarded-For": "127.0.0.1",
        },
        body: JSON.stringify({ username, kataSandi: password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(`Login gagal untuk ${username}: status ${res.status}, pesan: ${data?.pesan}`);
      }
      const setCookie = res.headers.get("set-cookie") || "";
      const match = setCookie.match(/admin_sesi=([^;]+)/);
      if (!match) {
        throw new Error(`Header Set-Cookie admin_sesi tidak ditemukan untuk ${username}`);
      }

      await context.clearCookies();
      await context.addCookies([
        {
          name: "admin_sesi",
          value: match[1],
          domain: "127.0.0.1",
          path: "/",
        },
      ]);
    }

    // Pasang inisialisasi dark mode otomatis pada setiap navigasi
    await context.addInitScript(() => {
      try {
        localStorage.setItem("admin-theme", "dark");
        document.documentElement.classList.add("dark");
        document.documentElement.style.colorScheme = "dark";
      } catch (_) {}
    });

    console.log("\n[3/4] Melakukan audit halaman dan state interaktif...");

    // === BAGIAN A: SUPERADMIN ===
    console.log("\n--- Audit Role Superadmin ---");
    await loginAs("superadmin", "superadmin123");

    const superRoutes = [
      { path: "/admin/pengguna", name: "pengguna" },
      { path: "/admin/database", name: "database" },
      { path: "/admin/log-aktivitas", name: "log-aktivitas" },
      { path: "/admin/profil-akun", name: "profil-akun-super" },
    ];

    for (const route of superRoutes) {
      // Desktop 1440x900
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(baseUrl + route.path, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: path.join(screenshotDir, `${route.name}-desktop.png`), fullPage: true });
      let issues = await auditPageElements(page, route.path, "desktop");
      allIssues.push(...issues);

      // Mobile 375x812
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(baseUrl + route.path, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: path.join(screenshotDir, `${route.name}-mobile.png`), fullPage: true });
      issues = await auditPageElements(page, route.path, "mobile");
      allIssues.push(...issues);

      console.log(`  [OK] ${route.path} diperiksa (Desktop & Mobile) - Isu: ${issues.length}`);
    }

    // State Interaktif Superadmin: Modal Edit & Reset Sandi di /admin/pengguna
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl + "/admin/pengguna", { waitUntil: "domcontentloaded" });

    // Buka Modal Edit
    const btnEdit = await page.$(".btn-edit");
    if (btnEdit) {
      await btnEdit.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, "pengguna-modal-edit.png") });
      const issues = await auditPageElements(page, "/admin/pengguna", "modal-edit-terbuka");
      allIssues.push(...issues);
      console.log(`  [OK] Modal Edit Pengguna diperiksa - Isu: ${issues.length}`);
      await page.click("#btn-close-edit");
    }

    // Buka Modal Reset
    const btnReset = await page.$(".btn-reset-sandi");
    if (btnReset) {
      await btnReset.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(screenshotDir, "pengguna-modal-reset.png") });
      const issues = await auditPageElements(page, "/admin/pengguna", "modal-reset-terbuka");
      allIssues.push(...issues);
      console.log(`  [OK] Modal Reset Sandi diperiksa - Isu: ${issues.length}`);
      await page.click("#btn-close-reset");
    }

    // === BAGIAN B: ADMIN SEKOLAH ===
    console.log("\n--- Audit Role Admin Sekolah ---");
    await loginAs("admin", "admin123");

    const adminRoutes = [
      { path: "/admin", name: "dashboard" },
      { path: "/admin/pengaturan", name: "pengaturan" },
      { path: "/admin/pendaftar", name: "pendaftar-list" },
      { path: "/admin/kegiatan", name: "kegiatan-list" },
      { path: "/admin/guru", name: "guru-list" },
      { path: "/admin/fasilitas", name: "fasilitas-list" },
      { path: "/admin/programBelajar", name: "programBelajar-list" },
      { path: "/admin/programKegiatan", name: "programKegiatan-list" },
      { path: "/admin/keunggulan", name: "keunggulan-list" },
      { path: "/admin/kepala-sekolah", name: "kepala-sekolah" },
      { path: "/admin/profilSekolah", name: "profilSekolah" },
      { path: "/admin/visiMisi", name: "visiMisi" },
      { path: "/admin/faq", name: "faq" },
      { path: "/admin/kontak", name: "kontak" },
      { path: "/admin/profil-akun", name: "profil-akun-admin" },
    ];

    for (const route of adminRoutes) {
      // Desktop 1440x900
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(baseUrl + route.path, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: path.join(screenshotDir, `${route.name}-desktop.png`), fullPage: true });
      let issues = await auditPageElements(page, route.path, "desktop");
      allIssues.push(...issues);

      // Mobile 375x812
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(baseUrl + route.path, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: path.join(screenshotDir, `${route.name}-mobile.png`), fullPage: true });
      issues = await auditPageElements(page, route.path, "mobile");
      allIssues.push(...issues);

      console.log(`  [OK] ${route.path} diperiksa (Desktop & Mobile) - Isu: ${issues.length}`);
    }

    // Audit Detail Pendaftar jika ada ID
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(baseUrl + "/admin/pendaftar", { waitUntil: "domcontentloaded" });
    const pendaftarLink = await page.$('a[href^="/admin/pendaftar/"]');
    if (pendaftarLink) {
      const href = await pendaftarLink.getAttribute("href");
      await page.goto(baseUrl + href, { waitUntil: "domcontentloaded" });
      await page.screenshot({ path: path.join(screenshotDir, "pendaftar-detail-desktop.png"), fullPage: true });
      const issues = await auditPageElements(page, href, "desktop-detail");
      allIssues.push(...issues);
      console.log(`  [OK] Detail Pendaftar (${href}) diperiksa - Isu: ${issues.length}`);
    }

    // Audit Detail Item Konten: /admin/kegiatan/[id], /admin/guru/[id], /admin/fasilitas/[id]
    const contentTypesWithItems = ["kegiatan", "guru", "fasilitas", "keunggulan"];
    for (const t of contentTypesWithItems) {
      await page.goto(baseUrl + `/admin/${t}`, { waitUntil: "domcontentloaded" });
      const editLink = await page.$(`a[href^="/admin/${t}/"]`);
      if (editLink) {
        const href = await editLink.getAttribute("href");
        await page.goto(baseUrl + href, { waitUntil: "domcontentloaded" });
        await page.screenshot({ path: path.join(screenshotDir, `${t}-detail-desktop.png`), fullPage: true });
        const issues = await auditPageElements(page, href, "detail-item");
        allIssues.push(...issues);
        console.log(`  [OK] Form Editor /admin/${t}/[id] (${href}) diperiksa - Isu: ${issues.length}`);
      }
    }

    // === STATE INTERAKTIF KHUSUS DI /admin/pengaturan ===
    console.log("\n--- Audit State Interaktif /admin/pengaturan ---");
    await page.goto(baseUrl + "/admin/pengaturan", { waitUntil: "domcontentloaded" });

    // 1. Klik Radio 'Pendaftaran DITUTUP'
    const radioTutup = await page.$('input[name="pendaftaran_buka"][value="tidak"]');
    if (radioTutup) {
      await radioTutup.click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(screenshotDir, "pengaturan-radio-tutup.png") });
      const issues = await auditPageElements(page, "/admin/pengaturan", "radio-ditutup-terpilih");
      allIssues.push(...issues);
      console.log(`  [OK] Radio Pendaftaran DITUTUP Terpilih - Isu: ${issues.length}`);
    }

    // 2. Klik Radio 'Pendaftaran DIBUKA'
    const radioBuka = await page.$('input[name="pendaftaran_buka"][value="ya"]');
    if (radioBuka) {
      await radioBuka.click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(screenshotDir, "pengaturan-radio-buka.png") });
      const issues = await auditPageElements(page, "/admin/pengaturan", "radio-dibuka-terpilih");
      allIssues.push(...issues);
      console.log(`  [OK] Radio Pendaftaran DIBUKA Terpilih - Isu: ${issues.length}`);
    }

    // 3. Klik Template Pengumuman Cepat
    const btnT1 = await page.$("#btn-template-1");
    if (btnT1) {
      await btnT1.click();
      await page.waitForTimeout(200);
      const issues = await auditPageElements(page, "/admin/pengaturan", "template-1-applied");
      allIssues.push(...issues);
      console.log(`  [OK] Template Cepat 1 Pengumuman - Isu: ${issues.length}`);
    }

    // 4. Konfirmasi Hapus Inline 2 Langkah di /admin/kegiatan
    console.log("\n--- Audit State Interaktif Konfirmasi Hapus 2 Langkah ---");
    await page.goto(baseUrl + "/admin/kegiatan", { waitUntil: "domcontentloaded" });
    const btnHapus = await page.$(".btn-trigger-hapus");
    if (btnHapus) {
      await btnHapus.click();
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(screenshotDir, "kegiatan-confirm-hapus.png") });
      const issues = await auditPageElements(page, "/admin/kegiatan", "confirm-hapus-terbuka");
      allIssues.push(...issues);
      console.log(`  [OK] Konfirmasi Hapus Terbuka - Isu: ${issues.length}`);
    }

    // === HASIL AKHIR AUDIT ===
    console.log("\n============================================================");
    console.log("                 RINGKASAN HASIL AUDIT DARK MODE");
    console.log("============================================================");

    // Filter duplicates
    const uniqueIssues = [];
    const seen = new Set();
    for (const is of allIssues) {
      const key = `${is.page}_${is.state}_${is.tag}_${is.className}_${is.text}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueIssues.push(is);
      }
    }

    console.log(`Total Elemen Bermasalah: ${uniqueIssues.length}`);

    if (uniqueIssues.length > 0) {
      console.log("\n[DAFTAR TEMUAN AUDIT]:");
      uniqueIssues.forEach((u, idx) => {
        console.log(`\n${idx + 1}. [${u.type}] ${u.page} (${u.state})`);
        console.log(`   Elemen: <${u.tag} class="${u.className}">`);
        console.log(`   Teks  : "${u.text}"`);
        console.log(`   Pesan : ${u.message}`);
        if (u.ratio) console.log(`   Rasio : ${u.ratio}:1 (Teks: ${u.textColor} | Bg: ${u.bgColor})`);
        if (u.luminance) console.log(`   Luminansi Bg: ${u.luminance}`);
      });
      process.exitCode = 1;
    } else {
      console.log("\n🎉 SELURUH ELEMEN DI SEMUA HALAMAN ADMIN MEMENUHI STANDAR!");
      console.log("✓ Latar belakang gelap efektif (Luminansi <= 0.50)");
      console.log("✓ Kontras teks memenuhi standar WCAG AA (>= 4.5:1 untuk normal, >= 3.0:1 untuk judul besar)");
      console.log("✓ Seluruh screenshot telah disimpan ke: " + screenshotDir);
      process.exitCode = 0;
    }

  } finally {
    if (browser) await browser.close();
    emulator.stop();
    try {
      execSync('npx wrangler d1 execute DB --local --command="DELETE FROM login_gagal;"', {
        stdio: "ignore",
        cwd: rootDir,
      });
    } catch {}
  }
}

runAudit().catch((err) => {
  console.error("[FATAL ERROR]", err);
  process.exit(1);
});
