import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { getSettings } from "@/lib/db";
import { getRecaptchaSiteKey, isRecaptchaConfigured } from "@/lib/security";
import { StatusTracker } from "@/components/StatusTracker";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cek Status Pengajuan",
  description: "Pantau status moderasi artikel ilmiah dan unggah revisi PDF menggunakan kode tracking.",
  alternates: { canonical: "/cek-status" },
};

export default async function CekStatusPage({
  searchParams,
}: {
  searchParams?: { code?: string };
}) {
  const settings = await getSettings();
  const recaptchaSiteKey = isRecaptchaConfigured() ? getRecaptchaSiteKey() : "";
  const initialCode = typeof searchParams?.code === "string" ? searchParams.code : "";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <ClipboardCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">Cek Status Pengajuan</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Lacak progres review artikel kamu atau unggah PDF revisi jika diminta pengelola.
          </p>
        </div>
      </div>

      <StatusTracker
        initialCode={initialCode}
        recaptchaSiteKey={recaptchaSiteKey}
        adminContacts={settings.admin_contacts}
        journalName={settings.journal_name}
      />
    </div>
  );
}
