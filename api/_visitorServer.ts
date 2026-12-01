import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ServerRequestMeta {
  ip: string;
  country: string;
  city: string;
  userAgent: string;
  acceptLanguage: string;
}

const BURST_WINDOW_MS = 60_000;
const serverIpHits = new Map<string, number[]>();

const PREVIEW_BOT_PATTERNS: Array<[RegExp, string]> = [
  [/WhatsApp/i, 'WhatsApp Preview'],
  [/facebookexternalhit|Facebot/i, 'Meta / Facebook Preview'],
  [/TelegramBot/i, 'Telegram Preview'],
  [/Twitterbot/i, 'X / Twitter Preview'],
  [/LinkedInBot/i, 'LinkedIn Preview'],
  [/Slackbot/i, 'Slack Preview'],
  [/Discordbot/i, 'Discord Preview'],
  [/Pinterest/i, 'Pinterest Preview'],
  [/Embedly|SkypeUriPreview|Viber/i, 'Link Preview Bot'],
];

const CRAWLER_BOT_PATTERNS: Array<[RegExp, string]> = [
  [/Googlebot|Google-InspectionTool|Storebot-Google/i, 'Googlebot'],
  [/Bingbot|msnbot|bingpreview/i, 'Bingbot'],
  [/Applebot/i, 'Applebot'],
  [/DuckDuckBot/i, 'DuckDuckBot'],
  [/YandexBot|YandexMobileBot/i, 'YandexBot'],
  [/Baiduspider|Sogou|Exabot/i, 'Search Spider'],
  [/GPTBot|ChatGPT-User|OAI-SearchBot/i, 'OpenAI Bot'],
  [/ClaudeBot|Claude-Web|anthropic-ai/i, 'Anthropic Bot'],
  [/PerplexityBot/i, 'PerplexityBot'],
  [/Bytespider|Amazonbot|CCBot|SemrushBot|AhrefsBot|MJ12bot|DotBot|DataForSeoBot/i, 'SEO / AI Scraper'],
  [/HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium/i, 'Headless Browser'],
  [/Lighthouse|GTmetrix|PageSpeed|Pingdom|UptimeRobot|Better Stack/i, 'Monitoring / Audit Bot'],
  [/curl\/|wget\/|python-requests|aiohttp|httpx|Go-http-client|Java\/|okhttp|node-fetch|undici|axios\/|PostmanRuntime/i, 'Automated HTTP Client'],
  [/bot\b|crawler|spider|scraper/i, 'Generic Crawler'],
];

export function extractServerRequestMeta(request: Request): ServerRequestMeta {
  const rawForwarded = request.headers.get('x-forwarded-for') || '';
  const firstForwarded = rawForwarded.split(',')[0]?.trim();
  const realIp =
    firstForwarded ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('cf-connecting-ip')?.trim() ||
    'unknown';

  const rawCity = request.headers.get('x-vercel-ip-city') || '';
  let decodedCity = '';
  if (rawCity) {
    try {
      decodedCity = decodeURIComponent(rawCity).trim();
    } catch {
      decodedCity = rawCity.trim();
    }
  }

  return {
    ip: realIp.slice(0, 80),
    country: (request.headers.get('x-vercel-ip-country') || '').trim().slice(0, 16),
    city: decodedCity.slice(0, 80),
    userAgent: (request.headers.get('user-agent') || '').trim().slice(0, 320),
    acceptLanguage: (request.headers.get('accept-language') || '').trim(),
  };
}

export function recordAndCountIpBurst(ip: string): number {
  const key = ip || 'unknown';
  const now = Date.now();
  const recent = (serverIpHits.get(key) || []).filter((ts) => now - ts < BURST_WINDOW_MS);
  recent.push(now);
  serverIpHits.set(key, recent);
  if (serverIpHits.size > 4000) {
    const firstKey = serverIpHits.keys().next().value;
    if (firstKey) serverIpHits.delete(firstKey);
  }
  return recent.length;
}

export function evaluateServerBotSignals(params: {
  isAuthenticated: boolean;
  userAgent: string;
  acceptLanguage: string;
  webdriver?: boolean;
  headlessSignals?: number;
  interactionEvents?: number;
  activeSeconds?: number;
  burstCount?: number;
  isPreviewEndpoint?: boolean;
}): {
  visitorKind: 'user' | 'guest';
  classification: 'human_user' | 'human_guest' | 'suspected_bot' | 'bot';
  isBot: boolean;
  isHumanVerified: boolean;
  botScore: number;
  reason: string;
} {
  const visitorKind = params.isAuthenticated ? 'user' : 'guest';
  const interactions = Math.max(0, Math.floor(params.interactionEvents ?? 0));
  const activeSeconds = Math.max(0, Math.floor(params.activeSeconds ?? 0));
  const burstCount = Math.max(0, Math.floor(params.burstCount ?? 0));
  const headlessSignals = Math.max(0, Math.floor(params.headlessSignals ?? 0));

  let score = 0;
  const reasons: string[] = [];

  if (params.isPreviewEndpoint) {
    score = 95;
    reasons.push('Link Preview Bot');
  }

  const ua = (params.userAgent || '').trim();
  if (!ua) {
    score += 65;
    reasons.push('Empty User-Agent');
  } else {
    let matchedPreview = false;
    for (const [pattern, name] of PREVIEW_BOT_PATTERNS) {
      if (pattern.test(ua)) {
        score += 95;
        reasons.push(`Preview: ${name}`);
        matchedPreview = true;
        break;
      }
    }
    if (!matchedPreview) {
      for (const [pattern, name] of CRAWLER_BOT_PATTERNS) {
        if (pattern.test(ua)) {
          score += 90;
          reasons.push(`Bot UA: ${name}`);
          break;
        }
      }
    }
  }

  if (params.webdriver) {
    score += 75;
    reasons.push('navigator.webdriver');
  }

  if (headlessSignals > 0) {
    score += Math.min(50, headlessSignals * 25);
    reasons.push('Headless Env');
  }

  if (!params.acceptLanguage && !params.isAuthenticated) {
    score += 25;
    reasons.push('Tanpa Accept-Language');
  }

  if (burstCount >= 25) {
    score += 45;
    reasons.push(`Burst ${burstCount}/mnt`);
  } else if (burstCount >= 12) {
    score += 20;
    reasons.push(`Trafik cepat ${burstCount}/mnt`);
  }

  const hasHumanProof = interactions >= 1 || activeSeconds >= 3;
  if (!hasHumanProof && !params.isAuthenticated) {
    score += 30;
  } else if (hasHumanProof && score < 60) {
    score = Math.max(0, score - 25);
  }

  const clampedScore = Math.max(0, Math.min(100, score));

  if (clampedScore >= 60) {
    return {
      visitorKind,
      classification: 'bot',
      isBot: true,
      isHumanVerified: false,
      botScore: clampedScore,
      reason: reasons.slice(0, 2).join(' · ') || 'Pola Bot Terdeteksi',
    };
  }

  if (clampedScore >= 25 || (!hasHumanProof && !params.isAuthenticated)) {
    return {
      visitorKind,
      classification: 'suspected_bot',
      isBot: false,
      isHumanVerified: false,
      botScore: clampedScore,
      reason: reasons[0] || 'Belum ada interaksi manusia',
    };
  }

  return {
    visitorKind,
    classification: params.isAuthenticated ? 'human_user' : 'human_guest',
    isBot: false,
    isHumanVerified: hasHumanProof || params.isAuthenticated,
    botScore: clampedScore,
    reason: hasHumanProof
      ? `Terverifikasi Interaksi (${interactions} evt)`
      : 'Sesi Akun Terverifikasi',
  };
}

export function buildBotSessionId(ip: string, userAgent: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${ip}::${userAgent}`)
    .digest('hex')
    .slice(0, 20);
  return `bot_${hash}`;
}

export async function logPreviewBotVisit(
  supabaseAdmin: SupabaseClient,
  request: Request,
  path: string
): Promise<void> {
  try {
    const meta = extractServerRequestMeta(request);
    const evalResult = evaluateServerBotSignals({
      isAuthenticated: false,
      userAgent: meta.userAgent,
      acceptLanguage: meta.acceptLanguage,
      isPreviewEndpoint: true,
    });

    await supabaseAdmin.rpc('track_visitor_session', {
      p_session_id: buildBotSessionId(meta.ip, meta.userAgent),
      p_event_type: 'bot_hit',
      p_classification: 'bot',
      p_is_bot: true,
      p_is_human_verified: false,
      p_bot_score: evalResult.botScore,
      p_detection_reason: evalResult.reason,
      p_user_id: null,
      p_user_email: '',
      p_ip_address: meta.ip,
      p_fingerprint: '',
      p_country: meta.country,
      p_city: meta.city,
      p_path: path || '/',
      p_referrer: '',
      p_interaction_events: 0,
      p_active_seconds: 0,
      p_device_model: 'Crawler / Preview Bot',
      p_device_os: '',
      p_device_browser: '',
      p_device_type: 'desktop',
      p_user_agent: meta.userAgent,
      p_visitor_kind: 'guest',
    });
  } catch {
    // Abaikan kegagalan telemetry agar respons OG preview tidak terganggu
  }
}
