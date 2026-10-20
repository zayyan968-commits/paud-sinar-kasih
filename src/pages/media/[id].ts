import type { APIRoute } from "astro";
import { getDb } from "../../lib/konten";
import { getMedia } from "../../lib/media";

export const prerender = false;

export const GET: APIRoute = async ({ params, request }) => {
  const id = params.id;
  if (!id) {
    return new Response("ID media tidak valid", { status: 400 });
  }

  const url = new URL(request.url);
  const varianParam = url.searchParams.get("varian");
  const varian = varianParam === "kecil" ? "kecil" : "besar";

  const db = await getDb();
  if (!db) {
    return new Response("Basis data tidak tersedia", { status: 503 });
  }

  const media = await getMedia(db, id, varian);
  if (!media) {
    return new Response("Media tidak ditemukan", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(media.data, {
    status: 200,
    headers: {
      "Content-Type": media.tipe_mime || "image/webp",
      "Content-Length": String(media.ukuran),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
};
