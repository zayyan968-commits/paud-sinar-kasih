import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../../lib/db";
import { getSessionCookie, validateSession, recordActivity } from "../../../../lib/auth";

export const prerender = false;

// Helper escape field CSV
function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

// Helper format tanggal ke WITA
function formatWitaDate(isoString: string): string {
  if (!isoString) return "-";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(d) + " WITA";
  } catch {
    return isoString;
  }
}

export const GET: APIRoute = async ({ request, locals }) => {
  const cookieHeader = request.headers.get("Cookie");
  const token = getSessionCookie(cookieHeader);
  const db = await resolveDb(locals);

  if (!token) {
    return new Response("Sesi tidak ditemukan", { status: 401 });
  }

  const session = await validateSession(db, token);
  if (!session) {
    return new Response("Sesi tidak valid", { status: 401 });
  }

  const admin = (locals as any)?.admin || (session.data ? (typeof session.data === "string" ? JSON.parse(session.data) : session.data) : null);
  const currentUsername = admin?.username || "admin";
  const currentRole = admin?.peran || "admin";

  if (!isD1Available(db)) {
    return new Response("Basis data belum terhubung", { status: 503 });
  }

  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "semua";
  const q = url.searchParams.get("q") || "";

  try {
    let query = "SELECT id, dibuat_pada, nama_anak, tanggal_lahir, jenjang, nama_ortu, whatsapp, email, catatan, status, catatan_admin FROM pendaftar";
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (status && status !== "semua") {
      whereClauses.push("status = ?");
      params.push(status);
    }

    if (q && q.trim()) {
      whereClauses.push("(nama_anak LIKE ? OR nama_ortu LIKE ?)");
      const searchPattern = `%${q.trim()}%`;
      params.push(searchPattern, searchPattern);
    }

    if (whereClauses.length > 0) {
      query += ` WHERE ${whereClauses.join(" AND ")}`;
    }

    query += " ORDER BY dibuat_pada DESC";

    const stmt = db.prepare(query);
    const boundStmt = params.length > 0 ? stmt.bind(...params) : stmt;
    const res: any = await boundStmt.all();
    const rows = res.results || [];

    // Header CSV dengan UTF-8 BOM (\uFEFF) untuk kompatibilitas penuh Microsoft Excel
    const headerRow = [
      "No",
      "ID Pendaftar",
      "Waktu Mendaftar (WITA)",
      "Nama Anak",
      "Tanggal Lahir",
      "Kelompok / Jenjang",
      "Nama Orang Tua / Wali",
      "Nomor WhatsApp",
      "Email",
      "Catatan Orang Tua",
      "Status Pendaftaran",
      "Catatan Admin Sekolah",
    ].map(escapeCsv).join(",");

    const dataRows = rows.map((r: any, idx: number) => {
      return [
        idx + 1,
        r.id,
        formatWitaDate(r.dibuat_pada),
        r.nama_anak,
        r.tanggal_lahir,
        r.jenjang,
        r.nama_ortu,
        r.whatsapp ? `'${r.whatsapp}` : "", // Tanda petik tunggal agar Excel tidak memperlakukan 628... sebagai notasi ilmiah
        r.email || "",
        r.catatan || "",
        r.status === "baru" ? "Pendaftar Baru" : r.status === "dihubungi" ? "Sudah Dihubungi" : r.status === "selesai" ? "Selesai Diterima" : r.status,
        r.catatan_admin || "",
      ].map(escapeCsv).join(",");
    });

    // Gabungkan BOM + Header + Baris data dengan CRLF
    const BOM = "\uFEFF";
    const csvContent = BOM + [headerRow, ...dataRows].join("\r\n");

    const todayStr = new Date().toISOString().slice(0, 10);
    const filename = `data-pendaftar-paud-sinar-kasih-${todayStr}.csv`;

    await recordActivity(
      db,
      currentUsername,
      currentRole,
      "Unduh Data Pendaftar",
      `Mengunduh ${rows.length} data pendaftar dalam format CSV/Excel`
    );

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: any) {
    return new Response("Gagal memproses data: " + err.message, { status: 500 });
  }
};
