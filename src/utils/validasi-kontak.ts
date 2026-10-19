/**
 * Modul Validasi Formulir Kontak (Single Source of Truth untuk Klien & Server).
 * Digunakan bersama oleh halaman /kontak dan endpoint POST /api/kontak.
 */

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
  dibuka?: number;
  situs_web?: string;
}

export interface ValidasiKontakResult {
  valid: boolean;
  errors: Record<string, string>;
  normalizedData?: KontakNormalized;
}

export function validasiNama(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return "Nama lengkap wajib diisi.";
  if (str.length < 2) return "Nama terlalu pendek (minimal 2 karakter).";
  if (str.length > 100) return "Nama maksimal 100 karakter.";
  const regex = /^[\p{L}\s.'-]+$/u;
  if (!regex.test(str)) return "Nama hanya boleh memuat huruf dan tanda baca umum.";
  return null;
}

export function validasiKontakPengirim(val: unknown): {
  error: string | null;
  emailReplyTo?: string;
  normalized: string;
} {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) {
    return { error: "Nomor WhatsApp atau alamat email wajib diisi.", normalized: "" };
  }
  if (str.length < 5) {
    return { error: "Informasi kontak minimal 5 karakter.", normalized: str };
  }
  if (str.length > 100) {
    return { error: "Informasi kontak maksimal 100 karakter.", normalized: str };
  }

  // Jika input memuat tanda @, validasi sebagai alamat email
  if (str.includes("@")) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (emailRegex.test(str)) {
      return { error: null, emailReplyTo: str.toLowerCase(), normalized: str };
    }
    return { error: "Format alamat email tidak valid.", normalized: str };
  }

  // Jika bukan email, validasi sebagai format nomor telepon/WhatsApp
  const cleaned = str.replace(/[\s-]/g, "");
  if (/^\+?\d{8,16}$/.test(cleaned)) {
    return { error: null, normalized: cleaned };
  }

  return {
    error: "Masukkan nomor WhatsApp yang valid atau alamat email yang benar.",
    normalized: str,
  };
}

export function validasiPesan(val: unknown): string | null {
  const str = typeof val === "string" ? val.trim() : "";
  if (!str) return "Pesan atau pertanyaan wajib diisi.";
  if (str.length < 5) return "Pesan minimal 5 karakter.";
  if (str.length > 2000) return "Pesan maksimal 2000 karakter.";
  return null;
}

/**
 * Validasi utama input formulir kontak.
 */
export function validasiKontak(data: KontakInput): ValidasiKontakResult {
  const errors: Record<string, string> = {};

  const errNama = validasiNama(data.nama);
  if (errNama) errors.nama = errNama;

  const kontakRes = validasiKontakPengirim(data.kontak);
  if (kontakRes.error) errors.kontak = kontakRes.error;

  const errPesan = validasiPesan(data.pesan);
  if (errPesan) errors.pesan = errPesan;

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    normalizedData: {
      nama: (data.nama as string).trim(),
      kontak: kontakRes.normalized,
      pesan: (data.pesan as string).trim(),
      emailReplyTo: kontakRes.emailReplyTo,
      dibuka:
        typeof data.dibuka === "number" || typeof data.dibuka === "string"
          ? Number(data.dibuka)
          : undefined,
      situs_web:
        typeof data.situs_web === "string" ? data.situs_web.trim() : undefined,
    },
  };
}
