import { handlePanduanSeoGet, handleSitemapGet } from './_panduanPublicHandlers.js';
import { createSupabaseAdmin } from './_partnerAuth.js';
import { extractQRContentSummary } from './_qrContentMapper.js';
import {
  checkDistributedRateLimit,
  escapeHtml,
  getTrustedClientIp,
  isStrictSubdomainSlug,
  isValidQrShortCodeQuery,
} from './_security.js';
import { logPreviewBotVisit } from './_visitorServer.js';

const ROOT_DOMAINS = ['narainstitute.net', 'freebuildcv.tech'];
const RESERVED_HOSTS = new Set(['www', 'api', 'app', 'admin', 'mail', 'cpanel']);

function parseSubdomainTarget(host: string): { slug: string; domain: string } | null {
  const cleanHost = host.trim().toLowerCase().replace(/:\d+$/, '');
  for (const root of ROOT_DOMAINS) {
    const suffix = `.${root}`;
    if (cleanHost.endsWith(suffix)) {
      const sub = cleanHost.slice(0, -suffix.length);
      if (sub && isStrictSubdomainSlug(sub) && !RESERVED_HOSTS.has(sub)) {
        return { slug: sub, domain: root };
      }
    }
  }
  return null;
}

function buildHtml(meta: {
  title: string;
  description: string;
  url: string;
  imageUrl?: string;
  siteName: string;
  type: string;
}): string {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  const u = escapeHtml(meta.url);
  const s = escapeHtml(meta.siteName);
  const imgTag = meta.imageUrl
    ? `
  <meta property="og:image" content="${escapeHtml(meta.imageUrl)}" />
  <meta property="og:image:width" content="600" />
  <meta property="og:image:height" content="600" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${escapeHtml(meta.imageUrl)}" />`
    : `
  <meta name="twitter:card" content="summary" />`;

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${t}</title>
  <meta name="description" content="${d}" />
  <meta property="og:type" content="${escapeHtml(meta.type)}" />
  <meta property="og:site_name" content="${s}" />
  <meta property="og:title" content="${t}" />
  <meta property="og:description" content="${d}" />
  <meta property="og:url" content="${u}" />${imgTag}
  <meta name="twitter:title" content="${t}" />
  <meta name="twitter:description" content="${d}" />
  <link rel="canonical" href="${u}" />
</head>
<body>
  <h1>${t}</h1>
  <p>${d}</p>
</body>
</html>`;
}

export async function GET(request: Request): Promise<Response> {
  const reqUrl = new URL(request.url);
  const __kind = reqUrl.searchParams.get('__kind');
  if (__kind === 'sitemap') {
    return handleSitemapGet();
  }
  if (__kind === 'panduan-seo') {
    return handlePanduanSeoGet(request);
  }
  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    reqUrl.host;

  const querySlug = (reqUrl.searchParams.get('slug') || '').trim().toLowerCase();
  const hostTarget = parseSubdomainTarget(rawHost);

  const slug = hostTarget?.slug || querySlug;
  const domain = hostTarget?.domain || 'freebuildcv.tech';

  const supabaseAdmin = createSupabaseAdmin();

  // Jika bukan subdomain QR / /q/:slug (mis. www.freebuildcv.tech), tampilkan OG default FreeBuild CV
  if (!slug) {
    const html = buildHtml({
      title: 'FreeBuild CV - Buat CV ATS-Friendly Gratis',
      description:
        'CV Builder gratis dengan template ATS-friendly. Buat CV profesional dalam hitungan menit, tanpa perlu registrasi. Download langsung dalam PDF!',
      url: 'https://www.freebuildcv.tech',
      imageUrl: 'https://www.freebuildcv.tech/assets/og-image.png',
      siteName: 'FreeBuild CV',
      type: 'website',
    });
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Validasi format slug sebelum menyentuh database (mencegah wildcard ILIKE & spam slug aneh)
  if (!isValidQrShortCodeQuery(slug)) {
    const invalidHtml = buildHtml({
      title: 'Tautan Tidak Valid — FreeBuild CV',
      description: 'Tautan yang Anda buka tidak valid atau tidak tersedia.',
      url: 'https://www.freebuildcv.tech',
      siteName: 'FreeBuild CV',
      type: 'website',
    });
    return new Response(invalidHtml, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=120, s-maxage=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const canonicalUrl = hostTarget
    ? `https://${slug}.${domain}`
    : `https://www.freebuildcv.tech/q/${encodeURIComponent(slug)}`;

  if (!supabaseAdmin) {
    const fallbackHtml = buildHtml({
      title: `${slug} — Kartu Nama Digital`,
      description: `Buka kartu nama digital resmi di ${canonicalUrl}`,
      url: canonicalUrl,
      siteName: domain === 'narainstitute.net' ? 'Nara Institute' : 'FreeBuild CV',
      type: 'profile',
    });
    return new Response(fallbackHtml, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const clientIp = getTrustedClientIp(request);
  const previewRate = await checkDistributedRateLimit({
    namespace: 'og_preview',
    key: clientIp,
    max: 60,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!previewRate.allowed) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: {
        'Retry-After': String(previewRate.retryAfterSeconds),
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const query = supabaseAdmin
    .from('qr_codes')
    .select('id, title, qr_type, short_code, public_domain, content_data, password_hash, is_active, updated_at')
    .eq('short_code', slug)
    .eq('is_active', true);

  if (hostTarget) {
    query.eq('public_domain', domain);
  }

  const { data: row } = await query.limit(1).maybeSingle();

  if (!row) {
    const notFoundHtml = buildHtml({
      title: 'Kartu Nama Digital Tidak Ditemukan',
      description: `Tautan ${canonicalUrl} tidak aktif atau sudah dihapus.`,
      url: canonicalUrl,
      siteName: domain === 'narainstitute.net' ? 'Nara Institute' : 'FreeBuild CV',
      type: 'website',
    });
    return new Response(notFoundHtml, {
      status: 404,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=120, s-maxage=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Catat kunjungan preview bot hanya pada QR yang valid & tidak melebihi batas burst
  if (previewRate.remaining > 30) {
    const loggedPath = hostTarget ? `/q/${slug}.${domain}` : `/q/${slug}`;
    void logPreviewBotVisit(supabaseAdmin, request, loggedPath);
  }

  // Proteksi privasi: JANGAN bocorkan nama, profesi, bio, alamat, atau foto untuk QR ber-password
  if (row.password_hash) {
    const lockedSiteName =
      (row.public_domain || domain).toLowerCase() === 'narainstitute.net'
        ? 'Nara Institute'
        : 'FreeBuild CV';
    const lockedHtml = buildHtml({
      title: `Konten Terproteksi Kata Sandi — ${lockedSiteName}`,
      description: 'Tautan QR ini dilindungi kata sandi. Buka tautan dan masukkan kata sandi untuk melihat isinya.',
      url: canonicalUrl,
      siteName: lockedSiteName,
      type: 'website',
    });
    return new Response(lockedHtml, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const content = (row.content_data || {}) as Record<string, unknown>;
  const qrDomain = (row.public_domain || domain).toLowerCase();
  const siteName =
    qrDomain === 'narainstitute.net'
      ? (typeof content.company === 'string' && content.company.trim()) || 'Nara Institute'
      : 'FreeBuild CV';

  let ogTitle = row.title || slug;
  let ogDescription = `Buka profil digital di ${canonicalUrl}`;
  let ogType = 'website';

  if (row.qr_type === 'vcard') {
    ogType = 'profile';
    const summary = extractQRContentSummary('vcard', content);
    const fullName =
      (typeof summary.fullName === 'string' && summary.fullName) || row.title || slug;
    const jobTitle = typeof summary.profession === 'string' ? summary.profession : '';
    const company = typeof summary.company === 'string' ? summary.company : '';
    const bio = typeof summary.summary === 'string' ? summary.summary : '';

    const roleParts = [jobTitle, company].filter(Boolean).join(' | ');
    ogTitle = roleParts ? `${fullName} — ${roleParts}` : fullName;
    ogDescription =
      bio ||
      `Kartu Nama Digital resmi ${fullName}${roleParts ? ` (${roleParts})` : ''}. Klik untuk melihat kontak, WhatsApp, email, dan simpan kontak langsung.`;
  } else if (row.qr_type === 'business') {
    const summary = extractQRContentSummary('business', content);
    const companyName =
      (typeof summary.companyName === 'string' && summary.companyName) || row.title || slug;
    const tagline = typeof summary.headline === 'string' ? summary.headline : '';
    const address = typeof summary.address === 'string' ? summary.address : '';
    const bio = typeof summary.summary === 'string' ? summary.summary : '';
    ogTitle = tagline ? `${companyName} — ${tagline}` : companyName;
    ogDescription =
      tagline ||
      bio ||
      address ||
      `Profil bisnis resmi ${companyName}. Lihat jam operasional, kontak, dan lokasi.`;
  }

  const hasPhoto = Boolean(
    (typeof content.avatarDataUrl === 'string' && content.avatarDataUrl.length > 0) ||
      (typeof content.bannerDataUrl === 'string' && content.bannerDataUrl.length > 0) ||
      (typeof content.splashDataUrl === 'string' && content.splashDataUrl.length > 0) ||
      (typeof content.coverDataUrl === 'string' && content.coverDataUrl.length > 0)
  );

  const version = row.updated_at ? String(new Date(row.updated_at).getTime()) : '1';
  const origin = hostTarget ? `https://${slug}.${qrDomain}` : 'https://www.freebuildcv.tech';
  const imageUrl = hasPhoto
    ? `${origin}/api/og-image?slug=${encodeURIComponent(slug)}&domain=${encodeURIComponent(qrDomain)}&v=${version}`
    : undefined;

  const html = buildHtml({
    title: ogTitle,
    description: ogDescription,
    url: canonicalUrl,
    imageUrl,
    siteName,
    type: ogType,
  });

  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
