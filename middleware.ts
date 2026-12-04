export const config = {
  matcher: [
    '/((?!assets/|fonts/|json/|favicon\\.png|robots\\.txt|sitemap\\.xml|ads\\.txt|googlec8a3d6d3badb496b\\.html).*)',
  ],
};

// Bot pratinjau tautan sosial yang SAH (tetap dilayani lewat /api/og-preview)
// Catatan: gunakan `Line\/` agar tidak salah mendeteksi kata umum yang mengandung "line"
const SOCIAL_PREVIEW_BOT_REGEX =
  /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|line\/|applebot|pinterest|embedly|skypeuripreview|viber/i;

// Mesin pencari resmi yang SAH
const GOOD_SEARCH_BOT_REGEX =
  /googlebot|google-inspectiontool|googleother|storebot-google|bingbot|duckduckbot|yandexbot|applebot|adsbot-google|mediapartners-google/i;

// Scraper jahat, AI scraper agresif, scanner kerentanan, & headless automation
const HOSTILE_BOT_UA_REGEX =
  /bytespider|ccbot|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-web|anthropic-ai|perplexitybot|amazonbot|semrushbot|ahrefsbot|mj12bot|dotbot|dataforseobot|headlesschrome|phantomjs|playwright|puppeteer|selenium|sqlmap|nikto|nmap|masscan|zgrab|acunetix|nessus|python-requests|scrapy|curl\/|wget\/|go-http-client|libwww-perl/i;

// Rute jebakan bot (honeypot trap) yang tidak pernah diakses pengguna normal
const HONEYPOT_TRAP_PATHS = [
  '/wp-login.php',
  '/wp-admin',
  '/wp-content',
  '/wp-includes',
  '/xmlrpc.php',
  '/.env',
  '/.git',
  '/phpmyadmin',
  '/pma',
  '/admin.php',
  '/config.php',
  '/cgi-bin',
  '/boaform',
  '/robots-trap',
  '/api/v1/debug-trap',
];

function getEnv(name: string): string {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return (proc?.env?.[name] || '').trim();
}

function getEdgeClientIp(request: Request): string {
  const vercelFwd = request.headers.get('x-vercel-forwarded-for')?.trim();
  if (vercelFwd) {
    const parts = vercelFwd.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const fwd = request.headers.get('x-forwarded-for')?.trim();
  if (fwd) {
    const parts = fwd.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return '';
}

function isHoneypotTrapPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return HONEYPOT_TRAP_PATHS.some(
    (trap) => lower === trap || lower.startsWith(`${trap}/`)
  );
}

function getRedisRestConfig(): { url: string; token: string } {
  const url = (
    getEnv('UPSTASH_REDIS_REST_URL') ||
    getEnv('KV_REST_API_URL') ||
    getEnv('STORAGE_REST_API_URL')
  ).replace(/\/+$/, '');
  const token =
    getEnv('UPSTASH_REDIS_REST_TOKEN') ||
    getEnv('KV_REST_API_TOKEN') ||
    getEnv('STORAGE_REST_API_TOKEN');
  return { url, token };
}

async function banIpInUpstash(ip: string, ttlSeconds = 3600): Promise<void> {
  const { url, token } = getRedisRestConfig();
  if (!url || !token || !ip) return;

  try {
    const key = `ban:trap:${ip.replace(/[^a-z0-9:._-]/gi, '').slice(0, 80)}`;
    await fetch(`${url}/set/${encodeURIComponent(key)}/1/EX/${ttlSeconds}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    // Abaikan error network edge
  }
}

async function isIpBannedInUpstash(ip: string): Promise<boolean> {
  const { url, token } = getRedisRestConfig();
  if (!url || !token || !ip) return false;

  try {
    const key = `ban:trap:${ip.replace(/[^a-z0-9:._-]/gi, '').slice(0, 80)}`;
    const res = await fetch(`${url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(1200),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { result?: string | null };
    return data?.result === '1';
  } catch {
    return false;
  }
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const ua = request.headers.get('user-agent') || '';
  const clientIp = getEdgeClientIp(request);

  // 1. Endpoint jebakan bot (Honeypot Bot-Trap): catat & blokir IP 1 jam di Upstash
  if (isHoneypotTrapPath(pathname)) {
    await banIpInUpstash(clientIp, 3600);
    return new Response('Forbidden', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // 2. Cek daftar blokir IP yang sebelumnya menyentuh rute jebakan (bila Upstash aktif)
  if (clientIp && (await isIpBannedInUpstash(clientIp))) {
    return new Response('Access temporarily restricted.', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // 3. Blokir aktif scraper jahat, scanner kerentanan, & headless bot
  // Kecualikan webhook server-to-server partner (/api/partner-qr-delete) yang memakai HMAC
  const isServerWebhookRoute = pathname === '/api/partner-qr-delete';
  if (
    !isServerWebhookRoute &&
    ua &&
    HOSTILE_BOT_UA_REGEX.test(ua) &&
    !SOCIAL_PREVIEW_BOT_REGEX.test(ua) &&
    !GOOD_SEARCH_BOT_REGEX.test(ua)
  ) {
    return new Response('Automated scraping is not permitted.', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // 4. Rewrite crawler mesin pencari & bot pratinjau media sosial untuk rute /panduan dan /panduan/:slug ke SSR SEO
  const isPanduanRoute = pathname === '/panduan' || pathname.startsWith('/panduan/');
  if (isPanduanRoute && (GOOD_SEARCH_BOT_REGEX.test(ua) || SOCIAL_PREVIEW_BOT_REGEX.test(ua))) {
    const rewriteUrl = new URL('/api/og-preview', url.origin);
    rewriteUrl.searchParams.set('__kind', 'panduan-seo');
    if (pathname.startsWith('/panduan/')) {
      const slug = pathname.slice('/panduan/'.length).split('/')[0];
      if (slug) {
        rewriteUrl.searchParams.set('slug', slug);
      }
    }
    return new Response(null, {
      headers: {
        'x-middleware-rewrite': rewriteUrl.toString(),
      },
    });
  }

  // 5. Rewrite bot pratinjau media sosial yang sah ke /api/og-preview untuk / dan /q/:slug
  const isOgCandidate = pathname === '/' || pathname.startsWith('/q/');
  if (isOgCandidate && SOCIAL_PREVIEW_BOT_REGEX.test(ua)) {
    const rewriteUrl = new URL('/api/og-preview', url.origin);

    if (pathname.startsWith('/q/')) {
      const slug = pathname.slice(3).split('/')[0];
      if (slug) {
        rewriteUrl.searchParams.set('slug', slug);
      }
    }

    return new Response(null, {
      headers: {
        'x-middleware-rewrite': rewriteUrl.toString(),
      },
    });
  }

  return undefined;
}
