import http from "node:http";
import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

console.log("\n============================================================");
console.log("   UJI VERIFIKASI ENDPOINT KONTAK RUNTIME CLOUDFLARE");
console.log("============================================================\n");

// Pastikan direktori dist sudah ada
if (!fs.existsSync("dist")) {
  console.error("[ERROR] Folder 'dist' belum dibuat. Jalankan 'npm run build' terlebih dahulu.");
  process.exit(1);
}

// 1. Setup Mock Resend Server
let mockServerState = {
  mode: "sukses", // 'sukses', '403', '429', '500', 'timeout'
  lastReceivedPayload: null,
  requestCount: 0,
};

const mockServer = http.createServer(async (req, res) => {
  mockServerState.requestCount++;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks).toString("utf8");

  try {
    mockServerState.lastReceivedPayload = JSON.parse(body);
  } catch {
    mockServerState.lastReceivedPayload = body;
  }

  if (mockServerState.mode === "timeout") {
    // Timeout sengaja lebih lama dari 10 detik AbortController
    setTimeout(() => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id: "msg_timeout_kontak" }));
    }, 11500);
    return;
  }

  if (mockServerState.mode === "403") {
    res.writeHead(403, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ statusCode: 403, message: "Forbidden" }));
    return;
  }

  if (mockServerState.mode === "429") {
    res.writeHead(429, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ statusCode: 429, message: "Too many requests" }));
    return;
  }

  if (mockServerState.mode === "500") {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ statusCode: 500, message: "Internal server error" }));
    return;
  }

  // Sukses
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ id: "msg_mock_kontak_success_67890" }));
});

const MOCK_PORT = 4052;
const MOCK_URL = `http://127.0.0.1:${MOCK_PORT}/emails`;

await new Promise((resolve) => {
  mockServer.listen(MOCK_PORT, "127.0.0.1", resolve);
});
console.log(`[OK] Mock Resend server aktif di ${MOCK_URL}`);

// Helper untuk menjalankan dan mematikan Wrangler emulator
function spawnWrangler(port, customBindings = []) {
  return new Promise((resolve, reject) => {
    const args = [
      "wrangler",
      "dev",
      "--config",
      "dist/server/wrangler.json",
      "--port",
      String(port),
      "--ip",
      "127.0.0.1",
    ];

    let tmpEnvFile = null;
    if (customBindings.length > 0) {
      tmpEnvFile = path.resolve(`dist/server/.tmp_test_${port}.env`);
      const lines = [];
      for (const b of customBindings) {
        const eqIdx = b.indexOf("=");
        if (eqIdx > 0) {
          const k = b.slice(0, eqIdx);
          const v = b.slice(eqIdx + 1);
          lines.push(`${k}=${v}`);
          args.push("--var", `${k}:${v}`);
        }
      }
      fs.writeFileSync(tmpEnvFile, lines.join("\n"), "utf8");
      args.push("--env-file", tmpEnvFile);
    } else if (fs.existsSync(".dev.vars")) {
      args.push("--env-file", path.resolve(".dev.vars"));
    }

    let logs = "";
    const proc = spawn("npx", args, {
      shell: true,
      env: { ...process.env },
    });

    proc.stdout?.on("data", (d) => {
      logs += d.toString();
    });
    proc.stderr?.on("data", (d) => {
      logs += d.toString();
    });

    const stop = () => {
      try {
        if (tmpEnvFile && fs.existsSync(tmpEnvFile)) {
          fs.unlinkSync(tmpEnvFile);
        }
        if (proc.pid) {
          if (process.platform === "win32") {
            execSync(`taskkill /pid ${proc.pid} /f /t`, { stdio: "ignore" });
          } else {
            proc.kill("SIGKILL");
          }
        }
      } catch (_) {}
    };

    // Polling sampai endpoint siap merespon
    const startTime = Date.now();
    const interval = setInterval(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/kontak`, {
          method: "GET",
          signal: AbortSignal.timeout(1000),
        });
        if (r.status > 0) {
          clearInterval(interval);
          resolve({ proc, stop, getLogs: () => logs, port });
        }
      } catch (_) {
        if (Date.now() - startTime > 60000) {
          clearInterval(interval);
          stop();
          reject(new Error(`Wrangler gagal siap di port ${port} dalam 60 detik.\nLog:\n${logs}`));
        }
      }
    }, 500);

    proc.on("error", (err) => {
      clearInterval(interval);
      reject(err);
    });

    proc.on("exit", (code) => {
      if (code !== 0 && Date.now() - startTime < 5000) {
        clearInterval(interval);
        reject(new Error(`Wrangler keluar lebih awal dengan kode ${code}.\nLog:\n${logs}`));
      }
    });
  });
}

const testResults = [];
function recordTest(name, condition, details = "") {
  if (condition) {
    testResults.push({ name, status: "PASS", details });
    console.log(`  [PASS] ${name}`);
  } else {
    testResults.push({ name, status: "FAIL", details });
    console.error(`  [FAIL] ${name} -> ${details}`);
  }
}

const validPayload = {
  nama: "Bapak Hendrik",
  kontak: "081234567890",
  pesan: "Halo, saya ingin menanyakan jam belajar untuk kelompok bermain.",
  dibuka: Date.now() - 5000,
};

try {
  // =========================================================================
  // SUITE 1: UJI PROTOKOL, ORIGIN, & VALIDASI LENGKAP PADA EMULATOR
  // =========================================================================
  console.log("\n[1/3] Menyalakan Cloudflare Wrangler Emulator dengan Mock Email...");
  const wranglerSuite1 = await spawnWrangler(8792, [
    `EMAIL_API_URL=${MOCK_URL}`,
    "EMAIL_API_KEY=re_mock_test_key_kontak",
    "EMAIL_PENERIMA=sekolah@example.com",
  ]);
  console.log(`[OK] Emulator aktif di port ${wranglerSuite1.port}`);

  const endpointUrl = `http://127.0.0.1:${wranglerSuite1.port}/api/kontak`;
  const trustedOrigin = `http://127.0.0.1:${wranglerSuite1.port}`;

  // 1. Method selain POST -> 405
  console.log("\n--- Sub-Uji: Aturan Metode HTTP (405) ---");
  for (const m of ["GET", "PUT", "DELETE"]) {
    const r = await fetch(endpointUrl, {
      method: m,
      headers: { Origin: trustedOrigin },
    });
    recordTest(
      `Metode ${m} ditolak (405) dengan header Allow: POST`,
      r.status === 405 && r.headers.get("allow") === "POST"
    );
  }

  // 2. Content-Type salah -> 415
  console.log("\n--- Sub-Uji: Content-Type & Ukuran Badan (415 & 413) ---");
  let r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain",
      Origin: trustedOrigin,
    },
    body: "Data teks polos",
  });
  recordTest("Content-Type 'text/plain' ditolak (415)", r.status === 415);

  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Origin: trustedOrigin,
    },
    body: "nama=Bapak+Hendrik&pesan=Halo",
  });
  recordTest("Content-Type form-urlencoded ditolak (415)", r.status === 415);

  // 3. Badan terlalu besar -> 413
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({ ...validPayload, pesan: "P".repeat(9000) }),
  });
  recordTest("Ukuran badan permintaan > 8 KB ditolak (413)", r.status === 413);

  // 4. Proteksi Origin (Origin Asing, Origin Kosong, Origin LAN) -> 403
  console.log("\n--- Sub-Uji: Proteksi Origin / CSRF di Produksi (403) ---");
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://hacker-phishing.com",
    },
    body: JSON.stringify(validPayload),
  });
  recordTest("Origin asing (https://hacker-phishing.com) ditolak (403)", r.status === 403);

  // Origin Kosong (tanpa header Origin)
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(validPayload),
  });
  recordTest("Origin kosong ditolak (403)", r.status === 403);

  // Origin LAN pada runtime Cloudflare emulator
  const lanOrigin = `http://192.168.1.100:${wranglerSuite1.port}`;
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: lanOrigin,
    },
    body: JSON.stringify(validPayload),
  });
  recordTest(`Origin LAN (${lanOrigin}) ditolak (403) di Cloudflare runtime`, r.status === 403);

  // 5. Validasi Sisi Server di Workerd Runtime (422)
  console.log("\n--- Sub-Uji: Validasi Sisi Server di Workerd Runtime (422) ---");
  const validationTestCases = [
    { name: "Nama kosong", payload: { ...validPayload, nama: "" }, field: "nama" },
    { name: "Nama < 2 karakter", payload: { ...validPayload, nama: "A" }, field: "nama" },
    { name: "Nama memuat angka/simbol tidak lazim", payload: { ...validPayload, nama: "User 123 !@#" }, field: "nama" },
    { name: "Nama > 100 karakter", payload: { ...validPayload, nama: "N".repeat(101) }, field: "nama" },
    { name: "Kontak kosong", payload: { ...validPayload, kontak: "" }, field: "kontak" },
    { name: "Kontak < 5 karakter", payload: { ...validPayload, kontak: "1234" }, field: "kontak" },
    { name: "Kontak > 100 karakter", payload: { ...validPayload, kontak: "0".repeat(101) }, field: "kontak" },
    { name: "Kontak email tidak valid", payload: { ...validPayload, kontak: "bukan_email@domain" }, field: "kontak" },
    { name: "Kontak huruf acak bukan email", payload: { ...validPayload, kontak: "nomor-telepon-palsu" }, field: "kontak" },
    { name: "Pesan kosong", payload: { ...validPayload, pesan: "" }, field: "pesan" },
    { name: "Pesan < 5 karakter", payload: { ...validPayload, pesan: "Halo" }, field: "pesan" },
    { name: "Pesan > 2000 karakter", payload: { ...validPayload, pesan: "X".repeat(2001) }, field: "pesan" },
  ];

  for (const tc of validationTestCases) {
    r = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: trustedOrigin,
      },
      body: JSON.stringify(tc.payload),
    });
    const data = await r.json();
    recordTest(
      `Validasi: ${tc.name} menghasilkan 422 { galat: ${tc.field} }`,
      r.status === 422 && !!data.galat?.[tc.field]
    );
  }

  // 6. Anti-Spam: Honeypot & Timing Check (200 Tanpa Panggil Email)
  console.log("\n--- Sub-Uji: Anti-Spam Honeypot & Timing Check (200 Tanpa Email) ---");
  mockServerState.requestCount = 0;
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({ ...validPayload, situs_web: "spam-bot-kontak" }),
  });
  let jsonRes = await r.json();
  recordTest("Honeypot 'situs_web' terisi menjawab 200 { ok: true }", r.status === 200 && jsonRes.ok === true);
  recordTest("Honeypot terisi TIDAK memanggil email", mockServerState.requestCount === 0);

  // Waktu < 3 detik
  mockServerState.requestCount = 0;
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({ ...validPayload, dibuka: Date.now() - 1000 }),
  });
  jsonRes = await r.json();
  recordTest("Waktu < 3 detik menjawab 200 { ok: true }", r.status === 200 && jsonRes.ok === true);
  recordTest("Waktu < 3 detik TIDAK memanggil email", mockServerState.requestCount === 0);

  // Waktu > 24 jam
  mockServerState.requestCount = 0;
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({ ...validPayload, dibuka: Date.now() - 25 * 60 * 60 * 1000 }),
  });
  jsonRes = await r.json();
  recordTest("Waktu > 24 jam menjawab 200 { ok: true }", r.status === 200 && jsonRes.ok === true);
  recordTest("Waktu > 24 jam TIDAK memanggil email", mockServerState.requestCount === 0);

  // 7. Pengiriman Sukses ke Mock Resend
  console.log("\n--- Sub-Uji: Pengiriman Sukses ke Layanan Email Palsu ---");
  mockServerState.mode = "sukses";
  mockServerState.requestCount = 0;
  mockServerState.lastReceivedPayload = null;

  const UNIQUE_SENDER_NAME = "Ibu Christina Tes Unik";
  const UNIQUE_MESSAGE = "Pertanyaan jadwal kegiatan luar kelas PAUD Sinar Kasih.";
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({
      ...validPayload,
      nama: UNIQUE_SENDER_NAME,
      kontak: "wali@example.com",
      pesan: UNIQUE_MESSAGE,
    }),
  });
  jsonRes = await r.json();
  recordTest("Pengiriman sukses menjawab HTTP 200 { ok: true }", r.status === 200 && jsonRes.ok === true);
  recordTest("Mock server menerima request email", mockServerState.requestCount === 1);
  recordTest(
    "Penerima 'to' pada payload Resend sesuai EMAIL_PENERIMA",
    Array.isArray(mockServerState.lastReceivedPayload?.to) &&
      mockServerState.lastReceivedPayload.to[0] === "sekolah@example.com"
  );
  recordTest(
    "Subjek email netral tanpa nama pengirim",
    mockServerState.lastReceivedPayload?.subject === "[Pesan Kontak] Pesan baru melalui website"
  );
  recordTest(
    "Format waktu pengiriman memuat keterangan WITA",
    typeof mockServerState.lastReceivedPayload?.text === "string" &&
      mockServerState.lastReceivedPayload.text.includes("WITA")
  );
  recordTest(
    "Header reply_to terisi jika kontak adalah email",
    mockServerState.lastReceivedPayload?.reply_to === "wali@example.com"
  );

  // Uji pengirim dengan nomor WhatsApp (tanpa email) -> reply_to tidak disetel
  mockServerState.requestCount = 0;
  mockServerState.lastReceivedPayload = null;
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify({
      ...validPayload,
      kontak: "081234567890",
    }),
  });
  jsonRes = await r.json();
  recordTest(
    "Header reply_to TIDAK ada jika kontak adalah nomor telepon",
    r.status === 200 && !mockServerState.lastReceivedPayload?.reply_to
  );

  // 8. Resend Error Codes (403, 429, 500, Timeout -> 502)
  console.log("\n--- Sub-Uji: Penanganan Galat Resend dari Mock (502) ---");
  for (const errCode of ["403", "429", "500"]) {
    mockServerState.mode = errCode;
    r = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: trustedOrigin,
      },
      body: JSON.stringify(validPayload),
    });
    jsonRes = await r.json();
    recordTest(
      `Resend ${errCode} menghasilkan status 502 { kode: GAGAL_KIRIM }`,
      r.status === 502 && jsonRes.kode === "GAGAL_KIRIM"
    );
  }

  // Timeout (> 10 detik)
  console.log("   Menjalankan uji timeout pada emulator Cloudflare (~10 detik)...");
  mockServerState.mode = "timeout";
  const tStart = Date.now();
  r = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: trustedOrigin,
    },
    body: JSON.stringify(validPayload),
  });
  const tDur = Date.now() - tStart;
  jsonRes = await r.json();
  recordTest(
    "Resend timeout menghasilkan status 502 { kode: GAGAL_KIRIM }",
    r.status === 502 && jsonRes.kode === "GAGAL_KIRIM"
  );
  recordTest("Timeout terjadi sekitar 10 detik", tDur >= 9500 && tDur <= 12000, `Durasi: ${tDur}ms`);

  // 9. Cek Kebocoran Log Emulator (Zero PII & API Key)
  console.log("\n--- Sub-Uji: Kebersihan Log Emulator (Zero PII) ---");
  const emulatorLogs = wranglerSuite1.getLogs();
  recordTest("Nama pengirim unik TIDAK bocor ke log emulator", !emulatorLogs.includes(UNIQUE_SENDER_NAME));
  recordTest("Isi pesan unik TIDAK bocor ke log emulator", !emulatorLogs.includes(UNIQUE_MESSAGE));
  recordTest("Mock API Key TIDAK bocor ke log emulator", !emulatorLogs.includes("re_mock_test_key_kontak"));

  // Matikan Suite 1
  wranglerSuite1.stop();
  console.log("[OK] Emulator Suite 1 dihentikan.");

  // =========================================================================
  // SUITE 2: UJI KONFIGURASI HILANG -> 500 TANPA BOCOR RAHASIA
  // =========================================================================
  console.log("\n[2/3] Menguji Konfigurasi Kunci Hilang...");
  const wranglerSuite2 = await spawnWrangler(8793, [
    "EMAIL_PENERIMA=",
    "RESEND_API_KEY=",
    "EMAIL_API_KEY=",
  ]);
  r = await fetch(`http://127.0.0.1:${wranglerSuite2.port}/api/kontak`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: `http://127.0.0.1:${wranglerSuite2.port}`,
    },
    body: JSON.stringify(validPayload),
  });
  jsonRes = await r.json();
  recordTest(
    "Konfigurasi hilang menghasilkan 500 { kode: KONFIGURASI } tanpa membocorkan rahasia",
    r.status === 500 && jsonRes.kode === "KONFIGURASI"
  );
  wranglerSuite2.stop();
  console.log("[OK] Emulator Suite 2 dihentikan.");

  // =========================================================================
  // SUITE 3: UJI SUNGGUHAN KE RESEND (JIKA .dev.vars SUDAH TERISI)
  // =========================================================================
  console.log("\n[3/3] Memeriksa Kesiapan Uji Sungguhan ke Resend...");
  let devVarsContent = "";
  if (fs.existsSync(".dev.vars")) {
    devVarsContent = fs.readFileSync(".dev.vars", "utf8");
  }

  const hasApiKey = devVarsContent.includes("re_") && !devVarsContent.includes("re_xxxxxxxx");
  const hasPenerima = devVarsContent.match(/^EMAIL_PENERIMA=[^\s#]+/m);

  if (hasApiKey && hasPenerima) {
    console.log("   Menjalankan satu kali pengujian pengiriman sungguhan ke Resend via Cloudflare emulator...");
    const wranglerSuite3 = await spawnWrangler(8794);
    r = await fetch(`http://127.0.0.1:${wranglerSuite3.port}/api/kontak`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: `http://127.0.0.1:${wranglerSuite3.port}`,
      },
      body: JSON.stringify({
        ...validPayload,
        nama: "Uji Kontak Runtime",
        pesan: "Verifikasi integrasi runtime Cloudflare Pages Function (workerd) ke Resend untuk form kontak.",
      }),
    });
    jsonRes = await r.json();
    recordTest("Uji pengiriman nyata ke Resend berhasil (HTTP 200 { ok: true })", r.status === 200 && jsonRes.ok === true);
    wranglerSuite3.stop();
    console.log("[OK] Emulator Suite 3 dihentikan.");
  } else {
    console.log("   [INFO] Kunci asli Resend atau EMAIL_PENERIMA belum terisi di .dev.vars, melewati uji sungguhan.");
  }

} finally {
  mockServer.close();
  console.log("\n[OK] Mock server dihentikan.");
}

console.log("\n============================================================");
console.log("                 RINGKASAN HASIL PENGUJIAN");
console.log("============================================================");
const passTotal = testResults.filter((r) => r.status === "PASS").length;
const failTotal = testResults.filter((r) => r.status === "FAIL").length;
console.log(`Total Pengujian : ${testResults.length}`);
console.log(`LULUS (PASS)    : ${passTotal}`);
console.log(`GAGAL (FAIL)    : ${failTotal}`);

if (failTotal > 0) {
  console.error("\n[GAGAL] Terdapat pengujian kontak yang tidak lolos!");
  process.exit(1);
} else {
  console.log("\n[SELESAI] Seluruh pengujian kontak di runtime Cloudflare lolos 100%!");
  process.exit(0);
}
