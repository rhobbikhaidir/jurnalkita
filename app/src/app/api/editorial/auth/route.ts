import { NextRequest, NextResponse } from "next/server";
import {
  clearAdminSessionCookie,
  getAdminSession,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from "@/lib/auth";
import {
  checkLoginLock,
  clearLoginFailures,
  getClientIp,
  recordLoginFailure,
} from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getAdminSession());
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const lock = checkLoginLock(ip);
  if (lock.locked) {
    const mins = Math.ceil(lock.retryAfterSec / 60);
    return NextResponse.json(
      { error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${mins} menit.` },
      { status: 429, headers: { "Retry-After": String(lock.retryAfterSec) } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  if (!username || !password) {
    return NextResponse.json({ error: "Username dan password wajib diisi." }, { status: 400 });
  }
  if (!(await verifyAdminCredentials(username, password))) {
    const fail = recordLoginFailure(ip);
    if (fail.locked) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan gagal. Akses login dikunci 15 menit." },
        { status: 429, headers: { "Retry-After": String(fail.retryAfterSec) } }
      );
    }
    return NextResponse.json(
      { error: `Username atau password salah. Sisa percobaan: ${fail.remainingAttempts}.` },
      { status: 401 }
    );
  }

  clearLoginFailures(ip);
  setAdminSessionCookie(username);
  return NextResponse.json({ authenticated: true, username });
}

export async function DELETE() {
  clearAdminSessionCookie();
  return NextResponse.json({ authenticated: false, username: null });
}
