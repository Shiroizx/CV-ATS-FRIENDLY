import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  buildDynamicPanduanIndexSemanticHtml,
  buildDynamicPanduanSemanticHtml,
  buildGuideSeoMeta,
  buildSitemapXml,
  escapeHtmlText,
  getSeoMetaForPath,
} from '../src/lib/seoCore.js';
import { selectPublicGuidesFromRpcResult } from './_guideMapper.js';
import { createSupabaseAdmin } from './_partnerAuth.js';

async function loadPublicGuidesWithFallback() {
  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) return CAREER_GUIDES;

  try {
    const { data, error } = await supabaseAdmin.rpc('get_public_career_guides');
    if (!error && data) {
      return selectPublicGuidesFromRpcResult(data, CAREER_GUIDES);
    }
  } catch {
    // Fallback ke built-in saat database sementara tidak merespons
  }
  return CAREER_GUIDES;
}

export async function handleSitemapGet(): Promise<Response> {
  const guides = await loadPublicGuidesWithFallback();
  const xml = buildSitemapXml(guides);

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function renderFullSeoDocument(params: {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: string;
  ogType: string;
  ogImage: string;
  jsonLd: Array<Record<string, unknown>>;
  bodyHtml: string;
}): string {
  const jsonLdScripts = params.jsonLd
    .map(
      (schema) =>
        `  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n');

  const isGuideCoverImage = params.ogImage && params.ogImage !== DEFAULT_OG_IMAGE;

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(params.title)}</title>
  <meta name="description" content="${escapeHtmlText(params.description)}" />
  <meta name="keywords" content="${escapeHtmlText(params.keywords.join(', '))}" />
  <meta name="robots" content="${escapeHtmlText(params.robots)}" />
  <link rel="canonical" href="${escapeHtmlText(params.canonicalUrl)}" />
  <meta property="og:type" content="${escapeHtmlText(params.ogType)}" />
  <meta property="og:site_name" content="${escapeHtmlText(SITE_NAME)}" />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:title" content="${escapeHtmlText(params.title)}" />
  <meta property="og:description" content="${escapeHtmlText(params.description)}" />
  <meta property="og:url" content="${escapeHtmlText(params.canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtmlText(params.ogImage)}" />
  ${isGuideCoverImage ? '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="750" />' : '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />'}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtmlText(params.title)}" />
  <meta name="twitter:description" content="${escapeHtmlText(params.description)}" />
  <meta name="twitter:image" content="${escapeHtmlText(params.ogImage)}" />
${jsonLdScripts}
</head>
<body>
  <main id="root">${params.bodyHtml}</main>
</body>
</html>`;
}

export async function handlePanduanSeoGet(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim().toLowerCase();
  const guides = await loadPublicGuidesWithFallback();

  if (!slug) {
    const indexMeta = getSeoMetaForPath('/panduan');
    const html = renderFullSeoDocument({
      title: indexMeta.title,
      description: indexMeta.description,
      keywords: indexMeta.keywords,
      canonicalUrl: indexMeta.canonicalUrl,
      robots: indexMeta.robots,
      ogType: indexMeta.ogType,
      ogImage: indexMeta.ogImage,
      jsonLd: indexMeta.jsonLd,
      bodyHtml: buildDynamicPanduanIndexSemanticHtml(guides),
    });

    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=180, s-maxage=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const matchedGuide = guides.find((g) => g.slug === slug);
  if (!matchedGuide) {
    const notFoundMeta = getSeoMetaForPath(`/panduan/${slug}`);
    const html = renderFullSeoDocument({
      title: notFoundMeta.title,
      description: notFoundMeta.description,
      keywords: notFoundMeta.keywords,
      canonicalUrl: notFoundMeta.canonicalUrl,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: [],
      bodyHtml: `<div style="max-width:720px;margin:40px auto;font-family:system-ui,sans-serif"><h1>Panduan Tidak Ditemukan</h1><p>Panduan yang Anda cari belum diterbitkan atau sudah dihapus. Lihat daftar lengkap di <a href="/panduan">Panduan Karier FreeBuild CV</a>.</p></div>`,
    });

    return new Response(html, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=120',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const guideMeta = buildGuideSeoMeta(matchedGuide);
  const html = renderFullSeoDocument({
    title: guideMeta.title,
    description: guideMeta.description,
    keywords: guideMeta.keywords,
    canonicalUrl: guideMeta.canonicalUrl,
    robots: guideMeta.robots,
    ogType: guideMeta.ogType,
    ogImage: guideMeta.ogImage,
    jsonLd: guideMeta.jsonLd,
    bodyHtml: buildDynamicPanduanSemanticHtml(matchedGuide),
  });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=180, s-maxage=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
