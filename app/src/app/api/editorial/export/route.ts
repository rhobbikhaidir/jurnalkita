import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { listArticles } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const articles = await listArticles({ status: "all", sort: "newest", includeContacts: true });
  const header = [
    "ID",
    "Status",
    "Judul",
    "Penulis",
    "NIM",
    "No. WhatsApp",
    "Email",
    "Dosen Pengampu",
    "Kategori",
    "Edisi",
    "Kata Kunci",
    "Views",
    "Downloads",
    "Tanggal Submit",
    "Tanggal Terbit",
  ];

  const rows = articles.map((a) => [
    a.id,
    a.status,
    a.title,
    a.authors.map((x) => x.name).join("; "),
    a.authors.map((x) => x.nim).filter(Boolean).join("; "),
    a.contact_whatsapp || "",
    a.contact_email || "",
    a.lecturer,
    a.category_name || "",
    a.issue_label || "",
    a.keywords,
    a.views,
    a.downloads,
    a.submitted_at,
    a.published_at || "",
  ]);

  const csv =
    "\uFEFF" +
    [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rekap-jurnal-kelas.csv"',
    },
  });
}
