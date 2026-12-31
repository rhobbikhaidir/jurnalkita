"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy, Download, FileUp, Mail, MessageCircle, Plus, Trash2, AlertCircle, ShieldCheck, X } from "lucide-react";
import type { AdminContact, Author, Category, Issue } from "@/lib/types";
import { buildWhatsAppHref } from "@/lib/citations";
import { StyledSelect } from "./StyledSelect";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      render: (
        container: HTMLElement,
        params: {
          sitekey: string;
          theme?: "light" | "dark";
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
        }
      ) => number;
      reset: (widgetId?: number) => void;
    };
  }
}

interface ToastState {
  type: "error" | "success";
  message: string;
}

export function SubmitForm({
  categories,
  issues,
  quickPublish = false,
  recaptchaSiteKey = "",
  adminContacts = [],
  journalName = "JurnalKita",
  onSuccess,
}: {
  categories: Category[];
  issues: Issue[];
  quickPublish?: boolean;
  recaptchaSiteKey?: string;
  adminContacts?: AdminContact[];
  journalName?: string;
  onSuccess?: () => void;
}) {
  const [submitCode, setSubmitCode] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [customCategories, setCustomCategories] = useState<{ value: string; label: string }[]>([]);
  const [issueId, setIssueId] = useState(
    String((issues.find((i) => i.is_current) || issues[0])?.id || "")
  );
  const [lecturer, setLecturer] = useState("");
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [authors, setAuthors] = useState<Author[]>([{ name: "", nim: "" }]);
  const [abstractText, setAbstractText] = useState("");
  const [keywords, setKeywords] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState("");
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaWidgetIdRef = useRef<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [result, setResult] = useState<{
    id: number;
    slug: string;
    trackingCode?: string;
    pubCode?: string;
    status: string;
    message: string;
  } | null>(null);
  const [copiedTrack, setCopiedTrack] = useState(false);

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

  const categoryOptions = useMemo(() => {
    const base = categories.map((c) => ({ value: String(c.id), label: c.name }));
    return [...customCategories, ...base];
  }, [categories, customCategories]);

  const handleCreateCategory = (label: string) => {
    const clean = label.trim().slice(0, 60);
    if (clean.length < 2) return;
    const customVal = `custom:${clean}`;
    setCustomCategories((prev) =>
      prev.some((c) => c.value.toLowerCase() === customVal.toLowerCase())
        ? prev
        : [{ value: customVal, label: clean }, ...prev]
    );
    setCategoryId(customVal);
    showToast("success", `Kategori baru "${clean}" dipilih.`);
  };

  useEffect(() => {
    if (quickPublish || !recaptchaSiteKey) return;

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
  }, [quickPublish, recaptchaSiteKey]);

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

  const updateAuthor = (idx: number, field: keyof Author, value: string) => {
    setAuthors((prev) => prev.map((a, i) => (i === idx ? { ...a, [field]: value } : a)));
  };

  const addAuthor = () => setAuthors((prev) => [...prev, { name: "", nim: "" }]);
  const removeAuthor = (idx: number) =>
    setAuthors((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const failSubmit = (msg: string) => {
    setError(msg);
    showToast("error", msg);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResult(null);

    if (!categoryId) {
      failSubmit("Pilih kategori / mata kuliah terlebih dahulu (atau ketik baru).");
      return;
    }

    if (!quickPublish) {
      const digitsOnly = contactWhatsapp.replace(/[\s()-]+/g, "").replace(/^\+/, "");
      if (!/^[0-9]{9,15}$/.test(digitsOnly)) {
        failSubmit("Nomor WhatsApp tidak valid (isi 9–15 angka, contoh: 081234567890).");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
        failSubmit("Alamat email pengirim tidak valid.");
        return;
      }
    }

    if (!pdfFile) {
      failSubmit("Pilih file PDF terlebih dahulu.");
      return;
    }

    if (!quickPublish && !recaptchaSiteKey) {
      failSubmit("Google reCAPTCHA belum dikonfigurasi oleh admin server.");
      return;
    }

    if (!quickPublish && !recaptchaToken) {
      failSubmit("Harap centang verifikasi Google reCAPTCHA terlebih dahulu.");
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      if (!quickPublish) {
        fd.append("submitCode", submitCode);
        fd.append("website", honeypot);
        fd.append("recaptchaToken", recaptchaToken);
      }
      if (quickPublish) fd.append("quickPublish", "true");
      fd.append("title", title);
      if (categoryId.startsWith("custom:")) {
        fd.append("customCategory", categoryId.slice("custom:".length));
      } else {
        fd.append("categoryId", categoryId);
      }
      if (issueId) fd.append("issueId", issueId);
      fd.append("lecturer", lecturer);
      fd.append("contactWhatsapp", contactWhatsapp);
      fd.append("contactEmail", contactEmail);
      fd.append("authors", JSON.stringify(authors));
      fd.append("abstract", abstractText);
      fd.append("keywords", keywords);
      fd.append("pdf", pdfFile);

      const res = await fetch("/api/articles", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        failSubmit(data.error || "Gagal mengirim artikel.");
        if (!quickPublish) resetRecaptcha();
      } else {
        setResult(data);
        showToast("success", data.message || "Artikel berhasil dikirim!");
        setTitle("");
        setCategoryId("");
        setLecturer("");
        setContactWhatsapp("");
        setContactEmail("");
        setAuthors([{ name: "", nim: "" }]);
        setAbstractText("");
        setKeywords("");
        setPdfFile(null);
        if (!quickPublish) resetRecaptcha();
        if (onSuccess) onSuccess();
      }
    } catch {
      failSubmit("Terjadi gangguan jaringan saat mengunggah.");
      if (!quickPublish) resetRecaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {toast && (
        <div
          role="alert"
          className={`fixed bottom-5 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium transition-all ${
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

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-sm space-y-2.5">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {result.message}
            </div>
            {result.trackingCode && (
              <div className="p-3 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800/80 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-[11px] text-emerald-700 dark:text-emerald-300">
                    Simpan Kode Tracking kamu untuk cek status & unggah revisi:
                  </span>
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {result.trackingCode}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (result.trackingCode && navigator.clipboard) {
                        void navigator.clipboard.writeText(result.trackingCode);
                        setCopiedTrack(true);
                        setTimeout(() => setCopiedTrack(false), 2000);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {copiedTrack ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedTrack ? "Tersalin" : "Salin Kode"}
                  </button>
                  <Link
                    href={`/cek-status?code=${encodeURIComponent(result.trackingCode)}`}
                    className="inline-flex items-center px-2.5 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  >
                    Cek Status →
                  </Link>
                </div>
              </div>
            )}
            <p className="text-xs">
              ID Pengajuan: <strong>#{result.id}</strong> — Status:{" "}
              <strong className="uppercase">{result.status}</strong>
              {result.pubCode ? (
                <>
                  {" "}• ID Publikasi: <strong className="font-mono">{result.pubCode}</strong>
                </>
              ) : null}
            </p>
            {result.status === "published" && (
              <Link
                href={`/artikel/${result.slug}`}
                className="inline-block text-xs font-semibold underline"
              >
                Lihat halaman artikel →
              </Link>
            )}
          </div>
        )}

        {!quickPublish && (
          <div>
            <label className="block text-sm font-semibold mb-1.5">
              Kode Akses / Voucher Submit <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={submitCode}
              onChange={(e) => setSubmitCode(e.target.value)}
              placeholder="Masukkan kode akses kelas atau voucher 1× pakai"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {adminContacts.length > 0 && (
              <div className="mt-2.5 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/70 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Belum punya Kode Akses? Promo Publikasi Rp 15.000 / artikel
                  </span>
                  <Link
                    href="/tentang#biaya"
                    className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                  >
                    Lihat alur &amp; fasilitas →
                  </Link>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Hubungi pengelola di bawah &amp; kirim bukti pembayaran untuk langsung mendapatkan{" "}
                  <strong>Kode Akses 1× pakai</strong> (kelas mitra gratis pakai kode kelas).
                </p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {adminContacts.map((c) => {
                    const waHref = c.whatsapp
                      ? buildWhatsAppHref(
                          c.whatsapp,
                          `Halo ${c.name}, saya ingin mendapatkan Kode Akses Submit Artikel (Promo Rp 15.000/artikel) di ${journalName}.`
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
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors"
                      >
                        {waHref ? (
                          <MessageCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                        Chat {c.name}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold mb-1.5">
            Judul Artikel Ilmiah <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            minLength={5}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Analisis Performa Algoritma Pencarian pada Dataset Akademik"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-1.5">
              Kategori / Mata Kuliah <span className="text-rose-500">*</span>
            </label>
            <StyledSelect
              value={categoryId}
              onChange={setCategoryId}
              placeholder="Pilih atau ketik kategori baru..."
              searchable
              creatable
              clearable
              onCreateOption={handleCreateCategory}
              createLabelPrefix="Tambah kategori"
              options={categoryOptions}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Tidak ada di daftar? Ketik langsung di kolom cari untuk menambah kategori baru.
            </p>
          </div>

          {quickPublish ? (
            <div>
              <label className="block text-sm font-semibold mb-1.5">Volume / Edisi</label>
              <StyledSelect
                value={issueId}
                onChange={setIssueId}
                placeholder="Pilih Volume / Edisi"
                options={issues.map((i) => ({
                  value: String(i.id),
                  label: `Vol. ${i.volume} No. ${i.number} (${i.year}) — ${i.title}`,
                }))}
              />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-semibold mb-1.5">Dosen Pengampu (Opsional)</label>
              <input
                type="text"
                value={lecturer}
                onChange={(e) => setLecturer(e.target.value)}
                placeholder="Contoh: Dr. Budi Santoso, M.Kom."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}
        </div>

        {quickPublish && (
          <div>
            <label className="block text-sm font-semibold mb-1.5">Dosen Pengampu (Opsional)</label>
            <input
              type="text"
              value={lecturer}
              onChange={(e) => setLecturer(e.target.value)}
              placeholder="Contoh: Dr. Budi Santoso, M.Kom."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-semibold">
              Daftar Penulis <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={addAuthor}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Penulis
            </button>
          </div>

          <div className="space-y-2">
            {authors.map((author, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={author.name}
                  onChange={(e) => updateAuthor(idx, "name", e.target.value)}
                  placeholder={`Nama Penulis ${idx + 1}`}
                  className="col-span-7 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={author.nim}
                  onChange={(e) => updateAuthor(idx, "nim", e.target.value)}
                  placeholder="NIM"
                  className="col-span-4 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => removeAuthor(idx)}
                  disabled={authors.length === 1}
                  className="col-span-1 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3">
          <div>
            <p className="text-sm font-semibold">
              Kontak Pengirim {!quickPublish && <span className="text-rose-500">*</span>}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Digunakan pengelola untuk memberi kabar jika artikel sudah terbit atau perlu revisi.{" "}
              <strong>Tidak ditampilkan ke publik.</strong>
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                No. WhatsApp {!quickPublish && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="tel"
                required={!quickPublish}
                value={contactWhatsapp}
                onChange={(e) => setContactWhatsapp(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Email {!quickPublish && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="email"
                required={!quickPublish}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Contoh: nama@email.com"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5">
            Abstrak <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            minLength={20}
            rows={5}
            value={abstractText}
            onChange={(e) => setAbstractText(e.target.value)}
            placeholder="Ringkasan latar belakang, metode, dan hasil utama artikel (minimal 20 karakter)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-1.5">Kata Kunci (pisahkan dengan koma)</label>
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="Contoh: Machine Learning, Klasifikasi, Python, Data Mining"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="block text-sm font-semibold">
              File Naskah PDF (Maks 25 MB) <span className="text-rose-500">*</span>
            </label>
            <a
              href="/api/template"
              download
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              Download Template (.docx)
            </a>
          </div>
          <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-2xl p-6 cursor-pointer bg-slate-50 dark:bg-slate-950/60 transition-colors">
            <FileUp className="w-7 h-7 text-indigo-500 mb-2" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200 text-center">
              {pdfFile ? `${pdfFile.name} (${(pdfFile.size / (1024 * 1024)).toFixed(2)} MB)` : "Klik untuk pilih file PDF"}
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

        {!quickPublish && (
          <div className="p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3 overflow-hidden">
            {/* Hidden honeypot input for automated bots */}
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
            />

            <label className="text-sm font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                Verifikasi Keamanan <span className="text-rose-500">*</span>
              </span>
            </label>

            {recaptchaSiteKey ? (
              <div className="w-full overflow-hidden">
                <div className="origin-top-left scale-[0.84] min-[400px]:scale-[0.92] sm:scale-100 h-[66px] min-[400px]:h-[72px] sm:h-[78px] w-[304px]">
                  <div ref={recaptchaContainerRef} />
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                Google reCAPTCHA belum dikonfigurasi. Isi <code>RECAPTCHA_SITE_KEY</code> dan{" "}
                <code>RECAPTCHA_SECRET_KEY</code> di file <code>.env</code> lalu restart container{" "}
                <code>jurnal-kelas</code>.
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-sm shadow-sm transition-colors"
        >
          {loading
            ? "Mengunggah..."
            : quickPublish
            ? "Unggah & Langsung Terbitkan"
            : "Kirim Artikel untuk Review"}
        </button>
      </form>
    </>
  );
}
