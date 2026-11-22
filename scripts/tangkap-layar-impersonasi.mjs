import { chromium } from "playwright";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const screenshotDir = path.resolve(rootDir, "screenshots/impersonasi");

if (!fs.existsSync(screenshotDir)) {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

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
      "--env-file",
      path.resolve(rootDir, ".dev.vars"),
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

    const startTime = Date.now();
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/admin/masuk`, {
          method: "GET",
          signal: AbortSignal.timeout(1000),
        });
        if (r.status > 0) {
          clearInterval(interval);
          resolve({ proc, stop, port });
        }
      } catch (_) {}
      if (Date.now() - startTime > 35000) {
        clearInterval(interval);
        stop();
        reject(new Error(`Wrangler timeout di port ${port}`));
      }
    }, 500);
  });
}

async function main() {
  const PORT = 8793;
  const BASE_URL = `http://127.0.0.1:${PORT}`;
  let wrangler = null;
  let browser = null;

  try {
    console.log("[INFO] Menyalakan emulator untuk screenshot...");
    wrangler = await spawnWrangler(PORT);
    console.log("[INFO] Membuka Playwright browser...");
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    // 1. Login superadmin
    await page.goto(`${BASE_URL}/admin/masuk`);
    await page.fill('input[name="username"]', 'superadmin');
    await page.fill('input[name="kataSandi"]', 'superadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => u.pathname.startsWith('/admin'));
    await page.waitForLoadState("networkidle");

    if (!page.url().includes("/admin/pengguna")) {
      await page.goto(`${BASE_URL}/admin/pengguna`);
      await page.waitForLoadState("networkidle");
    }

    // Klik tombol "Masuk sebagai" pada baris admin
    await page.waitForSelector(".btn-impersonasi", { timeout: 10000 }).catch(() => null);
    const btnImp = page.locator(".btn-impersonasi").first();
    if (await btnImp.isVisible()) {
      await btnImp.click();
      await page.waitForSelector("#modal-impersonasi:not(.hidden)");
      await page.fill("#impersonasi-alasan", "Membantu memperbarui data jadwal belajar dan informasi kontak PAUD Sinar Kasih.");
      await page.waitForTimeout(400);

      // Screenshot Modal (Light Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "01-modal-impersonasi-terang.png"),
        fullPage: false,
      });

      // Switch to dark mode for modal
      await page.evaluate(() => {
        document.documentElement.classList.add("dark");
      });
      await page.waitForTimeout(300);

      // Screenshot Modal (Dark Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "02-modal-impersonasi-gelap.png"),
        fullPage: false,
      });

      // Switch back to light mode and submit
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
      });
      await page.waitForTimeout(200);

      await page.click("#btn-submit-impersonasi");
      await page.waitForURL((u) => u.pathname === "/admin");
      await page.waitForLoadState("networkidle");

      // Screenshot Dashboard dengan Banner (Light Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "03-banner-impersonasi-terang.png"),
        fullPage: false,
      });

      // Switch to dark mode
      await page.evaluate(() => {
        document.documentElement.classList.add("dark");
      });
      await page.waitForTimeout(300);

      // Screenshot Dashboard dengan Banner (Dark Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "04-banner-impersonasi-gelap.png"),
        fullPage: false,
      });

      // Screenshot Banner Mobile HP 375px (Dark & Light)
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(screenshotDir, "03-banner-mobile-gelap.png"),
        fullPage: false,
      });
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
      });
      await page.waitForTimeout(200);
      await page.screenshot({
        path: path.join(screenshotDir, "03-banner-mobile-terang.png"),
        fullPage: false,
      });
      await page.setViewportSize({ width: 1440, height: 900 });

      // Switch back to light mode & goto /admin/profil-akun
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
      });
      await page.goto(`${BASE_URL}/admin/profil-akun`);
      await page.waitForLoadState("networkidle");

      // Screenshot Profil Akun Terkunci (Light Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "05-profil-akun-terkunci-terang.png"),
        fullPage: false,
      });

      // Switch to dark mode
      await page.evaluate(() => {
        document.documentElement.classList.add("dark");
      });
      await page.waitForTimeout(300);

      // Screenshot Profil Akun Terkunci (Dark Mode)
      await page.screenshot({
        path: path.join(screenshotDir, "06-profil-akun-terkunci-gelap.png"),
        fullPage: false,
      });

      // Switch back to light mode & click "Kembali ke Superadmin"
      await page.evaluate(() => {
        document.documentElement.classList.remove("dark");
      });
      await page.click("#btn-kembali-superadmin");
      await page.waitForURL((u) => u.pathname.startsWith("/admin/pengguna"));
      await page.waitForLoadState("networkidle");

      // Buka halaman /admin/log-aktivitas
      await page.goto(`${BASE_URL}/admin/log-aktivitas`);
      await page.waitForLoadState("networkidle");

      // Screenshot Log Aktivitas dengan label Ambil Alih
      await page.screenshot({
        path: path.join(screenshotDir, "07-log-aktivitas-audit-terang.png"),
        fullPage: false,
      });

      // Switch to dark mode
      await page.evaluate(() => {
        document.documentElement.classList.add("dark");
      });
      await page.waitForTimeout(300);

      await page.screenshot({
        path: path.join(screenshotDir, "08-log-aktivitas-audit-gelap.png"),
        fullPage: false,
      });

      console.log("[INFO] 8 screenshot berhasil diambil di folder screenshots/impersonasi/!");
    } else {
      console.warn("[WARN] Tombol .btn-impersonasi tidak ditemukan di tabel");
    }
  } catch (err) {
    console.error("[ERROR] Gagal mengambil tangkapan layar:", err);
  } finally {
    if (browser) await browser.close();
    if (wrangler) wrangler.stop();
  }
}

main();
