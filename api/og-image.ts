import { createSupabaseAdmin } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  isAllowedPublicQrDomain,
  isAllowedSupabaseStorageImageUrl,
  isValidQrShortCodeQuery,
} from './_security.js';

const NOT_FOUND_HEADERS = {
  'Cache-Control': 'public, max-age=120, s-maxage=300',
  'X-Content-Type-Options': 'nosniff',
};

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim().toLowerCase();
  const domain = (url.searchParams.get('domain') || 'narainstitute.net').trim().toLowerCase();

  if (!slug || !isValidQrShortCodeQuery(slug) || !isAllowedPublicQrDomain(domain)) {
    return new Response('Not Found', { status: 404, headers: NOT_FOUND_HEADERS });
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return new Response('Server not configured', { status: 500 });
  }

  const rl = await checkDistributedRateLimit({
    namespace: 'og_image',
    key: getTrustedClientIp(request),
    max: 120,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!rl.allowed) {
    return new Response('Too Many Requests', {
      status: 429,
      headers: {
        'Retry-After': String(rl.retryAfterSeconds),
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // Pencocokan eksak + blokir QR yang dikunci kata sandi agar foto tidak bocor ke publik
  const { data: row } = await supabaseAdmin
    .from('qr_codes')
    .select('content_data')
    .eq('short_code', slug)
    .eq('public_domain', domain)
    .eq('is_active', true)
    .is('password_hash', null)
    .limit(1)
    .maybeSingle();

  const content = (row?.content_data || {}) as Record<string, unknown>;
  const candidates = [
    content.avatarDataUrl,
    content.bannerDataUrl,
    content.coverDataUrl,
    content.splashDataUrl,
  ];

  for (const raw of candidates) {
    if (typeof raw !== 'string' || !raw.trim()) continue;
    const val = raw.trim();

    // Hanya izinkan redirect ke bucket Supabase Storage proyek ini (menutup Open Redirect)
    if (val.startsWith('https://') || val.startsWith('http://')) {
      if (isAllowedSupabaseStorageImageUrl(val)) {
        return Response.redirect(val, 302);
      }
      continue;
    }

    const match = val.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i);
    if (match && match[2].length <= 96_000) {
      const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      return new Response(buffer, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        },
      });
    }
  }

  return new Response('No image', { status: 404, headers: NOT_FOUND_HEADERS });
}
