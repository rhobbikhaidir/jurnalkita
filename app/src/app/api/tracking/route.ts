import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getArticleByTrackingCode, getPdfDir, getPool } from "@/lib/db";
import {
  checkRateLimit,
  getClientIp,
  getPdfDirTotalSize,
  MAX_TOTAL_PDF_BYTES,
  verifyRecaptchaToken,
} from "@/lib/security";
import { notifyTelegramAdmin } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

function contactMatches(input: string, storedWa: string, storedEmail: string): boolean {
  const cleanInput = input.trim();
  if (!cleanInput) return false;

  if (storedEmail && cleanInput.toLowerCase() === storedEmail.trim().toLowerCase()) {
    return true;
  }

  const inputPhone = normalizePhone(cleanInput);
  const targetPhone = normalizePhone(storedWa);
  if (inputPhone.length >= 9 && targetPhone.length >= 9 && inputPhone === targetPhone) {
    return true;
  }

  return false;
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit("tracking_lookup", ip, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Terlalu banyak pencarian kode tracking. Coba lagi dalam ${rl.retryAfterSec} detik.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const code = (searchParams.get("code") || "").trim();
  if (!code) {
    return NextResponse.json({ error: "Masukkan kode tracking terlebih dahulu." }, { status: 400 });
  }

  const article = await getArticleByTrackingCode(code, false);
  if (!article) {
    return NextResponse.json(
      { error: "Kode tracking tidak ditemukan. Periksa kembali kode yang Anda masukkan." },
      { status: 404 }
    );
  }

  // Strictly return safe public fields only (never WA or Email)
  return NextResponse.json(
    {
      article: {
        tracking_code: article.tracking_code,
        title: article.title,
        status: article.status,
        review_note: article.review_note,
        submitted_at: article.submitted_at,
        published_at: article.published_at,
        slug: article.slug,
        pub_code: article.pub_code,
        category_name: article.category_name,
        issue_label: article.issue_label,
        class_name: article.class_name,
        authors: article.authors,
        pdf_original_name: article.pdf_original_name,
        pdf_size: article.pdf_size,
        can_revise: article.status === "rejected",
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema();
    const ip = getClientIp(req);
    const rl = checkRateLimit("tracking_revise", ip, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak percobaan unggah revisi. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const form = await req.formData();
    const trackingCode = String(form.get("trackingCode") || "").trim();
    const verifyContact = String(form.get("verifyContact") || "").trim();
    const recaptchaToken = String(form.get("recaptchaToken") || "");
    const file = form.get("pdf");

    const capCheck = await verifyRecaptchaToken(recaptchaToken, ip);
    if (!capCheck.valid) {
      return NextResponse.json({ error: capCheck.error }, { status: 400 });
    }

    if (!trackingCode) {
      return NextResponse.json({ error: "Kode tracking wajib diisi." }, { status: 400 });
    }

    const article = await getArticleByTrackingCode(trackingCode, true);
    if (!article) {
      return NextResponse.json({ error: "Kode tracking tidak ditemukan." }, { status: 404 });
    }
    if (article.status !== "rejected") {
      return NextResponse.json(
        { error: "Unggah revisi hanya tersedia untuk artikel berstatus Ditolak / Perlu Revisi." },
        { status: 400 }
      );
    }

    if (!contactMatches(verifyContact, article.contact_whatsapp || "", article.contact_email || "")) {
      return NextResponse.json(
        { error: "Nomor WhatsApp atau Email verifikasi tidak cocok dengan data pengirim artikel ini." },
        { status: 403 }
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File PDF revisi wajib dipilih." }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "Ukuran file PDF maksimal 25 MB." }, { status: 400 });
    }

    const projectedSize = Math.max(0, getPdfDirTotalSize() - article.pdf_size) + file.size;
    if (projectedSize > MAX_TOTAL_PDF_BYTES) {
      return NextResponse.json(
        { error: "Kuota penyimpanan PDF server sudah penuh (maks 10 GB). Hubungi pengelola." },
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
    const safeFileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${article.slug.slice(0, 40)}.pdf`;
    fs.writeFileSync(path.join(pdfDir, safeFileName), buffer);

    await getPool().query(
      `UPDATE articles
       SET pdf_filename = $1, pdf_original_name = $2, pdf_size = $3,
           status = 'pending', review_note = ''
       WHERE id = $4`,
      [safeFileName, file.name || `${article.slug}-revisi.pdf`, buffer.length, article.id]
    );

    const oldPath = path.join(pdfDir, path.basename(article.pdf_filename));
    if (article.pdf_filename !== safeFileName) {
      try {
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      } catch {
        // ignore old file cleanup error
      }
    }

    void notifyTelegramAdmin({
      event: "revision_uploaded",
      trackingCode: article.tracking_code,
      title: article.title,
      authors: article.authors.map((a) => (a.nim ? `${a.name} (${a.nim})` : a.name)).join(", "),
      className: article.class_name || undefined,
      categoryName: article.category_name || undefined,
      whatsapp: article.contact_whatsapp || undefined,
      email: article.contact_email || undefined,
    });

    return NextResponse.json({
      trackingCode: article.tracking_code,
      status: "pending",
      message: "Revisi PDF berhasil diunggah! Artikel Anda kembali masuk antrean pemeriksaan pengelola.",
    });
  } catch (err) {
    console.error("POST /api/tracking error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat mengunggah revisi PDF." }, { status: 500 });
  }
}
