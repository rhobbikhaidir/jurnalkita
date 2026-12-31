# JurnalKita

Portal publikasi terbuka (Open Access) untuk artikel ilmiah, makalah, dan hasil riset mahasiswa berbasis **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, dan **PostgreSQL 16**.

## Fitur Utama

- **Katalog Publik & Pencarian:** Filter berdasarkan kategori/mata kuliah, volume/edisi, urutan terbaru/terpopuler, pencarian judul/penulis/NIM/kata kunci, serta pagination.
- **PDF Viewer Interaktif:** Pratinjau PDF berbasis `pdfjs-dist` (ramah desktop & Android/iOS) + statistik pembaca & unduhan real-time.
- **Sitasi Otomatis & Mini-DOI:** Generator sitasi **APA, IEEE, dan BibTeX** 1-klik serta ID publikasi otomatis (`JK.YYYY.VV.NNN`).
- **Submit Artikel & Moderasi:** Dilengkapi **Kode Akses Multi-Kelas**, validasi `%PDF-`, kuota penyimpanan 10 GB, **Google reCAPTCHA v2**, dan kategori kustom.
- **Cek Status & Unggah Revisi (`/cek-status`):** Mahasiswa dapat melacak status review lewat **Kode Tracking** (`JK-YYYY-NNNN`) dan mengunggah PDF revisi jika diminta pengelola.
- **Profil Penulis (`/penulis/[slug]`):** Halaman rekap semua karya ilmiah, NIM, total dibaca, dan total unduhan per penulis.
- **Template Artikel (`.docx`):** Unduhan template naskah ilmiah siap pakai (`/api/template`).
- **Dashboard Pengelola (`/dashboard`):** Moderasi artikel (ACC/Tolak/Edit/Ganti PDF), Quick Publish, statistik portal & Top 5 artikel, manajemen kode kelas, edisi & kategori, manajemen akun admin, kontak pengelola dinamis, serta ekspor rekap CSV.
- **Notifikasi Telegram Admin:** Notifikasi otomatis saat ada artikel baru atau revisi PDF masuk.
- **SEO & Google Scholar Ready:** `robots.txt`, `sitemap.xml` dinamis, meta tag Google Scholar (`citation_*`) & Dublin Core, JSON-LD `ScholarlyArticle`, serta OpenGraph preview image PNG otomatis.
- **Auto-Backup PostgreSQL:** Skrip `backup-db.sh` dengan kompresi `.sql.gz` dan retensi 14 hari.

## Cara Menjalankan (Docker Compose)

1. Salin `.env.example` menjadi `.env` dan isi nilai konfigurasi:
   ```bash
   cp .env.example .env
   ```
2. Pastikan external Docker network `lab-network` sudah tersedia:
   ```bash
   docker network create lab-network
   ```
3. Install dependencies & build aplikasi:
   ```bash
   docker run --rm --network lab-network -u 1000:1000 \
     --env-file .env \
     -v "$PWD/app:/app" -v "$PWD/data:/data" -e DATA_DIR=/data -w /app \
     node:22-bookworm-slim sh -c "npm ci && npm run build"
   ```
4. Jalankan PostgreSQL dan aplikasi:
   ```bash
   docker compose up -d
   ```
