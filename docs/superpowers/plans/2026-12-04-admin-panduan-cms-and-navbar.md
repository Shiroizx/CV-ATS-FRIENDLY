# Admin Panduan CMS & Consolidated Layanan Navbar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun sistem CMS penuh untuk **Panduan** di panel `/admin` (dengan upload gambar terpotong rasio 16:10 konversi paksa ke `.webp`, Google SERP & skor SEO live 0-100, Studio Redaksi WYSIWYG, daftar isi otomatis, jadwal terbit WIB, FAQ Schema, dan endpoint dinamis Supabase + `sitemap.xml` + crawler SSR/OG) sekaligus merapikan seluruh navigasi fitur/alat di Navbar menjadi satu dropdown **`Layanan`**.

**Architecture:**
1. **Navigasi Tunggal `Layanan`:** `Navbar.tsx` mengonsolidasikan 5 alat karier (`/builder`, `/builder/creative-management`, `/builder/portfolio`, `/cek-cv`, `/qr-generator`) ke dalam dropdown hover + aksesibilitas klik/keyboard pada desktop dan accordion pada drawer mobile, meninggalkan top-level bersih: `Home`, `Layanan`, `Panduan`, `Tentang`, `Kontak`.
2. **CMS Database & Storage + Cold-Start Semantics:** Tabel `public.career_guides` dan bucket `panduan-images` di Supabase (`sql/sql_career_guides_setup.sql`) dengan RPC `get_public_career_guides()` yang mengembalikan `total_count` dan `items`. Fallback ke `CAREER_GUIDES` (`src/data/careerGuidesData.js`) hanya aktif jika `total_count === 0` (cold-start sebelum admin melakukan seed atau membuat panduan pertama), sehingga fitur `Draft` / `Terjadwal` / `Hapus` benar-benar menyembunyikan panduan dari halaman publik, sitemap, dan crawler SEO.
3. **Pure Shared Core & Dual Sanitization:** Logika pure SEO (`src/lib/guideSeoCore.js`), TOC/heading injector, serta ekstensi `src/lib/seoCore.js` dapat berjalan mulus di Browser (Vite), Node CLI/Tests (`--experimental-strip-types`), dan Vercel Serverless (`api/*.ts`). Sanitasi HTML dilakukan ganda: client-side via `DOMPurify` (`sanitizeGuideHtml` di `src/utils/sanitizeHtml.ts`) dan server-side zero-dependency allowlist di `api/_guideMapper.ts`.
4. **Media Pipeline WebP 16:10:** Memperpanjang `processVCardImageDataUrl` (`src/lib/qrExport.ts`) dan `QRImageEditorModal.tsx` dengan opsi `webpOnly` + penghormatan `maxSide: 1200` di cabang `aspectRatio`, lalu diupload sebagai binary `.webp` (divalidasi magic bytes `RIFF....WEBP` di `api/admin-guides.ts`) ke Supabase Storage `panduan-images`.

**Tech Stack:** React 19, Vite 7, TypeScript ~5.9 (`strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), Tailwind CSS v4, `@tiptap/react` + `@tiptap/starter-kit` v3, `dompurify`, `lucide-react`, `motion`, `sweetalert2`, `@supabase/supabase-js`, Vercel Serverless Functions + Middleware, Node 22 native test runner.

**Spec Reference:** [2026-12-04-admin-panduan-cms-and-navbar-design.md](file:///c:/React%20Vite/cv-ats-builder/docs/superpowers/specs/2026-12-04-admin-panduan-cms-and-navbar-design.md)

**Global Constraints & Review Focus:**
- Gunakan istilah **Panduan** di seluruh UI, copywriting, dan endpoint, jangan pernah menyebut "Artikel" pada UI CMS atau publik.
- Identitas pengelola resmi: **Hexanorthic.id** (`hexanorthic.id@gmail.com`).
- `tsconfig.app.json` mewajibkan `verbatimModuleSyntax: true` (wajib `import type` untuk tipe) dan `erasableSyntaxOnly: true` (tanpa enum/parameter properties).
- `npm run lint` global memiliki 7 error pra-eksis di file yang tidak disentuh (`SpkPieChart.tsx`, `AuthContext.tsx`, `SettingsPage.tsx`, `SpkDssPage.tsx`). Verifikasi lint wajib dijalankan pada seluruh file yang diubah/dibuat menggunakan `npx eslint <files...>`, bersama `npx tsc -b`, `node --experimental-strip-types --test tests/*.test.ts`, dan `npm run build`.
- Jangan menyentuh file untracked yang tidak terkait (`stitch contoh/`, `docs/superpowers/specs/2026-12-02-qr-menu-design.md`).
- Pastikan `scripts/prerender-seo.mjs` menghapus `dist/sitemap.xml` setelah menulis `public/sitemap.xml` agar rewrite Vercel `/sitemap.xml -> /api/sitemap` tidak tertutup file statis.

---

### Task 1: Consolidated `Layanan` Navbar Dropdown & Mobile Drawer

**Files:**
- Modify: `src/components/Navbar.tsx`

- [ ] **Step 1: Inspeksi state hover & drawer di `src/components/Navbar.tsx`**

Pastikan memahami state yang sudah ada (`hoveredItem`, `isMobileMenuOpen`, `LayoutGroup id="navbar-desktop-hover"`, `isAuthenticated`, tombol admin/riwayat/logout) di [Navbar.tsx](file:///c:/React%20Vite/cv-ats-builder/src/components/Navbar.tsx).

- [ ] **Step 2: Definisikan struktur menu `Layanan` dan perbarui link top-level**

Di `src/components/Navbar.tsx`:
- Tambahkan ikon `FileCheck`, `Palette`, `Presentation`, `ChevronDown` dari `lucide-react` (tetap pertahankan `ScanSearch`, `QrCode`, `Home`, `BookOpen`, `Info`, `Mail`, dll).
- Ganti `navLinks` & `routeLinks` sehingga susunan menu menjadi:
  1. `Home` -> scroll ke `#hero` atau navigasi `/`
  2. **`Layanan`** -> dropdown dengan 5 sub-item terurut:
     - `{ to: '/builder', label: 'CV ATS Simple', desc: 'Buat CV satu kolom ramah mesin ATS & HRD', icon: FileCheck }`
     - `{ to: '/builder/creative-management', label: 'Creative & Management CV', desc: 'Desain modern untuk posisi kreatif & manajerial', icon: Palette }`
     - `{ to: '/builder/portfolio', label: 'Portfolio Builder', desc: 'Slide deck portofolio & studi kasus siap ekspor PDF/PPTX', icon: Presentation }`
     - `{ to: '/cek-cv', label: 'Cek Kualitas CV', desc: 'Audit otomatis skor ATS dan kelengkapan isi CV', icon: ScanSearch }`
     - `{ to: '/qr-generator', label: 'QR Code & vCard Generator', desc: 'Kartu nama digital & QR kustom berdomain pribadi', icon: QrCode }`
  3. `Panduan` -> `/panduan`
  4. `Tentang` -> `/about`
  5. `Kontak` -> `/contact`
- Tambahkan helper `isToolRouteActive`: bernilai `true` jika `location.pathname` diawali `/builder`, `/cv-builder`, `/cek-cv`, atau `/qr-generator`.

- [ ] **Step 3: Implementasikan dropdown hover + aksesibilitas klik/keyboard pada desktop dan accordion pada mobile**

Di `src/components/Navbar.tsx`:
- Tambahkan state `isServicesOpen` + `closeServicesTimerRef = useRef<number | null>(null)` + `servicesDropdownRef = useRef<HTMLDivElement | null>(null)`, serta `isMobileServicesOpen` (default mengikuti `isToolRouteActive`).
- Handler desktop wrapper `onMouseEnter` (clear timer & set `isServicesOpen(true)`) dan `onMouseLeave` (tutup setelah 140ms sehingga tidak flicker saat kursor bergerak ke panel dropdown), ditambah `onClick` toggle pada tombol trigger `Layanan` agar pengguna layar sentuh/tablet atau keyboard tetap bisa membuka/menutupnya, plus `Escape` key dan outside `mousedown` listener serta auto-close saat `location.pathname` berubah.
- Atribut ARIA pada trigger `Layanan`: `aria-expanded={isServicesOpen}`, `aria-haspopup="menu"`.
- Panel dropdown menggunakan kartu mengambang `w-[320px] rounded-2xl border border-zinc-200/90 bg-white/98 backdrop-blur-md shadow-xl p-2` dengan `pt-2` wrapper agar tidak ada celah mati antar tombol dan panel, tiap item memiliki kotak ikon lembut, judul tebal, dan subjudul 1 baris yang bersih.
- Pada mobile drawer (`< lg`), render tombol accordion `Layanan` dengan `ChevronDown` berotasi saat terbuka yang menampilkan kelima tautan layanan dengan area sentuh minimal `min-h-[44px]`.

- [ ] **Step 4: Verifikasi compile & lint pada `Navbar.tsx`**

Jalankan:
```powershell
npx tsc -b; if ($LASTEXITCODE -eq 0) { npx eslint src/components/Navbar.tsx }
```
Expected: Exit code 0 tanpa error TypeScript maupun ESLint.

---

### Task 2: Database Schema, Storage Bucket, Pure Mapper & Server/Client Sanitizer (TDD)

**Files:**
- Create: `sql/sql_career_guides_setup.sql`
- Create: `api/_guideMapper.ts`
- Modify: `src/utils/sanitizeHtml.ts`
- Modify: `src/data/careerGuides.ts`
- Modify: `src/data/careerGuidesData.js` & `src/data/careerGuidesData.d.ts` (jika perlu menjaga kontrak tipe selaras)
- Create: `tests/panduanCms.test.ts`

- [ ] **Step 1: Tulis unit test gagal terlebih dahulu di `tests/panduanCms.test.ts`**

Buat `tests/panduanCms.test.ts` menguji:
1. `normalizeGuideSlug('  Tips Lolos ATS Tahun 2026!!  ')` -> `'tips-lolos-ats-tahun-2026'`.
2. `sanitizeGuideHtmlServer(...)` menghapus `<script>`, `onerror=`, `href="javascript:alert(1)"`, `<iframe>`, sambil mempertahankan `<h2>`, `<h3>`, `<p>`, `<ul>`, `<ol>`, `<li>`, `<blockquote>`, `<a href="https://...">` (menambahkan `rel="noopener noreferrer"` pada `target="_blank"`), dan menyisipkan `id="..."` unik otomatis ke `<h2>`/`<h3>`.
3. `mapDbRowToCareerGuide` memetakan row database snake_case ke objek `CareerGuide` frontend (termasuk `coverImageUrl`, `executivePoints`, `focusKeywords`, `isPublished`, `isFeatured`, `displayOrder`, `publishedAt`).
4. `selectPublicGuidesFromRpcResult`: mengembalikan `CAREER_GUIDES` saat `total_count === 0` (cold-start), dan mengembalikan `items` apa adanya (meskipun kosong `[]` karena semuanya di-draft/dijadwalkan) saat `total_count > 0`.

- [ ] **Step 2: Jalankan test untuk memverifikasi test gagal sebelum implementasi**

```powershell
node --experimental-strip-types --test tests/panduanCms.test.ts
```
Expected: Gagal (module `../api/_guideMapper.ts` belum ada).

- [ ] **Step 3: Buat skema SQL idempoten `sql/sql_career_guides_setup.sql`**

Buat `sql/sql_career_guides_setup.sql` berisi:
- Tabel `public.career_guides` dengan kolom:
  `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`,
  `slug TEXT UNIQUE NOT NULL`,
  `title TEXT NOT NULL`,
  `seo_title TEXT`,
  `category TEXT NOT NULL DEFAULT 'CV ATS'`,
  `badge TEXT`,
  `read_minutes INTEGER NOT NULL DEFAULT 5`,
  `display_order INTEGER NOT NULL DEFAULT 0`,
  `is_featured BOOLEAN NOT NULL DEFAULT FALSE`,
  `is_published BOOLEAN NOT NULL DEFAULT TRUE`,
  `published_at DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)`,
  `updated_at_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date)`,
  `author TEXT NOT NULL DEFAULT 'Tim Redaksi FreeBuild CV'`,
  `author_title TEXT`,
  `author_specialty TEXT`,
  `author_bio TEXT`,
  `cover_image_url TEXT`,
  `cover_image_alt TEXT`,
  `cover_image_caption TEXT`,
  `excerpt TEXT NOT NULL`,
  `meta_description TEXT NOT NULL`,
  `cta_label TEXT NOT NULL DEFAULT 'Coba Sekarang'`,
  `cta_path TEXT NOT NULL DEFAULT '/builder'`,
  `executive_points JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `key_takeaways JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `focus_keywords JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `keywords JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `content_html TEXT NOT NULL DEFAULT ''`,
  `sections JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `faqs JSONB NOT NULL DEFAULT '[]'::jsonb`,
  `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`,
  `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
- Indeks `idx_career_guides_public_listing` dan `idx_career_guides_slug`.
- Trigger `set_career_guides_updated_at` untuk `updated_at = NOW()`.
- RLS (`ENABLE ROW LEVEL SECURITY`) dengan kebijakan idempoten (`DROP POLICY IF EXISTS`):
  - `career_guides_public_read` (`SELECT` hanya jika `is_published = true AND published_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date`).
  - `career_guides_admin_all` (`ALL` untuk `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`).
- Fungsi RPC `public.get_public_career_guides()` (`SECURITY DEFINER`, `SET search_path = public`) mengembalikan `JSONB` berbentuk `{ "total_count": <bigint>, "items": <jsonb_array_of_visible_rows_ordered> }`, diikuti `GRANT EXECUTE ON FUNCTION public.get_public_career_guides() TO anon, authenticated, service_role;`.
- Bucket Storage `panduan-images`:
  `INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('panduan-images', 'panduan-images', true, 5242880, ARRAY['image/webp']) ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 5242880, allowed_mime_types = ARRAY['image/webp'];`
  beserta kebijakan RLS `panduan_images_public_read`, `panduan_images_admin_insert`, `panduan_images_admin_update`, `panduan_images_admin_delete` pada `storage.objects` (`bucket_id = 'panduan-images'`).

- [ ] **Step 4: Perbarui tipe & data di `src/data/careerGuides.ts` dan `src/utils/sanitizeHtml.ts`**

1. Di `src/data/careerGuides.ts`:
   - Ekspor konstanta `GUIDE_CATEGORIES = ['CV ATS', 'Interview & Negosiasi', 'Fresh Graduate', 'Portofolio & Personal Branding', 'Karier & Strategi'] as const`.
   - Ekspor `TOOL_CTA_PRESETS` berisi pemetaan 5 alat FreeBuild CV (`/builder`, `/builder/creative-management`, `/builder/portfolio`, `/cek-cv`, `/qr-generator`) ke label CTA profesional masing-masing.
   - Perluas interface `CareerGuide` dengan field opsional/kompatibel CMS (`id?`, `seoTitle?`, `badge?`, `displayOrder?`, `isFeatured?`, `isPublished?`, `authorTitle?`, `authorSpecialty?`, `authorBio?`, `coverImageUrl?`, `coverImageAlt?`, `coverImageCaption?`, `executivePoints?`, `focusKeywords?`, `contentHtml?`) tanpa mematahkan data statis 10 panduan di `careerGuidesData.js`.
   - Perbarui juga `src/data/careerGuidesData.d.ts` agar field opsional tersebut dikenali TypeScript saat mengimpor dari `careerGuidesData.js`.
2. Di `src/utils/sanitizeHtml.ts`:
   - Biarkan fungsi `sanitizeHtml` yang sudah ada utuh sama sekali.
   - Tambahkan dan ekspor `sanitizeGuideHtml(dirty: string): string` menggunakan `DOMPurify.sanitize` dengan konfigurasi ketat:
     - `ALLOWED_TAGS`: `['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre', 'hr']`
     - `ALLOWED_ATTR`: `['href', 'target', 'rel', 'id', 'colspan', 'rowspan']`
     - `ALLOWED_URI_REGEXP`: `/^(?:https?:|mailto:|#|\/)/i`
     - `ALLOW_DATA_ATTR: false`
     - Hook/post-pass ringan untuk memaksa `rel="noopener noreferrer"` pada `<a target="_blank">`.

- [ ] **Step 5: Implementasikan `api/_guideMapper.ts`**

Buat `api/_guideMapper.ts` (tanpa dependensi browser DOM agar dapat diimpor di Vercel & Node test):
- `normalizeGuideSlug(raw: string): string`
- `getJakartaTodayDateString(): string` (memakai `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`)
- `sanitizeGuideHtmlServer(dirty: string): string`:
  1. Hapus blok `<script>`, `<style>`, `<iframe>`, `<object>`, `<embed>`, `<svg>`, `<math>` beserta isinya.
  2. Parse tag HTML dan hanya pertahankan tag dalam allowlist `ALLOWED_GUIDE_TAGS` (ganti `<h1>` menjadi `<h2>` untuk menjaga satu `<h1>` per halaman publik).
  3. Filter seluruh atribut berbahaya (`on*`, `style`, dll), hanya izinkan `href`, `target`, `rel`, `id`, `colspan`, `rowspan`; validasi `href` harus dimulai `https://`, `http://`, `mailto:`, `#`, atau `/` (tanpa `//`).
  4. Panggil `ensureHeadingIdsInHtml(...)` (dari `guideSeoCore.js` atau implementasi deterministik identik) untuk memberi atribut `id` kebab-case unik pada setiap `<h2>` dan `<h3>`.
- `extractStoragePathFromPublicUrl(url: string, bucket = 'panduan-images'): string | null`
- `mapDbRowToCareerGuide(row: Record<string, unknown>)`
- `validateAndBuildGuideDbPayload(input: Record<string, unknown>, isCreate: boolean)`
- `selectPublicGuidesFromRpcResult(rpcData: unknown, fallbackGuides: readonly unknown[])`

- [ ] **Step 6: Jalankan unit test & verifikasi typecheck/lint**

```powershell
node --experimental-strip-types --test tests/panduanCms.test.ts; npx tsc -b; npx eslint api/_guideMapper.ts src/utils/sanitizeHtml.ts src/data/careerGuides.ts
```
Expected: Seluruh test di `tests/panduanCms.test.ts` lulus, `tsc -b` exit 0, `eslint` exit 0.

---

### Task 3: Live SEO Engine (`guideSeoCore.js`) & Dynamic Guide Metadata/Sitemap (`seoCore.js`)

**Files:**
- Create: `src/lib/guideSeoCore.js`
- Create: `src/lib/guideSeoCore.d.ts`
- Modify: `src/lib/seoCore.js`
- Modify: `src/lib/seoCore.d.ts`
- Modify: `tests/seoMetadata.test.ts`
- Modify: `tests/panduanCms.test.ts`

- [ ] **Step 1: Tambahkan unit test gagal untuk Live SEO Engine & dynamic guide SEO/sitemap**

Di `tests/panduanCms.test.ts` dan `tests/seoMetadata.test.ts`, tambahkan test untuk:
- `extractTocFromHtml('<h2>Persiapan Dokumen</h2><p>Isi</p><h3>Cek Kata Kunci</h3>')` mengembalikan `[{ id: 'persiapan-dokumen', text: 'Persiapan Dokumen', level: 2 }, { id: 'cek-kata-kunci', text: 'Cek Kata Kunci', level: 3 }]`, termasuk dedup jika ada judul kembar (`...-2`).
- `evaluateGuideSeoScore(...)` mengembalikan `score === 100` dengan 8 indikator bernilai penuh bila judul (~50 kar memuat keyword), slug memuat keyword, meta description (135 kar memuat keyword), naskah >= 400 kata, `coverImageUrl` terisi, dan `ctaPath` valid; serta skor berkurang akurat bila gambar sampul atau keyword belum ada.
- `buildGuideSeoMeta(customGuideWithWebpCover)` menghasilkan `ogImage === customGuideWithWebpCover.coverImageUrl`, `Article.image === customGuideWithWebpCover.coverImageUrl`, serta `FAQPage` dan `BreadcrumbList` valid.
- `buildSitemapXml(customGuides)` memasukkan URL panduan kustom dan mengabaikan fallback default bila daftar kustom diberikan.

- [ ] **Step 2: Jalankan test untuk melihat status gagal (Red)**

```powershell
node --experimental-strip-types --test tests/panduanCms.test.ts tests/seoMetadata.test.ts
```
Expected: Gagal karena `guideSeoCore.js` dan ekspor baru di `seoCore.js` belum diimplementasikan.

- [ ] **Step 3: Buat `src/lib/guideSeoCore.js` dan `src/lib/guideSeoCore.d.ts`**

Implementasikan di `src/lib/guideSeoCore.js` (ESM murni, tanpa dependensi eksternal):
- `slugifyHeadingId(rawText)`: normalisasi lowercase, hapus diakritik, ubah non-alfanumerik ke `-`.
- `stripHtmlToPlainText(html)`: decode entitas dasar (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&nbsp;`) dan buang tag HTML.
- `countPlainWords(textOrHtml)`: hitung jumlah kata bersih.
- `ensureHeadingIdsInHtml(html)`: pastikan setiap `<h2>` dan `<h3>` punya `id` kebab-case unik dan konsisten dengan `extractTocFromHtml`.
- `extractTocFromHtml(html)`: mengembalikan array `{ id, text, level }` dari seluruh `<h2>` dan `<h3>`.
- `evaluateGuideSeoScore(input)`:
  Mengevaluasi 8 indikator berbobot total **100 poin**:
  1. `keywords_in_title` (+15): minimal 1 dari `focusKeywords` (non-kosong) muncul di `title`/`seoTitle`
  2. `title_length_ideal` (+15): panjang `effectiveTitle` (`40..60` kar = +15, `25..65` = +8, selain itu 0)
  3. `keywords_in_description` (+15): minimal 1 `focusKeywords` ada di `metaDescription`/`excerpt`
  4. `description_length_ideal` (+15): panjang `effectiveDesc` (`120..160` kar = +15, `80..170` = +8, selain itu 0)
  5. `keywords_in_slug` (+10): minimal 1 kata inti dari `focusKeywords` ada di `slug`
  6. `content_word_count` (+15): `>= 400` kata (+15), `200..399` kata (+8), `< 200` (0)
  7. `cover_image_ready` (+10): `coverImageUrl` atau `coverImageDataUrl` ada & valid
  8. `internal_tool_cta` (+5): `ctaPath` merupakan alat internal FreeBuild CV valid (`/builder`, `/builder/creative-management`, `/builder/portfolio`, `/cek-cv`, `/qr-generator`).
  Sertakan `grade`: `>= 85` `'sangat_optimal'`, `>= 70` `'baik'`, `>= 50` `'cukup'`, `< 50` `'perlu_perbaikan'`, plus `titleLength`, `titleMax: 60`, `descriptionLength`, `descriptionMax: 160`, `wordCount`.
- Buat `src/lib/guideSeoCore.d.ts` untuk deklarasi TypeScript penuh.

- [ ] **Step 4: Perbarui `src/lib/seoCore.js` dan `src/lib/seoCore.d.ts`**

Di `src/lib/seoCore.js`:
- Hitung `countGuideWords(guide)` mendukung baik `guide.contentHtml` (dilucuti tagnya) maupun `guide.sections`.
- Ekstrak dan ekspor `buildGuideSeoMeta(guide)`:
  - Gunakan `const ogImage = guide.coverImageUrl || DEFAULT_OG_IMAGE;`
  - Gunakan `const pageTitle = guide.seoTitle ? `${guide.seoTitle} - ${SITE_NAME}` : `${guide.title} - ${SITE_NAME}`;` (cegah duplikasi jika sudah mengandung `- FreeBuild CV`)
  - Bentuk JSON-LD `Article` (`headline: guide.title`, `image: ogImage`, `author: { '@type': authorType, name: guide.author }`), `BreadcrumbList`, dan `FAQPage` bila `guide.faqs?.length > 0`.
- Perbarui `getSeoMetaForPath(rawPathname)` agar cabang `/panduan/:slug` memanggil `buildGuideSeoMeta(guide)`.
- Perbarui `buildSitemapXml(guidesList = CAREER_GUIDES)` agar menggunakan parameter `guidesList`.
- Tambahkan ekspor `buildDynamicPanduanSemanticHtml(guide)` (untuk crawler/bot membaca teks HTML penuh artikel dari `contentHtml` maupun `sections`, beserta FAQ & gambar sampul 16:10) dan `buildDynamicPanduanIndexSemanticHtml(guidesList = CAREER_GUIDES)`.
- Perbarui `src/lib/seoCore.d.ts` menambahkan deklarasi `buildGuideSeoMeta`, `buildDynamicPanduanSemanticHtml`, `buildDynamicPanduanIndexSemanticHtml`, dan parameter opsional `buildSitemapXml(guidesList?)`.

- [ ] **Step 5: Verifikasi semua test SEO & Panduan lulus**

```powershell
node --experimental-strip-types --test tests/panduanCms.test.ts tests/seoMetadata.test.ts; npx tsc -b
```
Expected: Seluruh test lulus (0 failed) dan `npx tsc -b` exit 0.

---

### Task 4: 16:10 Strict WebP Image Cropper & Frontend `guideService.ts`

**Files:**
- Modify: `src/lib/qrExport.ts`
- Modify: `src/components/qr-generator/QRImageEditorModal.tsx`
- Create: `src/lib/guideService.ts`

- [ ] **Step 1: Perbarui `processVCardImageDataUrl` di `src/lib/qrExport.ts` agar mendukung `maxSide` penuh dan `webpOnly`**

Di `src/lib/qrExport.ts`:
- Tambahkan `webpOnly?: boolean;` ke `VCardImageTransformOptions`.
- Perbarui penentuan `attempts` untuk cabang `opts.aspectRatio`:
  - Jika `opts.webpOnly` bernilai `true`: seluruh langkah kompresi wajib menggunakan `mime: 'image/webp'` tanpa fallback ke JPEG (gunakan tangga sisi mulai dari `topSide`, misal `[topSide, Math.round(topSide * 0.9), Math.round(topSide * 0.8), 720, 600, 480]` dengan kualitas `0.86` turun bertahap ke `0.60`, berhenti segera begitu `latest.length <= maxChars`).
  - Jika `opts.webpOnly` tidak diset, pertahankan fallback existing agar pemanggil QR existing tidak berubah perilakunya, sambil tetap menghormati `opts.maxSide` bila diisi.

- [ ] **Step 2: Perbarui `QRImageEditorModal.tsx` untuk meneruskan prop `webpOnly?: boolean`**

Di `src/components/qr-generator/QRImageEditorModal.tsx`:
- Tambahkan `webpOnly?: boolean;` ke props komponen.
- Teruskan `webpOnly` ke dalam panggilan `processVCardImageDataUrl(imageUrl, { ..., webpOnly })`.

- [ ] **Step 3: Buat `src/lib/guideService.ts` untuk public fetch & Admin CMS API client**

Buat `src/lib/guideService.ts` berisi:
- Tipe ekspor lengkap (`AdminGuideFormValues`, `AdminGuidesListResponse`, `PublicGuidesPayload`).
- Helper `createEmptyGuideDraft(): AdminGuideFormValues` (nilai awal form editor dengan tanggal WIB hari ini via `getJakartaDateString` dari `src/lib/deviceInfo.ts`, penulis default `'Tim Redaksi FreeBuild CV'`, kategori `'CV ATS'`, rasio baca `5` menit).
- `fetchPublicCareerGuides(options?: { forceRefresh?: boolean }): Promise<CareerGuide[]>`:
  - Memanggil `supabase?.rpc('get_public_career_guides')` (impor `supabase` dari `./supabase`) dengan deduplikasi promise in-flight + cache in-memory ringan (TTL 60 detik atau `forceRefresh` setelah simpan dari Admin).
  - Memakai `CAREER_GUIDES` hanya bila Supabase client tidak terkonfigurasi, error jaringan, atau `rpcData.total_count === 0`.
- `fetchPublicGuideBySlug(slug: string): Promise<CareerGuide | null>`: menggunakan `fetchPublicCareerGuides()`.
- `invalidatePublicGuidesCache()`: mereset cache in-memory setelah operasi create/update/delete di Admin.
- Admin API client menggunakan session token `supabase.auth.getSession()` (`src/lib/supabase.ts`):
  - `fetchAdminGuides(): Promise<AdminGuidesListResponse>` (`GET /api/admin-guides`)
  - `saveAdminGuide(payload: AdminGuideFormValues & { coverImageDataUrl?: string }): Promise<{ ok: true; guide: CareerGuide }>` (`POST` jika baru, `PUT` jika `id` ada ke `/api/admin-guides`)
  - `deleteAdminGuide(id: string): Promise<void>` (`DELETE /api/admin-guides?id=...`)
  - `seedDefaultGuidesToDb(): Promise<{ inserted: number; total: number }>` (`POST /api/admin-guides` dengan `{ action: 'seed-defaults' }`)

- [ ] **Step 4: Verifikasi compile & lint file-file Task 4**

```powershell
npx tsc -b; if ($LASTEXITCODE -eq 0) { npx eslint src/lib/qrExport.ts src/components/qr-generator/QRImageEditorModal.tsx src/lib/guideService.ts }
```
Expected: Exit code 0.

---

### Task 5: Serverless APIs (`/api/admin-guides`, `/api/sitemap`, `/api/panduan-seo`), Middleware, Vercel, Dev Plugin & Prerender

**Files:**
- Create: `api/admin-guides.ts`
- Create: `api/sitemap.ts`
- Create: `api/panduan-seo.ts`
- Modify: `middleware.ts`
- Modify: `vercel.json`
- Modify: `vite.config.ts`
- Modify: `scripts/prerender-seo.mjs`
- Modify: `tests/panduanCms.test.ts` (tambah test `validateWebpDataUrl`)

- [ ] **Step 1: Tambahkan unit test validasi buffer WebP magic-bytes di `tests/panduanCms.test.ts`**

Uji helper `decodeAndValidateWebpDataUrl`:
- Menerima `data:image/webp;base64,...` yang header binernya diawali `RIFF....WEBP` dan mengembalikan `Buffer`.
- Menolak `data:image/jpeg;base64,...` dan menolak buffer palsu berlabel `image/webp` yang tidak diawali header `RIFF....WEBP`, serta menolak payload > 900 KB.

- [ ] **Step 2: Buat `api/admin-guides.ts`**

Implementasikan handler `GET`, `POST`, `PUT`, `DELETE`:
- Autentikasi via `requireAdminCaller` (pola persis `api/admin-qr-domains.ts`: Bearer JWT -> `supabaseAdmin.auth.getUser(bearer)` -> `isAdminAppUser` -> `checkDistributedRateLimit` namespace `admin_guides`).
- Ekspor & uji `decodeAndValidateWebpDataUrl(dataUrl)` (verifikasi prefix `data:image/webp;base64,`, panjang maksimal <= 900 KB decoded bytes, dan magic bytes `RIFF` pada byte 0..3 serta `WEBP` pada byte 8..11).
- `GET`: ambil semua baris `public.career_guides` diurutkan `display_order ASC, published_at DESC, updated_at DESC`, kembalikan `{ ok: true, items, hasAnyRows }`.
- `POST` dengan `action === 'seed-defaults'`: map 10 panduan dari `CAREER_GUIDES` (`../src/data/careerGuidesData.js`) dan upsert ke `career_guides` (`onConflict: 'slug', ignoreDuplicates: true`).
- `POST` / `PUT`:
  - Baca JSON dengan batas `readJsonBodyWithLimit(request, 1400 * 1024)`.
  - Validasi payload via `_guideMapper.ts`, sanitasi `contentHtml` lewat `sanitizeGuideHtmlServer`.
  - Jika `coverImageDataUrl` dikirim: validasi WebP buffer, upload ke bucket `panduan-images` path `guides/${slug}-${Date.now()}.webp` (`contentType: 'image/webp', cacheControl: '31536000'`), ambil `getPublicUrl()`, dan pada mode `PUT` hapus object lama dari `panduan-images` bila path berubah.
  - Tangani error `23505` (duplicate slug) menjadi HTTP `409` berpesan ramah.
- `DELETE ?id=<uuid>`: ambil row terlebih dahulu agar bisa menghapus gambar terkait di bucket `panduan-images`, lalu hapus row di `career_guides`.

- [ ] **Step 3: Buat `api/sitemap.ts` dan `api/panduan-seo.ts`**

1. `api/sitemap.ts`:
   - Panggil `createSupabaseAdmin()?.rpc('get_public_career_guides')`.
   - Gunakan `selectPublicGuidesFromRpcResult` agar cold-start memakai `CAREER_GUIDES` dan CMS aktif memakai data terbit terbaru.
   - Kembalikan hasil `buildSitemapXml(guides)` (`Content-Type: application/xml; charset=utf-8`, `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`).
2. `api/panduan-seo.ts`:
   - Terima query `?slug=` (kosong untuk `/panduan`, atau slug untuk `/panduan/:slug`).
   - Ambil panduan publik live lewat RPC + `selectPublicGuidesFromRpcResult`.
   - Untuk `/panduan`: bentuk HTML lengkap menggunakan metadata `/panduan` + daftar link dari `buildDynamicPanduanIndexSemanticHtml(guides)`.
   - Untuk `/panduan/:slug`: cari panduan cocok; jika ketemu, bentuk HTML lengkap menggunakan `buildGuideSeoMeta(guide)` (title, canonical, meta description, OpenGraph image WebP 16:10, Twitter `summary_large_image`, script JSON-LD `Article` + `BreadcrumbList` + `FAQPage`) + `buildDynamicPanduanSemanticHtml(guide)` di `<body>`. Jika tidak ketemu, kembalikan status `404` dengan `<meta name="robots" content="noindex, nofollow" />`.

- [ ] **Step 4: Perbarui `middleware.ts`, `vercel.json`, `vite.config.ts`, dan `scripts/prerender-seo.mjs`**

1. `middleware.ts`:
   - Pada blok `GOOD_SEARCH_BOT_REGEX.test(ua) || SOCIAL_PREVIEW_BOT_REGEX.test(ua)`, tambahkan rewrite:
     - Jika `pathname === '/panduan'` -> rewrite ke `${url.origin}/api/panduan-seo`
     - Jika `pathname.startsWith('/panduan/')` -> ambil `slug` dan rewrite ke `${url.origin}/api/panduan-seo?slug=${encodeURIComponent(slug)}`
   - Pastikan rute `/sitemap.xml` tidak tertangkap oleh middleware matcher (cek matcher eksisting sudah mengecualikan `sitemap.xml`).
2. `vercel.json`:
   - Tambahkan `{ "source": "/sitemap.xml", "destination": "/api/sitemap" }` sebelum `{ "source": "/((?!api/).*)", "destination": "/index.html" }`.
   - Tidak perlu menambah header CSP khusus karena `https://*.supabase.co` sudah ada di `img-src` dan `connect-src`.
3. `vite.config.ts`:
   - Pada `localApiDevPlugin`: dukung method `GET`, `POST`, `PUT`, `DELETE` untuk `/api/admin-guides`, serta `GET` untuk `/api/sitemap` dan `/api/panduan-seo` (izinkan body JSON hingga `1536 * 1024` bytes pada `/api/admin-guides` lokal agar unggahan WebP crop lancar saat `npm run dev`).
4. `scripts/prerender-seo.mjs`:
   - Tetap perbarui `PUBLIC_SITEMAP_PATH` (`public/sitemap.xml`) agar pengujian unit & repositori sinkron, **tetapi** hapus `path.join(DIST_DIR, 'sitemap.xml')` di akhir `writePrerenderOutput()` (`if (fs.existsSync(distSitemapPath)) fs.unlinkSync(distSitemapPath)`) supaya file statis tidak menutupi endpoint `/api/sitemap` di Vercel.

- [ ] **Step 5: Verifikasi build, lint API, & unit tests**

```powershell
node --experimental-strip-types --test tests/*.test.ts; npx tsc -b; npx eslint api/admin-guides.ts api/sitemap.ts api/panduan-seo.ts api/_guideMapper.ts middleware.ts vite.config.ts scripts/prerender-seo.mjs
```
Expected: Seluruh unit test lulus, TypeScript lulus, ESLint pada file backend/config lulus.

---

### Task 6: Admin `Panduan` CMS Workspace (`AdminGuidesTab`, `AdminGuideEditor`, `GuideRichTextEditor`)

**Files:**
- Modify: `src/components/admin/adminTypes.ts`
- Modify: `src/components/admin/HorizonShell.tsx`
- Create: `src/components/admin/GuideRichTextEditor.tsx`
- Create: `src/components/admin/AdminGuideEditor.tsx`
- Create: `src/components/admin/AdminGuidesTab.tsx`
- Modify: `src/pages/AdminDashboardPage.tsx`

- [ ] **Step 1: Tambahkan tab `'guides'` ke `adminTypes.ts` & `HorizonShell.tsx`**

- Di `src/components/admin/adminTypes.ts`: ubah `AdminTabId` menjadi `'overview' | 'users' | 'guests' | 'visitors' | 'domains' | 'guides' | 'settings'`.
- Di `src/components/admin/HorizonShell.tsx`: impor `BookOpen` dari `lucide-react`, tambahkan item `{ id: 'guides', label: 'Panduan Karier', icon: BookOpen }` ke `MENU_ITEMS` sebelum `settings`, serta isi `TAB_TITLES.guides` (`'Manajemen Panduan Karier'`) dan `SEARCH_PLACEHOLDERS.guides` (`'Cari judul, slug, kategori panduan...'`).

- [ ] **Step 2: Buat `src/components/admin/GuideRichTextEditor.tsx`**

Bangun editor Tiptap v3 (`@tiptap/react` + `@tiptap/starter-kit`) dengan:
- Konfigurasi `StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false, autolink: true, linkOnPaste: true, HTMLAttributes: { rel: 'noopener noreferrer' } } })`.
- Toolbar Studio Redaksi bersih: dropdown/tombol gaya blok (`Paragraf`, `Heading 2`, `Heading 3`, `Heading 4`), `Bold`, `Italic`, `Underline`, `Strike`, `BulletList`, `OrderedList`, `Blockquote`, `Code`, `HorizontalRule`, tombol sisipkan/hapus `Link` (modal input URL ringkas atau SweetAlert2, tanpa prompt browser kasar), `Undo`/`Redo`.
- Bar status bawah menampilkan jumlah kata live + peringatan **Daftar Isi Panduan Otomatis** (*"Sorot judul subbab dan pilih Heading 2 atau Heading 3. Sistem mengekstrak struktur tersebut menjadi Daftar Isi interaktif di halaman baca publik."*).

- [ ] **Step 3: Buat `src/components/admin/AdminGuideEditor.tsx`**

Implementasikan form editor 2 kolom sesuai referensi desain Laravel CMS dari user (tetap memakai styling Horizon/Zinc Admin, istilah **Panduan**, dan entitas **FreeBuild CV**):
- **Header:** Breadcrumb (`Katalog Panduan -> Edit / Buat Panduan Baru`) + pill URL (`/panduan/<slug>`).
- **Kolom Kiri (`lg:col-span-4`):**
  1. **Foto Sampul (16:10):** Pratinjau frame `aspect-[16/10]`, input file tersembunyi `accept="image/*"`, tombol utama **`Ganti Foto & Crop`** (membaca file lalu membuka `QRImageEditorModal` dengan `aspectRatio={16/10}`, `outputFormat="webp"`, `webpOnly`, `maxSide={1200}`, `maxChars={520000}`, `targetLabel="Crop Foto Sampul Panduan (16:10)"`, `ratioLabel="16:10"`, `recommendedSizeText="Wajib WebP · 16:10 (rekomendasi 1200x750px)"`), tombol sekunder **`Sesuaikan Framing Foto Saat Ini`** (memanggil `prepareCropSourceUrl` dari `src/lib/portfolioAssets.ts` lalu membuka `QRImageEditorModal` pada foto eksisting), serta input `Teks Alt Gambar (SEO)` & `Keterangan / Caption Foto`.
  2. **Identitas Penulis:** Preset pilihan (`Tim Redaksi FreeBuild CV` vs `Penulis Kustom`), input `Nama Penulis *`, `Jabatan / Peran`, `Spesialisasi / Keahlian`, `Biografi Singkat Penulis`.
  3. **Visibilitas & Penjadwalan:** Checkbox toggle **`Status Publikasi (Aktif / Terbit)`**, **`Jadikan Pilihan Utama (Featured)`**, input angka **`Waktu Baca (Menit)`** & **`Urutan Tampilan`**, serta input tanggal **`Tanggal Tayang (WIB)`** (`type="date"`). Tampilkan badge keterangan **`Terjadwal Tayang`** apabila `isPublished === true` dan `publishedAt > todayWib`.
- **Kolom Kanan (`lg:col-span-8`):**
  1. **Informasi Inti Panduan:** Input `Judul Panduan *`, `URL Slug *` (otomatis dibuat dari judul saat mode Buat Baru selama belum diedit manual, plus tombol sinkron ulang dari judul), dropdown `Kategori Utama *` (`GUIDE_CATEGORIES`), `Badge / Pill Khusus`, dropdown **`Alat Bantu FreeBuild CV Terkait`** (`TOOL_CTA_PRESETS` beserta pratinjau label tombol CTA), textarea **`Ringkasan Singkat / Meta Description *`** (dengan opsi input `SEO Title` khusus di bagian SEO jika ingin beda dari judul H1).
  2. **Google Search Snippet & SEO Assistant (Live Engine):**
     - Toggle **`Mobile View`** vs **`Desktop View`** untuk simulasi pratinjau SERP.
     - 3 input **Kata Kunci Sasaran (Focus Keywords)**: `Kata Kunci 1 (Primer)`, `Kata Kunci 2 (Sekunder)`, `Kata Kunci 3 (Tersier)`.
     - Kartu **Pratinjau Hasil Pencarian Google (Snippet SERP)** (`www.freebuildcv.tech › panduan › <slug>`, judul biru dengan `... - FreeBuild CV`, cuplikan deskripsi).
     - 2 Progress bar panjang karakter: `Panjang Judul Google (X / 60)` dan `Panjang Cuplikan Meta (Y / 160)`.
     - Kotak skor **`0-100` SKOR KUALITAS SEO** real-time dari `evaluateGuideSeoScore(...)` lengkap dengan badge status (`SANGAT OPTIMAL`, `BAIK`, `CUKUP`, `PERLU PERBAIKAN`) dan 8 kartu indikator evaluasi (tercentang hijau / belum terpenuhi).
  3. **Studio Redaksi: Ulasan Lengkap Panduan:** Memuat `<GuideRichTextEditor />` tersinkron penuh ke `contentHtml`.
  4. **Poin Eksekutif, FAQ & Optimasi SEO:**
     - Textarea `Poin Kunci Ringkasan Eksekutif (1 baris per poin)` -> `executivePoints`
     - Textarea `Poin Utama / Takeaways (1 baris per poin)` -> `keyTakeaways`
     - Textarea `Kata Kunci SEO / Tags (1 baris per kata kunci)` -> `keywords`
     - Builder dinamis **`Pertanyaan Umum (FAQPage Schema)`**: daftar baris `Pertanyaan` + `Jawaban` dengan tombol `+ Tambah Pertanyaan` dan hapus baris.
- **Floating Bottom Action Bar (`sticky bottom-4 z-30`):**
  - Ringkasan judul panduan aktif + petunjuk shortcut `Ctrl+S`.
  - Checkbox `Tetap di halaman ini` (jika tidak dicentang, kembali ke daftar panduan setelah simpan).
  - Tautan **`Live Web`** (`/panduan/${slug}`, `target="_blank"`, nonaktif jika belum terbit/baru).
  - Tombol **`Batal`**.
  - Tombol utama **`SIMPAN PERUBAHAN`** / **`TERBITKAN PANDUAN`** dengan status loading, disertai listener keyboard `Ctrl+S` / `Cmd+S`.

- [ ] **Step 4: Buat `src/components/admin/AdminGuidesTab.tsx` dan sambungkan ke `AdminDashboardPage.tsx`**

1. Di `src/components/admin/AdminGuidesTab.tsx`:
   - State manajemen daftar (`guides`, `hasAnyRows`, `loading`, `editingGuide`, `filterCategory`, `filterStatus`, `isSeeding`, `isSaving`, `deletingId`).
   - Kartu ringkasan statistik di atas tabel: Total Panduan, Tayang Publik, Terjadwal, dan Draft.
   - Jika `!hasAnyRows && !loading`: tampilkan callout informatif bahwa publik saat ini menampilkan 10 panduan bawaan, disertai tombol **`Impor 10 Panduan Bawaan ke Database`** untuk menyalinnya ke Supabase sekali klik.
   - Tabel daftar panduan menampilkan thumbnail `16:10` WebP (atau ikon placeholder kategori), judul + excerpt singkat, badge kategori, status pill (`Terbit` / `Terjadwal` / `Draft` / `Featured`), estimasi baca, tanggal tayang WIB, tombol **Edit**, **Lihat Live**, dan **Hapus** (konfirmasi `SweetAlert2`).
   - Klik `Buat Panduan Baru` atau `Edit` mengalihkan view ke `<AdminGuideEditor />`.
   - Setelah simpan atau hapus berhasil, panggil `invalidatePublicGuidesCache()`.
2. Di `src/pages/AdminDashboardPage.tsx`:
   - Impor `AdminGuidesTab` dan render ketika `activeTab === 'guides'` di dalam `<HorizonShell>` (teruskan `searchQuery` agar search bar header HorizonShell menyaring tabel panduan juga).

- [ ] **Step 5: Verifikasi compile & lint seluruh Admin CMS**

```powershell
npx tsc -b; if ($LASTEXITCODE -eq 0) { npx eslint src/components/admin/adminTypes.ts src/components/admin/HorizonShell.tsx src/components/admin/GuideRichTextEditor.tsx src/components/admin/AdminGuideEditor.tsx src/components/admin/AdminGuidesTab.tsx src/pages/AdminDashboardPage.tsx }
```
Expected: Exit code 0.

---

### Task 7: Integrasi Halaman Publik (`16:10` Cover & Data Live CMS) + Verifikasi Menyeluruh

**Files:**
- Modify: `src/components/guides/GuideCardStack.tsx`
- Modify: `src/pages/CareerGuidesIndexPage.tsx`
- Modify: `src/pages/CareerGuideDetailPage.tsx`
- Modify: `src/components/home/GuidesPreviewSection.tsx`
- Modify: `src/pages/MainPage.tsx`
- Modify: `src/pages/AboutPage.tsx`

- [ ] **Step 1: Tambahkan slot gambar sampul `16:10` ke `GuideCardStack.tsx`**

Di `src/components/guides/GuideCardStack.tsx`:
- Pada setiap kartu panduan di grid, render wrapper `aspect-[16/10] w-full overflow-hidden rounded-xl mb-4 border border-zinc-100`:
  - Jika `guide.coverImageUrl`: `<img src={guide.coverImageUrl} alt={guide.coverImageAlt || guide.title} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />`
  - Jika tidak ada `coverImageUrl` (panduan bawaan tanpa foto sampul): tampilkan blok editorial gradien halus berikon kategori agar seluruh grid kartu memiliki proporsi `16:10` yang seragam tanpa ruang kosong janggal.

- [ ] **Step 2: Sambungkan `CareerGuidesIndexPage.tsx` dan `GuidesPreviewSection.tsx` ke `fetchPublicCareerGuides()`**

- Inisialisasi state `guides` dengan `CAREER_GUIDES` untuk mencegah layout shift pada render awal, lalu di `useEffect` panggil `fetchPublicCareerGuides()`:
  - Jika database kosong (`total_count === 0`), tetap gunakan `CAREER_GUIDES`.
  - Jika CMS sudah aktif (`total_count > 0`), ganti state menjadi data live dari database (menghormati `isFeatured`, `displayOrder`, `publishedAt`, serta menyembunyikan panduan yang berstatus draft/dihapus/belum tanggal tayang).
- Pada `CareerGuidesIndexPage.tsx`, hero banner featured panduan di atas daftar menampilkan gambar sampul `aspect-[16/10]` responsif (`object-cover`) bila tersedia.
- Pada `GuidesPreviewSection.tsx`, kartu preview di homepage menampilkan thumbnail `aspect-[16/10]` WebP dan menampilkan hingga 3 panduan unggulan live (`isFeatured` diprioritaskan), serta mendukung callback opsional `onLayoutChange?: () => void` yang diteruskan dari `MainPage.tsx` (`<GuidesPreviewSection onLayoutChange={handleRefreshScrollTriggers} />`) setelah data live dimuat.

- [ ] **Step 3: Perbarui `CareerGuideDetailPage.tsx` untuk `contentHtml` WYSIWYG, Daftar Isi Otomatis, Executive Points, & Cover 16:10**

Di `src/pages/CareerGuideDetailPage.tsx`:
- Ambil `guides` via `fetchPublicCareerGuides()` dan temukan `guide` berdasarkan `slug`.
- Bangun metadata dinamis via `buildGuideSeoMeta(guide)` dari `src/lib/seoCore.js` dan oper sebagai override ke `usePageSeo(pathname, dynamicSeoMeta, \`${guide?.slug ?? slug}:${guide?.updatedAt ?? ''}\`)`.
- Pada bagian hero artikel detail: tampilkan frame `<figure>` berasio `aspect-[16/10]` dengan `<img src={guide.coverImageUrl} alt={guide.coverImageAlt || guide.title} ... />` dan `<figcaption>` bila `coverImageCaption` diisi.
- Jika `guide.executivePoints?.length > 0`: render kotak highlight **Ringkasan Eksekutif** dengan ikon centang.
- Ekstrak **Daftar Isi Panduan** (`extractTocFromHtml(safeHtml)`) bila menggunakan `contentHtml` (atau fallback dari `sections[].heading`), lengkap dengan smooth scroll ke `#headingId`.
- Untuk isi panduan:
  - Jika `guide.contentHtml` terisi tidak kosong: sanitasi lewat `sanitizeGuideHtml(guide.contentHtml)` lalu pastikan ID heading konsisten lewat `ensureHeadingIdsInHtml(...)`, render dalam kontainer tipografi prose yang rapi (`prose-zinc`, styling heading H2/H3, blockquote, list, tabel, tautan kontras baik).
  - Jika `guide.contentHtml` kosong: pertahankan perenderan `guide.sections` terstruktur untuk kompatibilitas mundur 10 panduan bawaan.
- Pastikan kartu penulis (`author`, `authorTitle`, `authorSpecialty`, `authorBio`), akordeon FAQ, dan banner CTA alat FreeBuild CV (`ctaLabel`, `ctaPath`) tampil konsisten.

- [ ] **Step 4: Perbarui penghitungan jumlah panduan di `AboutPage.tsx`**

Di `src/pages/AboutPage.tsx`:
- Inisialisasi state `guideCount` dengan `CAREER_GUIDES.length`, lalu perbarui via `fetchPublicCareerGuides().then((items) => setGuideCount(items.length))` agar metrik panduan tetap akurat ketika admin menambah/menghapus panduan.

- [ ] **Step 5: Jalankan verifikasi penuh seluruh proyek**

1. Unit test suite lengkap:
   ```powershell
   node --experimental-strip-types --test tests/*.test.ts
   ```
   Expected: Seluruh test suite lulus tanpa skip/failure.
2. TypeScript check:
   ```powershell
   npx tsc -b
   ```
   Expected: Exit code 0.
3. ESLint pada seluruh file yang dimodifikasi dan dibuat:
   ```powershell
   npx eslint src/components/Navbar.tsx src/utils/sanitizeHtml.ts src/data/careerGuides.ts src/lib/qrExport.ts src/lib/guideService.ts src/components/qr-generator/QRImageEditorModal.tsx src/components/admin/adminTypes.ts src/components/admin/HorizonShell.tsx src/components/admin/GuideRichTextEditor.tsx src/components/admin/AdminGuideEditor.tsx src/components/admin/AdminGuidesTab.tsx src/pages/AdminDashboardPage.tsx src/components/guides/GuideCardStack.tsx src/pages/CareerGuidesIndexPage.tsx src/pages/CareerGuideDetailPage.tsx src/components/home/GuidesPreviewSection.tsx src/pages/AboutPage.tsx api/_guideMapper.ts api/admin-guides.ts api/sitemap.ts api/panduan-seo.ts middleware.ts vite.config.ts scripts/prerender-seo.mjs tests/panduanCms.test.ts tests/seoMetadata.test.ts
   ```
   Expected: Exit code 0, 0 error.
4. Production build + Verifikasi `dist/sitemap.xml` tidak ada namun `public/sitemap.xml` ada:
   ```powershell
   npm run build; if (Test-Path "dist/sitemap.xml") { throw "ERROR: dist/sitemap.xml should be deleted so Vercel /api/sitemap rewrite is active!" }; Test-Path "public/sitemap.xml"
   ```
   Expected: `npm run build` exit 0, `dist/sitemap.xml` tidak eksis, `public/sitemap.xml` bernilai `True`.

---

## Catatan Pasca-Implementasi untuk Admin (Deployment Check)
Setelah kode selesai dan di-deploy:
1. Jalankan skrip SQL idempoten `sql/sql_career_guides_setup.sql` satu kali di **Supabase SQL Editor** untuk membuat tabel `public.career_guides`, fungsi RPC `get_public_career_guides`, serta storage bucket publik `panduan-images`.
2. Pastikan environment variable Vercel memiliki `SUPABASE_URL` / `VITE_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`.
3. Masuk ke `/admin` -> tab **Panduan Karier**, lalu opsional klik **`Impor 10 Panduan Bawaan ke Database`** jika ingin menyunting panduan bawaan langsung dari CMS.
