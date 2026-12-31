import { NextRequest, NextResponse } from "next/server";
import { generateQrPngBuffer } from "@/lib/email";
import { getSiteUrl } from "@/lib/seo";
import { checkRateLimit, getClientIp } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit("qr_image", ip, 120, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan QR Code." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const slug = (searchParams.get("slug") || "").trim();
  const code = (searchParams.get("code") || "").trim();
  const siteUrl = getSiteUrl();

  let targetUrl = "";
  if (slug && /^[a-z0-9-]{2,120}$/i.test(slug)) {
    targetUrl = `${siteUrl}/artikel/${slug}`;
  } else if (code && /^[a-z0-9-]{3,40}$/i.test(code)) {
    targetUrl = `${siteUrl}/cek-status?code=${encodeURIComponent(code)}`;
  } else {
    return NextResponse.json({ error: "Parameter slug atau code tidak valid." }, { status: 400 });
  }

  const pngBuffer = await generateQrPngBuffer(targetUrl);
  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Length": String(pngBuffer.length),
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
