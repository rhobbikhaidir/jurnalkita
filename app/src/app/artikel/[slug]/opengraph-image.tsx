import fs from "fs";
import path from "path";
import { ImageResponse } from "next/og";
import { getArticleBySlug, getSettings } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function ArticleOpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const [article, settings] = await Promise.all([
    getArticleBySlug(params.slug, false),
    getSettings(),
  ]);

  const title = article ? article.title : settings.journal_name;
  const displayTitle = title.length > 135 ? `${title.slice(0, 132)}...` : title;
  const authors = article
    ? article.authors.map((a) => (a.nim ? `${a.name} (${a.nim})` : a.name)).join(", ")
    : settings.journal_subtitle;
  const displayAuthors = authors.length > 95 ? `${authors.slice(0, 92)}...` : authors;
  const badgeLeft = article?.category_name || "Artikel Ilmiah";
  const badgeRight = article?.pub_code || article?.issue_label || settings.journal_name;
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
          padding: "56px 68px",
          background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 48%, #0f172a 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {logoDataUri ? (
              <img
                src={logoDataUri}
                alt={settings.journal_name}
                width={48}
                height={48}
                style={{ borderRadius: "12px", border: "1px solid rgba(255,255,255,0.2)" }}
              />
            ) : (
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "12px",
                  background: "#4f46e5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "24px",
                  fontWeight: 700,
                }}
              >
                JK
              </div>
            )}
            <div style={{ fontSize: "26px", fontWeight: 700 }}>{settings.journal_name}</div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "999px",
              background: "rgba(255,255,255,0.14)",
              fontSize: "19px",
              color: "#e0e7ff",
            }}
          >
            {badgeLeft}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: displayTitle.length > 85 ? "40px" : "48px",
              fontWeight: 700,
              lineHeight: 1.2,
              color: "#ffffff",
            }}
          >
            {displayTitle}
          </div>
          <div style={{ fontSize: "24px", color: "#c7d2fe", lineHeight: 1.35 }}>
            {displayAuthors}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.18)",
            paddingTop: "22px",
            fontSize: "19px",
            color: "#a5b4fc",
          }}
        >
          <div style={{ display: "flex" }}>{badgeRight}</div>
          <div style={{ display: "flex" }}>jurnalkita.rhoka.my.id</div>
        </div>
      </div>
    ),
    { ...size }
  );
}
