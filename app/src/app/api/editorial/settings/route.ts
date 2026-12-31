import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ settings: await getSettings(true) });
}

export async function PUT(req: NextRequest) {
  if (!isAdminAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const updated = await updateSettings({
    journal_name: body.journal_name,
    journal_subtitle: body.journal_subtitle,
    institution: body.institution,
    about_text: body.about_text,
    admin_contacts: Array.isArray(body.admin_contacts) ? body.admin_contacts : undefined,
    submit_code: body.submit_code,
  });
  return NextResponse.json({ settings: updated });
}
