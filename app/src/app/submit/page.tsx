import type { Metadata } from "next";
import { Upload } from "lucide-react";
import { getCategories, getIssues, getSettings } from "@/lib/db";
import { getRecaptchaSiteKey, isRecaptchaConfigured } from "@/lib/security";
import { SubmitForm } from "@/components/SubmitForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Submit Artikel Ilmiah",
  description: "Kirim naskah artikel ilmiah, makalah, atau hasil riset kuliah dalam format PDF ke JurnalKita.",
  alternates: { canonical: "/submit" },
};

export default async function SubmitPage() {
  const [categories, issues, settings] = await Promise.all([
    getCategories(),
    getIssues(),
    getSettings(),
  ]);
  const recaptchaSiteKey = isRecaptchaConfigured() ? getRecaptchaSiteKey() : "";

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <Upload className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold">Submit Artikel Ilmiah</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Kirim makalah atau artikel ilmiah kamu. Artikel akan tampil setelah disetujui pengelola.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-8 shadow-sm">
        <SubmitForm
          categories={categories}
          issues={issues}
          recaptchaSiteKey={recaptchaSiteKey}
          adminContacts={settings.admin_contacts}
          journalName={settings.journal_name}
        />
      </div>
    </div>
  );
}
