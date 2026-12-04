import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ensureHeadingIdsInHtml,
  evaluateGuideSeoScore,
  extractTocFromHtml,
} from '../src/lib/guideSeoCore.js';
import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import {
  decodeAndValidateWebpDataUrl,
  extractStoragePathFromPublicUrl,
  mapDbRowToCareerGuide,
  normalizeGuideSlug,
  sanitizeGuideHtmlServer,
  selectPublicGuidesFromRpcResult,
  validateAndBuildGuideDbPayload,
} from '../api/_guideMapper.ts';

test('normalizeGuideSlug cleans punctuation, accents, and collapses dashes', () => {
  assert.equal(
    normalizeGuideSlug('  Tips Lolos ATS Tahun 2026!!  '),
    'tips-lolos-ats-tahun-2026'
  );
  assert.equal(
    normalizeGuideSlug('Panduan Résumé & Portofolio: Seri #1'),
    'panduan-resume-portofolio-seri-1'
  );
  assert.equal(normalizeGuideSlug('---   ---'), '');
});

test('sanitizeGuideHtmlServer removes XSS payloads while keeping safe structure and heading IDs', () => {
  const dirty = `
    <h1>Judul Ganda</h1>
    <h2 onclick="alert(1)">Strategi Utama</h2>
    <p class="x" onmouseover="evil()">Paragraf <strong>tebal</strong> dan <a href="javascript:alert(1)" target="_blank">tautan jahat</a> serta <a href="https://www.freebuildcv.tech/builder" target="_blank">Buat CV</a>.</p>
    <script>window.hacked = true;</script>
    <iframe src="https://evil.example"></iframe>
    <h3>Subbab Detail</h3>
    <h3>Subbab Detail</h3>
    <ul><li>Item 1</li></ul>
  `;

  const clean = sanitizeGuideHtmlServer(dirty);

  assert.doesNotMatch(clean, /<script|<iframe|onclick=|onmouseover=|javascript:/i);
  assert.doesNotMatch(clean, /<h1\b/i);
  assert.match(clean, /<h2 id="judul-ganda">Judul Ganda<\/h2>/);
  assert.match(clean, /<h2 id="strategi-utama">Strategi Utama<\/h2>/);
  assert.match(clean, /<h3 id="subbab-detail">Subbab Detail<\/h3>/);
  assert.match(clean, /<h3 id="subbab-detail-2">Subbab Detail<\/h3>/);
  assert.match(clean, /<a>tautan jahat<\/a>/);
  assert.match(
    clean,
    /<a href="https:\/\/www\.freebuildcv\.tech\/builder" target="_blank" rel="noopener noreferrer">Buat CV<\/a>/
  );

  const multiParamHtml = sanitizeGuideHtmlServer(
    '<p><a href="https://www.freebuildcv.tech/builder?template=ats&amp;lang=id" target="_blank">Template</a></p>'
  );
  assert.doesNotMatch(multiParamHtml, /&amp;amp;/);
  assert.match(
    multiParamHtml,
    /href="https:\/\/www\.freebuildcv\.tech\/builder\?template=ats&amp;lang=id"/
  );

  const alignedHtml = sanitizeGuideHtmlServer(
    '<h2 style="text-align: center; color: red;">Judul Tengah</h2><p style="position:fixed;background:url(https://evil.example);text-align:justify;">Paragraf rata kanan kiri.</p>'
  );
  assert.match(alignedHtml, /<h2 style="text-align: center" id="judul-tengah">Judul Tengah<\/h2>/);
  assert.match(alignedHtml, /<p style="text-align: justify">Paragraf rata kanan kiri\.<\/p>/);
  assert.doesNotMatch(alignedHtml, /position:|background:|color:/i);
});

test('mapDbRowToCareerGuide maps snake_case database rows into CareerGuide shape', () => {
  const mapped = mapDbRowToCareerGuide({
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'strategi-cv-fresh-graduate',
    title: 'Strategi CV Fresh Graduate 2026',
    seo_title: 'Strategi CV Fresh Graduate 2026',
    category: 'CV & ATS',
    badge: 'Populer',
    read_minutes: 6,
    display_order: 2,
    is_featured: true,
    is_published: true,
    published_at: '2026-12-04',
    updated_at_date: '2026-12-04',
    author: 'Tim Redaksi FreeBuild CV',
    author_title: 'Career Strategist',
    author_specialty: 'ATS & Talent Acquisition',
    author_bio: 'Membantu pencari kerja Indonesia.',
    cover_image_url: 'https://proj.supabase.co/storage/v1/object/public/panduan-images/guides/test.webp',
    cover_image_alt: 'Contoh CV ATS bersih',
    cover_image_caption: 'Ilustrasi tata letak satu kolom',
    excerpt: 'Pelajari cara menyusun CV ATS untuk lulusan baru tanpa pengalaman formal panjang agar mudah lolos penyaringan rekruter.',
    meta_description: 'Pelajari cara menyusun CV ATS untuk lulusan baru tanpa pengalaman formal panjang agar mudah lolos penyaringan rekruter.',
    cta_label: 'Buat CV ATS Sekarang',
    cta_path: '/builder',
    executive_points: ['Gunakan satu kolom bersih', 'Tulis proyek kuliah terukur'],
    key_takeaways: ['Sertakan kata kunci lowongan'],
    focus_keywords: ['CV Fresh Graduate', 'CV ATS', 'Lamaran Kerja'],
    keywords: ['cv fresh graduate', 'cv ats'],
    content_html: '<h2 id="langkah-awal">Langkah Awal</h2><p>Mulai dari merangkum proyek kampus.</p>',
    sections: [],
    faqs: [{ q: 'Apakah magang masuk pengalaman?', a: 'Ya, tulis pencapaiannya.' }],
  });

  assert.equal(mapped.slug, 'strategi-cv-fresh-graduate');
  assert.equal(mapped.coverImageUrl, 'https://proj.supabase.co/storage/v1/object/public/panduan-images/guides/test.webp');
  assert.equal(mapped.isFeatured, true);
  assert.equal(mapped.displayOrder, 2);
  assert.deepEqual(mapped.executivePoints, ['Gunakan satu kolom bersih', 'Tulis proyek kuliah terukur']);
  assert.deepEqual(mapped.focusKeywords, ['CV Fresh Graduate', 'CV ATS', 'Lamaran Kerja']);
});

test('validateAndBuildGuideDbPayload enforces required fields and allowlisted CTA paths', () => {
  const bad = validateAndBuildGuideDbPayload({
    title: 'Judul Valid',
    slug: 'judul-valid',
    excerpt: 'Ringkasan singkat yang cukup jelas untuk pembaca panduan karier ini.',
    ctaPath: 'https://evil.example/phish',
  });
  assert.equal(bad.valid, false);

  const ok = validateAndBuildGuideDbPayload({
    title: 'Panduan Cek Skor CV ATS',
    slug: 'Panduan Cek Skor CV ATS',
    category: 'CV & ATS',
    excerpt: 'Pelajari cara memeriksa skor keterbacaan ATS pada CV Anda sebelum melamar kerja di perusahaan impian.',
    metaDescription: 'Pelajari cara memeriksa skor keterbacaan ATS pada CV Anda sebelum melamar kerja di perusahaan impian.',
    ctaPath: '/cek-cv',
    contentHtml: '<h2>Cara Kerja ATS</h2><p>Gunakan format PDF standar dengan huruf terseleksi.</p>',
    publishedAt: '2026-12-04',
    updatedAt: '2025-01-01',
    isPublished: true,
  }, { refreshUpdatedAt: true });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.payload.slug, 'panduan-cek-skor-cv-ats');
    assert.equal(ok.payload.cta_path, '/cek-cv');
    assert.equal(ok.payload.cta_label, 'Cek Skor CV Gratis');
    assert.notEqual(ok.payload.updated_at_date, '2025-01-01');
    assert.match(String(ok.payload.content_html), /<h2 id="cara-kerja-ats">/);
  }
});

test('selectPublicGuidesFromRpcResult uses fallback ONLY when total_count is zero', () => {
  const coldStart = selectPublicGuidesFromRpcResult({ total_count: 0, items: [] }, CAREER_GUIDES);
  assert.equal(coldStart.length, CAREER_GUIDES.length);

  const cmsAllDraft = selectPublicGuidesFromRpcResult({ total_count: 3, items: [] }, CAREER_GUIDES);
  assert.equal(cmsAllDraft.length, 0);

  const cmsWithItems = selectPublicGuidesFromRpcResult(
    {
      total_count: 1,
      items: [
        {
          slug: 'panduan-baru',
          title: 'Panduan Baru',
          category: 'CV & ATS',
          read_minutes: 4,
          published_at: '2026-12-04',
          updated_at_date: '2026-12-04',
          author: 'Tim Redaksi FreeBuild CV',
          excerpt: 'Ringkasan.',
          meta_description: 'Ringkasan meta description cukup panjang untuk test.',
          cta_label: 'Buat CV ATS',
          cta_path: '/builder',
          keywords: ['cv'],
          sections: [],
          faqs: [],
        },
      ],
    },
    CAREER_GUIDES
  );
  assert.equal(cmsWithItems.length, 1);
  assert.equal(cmsWithItems[0].slug, 'panduan-baru');
});

test('extractStoragePathFromPublicUrl parses Supabase bucket object path cleanly', () => {
  assert.equal(
    extractStoragePathFromPublicUrl(
      'https://xyz.supabase.co/storage/v1/object/public/panduan-images/guides/abc-123.webp'
    ),
    'guides/abc-123.webp'
  );
  assert.equal(
    extractStoragePathFromPublicUrl('https://evil.com/panduan-images/guides/abc.webp'),
    null
  );
});

test('extractTocFromHtml and ensureHeadingIdsInHtml extract deduplicated H2 and H3 TOC entries', () => {
  const html = ensureHeadingIdsInHtml(
    '<h2><strong>Persiapan</strong> Dokumen</h2><p>Isi awal</p><h3>Cek Kata Kunci</h3><h3>Cek Kata Kunci</h3>'
  );
  const toc = extractTocFromHtml(html);

  assert.deepEqual(toc, [
    { id: 'persiapan-dokumen', text: 'Persiapan Dokumen', level: 2 },
    { id: 'cek-kata-kunci', text: 'Cek Kata Kunci', level: 3 },
    { id: 'cek-kata-kunci-2', text: 'Cek Kata Kunci', level: 3 },
  ]);
  assert.match(html, /<h2 id="persiapan-dokumen"><strong>Persiapan<\/strong> Dokumen<\/h2>/);
});

test('evaluateGuideSeoScore scores 100 on optimal input and accurately docks missing items', () => {
  const longBody = '<p>' + Array.from({ length: 420 }, (_, i) => `kata${i}`).join(' ') + '</p>';
  const fullReport = evaluateGuideSeoScore({
    title: 'Panduan Cara Membuat CV ATS Friendly 2026', // 41 chars -> ideal (40-60)
    seoTitle: '',
    slug: 'cara-membuat-cv-ats-friendly-2026',
    metaDescription:
      'Pelajari langkah menyusun CV ATS friendly agar dokumen lamaran Anda mudah terbaca oleh rekruter dan sistem seleksi perusahaan di Indonesia sekarang.', // 146 chars -> ideal (120-160)
    focusKeywords: ['CV ATS', 'Lamaran Kerja', 'Fresh Graduate'],
    contentHtml: longBody,
    coverImageUrl: 'https://xyz.supabase.co/storage/v1/object/public/panduan-images/guides/test.webp',
    ctaPath: '/builder',
  });

  assert.equal(fullReport.score, 100);
  assert.equal(fullReport.grade, 'sangat_optimal');
  assert.equal(fullReport.indicators.length, 8);
  assert.ok(fullReport.indicators.every((ind) => ind.passed));

  const partialReport = evaluateGuideSeoScore({
    title: 'Tips Singkat',
    slug: 'artikel-lain',
    metaDescription: 'Terlalu pendek.',
    focusKeywords: ['CV ATS'],
    contentHtml: '<p>Dua puluh kata saja untuk uji skor rendah.</p>',
    coverImageUrl: '',
    ctaPath: '/builder',
  });

  assert.ok(partialReport.score < 50);
  assert.equal(partialReport.grade, 'perlu_perbaikan');
  const coverInd = partialReport.indicators.find((i) => i.id === 'cover_image_ready');
  assert.equal(coverInd?.passed, false);
});

test('decodeAndValidateWebpDataUrl enforces image/webp RIFF WEBP header and rejects spoofed or JPEG payloads', () => {
  const validHeaderBytes = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 \x10\x00\x00\x00', 'latin1');
  const validDataUrl = `data:image/webp;base64,${validHeaderBytes.toString('base64')}`;
  const decoded = decodeAndValidateWebpDataUrl(validDataUrl);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.buffer.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(decoded.buffer.subarray(8, 12).toString('ascii'), 'WEBP');
  }

  const fakeWebp = `data:image/webp;base64,${Buffer.from('not-a-webp-file-header').toString('base64')}`;
  assert.equal(decodeAndValidateWebpDataUrl(fakeWebp).ok, false);

  const jpegDataUrl = `data:image/jpeg;base64,${validHeaderBytes.toString('base64')}`;
  assert.equal(decodeAndValidateWebpDataUrl(jpegDataUrl).ok, false);
});
