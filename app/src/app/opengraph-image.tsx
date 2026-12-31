import fs from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const settings = await getSettings();
  let logoDataUri = "";
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public", "logo.png"));
    logoDataUri = `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    logoDataUri = "";
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #312e81 0%, #1e1b4b 55%, #0f172a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          {logoDataUri ? (
            <img
              src={logoDataUri}
              alt={settings.journal_name}
              width={60}
              height={60}
              style={{ borderRadius: "14px", border: "1px solid rgba(255,255,255,0.2)" }}
            />
          ) : (
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "16px",
                background: "#4f46e5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "30px",
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              JK
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: "28px", fontWeight: 700 }}>{settings.journal_name}</div>
            <div style={{ fontSize: "18px", color: "#c7d2fe" }}>Open Access Academic Repository</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "1020px" }}>
          <div style={{ fontSize: "56px", fontWeight: 700, lineHeight: 1.15 }}>
            {settings.journal_subtitle}
          </div>
          <div style={{ fontSize: "24px", color: "#cbd5e1", lineHeight: 1.4 }}>
            {settings.institution}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.18)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#a5b4fc",
          }}
        >
          <div style={{ display: "flex" }}>jurnalkita.rhoka.my.id</div>
          <div style={{ display: "flex" }}>PDF Full-Text • Sitasi APA / IEEE / BibTeX</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
