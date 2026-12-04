# Spesifikasi Desain: Admin CMS Panduan Karier (WebP Cropper + Live SEO) & Menu Layanan Navbar

**Tanggal:** 2026-12-04
**Status:** Draf untuk Review Builder & Persetujuan Pengguna
**Ruang Lingkup:**
1. Mengkonsolidasikan seluruh tautan alat bantu di `Navbar` ke dalam satu menu dropdown **Layanan** (hover + klik/aksesibel).
2. Menambahkan tab **Panduan** di `AdminDashboardPage` (`/admin`) dengan antarmuka dua kolom terinspirasi referensi Laravel (Foto Sampul `16:10` + cropper & auto-WebP, Identitas Penulis, Visibilitas/Featured, Google Search Snippet & Live SEO Score `0–100`, Studio Redaksi TipTap, Poin Ringkasan, FAQ, & Kata Kunci).
3. Menyambungkan penyimpanan ke Supabase (`public.career_guides` + bucket `panduan-images`), menambahkan slot gambar sampul `16:10` di `/panduan` & `/panduan/:slug`, serta menyajikan SEO & `sitemap.xml` dinamis real-time via Vercel API + `middleware.ts`.

---

## 1. Tujuan & Latar Belakang

### Mengapa Fitur Ini Dibangun
1. **Kemudahan Pengelolaan Konten tanpa Coding:** Saat ini seluruh panduan karier bersumber statis dari `src/data/careerGuidesData.js`. Memindahkan manajemen ke tab **Panduan** di `/admin` memungkinkan pengelola menulis, menyunting, mengatur jadwal/status, mengunggah foto sampul, dan memantau skor SEO secara visual tanpa menyentuh kode.
2. **Daya Tarik Visual & SEO Gambar WebP:** Menambahkan foto sampul rasio `16:10` yang otomatis dipotong sesuai ukuran kartu publik dan dikonversi menjadi `.webp` ringan memperkaya halaman `/panduan` serta membuka peluang thumbnail di Google Search/Discover dan Open Graph.
3. **Navigasi Atas Lebih Rapi:** Menyatukan semua tautan tools (`CV ATS`, `Creative Management`, `Portfolio Builder`, `Cek CV`, `QR Generator`) di bawah satu menu **Layanan** mencegah navbar penuh sesak sekaligus mempermudah pengunjung menemukan seluruh fitur produk dalam satu tempat.

### Non-Goals
- Mengganti halaman statis lain (`/about`, `/contact`, `/privacy`, `/terms`, `/cookies`) menjadi CMS database.
- Upload banyak gambar di tengah paragraf editor (fase ini memfokuskan gambar `.webp` terstruktur pada **Foto Sampul `16:10`**; gambar inline naskah tidak disertakan agar HTML bersih dan bebas risiko layout/XSS).
- Multi-role editor non-admin (tetap khusus pengguna dengan `app_metadata.is_admin === true`).

### Anti-Goals
- Memakai CDN TinyMCE eksternal atau library cropper pihak ketiga baru padahal `@tiptap/react` dan `QRImageEditorModal` (dengan konversi WebP `processVCardImageDataUrl`) sudah tersedia di proyek.
- Menyimpan gambar base64 mentah ke kolom teks PostgreSQL atau membebani bundle klien.
- Mengakibatkan panduan bawaan yang sudah ada (`10` panduan di `careerGuidesData.js`) hilang ketika tabel `career_guides` masih kosong.

---

## 2. Batasan Sistem (Constraints)

1. **Stack & Kompiler:** React 19, TypeScript strict (`verbatimModuleSyntax`, `erasableSyntaxOnly`), Tailwind CSS v4, Motion (`motion/react`), Lucide React, `@tiptap/react` + `@tiptap/starter-kit`, DOMPurify (`src/utils/sanitizeHtml.ts`).
2. **Penamaan Konsisten:** Seluruh label UI, judul, dan rute menggunakan istilah **Panduan** (`/panduan`, `/panduan/:slug`, tab **Panduan** di Admin), bukan "Artikel".
3. **Identitas Pengelola:** Default author / publisher mengikuti **Tim Redaksi FreeBuild CV** / **Hexanorthic.id** (`hexanorthic.id@gmail.com`).
4. **Keamanan Sanitasi HTML:** `sanitizeHtml()` saat ini hanya mengizinkan `p, br, strong, b, em, i, u, ul, ol, li` tanpa atribut (`ALLOWED_ATTR: []`). Konten *Studio Redaksi* Panduan **wajib menggunakan fungsi sanitasi terpisah** `sanitizeGuideHtml()` agar tidak melonggarkan sanitasi form CV.
- **Vercel & Middleware:** `vercel.json` memakai `"cleanUrls": true` dan catch-all `rewrites`. `middleware.ts` berjalan sebelum static filesystem sehingga rewrite bot `/panduan*` -> `/api/panduan-seo` aman; namun untuk `/sitemap.xml` (yang dikecualikan dari `middleware.ts`), `scripts/prerender-seo.mjs` **wajib menghapus `dist/sitemap.xml`** agar rewrite `/sitemap.xml` -> `/api/sitemap` di `vercel.json` tidak tertutup file statis (sambil tetap menyinkronkan `public/sitemap.xml` untuk unit test lokal).

---

## 3. Pendekatan & Keputusan Arsitektur (*Calls Made*)

1. **Penyimpanan, Fallback, Unpublish, & Sinkronisasi SEO (Our Call — Jalur 1):**
   - Data panduan disimpan di tabel `public.career_guides` Supabase.
   - **Perilaku Cold-Start vs Unpublish/Hapus (Our Call):** Agar menonaktifkan (*Draft* / `is_published = false`) atau menghapus panduan bawaan yang sudah diimpor benar-benar menyembunyikannya dari publik dan `sitemap.xml`, mekanisme fallback ke `careerGuidesData.js` **hanya aktif ketika tabel `public.career_guides` masih kosong (`0` total baris)**. Begitu minimal 1 baris ada di DB (misal setelah klik *Impor Panduan Bawaan* atau membuat panduan pertama), tampilan publik (`/panduan`, `/panduan/:slug`, `/`, `api/panduan-seo.ts`, `api/sitemap.ts`) hanya menampilkan baris dari DB yang memenuhi `is_published = true` dan `published_at <= tanggal hari ini (WIB)`.
   - Baca publik memakai RPC `SECURITY DEFINER` `public.get_public_career_guides()` (atau `SELECT` RLS yang menyertakan syarat tanggal tayang WIB) sehingga pengunjung anonim tidak dapat melihat panduan draf/terjadwal maupun membedakannya dari panduan yang dihapus.
   - Untuk SEO real-time tanpa rebuild manual:
     - `/sitemap.xml` di-rewrite ke `/api/sitemap` (`api/sitemap.ts`) yang menggabungkan rute statis publik (`seoCore.js`) + hasil aturan DB di atas secara live.
     - `middleware.ts` me-rewrite request bot (`GOOD_SEARCH_BOT_REGEX` seperti `Googlebot`, `AdsBot-Google`, `Mediapartners-Google`, dan `SOCIAL_PREVIEW_BOT_REGEX`) pada `/panduan` dan `/panduan/:slug` ke `/api/panduan-seo` (`api/panduan-seo.ts`), yang mengembalikan HTML lengkap berisi `<title>`, `<meta description>`, `<link rel="canonical">`, `og:image` (foto sampul `.webp`), JSON-LD (`Article` + `BreadcrumbList` + `FAQPage`), serta naskah HTML yang sudah disanitasi.
     - `npm run build` tetap menjalankan `scripts/prerender-seo.mjs` untuk halaman statis lain (`/`, `/about`, `/contact`, dll.) sambil menghapus `dist/sitemap.xml`.
2. **Jadwal Tayang Nyata (`published_at`) (Our Call):**
   - `Tanggal Tayang` (`published_at`) berfungsi sebagai **gerbang penjadwalan nyata berbasis WIB (`Asia/Jakarta`)**, bukan sekadar teks metadata: panduan dengan `is_published = true` namun `published_at > hari ini (WIB)` tetap tersembunyi dari publik, `api/panduan-seo.ts`, dan `api/sitemap.ts` sampai tanggalnya tiba, serta tampil di Admin dengan lencana **`Terjadwal`**.
2. **Keamanan Operasi Admin & Storage (Our Call):**
   - Mengikuti pola `api/admin-qr-domains.ts`: seluruh mutasi Admin (`GET` semua draf/terbit, `POST`/`PUT` simpan panduan, `DELETE` hapus panduan, dan `POST` upload/hapus foto `.webp` ke bucket `panduan-images`) ditangani oleh Vercel Serverless Function `/api/admin-guides` (juga dipasang di `vite.config.ts` dev middleware agar jalan mulus di `npm run dev`) menggunakan `service_role` setelah memverifikasi JWT user dan `isAdminAppUser(user)`.
   - Sementara baca publik oleh pengunjung memakai `SELECT` anonim pada `public.career_guides` dengan kebijakan RLS `is_published = true` (atau fallback built-in bila tabel belum dibuat).
3. **Konverter & Cropper WebP (Our Call):**
   - Memperpanjang `QRImageEditorModal.tsx` & `processVCardImageDataUrl` di `src/lib/qrExport.ts` agar mendukung preset dimensi tinggi hingga `1200 × 750 px` (`aspectRatio = 16 / 10`, `outputFormat = 'webp'`, `maxChars = 280000`) sehingga setiap upload JPG/PNG/WebP otomatis dipotong `16:10`, dapat diatur framing-nya ulang (*Sesuaikan Framing Foto Saat Ini* menyimpan atau membuka ulang gambar asli/terkini), dan dijamin terkonversi ke format `image/webp`.

---

## 4. Rancangan Bagian 1 — Menu Dropdown "Layanan" di `Navbar.tsx`

### Struktur Menu Desktop (`md:` / `lg:`)
- Mengganti 3 link alat terpisah (`Cek CV`, `QR Generator`) + `Template` menjadi urutan bersih:
  1. `Home` (scroll ke `#hero`)
  2. **`Layanan ▾`** (dropdown hover + klik/Enter/Space + Escape untuk tutup, `aria-expanded`, `aria-haspopup="menu"`, dengan jeda tutup halus ~150ms agar kursor tidak terputus saat berpindah dari tombol ke panel)
  3. `Panduan` (`/panduan`)
  4. `Tentang` (`/about`)
  5. `Kontak` (`/contact`)
- **Isi Panel Dropdown `Layanan`** (5 item dengan ikon Lucide, judul singkat, dan deskripsi 1 baris, menyorot item yang sedang aktif berdasarkan `location.pathname`):
  1. **CV ATS Simple** (`/builder`) — *Template satu kolom ramah parser sistem ATS*
  2. **Creative & Management CV** (`/builder/creative-management`) — *Desain dua kolom modern untuk lamaran langsung*
  3. **Portfolio Builder** (`/builder/portfolio`) — *Susun deck portofolio 16:9 atau A4 ke PDF & PPTX*
  4. **Cek Kualitas CV** (`/cek-cv`) — *Audit keterbacaan stream teks PDF & saran perbaikan*
  5. **QR Code & vCard Generator** (`/qr-generator`) — *QR kustom berlogo, kartu nama vCard, & halaman bisnis*
- Status aktif tombol `Layanan`: menyala biru (`#4318FF`) bila `location.pathname` cocok dengan salah satu dari 5 rute di atas (termasuk `/cv-builder*`, `/builder*`, `/cek-cv`, `/qr-generator*`).

### Struktur Drawer Mobile
- Bagian khusus **`Layanan & Alat Bantu`** yang dapat diperluas/dilipat (*collapsible accordion*, default terbuka atau ringkas) menampilkan ke-5 layanan di atas, diikuti `Panduan`, `Tentang`, `Kontak`, dan blok Akun.

---

## 5. Rancangan Bagian 2 — Database, Storage & API Panduan

### 5.1 Skema SQL Baru (`sql/sql_career_guides_setup.sql`)
- Tabel `public.career_guides`:
  - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
  - `slug text UNIQUE NOT NULL`
  - `title text NOT NULL`
  - `subtitle text NOT NULL` (dipakai sebagai ringkasan & `metaDescription`)
  - `category text NOT NULL CHECK (category IN ('CV & ATS', 'Portofolio', 'Tips Karier', 'Personal Branding'))`
  - `badge_label text DEFAULT NULL` (pill opsional)
  - `cover_image_url text DEFAULT NULL`
  - `cover_caption text DEFAULT NULL`
  - `author_name text NOT NULL DEFAULT 'Tim Redaksi FreeBuild CV'`
  - `author_role text DEFAULT 'Tim Editorial & Riset Karier'`
  - `author_bio text DEFAULT NULL`
  - `cta_label text NOT NULL DEFAULT 'Buat CV ATS Gratis Sekarang'`
  - `cta_path text NOT NULL DEFAULT '/builder'`
  - `focus_keywords jsonb NOT NULL DEFAULT '[]'::jsonb` (array maksimal 3 string: Primer, Sekunder, Tersier)
  - `keywords jsonb NOT NULL DEFAULT '[]'::jsonb` (tags SEO lengkap)
  - `executive_points jsonb NOT NULL DEFAULT '[]'::jsonb` (poin highlight eksekutif)
  - `faqs jsonb NOT NULL DEFAULT '[]'::jsonb` (`[{ q, a }]`)
  - `content_html text NOT NULL DEFAULT ''` (HTML ter-sanitasi dari TipTap Studio Redaksi)
  - `sections jsonb NOT NULL DEFAULT '[]'::jsonb` (opsional kompatibilitas struktur lama `GuideSection[]`)
  - `read_minutes int NOT NULL DEFAULT 5`
  - `display_order int NOT NULL DEFAULT 0`
  - `is_featured boolean NOT NULL DEFAULT false`
  - `is_published boolean NOT NULL DEFAULT true`
  - `published_at date NOT NULL DEFAULT CURRENT_DATE`
  - `updated_at timestamptz NOT NULL DEFAULT now()`
  - `created_at timestamptz NOT NULL DEFAULT now()`
  - `created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL`
- **RLS & RPC Publik:** `ENABLE ROW LEVEL SECURITY`; policy `SELECT` publik (`anon`, `authenticated`) hanya untuk `is_published = true AND published_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date`, ditambah fungsi `public.get_public_career_guides()` (`SECURITY DEFINER`) yang mengembalikan `{ seeded: boolean, items: [...] }` agar klien tahu apakah tabel masih `0` baris (*cold start*) atau sudah dikelola lewat CMS. Seluruh penulisan admin dilakukan oleh `/api/admin-guides` (`service_role`).
- **Storage Bucket `panduan-images`:** `public = true`, `file_size_limit = 5242880`, `allowed_mime_types = ARRAY['image/webp', 'image/png', 'image/jpeg']`.

### 5.2 Endpoint Backend & Middleware
- **`api/admin-guides.ts`** (dipasang juga di `vite.config.ts` untuk mode dev `GET/POST/PUT/DELETE`):
  - Memverifikasi Origin tepercaya (`isTrustedRequestOrigin`), Bearer JWT Supabase, dan `isAdminAppUser(user)`.
  - `GET /api/admin-guides`: daftar seluruh panduan (terbit + draf) untuk Admin.
  - `POST /api/admin-guides`:
    - Mode `action: 'upload-cover'`: menerima data URL `image/webp` hasil cropper `16:10`, memvalidasi magic bytes WebP / ukuran <= 2 MB, mengunggah ke bucket `panduan-images`, mengembalikan `publicUrl`.
    - Mode `action: 'seed-defaults'`: mengimpor panduan bawaan dari `careerGuidesData.js` (mengonversi `sections[]` ke HTML bersih H2/p/ul/blockquote) dengan `ON CONFLICT (slug) DO NOTHING` agar tidak menimpa panduan yang sudah disunting admin.
    - Mode normal (`create`): validasi slug (`^[a-z0-9-]+$`), sanitasi `content_html` server-side (strip tag/atribut berbahaya & `javascript:`), simpan baris ke `career_guides`.
  - `PUT /api/admin-guides`: perbarui panduan berdasarkan `id` (dan bila `cover_image_url` diganti, hapus foto lama di bucket `panduan-images`).
  - `DELETE /api/admin-guides?id=...`: hapus panduan + bersihkan foto sampul terkait di bucket `panduan-images`.
- **`api/sitemap.ts`** + rewrite `vercel.json` (`/sitemap.xml` -> `/api/sitemap`):
  - Menghasilkan XML `sitemap.xml` gabungan rute statis (`STATIC_ROUTE_CONFIGS` di `seoCore.js`) + semua slug `is_published = true` dari Supabase + panduan bawaan yang belum ter-override (deduplikasi by `slug`). Cache header `s-maxage=300, stale-while-revalidate=600`.
- **`api/panduan-seo.ts`** + `middleware.ts`:
  - Di `middleware.ts`, untuk `GOOD_SEARCH_BOT_REGEX` atau `SOCIAL_PREVIEW_BOT_REGEX` yang mengakses `/panduan` atau `/panduan/:slug`, rewrite ke `/api/panduan-seo?slug=...` agar crawler langsung menerima HTML semantik lengkap + `<link rel="canonical">` + `og:image` (foto sampul `.webp`) + JSON-LD (`Article`, `BreadcrumbList`, `FAQPage`, `CollectionPage`).

---

## 6. Rancangan Bagian 3 — Tab Admin "Panduan" (`AdminDashboardPage.tsx`)

### 6.1 Integrasi `HorizonShell` & `adminTypes.ts`
- `AdminTabId` ditambah `'guides'` (`Panduan Karier`) dengan ikon `BookOpen` di sidebar `HorizonShell`.
- Membuat komponen terpisah agar `AdminDashboardPage.tsx` tidak membengkak:
  - `src/components/admin/AdminGuidesTab.tsx` (daftar panduan, pencarian, filter status/featured, tombol buat baru & sinkronisasi panduan bawaan)
  - `src/components/admin/AdminGuideEditor.tsx` (halaman editor 2-kolom sesuai referensi screenshot)
  - `src/components/admin/GuideRichTextEditor.tsx` (Studio Redaksi berbasis `@tiptap/react` dengan toolbar H2, H3, Bold, Italic, Underline/Strike, Bullet List, Numbered List, Blockquote/Tips, Link aman, Horizontal Rule, & penghitung kata live)
  - `src/lib/guideSeoScoring.ts` (fungsi murni penghitung skor SEO `0–100`, panjang judul & ringkasan meta, cek kata kunci sasaran di judul/ringkasan/slug/naskah, jumlah kata, foto sampul, dan tautan alat bantu — lengkap dengan unit test!).

### 6.2 Tata Letak Editor 2-Kolom (`AdminGuideEditor.tsx`)
Mengikuti persis alur visual referensi Laravel dengan tema Horizon Admin:
- **Header Ringkas:** `ID / Slug • /panduan/{slug}` + tombol kembali ke daftar panduan.
- **Kolom Kiri (`lg:col-span-4`):**
  1. **Foto Sampul (`16:10`)**
     - Frame preview berasio `aspect-[16/10]` (sama persis dengan kartu di `/panduan` & `/panduan/:slug`).
     - Saat user memilih file gambar apa pun (JPG, PNG, JPEG, WebP), modal cropper (`QRImageEditorModal` mode `16:10`, `outputFormat="webp"`, `maxSide={1200}`) langsung terbuka dan mengonversi hasilnya menjadi `.webp`.
     - Tombol **Ganti Foto & Crop** (pilih berkas baru) dan **Sesuaikan Framing Foto Saat Ini** (membuka ulang cropper untuk foto saat ini) serta tombol hapus foto.
     - Input **Keterangan / Caption Foto** (dipakai sebagai caption & fallback `alt` SEO).
  2. **Identitas Penulis**
     - Preset cepat (*Tim Redaksi FreeBuild CV*, *Tim Produk Hexanorthic.id*, atau isi manual): *Nama Penulis*, *Jabatan / Peran*, dan *Biografi Singkat*.
  3. **Visibilitas & Penjadwalan**
     - Toggle *Status Publikasi (Aktif / Terbit)*, *Jadikan Pilihan Utama (Featured)*, *Waktu Baca (menit)* + tombol *Hitung Otomatis*, *Urutan Tampilan*, dan *Tanggal Tayang*.
- **Kolom Kanan (`lg:col-span-8`):**
  1. **Informasi Utama Panduan**
     - *Judul Panduan*, *URL Slug* (otomatis dibuat dari judul saat panduan baru + tombol kunci/sinkronkan ulang), *Kategori Utama* (`CV & ATS`, `Portofolio`, `Tips Karier`, `Personal Branding`), *Badge / Pill Khusus* (opsional), dropdown **Alat Bantu FreeBuild CV Terkait** (mengisi `ctaPath` & `ctaLabel` untuk sidebar dan banner bawah panduan), serta *Ringkasan Singkat / Meta Description*.
  2. **Google Search Snippet & SEO Assistant (Live Engine)**
     - Switch tampilan **Mobile View | Desktop**.
     - 3 input **Kata Kunci Sasaran** (*Primer*, *Sekunder*, *Tersier*).
     - Pratinjau visual **Hasil Pencarian Google (SERP Snippet)** dengan favicon, breadcrumb URL `www.freebuildcv.tech › panduan › ...`, judul biru Google, dan deskripsi meta.
     - Dua bar progres: **Panjang Judul Google** (ideal `35–60` karakter) & **Panjang Ringkasan Meta** (ideal `120–160` karakter).
     - Kartu **Skor Kualitas SEO (`0–100`)** dengan 8 indikator ceklis hijau/kuning real-time (*Kata Kunci di Judul +15, Kata Kunci di Ringkasan +15, Kata Kunci di URL Slug +10, Panjang Judul Ideal +15, Panjang Ringkasan Ideal +15, Panjang Naskah Mendalam +15, Foto Sampul WebP Tersedia +10, Tautan Alat Bantu Terhubung +5*).
  3. **Studio Redaksi: Ulasan Lengkap Panduan**
     - `GuideRichTextEditor` (TipTap) dengan kotak informasi kuning di bawahnya: *"Daftar Isi Panduan Otomatis: Sorot judul sub-bab lalu pilih Heading 2 atau Heading 3. Sistem otomatis mengekstraknya menjadi Daftar Isi interaktif di halaman baca publik!"*
  4. **Poin Ringkasan, FAQ & Kata Kunci SEO**
     - *Poin Kunci Ringkasan Eksekutif* (1 baris per poin -> tampil di kotak highlight bagian atas detail panduan).
     - *Pertanyaan Terkait (FAQ)* (dinamis tambah/hapus Q&A untuk Schema `FAQPage`).
     - *Kata Kunci SEO / Tags* (1 per baris).
- **Floating Sticky Action Bar (Bawah):**
  - Checkbox *Tetap di halaman ini*, tombol *Live Web* (buka `/panduan/:slug` di tab baru), *Batal*, dan tombol utama **SIMPAN PANDUAN** (mendukung pintasan `Ctrl+S` / `Cmd+S`).

---

## 7. Rancangan Bagian 4 — Upgrade Halaman Publik (`/panduan`, `/panduan/:slug`, Beranda `/` & `/about`)

1. **`GuideCardStack.tsx`:**
   - Tambahkan slot gambar sampul `aspect-[16/10]` (`overflow-hidden rounded-[14px] mb-4`) di bagian atas kartu apabila `guide.coverImageUrl` tersedia (dengan placeholder bertema kategori halus apabila belum ada foto agar grid tetap rapi).
2. **`CareerGuidesIndexPage.tsx`:**
   - Mengambil daftar panduan melalui service `src/lib/guideService.ts` (menggunakan `get_public_career_guides()` / aturan cold-start, lalu mengurutkan berdasarkan `isFeatured`, `displayOrder`, `updatedAt`).
   - Hero Card menampilkan gambar sampul `16:10` panduan *Featured* apabila tersedia (menggantikan mockup dokumen abstrak di sisi kanan).
3. **`CareerGuideDetailPage.tsx`:**
   - Di dalam atau tepat di bawah header Hero Card, tampilkan **Kartu Foto Sampul `aspect-[16/10]`** (`rounded-[20px] overflow-hidden`) lengkap dengan `alt` deskriptif dan `coverCaption` (bila ada) — **rasionya identik `16:10` dengan cropper Admin**.
   - Tampilkan kotak highlight **Poin Kunci Ringkasan** (jika `executivePoints.length > 0`).
   - Render isi panduan secara adaptif:
     - Jika `guide.contentHtml` terisi -> parse & inject `id` pada `<h2>`/`<h3>` via helper murni (`extractGuideTocAndHtml`), sanitasi via `sanitizeGuideHtml`, dan tampilkan TOC interaktif di sidebar kiri.
     - Jika masih memakai `sections[]` (panduan bawaan lama) -> tetap render struktur `sections[]` seperti sekarang.
   - Tampilkan profil penulis (`authorName`, `authorRole`, `authorBio`), banner alat bantu terkait (`ctaLabel`, `ctaPath`), blok FAQ, dan `usePageSeo` lengkap dengan `ogImage = guide.coverImageUrl || DEFAULT_OG_IMAGE`.
4. **Sinkronisasi Beranda (`/`) & `/about` (Our Call):**
   - `GuidesPreviewSection.tsx` di beranda (`/`) dan penghitung jumlah panduan di `AboutPage.tsx` ikut menggunakan `guideService.ts` (diinisialisasi langsung dengan `CAREER_GUIDES` agar tidak terjadi loncatan tata letak saat awal render, menampilkan thumbnail sampul `16:10` jika ada pada 3 panduan sorotan/featured, dan memanggil `onLayoutChange` → `ScrollTrigger.refresh()` di `MainPage.tsx` bila daftar diperbarui secara asinkron).

---

## 8. Hal yang Diserahkan kepada Pembangun (Left to Builder)

- Penataan detail warna, border, dan transisi responsif pada `AdminGuideEditor.tsx` & `Navbar.tsx` selama tetap konsisten dengan Horizon light theme (`#F4F7FE`, `#1B2559`, `#4318FF`) dan tema Home (`zinc` + `blue-600`).
- Detail struktur tabel/style tipografi `.prose` untuk `contentHtml` di `CareerGuideDetailPage.tsx`.
- Detail unit test di `tests/guideSeoScoring.test.ts` & `tests/guideSanitizer.test.ts`.
