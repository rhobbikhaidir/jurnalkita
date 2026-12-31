export interface Author {
  name: string;
  nim: string;
  affiliation?: string;
}

export type ArticleStatus = "published" | "pending" | "rejected";

export interface Category {
  id: number;
  name: string;
  slug: string;
  article_count?: number;
}

export interface Issue {
  id: number;
  volume: number;
  number: number;
  year: number;
  title: string;
  is_current: number;
  created_at: string;
  article_count?: number;
}

export interface AdminUser {
  id: number;
  username: string;
  role: string;
  created_at: string;
}

export interface Article {
  id: number;
  slug: string;
  tracking_code: string;
  pub_code: string;
  title: string;
  abstract: string;
  keywords: string;
  authors: Author[];
  lecturer: string;
  contact_whatsapp?: string;
  contact_email?: string;
  category_id: number | null;
  category_name: string | null;
  category_slug: string | null;
  issue_id: number | null;
  issue_label: string | null;
  issue_year: number | null;
  issue_volume: number | null;
  issue_number: number | null;
  class_name?: string | null;
  pdf_filename: string;
  pdf_original_name: string;
  pdf_size: number;
  status: ArticleStatus;
  review_note: string;
  views: number;
  downloads: number;
  submitted_at: string;
  published_at: string | null;
}

export interface ClassCode {
  id: number;
  code: string;
  class_name: string;
  course: string;
  lecturer: string;
  is_active: number;
  max_uses: number;
  created_at: string;
  article_count: number;
}

export interface AdminContact {
  id: string;
  name: string;
  role?: string;
  whatsapp?: string;
  email?: string;
}

export interface JournalSettings {
  journal_name: string;
  journal_subtitle: string;
  institution: string;
  about_text: string;
  admin_contacts: AdminContact[];
  submit_code?: string;
}
