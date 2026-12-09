import {
  validasiPendaftaran,
  type PendaftaranDataInput,
  type PendaftaranDataNormalized,
} from "./validasi-pendaftaran.ts";
import { getDb } from "../lib/konten";
import {
  getPengaturanPendaftaran,
  isJendelaPendaftaranBuka,
  insertPendaftar,
  markPendaftarEmailSent,
} from "../lib/pendaftar";

const SECURITY_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export interface HandlerEnv {
  PENDAFTARAN_AKTIF?: string;
  EMAIL_PENERIMA?: string;
  EMAIL_PENGIRIM?: string;
  EMAIL_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_API_URL?: string;
  [key: string]: unknown;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeHeader(str: string): string {
  return str.replace(/[\r\n\x00-\x1F\x7F]/g, "").trim();
}

export function formatWita(date: Date): string {
  try {
    const formatter = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    return `${formatter.format(date)} WITA`;
  } catch {
    return `${date.toISOString()} (UTC)`;
  }
}

function resolveEnv(env?: HandlerEnv): {
  aktif: boolean;
  penerima: string;
  pengirim: string;
  apiKey: string;
  apiUrl: string;
} {
  const getVal = (key: string): string => {
    const lookup = (src?: Record<string, unknown>): string => {
      if (!src) return "";
      if (typeof src[key] === "string" && src[key]) return src[key] as string;
      if (typeof src["\uFEFF" + key] === "string" && src["\uFEFF" + key]) return src["\uFEFF" + key] as string;
      for (const k of Object.keys(src)) {
        if (k.replace(/^\uFEFF/, "").trim() === key && src[k]) {
          return String(src[k]);
        }
      }
      return "";
    };
    return (
      lookup(env as Record<string, unknown>) ||
      lookup(typeof process !== "undefined" ? (process.env as Record<string, unknown>) : undefined)
    );
  };

  const aktifStr = getVal("PENDAFTARAN_AKTIF");
  const penerima = getVal("EMAIL_PENERIMA");
  const pengirim = getVal("EMAIL_PENGIRIM") || "onboarding@resend.dev";
  const apiKey = getVal("EMAIL_API_KEY") || getVal("RESEND_API_KEY");
  const apiUrl = getVal("EMAIL_API_URL") || "https://api.resend.com/emails";

  return {
    aktif: aktifStr === "true",
    penerima,
    pengirim,
    apiKey,
    apiUrl,
  };
}

export function renderEmailContent(
  data: PendaftaranDataNormalized,
  waktuWita: string
): { subject: string; text: string; html: string } {
  const subject = `Pendaftaran baru: ${sanitizeHeader(data.jenjang)}`;

  const text = [
    "PENDAFTARAN MURID BARU - PAUD SINAR KASIH",
    "=========================================",
    "",
    "DATA ANAK:",
    `- Nama Lengkap Anak : ${data.namaAnak}`,
    `- Tanggal Lahir     : ${data.tanggalLahir}`,
    `- Jenjang Diminati  : ${data.jenjang}`,
    "",
    "DATA ORANG TUA/WALI:",
    `- Nama Orang Tua    : ${data.namaOrtu}`,
    `- Nomor WhatsApp    : +${data.whatsapp} (https://wa.me/${data.whatsapp})`,
    `- Email             : ${data.email || "-"}`,
    "",
    "CATATAN TAMBAHAN:",
    data.catatan || "-",
    "",
    "WAKTU PENGIRIMAN:",
    waktuWita,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="background-color: #fef3c7; border: 1px solid #fde68a; padding: 18px 20px; border-radius: 12px; margin-bottom: 24px;">
    <h2 style="margin: 0; color: #78350f; font-size: 20px; font-weight: 700;">Pendaftaran Murid Baru</h2>
    <p style="margin: 4px 0 0 0; color: #92400e; font-size: 14px;">PAUD Sinar Kasih</p>
  </div>

  <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 15px;">
    <tbody>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; width: 38%; color: #475569;">Nama Lengkap Anak</td>
        <td style="padding: 10px 0; color: #0f172a;">${escapeHtml(data.namaAnak)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Tanggal Lahir</td>
        <td style="padding: 10px 0; color: #0f172a;">${escapeHtml(data.tanggalLahir)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Jenjang Diminati</td>
        <td style="padding: 10px 0; color: #0f172a; font-weight: 600;">${escapeHtml(data.jenjang)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Nama Orang Tua/Wali</td>
        <td style="padding: 10px 0; color: #0f172a;">${escapeHtml(data.namaOrtu)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Nomor WhatsApp</td>
        <td style="padding: 10px 0; color: #0f172a;">
          <a href="https://wa.me/${escapeHtml(data.whatsapp)}" style="color: #059669; font-weight: 600; text-decoration: underline;">
            +${escapeHtml(data.whatsapp)}
          </a>
        </td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Email Orang Tua</td>
        <td style="padding: 10px 0; color: #0f172a;">${data.email ? escapeHtml(data.email) : "-"}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569; vertical-align: top;">Catatan Tambahan</td>
        <td style="padding: 10px 0; color: #0f172a; white-space: pre-wrap;">${data.catatan ? escapeHtml(data.catatan) : "-"}</td>
      </tr>
      <tr>
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Waktu Kirim</td>
        <td style="padding: 10px 0; color: #64748b; font-size: 14px;">${escapeHtml(waktuWita)}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

export async function handleDaftarRequest(request: Request, env?: HandlerEnv): Promise<Response> {
  const config = resolveEnv(env);

  // 1. Periksa gerbang pendaftaran
  if (!config.aktif) {
    return new Response(JSON.stringify({ ok: false, kode: "TIDAK_DITEMUKAN" }), {
      status: 404,
      headers: SECURITY_HEADERS,
    });
  }

  // 2. Metode HTTP: hanya POST
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, kode: "METODE_DITOLAK" }), {
      status: 405,
      headers: {
        ...SECURITY_HEADERS,
        Allow: "POST",
      },
    });
  }

  // 3. Periksa header Origin (CSRF protection)
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const reqUrl = new URL(request.url);
      const isSameHost = originUrl.host === reqUrl.host;
      const isLocalTarget =
        reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1";
      const isLocalOrigin =
        originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1";

      // Hanya izinkan origin localhost jika server memang berjalan di localhost (bukan produksi)
      if (!isSameHost && !(isLocalTarget && isLocalOrigin)) {
        return new Response(JSON.stringify({ ok: false, kode: "ORIGIN_DITOLAK" }), {
          status: 403,
          headers: SECURITY_HEADERS,
        });
      }
    } catch {
      return new Response(JSON.stringify({ ok: false, kode: "ORIGIN_DITOLAK" }), {
        status: 403,
        headers: SECURITY_HEADERS,
      });
    }
  }

  // 3.b Pembatasan laju pengiriman (rate limiting ringan per IP hash di D1 pada produksi)
  try {
    const reqUrlForRl = new URL(request.url);
    const isLocalHost =
      reqUrlForRl.hostname === "localhost" || reqUrlForRl.hostname === "127.0.0.1";
    const dbRl = await getDb();
    if (dbRl && !isLocalHost) {
      const ip =
        request.headers.get("cf-connecting-ip")?.trim() ||
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        "unknown";
      const day = new Date().toISOString().slice(0, 10);
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(`daftar:${ip}:${day}`)
      );
      const ipHash = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      await dbRl
        .prepare(
          "CREATE TABLE IF NOT EXISTS publik_rate_limit (id INTEGER PRIMARY KEY AUTOINCREMENT, kunci TEXT NOT NULL, waktu TEXT NOT NULL DEFAULT (datetime('now')))"
        )
        .run();

      const countRow: any = await dbRl
        .prepare(
          "SELECT COUNT(*) as total FROM publik_rate_limit WHERE kunci = ? AND waktu >= datetime('now', '-15 minutes')"
        )
        .bind(ipHash)
        .first();

      if (Number(countRow?.total || 0) >= 10) {
        return new Response(
          JSON.stringify({
            ok: false,
            kode: "BATAS_PERCOBAAN",
            pesan: "Terlalu banyak pengiriman dari jaringan Anda. Silakan coba lagi dalam 15 menit.",
          }),
          { status: 429, headers: SECURITY_HEADERS }
        );
      }

      await dbRl
        .prepare("INSERT INTO publik_rate_limit (kunci, waktu) VALUES (?, datetime('now'))")
        .bind(ipHash)
        .run();
    }
  } catch {
    // Jangan gagalkan pendaftaran jika pencatatan rate limit terkendala
  }

  // 4. Content-Type: JSON atau Form
  const contentType = request.headers.get("content-type") || "";
  const isJson = contentType.toLowerCase().includes("application/json");
  const isForm =
    contentType.toLowerCase().includes("application/x-www-form-urlencoded") ||
    contentType.toLowerCase().includes("multipart/form-data");

  if (!isJson && !isForm) {
    return new Response(JSON.stringify({ ok: false, kode: "TIPE_MEDIA_DITOLAK" }), {
      status: 415,
      headers: SECURITY_HEADERS,
    });
  }

  // 5. Batas ukuran badan permintaan (8 KB = 8192 byte)
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader && parseInt(contentLengthHeader, 10) > 8192) {
    return new Response(JSON.stringify({ ok: false, kode: "BADAN_TERLALU_BESAR" }), {
      status: 413,
      headers: SECURITY_HEADERS,
    });
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return new Response(JSON.stringify({ ok: false, kode: "BADAN_TIDAK_VALID" }), {
      status: 400,
      headers: SECURITY_HEADERS,
    });
  }

  if (new TextEncoder().encode(rawBody).length > 8192) {
    return new Response(JSON.stringify({ ok: false, kode: "BADAN_TERLALU_BESAR" }), {
      status: 413,
      headers: SECURITY_HEADERS,
    });
  }

  // 6. Parsing input data
  let inputData: PendaftaranDataInput;
  try {
    if (isJson) {
      inputData = JSON.parse(rawBody);
    } else {
      const params = new URLSearchParams(rawBody);
      const obj: Record<string, string> = {};
      params.forEach((v, k) => {
        obj[k] = v;
      });
      inputData = obj;
    }
  } catch {
    return new Response(JSON.stringify({ ok: false, kode: "FORMAT_TIDAK_VALID" }), {
      status: 400,
      headers: SECURITY_HEADERS,
    });
  }

  // 7. Perlindungan Spam tanpa Basis Data (Honeypot & Waktu Isian)
  // (a) Kolom jebakan "situs_web" terisi
  const honeypotVal = inputData.situs_web;
  if (typeof honeypotVal === "string" && honeypotVal.trim().length > 0) {
    // Jawab 200 seolah sukses tanpa kirim email dan tanpa mencatat apa pun
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // (b) Waktu antara "dibuka" dan kirim kurang dari 3 detik atau lebih dari 24 jam
  const dibukaTimestamp = Number(inputData.dibuka);
  const now = Date.now();
  if (
    !dibukaTimestamp ||
    isNaN(dibukaTimestamp) ||
    now - dibukaTimestamp < 3000 ||
    now - dibukaTimestamp > 24 * 60 * 60 * 1000
  ) {
    // Jawab 200 seolah sukses tanpa kirim email dan tanpa mencatat apa pun
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // 8. Validasi Ulang di Server (Aturan sama persis dengan Klien)
  const validasiRes = validasiPendaftaran(inputData);
  if (!validasiRes.valid || !validasiRes.normalizedData) {
    // Catat HANYA kode error tanpa data pribadi
    console.error("[api/daftar] Error: validasi");
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "VALIDASI",
        galat: validasiRes.errors,
      }),
      {
        status: 422,
        headers: SECURITY_HEADERS,
      }
    );
  }

  const normalized = validasiRes.normalizedData;

  // 8.5 Cek Jendela Pendaftaran dari D1
  const db = (env as any)?.DB || (await getDb());
  const pengaturan = await getPengaturanPendaftaran(db);
  const jendelaCheck = isJendelaPendaftaranBuka(pengaturan);

  if (!jendelaCheck.buka) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "DITUTUP",
        pesan: jendelaCheck.alasan,
      }),
      {
        status: 403,
        headers: SECURITY_HEADERS,
      }
    );
  }

  // 9. Pemeriksaan Konfigurasi Server
  if (!config.apiKey || !config.penerima) {
    console.error("[api/daftar] Error: konfigurasi_belum_lengkap");
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "KONFIGURASI",
      }),
      {
        status: 500,
        headers: SECURITY_HEADERS,
      }
    );
  }

  // 10. Simpan Pendaftar ke Basis Data D1
  let dbOk = false;
  let pendaftarId: string | undefined = undefined;

  if (db) {
    const insertRes = await insertPendaftar(db, {
      namaAnak: normalized.namaAnak,
      tanggalLahir: normalized.tanggalLahir,
      jenjang: normalized.jenjang,
      namaOrtu: normalized.namaOrtu,
      whatsapp: normalized.whatsapp,
      email: normalized.email,
      catatan: normalized.catatan,
    });
    if (insertRes.ok && insertRes.id) {
      dbOk = true;
      pendaftarId = insertRes.id;
    } else {
      console.error("[api/daftar] Error: db_insert_gagal");
    }
  } else {
    console.error("[api/daftar] Error: db_tidak_tersedia");
  }

  // 11. Susun Konten Email (WITA)
  const waktuWita = formatWita(new Date());
  const { subject, text, html } = renderEmailContent(normalized, waktuWita);

  const resendPayload: Record<string, unknown> = {
    from: config.pengirim,
    to: [config.penerima],
    subject,
    text,
    html,
  };

  if (normalized.email) {
    resendPayload.reply_to = sanitizeHeader(normalized.email);
  }

  // 12. Pengiriman Arsip ke Resend REST API (Timeout 10 detik)
  let emailOk = false;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const resendRes = await fetch(config.apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "paud-sinar-kasih-web",
      },
      body: JSON.stringify(resendPayload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (resendRes.ok) {
      emailOk = true;
    } else {
      if (resendRes.status === 403) console.error("[api/daftar] Error: resend_403");
      else if (resendRes.status === 429) console.error("[api/daftar] Error: resend_429");
      else if (resendRes.status >= 500) console.error("[api/daftar] Error: resend_500");
      else console.error("[api/daftar] Error: resend_gagal");
    }
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === "AbortError") {
      console.error("[api/daftar] Error: resend_timeout");
    } else {
      console.error("[api/daftar] Error: resend_network_error");
    }
  }

  // 13. Penentuan Status Akhir Respons:
  // (a) DB dan email berhasil: 200, tandai email_terkirim = 1
  if (dbOk && emailOk) {
    if (pendaftarId && db) {
      await markPendaftarEmailSent(db, pendaftarId);
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // (b) DB berhasil, email gagal: 200 (email_terkirim = 0, pengunjung tidak melihat galat)
  if (dbOk && !emailOk) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // (c) DB gagal, email berhasil: 200 (arsip email ada tanpa simpan D1)
  if (!dbOk && emailOk) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // (d) Keduanya gagal: 502 {"kode": "GAGAL_KIRIM"}
  return new Response(
    JSON.stringify({
      ok: false,
      kode: "GAGAL_KIRIM",
    }),
    {
      status: 502,
      headers: SECURITY_HEADERS,
    }
  );
}
