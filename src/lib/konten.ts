/**
 * src/lib/konten.ts
 * Lapisan akses data (Data Access Layer) bertipe untuk konten website.
 * Semua halaman dan komponen memanggil fungsi-fungsi ini.
 * Membaca dari Cloudflare D1 saat runtime, dengan validasi skema,
 * memoisasi per-permintaan (request-scoped memoization),
 * dan fallback aman ke data JSON hasil build bila D1 gagal atau kosong.
 */

import { AsyncLocalStorage } from "node:async_hooks";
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

import {
  validateProfilSekolah,
  validateKontak,
  validateVisiMisi,
  validateKeunggulan,
  validateProgramBelajar,
  validateProgramKegiatan,
  validateGuruStaf,
  validateKegiatan,
  validateFasilitas,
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
 * Request cache context menggunakan AsyncLocalStorage.
 * Memastikan hasil kueri D1 di-cache hanya untuk satu siklus permintaan HTTP,
 * sehingga layout, navbar, konten, dan footer berbagi kueri yang sama (1 kueri per halaman),
 * sekaligus menjamin perubahan di basis data langsung tampil pada permintaan berikutnya.
 */
export const requestCache = new AsyncLocalStorage<Map<string, any>>();

interface KontenRow {
  id: string;
  tipe: string;
  data: string;
  urutan: number | null;
}

/**
 * Mengakses instance basis data Cloudflare D1 (DB) secara aman
 */
export async function getDb(_locals?: any): Promise<any> {
  const cfGlobal = (globalThis as any).__CF_ENV__;
  if (cfGlobal?.DB) return cfGlobal.DB;

  try {
    const mod = await import("cloudflare:workers");
    if ((mod.env as any)?.DB) return (mod.env as any).DB;
  } catch {}

  return null;
}

/**
 * Mengambil seluruh baris konten yang berstatus tampilkan = 1 dalam SATU kueri tunggal
 */
async function getAllKontenRows(): Promise<KontenRow[] | null> {
  const store = requestCache.getStore();
  if (store && store.has("ALL_ROWS")) {
    return store.get("ALL_ROWS");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[konten] D1_FALLBACK_JSON: kode=DB_UNAVAILABLE");
    return null;
  }

  try {
    const queryResult = await db
      .prepare("SELECT id, tipe, data, urutan FROM konten WHERE tampilkan = 1 ORDER BY urutan ASC")
      .all();
    const rows = (queryResult?.results as KontenRow[]) || [];
    if (rows.length === 0) {
      console.warn("[konten] D1_EMPTY_TABLE_FALLBACK: kode=TABLE_EMPTY");
      return null;
    }
    if (store) {
      store.set("ALL_ROWS", rows);
    }
    return rows;
  } catch (err: any) {
    console.warn("[konten] D1_QUERY_ERROR: kode=QUERY_FAILED");
    return null;
  }
}

/**
 * Mengambil profil identitas resmi sekolah (tunggal)
 */
export async function getProfil(): Promise<ProfilSekolah> {
  const store = requestCache.getStore();
  if (store && store.has("profilSekolah")) {
    return store.get("profilSekolah");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const row = rows.find((r) => r.tipe === "profilSekolah" || r.id === "profilSekolah");
    if (row) {
      try {
        const parsed = JSON.parse(row.data);
        const valid = validateProfilSekolah(parsed);
        if (valid) {
          if (store) store.set("profilSekolah", valid);
          return valid;
        } else {
          console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_PROFIL id=" + row.id);
        }
      } catch {
        console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_PROFIL_FAILED id=" + row.id);
      }
    }
  }

  const fallback = validateProfilSekolah(rawSekolah) || (rawSekolah as any);
  if (store) store.set("profilSekolah", fallback);
  return fallback;
}

/**
 * Mengambil informasi kontak dan lokasi sekolah (tunggal)
 */
export async function getKontak(): Promise<Kontak> {
  const store = requestCache.getStore();
  if (store && store.has("kontak")) {
    return store.get("kontak");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const row = rows.find((r) => r.tipe === "kontak" || r.id === "kontak");
    if (row) {
      try {
        const parsed = JSON.parse(row.data);
        const valid = validateKontak(parsed);
        if (valid) {
          if (store) store.set("kontak", valid);
          return valid;
        } else {
          console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_KONTAK id=" + row.id);
        }
      } catch {
        console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_KONTAK_FAILED id=" + row.id);
      }
    }
  }

  const fallback = validateKontak(rawKontak) || (rawKontak as any);
  if (store) store.set("kontak", fallback);
  return fallback;
}

/**
 * Mengambil visi, misi, dan tujuan sekolah (tunggal)
 */
export async function getVisiMisi(): Promise<VisiMisi> {
  const store = requestCache.getStore();
  if (store && store.has("visiMisi")) {
    return store.get("visiMisi");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const row = rows.find((r) => r.tipe === "visiMisi" || r.id === "visiMisi");
    if (row) {
      try {
        const parsed = JSON.parse(row.data);
        const valid = validateVisiMisi(parsed);
        if (valid) {
          if (store) store.set("visiMisi", valid);
          return valid;
        } else {
          console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_VISI_MISI id=" + row.id);
        }
      } catch {
        console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_VISI_MISI_FAILED id=" + row.id);
      }
    }
  }

  const fallback = validateVisiMisi(rawVisiMisi) || (rawVisiMisi as any);
  if (store) store.set("visiMisi", fallback);
  return fallback;
}

/**
 * Mengambil daftar butir keunggulan sekolah (daftar berurutan)
 */
export async function getKeunggulan(): Promise<Keunggulan[]> {
  const store = requestCache.getStore();
  if (store && store.has("keunggulan")) {
    return store.get("keunggulan");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const matched = rows.filter((r) => r.tipe === "keunggulan");
    if (matched.length > 0) {
      const items: Keunggulan[] = [];
      for (const r of matched) {
        try {
          const parsed = JSON.parse(r.data);
          const valid = validateKeunggulan(parsed);
          if (valid) {
            items.push(valid);
          } else {
            console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_ENTRY tipe=keunggulan id=" + r.id);
          }
        } catch {
          console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_FAILED tipe=keunggulan id=" + r.id);
        }
      }
      items.sort((a, b) => a.urutan - b.urutan);
      if (store) store.set("keunggulan", items);
      return items;
    }
  }

  const fallbackList = ((rawKeunggulan as any).keunggulan || [])
    .map((k: any) => validateKeunggulan(k))
    .filter(Boolean) as Keunggulan[];
  fallbackList.sort((a, b) => a.urutan - b.urutan);
  if (store) store.set("keunggulan", fallbackList);
  return fallbackList;
}

/**
 * Mengambil struktur program belajar kelompok (tunggal)
 */
export async function getProgramBelajar(): Promise<ProgramBelajar> {
  const store = requestCache.getStore();
  if (store && store.has("programBelajar")) {
    return store.get("programBelajar");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const row = rows.find((r) => r.tipe === "programBelajar" || r.id === "programBelajar");
    if (row) {
      try {
        const parsed = JSON.parse(row.data);
        const valid = validateProgramBelajar(parsed);
        if (valid) {
          if (store) store.set("programBelajar", valid);
          return valid;
        } else {
          console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_PROGRAM_BELAJAR id=" + row.id);
        }
      } catch {
        console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_PROGRAM_BELAJAR_FAILED id=" + row.id);
      }
    }
  }

  const fallback = validateProgramBelajar(rawProgram) || { kelompok: [] };
  if (store) store.set("programBelajar", fallback);
  return fallback;
}

/**
 * Mengambil daftar koleksi butir program kegiatan (rutin & tahunan)
 */
export async function getProgramKegiatan(): Promise<ProgramKegiatan[]> {
  const store = requestCache.getStore();
  if (store && store.has("programKegiatan")) {
    return store.get("programKegiatan");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const matched = rows.filter((r) => r.tipe === "programKegiatan");
    if (matched.length > 0) {
      const items: ProgramKegiatan[] = [];
      for (const r of matched) {
        try {
          const parsed = JSON.parse(r.data);
          const valid = validateProgramKegiatan(parsed);
          if (valid) {
            items.push(valid);
          } else {
            console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_ENTRY tipe=programKegiatan id=" + r.id);
          }
        } catch {
          console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_FAILED tipe=programKegiatan id=" + r.id);
        }
      }
      items.sort((a, b) => a.urutan - b.urutan);
      if (store) store.set("programKegiatan", items);
      return items;
    }
  }

  const fallbackList = ((rawProgram as any).kegiatan || [])
    .map((k: any) => validateProgramKegiatan(k))
    .filter(Boolean) as ProgramKegiatan[];
  fallbackList.sort((a, b) => a.urutan - b.urutan);
  if (store) store.set("programKegiatan", fallbackList);
  return fallbackList;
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
  const store = requestCache.getStore();
  if (store && store.has("guru")) {
    return store.get("guru");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const matched = rows.filter((r) => r.tipe === "guru");
    if (matched.length > 0) {
      const items: GuruStaf[] = [];
      for (const r of matched) {
        try {
          const parsed = JSON.parse(r.data);
          const valid = validateGuruStaf(parsed);
          if (valid) {
            if (valid.tampilkan) items.push(valid);
          } else {
            console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_ENTRY tipe=guru id=" + r.id);
          }
        } catch {
          console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_FAILED tipe=guru id=" + r.id);
        }
      }
      items.sort((a, b) => a.urutan - b.urutan);
      if (store) store.set("guru", items);
      return items;
    }
  }

  const fallbackList = ((rawGuru as any).guruStaf || [])
    .map((g: any) => validateGuruStaf(g))
    .filter((g: any) => g && g.tampilkan) as GuruStaf[];
  fallbackList.sort((a, b) => a.urutan - b.urutan);
  if (store) store.set("guru", fallbackList);
  return fallbackList;
}

/**
 * Mengambil seluruh dokumentasi kegiatan sekolah yang aktif ditampilkan
 */
export async function getKegiatan(): Promise<Kegiatan[]> {
  const store = requestCache.getStore();
  if (store && store.has("kegiatan")) {
    return store.get("kegiatan");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const matched = rows.filter((r) => r.tipe === "kegiatan");
    if (matched.length > 0) {
      const items: Kegiatan[] = [];
      for (const r of matched) {
        try {
          const parsed = JSON.parse(r.data);
          const valid = validateKegiatan(parsed);
          if (valid) {
            if (valid.tampilkan && valid.foto && valid.foto.length > 0) {
              items.push(valid);
            }
          } else {
            console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_ENTRY tipe=kegiatan id=" + r.id);
          }
        } catch {
          console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_FAILED tipe=kegiatan id=" + r.id);
        }
      }
      if (store) store.set("kegiatan", items);
      return items;
    }
  }

  const fallbackList = ((rawKegiatan as any).kegiatan || [])
    .map((k: any) => validateKegiatan(k))
    .filter((k: any) => k && k.tampilkan && k.foto && k.foto.length > 0) as Kegiatan[];
  if (store) store.set("kegiatan", fallbackList);
  return fallbackList;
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
  const store = requestCache.getStore();
  if (store && store.has("fasilitas")) {
    return store.get("fasilitas");
  }

  const rows = await getAllKontenRows();
  if (rows) {
    const matched = rows.filter((r) => r.tipe === "fasilitas");
    if (matched.length > 0) {
      const items: Fasilitas[] = [];
      for (const r of matched) {
        try {
          const parsed = JSON.parse(r.data);
          const valid = validateFasilitas(parsed);
          if (valid) {
            if (valid.tampilkan) items.push(valid);
          } else {
            console.warn("[konten] VALIDATION_SKIPPED: kode=INVALID_ENTRY tipe=fasilitas id=" + r.id);
          }
        } catch {
          console.warn("[konten] JSON_PARSE_ERROR: kode=PARSE_FAILED tipe=fasilitas id=" + r.id);
        }
      }
      items.sort((a, b) => a.urutan - b.urutan);
      if (store) store.set("fasilitas", items);
      return items;
    }
  }

  const fallbackList = ((rawFasilitas as any).fasilitas || [])
    .map((f: any) => validateFasilitas(f))
    .filter((f: any) => f && f.tampilkan) as Fasilitas[];
  fallbackList.sort((a, b) => a.urutan - b.urutan);
  if (store) store.set("fasilitas", fallbackList);
  return fallbackList;
}

export const rawPendaftaranData = rawPendaftaran;

/**
 * Mengambil data konfigurasi formulir pendaftaran murid
 */
export async function getPendaftaran(): Promise<typeof rawPendaftaran> {
  return rawPendaftaran;
}
