import Link from "next/link";
import { ArrowLeft, BookMarked, Upload } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[68vh] flex items-center justify-center py-8">
      <div className="max-w-xl w-full text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm space-y-6 relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-indigo-500/10 dark:bg-indigo-500/15 blur-3xl"
        />

        {/* Animated Editorial Illustration */}
        <div className="relative flex justify-center pt-1">
          <svg
            viewBox="0 0 280 190"
            className="w-60 sm:w-68 h-auto select-none"
            role="img"
            aria-label="Ilustrasi halaman tidak ditemukan"
          >
            <defs>
              <linearGradient id="jkBookGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#6366f1" />
                <stop offset="100%" stopColor="#4338ca" />
              </linearGradient>
              <linearGradient id="jkGlassGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#818cf8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.12" />
              </linearGradient>
            </defs>

            {/* Soft ground shadow */}
            <ellipse
              cx="140"
              cy="170"
              rx="82"
              ry="10"
              className="fill-slate-200/80 dark:fill-slate-800/80"
            />

            {/* Twinkling stars */}
            <g className="animate-jk-twinkle">
              <path
                d="M44 42 L46.5 48.5 L53 51 L46.5 53.5 L44 60 L41.5 53.5 L35 51 L41.5 48.5 Z"
                className="fill-indigo-400"
              />
            </g>
            <g className="animate-jk-twinkle-delay">
              <path
                d="M236 34 L238 39 L243 41 L238 43 L236 48 L234 43 L229 41 L234 39 Z"
                className="fill-amber-400"
              />
            </g>
            <circle cx="222" cy="128" r="3.5" className="fill-indigo-300 dark:fill-indigo-500/70 animate-jk-twinkle" />
            <circle cx="56" cy="120" r="2.8" className="fill-sky-400/80 animate-jk-twinkle-delay" />

            {/* Floating open journal book */}
            <g className="animate-jk-float">
              {/* Floating stray paper behind book */}
              <g transform="translate(178 24) rotate(12)">
                <rect
                  x="0"
                  y="0"
                  width="36"
                  height="46"
                  rx="5"
                  className="fill-white dark:fill-slate-800 stroke-slate-300 dark:stroke-slate-600"
                  strokeWidth="1.5"
                />
                <line x1="7" y1="12" x2="27" y2="12" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="2" strokeLinecap="round" />
                <line x1="7" y1="19" x2="29" y2="19" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="2" strokeLinecap="round" />
                <line x1="7" y1="26" x2="22" y2="26" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="2" strokeLinecap="round" />
                <text x="13" y="40" fontSize="12" fontWeight="700" className="fill-indigo-500">?</text>
              </g>

              {/* Book cover base */}
              <rect x="64" y="62" width="152" height="94" rx="12" fill="url(#jkBookGrad)" />

              {/* Left page */}
              <path
                d="M72 68 H134 C137 68 140 71 140 74 V150 C136 146 128 145 118 145 H72 Z"
                className="fill-white dark:fill-slate-900"
              />
              {/* Right page */}
              <path
                d="M208 68 H146 C143 68 140 71 140 74 V150 C144 146 152 145 162 145 H208 Z"
                className="fill-slate-50 dark:fill-slate-800"
              />
              {/* Center spine crease */}
              <line
                x1="140"
                y1="72"
                x2="140"
                y2="150"
                className="stroke-slate-200 dark:stroke-slate-700"
                strokeWidth="1.5"
              />

              {/* Left page skeleton text */}
              <rect x="82" y="80" width="40" height="5" rx="2.5" className="fill-indigo-200 dark:fill-indigo-800" />
              <rect x="82" y="92" width="46" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
              <rect x="82" y="100" width="42" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
              <rect x="82" y="108" width="45" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
              <rect x="82" y="116" width="32" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
              <rect x="82" y="128" width="44" height="8" rx="3" className="fill-slate-100 dark:fill-slate-800" />

              {/* Right page "404" */}
              <text
                x="174"
                y="108"
                textAnchor="middle"
                fontSize="22"
                fontWeight="800"
                className="fill-indigo-600 dark:fill-indigo-400 font-mono"
              >
                404
              </text>
              <rect x="154" y="118" width="40" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
              <rect x="160" y="126" width="28" height="3.5" rx="1.75" className="fill-slate-200 dark:fill-slate-700" />
            </g>

            {/* Animated scanning magnifying glass */}
            <g className="animate-jk-scan">
              <circle
                cx="126"
                cy="102"
                r="24"
                fill="url(#jkGlassGrad)"
                stroke="#4f46e5"
                strokeWidth="4.5"
              />
              {/* Lens glare */}
              <path
                d="M114 93 A15 15 0 0 1 128 86"
                stroke="#ffffff"
                strokeOpacity="0.75"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />
              {/* Handle */}
              <line
                x1="143"
                y1="119"
                x2="162"
                y2="138"
                stroke="#312e81"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <line
                x1="143"
                y1="119"
                x2="162"
                y2="138"
                stroke="#6366f1"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        {/* Copy */}
        <div className="space-y-2.5 relative">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-bold tracking-wider uppercase bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            Error 404
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Maaf, artikel atau halaman yang kamu cari tidak tersedia, mungkin sudah dipindahkan, atau tautannya kurang tepat.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 relative">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
          <Link
            href="/arsip"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
          >
            <BookMarked className="w-4 h-4 text-indigo-500" />
            Lihat Arsip
          </Link>
          <Link
            href="/submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Submit Artikel
          </Link>
        </div>
      </div>
    </div>
  );
}
