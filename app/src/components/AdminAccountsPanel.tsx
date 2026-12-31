"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import type { AdminUser } from "@/lib/types";
import { formatDateId } from "@/lib/citations";

export function AdminAccountsPanel({
  onNotify,
}: {
  onNotify: (msg: string) => void;
}) {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Create admin form
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [creating, setCreating] = useState(false);

  // Change own password form
  const [ownPassword, setOwnPassword] = useState("");
  const [ownPasswordConfirm, setOwnPasswordConfirm] = useState("");
  const [changingOwn, setChangingOwn] = useState(false);

  // Inline reset target
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPassValue, setResetPassValue] = useState("");
  const [resetting, setResetting] = useState(false);

  const [error, setError] = useState("");

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/editorial/admins", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setAdmins(d.admins || []);
        setCurrentUser(d.currentUser || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const res = await fetch("/api/editorial/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername, password: newPassword }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Gagal menambah akun admin.");
      } else {
        setNewUsername("");
        setNewPassword("");
        onNotify(d.message || "Akun admin berhasil ditambahkan.");
        await loadAdmins();
      }
    } finally {
      setCreating(false);
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (ownPassword.length < 6) {
      setError("Password baru minimal 6 karakter.");
      return;
    }
    if (ownPassword !== ownPasswordConfirm) {
      setError("Konfirmasi password baru tidak sama.");
      return;
    }
    setChangingOwn(true);
    try {
      const res = await fetch("/api/editorial/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: currentUser, newPassword: ownPassword }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Gagal mengubah password.");
      } else {
        setOwnPassword("");
        setOwnPasswordConfirm("");
        onNotify(d.message || "Password berhasil diperbarui.");
      }
    } finally {
      setChangingOwn(false);
    }
  };

  const handleResetOther = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError("");
    if (resetPassValue.length < 6) {
      setError("Password baru minimal 6 karakter.");
      return;
    }
    setResetting(true);
    try {
      const res = await fetch("/api/editorial/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: resetTarget, newPassword: resetPassValue }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Gagal mereset password.");
      } else {
        setResetTarget(null);
        setResetPassValue("");
        onNotify(d.message || "Password akun berhasil direset.");
      }
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (admin: AdminUser) => {
    if (!window.confirm(`Hapus akun admin "${admin.username}" secara permanen?`)) return;
    setError("");
    const res = await fetch(`/api/editorial/admins?id=${admin.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Gagal menghapus akun.");
    } else {
      onNotify(d.message || "Akun admin dihapus.");
      await loadAdmins();
    }
  };

  const isCurrentInDb = Boolean(
    currentUser && admins.some((a) => a.username.toLowerCase() === currentUser.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-base">Tambah Akun Admin Baru</h2>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Username</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="Contoh: pengurus_kelas"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password Awal (min. 6 karakter)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan password awal"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            {creating ? "Menyimpan..." : "Tambah Admin"}
          </button>
        </form>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-bold text-base">
              Ubah Password Akun Saya {currentUser ? `(${currentUser})` : ""}
            </h2>
          </div>

          {isCurrentInDb ? (
            <form onSubmit={handleChangeOwnPassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Password Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={ownPassword}
                  onChange={(e) => setOwnPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Konfirmasi Password Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={ownPasswordConfirm}
                  onChange={(e) => setOwnPasswordConfirm(e.target.value)}
                  placeholder="Ketik ulang password baru"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={changingOwn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {changingOwn ? "Menyimpan..." : "Simpan Password Baru"}
              </button>
            </form>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Anda sedang login menggunakan akun cadangan dari konfigurasi server (<code>.env</code>).
              Untuk mengganti password akun tersebut, ubah variabel <code>ADMIN_PASSWORD</code> di server.
              Anda tetap dapat menambah, mereset password, atau menghapus akun admin database di daftar bawah.
            </p>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-bold text-base">Daftar Akun Admin Terdaftar ({admins.length})</h2>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Memuat daftar akun...</p>
        ) : admins.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada akun admin di database.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {admins.map((a) => {
              const isSelf = Boolean(
                currentUser && a.username.toLowerCase() === currentUser.toLowerCase()
              );
              const isResettingThis = resetTarget === a.username;
              return (
                <div
                  key={a.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {a.username}
                      </span>
                      {isSelf && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                          Anda
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Dibuat: {formatDateId(a.created_at)}
                    </p>
                  </div>

                  {isResettingThis ? (
                    <form onSubmit={handleResetOther} className="flex flex-wrap items-center gap-2">
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={resetPassValue}
                        onChange={(e) => setResetPassValue(e.target.value)}
                        placeholder="Password baru..."
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={resetting}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
                      >
                        {resetting ? "..." : "Simpan"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(null);
                          setResetPassValue("");
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        Batal
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(a.username);
                          setResetPassValue("");
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Reset Password
                      </button>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() => handleDelete(a)}
                        title={isSelf ? "Tidak dapat menghapus akun sendiri" : "Hapus akun"}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
