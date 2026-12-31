import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getDataDir } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const filePath = path.join(getDataDir(), "templates", "Template-Artikel-JurnalKita.docx");
  try {
    const buffer = fs.readFileSync(filePath);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": 'attachment; filename="Template-Artikel-JurnalKita.docx"',
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File template tidak ditemukan." }, { status: 404 });
  }
}
