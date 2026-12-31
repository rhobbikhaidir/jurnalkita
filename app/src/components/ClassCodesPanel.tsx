"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  KeyRound,
  MessageCircle,
  Pencil,
  Plus,
  Power,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import type { ClassCode } from "@/lib/types";
import { formatDateId } from "@/lib/citations";
import { StyledSelect } from "./StyledSelect";

function generateRandomCode(className: string): string {
  const prefix =
    className
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 5) || "KLS";
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

function generateVoucherCode(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `JK-${suffix}`;
}

export function ClassCodesPanel({ onNotify }: { onNotify: (msg: string) => void }) {
  const [items, setItems] = useState<ClassCode[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({ total: 0, active: 0, inactive: 0 });
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [loading, setLoading] = useState(false);

  // Add form state
  const [className, setClassName] = useState("");
  const [course, setCourse] = useState("");
  const [lecturer, setLecturer] = useState("");
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Quick 1x Voucher generator state
  const [voucherNote, setVoucherNote] = useState("");
  const [generatingVoucher, setGeneratingVoucher] = useState(false);
  const [lastVoucher, setLastVoucher] = useState<{ code: string; label: string } | null>(null);
  const [copiedLast, setCopiedLast] = useState<"code" | "wa" | null>(null);

  // Edit modal & copy feedback
  const [editing, setEditing] = useState<ClassCode | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        status: statusFilter,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/editorial/class-codes?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setPage(data.page || 1);
        if (data.stats) setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, page, pageSize]);

  useEffect(() => {
    const t = setTimeout(loadData, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const finalCode = code.trim() || generateRandomCode(className);
      const res = await fetch("/api/editorial/class-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: finalCode,
          class_name: className,
          course,
          lecturer,
          max_uses: Number(maxUses) || 0,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menambah kode kelas.");
      } else {
        setClassName("");
        setCourse("");
        setLecturer("");
        setCode("");
        setMaxUses("0");
        setPage(1);
        onNotify(`Kode "${data.code}" berhasil dibuat.`);
        loadData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingVoucher(true);
    try {
      const label = voucherNote.trim()
        ? `Voucher — ${voucherNote.trim()}`
        : "Voucher Publikasi (1× Pakai)";
      const voucherCode = generateVoucherCode();
      const res = await fetch("/api/editorial/class-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: voucherCode,
          class_name: label,
          course: "Promo Rp 15.000",
          lecturer: "",
          max_uses: 1,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "Gagal membuat voucher.");
      } else {
        setLastVoucher({ code: data.code, label });
        setVoucherNote("");
        setPage(1);
        onNotify(`Voucher 1× pakai "${data.code}" siap dibagikan!`);
        loadData();
      }
    } finally {
      setGeneratingVoucher(false);
    }
  };

  const copyLastVoucher = async (mode: "code" | "wa") => {
    if (!lastVoucher) return;
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://jurnalkita.rhoka.my.id";
    const text =
      mode === "code"
        ? lastVoucher.code
        : `Terima kasih! Pembayaran kamu sudah kami terima.\n\nIni Kode Akses (1× pakai) untuk submit artikel di JurnalKita:\n*${lastVoucher.code}*\n\nSilakan unggah naskah PDF di:\n${origin}/submit`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLast(mode);
      setTimeout(() => setCopiedLast(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleToggle = async (item: ClassCode) => {
    const nextActive = item.is_active !== 1;
    const res = await fetch("/api/editorial/class-codes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, is_active: nextActive }),
    });
    if (res.ok) {
      onNotify(`Kode "${item.code}" ${nextActive ? "diaktifkan" : "dinonaktifkan"}.`);
      loadData();
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch("/api/editorial/class-codes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing.id,
        code: editing.code,
        class_name: editing.class_name,
        course: editing.course,
        lecturer: editing.lecturer,
        max_uses: Number(editing.max_uses || 0),
        is_active: editing.is_active === 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Gagal menyimpan perubahan.");
    } else {
      setEditing(null);
      onNotify("Kode kelas diperbarui.");
      loadData();
    }
  };

  const handleDelete = async (item: ClassCode) => {
    if (!window.confirm(`Hapus kode kelas "${item.code}" (${item.class_name})?`)) return;
    const res = await fetch(`/api/editorial/class-codes?id=${item.id}`, { method: "DELETE" });
    if (res.ok) {
      onNotify(`Kode "${item.code}" dihapus.`);
      loadData();
    }
  };

  const copyCode = async (item: ClassCode) => {
    try {
      await navigator.clipboard.writeText(item.code);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(total, page * pageSize);

  return (
    <div className="space-y-6">
      {/* Quick 1x Voucher Generator Card */}
      <div className="bg-gradient-to-br from-emerald-50 to-indigo-50/60 dark:from-emerald-950/30 dark:to-indigo-950/30 border border-emerald-200/80 dark:border-emerald-900/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base">Buat Voucher 1× Pakai (Promo Rp 15.000)</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Otomatis nonaktif setelah dipakai 1 kali submit — aman anti-bocor untuk pembeli umum.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleQuickVoucher} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={voucherNote}
            onChange={(e) => setVoucherNote(e.target.value)}
            placeholder="Catatan pembeli (opsional, mis. Budi TI-4B)"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={generatingVoucher}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            {generatingVoucher ? "Membuat..." : "Buat Voucher 1× Pakai"}
          </button>
        </form>

        {lastVoucher && (
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block text-[11px] text-slate-500">{lastVoucher.label}</span>
              <code className="font-mono text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {lastVoucher.code}
              </code>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyLastVoucher("code")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold"
              >
                {copiedLast === "code" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLast === "code" ? "Kode Tersalin" : "Salin Kode"}
              </button>
              <button
                type="button"
                onClick={() => copyLastVoucher("wa")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                {copiedLast === "wa" ? <Check className="w-3.5 h-3.5" /> : <MessageCircle className="w-3.5 h-3.5" />}
                {copiedLast === "wa" ? "Pesan Tersalin!" : "Salin Pesan Balasan WA"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Class Code Card */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-base sm:text-lg">Tambah Kode Akses Kelas</h2>
          </div>
          <span className="text-xs text-slate-500">
            Total: <strong>{stats.total}</strong> ({stats.active} aktif • {stats.inactive} nonaktif)
          </span>
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Nama Kelas <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Contoh: TI-4A"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Mata Kuliah (Opsional)</label>
            <input
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="Contoh: Metode Penelitian"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Dosen Pengampu (Opsional)</label>
            <input
              type="text"
              value={lecturer}
              onChange={(e) => setLecturer(e.target.value)}
              placeholder="Otomatis terisi saat submit"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold">
                Kode Akses <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setCode(generateRandomCode(className))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <Sparkles className="w-3 h-3" /> Auto
              </button>
            </div>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="TI4A-2026"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-56">
            <StyledSelect
              aria-label="Batas pemakaian kode"
              value={maxUses}
              onChange={setMaxUses}
              options={[
                { value: "0", label: "Unlimited (Kode Kelas)" },
                { value: "1", label: "1× Pakai (Voucher)" },
              ]}
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            {submitting ? "Menyimpan..." : "Tambah Kode Akses"}
          </button>
        </div>
      </form>

      {/* Filter + Table Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode, nama kelas, mata kuliah, atau dosen..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
            />
          </div>

          <div className="md:col-span-3">
            <StyledSelect
              aria-label="Filter status kode"
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v as "all" | "active" | "inactive");
                setPage(1);
              }}
              options={[
                { value: "all", label: "Semua Status" },
                { value: "active", label: "Aktif" },
                { value: "inactive", label: "Nonaktif" },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <StyledSelect
              aria-label="Jumlah per halaman"
              value={String(pageSize)}
              onChange={(v) => {
                setPageSize(Number(v));
                setPage(1);
              }}
              options={[
                { value: "5", label: "5 per halaman" },
                { value: "10", label: "10 per halaman" },
                { value: "25", label: "25 per halaman" },
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-semibold">Kode Akses</th>
                <th className="py-3 px-4 font-semibold">Kelas & Matkul</th>
                <th className="py-3 px-4 font-semibold">Dosen</th>
                <th className="py-3 px-4 font-semibold text-center">Submit</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    Memuat daftar kode kelas...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                    Tidak ada kode kelas yang cocok.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <code className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                          {item.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyCode(item)}
                          title="Salin kode"
                          className="p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 min-w-[180px]">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.class_name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {item.course || "Umum"} • {formatDateId(item.created_at)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 min-w-[140px]">
                      {item.lecturer || <span className="text-slate-400">-</span>}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center gap-0.5">
                        <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {item.max_uses > 0
                            ? `${item.article_count}/${item.max_uses}`
                            : item.article_count}
                        </span>
                        {item.max_uses > 0 && (
                          <span className="text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                            {item.max_uses}× Pakai
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {item.max_uses > 0 && item.article_count >= item.max_uses ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Terpakai
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            item.is_active === 1
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {item.is_active === 1 ? "Aktif" : "Nonaktif"}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggle(item)}
                          title={item.is_active === 1 ? "Nonaktifkan kode" : "Aktifkan kode"}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            item.is_active === 1
                              ? "bg-amber-100 hover:bg-amber-200 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-emerald-100 hover:bg-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {item.is_active === 1 ? "Matikan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(item)}
                          title="Edit"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Hapus"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Menampilkan <strong className="text-slate-800 dark:text-slate-200">{startIdx}–{endIdx}</strong> dari{" "}
            <strong className="text-slate-800 dark:text-slate-200">{total}</strong> kode kelas
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-medium"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="px-2.5 font-semibold text-slate-700 dark:text-slate-200">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 font-medium"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">Edit Kode Kelas</h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Kode Akses</label>
              <input
                type="text"
                required
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Nama Kelas</label>
              <input
                type="text"
                required
                value={editing.class_name}
                onChange={(e) => setEditing({ ...editing, class_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mata Kuliah</label>
              <input
                type="text"
                value={editing.course}
                onChange={(e) => setEditing({ ...editing, course: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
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
            <div>
              <label className="block text-xs font-semibold mb-1">Batas Pemakaian</label>
              <StyledSelect
                value={editing.max_uses > 0 ? "1" : "0"}
                onChange={(v) => setEditing({ ...editing, max_uses: Number(v) || 0 })}
                options={[
                  { value: "0", label: "Unlimited (Kode Kelas)" },
                  { value: "1", label: "1× Pakai (Voucher)" },
                ]}
              />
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
