import { getJakartaDateString } from './deviceInfo.ts';

export type VisitorKind = 'user' | 'guest';

export type VisitorClassification =
  | 'human_user'
  | 'human_guest'
  | 'suspected_bot'
  | 'bot';

export const VISITOR_CLASSIFICATION_BADGES: Record<
  VisitorClassification,
  { label: string; badgeClass: string; borderClass: string }
> = {
  human_user: {
    label: 'User Asli',
    badgeClass: 'bg-[#E9E3FF] text-[#422AFB]',
    borderClass: 'border-l-[#422AFB]',
  },
  human_guest: {
    label: 'Guest Asli',
    badgeClass: 'bg-[#E6FAF5] text-[#01B574]',
    borderClass: 'border-l-[#01B574]',
  },
  suspected_bot: {
    label: 'Pasif / Suspek',
    badgeClass: 'bg-[#FFF6DA] text-[#B7791F]',
    borderClass: 'border-l-[#FFB547]',
  },
  bot: {
    label: 'Bot / Crawler',
    badgeClass: 'bg-[#FEEFEE] text-[#EE5D50]',
    borderClass: 'border-l-[#EE5D50]',
  },
};

export type VisitorFilterMode = 'all' | 'humans' | 'users' | 'guests' | 'bots';

export interface VisitorSessionRow {
  id: string;
  session_id: string;
  visit_date: string;
  visitor_kind: VisitorKind;
  classification: VisitorClassification;
  is_bot: boolean;
  is_human_verified: boolean;
  bot_score: number;
  detection_reason: string;
  user_id?: string | null;
  user_email?: string;
  ip_address: string;
  fingerprint: string;
  country?: string;
  city?: string;
  last_path: string;
  visited_paths: string[];
  page_views: number;
  interaction_events: number;
  active_seconds: number;
  device_model?: string;
  device_os?: string;
  device_browser?: string;
  device_type?: string;
  user_agent?: string;
  referrer?: string;
  first_seen_at: string;
  last_seen_at: string;
}

export interface BotUaDetectionResult {
  matched: boolean;
  botName: string;
  isPreviewBot: boolean;
  score: number;
}

export interface TelemetrySignalInput {
  isAuthenticated: boolean;
  userAgent: string;
  acceptLanguage?: string;
  webdriver?: boolean;
  headlessSignals?: number;
  interactionEvents?: number;
  activeSeconds?: number;
  burstRequestsPerMinute?: number;
  isPreviewEndpoint?: boolean;
}

export interface VisitorClassificationResult {
  visitorKind: VisitorKind;
  classification: VisitorClassification;
  isBot: boolean;
  isHumanVerified: boolean;
  botScore: number;
  reason: string;
}

export interface VisitorMetricsSummary {
  totalSessions: number;
  humanTotal: number;
  humanUsers: number;
  humanGuests: number;
  botTotal: number;
  confirmedBots: number;
  suspectedBots: number;
  totalPageViews: number;
  humanRatePct: number;
  topPaths: Array<{ path: string; sessions: number; humanSessions: number; botSessions: number }>;
}

export interface VisitorDailyPoint {
  dateKey: string;
  label: string;
  humanUsers: number;
  humanGuests: number;
  bots: number;
  total: number;
  pageViews: number;
}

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

/**
 * Memeriksa string User-Agent terhadap daftar crawler, link preview bot, dan klien otomasi.
 */
export function detectBotUserAgent(userAgent: string): BotUaDetectionResult {
  const ua = (userAgent || '').trim();
  if (!ua) {
    return {
      matched: true,
      botName: 'Empty User-Agent',
      isPreviewBot: false,
      score: 65,
    };
  }

  for (const [pattern, name] of PREVIEW_BOT_PATTERNS) {
    if (pattern.test(ua)) {
      return {
        matched: true,
        botName: name,
        isPreviewBot: true,
        score: 95,
      };
    }
  }

  for (const [pattern, name] of CRAWLER_BOT_PATTERNS) {
    if (pattern.test(ua)) {
      return {
        matched: true,
        botName: name,
        isPreviewBot: false,
        score: 90,
      };
    }
  }

  return {
    matched: false,
    botName: '',
    isPreviewBot: false,
    score: 0,
  };
}

/**
 * Mengklasifikasikan pengunjung sebagai human_user, human_guest, suspected_bot, atau bot
 * menggunakan sinyal HTTP, otomasi browser, interaksi manusia, dan frekuensi burst.
 */
export function classifyVisitorSignals(input: TelemetrySignalInput): VisitorClassificationResult {
  const visitorKind: VisitorKind = input.isAuthenticated ? 'user' : 'guest';
  const interactions = Math.max(0, Math.floor(input.interactionEvents ?? 0));
  const activeSeconds = Math.max(0, Math.floor(input.activeSeconds ?? 0));
  const burstCount = Math.max(0, Math.floor(input.burstRequestsPerMinute ?? 0));
  const headlessSignals = Math.max(0, Math.floor(input.headlessSignals ?? 0));

  const reasons: string[] = [];
  let score = 0;

  if (input.isPreviewEndpoint) {
    score = Math.max(score, 95);
    reasons.push('Link Preview Bot');
  }

  const uaResult = detectBotUserAgent(input.userAgent);
  if (uaResult.matched) {
    score += uaResult.score;
    reasons.push(uaResult.isPreviewBot ? `Preview: ${uaResult.botName}` : `Bot UA: ${uaResult.botName}`);
  }

  if (input.webdriver) {
    score += 75;
    reasons.push('navigator.webdriver');
  }

  if (headlessSignals > 0) {
    score += Math.min(50, headlessSignals * 25);
    reasons.push('Headless Env');
  }

  if (input.acceptLanguage !== undefined && input.acceptLanguage.trim() === '' && !input.isAuthenticated) {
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
  if (!hasHumanProof && !input.isAuthenticated) {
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

  if (clampedScore >= 25 || (!hasHumanProof && !input.isAuthenticated)) {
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
    classification: input.isAuthenticated ? 'human_user' : 'human_guest',
    isBot: false,
    isHumanVerified: hasHumanProof || input.isAuthenticated,
    botScore: clampedScore,
    reason: hasHumanProof
      ? `Terverifikasi Interaksi (${interactions} evt)`
      : 'Sesi Akun Terverifikasi',
  };
}

/**
 * Menentukan apakah satu baris visitor lolos filter kategori & kueri pencarian di Admin Dashboard.
 */
export function matchesVisitorFilter(
  row: VisitorSessionRow,
  filter: VisitorFilterMode,
  searchQuery = ''
): boolean {
  if (filter === 'humans' && row.classification !== 'human_user' && row.classification !== 'human_guest') {
    return false;
  }
  if (filter === 'users' && row.classification !== 'human_user') {
    return false;
  }
  if (filter === 'guests' && row.classification !== 'human_guest') {
    return false;
  }
  if (filter === 'bots' && row.classification !== 'bot' && row.classification !== 'suspected_bot') {
    return false;
  }

  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;

  return (
    (row.user_email || '').toLowerCase().includes(q) ||
    row.ip_address.toLowerCase().includes(q) ||
    row.fingerprint.toLowerCase().includes(q) ||
    row.last_path.toLowerCase().includes(q) ||
    (row.detection_reason || '').toLowerCase().includes(q) ||
    (row.country || '').toLowerCase().includes(q) ||
    (row.city || '').toLowerCase().includes(q) ||
    (row.device_model || '').toLowerCase().includes(q) ||
    (row.device_os || '').toLowerCase().includes(q) ||
    (row.device_browser || '').toLowerCase().includes(q)
  );
}

/**
 * Menghitung ringkasan metrik KPI visitor & halaman terpopuler dengan pemisahan Manusia Asli vs Bot.
 */
export function computeVisitorMetrics(rows: VisitorSessionRow[]): VisitorMetricsSummary {
  let humanUsers = 0;
  let humanGuests = 0;
  let confirmedBots = 0;
  let suspectedBots = 0;
  let totalPageViews = 0;

  const pathMap = new Map<string, { sessions: number; humanSessions: number; botSessions: number }>();

  for (const row of rows) {
    totalPageViews += Math.max(0, row.page_views || 0);
    const isHuman = row.classification === 'human_user' || row.classification === 'human_guest';

    if (row.classification === 'human_user') humanUsers += 1;
    else if (row.classification === 'human_guest') humanGuests += 1;
    else if (row.classification === 'bot') confirmedBots += 1;
    else suspectedBots += 1;

    const p = row.last_path || '/';
    const bucket = pathMap.get(p) ?? { sessions: 0, humanSessions: 0, botSessions: 0 };
    bucket.sessions += 1;
    if (isHuman) bucket.humanSessions += 1;
    else bucket.botSessions += 1;
    pathMap.set(p, bucket);
  }

  const totalSessions = rows.length;
  const humanTotal = humanUsers + humanGuests;
  const botTotal = confirmedBots + suspectedBots;
  const humanRatePct = totalSessions > 0 ? Math.round((humanTotal / totalSessions) * 100) : 0;

  const topPaths = Array.from(pathMap.entries())
    .map(([path, stats]) => ({ path, ...stats }))
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 6);

  return {
    totalSessions,
    humanTotal,
    humanUsers,
    humanGuests,
    botTotal,
    confirmedBots,
    suspectedBots,
    totalPageViews,
    humanRatePct,
    topPaths,
  };
}

/**
 * Mengelompokkan data sesi visitor menjadi deret harian WIB untuk chart 7 hari di Main Dashboard.
 */
export function computeVisitorDailySeries(
  rows: VisitorSessionRow[],
  days = 7,
  now = new Date()
): VisitorDailyPoint[] {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
  });

  const series: VisitorDailyPoint[] = [];
  const byDate = new Map<string, VisitorDailyPoint>();

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const dateKey = getJakartaDateString(d);
    const point: VisitorDailyPoint = {
      dateKey,
      label: formatter.format(d).replace('.', ''),
      humanUsers: 0,
      humanGuests: 0,
      bots: 0,
      total: 0,
      pageViews: 0,
    };
    series.push(point);
    byDate.set(dateKey, point);
  }

  for (const row of rows) {
    const key = row.visit_date || (row.last_seen_at ? getJakartaDateString(new Date(row.last_seen_at)) : '');
    const target = byDate.get(key);
    if (!target) continue;

    target.total += 1;
    target.pageViews += Math.max(0, row.page_views || 0);
    if (row.classification === 'human_user') target.humanUsers += 1;
    else if (row.classification === 'human_guest') target.humanGuests += 1;
    else target.bots += 1;
  }

  return series;
}
