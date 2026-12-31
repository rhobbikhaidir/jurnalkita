import type { Article, Author } from "./types";

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 72) || "artikel"
  );
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateId(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function buildWhatsAppHref(rawPhone: string, prefillText?: string): string {
  const digits = rawPhone.replace(/[^0-9]/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? "62" + digits.slice(1) : digits;
  const base = `https://wa.me/${normalized}`;
  return prefillText ? `${base}?text=${encodeURIComponent(prefillText)}` : base;
}

function formatApaAuthor(author: Author): string {
  const parts = author.name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p[0]?.toUpperCase() || ""}.`)
    .join(" ");
  return `${last}, ${initials}`;
}

function formatIeeeAuthor(author: Author): string {
  const parts = author.name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p[0]?.toUpperCase() || ""}.`)
    .join(" ");
  return `${initials} ${last}`;
}

export function buildCitations(article: Article, journalName: string) {
  const year =
    article.issue_year ||
    (article.published_at ? new Date(article.published_at).getFullYear() : new Date().getFullYear());
  const volNum =
    article.issue_volume && article.issue_number
      ? `${article.issue_volume}(${article.issue_number})`
      : "1(1)";

  const apaAuthors =
    article.authors.length === 0
      ? "Anonim"
      : article.authors.length === 1
      ? formatApaAuthor(article.authors[0])
      : article.authors
          .slice(0, -1)
          .map(formatApaAuthor)
          .join(", ") +
        ", & " +
        formatApaAuthor(article.authors[article.authors.length - 1]);

  const pubSuffix = article.pub_code ? ` ID: ${article.pub_code}.` : "";
  const apa = `${apaAuthors} (${year}). ${article.title}. ${journalName}, ${volNum}.${pubSuffix}`;

  const ieeeAuthors =
    article.authors.length === 0
      ? "Anonim"
      : article.authors.length === 1
      ? formatIeeeAuthor(article.authors[0])
      : article.authors
          .slice(0, -1)
          .map(formatIeeeAuthor)
          .join(", ") +
        " and " +
        formatIeeeAuthor(article.authors[article.authors.length - 1]);

  const ieee = `${ieeeAuthors}, "${article.title}," ${journalName}, vol. ${
    article.issue_volume || 1
  }, no. ${article.issue_number || 1}, ${year}.${pubSuffix}`;

  const firstLast = (article.authors[0]?.name.trim().split(/\s+/).pop() || "penulis")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const firstWord = (article.title.trim().split(/\s+/)[0] || "artikel")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const bibKey = `${firstLast}${year}${firstWord}`;
  const bibAuthors = article.authors.map((a) => a.name.trim()).join(" and ") || "Anonim";
  const bibNoteLine = article.pub_code ? `,\n  note    = {ID Publikasi: ${article.pub_code}}` : "";

  const bibtex = `@article{${bibKey},
  author  = {${bibAuthors}},
  title   = {${article.title}},
  journal = {${journalName}},
  year    = {${year}},
  volume  = {${article.issue_volume || 1}},
  number  = {${article.issue_number || 1}}${bibNoteLine}
}`;

  return { apa, ieee, bibtex };
}
