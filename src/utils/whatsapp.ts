import fs from "node:fs";
import path from "node:path";

/**
 * Nomor resmi Kepala Sekolah PAUD Sinar Kasih (Ibu Renier More Lenda, S.Pd.).
 * Teks tampilan selalu menggunakan nomor resmi ini.
 */
export const WHATSAPP_DISPLAY_NUMBER = "0813-3854-7525";
export const WHATSAPP_DEFAULT_TARGET = "6281338547525";
export const WHATSAPP_DEFAULT_MESSAGE = "Halo PAUD Sinar Kasih, saya ingin bertanya informasi sekolah.";

function readEnvFromFile(fileName: string, targetKey: string = "WHATSAPP_TUJUAN_SEMENTARA"): string | undefined {
  try {
    if (typeof process === "undefined" || !process.cwd) return undefined;
    const filePath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) return undefined;
    const content = fs.readFileSync(filePath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.replace(/^\uFEFF/, "").trim();
      if (!line || line.startsWith("#")) continue;
      const eqIdx = line.indexOf("=");
      if (eqIdx > 0) {
        const key = line.slice(0, eqIdx).trim();
        const val = line.slice(eqIdx + 1).trim();
        if (key === targetKey) return val;
      }
    }
  } catch {}
  return undefined;
}

function resolveTemporaryWhatsAppEnv(): string | undefined {
  // Prioritaskan runtime env Cloudflare Workers jika tersedia
  const cfEnv = (globalThis as any).__CF_ENV__;
  if (cfEnv && typeof cfEnv.WHATSAPP_TUJUAN_SEMENTARA === "string") {
    const val = cfEnv.WHATSAPP_TUJUAN_SEMENTARA.trim();
    if (val.length > 0) return val;
  }

  const getVal = (source: Record<string, unknown> | undefined): string | undefined => {
    if (!source) return undefined;
    if (typeof source.WHATSAPP_TUJUAN_SEMENTARA === "string") return source.WHATSAPP_TUJUAN_SEMENTARA;
    if (typeof source["\uFEFFWHATSAPP_TUJUAN_SEMENTARA"] === "string") {
      return source["\uFEFFWHATSAPP_TUJUAN_SEMENTARA"] as string;
    }
    for (const key of Object.keys(source)) {
      if (key.replace(/^\uFEFF/, "").trim() === "WHATSAPP_TUJUAN_SEMENTARA") {
        return typeof source[key] === "string" ? (source[key] as string) : String(source[key]);
      }
    }
    return undefined;
  };

  const metaVal = typeof import.meta !== "undefined" && import.meta.env ? (import.meta.env.WHATSAPP_TUJUAN_SEMENTARA as string | undefined) : undefined;
  const procVal = typeof process !== "undefined" ? getVal(process.env as Record<string, unknown>) : undefined;
  const fileVal = readEnvFromFile(".env") || readEnvFromFile(".dev.vars");

  const val = (metaVal || procVal || fileVal || "").trim();
  return val.length > 0 ? val : undefined;
}

/**
 * Mengembalikan status apakah variabel tujuan sementara aktif.
 */
export function isWhatsAppTemporaryActive(): boolean {
  const temp = resolveTemporaryWhatsAppEnv();
  return Boolean(temp && /^62\d+$/.test(temp));
}

/**
 * Mengembalikan nomor tampilan WhatsApp (selalu nomor resmi kepala sekolah).
 */
export function getWhatsAppDisplayNumber(): string {
  return WHATSAPP_DISPLAY_NUMBER;
}

/**
 * Mengembalikan nomor tujuan wa.me:
 * Jika WHATSAPP_TUJUAN_SEMENTARA diisi dengan format 62..., arahkan ke nomor tersebut.
 * Jika tidak, arahkan ke nomor resmi kepala sekolah (6281338547525).
 */
export function getWhatsAppTargetNumber(): string {
  const temp = resolveTemporaryWhatsAppEnv();
  if (temp && /^62\d+$/.test(temp)) {
    return temp;
  }
  return WHATSAPP_DEFAULT_TARGET;
}

/**
 * Membentuk satu tautan wa.me standar untuk seluruh komponen dan halaman situs.
 */
export function getWhatsAppLink(customText: string = WHATSAPP_DEFAULT_MESSAGE): string {
  const target = getWhatsAppTargetNumber();
  const encodedText = encodeURIComponent(customText);
  return `https://wa.me/${target}${encodedText ? `?text=${encodedText}` : ""}`;
}
