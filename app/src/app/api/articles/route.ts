import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  ensureSchema,
  findClassCodeByValue,
  findOrCreateCategory,
  generateUniqueSlug,
  getPdfDir,
  getPool,
  listArticlesPaginated,
} from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  checkRateLimit,
  getClientIp,
  getPdfDirTotalSize,
  MAX_TOTAL_PDF_BYTES,
  verifyRecaptchaToken,
} from "@/lib/security";
import { notifyTelegramAdmin } from "@/lib/notify";
import type { ArticleStatus, Author } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");
  const isAdmin = scope === "admin" && isAdminAuthenticated();

  if (!isAdmin) {
    const rl = checkRateLimit("articles_list", ip, 60, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan daftar artikel. Tunggu sebentar." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
  }

  const statusParam = searchParams.get("status") as ArticleStatus | "all" | null;
  const status: ArticleStatus | "all" = isAdmin
    ? statusParam || "all"
    : "published";

  const q = searchParams.get("q") || "";
  const categoryId = searchParams.get("categoryId") ? Number(searchParams.get("categoryId")) : null;
  const issueId = searchParams.get("issueId") ? Number(searchParams.get("issueId")) : null;
  const sort = searchParams.get("sort") === "popular" ? "popular" : "newest";
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("pageSize") || (isAdmin ? "100" : "10"));

  const result = await listArticlesPaginated({
    status,
    q,
    categoryId,
    issueId,
    sort,
    page,
    pageSize,
    maxPageSize: isAdmin ? 200 : 50,
    includeContacts: isAdmin,
  });

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": isAdmin
        ? "private, no-store"
        : "public, max-age=15, stale-while-revalidate=30",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    await ensureSchema();
    const ip = getClientIp(req);
    const form = await req.formData();
    const isAdmin = isAdminAuthenticated();
    const quickPublish = form.get("quickPublish") === "true" && isAdmin;

    if (!quickPublish) {
      const rl = checkRateLimit("submit", ip, 5, 10 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Terlalu banyak pengiriman artikel. Coba lagi dalam ${rl.retryAfterSec} detik.` },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
        );
      }

      const honeypot = String(form.get("website") || "").trim();
      if (honeypot) {
        return NextResponse.json({ error: "Permintaan ditolak." }, { status: 400 });
      }

      const recaptchaToken = String(form.get("recaptchaToken") || "");
      const capCheck = await verifyRecaptchaToken(recaptchaToken, ip);
      if (!capCheck.valid) {
        return NextResponse.json({ error: capCheck.error }, { status: 400 });
      }
    }

    let matchedClassCodeId: number | null = null;
    let matchedClassName = "";
    let matchedMaxUses = 0;
    let defaultLecturer = "";
    if (!quickPublish) {
      const submitCode = String(form.get("submitCode") || "").trim();
      const matched = await findClassCodeByValue(submitCode);
      if (!matched) {
        return NextResponse.json(
          { error: "Kode akses / voucher tidak valid. Hubungi pengelola untuk mendapatkan kode akses." },
          { status: 403 }
        );
      }
      if (!matched.is_active) {
        return NextResponse.json(
          { error: `Kode akses "${matched.code}" sudah tidak aktif atau sudah terpakai.` },
          { status: 403 }
        );
      }
      if (matched.max_uses > 0 && matched.article_count >= matched.max_uses) {
        return NextResponse.json(
          { error: `Kode akses / voucher "${matched.code}" sudah mencapai batas pemakaian (${matched.max_uses}× pakai).` },
          { status: 403 }
        );
      }
      matchedClassCodeId = matched.id;
      matchedClassName = matched.class_name;
      matchedMaxUses = matched.max_uses;
      defaultLecturer = matched.lecturer || "";
    }

    const title = String(form.get("title") || "").trim();
    const abstractText = String(form.get("abstract") || "").trim();
    const keywords = String(form.get("keywords") || "").trim();
    const lecturer = String(form.get("lecturer") || "").trim() || defaultLecturer;
    const contactWhatsappRaw = String(form.get("contactWhatsapp") || "").trim();
    const contactEmail = String(form.get("contactEmail") || "").trim();
    const contactWhatsapp = contactWhatsappRaw.replace(/[\s()-]+/g, "");
    const categoryIdRaw = String(form.get("categoryId") || "").trim();
    const customCategoryRaw = String(form.get("customCategory") || "").trim();
    const issueIdRaw = String(form.get("issueId") || "").trim();
    const authorsRaw = String(form.get("authors") || "[]");
    const file = form.get("pdf");

    if (title.length < 5) {
      return NextResponse.json({ error: "Judul artikel minimal 5 karakter." }, { status: 400 });
    }
    if (!quickPublish) {
      const digitsOnly = contactWhatsapp.replace(/^\+/, "");
      if (!/^[0-9]{9,15}$/.test(digitsOnly)) {
        return NextResponse.json(
          { error: "Nomor WhatsApp tidak valid (gunakan 9–15 angka, contoh: 081234567890)." },
          { status: 400 }
        );
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        return NextResponse.json(
          { error: "Alamat email pengirim tidak valid." },
          { status: 400 }
        );
      }
    }
    if (!categoryIdRaw && customCategoryRaw.length < 2) {
      return NextResponse.json(
        { error: "Kategori / mata kuliah wajib dipilih atau diisi (minimal 2 karakter)." },
        { status: 400 }
      );
    }
    if (abstractText.length < 20) {
      return NextResponse.json({ error: "Abstrak minimal 20 karakter." }, { status: 400 });
    }

    let authors: Author[] = [];
    try {
      const parsed = JSON.parse(authorsRaw);
      if (Array.isArray(parsed)) {
        authors = parsed
          .map((a) => ({
            name: String(a?.name || "").trim(),
            nim: String(a?.nim || "").trim(),
          }))
          .filter((a) => a.name.length > 0);
      }
    } catch {
      return NextResponse.json({ error: "Format daftar penulis tidak valid." }, { status: 400 });
    }
    if (authors.length === 0) {
      return NextResponse.json({ error: "Minimal isi 1 nama penulis." }, { status: 400 });
    }

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File PDF wajib diunggah." }, { status: 400 });
    }
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "Ukuran file PDF maksimal 25 MB." }, { status: 400 });
    }

    if (getPdfDirTotalSize() + file.size > MAX_TOTAL_PDF_BYTES) {
      return NextResponse.json(
        { error: "Kuota penyimpanan PDF server sudah penuh (maks 10 GB). Hubungi admin kelas." },
        { status: 507 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const header = buffer.subarray(0, 5).toString("ascii");
    if (header !== "%PDF-") {
      return NextResponse.json(
        { error: "File yang diunggah bukan dokumen PDF yang valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    let categoryId: number | null = categoryIdRaw ? Number(categoryIdRaw) : null;
    if (!categoryId && customCategoryRaw) {
      categoryId = await findOrCreateCategory(customCategoryRaw);
    }
    let issueId = issueIdRaw ? Number(issueIdRaw) : null;
    if (!issueId) {
      const curr = (
        await pool.query("SELECT id FROM issues ORDER BY is_current DESC, year DESC, volume DESC, number DESC LIMIT 1")
      ).rows[0] as { id: number } | undefined;
      issueId = curr?.id ?? null;
    }

    const slug = await generateUniqueSlug(title);
    const safeFileName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${slug.slice(0, 40)}.pdf`;
    const pdfDir = getPdfDir();
    fs.writeFileSync(path.join(pdfDir, safeFileName), buffer);

    const now = new Date().toISOString();
    const status: ArticleStatus = quickPublish ? "published" : "pending";
    const publishedAt = quickPublish ? now : null;

    const inserted = await pool.query(
      `INSERT INTO articles (
        slug, title, abstract, keywords, authors_json, lecturer,
        contact_whatsapp, contact_email,
        category_id, issue_id, class_code_id, pdf_filename, pdf_original_name, pdf_size,
        status, review_note, views, downloads, submitted_at, published_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'',0,0,$16,$17)
      RETURNING id`,
      [
        slug,
        title,
        abstractText,
        keywords,
        JSON.stringify(authors),
        lecturer,
        contactWhatsapp,
        contactEmail,
        categoryId,
        issueId,
        matchedClassCodeId,
        safeFileName,
        file.name || `${slug}.pdf`,
        buffer.length,
        status,
        now,
        publishedAt,
      ]
    );

    const newId = Number(inserted.rows[0].id);
    const yr = new Date(now).getFullYear();
    const trackingCode = `JK-${yr}-${String(newId).padStart(4, "0")}`;
    let pubCode = "";
    if (quickPublish) {
      let vol = 1;
      if (issueId) {
        const ir = await pool.query("SELECT volume FROM issues WHERE id = $1", [issueId]);
        if (ir.rows[0]?.volume) vol = Number(ir.rows[0].volume);
      }
      pubCode = `JK.${yr}.${String(vol).padStart(2, "0")}.${String(newId).padStart(3, "0")}`;
    }

    await pool.query(
      "UPDATE articles SET tracking_code = $1, pub_code = $2 WHERE id = $3",
      [trackingCode, pubCode, newId]
    );

    if (matchedClassCodeId && matchedMaxUses > 0) {
      await pool.query(
        `UPDATE class_codes
         SET is_active = 0
         WHERE id = $1
           AND max_uses > 0
           AND (SELECT COUNT(*)::int FROM articles WHERE class_code_id = $1) >= max_uses`,
        [matchedClassCodeId]
      );
    }

    if (!quickPublish) {
      let categoryName = customCategoryRaw;
      if (!categoryName && categoryId) {
        const cr = await pool.query("SELECT name FROM categories WHERE id = $1", [categoryId]);
        if (cr.rows[0]?.name) categoryName = String(cr.rows[0].name);
      }
      void notifyTelegramAdmin({
        event: "new_submission",
        trackingCode,
        title,
        authors: authors.map((a) => (a.nim ? `${a.name} (${a.nim})` : a.name)).join(", "),
        className: matchedClassName || undefined,
        categoryName: categoryName || undefined,
        whatsapp: contactWhatsapp || undefined,
        email: contactEmail || undefined,
      });
    }

    return NextResponse.json(
      {
        id: newId,
        slug,
        trackingCode,
        pubCode: pubCode || undefined,
        status,
        message: quickPublish
          ? "Artikel berhasil langsung diterbitkan."
          : "Artikel berhasil dikirim dan menunggu persetujuan pengelola.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/articles error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat menyimpan artikel." }, { status: 500 });
  }
}
