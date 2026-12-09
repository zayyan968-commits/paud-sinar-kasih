import type { APIRoute } from "astro";
import { resolveDb, isD1Available } from "../../../../lib/db";
import { getSessionCookie, validateSession, recordActivity } from "../../../../lib/auth";

export const prerender = false;

// Helper escape XML Spreadsheet
function xmlEscape(val: any): string {
  if (val === null || val === undefined || val === "") return "-";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Helper sanitasi CSV Formula Injection (mencegah eksekusi rumus Excel dari input pengguna)
function sanitizeCsvText(val: any): string {
  if (val === null || val === undefined) return "";
  const str = String(val);
  // Netralkan awalan karakter formula (=, +, -, @, tab, CR) dengan petik tunggal
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

// Helper escape field CSV standar
function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  const safe = sanitizeCsvText(val);
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

// Helper khusus kolom sistem terkontrol (ID, tanggal, WA) agar tidak berubah jadi notasi ilmiah di Excel
function escapeCsvControlledText(val: any): string {
  if (val === null || val === undefined || val === "") return '""';
  const cleaned = String(val).replace(/["\r\n]/g, "");
  return `="${cleaned}"`;
}

// Helper format tanggal ke WITA (bersih tanpa koma agar parsing kolom spreadsheet sempurna)
function formatWitaDate(isoString: string): string {
  if (!isoString) return "-";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;

    const parts = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(d);

    const day = parts.find((p) => p.type === "day")?.value || "";
    const month = parts.find((p) => p.type === "month")?.value || "";
    const year = parts.find((p) => p.type === "year")?.value || "";
    const hour = parts.find((p) => p.type === "hour")?.value || "";
    const minute = parts.find((p) => p.type === "minute")?.value || "";
    const second = parts.find((p) => p.type === "second")?.value || "";

    return `${day}/${month}/${year} ${hour}:${minute}:${second} WITA`;
  } catch {
    return isoString;
  }
}

// Pembangun berkas resmi Microsoft Excel XML Spreadsheet 2003 (.xls)
function buildExcelXml(rows: any[], todayStr: string): string {
  const headers = [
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
  ];

  const colWidths = [45, 175, 155, 150, 105, 125, 150, 125, 140, 180, 135, 180];

  const xml: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
    ' xmlns:o="urn:schemas-microsoft-com:office:office"',
    ' xmlns:x="urn:schemas-microsoft-com:office:excel"',
    ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"',
    ' xmlns:html="http://www.w3.org/TR/REC-html40">',
    ' <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">',
    '  <Author>PAUD Sinar Kasih</Author>',
    `  <Created>${todayStr}T00:00:00Z</Created>`,
    '  <Company>PAUD Sinar Kasih Kupang</Company>',
    ' </DocumentProperties>',
    ' <Styles>',
    '  <Style ss:ID="Default" ss:Name="Normal">',
    '   <Alignment ss:Vertical="Center"/>',
    '   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#1E293B"/>',
    '  </Style>',
    '  <Style ss:ID="Title">',
    '   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>',
    '   <Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#047857"/>',
    '  </Style>',
    '  <Style ss:ID="Subtitle">',
    '   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>',
    '   <Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#64748B"/>',
    '  </Style>',
    '  <Style ss:ID="Header">',
    '   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>',
    '   <Borders>',
    '    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#065F46"/>',
    '    <Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#065F46"/>',
    '    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#065F46"/>',
    '    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#065F46"/>',
    '   </Borders>',
    '   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>',
    '   <Interior ss:Color="#047857" ss:Pattern="Solid"/>',
    '  </Style>',
    '  <Style ss:ID="CellLeft">',
    '   <Alignment ss:Vertical="Center"/>',
    '   <Borders>',
    '    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '   </Borders>',
    '  </Style>',
    '  <Style ss:ID="CellCenter">',
    '   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>',
    '   <Borders>',
    '    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '    <Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '    <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>',
    '   </Borders>',
    '  </Style>',
    ' </Styles>',
    ' <Worksheet ss:Name="Data Pendaftar">',
    '  <Table ss:DefaultRowHeight="22">',
  ];

  colWidths.forEach((w) => {
    xml.push(`   <Column ss:AutoFitWidth="0" ss:Width="${w}"/>`);
  });

  xml.push('   <Row ss:Height="30">');
  xml.push('    <Cell ss:MergeAcross="11" ss:StyleID="Title"><Data ss:Type="String">REKAPITULASI PENDAFTARAN MURID BARU - PAUD SINAR KASIH</Data></Cell>');
  xml.push('   </Row>');

  xml.push('   <Row ss:Height="18">');
  xml.push(`    <Cell ss:MergeAcross="11" ss:StyleID="Subtitle"><Data ss:Type="String">Laporan Resmi • Tanggal Ekspor: ${todayStr} WITA • Total: ${rows.length} Pendaftar</Data></Cell>`);
  xml.push('   </Row>');
  xml.push('   <Row ss:Height="8"/>');

  xml.push('   <Row ss:Height="26">');
  headers.forEach((h) => {
    xml.push(`    <Cell ss:StyleID="Header"><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`);
  });
  xml.push('   </Row>');

  rows.forEach((r, idx) => {
    const statusLabel =
      r.status === "baru"
        ? "Pendaftar Baru"
        : r.status === "dihubungi"
        ? "Sudah Dihubungi"
        : r.status === "selesai"
        ? "Selesai Diterima"
        : r.status;

    xml.push('   <Row ss:Height="22">');
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="Number">${idx + 1}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.id)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${xmlEscape(formatWitaDate(r.dibuat_pada))}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.nama_anak)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${xmlEscape(r.tanggal_lahir)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${xmlEscape(r.jenjang)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.nama_ortu)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${xmlEscape(r.whatsapp)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.email)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.catatan)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellCenter"><Data ss:Type="String">${xmlEscape(statusLabel)}</Data></Cell>`);
    xml.push(`    <Cell ss:StyleID="CellLeft"><Data ss:Type="String">${xmlEscape(r.catatan_admin)}</Data></Cell>`);
    xml.push('   </Row>');
  });

  xml.push('  </Table>');
  xml.push(' </Worksheet>');
  xml.push('</Workbook>');

  return xml.join('\r\n');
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
  const format = (url.searchParams.get("format") || "csv").toLowerCase();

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

    const todayStr = new Date().toISOString().slice(0, 10);

    await recordActivity(
      db,
      currentUsername,
      currentRole,
      "Unduh Data Pendaftar",
      `Mengunduh ${rows.length} data pendaftar dalam format ${format === "excel" || format === "xls" ? "Excel (.xls)" : "CSV"}`
    );

    // CABANG 1: Format Excel Asli (.xls)
    if (format === "excel" || format === "xls") {
      const excelXmlContent = buildExcelXml(rows, todayStr);
      const excelFilename = `data-pendaftar-paud-sinar-kasih-${todayStr}.xls`;

      return new Response(excelXmlContent, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.ms-excel; charset=utf-8",
          "Content-Disposition": `attachment; filename="${excelFilename}"`,
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      });
    }

    // CABANG 2: Format CSV dengan Direktif sep=, dan UTF-8 BOM
    // Kompatibel 100% dengan Microsoft Excel di Windows (termasuk locale Indonesia), Google Sheets, LibreOffice, dan pengujian otomatis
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
      const statusLabel =
        r.status === "baru"
          ? "Pendaftar Baru"
          : r.status === "dihubungi"
          ? "Sudah Dihubungi"
          : r.status === "selesai"
          ? "Selesai Diterima"
          : r.status;

      return [
        escapeCsv(idx + 1),
        escapeCsvControlledText(r.id), // ID unik pendaftar tetap utuh sebagai teks
        escapeCsv(formatWitaDate(r.dibuat_pada)),
        escapeCsv(r.nama_anak),
        escapeCsvControlledText(r.tanggal_lahir), // Mencegah sel tanggal menyusut menjadi ###### di Excel
        escapeCsv(r.jenjang),
        escapeCsv(r.nama_ortu),
        r.whatsapp ? escapeCsvControlledText(r.whatsapp) : '""', // Mencegah nomor WA berubah jadi notasi ilmiah
        escapeCsv(r.email || ""),
        escapeCsv(r.catatan || ""),
        escapeCsv(statusLabel),
        escapeCsv(r.catatan_admin || ""),
      ].join(",");
    });

    // BOM (\uFEFF) + direktif sep=,\r\n memastikan Excel di semua regional settings (termasuk Indonesia) memisahkan kolom secara otomatis
    const BOM = "\uFEFF";
    const csvContent = BOM + "sep=,\r\n" + [headerRow, ...dataRows].join("\r\n");
    const csvFilename = `data-pendaftar-paud-sinar-kasih-${todayStr}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${csvFilename}"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: any) {
    console.error("[pendaftar/unduh] GET error:", err);
    return new Response("Gagal memproses data unduhan.", { status: 500 });
  }
};
