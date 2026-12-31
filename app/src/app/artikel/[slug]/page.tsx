import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  GraduationCap,
  Tag,
  User,
} from "lucide-react";
import { getArticleBySlug, getSettings, incrementArticleViews } from "@/lib/db";
import { buildCitations, formatBytes, formatDateId, slugify } from "@/lib/citations";
import { getSiteUrl, safeJsonLd } from "@/lib/seo";
import { isAdminAuthenticated } from "@/lib/auth";
import { CitationBox } from "@/components/CitationBox";
import { PdfViewer } from "@/components/PdfViewer";

export const dynamic = "force-dynamic";

function formatScholarDate(iso: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return String(new Date().getFullYear());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}/${m}/${day}`;
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const [article, settings] = await Promise.all([
    getArticleBySlug(params.slug, false),
    getSettings(),
  ]);
  if (!article) return { title: "Artikel Tidak Ditemukan" };

  const siteUrl = getSiteUrl();
  const articleUrl = `${siteUrl}/artikel/${article.slug}`;
  const pdfUrl = `${siteUrl}/api/articles/${article.id}/pdf`;
  const pubDateIso = article.published_at || article.submitted_at;
  const scholarDate = formatScholarDate(pubDateIso);
  const keywordList = article.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  const otherMeta: Record<string, string | number | (string | number)[]> = {
    citation_title: article.title,
    citation_author: article.authors.map((a) => a.name),
    citation_publication_date: scholarDate,
    citation_online_date: scholarDate,
    citation_journal_title: settings.journal_name,
    citation_volume: String(article.issue_volume || 1),
    citation_issue: String(article.issue_number || 1),
    citation_pdf_url: pdfUrl,
    citation_abstract_html_url: articleUrl,
    citation_language: "id",
    "DC.title": article.title,
    "DC.creator": article.authors.map((a) => a.name),
    "DC.date": pubDateIso.slice(0, 10),
    "DC.language": "id",
  };
  if (article.keywords) {
    otherMeta.citation_keywords = article.keywords;
  }
  if (article.pub_code) {
    otherMeta["DC.identifier"] = article.pub_code;
  }

  const desc = article.abstract.slice(0, 180);

  return {
    title: article.title,
    description: desc,
    keywords: keywordList,
    authors: article.authors.map((a) => ({
      name: a.name,
      url: `${siteUrl}/penulis/${slugify(a.name)}`,
    })),
    alternates: {
      canonical: articleUrl,
    },
    openGraph: {
      title: article.title,
      description: desc,
      type: "article",
      url: articleUrl,
      siteName: settings.journal_name,
      locale: "id_ID",
      publishedTime: pubDateIso,
      authors: article.authors.map((a) => a.name),
      tags: keywordList,
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: desc,
    },
    other: otherMeta,
  };
}

export default async function ArticleDetailPage({ params }: { params: { slug: string } }) {
  const isAdmin = isAdminAuthenticated();
  const article = await getArticleBySlug(params.slug, isAdmin);
  if (!article) notFound();

  if (article.status === "published") {
    await incrementArticleViews(article.id);
    article.views += 1;
  }

  const settings = await getSettings();
  const citations = buildCitations(article, settings.journal_name);
  const keywords = article.keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const pdfInlineUrl = `/api/articles/${article.id}/pdf`;
  const pdfDownloadUrl = `/api/articles/${article.id}/pdf?download=1`;
  const siteUrl = getSiteUrl();
  const articleUrl = `${siteUrl}/artikel/${article.slug}`;
  const scholarlyJsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: article.title,
    name: article.title,
    abstract: article.abstract,
    description: article.abstract.slice(0, 260),
    url: articleUrl,
    mainEntityOfPage: articleUrl,
    inLanguage: "id",
    datePublished: article.published_at || article.submitted_at,
    dateCreated: article.submitted_at,
    ...(article.pub_code ? { identifier: article.pub_code } : {}),
    ...(keywords.length > 0 ? { keywords: keywords.join(", ") } : {}),
    author: article.authors.map((a) => ({
      "@type": "Person",
      name: a.name,
      url: `${siteUrl}/penulis/${slugify(a.name)}`,
    })),
    publisher: {
      "@type": "Organization",
      name: settings.journal_name,
      url: siteUrl,
    },
    isPartOf: {
      "@type": "PublicationIssue",
      issueNumber: String(article.issue_number || 1),
      isPartOf: {
        "@type": "PublicationVolume",
        volumeNumber: String(article.issue_volume || 1),
        isPartOf: {
          "@type": "Periodical",
          name: settings.journal_name,
          url: siteUrl,
        },
      },
    },
    encoding: {
      "@type": "MediaObject",
      encodingFormat: "application/pdf",
      contentUrl: `${siteUrl}${pdfInlineUrl}`,
    },
  };

  return (
    <div className="space-y-6">
      {article.status === "published" && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(scholarlyJsonLd) }}
        />
      )}
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog Jurnal
      </Link>

      {article.status !== "published" && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm">
          Mode pratinjau admin — status artikel saat ini: <strong className="uppercase">{article.status}</strong>.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <article className="lg:col-span-8 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {article.category_name && (
                <span className="px-3 py-1 rounded-full font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                  {article.category_name}
                </span>
              )}
              {article.issue_label && (
                <span className="px-3 py-1 rounded-full font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {article.issue_label}
                </span>
              )}
              {article.pub_code && (
                <span className="font-mono px-3 py-1 rounded-full font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  ID: {article.pub_code}
                </span>
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold leading-snug text-slate-900 dark:text-white">
              {article.title}
            </h1>

            <div className="flex flex-wrap gap-2">
              {article.authors.map((author, idx) => (
                <Link
                  key={`${author.name}-${idx}`}
                  href={`/penulis/${slugify(author.name)}`}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-600 text-sm transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="font-medium text-slate-800 dark:text-slate-100">{author.name}</span>
                  {author.nim && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">({author.nim})</span>
                  )}
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Terbit: {formatDateId(article.published_at || article.submitted_at)}
              </span>
              {article.lecturer && (
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Dosen: {article.lecturer}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" /> {article.views} kali dilihat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> {article.downloads} unduhan
              </span>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Abstrak
              </h2>
              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {article.abstract}
              </p>
            </div>

            {keywords.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Kata Kunci:</span>
                {keywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    <Tag className="w-3 h-3 text-indigo-500" />
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>

          <PdfViewer
            url={pdfInlineUrl}
            downloadUrl={pdfDownloadUrl}
            fileSizeLabel={formatBytes(article.pdf_size)}
          />
        </article>

        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Naskah Lengkap</h3>
            <a
              href={pdfDownloadUrl}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              Unduh PDF ({formatBytes(article.pdf_size)})
            </a>
            <a
              href={pdfInlineUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Baca Layar Penuh
            </a>
          </div>

          <CitationBox apa={citations.apa} ieee={citations.ieee} bibtex={citations.bibtex} />
        </aside>
      </div>
    </div>
  );
}
