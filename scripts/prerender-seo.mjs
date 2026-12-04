import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildPrerenderSemanticHtml,
  buildSitemapXml,
  escapeHtmlText,
  getPublicPrerenderPaths,
  getSeoMetaForPath,
} from '../src/lib/seoCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_SITEMAP_PATH = path.join(ROOT_DIR, 'public', 'sitemap.xml');

function serializeJsonLd(scripts) {
  return scripts
    .map(
      (payload) =>
        `  <script type="application/ld+json" data-seo-managed="true">\n  ${JSON.stringify(payload).replace(/</g, '\\u003c')}\n  </script>`
    )
    .join('\n');
}

function replaceOrInsertHeadTag(html, regex, replacement) {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace('</head>', `  ${replacement}\n</head>`);
}

function injectRouteSeoIntoTemplate(templateHtml, routePath) {
  const meta = getSeoMetaForPath(routePath);
  const title = escapeHtmlText(meta.title);
  const desc = escapeHtmlText(meta.description);
  const keywords = escapeHtmlText(meta.keywords.join(', '));
  const canonical = escapeHtmlText(meta.canonicalUrl);
  const robots = escapeHtmlText(meta.robots);
  const ogType = escapeHtmlText(meta.ogType);
  const ogImage = escapeHtmlText(meta.ogImage);

  let html = templateHtml;

  // Hapus semua tag JSON-LD lama dari template sebelum menyuntikkan JSON-LD khusus rute ini
  html = html.replace(
    /\s*<!--\s*Schema\.org[\s\S]*?-->\s*/gi,
    '\n'
  );
  html = html.replace(
    /\s*<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/gi,
    '\n'
  );

  html = replaceOrInsertHeadTag(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${title}</title>`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']description["'][^>]*>/i,
    `<meta name="description" content="${desc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']keywords["'][^>]*>/i,
    `<meta name="keywords" content="${keywords}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']robots["'][^>]*>/i,
    `<meta name="robots" content="${robots}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<link\s+rel=["']canonical["'][^>]*>/i,
    `<link rel="canonical" href="${canonical}" />`
  );

  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:type["'][^>]*>/i,
    `<meta property="og:type" content="${ogType}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:url["'][^>]*>/i,
    `<meta property="og:url" content="${canonical}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:title["'][^>]*>/i,
    `<meta property="og:title" content="${title}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:description["'][^>]*>/i,
    `<meta property="og:description" content="${desc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+property=["']og:image["'][^>]*>/i,
    `<meta property="og:image" content="${ogImage}" />`
  );

  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:title["'][^>]*>/i,
    `<meta name="twitter:title" content="${title}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:description["'][^>]*>/i,
    `<meta name="twitter:description" content="${desc}" />`
  );
  html = replaceOrInsertHeadTag(
    html,
    /<meta\s+name=["']twitter:image["'][^>]*>/i,
    `<meta name="twitter:image" content="${ogImage}" />`
  );

  if (meta.jsonLd.length > 0) {
    html = html.replace('</head>', `${serializeJsonLd(meta.jsonLd)}\n</head>`);
  }

  const semanticBody = buildPrerenderSemanticHtml(routePath);
  html = html.replace(
    /<div\s+id=["']root["']\s*>[\s\S]*?<\/div>/i,
    () => `<div id="root">${semanticBody}</div>`
  );

  return html;
}

function writePrerenderOutput() {
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    throw new Error(`dist/index.html tidak ditemukan di ${indexHtmlPath}. Jalankan vite build terlebih dahulu.`);
  }

  const baseTemplate = fs.readFileSync(indexHtmlPath, 'utf8');
  const routePaths = getPublicPrerenderPaths();

  for (const routePath of routePaths) {
    const rendered = injectRouteSeoIntoTemplate(baseTemplate, routePath);
    if (routePath === '/') {
      fs.writeFileSync(indexHtmlPath, rendered, 'utf8');
      continue;
    }

    const cleanRel = routePath.replace(/^\/+/, '');
    const outPath = path.join(DIST_DIR, `${cleanRel}.html`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, rendered, 'utf8');
  }

  const sitemapXml = buildSitemapXml();
  fs.writeFileSync(PUBLIC_SITEMAP_PATH, sitemapXml, 'utf8');

  // Hapus salinan statis dist/sitemap.xml (yang otomatis disalin Vite dari public/)
  // agar rewrite Vercel /sitemap.xml -> /api/sitemap selalu menyajikan data panduan live.
  const distSitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  if (fs.existsSync(distSitemapPath)) {
    fs.unlinkSync(distSitemapPath);
  }

  console.log(
    `[prerender-seo] Berhasil menghasilkan ${routePaths.length} halaman HTML statis & menyinkronkan public/sitemap.xml.`
  );
}

writePrerenderOutput();
