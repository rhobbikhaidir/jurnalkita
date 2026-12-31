"use client";

import { useState } from "react";
import { Check, Copy, Quote, Share2 } from "lucide-react";

export function CitationBox({
  apa,
  ieee,
  bibtex,
}: {
  apa: string;
  ieee: string;
  bibtex: string;
}) {
  const [tab, setTab] = useState<"apa" | "ieee" | "bibtex">("apa");
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const activeText = tab === "apa" ? apa : tab === "ieee" ? ieee : bibtex;

  const copyText = async (text: string, isLink = false) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isLink) {
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      } else {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // fallback ignore
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-sm flex items-center gap-2 text-slate-900 dark:text-white">
          <Quote className="w-4 h-4 text-indigo-600" />
          Sitasi Artikel
        </h3>
        <button
          type="button"
          onClick={() => copyText(window.location.href, true)}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {linkCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
          {linkCopied ? "Link Disalin" : "Salin Link"}
        </button>
      </div>

      <div className="flex gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
        {(["apa", "ieee", "bibtex"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg uppercase transition-colors ${
              tab === k
                ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      <pre className="text-xs leading-relaxed whitespace-pre-wrap break-words font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-slate-700 dark:text-slate-300">
        {activeText}
      </pre>

      <button
        type="button"
        onClick={() => copyText(activeText)}
        className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700 text-white transition-colors"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? "Sitasi Berhasil Disalin!" : `Copy Sitasi ${tab.toUpperCase()}`}
      </button>
    </div>
  );
}
