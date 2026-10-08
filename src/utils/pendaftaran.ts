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

  const metaVal = typeof import.meta !== "undefined" ? getVal(import.meta.env as Record<string, unknown>) : undefined;
  const procVal = typeof process !== "undefined" ? getVal(process.env as Record<string, unknown>) : undefined;
  const fileVal = readEnvFromFile(".env", "PENDAFTARAN_AKTIF") || readEnvFromFile(".dev.vars", "PENDAFTARAN_AKTIF");

  const val = (metaVal || procVal || fileVal || "").trim();
  return val === "true";
}

/**
 * Helper untuk memeriksa apakah formulir pendaftaran berjalan dalam MODE_DEMO.
 * Variabel MODE_DEMO bernilai "true" atau "false".
 * Jika "true", tampilkan peringatan demo uji coba pada formulir dan panel sukses.
 */
export function isModeDemo(): boolean {
  const getVal = (source: Record<string, unknown> | undefined): string | undefined => {
    if (!source) return undefined;
    if (typeof source.MODE_DEMO === "string") return source.MODE_DEMO;
    if (typeof source["\uFEFFMODE_DEMO"] === "string") return source["\uFEFFMODE_DEMO"] as string;
    for (const key of Object.keys(source)) {
      if (key.replace(/^\uFEFF/, "").trim() === "MODE_DEMO") {
        return typeof source[key] === "string" ? (source[key] as string) : String(source[key]);
      }
    }
    return undefined;
  };

  const metaVal = typeof import.meta !== "undefined" ? getVal(import.meta.env as Record<string, unknown>) : undefined;
  const procVal = typeof process !== "undefined" ? getVal(process.env as Record<string, unknown>) : undefined;
  const fileVal = readEnvFromFile(".env", "MODE_DEMO") || readEnvFromFile(".dev.vars", "MODE_DEMO");

  const val = (metaVal || procVal || fileVal || "").trim();
  return val === "true";
}
