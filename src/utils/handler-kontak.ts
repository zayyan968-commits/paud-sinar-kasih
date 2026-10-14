/**
 * Handler Backend untuk Endpoint POST /api/kontak
 * Memproses pengiriman pesan/pertanyaan dari halaman /kontak ke Resend REST API.
 * Mendukung Cloudflare Pages Functions dan emulator lokal Vite Dev Server.
 */

const SECURITY_HEADERS = {
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

export interface HandlerEnv {
  EMAIL_PENERIMA?: string;
  EMAIL_PENGIRIM?: string;
  EMAIL_API_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_API_URL?: string;
  [key: string]: unknown;
}

export interface KontakInput {
  nama?: unknown;
  kontak?: unknown;
  pesan?: unknown;
  situs_web?: unknown;
  dibuka?: unknown;
  [key: string]: unknown;
}

export interface KontakNormalized {
  nama: string;
  kontak: string;
  pesan: string;
  emailReplyTo?: string;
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

  const penerima = getVal("EMAIL_PENERIMA");
  const pengirim = getVal("EMAIL_PENGIRIM") || "onboarding@resend.dev";
  const apiKey = getVal("EMAIL_API_KEY") || getVal("RESEND_API_KEY");
  const apiUrl = getVal("EMAIL_API_URL") || "https://api.resend.com/emails";

  return {
    penerima,
    pengirim,
    apiKey,
    apiUrl,
  };
}

export function validasiKontak(data: KontakInput): {
  valid: boolean;
  errors: Record<string, string>;
  normalizedData?: KontakNormalized;
} {
  const errors: Record<string, string> = {};

  // Validasi Nama
  const namaStr = typeof data.nama === "string" ? data.nama.trim() : "";
  if (!namaStr) {
    errors.nama = "Nama lengkap wajib diisi.";
  } else if (namaStr.length < 2) {
    errors.nama = "Nama terlalu pendek (minimal 2 karakter).";
  } else if (namaStr.length > 100) {
    errors.nama = "Nama maksimal 100 karakter.";
  }

  // Validasi Kontak (WhatsApp / Email)
  const kontakStr = typeof data.kontak === "string" ? data.kontak.trim() : "";
  let emailReplyTo: string | undefined = undefined;
  if (!kontakStr) {
    errors.kontak = "Nomor WhatsApp atau alamat email wajib diisi.";
  } else if (kontakStr.length < 5) {
    errors.kontak = "Informasi kontak minimal 5 karakter.";
  } else if (kontakStr.length > 100) {
    errors.kontak = "Informasi kontak maksimal 100 karakter.";
  } else if (kontakStr.includes("@")) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (emailRegex.test(kontakStr)) {
      emailReplyTo = kontakStr;
    }
  }

  // Validasi Pesan
  const pesanStr = typeof data.pesan === "string" ? data.pesan.trim() : "";
  if (!pesanStr) {
    errors.pesan = "Pesan atau pertanyaan wajib diisi.";
  } else if (pesanStr.length < 2) {
    errors.pesan = "Pesan minimal 2 karakter.";
  } else if (pesanStr.length > 2000) {
    errors.pesan = "Pesan maksimal 2000 karakter.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    normalizedData: {
      nama: namaStr,
      kontak: kontakStr,
      pesan: pesanStr,
      emailReplyTo,
    },
  };
}

export function renderKontakEmail(
  data: KontakNormalized,
  waktuWita: string
): { subject: string; text: string; html: string } {
  const subject = `[Pesan Kontak] Pertanyaan dari ${sanitizeHeader(data.nama)}`;

  const text = [
    "PESAN & PERTANYAAN BARU - PAUD SINAR KASIH",
    "===========================================",
    "",
    `Pengirim : ${data.nama}`,
    `Kontak   : ${data.kontak}`,
    `Waktu    : ${waktuWita}`,
    "",
    "ISI PESAN / PERTANYAAN:",
    "-------------------------------------------",
    data.pesan,
    "-------------------------------------------",
    "",
    "Pesan ini dikirimkan melalui formulir kontak website resmi PAUD Sinar Kasih.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="background-color: #fef3c7; border: 1px solid #fde68a; padding: 18px 20px; border-radius: 12px; margin-bottom: 24px;">
    <h2 style="margin: 0; color: #78350f; font-size: 20px; font-weight: 700;">Pesan Kontak Baru</h2>
    <p style="margin: 4px 0 0 0; color: #92400e; font-size: 14px;">PAUD Sinar Kasih Kupang</p>
  </div>

  <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 15px;">
    <tbody>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; width: 32%; color: #475569;">Nama Pengirim</td>
        <td style="padding: 10px 0; color: #0f172a; font-weight: 600;">${escapeHtml(data.nama)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Kontak Pengirim</td>
        <td style="padding: 10px 0; color: #0f172a;">${escapeHtml(data.kontak)}</td>
      </tr>
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 10px 0; font-weight: 600; color: #475569;">Waktu Kirim</td>
        <td style="padding: 10px 0; color: #64748b; font-size: 14px;">${escapeHtml(waktuWita)}</td>
      </tr>
      <tr>
        <td style="padding: 14px 0 6px 0; font-weight: 600; color: #475569; vertical-align: top;" colspan="2">
          Isi Pesan / Pertanyaan:
        </td>
      </tr>
      <tr>
        <td colspan="2" style="padding: 12px 16px; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; color: #0f172a; white-space: pre-wrap; font-size: 15px; line-height: 1.6;">${escapeHtml(data.pesan)}</td>
      </tr>
    </tbody>
  </table>

  <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; font-size: 13px; color: #94a3b8; text-align: center;">
    Dikirim melalui formulir kontak resmi website PAUD Sinar Kasih.
  </div>
</body>
</html>`;

  return { subject, text, html };
}

export async function handleKontakRequest(request: Request, env?: HandlerEnv): Promise<Response> {
  const config = resolveEnv(env);

  // 1. Metode HTTP: hanya POST
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, kode: "METODE_DITOLAK" }), {
      status: 405,
      headers: {
        ...SECURITY_HEADERS,
        Allow: "POST",
      },
    });
  }

  // 2. Periksa header Origin (CSRF protection)
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originUrl = new URL(origin);
      const reqUrl = new URL(request.url);
      const isSameHost = originUrl.host === reqUrl.host;
      const isLocal =
        originUrl.hostname === "localhost" ||
        originUrl.hostname === "127.0.0.1" ||
        originUrl.hostname.startsWith("192.168.") ||
        originUrl.hostname.startsWith("10.") ||
        originUrl.hostname.startsWith("172.");

      if (!isSameHost && !isLocal) {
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

  // 3. Content-Type: JSON atau Form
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

  // 4. Batas ukuran badan permintaan (8 KB)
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

  // 5. Parsing input data
  let inputData: KontakInput;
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

  // 6. Perlindungan Spam tanpa Basis Data (Honeypot & Waktu Isian)
  const honeypotVal = inputData.situs_web;
  if (typeof honeypotVal === "string" && honeypotVal.trim().length > 0) {
    // Spam bot terdeteksi: jawab 200 seolah sukses
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  const dibukaTimestamp = Number(inputData.dibuka);
  const now = Date.now();
  if (
    !dibukaTimestamp ||
    isNaN(dibukaTimestamp) ||
    now - dibukaTimestamp < 1500 ||
    now - dibukaTimestamp > 24 * 60 * 60 * 1000
  ) {
    // Dikirim terlalu cepat (< 1.5 detik) atau sesi basi (> 24 jam)
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: SECURITY_HEADERS,
    });
  }

  // 7. Validasi Input
  const validasiRes = validasiKontak(inputData);
  if (!validasiRes.valid || !validasiRes.normalizedData) {
    console.error("[api/kontak] Error: validasi");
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

  // 8. Pemeriksaan Konfigurasi Server (Resend API Key & Email Penerima)
  if (!config.apiKey || !config.penerima) {
    console.error("[api/kontak] Error: konfigurasi_belum_lengkap (EMAIL_API_KEY / EMAIL_PENERIMA belum terisi)");
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "KONFIGURASI",
        pesan: "Konfigurasi email server belum lengkap.",
      }),
      {
        status: 500,
        headers: SECURITY_HEADERS,
      }
    );
  }

  // 9. Susun Konten Email & Kirim via Resend REST API
  const waktuWita = formatWita(new Date());
  const { subject, text, html } = renderKontakEmail(normalized, waktuWita);

  const resendPayload: Record<string, unknown> = {
    from: config.pengirim,
    to: [config.penerima],
    subject,
    text,
    html,
  };

  if (normalized.emailReplyTo) {
    resendPayload.reply_to = sanitizeHeader(normalized.emailReplyTo);
  }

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
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: SECURITY_HEADERS,
      });
    }

    let errBody = "";
    try {
      errBody = await resendRes.text();
    } catch (_) {}
    console.error(`[api/kontak] Error Resend (status ${resendRes.status}): ${errBody}`);
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "GAGAL_KIRIM",
        status: resendRes.status,
      }),
      {
        status: 502,
        headers: SECURITY_HEADERS,
      }
    );
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const isTimeout = err instanceof Error && err.name === "AbortError";
    console.error(`[api/kontak] Error: ${isTimeout ? "resend_timeout" : "resend_network_error"}`);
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
}
