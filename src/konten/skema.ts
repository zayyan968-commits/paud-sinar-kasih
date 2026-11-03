/**
 * src/konten/skema.ts
 * Satu-satunya sumber kebenaran (Single Source of Truth) untuk jenis konten dan kolomnya:
 * - Tipe data
 * - Status wajib atau opsional
 * - Batasan panjang maksimum
 * - Validasi tautan wajib diawali https://
 * - Definisi metadata kolom untuk pembuatan formulir admin otomatis
 */

export type Gambar =
  | { sumber: "berkas"; path: string }
  | { sumber: "media"; id: string; path?: string; varian?: "besar" | "kecil" }
  | { sumber: "luar"; url: string; path?: string };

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
  fotoAkreditasi?: Gambar | null; // opsional, unggahan gambar sertifikat akreditasi ke D1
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
    isi: string; // wajib, maks 1500 karakter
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
  deskripsi?: string; // penjelasan jelas, ramah & bebas AI slop
  frekuensi?: string; // frekuensi atau waktu pelaksanaan (misal: Setiap Pagi, Mingguan, 1x per Bulan)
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
 * Validasi objek Gambar (berkas statis, media D1, atau tautan luar https)
 */
export function isGambarValid(g: unknown): g is Gambar {
  if (!g || typeof g !== "object") return false;
  const obj = g as Record<string, unknown>;
  if (obj.sumber === "berkas") {
    return typeof obj.path === "string" && obj.path.length > 0;
  }
  if (obj.sumber === "media") {
    return typeof obj.id === "string" && obj.id.length > 0;
  }
  if (obj.sumber === "luar") {
    return typeof obj.url === "string" && isHttpsUrl(obj.url);
  }
  return typeof obj.path === "string" && obj.path.length > 0;
}

/**
 * Normalisasi Gambar ke bentuk terpadu dengan properti .path terisi
 */
/**
 * Memeriksa apakah suatu objek gambar hanya merupakan placeholder atau belum diunggah
 */
export function isGambarPlaceholder(g: unknown): boolean {
  if (!g || typeof g !== "object") return true;
  const obj = g as Record<string, unknown>;
  if (obj.sumber === "media" && obj.id) return false;
  if (obj.sumber === "luar" && typeof obj.url === "string" && isHttpsUrl(obj.url)) return false;
  if (typeof obj.path === "string") {
    return !obj.path.trim() || obj.path.includes("placeholder");
  }
  return true;
}

export function normalizeGambar(g: unknown): Gambar {
  if (!g || typeof g !== "object") {
    return { sumber: "berkas", path: "/placeholders/placeholder-foto-sekolah.svg" };
  }
  const obj = g as any;
  if (obj.sumber === "media") {
    const id = String(obj.id || "");
    const varian = obj.varian === "kecil" ? "kecil" : "besar";
    const path = `/media/${encodeURIComponent(id)}${varian === "kecil" ? "?varian=kecil" : ""}`;
    return { sumber: "media", id, path, varian };
  }
  if (obj.sumber === "luar") {
    const url = String(obj.url || "");
    return { sumber: "luar", url, path: url };
  }
  return {
    sumber: "berkas",
    path: typeof obj.path === "string" && obj.path ? obj.path : "/placeholders/placeholder-foto-sekolah.svg",
  };
}

/* ==========================================================================
   METADATA DEFINISI FORMULIR & KOLOM ADMIN DARI SKEMA (SINGLE SOURCE OF TRUTH)
   ========================================================================== */

export type FieldType =
  | "teks"
  | "teks_panjang"
  | "angka"
  | "tanggal"
  | "tautan_https"
  | "saklar"
  | "pilihan"
  | "referensi"
  | "daftar_teks"
  | "daftar_objek"
  | "gambar";

export interface FieldDefinition {
  key: string;
  label: string;
  tipe: FieldType;
  wajib?: boolean;
  maks?: number;
  min?: number;
  bantuan?: string;
  placeholder?: string;
  pilihan?: Array<{ nilai: string; label: string }>;
  referensiTipe?: string;
  subFields?: FieldDefinition[];
  maksItem?: number;
  maksPanjang?: number;
}

export interface KontenDefinition {
  tipe: string;
  label: string;
  deskripsi: string;
  tunggal: boolean;
  defaultId?: string;
  fields: FieldDefinition[];
}

export const KONTEN_DEFINISI: KontenDefinition[] = [
  // 1. Visi & Misi
  {
    tipe: "visiMisi",
    label: "Visi & Misi",
    deskripsi: "Teks visi, daftar butir misi, dan tujuan pembelajaran.",
    tunggal: true,
    defaultId: "visiMisi",
    fields: [
      {
        key: "visi",
        label: "Visi Sekolah",
        tipe: "teks_panjang",
        wajib: true,
        maks: 500,
        bantuan: "Visi resmi sekolah, maksimal 500 karakter.",
      },
      {
        key: "misi",
        label: "Daftar Misi",
        tipe: "daftar_teks",
        wajib: true,
        maksItem: 15,
        maksPanjang: 500,
        bantuan: "Butir-butir misi sekolah (1-15 butir).",
      },
      {
        key: "tujuan",
        label: "Tujuan Pembelajaran (Opsional)",
        tipe: "daftar_teks",
        wajib: false,
        maksItem: 15,
        maksPanjang: 500,
        bantuan: "Jika dikosongkan, bagian ini tidak akan ditampilkan di website.",
      },
    ],
  },
  // 2. Kegiatan
  {
    tipe: "kegiatan",
    label: "Kegiatan Murid",
    deskripsi: "Dokumentasi kegiatan pembelajaran dan acara sekolah.",
    tunggal: false,
    fields: [
      {
        key: "slug",
        label: "Slug URL (Pengenal)",
        tipe: "teks",
        wajib: true,
        maks: 80,
        bantuan: "Hanya huruf kecil, angka, dan tanda hubung (misal: kunjungan-gereja).",
        placeholder: "misal: kunjungan-ke-museum",
      },
      {
        key: "judul",
        label: "Judul Kegiatan",
        tipe: "teks",
        wajib: true,
        maks: 150,
      },
      {
        key: "kategoriProgram",
        label: "Kategori Program Terkait",
        tipe: "referensi",
        referensiTipe: "programKegiatan",
        wajib: false,
        bantuan: "Hubungkan kegiatan ini ke salah satu program kegiatan yang ada.",
      },
      {
        key: "ringkasan",
        label: "Ringkasan Singkat",
        tipe: "teks_panjang",
        wajib: false,
        maks: 300,
        bantuan: "Ringkasan 1-2 kalimat untuk kartu pratinjau.",
      },
      {
        key: "deskripsi",
        label: "Deskripsi & Cerita Kegiatan",
        tipe: "teks_panjang",
        wajib: false,
        maks: 5000,
        bantuan: "Tuliskan cerita kegiatan dalam beberapa paragraf (pisahkan antar-paragraf dengan baris baru). Jelaskan aktivitas anak-anak, tujuan kegiatan, dan suasana pelaksanaannya.",
      },
      {
        key: "tanggal",
        label: "Tanggal Pelaksanaan",
        tipe: "teks",
        wajib: false,
        maks: 50,
        bantuan: "HANYA jika ada data resmi (misal: 15 Agustus 2025).",
      },
      {
        key: "lokasi",
        label: "Lokasi",
        tipe: "teks",
        wajib: false,
        maks: 100,
      },
      {
        key: "foto",
        label: "Daftar Foto Kegiatan",
        tipe: "daftar_objek",
        wajib: true,
        maksItem: 20,
        subFields: [
          { key: "gambar", label: "Foto", tipe: "gambar", wajib: true },
          { key: "keterangan", label: "Keterangan Foto (Wajib)", tipe: "teks", wajib: true, maks: 200 },
        ],
      },
      {
        key: "tampilkan",
        label: "Tampilkan di Website",
        tipe: "saklar",
        wajib: true,
      },
    ],
  },
  // 3. Guru & Staf
  {
    tipe: "guru",
    label: "Guru & Tenaga Kependidikan",
    deskripsi: "Profil kepala sekolah, pendidik, dan staf pengajar.",
    tunggal: false,
    fields: [
      { key: "nama", label: "Nama Lengkap & Gelar", tipe: "teks", wajib: true, maks: 100 },
      { key: "jabatan", label: "Jabatan", tipe: "teks", wajib: true, maks: 100 },
      { key: "pendidikan", label: "Pendidikan Terakhir", tipe: "teks", wajib: false, maks: 100 },
      { key: "foto", label: "Foto Profil", tipe: "gambar", wajib: true },
      {
        key: "sosialMedia",
        label: "Tautan Sosial Media (Opsional)",
        tipe: "daftar_objek",
        wajib: false,
        maksItem: 5,
        subFields: [
          { key: "platform", label: "Nama Platform", tipe: "teks", wajib: true },
          { key: "url", label: "Tautan URL (https://)", tipe: "tautan_https", wajib: true },
        ],
      },
      { key: "urutan", label: "Nomor Urut Tampilan", tipe: "angka", wajib: true, min: 1 },
      { key: "tampilkan", label: "Tampilkan di Website", tipe: "saklar", wajib: true },
    ],
  },
  // 4. Profil Sekolah
  {
    tipe: "profilSekolah",
    label: "Profil Sekolah",
    deskripsi: "Identitas resmi, akreditasi, sejarah, moto, ayat, dan sambutan.",
    tunggal: true,
    defaultId: "profilSekolah",
    fields: [
      { key: "namaResmi", label: "Nama Resmi Lembaga", tipe: "teks", wajib: true, maks: 100 },
      { key: "namaSekolah", label: "Nama Populer Tampilan", tipe: "teks", wajib: false, maks: 100 },
      { key: "naungan", label: "Lembaga Naungan", tipe: "teks", wajib: true, maks: 100 },
      { key: "tautanNaungan", label: "Tautan Naungan (https://)", tipe: "tautan_https", wajib: false },
      { key: "npsn", label: "NPSN (8 Digit)", tipe: "teks", wajib: true, maks: 8, min: 8 },
      { key: "tautanDapodik", label: "Tautan Referensi Dapodik (https://)", tipe: "tautan_https", wajib: false },
      { key: "akreditasi", label: "Status Akreditasi", tipe: "teks", wajib: true, maks: 10 },
      { key: "tahunAkreditasi", label: "Tahun Akreditasi (4 Digit)", tipe: "teks", wajib: true, maks: 4, min: 4 },
      { key: "tautanAkreditasi", label: "Tautan Dokumen Akreditasi (https://)", tipe: "tautan_https", wajib: false },
      { key: "fotoAkreditasi", label: "Foto / Gambar Sertifikat Akreditasi (Opsional)", tipe: "gambar", wajib: false, bantuan: "Unggah foto sertifikat akreditasi resmi untuk bukti di website." },
      { key: "tahunBerdiri", label: "Tahun Berdiri (4 Digit)", tipe: "teks", wajib: true, maks: 4, min: 4 },
      { key: "moto", label: "Moto Sekolah", tipe: "teks", wajib: true, maks: 200 },
      {
        key: "ayat",
        label: "Ayat Pendamping",
        tipe: "daftar_objek",
        wajib: true,
        subFields: [
          { key: "rujukan", label: "Rujukan Ayat (misal: Markus 10:45)", tipe: "teks", wajib: true, maks: 50 },
          { key: "teks", label: "Teks Ayat", tipe: "teks_panjang", wajib: true, maks: 500 },
        ],
      },
      {
        key: "sejarah",
        label: "Paragraf Sejarah",
        tipe: "daftar_teks",
        wajib: true,
        maksItem: 10,
        maksPanjang: 1500,
        bantuan: "Daftar paragraf riwayat pendirian dan perkembangan sekolah.",
      },
      { key: "logo", label: "Logo Resmi Sekolah", tipe: "gambar", wajib: true },
      {
        key: "kepalaSekolah",
        label: "Kepala Sekolah",
        tipe: "daftar_objek",
        wajib: true,
        subFields: [
          { key: "nama", label: "Nama Kepala Sekolah", tipe: "teks", wajib: true, maks: 100 },
          { key: "foto", label: "Foto Kepala Sekolah", tipe: "gambar", wajib: true },
        ],
      },
      {
        key: "sambutan",
        label: "Sambutan Kepala Sekolah",
        tipe: "daftar_objek",
        wajib: true,
        subFields: [
          { key: "nama", label: "Nama Pemberi Sambutan", tipe: "teks", wajib: true, maks: 100 },
          { key: "foto", label: "Foto", tipe: "gambar", wajib: true },
          { key: "isi", label: "Isi Teks Sambutan", tipe: "teks_panjang", wajib: true, maks: 1500 },
        ],
      },
      { key: "fotoSekolah", label: "Foto Gedung / Halaman Sekolah (Opsional)", tipe: "gambar", wajib: false },
      { key: "deskripsiSingkat", label: "Deskripsi Singkat", tipe: "teks_panjang", wajib: false, maks: 400 },
    ],
  },
  // 5. Fasilitas
  {
    tipe: "fasilitas",
    label: "Fasilitas Sekolah",
    deskripsi: "Sarana dan prasarana penunjang kegiatan belajar mengajar.",
    tunggal: false,
    fields: [
      { key: "nama", label: "Nama Fasilitas", tipe: "teks", wajib: true, maks: 100 },
      { key: "keterangan", label: "Keterangan", tipe: "teks_panjang", wajib: false, maks: 500 },
      { key: "isi", label: "Rincian Perlengkapan (Opsional)", tipe: "daftar_teks", wajib: false, maksItem: 10, maksPanjang: 200 },
      {
        key: "foto",
        label: "Daftar Foto Dokumentasi",
        tipe: "daftar_objek",
        wajib: false,
        maksItem: 10,
        subFields: [
          { key: "gambar", label: "Foto", tipe: "gambar", wajib: true },
          { key: "keterangan", label: "Keterangan Foto", tipe: "teks", wajib: false, maks: 200 },
        ],
      },
      { key: "urutan", label: "Nomor Urut Tampilan", tipe: "angka", wajib: true, min: 1 },
      { key: "tampilkan", label: "Tampilkan di Website", tipe: "saklar", wajib: true },
    ],
  },
  // 6. Program Belajar
  {
    tipe: "programBelajar",
    label: "Program Belajar",
    deskripsi: "Kelompok belajar (KB), rentang usia, dan jadwal harian.",
    tunggal: true,
    defaultId: "programBelajar",
    fields: [
      {
        key: "kelompok",
        label: "Kelompok Belajar",
        tipe: "daftar_objek",
        wajib: true,
        subFields: [
          { key: "nama", label: "Nama Kelompok", tipe: "teks", wajib: true, maks: 100 },
          { key: "rentangUsia", label: "Rentang Usia (misal: 3 - 6 Tahun)", tipe: "teks", wajib: true, maks: 50 },
          { key: "jadwal", label: "Jadwal Belajar (misal: Senin - Jumat 08.00 - 11.00 WITA)", tipe: "teks", wajib: true, maks: 100 },
          { key: "fokus", label: "Fokus Pembelajaran", tipe: "daftar_teks", wajib: false, maksItem: 10 },
        ],
      },
    ],
  },
  // 7. Program Kegiatan
  {
    tipe: "programKegiatan",
    label: "Program Kegiatan",
    deskripsi: "Daftar kegiatan rutin mingguan/bulanan dan acara tahunan.",
    tunggal: false,
    fields: [
      { key: "nama", label: "Nama Program Kegiatan", tipe: "teks", wajib: true, maks: 100 },
      {
        key: "jenis",
        label: "Jenis Kegiatan",
        tipe: "pilihan",
        wajib: true,
        pilihan: [
          { nilai: "rutin", label: "Kegiatan Rutin (Harian / Mingguan / Bulanan)" },
          { nilai: "tahunan", label: "Kegiatan Tahunan / Peringatan Khusus" },
        ],
      },
      { key: "frekuensi", label: "Waktu / Frekuensi Pelaksanaan", tipe: "teks", wajib: false, maks: 50, bantuan: "Contoh: Setiap Pagi, Setiap Senin, atau 1x per Bulan." },
      { key: "deskripsi", label: "Penjelasan Aktivitas", tipe: "teks_panjang", wajib: false, maks: 500, bantuan: "Rincian singkat dan jelas mengenai aktivitas nyata anak dalam kegiatan ini." },
      { key: "urutan", label: "Nomor Urut Tampilan", tipe: "angka", wajib: true, min: 1 },
    ],
  },
  // 8. Keunggulan
  {
    tipe: "keunggulan",
    label: "Keunggulan Sekolah",
    deskripsi: "Nilai pembeda dan fokus utama pembelajaran anak.",
    tunggal: false,
    fields: [
      { key: "judul", label: "Judul Keunggulan", tipe: "teks", wajib: true, maks: 100 },
      { key: "deskripsi", label: "Deskripsi", tipe: "teks_panjang", wajib: true, maks: 500 },
      { key: "urutan", label: "Nomor Urut Tampilan", tipe: "angka", wajib: true, min: 1 },
    ],
  },
  // 9. Kontak
  {
    tipe: "kontak",
    label: "Kontak & Alamat",
    deskripsi: "Nomor WhatsApp, email, alamat lengkap, dan tautan Google Maps.",
    tunggal: true,
    defaultId: "kontak",
    fields: [
      { key: "whatsapp", label: "Nomor WhatsApp", tipe: "teks", wajib: true, maks: 20 },
      { key: "email", label: "Alamat Email", tipe: "teks", wajib: true, maks: 100 },
      { key: "telepon", label: "Telepon Kantor (Opsional)", tipe: "teks", wajib: false, maks: 20 },
      {
        key: "alamat",
        label: "Alamat Lengkap",
        tipe: "daftar_objek",
        wajib: true,
        subFields: [
          { key: "jalan", label: "Jalan / RT / RW", tipe: "teks", wajib: true, maks: 150 },
          { key: "kelurahan", label: "Kelurahan", tipe: "teks", wajib: true, maks: 100 },
          { key: "kecamatan", label: "Kecamatan", tipe: "teks", wajib: true, maks: 100 },
          { key: "kota", label: "Kota / Kabupaten", tipe: "teks", wajib: true, maks: 100 },
          { key: "provinsi", label: "Provinsi", tipe: "teks", wajib: true, maks: 100 },
          { key: "kodePos", label: "Kode Pos", tipe: "teks", wajib: true, maks: 10 },
        ],
      },
      { key: "tautanPeta", label: "Tautan Google Maps (https://)", tipe: "tautan_https", wajib: true },
      { key: "embedPeta", label: "Tautan Peta Sematan (https://)", tipe: "tautan_https", wajib: false },
      {
        key: "sosialMedia",
        label: "Sosial Media (Opsional)",
        tipe: "daftar_objek",
        wajib: false,
        subFields: [
          { key: "nama", label: "Nama Platform", tipe: "teks", wajib: true },
          { key: "url", label: "Tautan URL (https://)", tipe: "tautan_https", wajib: true },
        ],
      },
    ],
  },
];

export function getKontenDefinisi(tipe: string): KontenDefinition | undefined {
  return KONTEN_DEFINISI.find((k) => k.tipe === tipe);
}

/* ==========================================================================
   FUNGSI VALIDASI DETAIL DENGAN PESAN GALAT BAHASA INDONESIA PER KOLOM
   ========================================================================== */

export interface ValidationResult<T = any> {
  valid: boolean;
  data?: T;
  galat: Record<string, string>;
}

export function validateProfilSekolahDetailed(data: unknown): ValidationResult<ProfilSekolah> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data profil sekolah tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.namaResmi || typeof d.namaResmi !== "string" || !d.namaResmi.trim()) {
    galat.namaResmi = "Nama resmi lembaga wajib diisi.";
  } else if (d.namaResmi.length > 100) {
    galat.namaResmi = "Nama resmi maksimal 100 karakter.";
  }

  if (!d.naungan || typeof d.naungan !== "string" || !d.naungan.trim()) {
    galat.naungan = "Lembaga naungan wajib diisi.";
  }

  if (typeof d.tautanNaungan === "string" && d.tautanNaungan.trim()) {
    let link = d.tautanNaungan.trim();
    if (/^http:\/\//i.test(link)) link = link.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(link)) link = `https://${link}`;
    d.tautanNaungan = link;
  }
  if (d.tautanNaungan && !isHttpsUrl(d.tautanNaungan)) {
    galat.tautanNaungan = "Tautan naungan wajib diawali https://";
  }

  const npsnVal = String(d.npsn || "").trim();
  d.npsn = npsnVal;
  if (!npsnVal || npsnVal.length !== 8) {
    galat.npsn = "NPSN wajib 8 digit angka.";
  }

  if (typeof d.tautanDapodik === "string" && d.tautanDapodik.trim()) {
    let link = d.tautanDapodik.trim();
    if (/^http:\/\//i.test(link)) link = link.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(link)) link = `https://${link}`;
    d.tautanDapodik = link;
  }
  if (d.tautanDapodik && !isHttpsUrl(d.tautanDapodik)) {
    galat.tautanDapodik = "Tautan Dapodik wajib diawali https://";
  }

  const akreditasiVal = String(d.akreditasi || "").trim();
  d.akreditasi = akreditasiVal;
  if (!akreditasiVal) {
    galat.akreditasi = "Akreditasi wajib diisi.";
  }

  const tahunAkreditasiVal = String(d.tahunAkreditasi || "").trim();
  d.tahunAkreditasi = tahunAkreditasiVal;
  if (!tahunAkreditasiVal || tahunAkreditasiVal.length !== 4) {
    galat.tahunAkreditasi = "Tahun akreditasi wajib 4 digit angka.";
  }

  if (typeof d.tautanAkreditasi === "string" && d.tautanAkreditasi.trim()) {
    let link = d.tautanAkreditasi.trim();
    if (/^http:\/\//i.test(link)) link = link.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(link)) link = `https://${link}`;
    d.tautanAkreditasi = link;
  }
  if (d.tautanAkreditasi && !isHttpsUrl(d.tautanAkreditasi)) {
    galat.tautanAkreditasi = "Tautan akreditasi wajib diawali https://";
  }

  const tahunBerdiriVal = String(d.tahunBerdiri || "").trim();
  d.tahunBerdiri = tahunBerdiriVal;
  if (!tahunBerdiriVal || tahunBerdiriVal.length !== 4) {
    galat.tahunBerdiri = "Tahun berdiri wajib 4 digit angka.";
  }

  if (!d.moto || typeof d.moto !== "string" || d.moto.length > 200) {
    galat.moto = "Moto wajib diisi dan maksimal 200 karakter.";
  }

  if (!d.ayat || typeof d.ayat !== "object" || !d.ayat.rujukan || !d.ayat.teks) {
    galat.ayat = "Ayat pendamping (rujukan dan teks) wajib diisi.";
  }

  if (!Array.isArray(d.sejarah) || d.sejarah.length === 0) {
    galat.sejarah = "Sejarah sekolah minimal harus memiliki 1 paragraf.";
  }

  if (!isGambarValid(d.logo)) {
    galat.logo = "Logo sekolah wajib diisi dengan gambar yang valid.";
  }

  if (!d.kepalaSekolah || typeof d.kepalaSekolah !== "object" || !d.kepalaSekolah.nama || !isGambarValid(d.kepalaSekolah.foto)) {
    galat.kepalaSekolah = "Nama dan foto kepala sekolah wajib diisi.";
  }

  if (!d.sambutan || typeof d.sambutan !== "object" || !d.sambutan.isi || !d.sambutan.nama || !isGambarValid(d.sambutan.foto)) {
    galat.sambutan = "Sambutan kepala sekolah (nama, foto, dan isi teks) wajib diisi.";
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  const cleanData: ProfilSekolah = {
    namaResmi: d.namaResmi.trim(),
    namaSekolah: typeof d.namaSekolah === "string" && d.namaSekolah.trim() ? d.namaSekolah.trim() : d.namaResmi.trim(),
    naungan: d.naungan.trim(),
    tautanNaungan: d.tautanNaungan || "",
    npsn: d.npsn.trim(),
    tautanDapodik: d.tautanDapodik || "",
    akreditasi: d.akreditasi.trim(),
    tahunAkreditasi: d.tahunAkreditasi.trim(),
    tautanAkreditasi: d.tautanAkreditasi || "",
    fotoAkreditasi: d.fotoAkreditasi && isGambarValid(d.fotoAkreditasi) && !isGambarPlaceholder(d.fotoAkreditasi) ? normalizeGambar(d.fotoAkreditasi) : null,
    tahunBerdiri: d.tahunBerdiri.trim(),
    moto: d.moto.trim(),
    ayat: {
      rujukan: d.ayat.rujukan.trim(),
      teks: d.ayat.teks.trim(),
    },
    sejarah: d.sejarah.map((s: string) => s.trim()).filter(Boolean),
    sejarahPembuka: d.sejarahPembuka || d.sejarah[0] || "",
    sejarahLanjutan: d.sejarahLanjutan || d.sejarah[1] || "",
    logo: normalizeGambar(d.logo),
    logoAlt: d.logoAlt || "Logo PAUD Sinar Kasih",
    kepalaSekolah: {
      nama: d.kepalaSekolah.nama.trim(),
      foto: normalizeGambar(d.kepalaSekolah.foto),
    },
    sambutan: {
      isi: d.sambutan.isi.trim(),
      nama: d.sambutan.nama.trim(),
      foto: normalizeGambar(d.sambutan.foto),
      status: d.sambutan.status || "Sambutan Kepala Sekolah",
    },
    fotoSekolah: d.fotoSekolah && isGambarValid(d.fotoSekolah) && !isGambarPlaceholder(d.fotoSekolah) ? normalizeGambar(d.fotoSekolah) : null,
    fotoSekolahAlt: d.fotoSekolahAlt || "",
    deskripsiSingkat: d.deskripsiSingkat || "",
  };

  return { valid: true, data: cleanData, galat: {} };
}

export function validateKontakDetailed(data: unknown): ValidationResult<Kontak> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data kontak tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.whatsapp || typeof d.whatsapp !== "string" || !d.whatsapp.trim()) {
    galat.whatsapp = "Nomor WhatsApp wajib diisi.";
  }

  if (d.whatsappLink && !isHttpsUrl(d.whatsappLink)) {
    galat.whatsappLink = "Tautan WhatsApp wajib diawali https://";
  }

  if (!d.email || typeof d.email !== "string" || !d.email.includes("@")) {
    galat.email = "Alamat email wajib diisi dengan format yang benar.";
  }

  if (!d.alamat || typeof d.alamat !== "object") {
    galat.alamat = "Data alamat wajib diisi.";
  } else {
    if (!d.alamat.jalan) galat["alamat.jalan"] = "Jalan / RT / RW wajib diisi.";
    if (!d.alamat.kelurahan) galat["alamat.kelurahan"] = "Kelurahan wajib diisi.";
    if (!d.alamat.kecamatan) galat["alamat.kecamatan"] = "Kecamatan wajib diisi.";
    if (!d.alamat.kota) galat["alamat.kota"] = "Kota wajib diisi.";
    if (!d.alamat.provinsi) galat["alamat.provinsi"] = "Provinsi wajib diisi.";
    if (!d.alamat.kodePos) galat["alamat.kodePos"] = "Kode pos wajib diisi.";
  }

  if (typeof d.tautanPeta === "string" && d.tautanPeta.trim()) {
    let link = d.tautanPeta.trim();
    if (/^http:\/\//i.test(link)) link = link.replace(/^http:\/\//i, "https://");
    if (!/^https:\/\//i.test(link)) link = `https://${link}`;
    d.tautanPeta = link;
  }
  if (!d.tautanPeta || typeof d.tautanPeta !== "string" || !isHttpsUrl(d.tautanPeta)) {
    galat.tautanPeta = "Tautan Google Maps wajib diawali https://";
  }

  if (d.embedPeta && !isHttpsUrl(d.embedPeta)) {
    galat.embedPeta = "Tautan embed peta wajib diawali https://";
  }

  if (Array.isArray(d.sosialMedia)) {
    for (let i = 0; i < d.sosialMedia.length; i++) {
      const sm = d.sosialMedia[i];
      if (!sm || typeof sm !== "object" || !isHttpsUrl(sm.url)) {
        galat[`sosialMedia[${i}]`] = `Tautan sosial media ${sm?.nama || i + 1} wajib diawali https://`;
      }
    }
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  const cleanData: Kontak = {
    whatsapp: d.whatsapp.trim(),
    whatsappLink: d.whatsappLink || "",
    email: d.email.trim(),
    telepon: d.telepon || "",
    alamat: {
      jalan: d.alamat.jalan.trim(),
      kelurahan: d.alamat.kelurahan.trim(),
      kecamatan: d.alamat.kecamatan.trim(),
      kota: d.alamat.kota.trim(),
      provinsi: d.alamat.provinsi.trim(),
      kodePos: d.alamat.kodePos.trim(),
    },
    tautanPeta: d.tautanPeta.trim(),
    embedPeta: d.embedPeta || "",
    jamLayanan: Array.isArray(d.jamLayanan) ? d.jamLayanan : [],
    sosialMedia: Array.isArray(d.sosialMedia) ? d.sosialMedia : [],
  };

  return { valid: true, data: cleanData, galat: {} };
}

export function validateVisiMisiDetailed(data: unknown): ValidationResult<VisiMisi> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data visi & misi tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.visi || typeof d.visi !== "string" || !d.visi.trim()) {
    galat.visi = "Teks visi sekolah wajib diisi.";
  } else if (d.visi.length > 500) {
    galat.visi = "Teks visi maksimal 500 karakter.";
  }

  if (!Array.isArray(d.misi) || d.misi.length === 0) {
    galat.misi = "Misi sekolah wajib memiliki minimal 1 butir.";
  } else if (d.misi.length > 15) {
    galat.misi = "Misi sekolah maksimal 15 butir.";
  } else {
    for (let i = 0; i < d.misi.length; i++) {
      const m = d.misi[i];
      if (typeof m !== "string" || !m.trim()) {
        galat[`misi[${i}]`] = `Butir misi ke-${i + 1} tidak boleh kosong.`;
      } else if (m.length > 500) {
        galat[`misi[${i}]`] = `Butir misi ke-${i + 1} maksimal 500 karakter.`;
      }
    }
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  const cleanData: VisiMisi = {
    visi: d.visi.trim(),
    misi: d.misi.map((m: string) => m.trim()).filter(Boolean),
    tujuan: Array.isArray(d.tujuan)
      ? d.tujuan.map((t: string) => (typeof t === "string" ? t.trim() : "")).filter(Boolean)
      : [],
  };

  return { valid: true, data: cleanData, galat: {} };
}

export function validateKeunggulanDetailed(data: unknown): ValidationResult<Keunggulan> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data keunggulan tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.judul || typeof d.judul !== "string" || !d.judul.trim()) {
    galat.judul = "Judul keunggulan wajib diisi.";
  } else if (d.judul.length > 100) {
    galat.judul = "Judul maksimal 100 karakter.";
  }

  if (!d.deskripsi || typeof d.deskripsi !== "string" || !d.deskripsi.trim()) {
    galat.deskripsi = "Deskripsi keunggulan wajib diisi.";
  } else if (d.deskripsi.length > 500) {
    galat.deskripsi = "Deskripsi maksimal 500 karakter.";
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return {
    valid: true,
    data: {
      id: d.id,
      judul: d.judul.trim(),
      deskripsi: d.deskripsi.trim(),
      urutan: typeof d.urutan === "number" ? d.urutan : 1,
    },
    galat: {},
  };
}

export function validateProgramBelajarDetailed(data: unknown): ValidationResult<ProgramBelajar> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data program belajar tidak valid." } };
  }
  const d = data as Record<string, any>;
  const rawList = Array.isArray(d.kelompok) ? d.kelompok : Array.isArray(d.kelompokBelajar) ? d.kelompokBelajar : null;

  if (!rawList || rawList.length === 0) {
    galat.kelompok = "Minimal harus memiliki 1 kelompok belajar.";
    return { valid: false, galat };
  }

  const kelompok: KelompokBelajar[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const k = rawList[i];
    if (!k || typeof k !== "object") {
      galat[`kelompok[${i}]`] = `Kelompok belajar ke-${i + 1} tidak valid.`;
      continue;
    }
    if (!k.nama || typeof k.nama !== "string") galat[`kelompok[${i}].nama`] = "Nama kelompok wajib diisi.";
    if (!k.rentangUsia || typeof k.rentangUsia !== "string") galat[`kelompok[${i}].rentangUsia`] = "Rentang usia wajib diisi.";
    if (!k.jadwal || typeof k.jadwal !== "string") galat[`kelompok[${i}].jadwal`] = "Jadwal wajib diisi.";

    kelompok.push({
      id: k.id || `kelompok-${i + 1}`,
      nama: String(k.nama || "").trim(),
      rentangUsia: String(k.rentangUsia || "").trim(),
      jadwal: String(k.jadwal || "").trim(),
      fokus: Array.isArray(k.fokus) ? k.fokus.map((f: string) => String(f).trim()).filter(Boolean) : [],
    });
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return { valid: true, data: { kelompok }, galat: {} };
}

export function validateProgramKegiatanDetailed(data: unknown): ValidationResult<ProgramKegiatan> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data program kegiatan tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.nama || typeof d.nama !== "string" || !d.nama.trim()) {
    galat.nama = "Nama program kegiatan wajib diisi.";
  } else if (d.nama.length > 100) {
    galat.nama = "Nama maksimal 100 karakter.";
  }

  if (d.jenis !== "rutin" && d.jenis !== "tahunan") {
    galat.jenis = "Jenis kegiatan harus berupa 'rutin' atau 'tahunan'.";
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return {
    valid: true,
    data: {
      id: d.id || "",
      nama: d.nama.trim(),
      jenis: d.jenis,
      urutan: typeof d.urutan === "number" ? d.urutan : 1,
      deskripsi: typeof d.deskripsi === "string" && d.deskripsi.trim() ? d.deskripsi.trim() : undefined,
      frekuensi: typeof d.frekuensi === "string" && d.frekuensi.trim() ? d.frekuensi.trim() : undefined,
    },
    galat: {},
  };
}

export function validateGuruStafDetailed(data: unknown): ValidationResult<GuruStaf> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data guru & staf tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.nama || typeof d.nama !== "string" || !d.nama.trim()) {
    galat.nama = "Nama guru / staf wajib diisi.";
  } else if (d.nama.length > 100) {
    galat.nama = "Nama maksimal 100 karakter.";
  }

  if (!d.jabatan || typeof d.jabatan !== "string" || !d.jabatan.trim()) {
    galat.jabatan = "Jabatan wajib diisi.";
  } else if (d.jabatan.length > 100) {
    galat.jabatan = "Jabatan maksimal 100 karakter.";
  }

  if (!isGambarValid(d.foto)) {
    galat.foto = "Foto profil wajib diisi dengan gambar yang valid.";
  }

  const normalizedSosialMedia: Array<{ platform: string; url: string }> = [];
  if (Array.isArray(d.sosialMedia)) {
    for (let i = 0; i < d.sosialMedia.length; i++) {
      const sm = d.sosialMedia[i];
      if (!sm || typeof sm !== "object") continue;
      let rawUrl = typeof sm.url === "string" ? sm.url.trim() : "";
      if (!rawUrl) continue;
      if (!/^https?:\/\//i.test(rawUrl)) {
        rawUrl = `https://${rawUrl}`;
      }
      if (!isHttpsUrl(rawUrl)) {
        galat[`sosialMedia[${i}]`] = `Tautan sosial media ${sm?.platform || i + 1} wajib diawali https://`;
      } else {
        normalizedSosialMedia.push({
          platform: typeof sm.platform === "string" && sm.platform.trim() ? sm.platform.trim() : "Media Sosial",
          url: rawUrl,
        });
      }
    }
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return {
    valid: true,
    data: {
      id: d.id,
      nama: d.nama.trim(),
      jabatan: d.jabatan.trim(),
      pendidikan: typeof d.pendidikan === "string" ? d.pendidikan.trim() : "",
      foto: normalizeGambar(d.foto),
      sosialMedia: normalizedSosialMedia,
      urutan: typeof d.urutan === "number" ? d.urutan : 1,
      tampilkan: d.tampilkan !== false,
    },
    galat: {},
  };
}

export function validateKegiatanDetailed(data: unknown): ValidationResult<Kegiatan> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data kegiatan tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.slug || typeof d.slug !== "string" || !/^[a-z0-9-]+$/.test(d.slug)) {
    galat.slug = "Slug wajib diisi dengan format huruf kecil, angka, dan tanda hubung saja (misal: kunjungan-gereja).";
  }

  if (!d.judul || typeof d.judul !== "string" || !d.judul.trim()) {
    galat.judul = "Judul kegiatan wajib diisi.";
  } else if (d.judul.length > 150) {
    galat.judul = "Judul kegiatan maksimal 150 karakter.";
  }

  if (d.ringkasan && (typeof d.ringkasan !== "string" || d.ringkasan.length > 300)) {
    galat.ringkasan = "Ringkasan maksimal 300 karakter.";
  }

  if (d.deskripsi && (typeof d.deskripsi !== "string" || d.deskripsi.length > 5000)) {
    galat.deskripsi = "Deskripsi kegiatan maksimal 5000 karakter.";
  }

  if (!Array.isArray(d.foto) || d.foto.length === 0) {
    galat.foto = "Kegiatan wajib memiliki minimal 1 foto dokumentasi.";
  } else {
    for (let i = 0; i < d.foto.length; i++) {
      const f = d.foto[i];
      if (!f || typeof f !== "object") {
        galat[`foto[${i}]`] = `Data foto ke-${i + 1} tidak valid.`;
        continue;
      }
      if (!isGambarValid(f.gambar)) {
        galat[`foto[${i}].gambar`] = `Foto ke-${i + 1} wajib memilih berkas gambar.`;
      }
      if (!f.keterangan || typeof f.keterangan !== "string" || !f.keterangan.trim()) {
        galat[`foto[${i}].keterangan`] = `Keterangan pada foto ke-${i + 1} wajib diisi.`;
      }
    }
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return {
    valid: true,
    data: {
      slug: d.slug.trim(),
      judul: d.judul.trim(),
      kategoriProgram: typeof d.kategoriProgram === "string" ? d.kategoriProgram.trim() : "",
      ringkasan: typeof d.ringkasan === "string" ? d.ringkasan.trim() : "",
      deskripsi: typeof d.deskripsi === "string" ? d.deskripsi.trim() : "",
      tanggal: typeof d.tanggal === "string" ? d.tanggal.trim() : "",
      lokasi: typeof d.lokasi === "string" ? d.lokasi.trim() : "",
      foto: d.foto.map((f: any) => ({
        gambar: normalizeGambar(f.gambar),
        keterangan: String(f.keterangan || "").trim(),
        alt: String(f.alt || f.keterangan || "").trim(),
      })),
      tampilkan: d.tampilkan !== false,
    },
    galat: {},
  };
}

export function validateFasilitasDetailed(data: unknown): ValidationResult<Fasilitas> {
  const galat: Record<string, string> = {};
  if (!data || typeof data !== "object") {
    return { valid: false, galat: { _umum: "Data fasilitas tidak valid." } };
  }
  const d = data as Record<string, any>;

  if (!d.nama || typeof d.nama !== "string" || !d.nama.trim()) {
    galat.nama = "Nama fasilitas wajib diisi.";
  } else if (d.nama.length > 100) {
    galat.nama = "Nama fasilitas maksimal 100 karakter.";
  }

  if (Object.keys(galat).length > 0) {
    return { valid: false, galat };
  }

  return {
    valid: true,
    data: {
      id: d.id,
      nama: d.nama.trim(),
      keterangan: typeof d.keterangan === "string" ? d.keterangan.trim() : "",
      isi: Array.isArray(d.isi) ? d.isi.map((s: string) => String(s).trim()).filter(Boolean) : [],
      foto: Array.isArray(d.foto)
        ? d.foto.map((f: any) => ({
            gambar: normalizeGambar(f.gambar),
            keterangan: String(f.keterangan || "").trim(),
          }))
        : [],
      urutan: typeof d.urutan === "number" ? d.urutan : 1,
      tampilkan: d.tampilkan !== false,
    },
    galat: {},
  };
}

/* ==========================================================================
   WRAPPER VALIDATOR STANDAR UNTUK DATA ACCESS LAYER (src/lib/konten.ts)
   ========================================================================== */

export function validateProfilSekolah(data: unknown): ProfilSekolah | null {
  const res = validateProfilSekolahDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateKontak(data: unknown): Kontak | null {
  const res = validateKontakDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateVisiMisi(data: unknown): VisiMisi | null {
  const res = validateVisiMisiDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateKeunggulan(data: unknown): Keunggulan | null {
  const res = validateKeunggulanDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateProgramBelajar(data: unknown): ProgramBelajar | null {
  const res = validateProgramBelajarDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateProgramKegiatan(data: unknown): ProgramKegiatan | null {
  const res = validateProgramKegiatanDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateGuruStaf(data: unknown): GuruStaf | null {
  const res = validateGuruStafDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateKegiatan(data: unknown): Kegiatan | null {
  const res = validateKegiatanDetailed(data);
  return res.valid && res.data ? res.data : null;
}

export function validateFasilitas(data: unknown): Fasilitas | null {
  const res = validateFasilitasDetailed(data);
  return res.valid && res.data ? res.data : null;
}

/**
 * Validasi umum berdasarkan nama tipe konten
 */
export function validateKontenByType(tipe: string, payload: unknown): ValidationResult {
  switch (tipe) {
    case "profilSekolah":
      return validateProfilSekolahDetailed(payload);
    case "kontak":
      return validateKontakDetailed(payload);
    case "visiMisi":
      return validateVisiMisiDetailed(payload);
    case "keunggulan":
      return validateKeunggulanDetailed(payload);
    case "programBelajar":
      return validateProgramBelajarDetailed(payload);
    case "programKegiatan":
      return validateProgramKegiatanDetailed(payload);
    case "guru":
      return validateGuruStafDetailed(payload);
    case "kegiatan":
      return validateKegiatanDetailed(payload);
    case "fasilitas":
      return validateFasilitasDetailed(payload);
    default:
      return { valid: false, galat: { _umum: `Tipe konten '${tipe}' tidak dikenali.` } };
  }
}
