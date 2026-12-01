import { supabase } from './supabase';
import { detectDeviceInfo } from './deviceInfo';
import { getClientIP, getDeviceFingerprint } from './downloadCredit';
import { classifyVisitorSignals } from './visitorDetection';

const SESSION_STORAGE_KEY = 'fb_visitor_session_id';

export interface VisitBeaconPayload {
  eventType: 'pageview' | 'verify_human' | 'heartbeat';
  path: string;
  interactionEvents: number;
  activeSeconds: number;
}

export function getOrCreateVisitorSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.startsWith('vis_')) {
      return existing;
    }
    const bytes = new Uint8Array(8);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const created = `vis_${hex}`;
    sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `vis_${Math.random().toString(36).slice(2, 14)}`;
  }
}

function collectBrowserEnvironmentFlags(): {
  webdriver: boolean;
  headlessSignals: number;
  acceptLanguage: string;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { webdriver: false, headlessSignals: 0, acceptLanguage: '' };
  }

  const nav = navigator as Navigator & { webdriver?: boolean };
  const webdriver = Boolean(nav.webdriver);
  let headlessSignals = 0;

  if (!Array.isArray(navigator.languages) || navigator.languages.length === 0) {
    headlessSignals += 1;
  }
  if (window.innerWidth === 0 && window.innerHeight === 0) {
    headlessSignals += 1;
  }

  const acceptLanguage =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages.join(',')
      : navigator.language || '';

  return { webdriver, headlessSignals, acceptLanguage };
}

/**
 * Mengirim sinyal kunjungan ke /api/track-visit agar diperkaya IP & GeoIP Vercel,
 * dan otomatis fallback ke Supabase RPC track_visitor_session jika dijalankan lokal tanpa service role key.
 */
export async function sendVisitorBeacon(payload: VisitBeaconPayload): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    const [deviceInfo, sessionRes] = await Promise.all([
      detectDeviceInfo(),
      supabase.auth.getSession(),
    ]);

    const accessToken = sessionRes.data.session?.access_token || '';
    const sessionUser = sessionRes.data.session?.user || null;
    const sessionId = getOrCreateVisitorSessionId();
    const fingerprint = getDeviceFingerprint();
    const envFlags = collectBrowserEnvironmentFlags();
    const referrer = typeof document !== 'undefined' ? document.referrer || '' : '';

    const requestBody = {
      sessionId,
      eventType: payload.eventType,
      path: payload.path || '/',
      referrer: referrer.slice(0, 240),
      fingerprint,
      webdriver: envFlags.webdriver,
      headlessSignals: envFlags.headlessSignals,
      interactionEvents: payload.interactionEvents,
      activeSeconds: payload.activeSeconds,
      deviceModel: deviceInfo.deviceModel,
      deviceOs: deviceInfo.deviceOs,
      deviceBrowser: deviceInfo.deviceBrowser,
      deviceType: deviceInfo.deviceType,
    };

    let needsRpcFallback = true;
    try {
      const res = await fetch('/api/track-visit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(requestBody),
        keepalive: true,
      });
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as { ok?: boolean; fallbackRpc?: boolean } | null;
        if (json?.ok && !json.fallbackRpc) {
          needsRpcFallback = false;
        }
      }
    } catch {
      needsRpcFallback = true;
    }

    if (!needsRpcFallback) return;

    const ipAddress = await getClientIP().catch(() => '');
    const classified = classifyVisitorSignals({
      isAuthenticated: Boolean(sessionUser),
      userAgent: deviceInfo.userAgent,
      acceptLanguage: envFlags.acceptLanguage,
      webdriver: envFlags.webdriver,
      headlessSignals: envFlags.headlessSignals,
      interactionEvents: payload.interactionEvents,
      activeSeconds: payload.activeSeconds,
    });

    await supabase.rpc('track_visitor_session', {
      p_session_id: sessionId,
      p_event_type: payload.eventType,
      p_classification: classified.classification,
      p_is_bot: classified.isBot,
      p_is_human_verified: classified.isHumanVerified,
      p_bot_score: classified.botScore,
      p_detection_reason: classified.reason,
      p_user_id: null,
      p_user_email: '',
      p_ip_address: ipAddress,
      p_fingerprint: fingerprint,
      p_country: '',
      p_city: '',
      p_path: requestBody.path,
      p_referrer: requestBody.referrer,
      p_interaction_events: payload.interactionEvents,
      p_active_seconds: payload.activeSeconds,
      p_device_model: deviceInfo.deviceModel,
      p_device_os: deviceInfo.deviceOs,
      p_device_browser: deviceInfo.deviceBrowser,
      p_device_type: deviceInfo.deviceType,
      p_user_agent: deviceInfo.userAgent,
      p_visitor_kind: classified.visitorKind,
    });
  } catch {
    // Silent telemetry fallback agar tidak pernah mengganggu UX halaman
  }
}
