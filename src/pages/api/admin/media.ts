import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  getSessionCookieFromRequest,
  validateSession,
  validateCsrf,
} from "../../../lib/auth";
import {
  saveMedia,
  deleteMedia,
  checkMediaReference,
  getMediaStorageStats,
  verifyWebpBytes,
} from "../../../lib/media";
import { isMediaInArsip } from "../../../lib/sampah";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

/**
 * GET: Mengambil statistik media dan daftar berkas statis yang tersedia
 */
export const GET: APIRoute = async ({ request }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  const stats = await getMediaStorageStats(db);

  // Daftar berkas statis yang ada di public/
  const berkasStatis = [
    "/images/logo-paud.png",
    "/placeholders/placeholder-foto-sekolah.svg",
    "/placeholders/placeholder-kepala-sekolah.svg",
    "/placeholders/placeholder-foto-guru.svg",
    "/placeholders/placeholder-fasilitas.svg",
    "/placeholders/placeholder-kegiatan.svg",
    "/images/galeri/edukasi-cara-menyikat-gigi.jpg",
    "/images/galeri/field-school-pengenalan-profesi-1.jpg",
    "/images/galeri/field-school-pengenalan-profesi-2.jpg",
    "/images/galeri/foto-bersama-puskesmas-bakunase.jpg",
    "/images/galeri/ibadah-perayaan-natal-keluarga.jpg",
    "/images/galeri/kebersamaan-cfd-gedung-sasando.jpg",
    "/images/galeri/kegiatan-cooking-class-anak.jpg",
    "/images/galeri/kunjungan-gereja-katolik.jpg",
    "/images/galeri/kunjungan-rumah-ibadah-masjid.jpg",
    "/images/galeri/kunjungan-rumah-ibadah-vihara.jpg",
    "/images/galeri/kunjungan-tempat-ibadah-konghucu.jpg",
    "/images/galeri/pemeriksaan-gigi-antre-puskesmas.jpg",
    "/images/galeri/pentas-seni-syukur-natal.jpg",
    "/images/galeri/semarak-kemerdekaan-17-agustus.jpg",
    "/images/galeri/senam-pagi-cfd.jpg",
  ];

  // Ambil daftar foto yang diunggah ke D1
  let fotoD1: Array<{ id: string; ukuran: number; dibuat_pada: string }> = [];
  try {
    const rows = await db
      .prepare(
        "SELECT id, ukuran, dibuat_pada FROM media WHERE varian = 'besar' ORDER BY dibuat_pada DESC LIMIT 100"
      )
      .all();
    fotoD1 = (rows?.results as any[]) || [];
  } catch {}

  return new Response(
    JSON.stringify({
      ok: true,
      stats,
      berkasStatis,
      fotoD1,
    }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};

/**
 * POST: Mengunggah berkas foto WebP (varian besar dan kecil)
 */
export const POST: APIRoute = async ({ request }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  // Verifikasi CSRF (Origin dan Token)
  const csrf = await validateCsrf(request, session);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  let besarBytes: Uint8Array | null = null;
  let kecilBytes: Uint8Array | null = null;
  let customId = "";
  let lebarBesar = 0;
  let tinggiBesar = 0;
  let lebarKecil = 0;
  let tinggiKecil = 0;

  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await request.formData();
      const fileBesar = formData.get("besar") as File | null;
      const fileKecil = formData.get("kecil") as File | null;
      customId = (formData.get("id") as string) || "";
      lebarBesar = Number(formData.get("lebarBesar") || 0);
      tinggiBesar = Number(formData.get("tinggiBesar") || 0);
      lebarKecil = Number(formData.get("lebarKecil") || 0);
      tinggiKecil = Number(formData.get("tinggiKecil") || 0);

      if (!fileBesar || !fileKecil) {
        return new Response(
          JSON.stringify({ ok: false, kode: "DATA_TIDAK_LENGKAP", pesan: "Varian foto besar dan kecil wajib disertakan." }),
          { status: 400, headers: SECURITY_HEADERS }
        );
      }

      besarBytes = new Uint8Array(await fileBesar.arrayBuffer());
      kecilBytes = new Uint8Array(await fileKecil.arrayBuffer());
    } catch {
      return new Response(
        JSON.stringify({ ok: false, kode: "GANGGUAN_DATA", pesan: "Gagal memproses data formulir." }),
        { status: 400, headers: SECURITY_HEADERS }
      );
    }
  } else if (contentType.includes("application/json")) {
    try {
      const json = await request.json();
      customId = json.id || "";
      if (!json.besarBase64 || !json.kecilBase64) {
        return new Response(
          JSON.stringify({ ok: false, kode: "DATA_TIDAK_LENGKAP", pesan: "Data foto Base64 wajib disertakan." }),
          { status: 400, headers: SECURITY_HEADERS }
        );
      }

      besarBytes = Uint8Array.from(atob(json.besarBase64), (c) => c.charCodeAt(0));
      kecilBytes = Uint8Array.from(atob(json.kecilBase64), (c) => c.charCodeAt(0));
      lebarBesar = Number(json.lebarBesar || 0);
      tinggiBesar = Number(json.tinggiBesar || 0);
      lebarKecil = Number(json.lebarKecil || 0);
      tinggiKecil = Number(json.tinggiKecil || 0);
    } catch {
      return new Response(
        JSON.stringify({ ok: false, kode: "JSON_TIDAK_VALID", pesan: "Format JSON tidak valid." }),
        { status: 400, headers: SECURITY_HEADERS }
      );
    }
  } else {
    return new Response(
      JSON.stringify({ ok: false, kode: "CONTENT_TYPE_DITOLAK", pesan: "Tipe konten harus multipart/form-data atau application/json." }),
      { status: 415, headers: SECURITY_HEADERS }
    );
  }

  if (!besarBytes || !kecilBytes) {
    return new Response(
      JSON.stringify({ ok: false, kode: "DATA_KOSONG", pesan: "Berkas foto tidak ditemukan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Verifikasi byte awal berkas WebP (magic bytes RIFF ... WEBP)
  if (!verifyWebpBytes(besarBytes)) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "FORMAT_TIDAK_VALID",
        pesan: "Berkas bukan format WebP yang valid (byte awal tidak sesuai).",
      }),
      { status: 422, headers: SECURITY_HEADERS }
    );
  }

  if (!verifyWebpBytes(kecilBytes)) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "FORMAT_TIDAK_VALID",
        pesan: "Varian kecil bukan format WebP yang valid.",
      }),
      { status: 422, headers: SECURITY_HEADERS }
    );
  }

  // Generate ID acak jika tidak disertakan
  const mediaId = customId && /^[a-zA-Z0-9_-]{4,64}$/.test(customId)
    ? customId
    : crypto.randomUUID().replace(/-/g, "").slice(0, 16);

  const result = await saveMedia(
    db,
    mediaId,
    besarBytes,
    kecilBytes,
    lebarBesar,
    tinggiBesar,
    lebarKecil,
    tinggiKecil
  );

  if (!result.ok) {
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_SIMPAN", pesan: result.error }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      id: mediaId,
      path: `/media/${mediaId}`,
      pathKecil: `/media/${mediaId}?varian=kecil`,
      pesan: "Foto berhasil diunggah dan disimpan ke database.",
    }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};

/**
 * DELETE: Menghapus foto dari tabel media
 */
export const DELETE: APIRoute = async ({ request }) => {
  if (!isAuthConfigured()) {
    return new Response(
      JSON.stringify({ ok: false, kode: "LAYANAN_TIDAK_SIAP", pesan: "Autentikasi belum dikonfigurasi." }),
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);
  const session = await validateSession(db, cookie, sesiKunci!);

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  const csrf = await validateCsrf(request, session);
  if (!csrf.valid) {
    return new Response(
      JSON.stringify({ ok: false, kode: "CSRF_DITOLAK", pesan: csrf.alasan }),
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  let mediaId = "";
  let force = false;

  try {
    const body = await request.json();
    mediaId = body.id || "";
    force = Boolean(body.force);
  } catch {
    const url = new URL(request.url);
    mediaId = url.searchParams.get("id") || "";
    force = url.searchParams.get("force") === "true";
  }

  if (!mediaId) {
    return new Response(
      JSON.stringify({ ok: false, kode: "ID_TIDAK_VALID", pesan: "ID media wajib disertakan." }),
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  // Periksa apakah foto masih dirujuk di konten aktif
  const refs = await checkMediaReference(db, mediaId);
  if (refs.length > 0 && !force) {
    return new Response(
      JSON.stringify({
        ok: false,
        kode: "MEDIA_MASIH_DIRUJUK",
        pesan: `Foto masih digunakan pada ${refs.length} entri konten (${refs.map((r) => r.id).join(", ")}). Gunakan konfirmasi hapus paksa jika ingin tetap menghapus.`,
        rujukan: refs,
      }),
      { status: 409, headers: SECURITY_HEADERS }
    );
  }

  const deleted = await deleteMedia(db, mediaId);
  if (!deleted) {
    return new Response(
      JSON.stringify({ ok: false, kode: "GAGAL_HAPUS", pesan: "Gagal menghapus foto dari database." }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }

  return new Response(
    JSON.stringify({ ok: true, pesan: "Foto berhasil dihapus." }),
    { status: 200, headers: SECURITY_HEADERS }
  );
};
