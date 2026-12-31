import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Download,
  Eye,
  FileText,
  GraduationCap,
  User,
} from "lucide-react";
import { getAuthorProfile } from "@/lib/db";
import { formatDateId, slugify } from "@/lib/citations";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const profile = await getAuthorProfile(params.slug);
  if (!profile) return { title: "Penulis Tidak Ditemukan" };
  const desc = `Daftar publikasi karya ilmiah oleh ${profile.name} (${profile.articles.length} artikel terbit).`;
  return {
    title: `Profil Penulis — ${profile.name}`,
    description: desc,
    alternates: {
      canonical: `/penulis/${profile.slug}`,
    },
    openGraph: {
      type: "profile",
      title: `Profil Penulis — ${profile.name}`,
      description: desc,
      url: `/penulis/${profile.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `Profil Penulis — ${profile.name}`,
      description: desc,
    },
  };
}

export default async function AuthorProfilePage({
  params,
}: {
  params: { slug: string };
}) {
  const profile = await getAuthorProfile(params.slug);
  if (!profile) notFound();

  const initials = profile.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog Jurnal
      </Link>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">
            {initials || <User className="w-7 h-7" />}
          </div>
          <div className="space-y-1.5 flex-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Profil Penulis
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {profile.name}
            </h1>
            {profile.nims.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {profile.nims.map((nim) => (
                  <span
                    key={nim}
                    className="inline-flex items-center gap-1 text-xs font-mono px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                    NIM {nim}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{profile.articles.length}</p>
              <p className="text-[11px] text-slate-500">Artikel</p>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{profile.totalViews}</p>
              <p className="text-[11px] text-slate-500">Dibaca</p>
            </div>
            <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{profile.totalDownloads}</p>
              <p className="text-[11px] text-slate-500">Unduhan</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="font-semibold text-base text-slate-900 dark:text-white">
            Daftar Publikasi ({profile.articles.length})
          </h2>
        </div>

        <div className="space-y-4">
          {profile.articles.map((article) => (
            <article
              key={article.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors space-y-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {article.category_name && (
                  <span className="px-2.5 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                    {article.category_name}
                  </span>
                )}
                {article.issue_label && (
                  <span className="px-2.5 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {article.issue_label}
                  </span>
                )}
                {article.pub_code && (
                  <span className="font-mono px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {article.pub_code}
                  </span>
                )}
              </div>

              <h3 className="font-serif text-lg sm:text-xl font-bold leading-snug text-slate-900 dark:text-white">
                <Link
                  href={`/artikel/${article.slug}`}
                  className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                >
                  {article.title}
                </Link>
              </h3>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                {article.authors.map((a, idx) => (
                  <span key={`${a.name}-${idx}`} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-slate-400">•</span>}
                    <Link
                      href={`/penulis/${slugify(a.name)}`}
                      className={`hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline ${
                        slugify(a.name) === profile.slug ? "font-semibold text-indigo-600 dark:text-indigo-400" : ""
                      }`}
                    >
                      {a.name}
                    </Link>
                    {a.nim && <span className="text-slate-400">({a.nim})</span>}
                  </span>
                ))}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                {article.abstract}
              </p>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDateId(article.published_at || article.submitted_at)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" /> {article.views}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Download className="w-3.5 h-3.5" /> {article.downloads}
                  </span>
                </div>

                <Link
                  href={`/artikel/${article.slug}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Baca & Unduh PDF →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
