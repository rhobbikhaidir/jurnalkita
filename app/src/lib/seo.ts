export function getSiteUrl(): string {
  const raw = (process.env.SITE_URL || "https://jurnalkita.rhoka.my.id").trim();
  return raw.replace(/\/+$/, "");
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
