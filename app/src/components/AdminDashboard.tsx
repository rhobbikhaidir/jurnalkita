"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Check,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  KeyRound,
  LogOut,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Settings,
  Shield,
  Trash2,
  Upload,
  Users,
  X,
  FolderKanban,
  FileCheck2,
} from "lucide-react";
import type { AdminContact, Article, Category, Issue, JournalSettings } from "@/lib/types";
import { formatBytes, formatDateId } from "@/lib/citations";
import { SubmitForm } from "./SubmitForm";
import { StyledSelect } from "./StyledSelect";
import { ClassCodesPanel } from "./ClassCodesPanel";
import { StatsPanel } from "./StatsPanel";
import { AdminAccountsPanel } from "./AdminAccountsPanel";

function normalizeWaNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  return digits;
}

function buildNotifyMessage(art: Article): { subject: string; body: string } {
  const authorName = art.authors[0]?.name || "Penulis";
  const origin = typeof window !== "undefined" ? window.location.origin : "https://jurnalkita.rhoka.my.id";
  const articleUrl = `${origin}/artikel/${art.slug}`;

  if (art.status === "published") {
    return {
      subject: `[JurnalKita] Artikel Kamu Sudah Terbit: ${art.title}`,
      body: `Halo ${authorName}, kabar baik! Artikel ilmiah kamu berjudul "${art.title}" sudah disetujui dan resmi terbit di JurnalKita.\n\nSilakan lihat di sini:\n${articleUrl}`,
    };
  }
  if (art.status === "rejected") {
    const note = art.review_note ? `\nCatatan revisi: ${art.review_note}` : "";
    const trackUrl = art.tracking_code
      ? `\n\nKamu bisa langsung unggah PDF revisi di sini (Kode Tracking: ${art.tracking_code}):\n${origin}/cek-status?code=${encodeURIComponent(art.tracking_code)}`
      : "";
    return {
      subject: `[JurnalKita] Permintaan Revisi Artikel: ${art.title}`,
      body: `Halo ${authorName}, artikel ilmiah kamu berjudul "${art.title}" perlu sedikit revisi sebelum dapat diterbitkan di JurnalKita.${note}${trackUrl}\n\nTerima kasih!`,
    };
  }
  return {
    subject: `[JurnalKita] Status Artikel: ${art.title}`,
    body: `Halo ${authorName}, artikel ilmiah kamu berjudul "${art.title}" sudah kami terima di JurnalKita dan saat ini sedang dalam proses pengecekan pengelola.`,
  };
}

export function AdminDashboard({
  initialUsername = null,
}: {
  initialUsername?: string | null;
}) {
  const router = useRouter();
  const [loggedInUser] = useState<string | null>(initialUsername);

  const [tab, setTab] = useState<
    "articles" | "stats" | "publish" | "codes" | "taxonomy" | "admins" | "settings"
  >("articles");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "published" | "rejected">("all");
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [settings, setSettings] = useState<JournalSettings>({
    journal_name: "",
    journal_subtitle: "",
    institution: "",
    about_text: "",
    admin_contacts: [],
    submit_code: "",
  });
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState("");

  // Edit modal state
  const [editing, setEditing] = useState<Article | null>(null);
  const [replacementPdf, setReplacementPdf] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfReplaceMsg, setPdfReplaceMsg] = useState("");

  // Taxonomy form state
  const [newCatName, setNewCatName] = useState("");
  const [newVol, setNewVol] = useState("1");
  const [newNum, setNewNum] = useState("2");
  const [newYear, setNewYear] = useState(String(new Date().getFullYear()));
  const [newIssueTitle, setNewIssueTitle] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [artRes, taxRes, setRes] = await Promise.all([
        fetch("/api/articles?scope=admin&status=all"),
        fetch("/api/editorial/taxonomy"),
        fetch("/api/editorial/settings"),
      ]);
      if (artRes.ok) {
        const d = await artRes.json();
        setArticles(d.articles || []);
      }
      if (taxRes.ok) {
        const d = await taxRes.json();
        setCategories(d.categories || []);
        setIssues(d.issues || []);
      }
      if (setRes.ok) {
        const d = await setRes.json();
        if (d.settings) {
          setSettings({
            ...d.settings,
            admin_contacts: Array.isArray(d.settings.admin_contacts) ? d.settings.admin_contacts : [],
          });
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleLogout = async () => {
    await fetch("/api/editorial/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  };

  const updateArticleStatus = async (id: number, status: "published" | "pending" | "rejected") => {
    let reviewNote = "";
    if (status === "rejected") {
      reviewNote = window.prompt("Catatan revisi/penolakan (opsional):") || "";
    }
    const res = await fetch(`/api/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, review_note: reviewNote }),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      const emailSuffix = data.emailSent ? " • Email otomatis terkirim ke penulis!" : "";
      showToast(`Status artikel diubah menjadi ${status.toUpperCase()}${emailSuffix}`);
      loadAll();
    }
  };

  const deleteArticle = async (id: number, title: string) => {
    if (!window.confirm(`Hapus permanen artikel "${title}" beserta file PDF-nya?`)) return;
    const res = await fetch(`/api/articles/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Artikel dihapus.");
      loadAll();
    }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/articles/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editing.title,
        abstract: editing.abstract,
        keywords: editing.keywords,
        lecturer: editing.lecturer,
        contact_whatsapp: editing.contact_whatsapp || "",
        contact_email: editing.contact_email || "",
        category_id: editing.category_id,
        issue_id: editing.issue_id,
        status: editing.status,
      }),
    });
    if (res.ok) {
      setEditing(null);
      setReplacementPdf(null);
      setPdfReplaceMsg("");
      showToast("Perubahan artikel disimpan.");
      loadAll();
    }
  };

  const handleReplacePdf = async () => {
    if (!editing || !replacementPdf) return;
    setUploadingPdf(true);
    setPdfReplaceMsg("");
    try {
      const fd = new FormData();
      fd.append("pdf", replacementPdf);
      const res = await fetch(`/api/articles/${editing.id}/pdf`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setPdfReplaceMsg(data.error || "Gagal mengganti file PDF.");
      } else {
        if (data.article) setEditing(data.article);
        setReplacementPdf(null);
        setPdfReplaceMsg("File PDF berhasil diganti!");
        showToast("File PDF artikel berhasil diperbarui.");
        loadAll();
      }
    } catch {
      setPdfReplaceMsg("Terjadi gangguan jaringan saat mengunggah PDF.");
    } finally {
      setUploadingPdf(false);
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const res = await fetch("/api/editorial/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "category", name: newCatName }),
    });
    if (res.ok) {
      setNewCatName("");
      showToast("Kategori ditambahkan.");
      loadAll();
    }
  };

  const deleteTaxonomy = async (type: "category" | "issue", id: number) => {
    if (!window.confirm(`Hapus ${type === "category" ? "kategori" : "edisi"} ini?`)) return;
    const res = await fetch(`/api/editorial/taxonomy?type=${type}&id=${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Berhasil dihapus.");
      loadAll();
    }
  };

  const addIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/editorial/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "issue",
        volume: Number(newVol),
        number: Number(newNum),
        year: Number(newYear),
        title: newIssueTitle || `Edisi Vol. ${newVol} No. ${newNum}`,
        is_current: true,
      }),
    });
    if (res.ok) {
      setNewIssueTitle("");
      showToast("Edisi baru ditambahkan & dijadikan edisi aktif.");
      loadAll();
    }
  };

  const setCurrentIssue = async (id: number) => {
    const res = await fetch("/api/editorial/taxonomy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "set_current_issue", id }),
    });
    if (res.ok) {
      showToast("Edisi aktif diperbarui.");
      loadAll();
    }
  };

  const addAdminContact = () => {
    setSettings((prev) => ({
      ...prev,
      admin_contacts: [
        ...(prev.admin_contacts || []),
        { id: `c-${Date.now()}`, name: "", role: "", whatsapp: "", email: "" },
      ],
    }));
  };

  const updateAdminContact = (idx: number, field: keyof AdminContact, value: string) => {
    setSettings((prev) => ({
      ...prev,
      admin_contacts: (prev.admin_contacts || []).map((c, i) =>
        i === idx ? { ...c, [field]: value } : c
      ),
    }));
  };

  const removeAdminContact = (idx: number) => {
    setSettings((prev) => ({
      ...prev,
      admin_contacts: (prev.admin_contacts || []).filter((_, i) => i !== idx),
    }));
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/editorial/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      showToast("Pengaturan portal berhasil disimpan.");
      loadAll();
    }
  };

  const pendingCount = articles.filter((a) => a.status === "pending").length;
  const publishedCount = articles.filter((a) => a.status === "published").length;
  const rejectedCount = articles.filter((a) => a.status === "rejected").length;
  const visibleArticles =
    statusFilter === "all" ? articles : articles.filter((a) => a.status === statusFilter);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-sm font-medium shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-serif text-2xl font-bold">Dashboard JurnalKita</h1>
            <p className="text-xs text-slate-500">
              {loggedInUser ? `Masuk sebagai ${loggedInUser} • ` : ""}
              {publishedCount} Terbit • {pendingCount} Menunggu ACC • {rejectedCount} Ditolak
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/editorial/export"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export Rekap CSV
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "articles", label: `Moderasi & Artikel (${articles.length})`, icon: FileCheck2 },
          { id: "stats", label: "Statistik", icon: BarChart3 },
          { id: "publish", label: "Quick Publish", icon: Upload },
          { id: "codes", label: "Kode Kelas", icon: KeyRound },
          { id: "taxonomy", label: "Edisi & Kategori", icon: FolderKanban },
          { id: "admins", label: "Akun Admin", icon: Users },
          { id: "settings", label: "Pengaturan Portal", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "articles" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["all", "pending", "published", "rejected"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                  statusFilter === st
                    ? "bg-slate-900 text-white dark:bg-indigo-500"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {st === "all" ? "Semua" : st}
              </button>
            ))}
          </div>

          {loadingData ? (
            <p className="text-sm text-slate-500">Memuat data...</p>
          ) : visibleArticles.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-sm text-slate-500">
              Tidak ada artikel pada status ini.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleArticles.map((art) => (
                <div
                  key={art.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm overflow-hidden"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5">
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold uppercase ${
                            art.status === "published"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : art.status === "pending"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          }`}
                        >
                          {art.status}
                        </span>
                        {art.tracking_code && (
                          <span className="font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {art.tracking_code}
                          </span>
                        )}
                        {art.pub_code && (
                          <span className="font-mono px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                            {art.pub_code}
                          </span>
                        )}
                        {art.category_name && (
                          <span className="text-slate-500">{art.category_name}</span>
                        )}
                        {art.issue_label && (
                          <span className="text-slate-500">• {art.issue_label}</span>
                        )}
                        <span className="text-slate-400">• {formatDateId(art.submitted_at)}</span>
                      </div>
                      <h3 className="font-serif font-bold text-lg">{art.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Penulis: {art.authors.map((a) => (a.nim ? `${a.name} (${a.nim})` : a.name)).join(", ")}
                        {art.lecturer ? ` | Dosen: ${art.lecturer}` : ""}
                      </p>
                      {art.review_note && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">
                          Catatan: {art.review_note}
                        </p>
                      )}
                      {(art.contact_whatsapp || art.contact_email) && (() => {
                        const msg = buildNotifyMessage(art);
                        const waDigits = art.contact_whatsapp ? normalizeWaNumber(art.contact_whatsapp) : "";
                        const waHref = waDigits
                          ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg.body)}`
                          : "";
                        const mailHref = art.contact_email
                          ? `mailto:${art.contact_email}?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.body)}`
                          : "";
                        return (
                          <div className="flex flex-wrap items-center gap-2 pt-1.5 text-xs">
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900 font-medium transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                WA: {art.contact_whatsapp}
                              </a>
                            )}
                            {mailHref && (
                              <a
                                href={mailHref}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 border border-sky-200/80 dark:border-sky-900 font-medium transition-colors"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                {art.contact_email}
                              </a>
                            )}
                          </div>
                        );
                      })()}
                    </div>

                    <div className="w-full lg:w-auto flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 lg:pt-0 lg:border-t-0 lg:justify-end">
                      <a
                        href={`/api/articles/${art.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> PDF
                      </a>
                      <Link
                        href={`/artikel/${art.slug}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Download className="w-3.5 h-3.5" /> Lihat
                      </Link>
                      {art.status !== "published" && (
                        <button
                          type="button"
                          onClick={() => updateArticleStatus(art.id, "published")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <Check className="w-3.5 h-3.5" /> ACC & Publish
                        </button>
                      )}
                      {art.status === "published" && (
                        <button
                          type="button"
                          onClick={() => updateArticleStatus(art.id, "pending")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                        >
                          Unpublish
                        </button>
                      )}
                      {art.status !== "rejected" && (
                        <button
                          type="button"
                          onClick={() => updateArticleStatus(art.id, "rejected")}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-xs font-semibold"
                        >
                          <X className="w-3.5 h-3.5" /> Tolak
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(art);
                          setReplacementPdf(null);
                          setPdfReplaceMsg("");
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Edit Metadata & PDF"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteArticle(art.id, art.title)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Hapus Artikel"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "stats" && <StatsPanel />}

      {tab === "publish" && (
        <div className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <h2 className="font-bold text-lg mb-4">Quick Publish (Langsung Terbit)</h2>
          <SubmitForm
            categories={categories}
            issues={issues}
            quickPublish
            onSuccess={() => {
              showToast("Artikel langsung diterbitkan!");
              loadAll();
            }}
          />
        </div>
      )}

      {tab === "codes" && <ClassCodesPanel onNotify={showToast} />}

      {tab === "taxonomy" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Kategori / Mata Kuliah</h2>
            <form onSubmit={addCategory} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Nama mata kuliah / kategori baru"
                className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold shrink-0"
              >
                <Plus className="w-4 h-4" /> Tambah
              </button>
            </form>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {categories.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between">
                  <span>
                    {c.name} <span className="text-xs text-slate-400">({c.article_count || 0})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteTaxonomy("category", c.id)}
                    className="text-rose-500 hover:underline text-xs"
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="font-bold text-lg">Edisi / Volume Terbitan</h2>
            <form onSubmit={addIssue} className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={1}
                  value={newVol}
                  onChange={(e) => setNewVol(e.target.value)}
                  placeholder="Vol"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
                <input
                  type="number"
                  min={1}
                  value={newNum}
                  onChange={(e) => setNewNum(e.target.value)}
                  placeholder="No"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
                <input
                  type="number"
                  min={2020}
                  value={newYear}
                  onChange={(e) => setNewYear(e.target.value)}
                  placeholder="Tahun"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newIssueTitle}
                  onChange={(e) => setNewIssueTitle(e.target.value)}
                  placeholder="Judul edisi (mis. Semester Genap)"
                  className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold shrink-0"
                >
                  <Plus className="w-4 h-4" /> Buat
                </button>
              </div>
            </form>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {issues.map((i) => (
                <li key={i.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">
                      Vol. {i.volume} No. {i.number} ({i.year}){" "}
                      {i.is_current === 1 && (
                        <span className="text-xs text-emerald-600 font-bold">• Aktif</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">{i.title}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {i.is_current !== 1 && (
                      <button
                        type="button"
                        onClick={() => setCurrentIssue(i.id)}
                        className="text-xs text-indigo-600 hover:underline"
                      >
                        Jadikan Aktif
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteTaxonomy("issue", i.id)}
                      className="text-xs text-rose-500 hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "admins" && <AdminAccountsPanel onNotify={showToast} />}

      {tab === "settings" && (
        <form
          onSubmit={saveSettings}
          className="max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="font-bold text-lg">Pengaturan Portal Jurnal</h2>
          <div>
            <label className="block text-sm font-semibold mb-1">Nama Jurnal</label>
            <input
              type="text"
              value={settings.journal_name}
              onChange={(e) => setSettings({ ...settings, journal_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Subtitle / Tagline</label>
            <input
              type="text"
              value={settings.journal_subtitle}
              onChange={(e) => setSettings({ ...settings, journal_subtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Kelas / Prodi / Institusi</label>
            <input
              type="text"
              value={settings.institution}
              onChange={(e) => setSettings({ ...settings, institution: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-indigo-900 dark:text-indigo-200">
              Manajemen <strong>Kode Akses Submit Kelas</strong> (multi-kelas) kini tersedia di tab <strong>Kode Kelas</strong>.
            </span>
            <button
              type="button"
              onClick={() => setTab("codes")}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              Kelola Kode Kelas
            </button>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Teks Halaman Tentang</label>
            <textarea
              rows={6}
              value={settings.about_text}
              onChange={(e) => setSettings({ ...settings, about_text: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>

          {/* Dynamic Multi-Admin Contacts Section */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Kontak Admin / Pengelola</h3>
                <p className="text-xs text-slate-500">
                  Bisa tambah lebih dari 2 kontak (tampil otomatis di Footer, Tentang, dan form Submit).
                </p>
              </div>
              <button
                type="button"
                onClick={addAdminContact}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-xs font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Kontak
              </button>
            </div>

            {(settings.admin_contacts || []).length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                Belum ada kontak admin ditambahkan. Klik <strong>+ Tambah Kontak</strong> di atas.
              </div>
            ) : (
              <div className="space-y-3">
                {(settings.admin_contacts || []).map((contact, idx) => (
                  <div
                    key={contact.id || idx}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">
                        Kontak #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAdminContact(idx)}
                        className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={contact.name}
                        onChange={(e) => updateAdminContact(idx, "name", e.target.value)}
                        placeholder="Nama Admin (mis. Firyall)"
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="text"
                        value={contact.role || ""}
                        onChange={(e) => updateAdminContact(idx, "role", e.target.value)}
                        placeholder="Label / Peran (opsional, mis. Admin 1)"
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="tel"
                        value={contact.whatsapp || ""}
                        onChange={(e) => updateAdminContact(idx, "whatsapp", e.target.value)}
                        placeholder="No. WhatsApp (opsional, mis. 08123...)"
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="email"
                        value={contact.email || ""}
                        onChange={(e) => updateAdminContact(idx, "email", e.target.value)}
                        placeholder="Email (opsional, mis. nama@email.com)"
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            Simpan Pengaturan
          </button>
        </form>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">Edit Metadata Artikel</h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Judul</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Kategori</label>
                <StyledSelect
                  value={editing.category_id ? String(editing.category_id) : ""}
                  onChange={(v) => setEditing({ ...editing, category_id: v ? Number(v) : null })}
                  placeholder="Pilih Kategori"
                  searchable
                  clearable
                  options={[
                    { value: "", label: "Tanpa Kategori" },
                    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Edisi</label>
                <StyledSelect
                  value={editing.issue_id ? String(editing.issue_id) : ""}
                  onChange={(v) => setEditing({ ...editing, issue_id: v ? Number(v) : null })}
                  placeholder="Pilih Edisi"
                  options={[
                    { value: "", label: "Tanpa Edisi" },
                    ...issues.map((i) => ({
                      value: String(i.id),
                      label: `Vol.${i.volume} No.${i.number} (${i.year})`,
                    })),
                  ]}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Dosen Pengampu</label>
              <input
                type="text"
                value={editing.lecturer}
                onChange={(e) => setEditing({ ...editing, lecturer: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">No. WhatsApp Pengirim</label>
                <input
                  type="tel"
                  value={editing.contact_whatsapp || ""}
                  onChange={(e) => setEditing({ ...editing, contact_whatsapp: e.target.value })}
                  placeholder="081234567890"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email Pengirim</label>
                <input
                  type="email"
                  value={editing.contact_email || ""}
                  onChange={(e) => setEditing({ ...editing, contact_email: e.target.value })}
                  placeholder="nama@email.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Abstrak</label>
              <textarea
                rows={4}
                value={editing.abstract}
                onChange={(e) => setEditing({ ...editing, abstract: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Kata Kunci</label>
              <input
                type="text"
                value={editing.keywords}
                onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <FileUp className="w-3.5 h-3.5 text-indigo-500" />
                  Ganti File PDF Artikel
                </span>
                <span className="text-[11px] text-slate-500 truncate max-w-[220px]">
                  Saat ini: {editing.pdf_original_name} ({formatBytes(editing.pdf_size)})
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    setReplacementPdf(e.target.files?.[0] || null);
                    setPdfReplaceMsg("");
                  }}
                  className="flex-1 text-xs file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-950/60 dark:file:text-indigo-300"
                />
                <button
                  type="button"
                  disabled={!replacementPdf || uploadingPdf}
                  onClick={handleReplacePdf}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 disabled:opacity-40 text-white text-xs font-semibold shrink-0"
                >
                  {uploadingPdf ? "Mengunggah..." : "Unggah PDF Baru"}
                </button>
              </div>
              {pdfReplaceMsg && (
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {pdfReplaceMsg}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
