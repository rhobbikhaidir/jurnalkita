"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  FileText,
  Eye,
  Download,
  Calendar,
  User,
  Tag,
  ArrowRight,
  BookMarked,
  ArrowUpDown,
  Layers,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { Article, Category, Issue } from "@/lib/types";
import { formatDateId, slugify } from "@/lib/citations";
import { StyledSelect } from "./StyledSelect";

export function JournalCatalog({
  initialArticles,
  categories,
  issues,
}: {
  initialArticles: Article[];
  categories: Category[];
  issues: Issue[];
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [issueId, setIssueId] = useState<string>("");
  const [sort, setSort] = useState<"newest" | "popular">("newest");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setPage(1);
  }, [query, categoryId, issueId, sort]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = initialArticles.filter((a) => {
      if (categoryId && String(a.category_id) !== categoryId) return false;
      if (issueId && String(a.issue_id) !== issueId) return false;
      if (!q) return true;
      const authorText = a.authors.map((x) => `${x.name} ${x.nim}`).join(" ").toLowerCase();
      return (
        a.title.toLowerCase().includes(q) ||
        a.abstract.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q) ||
        a.lecturer.toLowerCase().includes(q) ||
        authorText.includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sort === "popular") {
        return b.downloads * 2 + b.views - (a.downloads * 2 + a.views);
      }
      return (b.published_at || b.submitted_at).localeCompare(a.published_at || a.submitted_at);
    });
  }, [initialArticles, query, categoryId, issueId, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage]);
  const startIdx = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(filtered.length, safePage * pageSize);

  return (
    <section className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari judul, penulis, NIM, atau kata kunci..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm shadow-sm hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25 transition-all"
            />
          </div>

          <div className="md:col-span-3">
            <StyledSelect
              aria-label="Filter kategori"
              icon={<Layers className="w-4 h-4" />}
              value={categoryId}
              onChange={setCategoryId}
              placeholder="Semua Kategori"
              searchable
              clearable
              options={[
                { value: "", label: "Semua Kategori" },
                ...categories.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <StyledSelect
              aria-label="Filter edisi"
              icon={<BookMarked className="w-4 h-4" />}
              value={issueId}
              onChange={setIssueId}
              placeholder="Semua Edisi"
              clearable
              options={[
                { value: "", label: "Semua Edisi" },
                ...issues.map((i) => ({
                  value: String(i.id),
                  label: `Vol.${i.volume} No.${i.number} (${i.year})`,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-2">
            <StyledSelect
              aria-label="Urutkan artikel"
              icon={<ArrowUpDown className="w-4 h-4" />}
              value={sort}
              onChange={(v) => setSort((v === "popular" ? "popular" : "newest"))}
              options={[
                { value: "newest", label: "Terbaru" },
                { value: "popular", label: "Terpopuler" },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <span>
          Menampilkan{" "}
          <strong className="text-slate-800 dark:text-slate-200">
            {filtered.length > 0 ? `${startIdx}–${endIdx}` : "0"}
          </strong>{" "}
          dari <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> artikel terbit
        </span>
        {(query || categoryId || issueId) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategoryId("");
              setIssueId("");
            }}
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            Reset filter
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl">
          <FileText className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="font-semibold text-slate-700 dark:text-slate-200">Belum ada artikel yang cocok</p>
          <p className="text-sm text-slate-500 mt-1">
            Coba ubah kata kunci pencarian atau kirim artikel baru lewat tombol Submit Artikel.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {paginated.map((article) => {
            const kwList = article.keywords
              .split(",")
              .map((k) => k.trim())
              .filter(Boolean)
              .slice(0, 5);
            return (
              <article
                key={article.id}
                className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2.5 text-xs">
                  {article.category_name && (
                    <span className="px-2.5 py-1 rounded-full font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                      {article.category_name}
                    </span>
                  )}
                  {article.issue_label && (
                    <span className="px-2.5 py-1 rounded-full font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {article.issue_label}
                    </span>
                  )}
                  {article.pub_code && (
                    <span className="font-mono px-2.5 py-1 rounded-full bg-slate-100/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {article.pub_code}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 ml-auto">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDateId(article.published_at || article.submitted_at)}
                  </span>
                </div>

                <Link href={`/artikel/${article.slug}`}>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug">
                    {article.title}
                  </h2>
                </Link>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2.5 text-sm text-slate-600 dark:text-slate-300">
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <User className="w-4 h-4 text-slate-400 shrink-0" />
                    {article.authors.map((a, idx) => (
                      <span key={`${a.name}-${idx}`} className="inline-flex items-center">
                        {idx > 0 && <span className="mr-1.5 text-slate-400">,</span>}
                        <Link
                          href={`/penulis/${slugify(a.name)}`}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline font-medium"
                        >
                          {a.name}
                        </Link>
                        {a.nim && <span className="ml-1 text-slate-500">({a.nim})</span>}
                      </span>
                    ))}
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {article.abstract}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {kwList.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => setQuery(kw)}
                        className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/50 transition-colors"
                      >
                        <Tag className="w-3 h-3" />
                        {kw}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> {article.views}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" /> {article.downloads}
                    </span>
                    <Link
                      href={`/artikel/${article.slug}`}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Baca & PDF <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}

          {totalPages > 1 && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Halaman <strong className="text-slate-800 dark:text-slate-200">{safePage}</strong> dari{" "}
                <strong className="text-slate-800 dark:text-slate-200">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-xs font-semibold transition-colors"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
