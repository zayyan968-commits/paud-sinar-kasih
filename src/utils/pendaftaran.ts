import fs from "node:fs";
import path from "node:path";

function readEnvFromFile(fileName: string, targetKey: string = "PENDAFTARAN_AKTIF"): string | undefined {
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

/**
 * Helper untuk memeriksa status gerbang pendaftaran murid & kebijakan privasi.
 * Variabel PENDAFTARAN_AKTIF bernilai "true" atau "false".
 * Jika tidak diatur, dianggap "false".
 */
export function isPendaftaranAktif(): boolean {
  // Prioritaskan runtime env Cloudflare Workers jika tersedia
  const cfEnv = (globalThis as any).__CF_ENV__;
  if (cfEnv && typeof cfEnv.PENDAFTARAN_AKTIF === "string") {
    return cfEnv.PENDAFTARAN_AKTIF.trim() === "true";
  }

  const getVal = (source: Record<string, unknown> | undefined): string | undefined => {
    if (!source) return undefined;
    if (typeof source.PENDAFTARAN_AKTIF === "string") return source.PENDAFTARAN_AKTIF;
    if (typeof source["\uFEFFPENDAFTARAN_AKTIF"] === "string") return source["\uFEFFPENDAFTARAN_AKTIF"] as string;
    for (const key of Object.keys(source)) {
      if (key.replace(/^\uFEFF/, "").trim() === "PENDAFTARAN_AKTIF") {
        return typeof source[key] === "string" ? (source[key] as string) : String(source[key]);
      }
    }
    return undefined;
  };

  const metaVal = typeof import.meta !== "undefined" && import.meta.env ? (import.meta.env.PENDAFTARAN_AKTIF as string | undefined) : undefined;
  const procVal = typeof process !== "undefined" ? getVal(process.env as Record<string, unknown>) : undefined;
  const fileVal = readEnvFromFile(".env", "PENDAFTARAN_AKTIF") || readEnvFromFile(".dev.vars", "PENDAFTARAN_AKTIF");

  const val = (metaVal || procVal || fileVal || "").trim();
  return val === "true";
}
