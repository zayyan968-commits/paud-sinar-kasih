/**
 * Helper untuk memeriksa status gerbang pendaftaran murid & kebijakan privasi.
 * Variabel PENDAFTARAN_AKTIF bernilai "true" atau "false".
 * Jika tidak diatur, dianggap "false".
 */
export function isPendaftaranAktif(): boolean {
  const envVal =
    (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.PENDAFTARAN_AKTIF) ||
    (typeof process !== "undefined" && process.env && process.env.PENDAFTARAN_AKTIF);
  return envVal === "true";
}
