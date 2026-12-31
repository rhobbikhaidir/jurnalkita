import Link from "next/link";
import { BookMarked, Download, FileText, Upload, Users } from "lucide-react";
import { getCategories, getIssues, getSettings, getStats, listArticles } from "@/lib/db";
import { getSiteUrl, safeJsonLd } from "@/lib/seo";
import { JournalCatalog } from "@/components/JournalCatalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, articles, categories, issues, stats] = await Promise.all([
    getSettings(),
    listArticles({ status: "published", sort: "newest" }),
    getCategories(),
    getIssues(),
    getStats(),
  ]);
  const currentIssue = issues.find((i) => i.is_current) || issues[0];
  const siteUrl = getSiteUrl();
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "Periodical",
    name: settings.journal_name,
    description: `${settings.journal_subtitle}. ${settings.institution}.`,
    url: siteUrl,
    inLanguage: "id",
  };

  return (
    <div className="space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-800 to-slate-900 text-white p-6 sm:p-10 shadow-lg">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-medium">
            <BookMarked className="w-3.5 h-3.5" />
            {currentIssue
              ? `Edisi Aktif: Vol. ${currentIssue.volume} No. ${currentIssue.number} (${currentIssue.year}) — ${currentIssue.title}`
              : settings.institution}
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            {settings.journal_name}
          </h1>
          <p className="text-indigo-100 text-sm sm:text-base leading-relaxed">
            {settings.journal_subtitle}. {settings.institution}.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-indigo-800 font-semibold text-sm hover:bg-indigo-50 shadow-sm transition-colors"
            >
              <Upload className="w-4 h-4" />
              Submit Artikel Ilmiah
            </Link>
            <Link
              href="/arsip"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-colors"
            >
              Lihat Arsip Edisi
            </Link>
          </div>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 sm:gap-4 mt-8 pt-6 border-t border-white/15 max-w-xl">
          <div>
            <div className="flex items-center gap-1.5 text-indigo-200 text-xs">
              <FileText className="w-3.5 h-3.5" /> Artikel Terbit
            </div>
            <div className="text-2xl font-bold mt-0.5">{stats.publishedCount}</div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-indigo-200 text-xs">
              <Users className="w-3.5 h-3.5" /> Penulis
            </div>
            <div className="text-2xl font-bold mt-0.5">{stats.authorCount}</div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-indigo-200 text-xs">
              <Download className="w-3.5 h-3.5" /> Unduhan PDF
            </div>
            <div className="text-2xl font-bold mt-0.5">{stats.totalDownloads}</div>
          </div>
        </div>
      </section>

      <JournalCatalog initialArticles={articles} categories={categories} issues={issues} />
    </div>
  );
}
