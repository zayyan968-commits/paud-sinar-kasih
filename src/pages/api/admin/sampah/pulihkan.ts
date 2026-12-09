import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../../lib/db";
import { getSessionCookie, validateSession, validateCsrf } from "../../../../lib/auth";
import { pulihkanDataTerhapus } from "../../../../lib/sampah";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const cookieHeader = request.headers.get("Cookie");
  const token = getSessionCookie(cookieHeader);
  const db = await resolveDb(locals);

  if (!token) {
    return new Response(JSON.stringify({ ok: false, error: "Sesi tidak ditemukan" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const session = await validateSession(db, token);
  if (!session) {
    return new Response(JSON.stringify({ ok: false, error: "Sesi tidak valid" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const admin = (locals as any)?.admin || (session.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  if (!admin || admin.peran !== "superadmin") {
    return new Response(
      JSON.stringify({ ok: false, error: "Hanya Superadmin yang berhak memulihkan data terhapus" }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ ok: false, error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: any = {};
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Format permintaan tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, session, body);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ ok: false, error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const id = Number(body.id);
  if (!id || isNaN(id)) {
    return new Response(JSON.stringify({ ok: false, error: "ID arsip tidak valid" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const res = await pulihkanDataTerhapus(db, id, admin.username, admin.peran);
  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false, error: res.pesan }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      success: true,
      pesan: res.pesan,
      judul: res.judul,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
};
