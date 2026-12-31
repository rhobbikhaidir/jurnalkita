import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getArticleById, getPdfDir, getPool, getSettings } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";
import { sendArticleStatusEmail } from "@/lib/email";
import type { ArticleStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  const id = Number(context.params.id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  const isAdmin = isAdminAuthenticated();
  const article = await getArticleById(id, isAdmin);
  if (!article) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }
  if (article.status !== "published" && !isAdmin) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 403 });
  }
  return NextResponse.json({ article });
}

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const id = Number(context.params.id);
  const existing = await getArticleById(id, true);
  if (!existing) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  const body = await req.json();
  const title = typeof body.title === "string" ? body.title.trim() : existing.title;
  const abstractText = typeof body.abstract === "string" ? body.abstract.trim() : existing.abstract;
  const keywords = typeof body.keywords === "string" ? body.keywords.trim() : existing.keywords;
  const lecturer = typeof body.lecturer === "string" ? body.lecturer.trim() : existing.lecturer;
  const contactWhatsapp =
    typeof body.contact_whatsapp === "string"
      ? body.contact_whatsapp.trim().replace(/[\s()-]+/g, "")
      : existing.contact_whatsapp || "";
  const contactEmail =
    typeof body.contact_email === "string"
      ? body.contact_email.trim()
      : existing.contact_email || "";
  const reviewNote = typeof body.review_note === "string" ? body.review_note.trim() : existing.review_note;
  const categoryId =
    body.category_id !== undefined ? (body.category_id ? Number(body.category_id) : null) : existing.category_id;
  const issueId =
    body.issue_id !== undefined ? (body.issue_id ? Number(body.issue_id) : null) : existing.issue_id;
  const authors = Array.isArray(body.authors) ? body.authors : existing.authors;

  const allowedStatuses: ArticleStatus[] = ["published", "pending", "rejected"];
  const status: ArticleStatus =
    typeof body.status === "string" && allowedStatuses.includes(body.status as ArticleStatus)
      ? (body.status as ArticleStatus)
      : existing.status;

  let publishedAt = existing.published_at;
  if (status === "published" && !publishedAt) {
    publishedAt = new Date().toISOString();
  }

  let pubCode = existing.pub_code || "";
  if (status === "published" && !pubCode) {
    const yr = new Date(publishedAt || new Date().toISOString()).getFullYear() || new Date().getFullYear();
    let vol = 1;
    if (issueId) {
      const ir = await getPool().query("SELECT volume FROM issues WHERE id = $1", [issueId]);
      if (ir.rows[0]?.volume) vol = Number(ir.rows[0].volume);
    }
    pubCode = `JK.${yr}.${String(vol).padStart(2, "0")}.${String(id).padStart(3, "0")}`;
  }

  await getPool().query(
    `UPDATE articles
     SET title = $1, abstract = $2, keywords = $3, authors_json = $4, lecturer = $5,
         contact_whatsapp = $6, contact_email = $7,
         category_id = $8, issue_id = $9, status = $10, review_note = $11, published_at = $12, pub_code = $13
     WHERE id = $14`,
    [
      title,
      abstractText,
      keywords,
      JSON.stringify(authors),
      lecturer,
      contactWhatsapp,
      contactEmail,
      categoryId,
      issueId,
      status,
      reviewNote,
      publishedAt,
      pubCode,
      id,
    ]
  );

  const updated = await getArticleById(id, true);
  let emailSent = false;

  if (
    updated &&
    updated.contact_email &&
    existing.status !== status &&
    (status === "published" || status === "rejected")
  ) {
    const settings = await getSettings();
    const res = await sendArticleStatusEmail(updated, status, settings.journal_name);
    emailSent = res.sent;
  }

  return NextResponse.json({ article: updated, emailSent });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const id = Number(context.params.id);
  const existing = await getArticleById(id);
  if (!existing) {
    return NextResponse.json({ error: "Artikel tidak ditemukan." }, { status: 404 });
  }

  await getPool().query("DELETE FROM articles WHERE id = $1", [id]);
  const safePath = path.join(getPdfDir(), path.basename(existing.pdf_filename));
  try {
    if (fs.existsSync(safePath)) fs.unlinkSync(safePath);
  } catch {
    // ignore file unlink error
  }

  return NextResponse.json({ deleted: true });
}
