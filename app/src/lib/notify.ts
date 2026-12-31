/** Fire-and-forget Telegram notification helper for JurnalKita admin alerts. */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function notifyTelegramAdmin(opts: {
  event: "new_submission" | "revision_uploaded";
  trackingCode: string;
  title: string;
  authors: string;
  className?: string;
  categoryName?: string;
  whatsapp?: string;
  email?: string;
}): Promise<void> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_NOTIFY_CHAT_ID || "").trim();
  if (!token || !chatId) return;

  const heading =
    opts.event === "revision_uploaded"
      ? "🔄 <b>Revisi Artikel Masuk — JurnalKita</b>"
      : "📥 <b>Artikel Baru Masuk — JurnalKita</b>";

  const lines = [
    heading,
    "",
    `• <b>Kode Tracking:</b> <code>${escapeHtml(opts.trackingCode)}</code>`,
    `• <b>Judul:</b> ${escapeHtml(opts.title)}`,
    `• <b>Penulis:</b> ${escapeHtml(opts.authors)}`,
  ];
  if (opts.className) lines.push(`• <b>Kelas:</b> ${escapeHtml(opts.className)}`);
  if (opts.categoryName) lines.push(`• <b>Kategori:</b> ${escapeHtml(opts.categoryName)}`);
  if (opts.whatsapp) lines.push(`• <b>WA:</b> ${escapeHtml(opts.whatsapp)}`);
  if (opts.email) lines.push(`• <b>Email:</b> ${escapeHtml(opts.email)}`);
  lines.push("", "Cek & moderasi di: https://jurnalkita.rhoka.my.id/dashboard");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join("\n"),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.warn("Telegram notify warning:", err instanceof Error ? err.message : "unknown");
  }
}
