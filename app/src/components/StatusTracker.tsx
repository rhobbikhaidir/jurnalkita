"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  FileUp,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
  User,
  X,
  XCircle,
} from "lucide-react";
import type { AdminContact, ArticleStatus, Author } from "@/lib/types";
import { buildWhatsAppHref, formatBytes, formatDateId, slugify } from "@/lib/citations";

interface TrackedArticle {
  tracking_code: string;
  title: string;
  status: ArticleStatus;
  review_note: string;
  submitted_at: string;
  published_at: string | null;
  slug: string;
  pub_code: string;
  category_name: string | null;
  issue_label: string | null;
  class_name: string | null;
  authors: Author[];
  pdf_original_name: string;
  pdf_size: number;
  can_revise: boolean;
}

interface ToastState {
  type: "error" | "success";
  message: string;
}

export function StatusTracker({
  initialCode = "",
  recaptchaSiteKey = "",
  adminContacts = [],
  journalName = "JurnalKita",
}: {
  initialCode?: string;
  recaptchaSiteKey?: string;
  adminContacts?: AdminContact[];
  journalName?: string;
}) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [article, setArticle] = useState<TrackedArticle | null>(null);

  // Revision upload state
  const [verifyContact, setVerifyContact] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const [submittingRev, setSubmittingRev] = useState(false);
  const [revError, setRevError] = useState("");
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (type: "error" | "success", message: string) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const lookupCode = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) {
      setError("Masukkan kode tracking terlebih dahulu (contoh: JK-2026-0001).");
      return;
    }
    setLoading(true);
    setError("");
    setRevError("");
    try {
      const res = await fetch(`/api/tracking?code=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setArticle(null);
        setError(data.error || "Kode tracking tidak ditemukan.");
      } else {
        setArticle(data.article);
        setVerifyContact("");
        setPdfFile(null);
      }
    } catch {
      setError("Terjadi gangguan jaringan saat memeriksa status.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode.trim()) {
      void lookupCode(initialCode);
    }
  }, [initialCode, lookupCode]);

  // Mount reCAPTCHA only when revision upload form is visible
  const showRevisionForm = Boolean(article?.can_revise);
  useEffect(() => {
    if (!showRevisionForm || !recaptchaSiteKey) {
      recaptchaWidgetIdRef.current = null;
      setRecaptchaToken("");
      return;
    }

    const renderWidget = () => {
      if (
        !window.grecaptcha ||
        !recaptchaContainerRef.current ||
        recaptchaWidgetIdRef.current !== null
      ) {
        return;
      }
      window.grecaptcha.ready(() => {
        if (!recaptchaContainerRef.current || recaptchaWidgetIdRef.current !== null) return;
        const isDark = document.documentElement.classList.contains("dark");
        recaptchaWidgetIdRef.current = window.grecaptcha!.render(recaptchaContainerRef.current, {
          sitekey: recaptchaSiteKey,
          theme: isDark ? "dark" : "light",
          callback: (token: string) => setRecaptchaToken(token),
          "expired-callback": () => setRecaptchaToken(""),
          "error-callback": () => setRecaptchaToken(""),
        });
      });
    };

    if (window.grecaptcha) {
      renderWidget();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-recaptcha-v2="true"]');
    if (existing) {
      existing.addEventListener("load", renderWidget);
      return () => existing.removeEventListener("load", renderWidget);
    }

    const script = document.createElement("script");
    script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.recaptchaV2 = "true";
    script.addEventListener("load", renderWidget);
    document.head.appendChild(script);
    return () => script.removeEventListener("load", renderWidget);
  }, [showRevisionForm, recaptchaSiteKey]);

  const resetRecaptcha = () => {
    setRecaptchaToken("");
    if (window.grecaptcha && recaptchaWidgetIdRef.current !== null) {
      try {
        window.grecaptcha.reset(recaptchaWidgetIdRef.current);
      } catch {
        // ignore
      }
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupCode(codeInput);
  };

  const handleRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!article) return;
    setRevError("");

    if (!verifyContact.trim()) {
      const msg = "Masukkan nomor WhatsApp atau email yang digunakan saat submit.";
      setRevError(msg);
      showToast("error", msg);
      return;
    }
    if (!pdfFile) {
      const msg = "Pilih file PDF revisi terlebih dahulu.";
      setRevError(msg);
      showToast("error", msg);
      return;
    }
    if (recaptchaSiteKey && !recaptchaToken) {
      const msg = "Harap centang verifikasi Google reCAPTCHA terlebih dahulu.";
      setRevError(msg);
      showToast("error", msg);
      return;
    }

    setSubmittingRev(true);
    try {
      const fd = new FormData();
      fd.append("trackingCode", article.tracking_code);
      fd.append("verifyContact", verifyContact.trim());
      fd.append("recaptchaToken", recaptchaToken);
      fd.append("pdf", pdfFile);

      const res = await fetch("/api/tracking", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Gagal mengunggah revisi PDF.";
        setRevError(msg);
        showToast("error", msg);
        resetRecaptcha();
      } else {
        showToast("success", data.message || "Revisi PDF berhasil diunggah!");
        resetRecaptcha();
        await lookupCode(article.tracking_code);
      }
    } catch {
      const msg = "Terjadi gangguan jaringan saat mengunggah revisi.";
      setRevError(msg);
      showToast("error", msg);
      resetRecaptcha();
    } finally {
      setSubmittingRev(false);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div
          role="alert"
          className={`fixed bottom-5 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium ${
            toast.type === "error"
              ? "bg-rose-600 border-rose-500 text-white"
              : "bg-emerald-600 border-emerald-500 text-white"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="p-0.5 rounded-md hover:bg-white/20 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-3"
      >
        <label className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
          Masukkan Kode Tracking Pengajuan
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Contoh: JK-2026-0001"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors shrink-0"
          >
            {loading ? "Mencari..." : "Cek Status"}
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Kode tracking diberikan otomatis setelah kamu mengirim artikel di halaman{" "}
          <Link href="/submit" className="text-indigo-600 dark:text-indigo-400 underline">
            Submit Artikel
          </Link>
          .
        </p>
      </form>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {article && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                {article.tracking_code}
              </span>
              {article.pub_code && (
                <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                  ID: {article.pub_code}
                </span>
              )}
            </div>

            {article.status === "published" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" /> Sudah Diterbitkan
              </span>
            )}
            {article.status === "pending" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                <Clock className="w-3.5 h-3.5" /> Menunggu Moderasi Pengelola
              </span>
            )}
            {article.status === "rejected" && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                <XCircle className="w-3.5 h-3.5" /> Perlu Revisi / Ditolak
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
              {article.title}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {article.authors.map((a, idx) => (
                <Link
                  key={`${a.name}-${idx}`}
                  href={`/penulis/${slugify(a.name)}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs hover:border-indigo-400 transition-colors"
                >
                  <User className="w-3 h-3 text-indigo-500" />
                  <span className="font-medium">{a.name}</span>
                  {a.nim && <span className="text-slate-500">({a.nim})</span>}
                </Link>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-400 block">Tanggal Pengajuan</span>
              <span className="font-medium">{formatDateId(article.submitted_at)}</span>
            </div>
            {article.published_at && (
              <div>
                <span className="text-slate-400 block">Tanggal Terbit</span>
                <span className="font-medium">{formatDateId(article.published_at)}</span>
              </div>
            )}
            {article.category_name && (
              <div>
                <span className="text-slate-400 block">Kategori / Mata Kuliah</span>
                <span className="font-medium">{article.category_name}</span>
              </div>
            )}
            <div>
              <span className="text-slate-400 block">Naskah PDF Saat Ini</span>
              <span className="font-medium inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-indigo-500" />
                {article.pdf_original_name} ({formatBytes(article.pdf_size)})
              </span>
            </div>
          </div>

          {article.status === "published" && (
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-emerald-800 dark:text-emerald-200">
                Selamat! Artikel kamu sudah resmi diterbitkan dan dapat dibaca serta disitasi secara publik.
              </div>
              <Link
                href={`/artikel/${article.slug}`}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 transition-colors"
              >
                Buka Halaman Artikel <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          {article.status === "pending" && (
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-sm text-amber-800 dark:text-amber-200">
              Naskah kamu sedang dalam antrean pemeriksaan pengelola. Silakan cek halaman ini secara berkala atau tunggu kabar dari pengelola melalui WhatsApp/Email.
            </div>
          )}

          {article.status === "rejected" && (
            <div className="space-y-5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  Catatan Revisi dari Pengelola
                </p>
                <p className="text-sm text-rose-900 dark:text-rose-100 whitespace-pre-line">
                  {article.review_note || "Silakan perbaiki format/isi naskah PDF lalu unggah kembali versi revisi di bawah ini."}
                </p>
              </div>

              <form onSubmit={handleRevisionSubmit} className="space-y-4">
                <div>
                  <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                    Unggah File PDF Revisi
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Untuk keamanan, masukkan Nomor WhatsApp atau Email yang sama dengan saat kamu mengirim artikel ini.
                  </p>
                </div>

                {revError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{revError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Verifikasi No. WhatsApp atau Email Pengirim <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={verifyContact}
                    onChange={(e) => setVerifyContact(e.target.value)}
                    placeholder="Contoh: 081234567890 atau nama@email.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    File PDF Revisi Terbaru (Maks 25 MB) <span className="text-rose-500">*</span>
                  </label>
                  <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-2xl p-5 cursor-pointer bg-slate-50 dark:bg-slate-950/60 transition-colors">
                    <FileUp className="w-6 h-6 text-indigo-500 mb-1.5" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200 text-center">
                      {pdfFile
                        ? `${pdfFile.name} (${(pdfFile.size / (1024 * 1024)).toFixed(2)} MB)`
                        : "Klik untuk pilih file PDF revisi"}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">Hanya file .pdf yang diterima</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>

                {recaptchaSiteKey && (
                  <div className="p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5 overflow-hidden">
                    <label className="text-xs font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        Verifikasi Keamanan <span className="text-rose-500">*</span>
                      </span>
                    </label>
                    <div className="w-full overflow-hidden">
                      <div className="origin-top-left scale-[0.84] min-[400px]:scale-[0.92] sm:scale-100 h-[66px] min-[400px]:h-[72px] sm:h-[78px] w-[304px]">
                        <div ref={recaptchaContainerRef} />
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingRev}
                  className="w-full py-2.5 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors"
                >
                  {submittingRev ? "Mengunggah Revisi..." : "Kirim PDF Revisi untuk Review Ulang"}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {adminContacts.length > 0 && (
        <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span>Lupa kode tracking atau butuh bantuan revisi? Hubungi pengelola:</span>
          <div className="flex flex-wrap gap-2">
            {adminContacts.map((c) => {
              const waHref = c.whatsapp
                ? buildWhatsAppHref(
                    c.whatsapp,
                    `Halo ${c.name}, saya butuh bantuan cek status pengajuan artikel di ${journalName}.`
                  )
                : "";
              const href = waHref || (c.email ? `mailto:${c.email}` : "");
              if (!href) return null;
              return (
                <a
                  key={c.id}
                  href={href}
                  target={waHref ? "_blank" : undefined}
                  rel={waHref ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-400 font-medium transition-colors"
                >
                  {waHref ? (
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Mail className="w-3.5 h-3.5 text-sky-500" />
                  )}
                  {c.name}
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
