import { NextResponse } from "next/server";
import { getDashboardAnalytics } from "@/lib/db";
import { isAdminAuthenticated } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const analytics = await getDashboardAnalytics();
  return NextResponse.json(analytics, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
