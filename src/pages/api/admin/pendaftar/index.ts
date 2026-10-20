import type { APIRoute } from "astro";
import { getDb } from "../../../../lib/konten";
import {
  getAuthSecrets,
  isAuthConfigured,
  getSessionCookieFromRequest,
  validateSession,
} from "../../../../lib/auth";
import { getPendaftarList } from "../../../../lib/pendaftar";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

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
  const session = await validateSession(db, cookie, sesiKunci || "");

  if (!session) {
    return new Response(
      JSON.stringify({ ok: false, kode: "TIDAK_TERAUTENTIKASI", pesan: "Sesi tidak valid." }),
      { status: 401, headers: SECURITY_HEADERS }
    );
  }

  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get("page") || "1", 10) || 1;
  const limit = parseInt(url.searchParams.get("limit") || "25", 10) || 25;
  const q = url.searchParams.get("q") || "";
  const status = url.searchParams.get("status") || "semua";

  const result = await getPendaftarList(db, { page, limit, q, status });

  return new Response(JSON.stringify({ ok: true, ...result }), {
    status: 200,
    headers: SECURITY_HEADERS,
  });
};
