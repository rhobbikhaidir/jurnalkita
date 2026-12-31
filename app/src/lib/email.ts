import fs from "fs";
import path from "path";
import nodemailer, { type SendMailOptions } from "nodemailer";
import QRCode from "qrcode";
import type { Article } from "./types";
import { getSiteUrl } from "./seo";
import { formatDateId } from "./citations";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function isSmtpConfigured(): boolean {
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "").trim();
  return Boolean(user && pass);
}

export function buildArticleStatusEmailContent(opts: {
  article: Article;
  event: "published" | "rejected";
  journalName: string;
  qrSrc: string;
  logoSrc?: string;
}): { subject: string; html: string; text: string; targetUrl: string } {
  const { article, event, journalName, qrSrc, logoSrc } = opts;
  const siteUrl = getSiteUrl();
  const authorName = article.authors[0]?.name || "Penulis";
  const authorsDisplay =
    article.authors
      .map((a) => (a.nim ? `${a.name} (${a.nim})` : a.name))
      .join(", ") || authorName;

  const isPublished = event === "published";
  const targetUrl = isPublished
    ? `${siteUrl}/artikel/${article.slug}`
    : `${siteUrl}/cek-status?code=${encodeURIComponent(article.tracking_code || "")}`;

  const subject = isPublished
    ? `[${journalName}] Artikel Kamu Resmi Diterbitkan: ${article.title}`
    : `[${journalName}] Permintaan Revisi Artikel: ${article.title}`;

  const badgeBg = isPublished ? "#ecfdf5" : "#fff1f2";
  const badgeBorder = isPublished ? "#a7f3d0" : "#fecdd3";
  const badgeText = isPublished ? "#047857" : "#be123c";
  const badgeLabel = isPublished
    ? "✓ ARTIKEL RESMI DITERBITKAN"
    : "! ARTIKEL MEMERLUKAN REVISI";

  const introText = isPublished
    ? `Halo <strong>${escapeHtml(authorName)}</strong>, kabar baik! Artikel ilmiah yang kamu ajukan telah selesai diperiksa oleh pengelola dan kini <strong>resmi diterbitkan</strong> di <strong>${escapeHtml(journalName)}</strong>.`
    : `Halo <strong>${escapeHtml(authorName)}</strong>, terima kasih telah mengirimkan naskah ke <strong>${escapeHtml(journalName)}</strong>. Setelah pemeriksaan pengelola, artikel kamu memerlukan sedikit revisi sebelum dapat diterbitkan.`;

  const ctaLabel = isPublished
    ? "Baca &amp; Unduh Artikel →"
    : "Unggah PDF Revisi Sekarang →";

  const qrCaption = isPublished
    ? "Scan QR Code untuk membuka halaman artikel secara instan (cocok ditempel di slide presentasi atau laporan)."
    : "Scan QR Code untuk langsung membuka halaman Cek Status &amp; Unggah PDF Revisi.";

  const reviewNoteBlock =
    !isPublished
      ? `
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 0 0;background:#fff1f2;border:1px solid #fecdd3;border-radius:12px;">
          <tr>
            <td style="padding:14px 16px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;color:#be123c;margin-bottom:6px;">
                Catatan Revisi dari Pengelola
              </div>
              <div style="font-size:14px;line-height:1.55;color:#881337;white-space:pre-line;">${escapeHtml(
                article.review_note ||
                  "Silakan periksa kembali format/kelengkapan naskah PDF lalu unggah versi revisi melalui tombol di bawah."
              )}</div>
            </td>
          </tr>
        </table>
      `
      : "";

  const metaRows: [string, string][] = [
    ["Judul Artikel", article.title],
    ["Penulis", authorsDisplay],
  ];
  if (article.category_name) metaRows.push(["Kategori", article.category_name]);
  if (article.issue_label && isPublished) metaRows.push(["Edisi", article.issue_label]);
  if (article.pub_code && isPublished) metaRows.push(["ID Publikasi", article.pub_code]);
  if (article.tracking_code) metaRows.push(["Kode Tracking", article.tracking_code]);
  if (isPublished) {
    metaRows.push(["Tanggal Terbit", formatDateId(article.published_at || new Date().toISOString())]);
  }

  const metaTableRows = metaRows
    .map(
      ([label, val], idx) => `
      <tr>
        <td style="padding:8px 0;${idx > 0 ? "border-top:1px solid #e2e8f0;" : ""}font-size:12px;color:#64748b;width:130px;vertical-align:top;">
          ${escapeHtml(label)}
        </td>
        <td style="padding:8px 0;${idx > 0 ? "border-top:1px solid #e2e8f0;" : ""}font-size:13px;color:#0f172a;font-weight:600;vertical-align:top;">
          ${escapeHtml(val)}
        </td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 6px 24px rgba(15,23,42,0.06);">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#4338ca 0%,#312e81 60%,#0f172a 100%);padding:26px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:44px;vertical-align:middle;">
                    ${
                      logoSrc
                        ? `<img src="${logoSrc}" alt="${escapeHtml(journalName)}" width="42" height="42" style="display:block;border-radius:10px;border:1px solid rgba(255,255,255,0.22);" />`
                        : `<div style="width:40px;height:40px;border-radius:10px;background:#4f46e5;color:#ffffff;font-weight:800;font-size:18px;line-height:40px;text-align:center;">JK</div>`
                    }
                  </td>
                  <td style="padding-left:12px;vertical-align:middle;">
                    <div style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.3px;">
                      ${escapeHtml(journalName)}
                    </div>
                    <div style="font-size:12px;color:#c7d2fe;">
                      Portal Publikasi Artikel Ilmiah Mahasiswa
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px;">
              <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};color:${badgeText};font-size:11px;font-weight:700;letter-spacing:0.4px;margin-bottom:16px;">
                ${badgeLabel}
              </div>

              <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:#334155;">
                ${introText}
              </p>

              <!-- Metadata Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;">
                <tr>
                  <td style="padding:14px 18px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      ${metaTableRows}
                    </table>
                  </td>
                </tr>
              </table>

              ${reviewNoteBlock}

              <!-- CTA Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0 20px 0;">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(targetUrl)}" target="_blank" style="display:inline-block;padding:13px 26px;background:#4f46e5;color:#ffffff;text-decoration:none;border-radius:12px;font-size:14px;font-weight:700;">
                      ${ctaLabel}
                    </a>
                  </td>
                </tr>
              </table>

              <!-- QR Code Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:14px;">
                <tr>
                  <td align="center" style="padding:18px;">
                    <img src="${qrSrc}" alt="QR Code ${escapeHtml(journalName)}" width="164" height="164" style="display:block;border-radius:10px;border:1px solid #e2e8f0;background:#ffffff;padding:6px;" />
                    <p style="margin:12px 0 4px 0;font-size:12px;line-height:1.5;color:#475569;max-width:380px;">
                      ${qrCaption}
                    </p>
                    <p style="margin:0;font-size:11px;color:#6366f1;word-break:break-all;">
                      ${escapeHtml(targetUrl)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:12px;font-weight:600;color:#475569;">
                ${escapeHtml(journalName)} &bull; ${escapeHtml(siteUrl.replace(/^https?:\/\//, ""))}
              </p>
              <p style="margin:0;font-size:11px;color:#94a3b8;">
                Email ini dikirim otomatis oleh sistem ${escapeHtml(journalName)}. Jika ada pertanyaan, hubungi pengelola di halaman Tentang.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `${journalName} — ${isPublished ? "Artikel Resmi Diterbitkan" : "Permintaan Revisi Artikel"}`,
    "",
    `Halo ${authorName},`,
    isPublished
      ? `Selamat! Artikel kamu "${article.title}" resmi diterbitkan di ${journalName}.`
      : `Artikel kamu "${article.title}" memerlukan revisi sebelum dapat diterbitkan.`,
    "",
    ...(article.pub_code && isPublished ? [`ID Publikasi: ${article.pub_code}`] : []),
    ...(article.tracking_code ? [`Kode Tracking: ${article.tracking_code}`] : []),
    ...(!isPublished && article.review_note ? [`Catatan Revisi: ${article.review_note}`] : []),
    "",
    `${isPublished ? "Buka Artikel" : "Unggah Revisi"}: ${targetUrl}`,
  ];

  return { subject, html, text: textLines.join("\n"), targetUrl };
}

export async function generateQrPngBuffer(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    width: 240,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#1e1b4b",
      light: "#ffffff",
    },
  });
}

export async function sendArticleStatusEmail(
  article: Article,
  event: "published" | "rejected",
  journalName = "JurnalKita"
): Promise<{ sent: boolean; reason?: string }> {
  const recipient = (article.contact_email || "").trim();
  if (!recipient) {
    return { sent: false, reason: "Artikel tidak memiliki email pengirim." };
  }
  if (!isSmtpConfigured()) {
    return { sent: false, reason: "SMTP belum dikonfigurasi." };
  }

  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || "465");
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "").trim();
  const fromName = (process.env.SMTP_FROM_NAME || journalName).trim();

  let logoBuffer: Buffer | null = null;
  try {
    logoBuffer = fs.readFileSync(path.join(process.cwd(), "public", "logo.png"));
  } catch {
    logoBuffer = null;
  }

  const content = buildArticleStatusEmailContent({
    article,
    event,
    journalName,
    qrSrc: "cid:article-qr",
    logoSrc: logoBuffer ? "cid:brand-logo" : undefined,
  });

  try {
    const qrBuffer = await generateQrPngBuffer(content.targetUrl);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    const attachments: NonNullable<SendMailOptions["attachments"]> = [
      {
        filename: `qrcode-${article.tracking_code || article.id}.png`,
        content: qrBuffer,
        cid: "article-qr",
        contentType: "image/png",
      },
    ];
    if (logoBuffer) {
      attachments.push({
        filename: "jurnalkita-logo.png",
        content: logoBuffer,
        cid: "brand-logo",
        contentType: "image/png",
      });
    }

    await transporter.sendMail({
      from: `"${fromName.replace(/"/g, "")}" <${user}>`,
      to: recipient,
      subject: content.subject,
      text: content.text,
      html: content.html,
      attachments,
    });

    return { sent: true };
  } catch (err) {
    console.warn(
      "Auto-email warning:",
      err instanceof Error ? err.message : "unknown error"
    );
    return { sent: false, reason: "Gagal mengirim email SMTP." };
  }
}
