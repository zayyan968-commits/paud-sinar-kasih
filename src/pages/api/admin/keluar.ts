import type { APIRoute } from "astro";
import { getDb } from "../../../lib/konten";
import {
  getAuthSecrets,
  getSessionCookieFromRequest,
  validateSession,
  destroySession,
  clearSessionCookieHeader,
  recordActivity,
} from "../../../lib/auth";

export const prerender = false;

const SECURITY_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export const POST: APIRoute = async ({ request }) => {
  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);

  if (sesiKunci && cookie) {
    const session = await validateSession(db, cookie, sesiKunci);
    if (session?.data?.impersonator) {
      const imp = session.data.impersonator;
      await recordActivity(
        db,
        imp.username || "superadmin",
        "superadmin",
        "IMPERSONASI_AKHIR",
        `Mengakhiri sesi ambil alih akun ${session.username} (${session.nama_tampilan}) lewat tombol keluar`
      );
    }
    await destroySession(db, cookie, sesiKunci);
  }

  const accept = request.headers.get("accept") || "";
  const contentType = request.headers.get("content-type") || "";
  const isFormSubmit =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data") ||
    request.headers.get("sec-fetch-dest") === "document" ||
    (accept.includes("text/html") && !accept.includes("application/json"));

  if (isFormSubmit) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/admin/masuk",
        "Set-Cookie": clearSessionCookieHeader(),
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      pesan: "Logout berhasil.",
      redirect: "/admin/masuk",
    }),
    {
      status: 200,
      headers: {
        ...SECURITY_HEADERS,
        "Set-Cookie": clearSessionCookieHeader(),
      },
    }
  );
};

export const GET: APIRoute = async ({ request }) => {
  const db = await getDb();
  const { sesiKunci } = getAuthSecrets();
  const cookie = getSessionCookieFromRequest(request);

  if (sesiKunci && cookie) {
    const session = await validateSession(db, cookie, sesiKunci);
    if (session?.data?.impersonator) {
      const imp = session.data.impersonator;
      await recordActivity(
        db,
        imp.username || "superadmin",
        "superadmin",
        "IMPERSONASI_AKHIR",
        `Mengakhiri sesi ambil alih akun ${session.username} (${session.nama_tampilan}) lewat tombol keluar`
      );
    }
    await destroySession(db, cookie, sesiKunci);
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: "/admin/masuk",
      "Set-Cookie": clearSessionCookieHeader(),
      "Cache-Control": "no-store",
    },
  });
};
