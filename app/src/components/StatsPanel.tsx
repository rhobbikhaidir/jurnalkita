"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  BookCheck,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Trophy,
} from "lucide-react";

interface AnalyticsData {
  summary: {
    total: number;
    published: number;
    pending: number;
    rejected: number;
    totalViews: number;
    totalDownloads: number;
  };
  byCategory: { label: string; count: number }[];
  byClass: { label: string; count: number }[];
  topArticles: {
    id: number;
    slug: string;
    title: string;
    views: number;
    downloads: number;
    pub_code: string;
  }[];
}

export function StatsPanel() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/editorial/analytics", { cache: "no-store" });
        if (!res.ok) throw new Error("Gagal memuat statistik.");
        const json = (await res.json()) as AnalyticsData;
        if (active) setData(json);
      } catch {
        if (active) setError("Tidak dapat memuat data statistik portal.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
        Memuat statistik portal...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 text-sm text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl">
        {error || "Data statistik tidak tersedia."}
      </div>
    );
  }

  const maxCat = Math.max(1, ...data.byCategory.map((c) => c.count));
  const maxClass = Math.max(1, ...data.byClass.map((c) => c.count));

  const kpis = [
    {
      label: "Total Artikel",
      value: data.summary.total,
      icon: FileText,
      tone: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300",
    },
    {
      label: "Sudah Terbit",
      value: data.summary.published,
      icon: BookCheck,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    {
      label: "Menunggu ACC",
      value: data.summary.pending,
      icon: Clock,
      tone: "text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300",
    },
    {
      label: "Total Dibaca",
      value: data.summary.totalViews,
      icon: Eye,
      tone: "text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-300",
    },
    {
      label: "Total Unduhan",
      value: data.summary.totalDownloads,
      icon: Download,
      tone: "text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-300",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold text-slate-900 dark:text-white leading-tight">
                  {item.value.toLocaleString("id-ID")}
                </p>
                <p className="text-xs text-slate-500 truncate">{item.label}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-base">Artikel per Kategori</h2>
          </div>
          {data.byCategory.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data artikel.</p>
          ) : (
            <div className="space-y-3">
              {data.byCategory.map((item) => {
                const pct = Math.max(6, Math.round((item.count / maxCat) * 100));
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                        {item.label}
                      </span>
                      <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                        {item.count}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-bold text-base">Artikel per Kelas</h2>
          </div>
          {data.byClass.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada data kelas.</p>
          ) : (
            <div className="space-y-3">
              {data.byClass.map((item) => {
                const pct = Math.max(6, Math.round((item.count / maxClass) * 100));
                return (
                  <div key={item.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                        {item.label}
                      </span>
                      <span className="font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                        {item.count}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-500" />
          <h2 className="font-bold text-base">Top 5 Artikel Terpopuler</h2>
        </div>

        {data.topArticles.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada artikel yang diterbitkan.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.topArticles.map((art, idx) => (
              <div
                key={art.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 text-slate-700 dark:text-slate-200">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/artikel/${art.slug}`}
                      className="font-medium text-sm text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-2 inline-flex items-center gap-1"
                    >
                      {art.title}
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
                    </Link>
                    {art.pub_code && (
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">{art.pub_code}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 pl-9 sm:pl-0 shrink-0">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-sky-500" /> {art.views}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Download className="w-3.5 h-3.5 text-violet-500" /> {art.downloads}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
