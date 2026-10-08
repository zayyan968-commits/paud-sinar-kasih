import dummyPendaftaran from "../data/dummy-pendaftaran.json" with { type: "json" };
import dummyProgram from "../data/dummy-program.json" with { type: "json" };

const { pesanError, kolom } = dummyPendaftaran.halamanDaftar;

export const DAFTAR_JENJANG_VALID: readonly string[] = Object.freeze([
  ...dummyProgram.kelompokBelajar.map((item) => item.nama),
  kolom.jenjang.opsiTanya,
]);

export interface PendaftaranDataInput {
  namaAnak?: unknown;
  tanggalLahir?: unknown;
  jenjang?: unknown;
  namaOrtu?: unknown;
  whatsapp?: unknown;
  email?: unknown;
  catatan?: unknown;
  persetujuan?: unknown;
  situs_web?: unknown;
  dibuka?: unknown;
  [key: string]: unknown;
}

export interface PendaftaranDataNormalized {
  namaAnak: string;
  tanggalLahir: string;
  jenjang: string;
  namaOrtu: string;
  whatsapp: string; // Selalu diawali 62
  email?: string;
  catatan?: string;
  persetujuan: boolean;
  dibuka?: number;
  situs_web?: string;
}

export interface ValidasiResult {
  valid: boolean;
  errors: Record<string, string>;
  normalizedData?: PendaftaranDataNormalized;
}

export function normalisasiWhatsApp(raw: string): string {
  let cleaned = raw.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+62")) {
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith("08")) {
    cleaned = "62" + cleaned.slice(1);
  }
  return cleaned;
}

export function validasiNamaAnak(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return pesanError.namaAnakKosong;
  if (str.length > 80) return pesanError.namaAnakInvalid;
  const regex = /^[\p{L}\s.'-]+$/u;
  if (!regex.test(str)) return pesanError.namaAnakInvalid;
  return null;
}

export function validasiTanggalLahir(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return pesanError.tanggalLahirKosong;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return pesanError.tanggalLahirKosong;

  const date = new Date(`${str}T00:00:00`);
  if (isNaN(date.getTime())) return pesanError.tanggalLahirKosong;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date > today) return pesanError.tanggalLahirMasaDepan;

  const tenYearsAgo = new Date(now.getFullYear() - 10, now.getMonth(), now.getDate());
  if (date < tenYearsAgo) return pesanError.tanggalLahirTerlaluLama;

  return null;
}

export function validasiJenjang(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return pesanError.jenjangKosong;
  if (!DAFTAR_JENJANG_VALID.includes(str)) return pesanError.jenjangKosong;
  return null;
}

export function validasiNamaOrtu(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return pesanError.namaOrtuKosong;
  return null;
}

export function validasiWhatsApp(val: unknown): { error: string | null; normalized: string } {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) {
    return { error: pesanError.whatsappKosong, normalized: "" };
  }

  const cleaned = normalisasiWhatsApp(str);
  if (!cleaned.startsWith("628")) {
    return { error: pesanError.whatsappInvalid, normalized: cleaned };
  }

  if (!/^628\d+$/.test(cleaned) || cleaned.length < 11 || cleaned.length > 14) {
    return { error: pesanError.whatsappInvalid, normalized: cleaned };
  }

  return { error: null, normalized: cleaned };
}

export function validasiEmail(val: unknown): string | null {
  if (val === undefined || val === null || val === "") return null; // Opsional
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return null; // Opsional
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!regex.test(str)) return pesanError.emailInvalid;
  return null;
}

export function validasiCatatan(val: unknown): string | null {
  if (val === undefined || val === null) return null; // Opsional
  const str = typeof val === "string" ? val : "";
  if (str.length > 500) return pesanError.catatanTerlaluPanjang;
  return null;
}

export function validasiPersetujuan(val: unknown): string | null {
  const isChecked = val === true || val === "true" || val === "on" || val === 1;
  if (!isChecked) return pesanError.persetujuanBelumDicentang;
  return null;
}

/**
 * Validasi utama pendaftaran (Single Source of Truth untuk Klien & Server).
 */
export function validasiPendaftaran(input: PendaftaranDataInput): ValidasiResult {
  const errors: Record<string, string> = {};

  const errNamaAnak = validasiNamaAnak(input.namaAnak);
  if (errNamaAnak) errors.namaAnak = errNamaAnak;

  const errTanggalLahir = validasiTanggalLahir(input.tanggalLahir);
  if (errTanggalLahir) errors.tanggalLahir = errTanggalLahir;

  const errJenjang = validasiJenjang(input.jenjang);
  if (errJenjang) errors.jenjang = errJenjang;

  const errNamaOrtu = validasiNamaOrtu(input.namaOrtu);
  if (errNamaOrtu) errors.namaOrtu = errNamaOrtu;

  const waRes = validasiWhatsApp(input.whatsapp);
  if (waRes.error) errors.whatsapp = waRes.error;

  const errEmail = validasiEmail(input.email);
  if (errEmail) errors.email = errEmail;

  const errCatatan = validasiCatatan(input.catatan);
  if (errCatatan) errors.catatan = errCatatan;

  const errPersetujuan = validasiPersetujuan(input.persetujuan);
  if (errPersetujuan) errors.persetujuan = errPersetujuan;

  const valid = Object.keys(errors).length === 0;

  if (!valid) {
    return { valid: false, errors };
  }

  const normalizedData: PendaftaranDataNormalized = {
    namaAnak: (input.namaAnak as string).trim(),
    tanggalLahir: (input.tanggalLahir as string).trim(),
    jenjang: (input.jenjang as string).trim(),
    namaOrtu: (input.namaOrtu as string).trim(),
    whatsapp: waRes.normalized,
    email: typeof input.email === "string" && input.email.trim() ? input.email.trim() : undefined,
    catatan: typeof input.catatan === "string" && input.catatan.trim() ? input.catatan.trim() : undefined,
    persetujuan: true,
    dibuka: typeof input.dibuka === "number" || typeof input.dibuka === "string" ? Number(input.dibuka) : undefined,
    situs_web: typeof input.situs_web === "string" ? input.situs_web.trim() : undefined,
  };

  return {
    valid: true,
    errors: {},
    normalizedData,
  };
}
