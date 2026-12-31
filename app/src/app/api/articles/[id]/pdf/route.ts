import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getArticleById, getPdfDir, getPool, incrementArticleDownloads } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";
import { checkRateLimit, getClientIp, getPdfDirTotalSize, MAX_TOTAL_PDF_BYTES } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit("pdf_read", ip, 60, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan PDF. Coba lagi sebentar." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const id = Number(context.params.id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  const article = await getArticleById(id);
  if (!article) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }
  if (article.status !== "published" && !isAdminAuthenticated()) {
    return NextResponse.json({ error: "Artikel belum diterbitkan." }, { status: 403 });
  }

  const filePath = path.join(getPdfDir(), path.basename(article.pdf_filename));
  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return NextResponse.json({ error: "File PDF tidak ditemukan di server." }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: "File PDF tidak ditemukan di server." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const isDownload = searchParams.get("download") === "1";
  if (isDownload) {
    await incrementArticleDownloads(article.id);
  }

  const nodeStream = fs.createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  const downloadName = (article.pdf_original_name || `${article.slug}.pdf`).replace(/[^A-Za-z0-9._ -]/g, "_");
  const cacheControl =
    article.status === "published" && !isDownload
      ? "public, max-age=300"
      : "private, no-store";

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(stat.size),
      "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${downloadName}"`,
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'; object-src 'self'",
    },
  });
}

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await ensureSchema();
    const id = Number(context.params.id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "ID artikel tidak valid." }, { status: 400 });
    }

    const existing = await getArticleById(id, true);
    if (!existing) {
      return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
    }

    const form = await req.formData();
    const file = form.get("pdf");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File PDF baru wajib dipilih." }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "Ukuran file PDF maksimal 25 MB." }, { status: 400 });
    }

    const projectedSize = Math.max(0, getPdfDirTotalSize() - existing.pdf_size) + file.size;
    if (projectedSize > MAX_TOTAL_PDF_BYTES) {
      return NextResponse.json(
        { error: "Kuota penyimpanan PDF server sudah penuh (maks 10 GB)." },
        { status: 507 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json(
        { error: "File yang diunggah bukan dokumen PDF yang valid." },
        { status: 400 }
      );
    }

    const pdfDir = getPdfDir();
    const safeFileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${existing.slug.slice(0, 40)}.pdf`;
    fs.writeFileSync(path.join(pdfDir, safeFileName), buffer);

    await getPool().query(
      "UPDATE articles SET pdf_filename = $1, pdf_original_name = $2, pdf_size = $3 WHERE id = $4",
      [safeFileName, file.name || `${existing.slug}.pdf`, buffer.length, id]
    );

    const oldPath = path.join(pdfDir, path.basename(existing.pdf_filename));
    if (existing.pdf_filename !== safeFileName) {
      try {
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch {
        // ignore old file cleanup error
      }
    }

    return NextResponse.json({
      article: await getArticleById(id, true),
      message: "File PDF artikel berhasil diganti.",
    });
  } catch (err) {
    console.error("POST /api/articles/[id]/pdf error:", err);
    return NextResponse.json({ error: "Gagal mengganti file PDF." }, { status: 500 });
  }
}
