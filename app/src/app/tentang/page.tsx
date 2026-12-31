import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, ClipboardCheck, Download, Headphones, Mail, MessageCircle, Sparkles, Upload } from "lucide-react";
import { getSettings } from "@/lib/db";
import { buildWhatsAppHref } from "@/lib/citations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tentang & Panduan Publikasi",
  description: "Panduan penulisan, template artikel ilmiah, ketentuan submit, dan kontak pengelola JurnalKita.",
  alternates: { canonical: "/tentang" },
};

export default async function AboutPage() {
  const settings = await getSettings();
  const primaryWaContact = settings.admin_contacts.find((c) => c.whatsapp);
  const promoWaHref = primaryWaContact?.whatsapp
    ? buildWhatsAppHref(
        primaryWaContact.whatsapp,
        `Halo ${primaryWaContact.name}, saya ingin mendapatkan Kode Akses Submit Artikel (Promo Rp 15.000/artikel) di ${settings.journal_name}.`
      )
    : "";

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt={settings.journal_name}
            className="w-11 h-11 rounded-xl object-cover shadow-sm shrink-0"
          />
          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold">{settings.journal_name}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{settings.institution}</p>
          </div>
        </div>

        <div className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
          {settings.about_text}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h2 className="font-semibold text-base">Ketentuan Naskah</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              Format file wajib <strong>PDF</strong> dengan ukuran maksimal <strong>25 MB</strong>.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              Sertakan judul lengkap, daftar penulis beserta NIM, abstrak, dan kata kunci yang relevan.
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              Pengiriman naskah memerlukan <strong>Kode Akses Kelas</strong> yang dibagikan oleh pengelola.
            </li>
          </ul>
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-2.5">
          <Link
            href="/submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
          >
            <Upload className="w-4 h-4" />
            Mulai Submit Artikel
          </Link>
          <a
            href="/api/template"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
          >
            <Download className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Download Template Artikel (.docx)
          </a>
          <Link
            href="/cek-status"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
          >
            <ClipboardCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Cek Status Pengajuan
          </Link>
        </div>
      </div>

      {/* Biaya & Alur Publikasi Card */}
      <div
        id="biaya"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Biaya &amp; Alur Publikasi</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Terbuka untuk publikasi artikel ilmiah, makalah, dan tugas kuliah mahasiswa.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 text-xs sm:text-sm font-bold">
            PROMO Rp 15.000 / Artikel
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Link publikasi resmi &amp; PDF viewer modern (HP &amp; desktop)</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>ID Publikasi otomatis &amp; generator sitasi (APA, IEEE, BibTeX)</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Notifikasi email resmi + QR Code artikel siap scan</span>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>Halaman profil penulis, cek status &amp; SEO Google Scholar</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {[
            {
              step: "1",
              title: "Hubungi Admin & Kirim Bukti",
              desc: "Chat pengelola via WhatsApp untuk info pembayaran dan kirimkan bukti transfer.",
            },
            {
              step: "2",
              title: "Terima Kode Akses",
              desc: "Pengelola langsung mengirimkan Kode Akses (1× pakai) ke WhatsApp kamu.",
            },
            {
              step: "3",
              title: "Submit & Terbit",
              desc: "Unggah naskah PDF di halaman Submit Artikel. Setelah di-ACC, artikel langsung terbit!",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-1"
            >
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                {item.step}
              </span>
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white pt-1">{item.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            * Gratis bagi kelas mitra atau pemegang Kode Akses Kelas gratis dari pengelola.
          </p>
          {promoWaHref && (
            <a
              href={promoWaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Dapatkan Kode Akses via WA
            </a>
          )}
        </div>
      </div>

      {settings.admin_contacts.length > 0 && (
        <div
          id="kontak"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg">Kontak Pengelola & Bantuan</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Butuh kode akses kelas, tanya status review, atau ada kendala saat upload? Hubungi salah satu pengelola di bawah.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {settings.admin_contacts.map((c) => {
              const waHref = c.whatsapp
                ? buildWhatsAppHref(
                    c.whatsapp,
                    `Halo ${c.name}, saya butuh bantuan terkait publikasi artikel di ${settings.journal_name}.`
                  )
                : "";
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">{c.name}</div>
                    {c.role && <div className="text-xs text-slate-500 dark:text-slate-400">{c.role}</div>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Chat WhatsApp
                      </a>
                    )}
                    {c.email && (
                      <a
                        href={`mailto:${c.email}?subject=${encodeURIComponent(`Bantuan ${settings.journal_name}`)}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5 text-sky-500" /> Kirim Email
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
