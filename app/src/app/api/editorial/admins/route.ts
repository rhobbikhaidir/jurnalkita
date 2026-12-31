import { NextRequest, NextResponse } from "next/server";
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  updateAdminUserPassword,
} from "@/lib/db";
import { getAdminSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = getAdminSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admins = await listAdminUsers();
  return NextResponse.json(
    { admins, currentUser: session.username },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const session = getAdminSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      return NextResponse.json(
        { error: "Username harus 3–32 karakter (huruf, angka, titik, garis bawah, atau strip)." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password minimal 6 karakter." },
        { status: 400 }
      );
    }

    const envAdmin = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
    if (username.toLowerCase() === envAdmin) {
      return NextResponse.json(
        { error: "Username tersebut sudah digunakan sebagai akun utama server." },
        { status: 409 }
      );
    }

    const admin = await createAdminUser(username, password);
    return NextResponse.json(
      { admin, message: `Akun admin "${admin.username}" berhasil ditambahkan.` },
      { status: 201 }
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "23505") {
      return NextResponse.json({ error: "Username tersebut sudah terdaftar." }, { status: 409 });
    }
    console.error("POST /api/editorial/admins error:", err);
    return NextResponse.json({ error: "Gagal menambahkan akun admin." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = getAdminSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const targetUsername = String(body.username || session.username || "").trim();
    const newPassword = String(body.newPassword || "");

    if (!targetUsername) {
      return NextResponse.json({ error: "Username target tidak valid." }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ error: "Password baru minimal 6 karakter." }, { status: 400 });
    }

    const updated = await updateAdminUserPassword(targetUsername, newPassword);
    if (!updated) {
      return NextResponse.json(
        {
          error: `Akun "${targetUsername}" tidak ditemukan di database (akun default .env hanya dapat diubah melalui konfigurasi server).`,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      updated: true,
      message: `Password untuk akun "${targetUsername}" berhasil diperbarui.`,
    });
  } catch (err) {
    console.error("PATCH /api/editorial/admins error:", err);
    return NextResponse.json({ error: "Gagal memperbarui password." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = getAdminSession();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) {
    return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
  }

  const admins = await listAdminUsers();
  const target = admins.find((a) => a.id === id);
  if (!target) {
    return NextResponse.json({ error: "Akun admin tidak ditemukan." }, { status: 404 });
  }
  if (session.username && target.username.toLowerCase() === session.username.toLowerCase()) {
    return NextResponse.json(
      { error: "Anda tidak dapat menghapus akun yang sedang digunakan untuk login." },
      { status: 400 }
    );
  }

  await deleteAdminUser(id);
  return NextResponse.json({ deleted: true, message: `Akun "${target.username}" berhasil dihapus.` });
}
