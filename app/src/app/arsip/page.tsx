import Link from "next/link";
import type { Metadata } from "next";
import { BookMarked, Calendar, FileText, ArrowRight } from "lucide-react";
import { getIssues, listArticles } from "@/lib/db";
import { formatDateId } from "@/lib/citations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Arsip Edisi & Volume",
  description: "Daftar lengkap edisi, volume terbitan, dan arsip artikel ilmiah mahasiswa di JurnalKita.",
  alternates: { canonical: "/arsip" },
};

export default async function ArchivePage() {
  const [issues, articles] = await Promise.all([
    getIssues(),
    listArticles({ status: "published", sort: "newest" }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-bold">Arsip Edisi & Volume</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Daftar seluruh edisi terbitan dan artikel ilmiah yang telah dipublikasikan.
        </p>
      </div>

      <div className="space-y-6">
        {issues.map((issue) => {
          const issueArticles = articles.filter((a) => a.issue_id === issue.id);
          return (
            <section
              key={issue.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <BookMarked className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-lg">
                        Vol. {issue.volume} No. {issue.number} ({issue.year})
                      </h2>
                      {issue.is_current === 1 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
                          Edisi Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{issue.title}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {issueArticles.length} artikel
                </span>
              </div>

              {issueArticles.length === 0 ? (
                <p className="text-sm text-slate-500 italic">Belum ada artikel pada edisi ini.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {issueArticles.map((art) => (
                    <li key={art.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <Link
                          href={`/artikel/${art.slug}`}
                          className="font-serif font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                        >
                          {art.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                          <span>{art.authors.map((a) => a.name).join(", ")}</span>
                          {art.category_name && <span>• {art.category_name}</span>}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {formatDateId(art.published_at || art.submitted_at)}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/artikel/${art.slug}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
                      >
                        <FileText className="w-3.5 h-3.5" /> Buka <ArrowRight className="w-3 h-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
