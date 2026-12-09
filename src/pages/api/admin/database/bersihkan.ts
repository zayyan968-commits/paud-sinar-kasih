import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../../lib/db";
import { getSessionCookie, validateSession, validateCsrf, recordActivity } from "../../../../lib/auth";
import { bersihkanArsipKedaluwarsa } from "../../../../lib/sampah";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const cookieHeader = request.headers.get("Cookie");
  const token = getSessionCookie(cookieHeader);
  const db = await resolveDb(locals);

  if (!token) {
    return new Response(JSON.stringify({ error: "Sesi tidak ditemukan" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const session = await validateSession(db, token);
  if (!session) {
    return new Response(JSON.stringify({ error: "Sesi tidak valid" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const admin = (locals as any)?.admin || (session.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  if (!admin || admin.peran !== "superadmin") {
    return new Response(JSON.stringify({ error: "Hanya Superadmin yang berhak melakukan pembersihan database" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const csrf = await validateCsrf(request, session);
  if (!csrf.valid) {
    return new Response(JSON.stringify({ error: csrf.alasan || "Permintaan ditolak (CSRF)" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!isD1Available(db)) {
    return new Response(JSON.stringify({ error: "Basis data D1 belum terhubung" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    // 1. Bersihkan sesi kedaluwarsa
    const resSesi = await db
      .prepare("DELETE FROM sesi WHERE kedaluwarsa_pada <= datetime('now')")
      .run();
    const sesiDihapus = resSesi.meta?.changes || 0;

    // 2. Bersihkan item arsip terhapus yang sudah lewat 7 hari
    const arsipDihapus = await bersihkanArsipKedaluwarsa(db);

    // 3. Deteksi dan bersihkan berkas foto tak terpakai (orphan media)
    // Ambil seluruh ID unik media yang terdaftar di basis data (skema: id, varian, tipe_mime, ukuran, lebar, tinggi, data, dibuat_pada)
    let mediaDihapus = 0;
    try {
      const mediaRows: any = await db.prepare("SELECT DISTINCT id FROM media").all();
      const allMedia = mediaRows.results || [];

      if (allMedia.length > 0) {
        // Ambil seluruh teks konten
        const kontenRows: any = await db.prepare("SELECT data FROM konten").all();
        const combinedKonten = (kontenRows.results || []).map((r: any) => r.data).join(" ");

        // Ambil juga seluruh arsip terhapus yang masih dalam masa retensi 7 hari
        const arsipRows: any = await db.prepare("SELECT payload_json FROM arsip_terhapus WHERE kedaluwarsa_pada > datetime('now')").all();
        const combinedArsip = (arsipRows.results || []).map((r: any) => r.payload_json).join(" ");

        const combinedUsage = `${combinedKonten} ${combinedArsip}`;

        const orphanIds: string[] = [];
        for (const item of allMedia) {
          const mediaId = String(item.id || "").trim();
          if (mediaId && !combinedUsage.includes(mediaId) && !combinedUsage.includes(`/media/${mediaId}`)) {
            orphanIds.push(mediaId);
          }
        }

        if (orphanIds.length > 0) {
          // Hapus seluruh varian media yatim (besar & kecil) berdasarkan id
          for (const mId of orphanIds) {
            await db.prepare("DELETE FROM media WHERE id = ?").bind(mId).run();
          }
          mediaDihapus = orphanIds.length;
        }
      }
    } catch (e) {
      console.warn("Pemeriksaan foto tak terpakai dilewati / gagal:", e);
    }

    // Catat log aktivitas
    await recordActivity(
      db,
      admin.username,
      admin.peran,
      "Pembersihan Database",
      `Berhasil menghapus ${sesiDihapus} sesi kedaluwarsa, ${arsipDihapus} arsip lewat 7 hari, dan ${mediaDihapus} berkas foto tak terpakai.`
    );

    return new Response(
      JSON.stringify({
        success: true,
        ok: true,
        sesiDihapus,
        arsipDihapus,
        mediaDihapus,
        message: `Pembersihan selesai: ${sesiDihapus} sesi kedaluwarsa, ${arsipDihapus} arsip lewat 7 hari, dan ${mediaDihapus} foto tak terpakai berhasil dihapus.`,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("[database/bersihkan] POST error:", err);
    return new Response(
      JSON.stringify({ error: "Gagal membersihkan database" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
