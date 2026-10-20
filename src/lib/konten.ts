/**
 * src/lib/konten.ts
 * Lapisan akses data (Data Access Layer) bertipe untuk konten website.
 * Semua halaman dan komponen HANYA memanggil fungsi-fungsi ini.
 * Saat ini membaca file data JSON lokal, dan siap beralih ke Cloudflare D1 nantinya.
 */

import type {
  ProfilSekolah,
  Kontak,
  VisiMisi,
  Keunggulan,
  ProgramBelajar,
  ProgramKegiatan,
  GuruStaf,
  Kegiatan,
  Fasilitas,
  KelompokBelajar,
} from "../konten/skema";

import rawSekolah from "../data/dummy-sekolah.json";
import rawKontak from "../data/dummy-kontak.json";
import rawVisiMisi from "../data/dummy-visi-misi.json";
import rawProgram from "../data/dummy-program.json";
import rawGuru from "../data/dummy-guru.json";
import rawKegiatan from "../data/dummy-kegiatan.json";
import rawFasilitas from "../data/dummy-fasilitas.json";
import rawKeunggulan from "../data/dummy-keunggulan.json";
import rawPendaftaran from "../data/dummy-pendaftaran.json";

/**
 * Mengambil profil identitas resmi sekolah (tunggal)
 */
export async function getProfil(): Promise<ProfilSekolah> {
  const p = rawSekolah;
  return {
    namaResmi: p.namaResmi || "PAUD SINAR KASIH",
    namaSekolah: p.namaSekolah || "PAUD Sinar Kasih",
    naungan: p.naungan || "",
    tautanNaungan: p.tautanNaungan || "",
    npsn: p.npsn || "",
    tautanDapodik: p.tautanDapodik || "",
    akreditasi: p.akreditasi || "",
    tahunAkreditasi: p.tahunAkreditasi || "",
    tautanAkreditasi: p.tautanAkreditasi || "",
    tahunBerdiri: p.tahunBerdiri || "",
    moto: p.moto || "",
    ayat: {
      rujukan: p.ayat?.rujukan || "",
      teks: p.ayat?.teks || "",
    },
    sejarah: Array.isArray(p.sejarah) ? p.sejarah : [String(p.sejarah || "")],
    sejarahPembuka: p.sejarahPembuka || "",
    sejarahLanjutan: p.sejarahLanjutan || "",
    logo: p.logo || { sumber: "berkas", path: "/images/logo-paud.png" },
    logoAlt: p.logoAlt || "Logo Resmi PAUD Sinar Kasih",
    kepalaSekolah: p.kepalaSekolah || {
      nama: "",
      foto: { sumber: "berkas", path: "/placeholders/placeholder-kepala-sekolah.svg" },
    },
    sambutan: p.sambutan || {
      isi: "",
      nama: "",
      foto: { sumber: "berkas", path: "/placeholders/placeholder-kepala-sekolah.svg" },
    },
    fotoSekolah: p.fotoSekolah || null,
    fotoSekolahAlt: p.fotoSekolahAlt || "",
    deskripsiSingkat: p.deskripsiSingkat || "",
  };
}

/**
 * Mengambil informasi kontak dan lokasi sekolah (tunggal)
 */
export async function getKontak(): Promise<Kontak> {
  const k = rawKontak;
  return {
    whatsapp: k.whatsapp || "",
    whatsappLink: k.whatsappLink || "",
    email: k.email || "",
    telepon: k.telepon || "",
    alamat: {
      jalan: k.alamat?.jalan || "",
      kelurahan: k.alamat?.kelurahan || "",
      kecamatan: k.alamat?.kecamatan || "",
      kota: k.alamat?.kota || "",
      provinsi: k.alamat?.provinsi || "",
      kodePos: k.alamat?.kodePos || "",
    },
    tautanPeta: k.tautanPeta || "",
    embedPeta: k.embedPeta || "",
    jamLayanan: Array.isArray(k.jamLayanan) ? k.jamLayanan : [],
    sosialMedia: Array.isArray(k.sosialMedia) ? k.sosialMedia : [],
  };
}

/**
 * Mengambil visi, misi, dan tujuan sekolah (tunggal)
 */
export async function getVisiMisi(): Promise<VisiMisi> {
  const v = rawVisiMisi;
  return {
    visi: v.visi || "",
    misi: Array.isArray(v.misi) ? v.misi : [],
    tujuan: Array.isArray(v.tujuan) ? v.tujuan : [],
  };
}

/**
 * Mengambil daftar butir keunggulan sekolah (daftar berurutan)
 */
export async function getKeunggulan(): Promise<Keunggulan[]> {
  const list = (rawKeunggulan as { keunggulan: Keunggulan[] }).keunggulan || [];
  return [...list].sort((a, b) => a.urutan - b.urutan);
}

/**
 * Mengambil struktur program belajar kelompok (tunggal)
 */
export async function getProgramBelajar(): Promise<ProgramBelajar> {
  const list = (rawProgram as { kelompok?: KelompokBelajar[] }).kelompok || [];
  return {
    kelompok: list,
  };
}

/**
 * Mengambil daftar koleksi butir program kegiatan (rutin & tahunan)
 */
export async function getProgramKegiatan(): Promise<ProgramKegiatan[]> {
  const list = (rawProgram as { kegiatan?: ProgramKegiatan[] }).kegiatan || [];
  return [...list].sort((a, b) => a.urutan - b.urutan);
}

/**
 * Helper terpadu program belajar dan kegiatan untuk kemudahan komponen
 */
export async function getProgram(): Promise<{
  kelompok: KelompokBelajar[];
  kegiatanRutin: ProgramKegiatan[];
  kegiatanTahunan: ProgramKegiatan[];
  semuaKegiatan: ProgramKegiatan[];
}> {
  const programBelajar = await getProgramBelajar();
  const semua = await getProgramKegiatan();
  return {
    kelompok: programBelajar.kelompok,
    kegiatanRutin: semua.filter((k) => k.jenis === "rutin"),
    kegiatanTahunan: semua.filter((k) => k.jenis === "tahunan"),
    semuaKegiatan: semua,
  };
}

/**
 * Mengambil daftar pendidik & staf sekolah yang aktif ditampilkan
 */
export async function getGuru(): Promise<GuruStaf[]> {
  const list = (rawGuru as { guruStaf?: GuruStaf[] }).guruStaf || [];
  return [...list]
    .filter((g) => g.tampilkan)
    .sort((a, b) => a.urutan - b.urutan);
}

/**
 * Mengambil seluruh dokumentasi kegiatan sekolah yang aktif ditampilkan
 */
export async function getKegiatan(): Promise<Kegiatan[]> {
  const list = (rawKegiatan as { kegiatan?: Kegiatan[] }).kegiatan || [];
  return list.filter((item) => item.tampilkan && item.foto && item.foto.length > 0);
}

/**
 * Mengambil satu kegiatan terdokumentasi berdasarkan slug
 */
export async function getKegiatanBySlug(slug: string): Promise<Kegiatan | undefined> {
  const all = await getKegiatan();
  return all.find((k) => k.slug === slug);
}

/**
 * Mengambil daftar fasilitas sekolah yang aktif ditampilkan
 */
export async function getFasilitas(): Promise<Fasilitas[]> {
  const list = (rawFasilitas as { fasilitas?: Fasilitas[] }).fasilitas || [];
  return [...list]
    .filter((f) => f.tampilkan)
    .sort((a, b) => a.urutan - b.urutan);
}

export const rawPendaftaranData = rawPendaftaran;

/**
 * Mengambil data konfigurasi formulir pendaftaran murid
 */
export async function getPendaftaran(): Promise<typeof rawPendaftaran> {
  return rawPendaftaran;
}
