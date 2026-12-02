import { createSupabaseAdmin, jsonResponse } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  isTrustedRequestOrigin,
  readJsonBodyWithLimit,
} from './_security.js';
import {
  evaluateServerBotSignals,
  extractServerRequestMeta,
  recordAndCountIpBurst,
} from './_visitorServer.js';

interface TrackVisitBody {
  sessionId?: string;
  eventType?: 'pageview' | 'verify_human' | 'heartbeat';
  path?: string;
  referrer?: string;
  fingerprint?: string;
  webdriver?: boolean;
  headlessSignals?: number;
  interactionEvents?: number;
  activeSeconds?: number;
  deviceModel?: string;
  deviceOs?: string;
  deviceBrowser?: string;
  deviceType?: string;
}

export async function POST(request: Request): Promise<Response> {
  // Tolak permintaan lintas-origin tidak sah (anti-CSRF/flooding dari domain luar)
  if (!isTrustedRequestOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return jsonResponse({ ok: false, skipped: true, reason: 'missing_service_role' }, 200);
  }

  const meta = extractServerRequestMeta(request);

  // Rate limit terdistribusi SEBELUM parsing body / cek auth / tulis DB
  const rl = await checkDistributedRateLimit({
    namespace: 'track_visit',
    key: meta.ip,
    max: 30,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!rl.allowed) {
    return jsonResponse(
      { ok: false, error: 'Terlalu banyak permintaan pelacakan.' },
      429
    );
  }

  const parsed = await readJsonBodyWithLimit<TrackVisitBody & Record<string, unknown>>(request, 8192);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const burstCount = recordAndCountIpBurst(meta.ip);

  let verifiedUserId: string | null = null;
  let verifiedEmail = '';

  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (bearer && bearer.length <= 4096) {
    try {
      const { data: userData } = await supabaseAdmin.auth.getUser(bearer);
      if (userData?.user) {
        verifiedUserId = userData.user.id;
        verifiedEmail = userData.user.email || '';
      }
    } catch {
      // Sesi JWT tidak valid atau expired -> catat sebagai guest
    }
  }

  const result = evaluateServerBotSignals({
    isAuthenticated: Boolean(verifiedUserId),
    userAgent: meta.userAgent,
    acceptLanguage: meta.acceptLanguage,
    webdriver: Boolean(body.webdriver),
    headlessSignals: typeof body.headlessSignals === 'number' ? body.headlessSignals : 0,
    interactionEvents: typeof body.interactionEvents === 'number' ? body.interactionEvents : 0,
    activeSeconds: typeof body.activeSeconds === 'number' ? body.activeSeconds : 0,
    burstCount,
    isPreviewEndpoint: false,
  });

  // Cegah write amplification DB saat bot terkonfirmasi mengirim burst tinggi
  if (result.isBot && burstCount > 5) {
    return jsonResponse({
      ok: true,
      classification: result.classification,
      isBot: true,
      throttled: true,
    });
  }

  const safeSessionId =
    typeof body.sessionId === 'string' && body.sessionId.trim()
      ? body.sessionId.trim().slice(0, 120)
      : `srv_${meta.ip.replace(/[^a-z0-9]/gi, '').slice(0, 24)}_${Math.floor(Date.now() / 60000)}`;

  const eventType =
    body.eventType === 'verify_human' || body.eventType === 'heartbeat'
      ? body.eventType
      : 'pageview';

  const { error } = await supabaseAdmin.rpc('track_visitor_session', {
    p_session_id: safeSessionId,
    p_event_type: eventType,
    p_classification: result.classification,
    p_is_bot: result.isBot,
    p_is_human_verified: result.isHumanVerified,
    p_bot_score: result.botScore,
    p_detection_reason: result.reason,
    p_user_id: verifiedUserId,
    p_user_email: verifiedEmail,
    p_ip_address: meta.ip,
    p_fingerprint: typeof body.fingerprint === 'string' ? body.fingerprint.slice(0, 80) : '',
    p_country: meta.country,
    p_city: meta.city,
    p_path: typeof body.path === 'string' && body.path ? body.path.slice(0, 200) : '/',
    p_referrer: typeof body.referrer === 'string' ? body.referrer.slice(0, 240) : '',
    p_interaction_events: Math.max(0, Math.min(10000, Math.floor(body.interactionEvents ?? 0))),
    p_active_seconds: Math.max(0, Math.min(86400, Math.floor(body.activeSeconds ?? 0))),
    p_device_model: typeof body.deviceModel === 'string' ? body.deviceModel.slice(0, 120) : '',
    p_device_os: typeof body.deviceOs === 'string' ? body.deviceOs.slice(0, 60) : '',
    p_device_browser: typeof body.deviceBrowser === 'string' ? body.deviceBrowser.slice(0, 60) : '',
    p_device_type: typeof body.deviceType === 'string' ? body.deviceType.slice(0, 20) : 'desktop',
    p_user_agent: meta.userAgent,
    p_visitor_kind: result.visitorKind,
  });

  if (error) {
    return jsonResponse({ ok: false, error: 'Gagal mencatat sesi kunjungan.' }, 200);
  }

  return jsonResponse({
    ok: true,
    classification: result.classification,
    isBot: result.isBot,
  });
}
