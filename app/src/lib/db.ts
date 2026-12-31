import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Pool } from "pg";
import type { AdminContact, AdminUser, Article, ArticleStatus, Author, Category, ClassCode, Issue, JournalSettings } from "./types";
import { buildSamplePdf } from "./samplePdf";
import { slugify } from "./citations";

export function getDataDir(): string {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), "..", "data");
  fs.mkdirSync(path.join(dir, "pdfs"), { recursive: true });
  return dir;
}

export function getPdfDir(): string {
  const p = path.join(getDataDir(), "pdfs");
  fs.mkdirSync(p, { recursive: true });
  return p;
}

const globalForPg = globalThis as unknown as {
  __jurnalPgPool?: Pool;
  __jurnalSchemaReady?: Promise<void>;
};

export function getPool(): Pool {
  if (!globalForPg.__jurnalPgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL belum diset di environment (.env).");
    }
    globalForPg.__jurnalPgPool = new Pool({
      connectionString,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForPg.__jurnalPgPool;
}

export async function ensureSchema(): Promise<void> {
  if (!globalForPg.__jurnalSchemaReady) {
    globalForPg.__jurnalSchemaReady = initSchema().catch((err) => {
      globalForPg.__jurnalSchemaReady = undefined;
      throw err;
    });
  }
  return globalForPg.__jurnalSchemaReady;
}

async function initSchema(): Promise<void> {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_username_lower ON admin_users (LOWER(username));

    CREATE TABLE IF NOT EXISTS class_codes (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL,
      class_name TEXT NOT NULL,
      course TEXT NOT NULL DEFAULT '',
      lecturer TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_class_codes_code_lower ON class_codes (LOWER(code));

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS issues (
      id SERIAL PRIMARY KEY,
      volume INTEGER NOT NULL,
      number INTEGER NOT NULL,
      year INTEGER NOT NULL,
      title TEXT NOT NULL,
      is_current INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS articles (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      abstract TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      authors_json TEXT NOT NULL,
      lecturer TEXT NOT NULL DEFAULT '',
      contact_whatsapp TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      issue_id INTEGER REFERENCES issues(id) ON DELETE SET NULL,
      class_code_id INTEGER REFERENCES class_codes(id) ON DELETE SET NULL,
      pdf_filename TEXT NOT NULL,
      pdf_original_name TEXT NOT NULL,
      pdf_size INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      review_note TEXT NOT NULL DEFAULT '',
      views INTEGER NOT NULL DEFAULT 0,
      downloads INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL,
      published_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status);
    CREATE INDEX IF NOT EXISTS idx_articles_category ON articles(category_id);
    CREATE INDEX IF NOT EXISTS idx_articles_issue ON articles(issue_id);
    CREATE INDEX IF NOT EXISTS idx_articles_class_code ON articles(class_code_id);

    ALTER TABLE articles ADD COLUMN IF NOT EXISTS contact_whatsapp TEXT NOT NULL DEFAULT '';
    ALTER TABLE articles ADD COLUMN IF NOT EXISTS contact_email TEXT NOT NULL DEFAULT '';
    ALTER TABLE articles ADD COLUMN IF NOT EXISTS tracking_code TEXT NOT NULL DEFAULT '';
    ALTER TABLE articles ADD COLUMN IF NOT EXISTS pub_code TEXT NOT NULL DEFAULT '';
    ALTER TABLE class_codes ADD COLUMN IF NOT EXISTS max_uses INTEGER NOT NULL DEFAULT 0;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_articles_tracking_code ON articles (LOWER(tracking_code)) WHERE tracking_code <> '';
  `);

  // Backfill tracking_code and pub_code for any existing rows
  const missingTracking = await pool.query(
    "SELECT id, submitted_at, status, issue_id FROM articles WHERE tracking_code = '' OR (status = 'published' AND pub_code = '')"
  );
  for (const row of missingTracking.rows) {
    const id = Number(row.id);
    const yr = new Date(String(row.submitted_at || new Date().toISOString())).getFullYear() || new Date().getFullYear();
    const tCode = `JK-${yr}-${String(id).padStart(4, "0")}`;
    let pCode = "";
    if (row.status === "published") {
      let vol = 1;
      if (row.issue_id) {
        const ir = await pool.query("SELECT volume FROM issues WHERE id = $1", [row.issue_id]);
        if (ir.rows[0]?.volume) vol = Number(ir.rows[0].volume);
      }
      pCode = `JK.${yr}.${String(vol).padStart(2, "0")}.${String(id).padStart(3, "0")}`;
    }
    await pool.query(
      `UPDATE articles
       SET tracking_code = CASE WHEN tracking_code = '' THEN $1 ELSE tracking_code END,
           pub_code = CASE WHEN status = 'published' AND pub_code = '' THEN $2 ELSE pub_code END
       WHERE id = $3`,
      [tCode, pCode, id]
    );
  }

  const defaultSettings: Record<string, string> = {
    journal_name: "JurnalKita",
    journal_subtitle: "Portal Publikasi Artikel Ilmiah, Makalah & Riset Mahasiswa",
    institution: "Publikasi Terbuka Karya Ilmiah Mahasiswa",
    about_text:
      "JurnalKita adalah portal publikasi terbuka untuk mendokumentasikan artikel ilmiah, makalah, dan hasil riset tugas kuliah mahasiswa secara rapi, mudah dicari, dan dapat disitasi.\n\nAlur Publikasi:\n1. Mahasiswa menyiapkan naskah artikel ilmiah dalam format PDF (template standar IEEE/APA).\n2. Kirim naskah melalui halaman Submit Artikel menggunakan Kode Akses Kelas.\n3. Pengelola memeriksa kelengkapan metadata dan file PDF.\n4. Artikel yang disetujui langsung terbit di halaman utama beserta PDF viewer dan generator sitasi otomatis.",
    admin_contacts_json: "[]",
    submit_code: process.env.SUBMIT_CODE || "KELAS2026",
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    await pool.query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING", [k, v]);
  }

  const ccCount = Number((await pool.query("SELECT COUNT(*)::int AS c FROM class_codes")).rows[0]?.c || 0);
  if (ccCount === 0) {
    const existingCode =
      (await pool.query("SELECT value FROM settings WHERE key = 'submit_code'")).rows[0]?.value ||
      process.env.SUBMIT_CODE ||
      "KELAS2026";
    await pool.query(
      "INSERT INTO class_codes (code, class_name, course, lecturer, is_active, created_at) VALUES ($1, $2, $3, $4, 1, $5) ON CONFLICT DO NOTHING",
      [String(existingCode).trim().toUpperCase(), "Kelas Utama", "Umum", "", new Date().toISOString()]
    );
  }

  const catCount = Number((await pool.query("SELECT COUNT(*)::int AS c FROM categories")).rows[0]?.c || 0);
  if (catCount === 0) {
    const defaultCats = [
      "Rekayasa Perangkat Lunak",
      "Kecerdasan Buatan",
      "Jaringan & Keamanan Siber",
      "Sistem Informasi",
      "Basis Data & Cloud",
      "Umum / Lainnya",
    ];
    for (const name of defaultCats) {
      await pool.query("INSERT INTO categories (name, slug) VALUES ($1, $2) ON CONFLICT DO NOTHING", [
        name,
        slugify(name),
      ]);
    }
  }

  const issueCount = Number((await pool.query("SELECT COUNT(*)::int AS c FROM issues")).rows[0]?.c || 0);
  if (issueCount === 0) {
    await pool.query(
      "INSERT INTO issues (volume, number, year, title, is_current, created_at) VALUES ($1, $2, $3, $4, 1, $5)",
      [1, 1, new Date().getFullYear(), "Edisi Perdana — Semester Ganjil", new Date().toISOString()]
    );
  }

  const articleCount = Number((await pool.query("SELECT COUNT(*)::int AS c FROM articles")).rows[0]?.c || 0);
  if (articleCount === 0) {
    await seedSampleArticles(pool);
  }
}

async function seedSampleArticles(pool: Pool): Promise<void> {
  const issue = (await pool.query("SELECT id, volume, number, year FROM issues ORDER BY id ASC LIMIT 1")).rows[0] as
    | { id: number; volume: number; number: number; year: number }
    | undefined;
  const cats = (await pool.query("SELECT id, name, slug FROM categories ORDER BY id ASC")).rows as Category[];
  const catByIdx = (i: number) => cats[i]?.id ?? cats[0]?.id ?? null;
  const issueLabel = issue ? `Vol. ${issue.volume} No. ${issue.number} (${issue.year})` : "Vol. 1 No. 1";
  const pdfDir = getPdfDir();

  const samples = [
    {
      slug: "implementasi-micro-frontend-nextjs-enterprise",
      title: "Implementasi Arsitektur Micro-Frontend Menggunakan Next.js untuk Skalabilitas Aplikasi Web",
      abstract:
        "Pertumbuhan fitur pada aplikasi web modern sering menimbulkan hambatan koordinasi antar tim pengembang ketika seluruh kode berada dalam satu repositori monolitik. Penelitian ini mengkaji penerapan arsitektur micro-frontend berbasis Next.js dan TypeScript untuk memisahkan domain fitur secara independen. Hasil pengujian menunjukkan peningkatan kecepatan build hingga 42% serta penurunan risiko regresi lintas modul pada lingkungan produksi.",
      keywords: "Micro-Frontend, Next.js, TypeScript, Arsitektur Web, Skalabilitas",
      authors: [
        { name: "Rhobbi Khaidir", nim: "2201001" },
        { name: "Andi Pratama", nim: "2201014" },
      ],
      lecturer: "Dr. Budi Santoso, M.Kom.",
      category_id: catByIdx(0),
      pdfName: "sample-micro-frontend-nextjs.pdf",
      views: 48,
      downloads: 19,
      body: [
        "Aplikasi web skala menengah hingga besar kerap menghadapi kendala waktu kompilasi yang panjang serta ketergantungan rilis antar modul. Arsitektur micro-frontend hadir sebagai pendekatan pemecahan antarmuka pengguna berdasarkan batas domain bisnis.",
        "Pada eksperimen ini, sistem dibagi menjadi tiga aplikasi mandiri yang diintegrasikan melalui reverse proxy Nginx dalam container Docker. Setiap modul dikelola terpisah dengan pipeline build masing-masing tanpa memengaruhi ketersediaan layanan lain.",
        "Kesimpulan menunjukkan bahwa pemisahan layanan secara kontainerisasi sangat efektif menjaga kestabilan aplikasi sekaligus memudahkan kolaborasi tim mahasiswa pada proyek perangkat lunak.",
      ],
    },
    {
      slug: "analisis-pemblokiran-dns-pihole-jaringan-lokal",
      title: "Analisis Efektivitas Pemblokiran Iklan dan Tracker Berbasis DNS Lokal Menggunakan Pi-hole",
      abstract:
        "Trafik iklan dan skrip pelacak pada halaman web menyumbang konsumsi bandwidth yang signifikan serta berpotensi membahayakan privasi pengguna. Makalah ini mengevaluasi kinerja DNS sinkhole lokal berbasis Pi-hole yang dijalankan di container Docker pada jaringan rumah/kampus. Pengujian pada 20 situs berita populer mencatat pemblokiran rata-rata 24% dari total query DNS dengan latensi cache di bawah 3 milidetik.",
      keywords: "DNS Sinkhole, Pi-hole, Keamanan Jaringan, Privasi, Docker",
      authors: [{ name: "Siti Rahmawati", nim: "2201028" }],
      lecturer: "Ir. Hendra Wijaya, M.T.",
      category_id: catByIdx(2),
      pdfName: "sample-analisis-dns-pihole.pdf",
      views: 35,
      downloads: 14,
      body: [
        "Domain Name System (DNS) berperan menerjemahkan nama domain menjadi alamat IP sebelum perangkat mengunduh aset halaman web. Dengan menempatkan server DNS lokal sebagai penyaring, permintaan menuju domain iklan dan telemetri dapat dicegah sejak awal.",
        "Pengujian dilakukan dengan membandingkan waktu muat halaman dan jumlah permintaan HTTP sebelum dan sesudah penerapan Pi-hole pada jaringan gigabit lokal. Hasil memperlihatkan penurunan konsumsi RAM container kurang dari 50 MB dengan respons sangat stabil.",
        "Penerapan DNS sinkhole direkomendasikan sebagai lapisan perlindungan jaringan dasar yang ringan, hemat biaya, dan mudah diterapkan pada server lokal.",
      ],
    },
    {
      slug: "evaluasi-retrieval-augmented-generation-dokumen-akademik",
      title: "Evaluasi Pendekatan Retrieval-Augmented Generation (RAG) untuk Pencarian Semantik Makalah Kuliah",
      abstract:
        "Mahasiswa sering kesulitan menemukan referensi spesifik di antara ratusan dokumen PDF materi dan makalah kuliah. Studi ini mengevaluasi metode Retrieval-Augmented Generation (RAG) dengan pemotongan teks adaptif untuk meningkatkan akurasi pencarian informasi lintas makalah. Hasil evaluasi pada 50 dokumen akademik menunjukkan tingkat relevansi jawaban mencapai 89% dengan sitasi halaman sumber yang dapat diverifikasi.",
      keywords: "RAG, Kecerdasan Buatan, Pencarian Semantik, NLP, Dokumen Akademik",
      authors: [
        { name: "Dimas Nugroho", nim: "2201033" },
        { name: "Nadia Putri", nim: "2201041" },
      ],
      lecturer: "Dr. Rina Kusuma, M.Sc.",
      category_id: catByIdx(1),
      pdfName: "sample-evaluasi-rag-akademik.pdf",
      views: 62,
      downloads: 27,
      body: [
        "Pencarian kata kunci konvensional sering kali gagal menangkap makna kontekstual dalam tulisan ilmiah. Model bahasa modern yang dipadukan dengan indeks vektor memungkinkan penelusuran berbasis makna kalimat.",
        "Eksperimen ini membandingkan ukuran potongan teks 300 token dan 600 token terhadap akurasi penemuan kutipan. Pemotongan adaptif per subbab menghasilkan konteks jawaban yang lebih utuh dan mengurangi halusinasi model.",
        "Implementasi sistem pencarian semantik terintegrasi pada repositori jurnal kelas berpotensi mempercepat proses studi literatur bagi mahasiswa maupun dosen.",
      ],
    },
  ];

  const now = Date.now();
  for (let idx = 0; idx < samples.length; idx++) {
    const s = samples[idx];
    const fullPath = path.join(pdfDir, s.pdfName);
    let size = 0;
    if (fs.existsSync(fullPath)) {
      size = fs.statSync(fullPath).size;
    } else {
      const pdfBuffer = buildSamplePdf({
        journalName: "JurnalKita",
        issueLabel,
        title: s.title,
        authors: s.authors.map((a) => `${a.name} (${a.nim})`).join(", "),
        keywords: s.keywords,
        abstract: s.abstract,
        bodyParagraphs: s.body,
      });
      fs.writeFileSync(fullPath, pdfBuffer);
      size = pdfBuffer.length;
    }
    const ts = new Date(now - (samples.length - idx) * 86400_000).toISOString();
    await pool.query(
      `INSERT INTO articles (
        slug, title, abstract, keywords, authors_json, lecturer,
        category_id, issue_id, pdf_filename, pdf_original_name, pdf_size,
        status, review_note, views, downloads, submitted_at, published_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'published','',$12,$13,$14,$15)
      ON CONFLICT (slug) DO NOTHING`,
      [
        s.slug,
        s.title,
        s.abstract,
        s.keywords,
        JSON.stringify(s.authors),
        s.lecturer,
        s.category_id,
        issue?.id ?? null,
        s.pdfName,
        s.pdfName,
        size,
        s.views,
        s.downloads,
        ts,
        ts,
      ]
    );
  }
}

function parseAdminContacts(raw: string | undefined): AdminContact[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, idx) => ({
        id: String(item?.id || `c-${idx + 1}`),
        name: String(item?.name || "").trim(),
        role: String(item?.role || "").trim(),
        whatsapp: String(item?.whatsapp || "").trim(),
        email: String(item?.email || "").trim(),
      }))
      .filter((c) => c.name && (c.whatsapp || c.email));
  } catch {
    return [];
  }
}

export async function getSettings(includeSecret = false): Promise<JournalSettings> {
  await ensureSchema();
  const res = await getPool().query("SELECT key, value FROM settings");
  const map: Record<string, string> = {};
  for (const r of res.rows) map[String(r.key)] = String(r.value);
  const result: JournalSettings = {
    journal_name: map.journal_name || "JurnalKita",
    journal_subtitle: map.journal_subtitle || "Portal Publikasi Artikel Ilmiah Mahasiswa",
    institution: map.institution || "Publikasi Terbuka Karya Ilmiah Mahasiswa",
    about_text: map.about_text || "",
    admin_contacts: parseAdminContacts(map.admin_contacts_json),
  };
  if (includeSecret) {
    result.submit_code = map.submit_code || process.env.SUBMIT_CODE || "KELAS2026";
  }
  return result;
}

export async function updateSettings(updates: Partial<JournalSettings>): Promise<JournalSettings> {
  await ensureSchema();
  const pool = getPool();
  const allowed: ("journal_name" | "journal_subtitle" | "institution" | "about_text" | "submit_code")[] = [
    "journal_name",
    "journal_subtitle",
    "institution",
    "about_text",
    "submit_code",
  ];
  for (const k of allowed) {
    const val = updates[k];
    if (typeof val === "string") {
      await pool.query(
        "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [k, val.trim()]
      );
    }
  }
  if (Array.isArray(updates.admin_contacts)) {
    const cleaned = updates.admin_contacts
      .slice(0, 20)
      .map((item, idx) => ({
        id: String(item?.id || `c-${Date.now()}-${idx}`),
        name: String(item?.name || "").trim().slice(0, 60),
        role: String(item?.role || "").trim().slice(0, 60),
        whatsapp: String(item?.whatsapp || "").trim().replace(/[\s()-]+/g, "").slice(0, 20),
        email: String(item?.email || "").trim().slice(0, 100),
      }))
      .filter((c) => c.name && (c.whatsapp || c.email));
    await pool.query(
      "INSERT INTO settings (key, value) VALUES ('admin_contacts_json', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify(cleaned)]
    );
  }
  return getSettings(true);
}

export async function getCategories(): Promise<Category[]> {
  await ensureSchema();
  const res = await getPool().query(`
    SELECT c.id, c.name, c.slug,
      (SELECT COUNT(*)::int FROM articles a WHERE a.category_id = c.id AND a.status = 'published') AS article_count
    FROM categories c
    ORDER BY c.name ASC
  `);
  return res.rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    article_count: Number(r.article_count || 0),
  }));
}

export async function getIssues(): Promise<Issue[]> {
  await ensureSchema();
  const res = await getPool().query(`
    SELECT i.id, i.volume, i.number, i.year, i.title, i.is_current, i.created_at,
      (SELECT COUNT(*)::int FROM articles a WHERE a.issue_id = i.id AND a.status = 'published') AS article_count
    FROM issues i
    ORDER BY i.year DESC, i.volume DESC, i.number DESC, i.id DESC
  `);
  return res.rows.map((r) => ({
    id: Number(r.id),
    volume: Number(r.volume),
    number: Number(r.number),
    year: Number(r.year),
    title: String(r.title),
    is_current: Number(r.is_current),
    created_at: String(r.created_at),
    article_count: Number(r.article_count || 0),
  }));
}

function hydrateArticle(raw: Record<string, unknown>, includeContacts = false): Article {
  let authors: Author[] = [];
  try {
    const parsed = JSON.parse(String(raw.authors_json || "[]"));
    if (Array.isArray(parsed)) authors = parsed;
  } catch {
    authors = [];
  }
  const vol = raw.issue_volume ? Number(raw.issue_volume) : null;
  const num = raw.issue_number ? Number(raw.issue_number) : null;
  const yr = raw.issue_year ? Number(raw.issue_year) : null;
  const base: Article = {
    id: Number(raw.id),
    slug: String(raw.slug),
    tracking_code: String(raw.tracking_code || ""),
    pub_code: String(raw.pub_code || ""),
    title: String(raw.title),
    abstract: String(raw.abstract),
    keywords: String(raw.keywords || ""),
    authors,
    lecturer: String(raw.lecturer || ""),
    category_id: raw.category_id != null ? Number(raw.category_id) : null,
    category_name: raw.category_name != null ? String(raw.category_name) : null,
    category_slug: raw.category_slug != null ? String(raw.category_slug) : null,
    issue_id: raw.issue_id != null ? Number(raw.issue_id) : null,
    issue_volume: vol,
    issue_number: num,
    issue_year: yr,
    issue_label: vol && num && yr ? `Vol. ${vol} No. ${num} (${yr})` : null,
    class_name: raw.class_name != null ? String(raw.class_name) : null,
    pdf_filename: String(raw.pdf_filename),
    pdf_original_name: String(raw.pdf_original_name),
    pdf_size: Number(raw.pdf_size || 0),
    status: String(raw.status) as ArticleStatus,
    review_note: String(raw.review_note || ""),
    views: Number(raw.views || 0),
    downloads: Number(raw.downloads || 0),
    submitted_at: String(raw.submitted_at),
    published_at: raw.published_at ? String(raw.published_at) : null,
  };
  if (includeContacts) {
    base.contact_whatsapp = String(raw.contact_whatsapp || "");
    base.contact_email = String(raw.contact_email || "");
  }
  return base;
}

const ARTICLE_SELECT = `
  SELECT a.*,
         c.name AS category_name,
         c.slug AS category_slug,
         i.volume AS issue_volume,
         i.number AS issue_number,
         i.year AS issue_year,
         cc.class_name AS class_name
  FROM articles a
  LEFT JOIN categories c ON c.id = a.category_id
  LEFT JOIN issues i ON i.id = a.issue_id
  LEFT JOIN class_codes cc ON cc.id = a.class_code_id
`;

export async function listArticles(opts: {
  status?: ArticleStatus | "all";
  q?: string;
  categoryId?: number | null;
  issueId?: number | null;
  sort?: "newest" | "popular";
  includeContacts?: boolean;
} = {}): Promise<Article[]> {
  await ensureSchema();
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.status && opts.status !== "all") {
    params.push(opts.status);
    where.push(`a.status = $${params.length}`);
  }
  if (opts.categoryId) {
    params.push(opts.categoryId);
    where.push(`a.category_id = $${params.length}`);
  }
  if (opts.issueId) {
    params.push(opts.issueId);
    where.push(`a.issue_id = $${params.length}`);
  }
  if (opts.q && opts.q.trim()) {
    params.push(`%${opts.q.trim()}%`);
    const p = `$${params.length}`;
    where.push(
      `(a.title ILIKE ${p} OR a.abstract ILIKE ${p} OR a.keywords ILIKE ${p} OR a.authors_json ILIKE ${p} OR a.lecturer ILIKE ${p})`
    );
  }

  const orderBy =
    opts.sort === "popular"
      ? "ORDER BY (a.downloads * 2 + a.views) DESC, a.id DESC"
      : "ORDER BY COALESCE(a.published_at, a.submitted_at) DESC, a.id DESC";

  const sql = `${ARTICLE_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ${orderBy}`;
  const res = await getPool().query(sql, params);
  return res.rows.map((r) => hydrateArticle(r, Boolean(opts.includeContacts)));
}

export async function listArticlesPaginated(opts: {
  status?: ArticleStatus | "all";
  q?: string;
  categoryId?: number | null;
  issueId?: number | null;
  sort?: "newest" | "popular";
  page?: number;
  pageSize?: number;
  maxPageSize?: number;
  includeContacts?: boolean;
} = {}) {
  await ensureSchema();
  const pool = getPool();
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.status && opts.status !== "all") {
    params.push(opts.status);
    where.push(`a.status = $${params.length}`);
  }
  if (opts.categoryId) {
    params.push(opts.categoryId);
    where.push(`a.category_id = $${params.length}`);
  }
  if (opts.issueId) {
    params.push(opts.issueId);
    where.push(`a.issue_id = $${params.length}`);
  }
  if (opts.q && opts.q.trim()) {
    params.push(`%${opts.q.trim()}%`);
    const p = `$${params.length}`;
    where.push(
      `(a.title ILIKE ${p} OR a.abstract ILIKE ${p} OR a.keywords ILIKE ${p} OR a.authors_json ILIKE ${p} OR a.lecturer ILIKE ${p})`
    );
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRes = await pool.query(`SELECT COUNT(*)::int AS c FROM articles a ${whereClause}`, params);
  const total = Number(countRes.rows[0]?.c || 0);

  const maxLimit = opts.maxPageSize ?? 50;
  const pageSize = Math.min(maxLimit, Math.max(1, Number(opts.pageSize || 10)));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number(opts.page || 1)));
  const offset = (page - 1) * pageSize;

  const orderBy =
    opts.sort === "popular"
      ? "ORDER BY (a.downloads * 2 + a.views) DESC, a.id DESC"
      : "ORDER BY COALESCE(a.published_at, a.submitted_at) DESC, a.id DESC";

  const listParams = [...params, pageSize, offset];
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;

  const res = await pool.query(
    `${ARTICLE_SELECT} ${whereClause} ${orderBy} LIMIT $${limIdx} OFFSET $${offIdx}`,
    listParams
  );

  return {
    articles: res.rows.map((r) => hydrateArticle(r, Boolean(opts.includeContacts))),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function findOrCreateCategory(rawName: string): Promise<number | null> {
  await ensureSchema();
  const cleanName = rawName.trim().replace(/\s+/g, " ").slice(0, 60);
  if (cleanName.length < 2) return null;
  const slug = slugify(cleanName);
  const pool = getPool();

  const existing = await pool.query(
    "SELECT id FROM categories WHERE slug = $1 OR LOWER(name) = LOWER($2) LIMIT 1",
    [slug, cleanName]
  );
  if (existing.rows[0]) {
    return Number(existing.rows[0].id);
  }

  const inserted = await pool.query(
    "INSERT INTO categories (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET name = categories.name RETURNING id",
    [cleanName, slug]
  );
  return Number(inserted.rows[0].id);
}

export async function getArticleBySlug(slug: string, includeUnpublished = false): Promise<Article | null> {
  await ensureSchema();
  const sql = includeUnpublished
    ? `${ARTICLE_SELECT} WHERE a.slug = $1 LIMIT 1`
    : `${ARTICLE_SELECT} WHERE a.slug = $1 AND a.status = 'published' LIMIT 1`;
  const res = await getPool().query(sql, [slug]);
  return res.rows[0] ? hydrateArticle(res.rows[0]) : null;
}

export async function getArticleById(id: number, includeContacts = false): Promise<Article | null> {
  await ensureSchema();
  const res = await getPool().query(`${ARTICLE_SELECT} WHERE a.id = $1 LIMIT 1`, [id]);
  return res.rows[0] ? hydrateArticle(res.rows[0], includeContacts) : null;
}

export async function incrementArticleViews(id: number): Promise<void> {
  await ensureSchema();
  await getPool().query("UPDATE articles SET views = views + 1 WHERE id = $1", [id]);
}

export async function incrementArticleDownloads(id: number): Promise<void> {
  await ensureSchema();
  await getPool().query("UPDATE articles SET downloads = downloads + 1 WHERE id = $1", [id]);
}

export async function getStats() {
  await ensureSchema();
  const pool = getPool();
  const pubRes = await pool.query(
    "SELECT COUNT(*)::int AS total, COALESCE(SUM(views),0)::int AS total_views, COALESCE(SUM(downloads),0)::int AS total_downloads FROM articles WHERE status = 'published'"
  );
  const pub = pubRes.rows[0] || { total: 0, total_views: 0, total_downloads: 0 };

  const authorRes = await pool.query("SELECT authors_json FROM articles WHERE status = 'published'");
  const uniqueAuthors = new Set<string>();
  for (const r of authorRes.rows) {
    try {
      const arr = JSON.parse(String(r.authors_json || "[]"));
      if (Array.isArray(arr)) {
        for (const a of arr) {
          if (a?.name) uniqueAuthors.add(String(a.name).trim().toLowerCase());
        }
      }
    } catch {
      // ignore
    }
  }

  const pendRes = await pool.query("SELECT COUNT(*)::int AS c FROM articles WHERE status = 'pending'");
  return {
    publishedCount: Number(pub.total || 0),
    authorCount: uniqueAuthors.size,
    totalViews: Number(pub.total_views || 0),
    totalDownloads: Number(pub.total_downloads || 0),
    pendingCount: Number(pendRes.rows[0]?.c || 0),
  };
}

export async function generateUniqueSlug(title: string): Promise<string> {
  await ensureSchema();
  const pool = getPool();
  const base = slugify(title);
  let candidate = base;
  let counter = 2;
  while ((await pool.query("SELECT id FROM articles WHERE slug = $1 LIMIT 1", [candidate])).rows.length > 0) {
    candidate = `${base}-${counter}`;
    counter++;
  }
  return candidate;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function verifyDbAdminUser(username: string, password: string): Promise<string | null> {
  await ensureSchema();
  const cleanUser = username.trim();
  if (!cleanUser) return null;
  const res = await getPool().query(
    "SELECT username, password_hash FROM admin_users WHERE LOWER(username) = LOWER($1) LIMIT 1",
    [cleanUser]
  );
  const row = res.rows[0];
  if (!row) return null;
  if (!verifyPasswordScrypt(password, String(row.password_hash))) return null;
  return String(row.username);
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  await ensureSchema();
  const res = await getPool().query(
    "SELECT id, username, role, created_at FROM admin_users ORDER BY id ASC"
  );
  return res.rows.map((r) => ({
    id: Number(r.id),
    username: String(r.username),
    role: String(r.role || "admin"),
    created_at: String(r.created_at),
  }));
}

export async function createAdminUser(username: string, password: string): Promise<AdminUser> {
  await ensureSchema();
  const clean = username.trim();
  const hash = hashPasswordScrypt(password);
  const now = new Date().toISOString();
  const res = await getPool().query(
    "INSERT INTO admin_users (username, password_hash, role, created_at) VALUES ($1, $2, 'admin', $3) RETURNING id, username, role, created_at",
    [clean, hash, now]
  );
  const r = res.rows[0];
  return {
    id: Number(r.id),
    username: String(r.username),
    role: String(r.role),
    created_at: String(r.created_at),
  };
}

export async function updateAdminUserPassword(username: string, newPassword: string): Promise<boolean> {
  await ensureSchema();
  const hash = hashPasswordScrypt(newPassword);
  const res = await getPool().query(
    "UPDATE admin_users SET password_hash = $1 WHERE LOWER(username) = LOWER($2)",
    [hash, username.trim()]
  );
  return (res.rowCount || 0) > 0;
}

export async function deleteAdminUser(id: number): Promise<boolean> {
  await ensureSchema();
  const res = await getPool().query("DELETE FROM admin_users WHERE id = $1", [id]);
  return (res.rowCount || 0) > 0;
}

export async function getArticleByTrackingCode(code: string, includeContacts = false): Promise<Article | null> {
  await ensureSchema();
  const clean = code.trim();
  if (!clean) return null;
  const res = await getPool().query(
    `${ARTICLE_SELECT} WHERE LOWER(a.tracking_code) = LOWER($1) LIMIT 1`,
    [clean]
  );
  return res.rows[0] ? hydrateArticle(res.rows[0], includeContacts) : null;
}

export async function getAuthorProfile(authorSlug: string) {
  await ensureSchema();
  const allPublished = await listArticles({ status: "published", sort: "newest" });
  const matched: Article[] = [];
  let displayName = "";
  const nims = new Set<string>();

  for (const art of allPublished) {
    const found = art.authors.find((a) => slugify(a.name) === authorSlug);
    if (found) {
      matched.push(art);
      if (!displayName) displayName = found.name;
      if (found.nim) nims.add(found.nim);
    }
  }
  if (matched.length === 0) return null;

  const totalViews = matched.reduce((acc, a) => acc + a.views, 0);
  const totalDownloads = matched.reduce((acc, a) => acc + a.downloads, 0);
  return {
    name: displayName,
    slug: authorSlug,
    nims: Array.from(nims),
    articles: matched,
    totalViews,
    totalDownloads,
  };
}

export async function getDashboardAnalytics() {
  await ensureSchema();
  const pool = getPool();

  const [catRes, classRes, topRes, statusRes] = await Promise.all([
    pool.query(`
      SELECT COALESCE(c.name, 'Tanpa Kategori') AS label, COUNT(a.id)::int AS count
      FROM articles a
      LEFT JOIN categories c ON c.id = a.category_id
      GROUP BY c.name
      ORDER BY count DESC, label ASC
    `),
    pool.query(`
      SELECT COALESCE(cc.class_name, 'Quick Publish / Umum') AS label, COUNT(a.id)::int AS count
      FROM articles a
      LEFT JOIN class_codes cc ON cc.id = a.class_code_id
      GROUP BY cc.class_name
      ORDER BY count DESC, label ASC
    `),
    pool.query(`
      SELECT id, slug, title, views, downloads, pub_code
      FROM articles
      WHERE status = 'published'
      ORDER BY (downloads * 2 + views) DESC, id DESC
      LIMIT 5
    `),
    pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COALESCE(SUM(CASE WHEN status='published' THEN 1 ELSE 0 END), 0)::int AS published,
        COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END), 0)::int AS pending,
        COALESCE(SUM(CASE WHEN status='rejected' THEN 1 ELSE 0 END), 0)::int AS rejected,
        COALESCE(SUM(views), 0)::int AS total_views,
        COALESCE(SUM(downloads), 0)::int AS total_downloads
      FROM articles
    `),
  ]);

  const s = statusRes.rows[0] || {};
  return {
    summary: {
      total: Number(s.total || 0),
      published: Number(s.published || 0),
      pending: Number(s.pending || 0),
      rejected: Number(s.rejected || 0),
      totalViews: Number(s.total_views || 0),
      totalDownloads: Number(s.total_downloads || 0),
    },
    byCategory: catRes.rows.map((r) => ({ label: String(r.label), count: Number(r.count) })),
    byClass: classRes.rows.map((r) => ({ label: String(r.label), count: Number(r.count) })),
    topArticles: topRes.rows.map((r) => ({
      id: Number(r.id),
      slug: String(r.slug),
      title: String(r.title),
      views: Number(r.views || 0),
      downloads: Number(r.downloads || 0),
      pub_code: String(r.pub_code || ""),
    })),
  };
}

export async function findClassCodeByValue(code: string): Promise<ClassCode | null> {
  await ensureSchema();
  const clean = code.trim();
  if (!clean) return null;
  const res = await getPool().query(
    `SELECT cc.id, cc.code, cc.class_name, cc.course, cc.lecturer, cc.is_active, cc.max_uses, cc.created_at,
       (SELECT COUNT(*)::int FROM articles a WHERE a.class_code_id = cc.id) AS article_count
     FROM class_codes cc
     WHERE LOWER(cc.code) = LOWER($1)
     LIMIT 1`,
    [clean]
  );
  const r = res.rows[0];
  if (!r) return null;
  return {
    id: Number(r.id),
    code: String(r.code),
    class_name: String(r.class_name),
    course: String(r.course || ""),
    lecturer: String(r.lecturer || ""),
    is_active: Number(r.is_active),
    max_uses: Number(r.max_uses || 0),
    created_at: String(r.created_at),
    article_count: Number(r.article_count || 0),
  };
}

export async function listClassCodes(opts: {
  q?: string;
  status?: "all" | "active" | "inactive";
  page?: number;
  pageSize?: number;
} = {}) {
  await ensureSchema();
  const pool = getPool();
  const where: string[] = [];
  const params: unknown[] = [];

  if (opts.status === "active") {
    where.push("cc.is_active = 1");
  } else if (opts.status === "inactive") {
    where.push("cc.is_active = 0");
  }

  if (opts.q && opts.q.trim()) {
    params.push(`%${opts.q.trim()}%`);
    const p = `$${params.length}`;
    where.push(`(cc.code ILIKE ${p} OR cc.class_name ILIKE ${p} OR cc.course ILIKE ${p} OR cc.lecturer ILIKE ${p})`);
  }

  const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const countRes = await pool.query(`SELECT COUNT(*)::int AS c FROM class_codes cc ${whereClause}`, params);
  const total = Number(countRes.rows[0]?.c || 0);

  const pageSize = Math.min(50, Math.max(1, Number(opts.pageSize || 10)));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(totalPages, Math.max(1, Number(opts.page || 1)));
  const offset = (page - 1) * pageSize;

  const listParams = [...params, pageSize, offset];
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;

  const listRes = await pool.query(
    `SELECT cc.id, cc.code, cc.class_name, cc.course, cc.lecturer, cc.is_active, cc.max_uses, cc.created_at,
       (SELECT COUNT(*)::int FROM articles a WHERE a.class_code_id = cc.id) AS article_count
     FROM class_codes cc
     ${whereClause}
     ORDER BY cc.is_active DESC, cc.id DESC
     LIMIT $${limIdx} OFFSET $${offIdx}`,
    listParams
  );

  const items: ClassCode[] = listRes.rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    class_name: String(r.class_name),
    course: String(r.course || ""),
    lecturer: String(r.lecturer || ""),
    is_active: Number(r.is_active),
    max_uses: Number(r.max_uses || 0),
    created_at: String(r.created_at),
    article_count: Number(r.article_count || 0),
  }));

  const statRes = await pool.query(`
    SELECT
      COUNT(*)::int AS total_all,
      COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0)::int AS active_all,
      COALESCE(SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END), 0)::int AS inactive_all
    FROM class_codes
  `);
  const st = statRes.rows[0] || { total_all: 0, active_all: 0, inactive_all: 0 };

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
    stats: {
      total: Number(st.total_all || 0),
      active: Number(st.active_all || 0),
      inactive: Number(st.inactive_all || 0),
    },
  };
}
