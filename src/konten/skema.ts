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

export function validateProfilSekolah(data: unknown): ProfilSekolah | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.namaResmi !== "string" || d.namaResmi.trim().length === 0 || d.namaResmi.length > 100) return null;
  if (typeof d.naungan !== "string" || d.naungan.trim().length === 0 || d.naungan.length > 100) return null;
  if (d.tautanNaungan && !isHttpsUrl(d.tautanNaungan)) return null;
  if (typeof d.npsn !== "string" || d.npsn.length !== 8) return null;
  if (d.tautanDapodik && !isHttpsUrl(d.tautanDapodik)) return null;
  if (typeof d.akreditasi !== "string" || d.akreditasi.length > 10) return null;
  if (typeof d.tahunAkreditasi !== "string" || d.tahunAkreditasi.length !== 4) return null;
  if (d.tautanAkreditasi && !isHttpsUrl(d.tautanAkreditasi)) return null;
  if (typeof d.tahunBerdiri !== "string" || d.tahunBerdiri.length !== 4) return null;
  if (typeof d.moto !== "string" || d.moto.length > 200) return null;
  if (!d.ayat || typeof d.ayat !== "object") return null;
  if (typeof d.ayat.rujukan !== "string" || d.ayat.rujukan.length > 50) return null;
  if (typeof d.ayat.teks !== "string" || d.ayat.teks.length > 500) return null;
  if (!Array.isArray(d.sejarah) || d.sejarah.length === 0) return null;
  if (!isGambarValid(d.logo)) return null;
  if (!d.kepalaSekolah || typeof d.kepalaSekolah !== "object") return null;
  if (typeof d.kepalaSekolah.nama !== "string" || d.kepalaSekolah.nama.length > 100) return null;
  if (!isGambarValid(d.kepalaSekolah.foto)) return null;
  if (!d.sambutan || typeof d.sambutan !== "object") return null;
  if (typeof d.sambutan.isi !== "string" || d.sambutan.isi.length > 1000) return null;
  if (typeof d.sambutan.nama !== "string" || d.sambutan.nama.length > 100) return null;
  if (!isGambarValid(d.sambutan.foto)) return null;
  if (d.fotoSekolah && !isGambarValid(d.fotoSekolah)) return null;

  return {
    namaResmi: d.namaResmi,
    namaSekolah: typeof d.namaSekolah === "string" ? d.namaSekolah : d.namaResmi,
    naungan: d.naungan,
    tautanNaungan: d.tautanNaungan || "",
    npsn: d.npsn,
    tautanDapodik: d.tautanDapodik || "",
    akreditasi: d.akreditasi,
    tahunAkreditasi: d.tahunAkreditasi,
    tautanAkreditasi: d.tautanAkreditasi || "",
    tahunBerdiri: d.tahunBerdiri,
    moto: d.moto,
    ayat: {
      rujukan: d.ayat.rujukan,
      teks: d.ayat.teks,
    },
    sejarah: d.sejarah,
    sejarahPembuka: d.sejarahPembuka || "",
    sejarahLanjutan: d.sejarahLanjutan || "",
    logo: d.logo,
    logoAlt: d.logoAlt || "Logo PAUD Sinar Kasih",
    kepalaSekolah: {
      nama: d.kepalaSekolah.nama,
      foto: d.kepalaSekolah.foto,
    },
    sambutan: {
      isi: d.sambutan.isi,
      nama: d.sambutan.nama,
      foto: d.sambutan.foto,
      status: d.sambutan.status || "",
    },
    fotoSekolah: d.fotoSekolah || null,
    fotoSekolahAlt: d.fotoSekolahAlt || "",
    deskripsiSingkat: d.deskripsiSingkat || "",
  };
}

export function validateKontak(data: unknown): Kontak | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.whatsapp !== "string" || d.whatsapp.trim().length === 0) return null;
  if (d.whatsappLink && !isHttpsUrl(d.whatsappLink)) return null;
  if (typeof d.email !== "string" || !d.email.includes("@")) return null;
  if (!d.alamat || typeof d.alamat !== "object") return null;
  if (!d.alamat.jalan || !d.alamat.kelurahan || !d.alamat.kecamatan || !d.alamat.kota || !d.alamat.provinsi || !d.alamat.kodePos) return null;
  if (typeof d.tautanPeta !== "string" || !isHttpsUrl(d.tautanPeta)) return null;
  if (d.embedPeta && !isHttpsUrl(d.embedPeta)) return null;
  if (Array.isArray(d.sosialMedia)) {
    for (const sm of d.sosialMedia) {
      if (!sm || typeof sm !== "object" || !isHttpsUrl(sm.url)) return null;
    }
  }

  return {
    whatsapp: d.whatsapp,
    whatsappLink: d.whatsappLink || "",
    email: d.email,
    telepon: d.telepon || "",
    alamat: {
      jalan: d.alamat.jalan,
      kelurahan: d.alamat.kelurahan,
      kecamatan: d.alamat.kecamatan,
      kota: d.alamat.kota,
      provinsi: d.alamat.provinsi,
      kodePos: d.alamat.kodePos,
    },
    tautanPeta: d.tautanPeta,
    embedPeta: d.embedPeta || "",
    jamLayanan: Array.isArray(d.jamLayanan) ? d.jamLayanan : [],
    sosialMedia: Array.isArray(d.sosialMedia) ? d.sosialMedia : [],
  };
}

export function validateVisiMisi(data: unknown): VisiMisi | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.visi !== "string" || d.visi.trim().length === 0 || d.visi.length > 500) return null;
  if (!Array.isArray(d.misi) || d.misi.length === 0 || d.misi.length > 15) return null;
  for (const m of d.misi) {
    if (typeof m !== "string" || m.trim().length === 0 || m.length > 500) return null;
  }
  const tujuan = Array.isArray(d.tujuan) ? d.tujuan.filter((t: unknown) => typeof t === "string") : [];

  return {
    visi: d.visi,
    misi: d.misi,
    tujuan,
  };
}

export function validateKeunggulan(data: unknown): Keunggulan | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.judul !== "string" || d.judul.trim().length === 0 || d.judul.length > 100) return null;
  if (typeof d.deskripsi !== "string" || d.deskripsi.trim().length === 0 || d.deskripsi.length > 500) return null;
  const urutan = typeof d.urutan === "number" ? d.urutan : 0;

  return {
    id: d.id,
    judul: d.judul,
    deskripsi: d.deskripsi,
    urutan,
  };
}

export function validateProgramBelajar(data: unknown): ProgramBelajar | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  const rawList = Array.isArray(d.kelompok) ? d.kelompok : Array.isArray(d.kelompokBelajar) ? d.kelompokBelajar : null;
  if (!rawList) return null;

  const kelompok: KelompokBelajar[] = [];
  for (const k of rawList) {
    if (!k || typeof k !== "object") return null;
    if (typeof k.nama !== "string" || typeof k.rentangUsia !== "string" || typeof k.jadwal !== "string") return null;
    kelompok.push({
      id: k.id || "",
      nama: k.nama,
      rentangUsia: k.rentangUsia,
      jadwal: k.jadwal,
      fokus: Array.isArray(k.fokus) ? k.fokus : [],
    });
  }

  return { kelompok };
}

export function validateProgramKegiatan(data: unknown): ProgramKegiatan | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.nama !== "string" || d.nama.trim().length === 0 || d.nama.length > 100) return null;
  if (d.jenis !== "rutin" && d.jenis !== "tahunan") return null;
  const urutan = typeof d.urutan === "number" ? d.urutan : 0;

  return {
    id: d.id || "",
    nama: d.nama,
    jenis: d.jenis,
    urutan,
  };
}

export function validateGuruStaf(data: unknown): GuruStaf | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.nama !== "string" || d.nama.trim().length === 0 || d.nama.length > 100) return null;
  if (typeof d.jabatan !== "string" || d.jabatan.trim().length === 0 || d.jabatan.length > 100) return null;
  if (!isGambarValid(d.foto)) return null;
  if (Array.isArray(d.sosialMedia)) {
    for (const sm of d.sosialMedia) {
      if (!sm || typeof sm !== "object" || !isHttpsUrl(sm.url)) return null;
    }
  }

  return {
    id: d.id,
    nama: d.nama,
    jabatan: d.jabatan,
    pendidikan: typeof d.pendidikan === "string" ? d.pendidikan : "",
    foto: d.foto,
    sosialMedia: Array.isArray(d.sosialMedia) ? d.sosialMedia : [],
    urutan: typeof d.urutan === "number" ? d.urutan : 0,
    tampilkan: d.tampilkan !== false,
  };
}

export function validateKegiatan(data: unknown): Kegiatan | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.slug !== "string" || !/^[a-z0-9-]+$/.test(d.slug)) return null;
  if (typeof d.judul !== "string" || d.judul.trim().length === 0 || d.judul.length > 150) return null;
  if (d.ringkasan && (typeof d.ringkasan !== "string" || d.ringkasan.length > 300)) return null;
  if (!Array.isArray(d.foto) || d.foto.length === 0) return null;
  for (const f of d.foto) {
    if (!f || typeof f !== "object") return null;
    if (!isGambarValid(f.gambar)) return null;
    if (typeof f.keterangan !== "string") return null;
  }

  return {
    slug: d.slug,
    judul: d.judul,
    kategoriProgram: typeof d.kategoriProgram === "string" ? d.kategoriProgram : "",
    ringkasan: typeof d.ringkasan === "string" ? d.ringkasan : "",
    deskripsi: typeof d.deskripsi === "string" ? d.deskripsi : "",
    tanggal: typeof d.tanggal === "string" ? d.tanggal : "",
    lokasi: typeof d.lokasi === "string" ? d.lokasi : "",
    foto: d.foto,
    tampilkan: d.tampilkan !== false,
  };
}

export function validateFasilitas(data: unknown): Fasilitas | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, any>;
  if (typeof d.nama !== "string" || d.nama.trim().length === 0 || d.nama.length > 100) return null;
  const urutan = typeof d.urutan === "number" ? d.urutan : 0;

  return {
    id: d.id,
    nama: d.nama,
    keterangan: typeof d.keterangan === "string" ? d.keterangan : "",
    isi: Array.isArray(d.isi) ? d.isi : [],
    foto: Array.isArray(d.foto) ? d.foto : [],
    urutan,
    tampilkan: d.tampilkan !== false,
  };
}
