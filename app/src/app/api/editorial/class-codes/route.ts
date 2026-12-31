import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { ensureSchema, getPool, listClassCodes } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || "";
  const statusParam = searchParams.get("status");
  const status: "all" | "active" | "inactive" =
    statusParam === "active" || statusParam === "inactive" ? statusParam : "all";
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("pageSize") || "10");

  const result = await listClassCodes({ q, status, page, pageSize });
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const code = String(body.code || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-");
  const className = String(body.class_name || "").trim();
  const course = String(body.course || "").trim();
  const lecturer = String(body.lecturer || "").trim();
  const isActive = body.is_active === false ? 0 : 1;
  const maxUsesRaw = Number(body.max_uses ?? 0);
  const maxUses = Number.isFinite(maxUsesRaw) && maxUsesRaw > 0 ? Math.min(10000, Math.floor(maxUsesRaw)) : 0;

  if (code.length < 3 || code.length > 32) {
    return NextResponse.json({ error: "Kode kelas harus 3–32 karakter." }, { status: 400 });
  }
  if (!/^[A-Z0-9_-]+$/.test(code)) {
    return NextResponse.json(
      { error: "Kode kelas hanya boleh huruf, angka, strip (-), atau garis bawah (_)." },
      { status: 400 }
    );
  }
  if (!className) {
    return NextResponse.json({ error: "Nama kelas / label wajib diisi." }, { status: 400 });
  }

  try {
    const res = await getPool().query(
      "INSERT INTO class_codes (code, class_name, course, lecturer, is_active, max_uses, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
      [code, className, course, lecturer, isActive, maxUses, new Date().toISOString()]
    );
    return NextResponse.json({ id: Number(res.rows[0].id), code, max_uses: maxUses }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: `Kode "${code}" sudah terdaftar. Gunakan kode lain.` },
      { status: 409 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const pool = getPool();
  const existingRes = await pool.query("SELECT * FROM class_codes WHERE id = $1 LIMIT 1", [id]);
  const existing = existingRes.rows[0] as
    | { id: number; code: string; class_name: string; course: string; lecturer: string; is_active: number; max_uses?: number }
    | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Kode kelas tidak ditemukan." }, { status: 404 });
  }

  const nextCode =
    typeof body.code === "string"
      ? body.code.trim().toUpperCase().replace(/\s+/g, "-")
      : existing.code;
  const nextName = typeof body.class_name === "string" ? body.class_name.trim() : existing.class_name;
  const nextCourse = typeof body.course === "string" ? body.course.trim() : existing.course;
  const nextLecturer = typeof body.lecturer === "string" ? body.lecturer.trim() : existing.lecturer;
  const nextActive =
    body.is_active !== undefined ? (body.is_active ? 1 : 0) : existing.is_active;
  const nextMaxUses =
    body.max_uses !== undefined
      ? Math.max(0, Math.min(10000, Math.floor(Number(body.max_uses) || 0)))
      : Number(existing.max_uses || 0);

  if (nextCode.length < 3 || !/^[A-Z0-9_-]+$/.test(nextCode)) {
    return NextResponse.json({ error: "Format kode kelas tidak valid." }, { status: 400 });
  }
  if (!nextName) {
    return NextResponse.json({ error: "Nama kelas / label wajib diisi." }, { status: 400 });
  }

  try {
    await pool.query(
      "UPDATE class_codes SET code = $1, class_name = $2, course = $3, lecturer = $4, is_active = $5, max_uses = $6 WHERE id = $7",
      [nextCode, nextName, nextCourse, nextLecturer, nextActive, nextMaxUses, id]
    );
    return NextResponse.json({ updated: true });
  } catch {
    return NextResponse.json({ error: `Kode "${nextCode}" sudah dipakai kelas lain.` }, { status: 409 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureSchema();
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  await getPool().query("DELETE FROM class_codes WHERE id = $1", [id]);
  return NextResponse.json({ deleted: true });
}
