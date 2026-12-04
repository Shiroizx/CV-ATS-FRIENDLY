import test from 'node:test';
import assert from 'node:assert/strict';
import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import {
  buildGuideSeoMeta,
  buildPrerenderSemanticHtml,
  buildSitemapXml,
  getPublicPrerenderPaths,
  getSeoMetaForPath,
  normalizePathname,
} from '../src/lib/seoCore.js';

test('normalizePathname normalizes slashes, query strings, and hashes cleanly', () => {
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/about/'), '/about');
  assert.equal(normalizePathname('/panduan/tes?utm=1#top'), '/panduan/tes');
  assert.equal(normalizePathname('contact'), '/contact');
});

test('all career guides have unique slugs, rich metadata, FAQs, and valid Article JSON-LD', () => {
  assert.ok(CAREER_GUIDES.length >= 10, 'Expected at least 10 career guides');
  const seenSlugs = new Set();

  for (const guide of CAREER_GUIDES) {
    assert.ok(!seenSlugs.has(guide.slug), `Duplicate slug: ${guide.slug}`);
    seenSlugs.add(guide.slug);

    assert.ok(guide.metaDescription.length >= 100 && guide.metaDescription.length <= 165, `${guide.slug} metaDescription length out of bounds: ${guide.metaDescription.length}`);
    assert.ok(Array.isArray(guide.keywords) && guide.keywords.length >= 3, `${guide.slug} should have >= 3 keywords`);
    assert.ok(Array.isArray(guide.faqs) && guide.faqs.length >= 1, `${guide.slug} should have >= 1 FAQ`);

    const seo = getSeoMetaForPath(`/panduan/${guide.slug}`);
    assert.equal(seo.canonicalUrl, `https://www.freebuildcv.tech/panduan/${guide.slug}`);
    assert.equal(seo.ogType, 'article');
    assert.equal(seo.robots, 'index, follow');

    const articleSchema = seo.jsonLd.find((item) => item['@type'] === 'Article');
    assert.ok(articleSchema, `Missing Article schema for ${guide.slug}`);
    assert.equal(articleSchema.headline, guide.title);
    assert.ok((articleSchema.wordCount as number) > 120, `Expected substantial wordCount for ${guide.slug}`);
  }
});

test('about and contact pages produce unique canonicals, AdSense-ready schemas, and prerender content', () => {
  const aboutSeo = getSeoMetaForPath('/about');
  assert.equal(aboutSeo.canonicalUrl, 'https://www.freebuildcv.tech/about');
  assert.equal(aboutSeo.robots, 'index, follow');
  assert.ok(aboutSeo.jsonLd.some((item) => item['@type'] === 'AboutPage'));
  assert.ok(aboutSeo.jsonLd.some((item) => item['@type'] === 'Organization'));
  assert.ok(aboutSeo.jsonLd.some((item) => item['@type'] === 'BreadcrumbList'));

  const contactSeo = getSeoMetaForPath('/contact');
  assert.equal(contactSeo.canonicalUrl, 'https://www.freebuildcv.tech/contact');
  assert.equal(contactSeo.robots, 'index, follow');
  assert.ok(contactSeo.jsonLd.some((item) => item['@type'] === 'ContactPage'));
  assert.ok(contactSeo.jsonLd.some((item) => item['@type'] === 'Organization'));

  const aboutHtml = buildPrerenderSemanticHtml('/about');
  assert.match(aboutHtml, /Tentang FreeBuild CV/);
  assert.match(aboutHtml, /Standar Editorial/);
  assert.match(aboutHtml, /Hexanorthic\.id/);
  assert.match(aboutHtml, /hexanorthic\.id@gmail\.com/);
  assert.doesNotMatch(aboutHtml, /Adlildzil|adlzil|support@freebuildcv\.tech/i);

  const contactHtml = buildPrerenderSemanticHtml('/contact');
  assert.match(contactHtml, /Kontak &amp; Dukungan FreeBuild CV/);
  assert.match(contactHtml, /Hexanorthic\.id/);
  assert.match(contactHtml, /hexanorthic\.id@gmail\.com/);
  assert.doesNotMatch(contactHtml, /Adlildzil|adlzil|support@freebuildcv\.tech/i);

  const serializedOrg = JSON.stringify(aboutSeo.jsonLd);
  assert.match(serializedOrg, /Hexanorthic\.id/);
  assert.match(serializedOrg, /hexanorthic\.id@gmail\.com/);
  assert.doesNotMatch(serializedOrg, /Adlildzil|adlzil|support@freebuildcv\.tech/i);
});

test('private, QR viewer, and unknown routes receive noindex while public prerender routes match sitemap', () => {
  for (const privatePath of ['/login', '/register', '/my-resumes', '/admin', '/q/abc123', '/halaman-tidak-ada']) {
    const seo = getSeoMetaForPath(privatePath);
    assert.equal(seo.robots, 'noindex, nofollow', `Expected noindex for ${privatePath}`);
  }

  const sitemap = buildSitemapXml();
  const publicPaths = getPublicPrerenderPaths();
  for (const routePath of publicPaths) {
    const expectedUrl = routePath === '/' ? 'https://www.freebuildcv.tech/' : `https://www.freebuildcv.tech${routePath}`;
    assert.ok(sitemap.includes(`<loc>${expectedUrl}</loc>`), `Sitemap missing ${expectedUrl}`);
  }
  assert.ok(!sitemap.includes('/login'));
  assert.ok(!sitemap.includes('/admin'));
});

test('buildGuideSeoMeta uses custom WebP cover image and buildSitemapXml supports dynamic guides list', () => {
  const customGuide = {
    slug: 'panduan-dinamis-cms',
    title: 'Panduan Dinamis CMS 2026',
    seoTitle: 'Judul SERP Kustom CMS',
    subtitle: 'Ringkasan dinamis dari CMS Supabase.',
    category: 'CV & ATS',
    readMinutes: 5,
    publishedAt: '2026-12-04',
    updatedAt: '2026-12-04',
    author: 'Tim Redaksi FreeBuild CV',
    coverImageUrl: 'https://proj.supabase.co/storage/v1/object/public/panduan-images/guides/dinamis.webp',
    metaDescription:
      'Pelajari cara memanfaatkan CMS Panduan dinamis dengan gambar WebP rasio 16:10 untuk mendukung keterbacaan dan indeksasi Google.',
    keywords: ['panduan dinamis', 'cms panduan'],
    ctaLabel: 'Buat CV ATS Gratis',
    ctaPath: '/builder',
    sections: [],
    faqs: [{ q: 'Apakah gambar otomatis WebP?', a: 'Ya, dikonversi paksa ke format WebP.' }],
  };

  const meta = buildGuideSeoMeta(customGuide);
  assert.equal(meta.ogImage, customGuide.coverImageUrl);
  assert.equal(meta.title, 'Judul SERP Kustom CMS - FreeBuild CV');
  const articleSchema = meta.jsonLd.find((item) => item['@type'] === 'Article');
  assert.equal(articleSchema?.image, customGuide.coverImageUrl);
  assert.equal(articleSchema?.headline, customGuide.title);
  assert.ok(meta.jsonLd.some((item) => item['@type'] === 'FAQPage'));

  const dynamicSitemap = buildSitemapXml([customGuide]);
  assert.ok(dynamicSitemap.includes('https://www.freebuildcv.tech/panduan/panduan-dinamis-cms'));
  assert.ok(!dynamicSitemap.includes(CAREER_GUIDES[0].slug));
});
