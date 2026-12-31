import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureSchema, getCategories, getIssues, getPool } from "@/lib/db";
import { slugify } from "@/lib/citations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [categories, issues] = await Promise.all([getCategories(), getIssues()]);
  return NextResponse.json({ categories, issues });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const pool = getPool();

  if (body.type === "category") {
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Nama kategori wajib diisi." }, { status: 400 });
    try {
      await pool.query("INSERT INTO categories (name, slug) VALUES ($1, $2)", [name, slugify(name)]);
    } catch {
      return NextResponse.json({ error: "Kategori sudah ada." }, { status: 409 });
    }
    return NextResponse.json({ categories: await getCategories() }, { status: 201 });
  }

  if (body.type === "issue") {
    const volume = Number(body.volume || 1);
    const number = Number(body.number || 1);
    const year = Number(body.year || new Date().getFullYear());
    const title = String(body.title || `Edisi Vol. ${volume} No. ${number}`).trim();
    const isCurrent = body.is_current ? 1 : 0;
    if (isCurrent) {
      await pool.query("UPDATE issues SET is_current = 0");
    }
    await pool.query(
      "INSERT INTO issues (volume, number, year, title, is_current, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [volume, number, year, title, isCurrent, new Date().toISOString()]
    );
    return NextResponse.json({ issues: await getIssues() }, { status: 201 });
  }

  if (body.type === "set_current_issue") {
    const id = Number(body.id);
    await pool.query("UPDATE issues SET is_current = 0");
    await pool.query("UPDATE issues SET is_current = 1 WHERE id = $1", [id]);
    return NextResponse.json({ issues: await getIssues() });
  }

  return NextResponse.json({ error: "Tipe aksi tidak dikenal." }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  const pool = getPool();
  if (type === "category") {
    await pool.query("DELETE FROM categories WHERE id = $1", [id]);
    return NextResponse.json({ categories: await getCategories() });
  }
  if (type === "issue") {
    await pool.query("DELETE FROM issues WHERE id = $1", [id]);
    return NextResponse.json({ issues: await getIssues() });
  }
  return NextResponse.json({ error: "Tipe tidak valid." }, { status: 400 });
}
