import { supabase } from './supabase';
import { detectDeviceInfo } from './deviceInfo';
import { getDeviceFingerprint } from './downloadCredit';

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

    await fetch('/api/track-visit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(requestBody),
      keepalive: true,
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    // Silent telemetry fallback agar tidak pernah mengganggu UX halaman
  }
}
