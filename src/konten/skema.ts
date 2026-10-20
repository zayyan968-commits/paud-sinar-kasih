/**
 * src/konten/skema.ts
 * Satu-satunya sumber kebenaran (Single Source of Truth) untuk jenis konten dan kolomnya:
 * - Tipe data
 * - Status wajib atau opsional
 * - Batasan panjang maksimum
 * - Validasi tautan wajib diawali https://
 */

export interface Gambar {
  sumber: "berkas";
  path: string;
}

export interface ProfilSekolah {
  namaResmi: string; // wajib, maks 100 karakter
  namaSekolah?: string; // nama populer tampilan
  naungan: string; // wajib, maks 100 karakter
  tautanNaungan?: string; // opsional, jika terisi wajib https://
  npsn: string; // wajib, 8 digit
  tautanDapodik?: string; // opsional, jika terisi wajib https://
  akreditasi: string; // wajib, maks 10 karakter
  tahunAkreditasi: string; // wajib, 4 digit
  tautanAkreditasi?: string; // opsional, jika terisi wajib https://
  tahunBerdiri: string; // wajib, 4 digit
  moto: string; // wajib, maks 200 karakter
  ayat: {
    rujukan: string; // wajib, maks 50 karakter
    teks: string; // wajib, maks 500 karakter
  };
  sejarah: string[]; // daftar paragraf sejarah (minimal 1)
  sejarahPembuka?: string;
  sejarahLanjutan?: string;
  logo: Gambar; // wajib
  logoAlt?: string;
  kepalaSekolah: {
    nama: string; // wajib, maks 100 karakter
    foto: Gambar; // wajib
  };
  sambutan: {
    isi: string; // wajib, maks 1000 karakter
    nama: string; // wajib, maks 100 karakter
    foto: Gambar; // wajib
    status?: string;
  };
  fotoSekolah?: Gambar | null;
  fotoSekolahAlt?: string;
  deskripsiSingkat?: string;
}

export interface Kontak {
  whatsapp: string; // wajib, format nomor telepon
  whatsappLink?: string; // tautan wa.me
  email: string; // wajib, format email
  telepon?: string; // opsional
  alamat: {
    jalan: string; // wajib
    kelurahan: string; // wajib
    kecamatan: string; // wajib
    kota: string; // wajib
    provinsi: string; // wajib
    kodePos: string; // wajib
  };
  tautanPeta: string; // wajib, https://
  embedPeta?: string; // opsional, https://
  jamLayanan?: string[]; // opsional
  sosialMedia: Array<{
    nama: string;
    url: string; // wajib https://
  }>;
}

export interface VisiMisi {
  visi: string; // wajib, maks 500 karakter
  misi: string[]; // daftar teks, wajib, 1-15 butir
  tujuan: string[]; // daftar teks, opsional (tidak ditampilkan bila kosong)
}

export interface Keunggulan {
  id?: number | string;
  judul: string; // wajib, maks 100 karakter
  deskripsi: string; // wajib, maks 500 karakter
  urutan: number; // wajib
}

export interface KelompokBelajar {
  id?: string;
  nama: string; // wajib
  rentangUsia: string; // wajib
  jadwal: string; // wajib
  fokus?: string[]; // opsional
}

export interface ProgramBelajar {
  kelompok: KelompokBelajar[];
}

export interface ProgramKegiatan {
  id?: string;
  nama: string; // wajib, maks 100 karakter
  jenis: "rutin" | "tahunan"; // wajib
  urutan: number; // wajib
}

export interface GuruStaf {
  id?: number | string;
  nama: string; // wajib, maks 100 karakter
  jabatan: string; // wajib, maks 100 karakter
  pendidikan?: string; // opsional
  foto: Gambar; // wajib
  sosialMedia: Array<{
    platform: string;
    url: string; // wajib https://
  }>;
  urutan: number; // wajib
  tampilkan: boolean; // wajib
}

export interface FotoKegiatan {
  gambar: Gambar;
  keterangan: string; // wajib
  alt?: string;
}

export interface Kegiatan {
  slug: string; // wajib, format slug
  judul: string; // wajib, maks 150 karakter
  kategoriProgram?: string; // menunjuk satu programKegiatan, boleh kosong
  ringkasan?: string; // opsional, maks 300 karakter
  deskripsi?: string; // opsional, teks kegiatan
  tanggal?: string; // opsional, HANYA jika ada data resmi
  lokasi?: string; // opsional, HANYA jika ada data resmi
  foto: FotoKegiatan[]; // daftar gambar & keterangan
  tampilkan: boolean; // wajib
}

export interface Fasilitas {
  id?: number | string;
  nama: string; // wajib, maks 100 karakter
  keterangan?: string; // opsional
  isi?: string[]; // daftar teks pendek, opsional
  foto?: Array<{
    gambar: Gambar;
    keterangan: string;
  }>;
  urutan: number; // wajib
  tampilkan: boolean; // wajib
}

/**
 * Validasi tautan wajib diawali https://
 */
export function isHttpsUrl(url: unknown): boolean {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed === "") return true; // boleh kosong jika opsional
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validasi objek Gambar statis
 */
export function isGambarValid(g: unknown): g is Gambar {
  if (!g || typeof g !== "object") return false;
  const obj = g as Record<string, unknown>;
  return obj.sumber === "berkas" && typeof obj.path === "string" && obj.path.length > 0;
}
