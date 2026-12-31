import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MessageCircle } from "lucide-react";
import { Plus_Jakarta_Sans, Source_Serif_4, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { getSettings } from "@/lib/db";
import { buildWhatsAppHref } from "@/lib/citations";
import { getSiteUrl } from "@/lib/seo";
import { Navbar } from "@/components/Navbar";

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const fontSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const siteUrl = getSiteUrl();
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: settings.journal_name,
      template: `%s | ${settings.journal_name}`,
    },
    description: `${settings.journal_subtitle}. ${settings.institution}.`,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: "id_ID",
      url: siteUrl,
      siteName: settings.journal_name,
      title: settings.journal_name,
      description: `${settings.journal_subtitle}. ${settings.institution}.`,
    },
    twitter: {
      card: "summary_large_image",
      title: settings.journal_name,
      description: `${settings.journal_subtitle}. ${settings.institution}.`,
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const year = new Date().getFullYear();

  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${fontSans.variable} ${fontSerif.variable} ${fontMono.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('jurnal-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans min-h-screen flex flex-col">
        <Navbar journalName={settings.journal_name} />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 mt-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-5 space-y-3">
                <Link href="/" className="inline-flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt={settings.journal_name}
                    className="w-8 h-8 rounded-lg object-cover shadow-sm"
                  />
                  <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                    {settings.journal_name}
                  </span>
                </Link>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                  {settings.journal_subtitle}. {settings.institution}.
                </p>
              </div>

              <div className="md:col-span-3 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                  Navigasi
                </h3>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  <li>
                    <Link href="/" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                      Beranda
                    </Link>
                  </li>
                  <li>
                    <Link href="/arsip" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                      Arsip Edisi
                    </Link>
                  </li>
                  <li>
                    <Link href="/submit" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                      Submit Artikel
                    </Link>
                  </li>
                  <li>
                    <Link href="/cek-status" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                      Cek Status Pengajuan
                    </Link>
                  </li>
                  <li>
                    <Link href="/tentang" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                      Tentang & Panduan
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="md:col-span-4 space-y-2.5">
                {settings.admin_contacts.length > 0 ? (
                  <>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                      Hubungi Pengelola
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {settings.admin_contacts.map((c) => {
                        const waHref = c.whatsapp
                          ? buildWhatsAppHref(
                              c.whatsapp,
                              `Halo ${c.name}, saya ingin bertanya terkait publikasi artikel di ${settings.journal_name}.`
                            )
                          : "";
                        return (
                          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {c.name}
                              {c.role ? (
                                <span className="text-slate-400 font-normal"> • {c.role}</span>
                              ) : null}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-medium transition-colors"
                                >
                                  <MessageCircle className="w-3 h-3" /> WA
                                </a>
                              )}
                              {c.email && (
                                <a
                                  href={`mailto:${c.email}?subject=${encodeURIComponent(`Pertanyaan ${settings.journal_name}`)}`}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 font-medium transition-colors"
                                >
                                  <Mail className="w-3 h-3" /> Email
                                </a>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : (
                  <>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-slate-200">
                      Standar Publikasi
                    </h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      <li>Akses Terbuka (Open Access)</li>
                      <li>Naskah Lengkap Format PDF</li>
                      <li>Sitasi Otomatis APA, IEEE & BibTeX</li>
                    </ul>
                  </>
                )}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <p>
                &copy; {year} {settings.journal_name}. Seluruh hak cipta naskah tetap milik masing-masing penulis.
              </p>
              <p>Portal Publikasi Karya Ilmiah</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
