import { detectDeviceInfo, getJakartaDateString } from './deviceInfo';
import { getClientIP, getDeviceFingerprint } from './downloadCredit';
import { supabase } from './supabase';
import {
  AI_RATE_LIMIT_MAX_PER_MIN,
  AI_RATE_LIMIT_WINDOW_MS,
  evaluateSlidingWindowRateLimit,
} from './aiRules';

export { AI_RATE_LIMIT_MAX_PER_MIN, AI_RATE_LIMIT_WINDOW_MS, evaluateSlidingWindowRateLimit };

export const DEFAULT_GUEST_AI_DAILY_LIMIT = 5;
export const DEFAULT_USER_AI_DAILY_LIMIT = 10;
export const AI_QUOTA_UPDATED_EVENT = 'freebuild:ai-quota-updated';

const AI_RATE_LIMIT_STORAGE_KEY = 'freebuild_ai_rate_limit_v1';
const AI_GUEST_FALLBACK_STORAGE_KEY = 'freebuild_guest_daily_ai_quota_v1';

export interface AiQuotaInfo {
  count: number;
  max: number;
  remaining: number;
  totalAi?: number;
  quotaDate?: string;
  customLimit?: number | null;
}

/**
 * Mengecek dan mencatat rate limit anti-spam AI di sisi klien (3x / menit).
 */
export function checkAndRecordClientAiRateLimit(): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  let existing: number[] = [];
  try {
    const raw = localStorage.getItem(AI_RATE_LIMIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) existing = parsed;
    }
  } catch {
    existing = [];
  }

  const res = evaluateSlidingWindowRateLimit(existing, Date.now());
  try {
    localStorage.setItem(AI_RATE_LIMIT_STORAGE_KEY, JSON.stringify(res.activeTimestamps));
  } catch {
    // Abaikan bila localStorage tidak tersedia
  }

  return {
    allowed: res.allowed,
    retryAfterSeconds: res.retryAfterSeconds,
  };
}

/**
 * Mengambil limit AI global dari app_settings (Guest: 5/hari, User: 10/hari).
 */
export async function getAiLimits(): Promise<{ guest: number; user: number }> {
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('setting_key, setting_value')
      .in('setting_key', ['guest_ai_limit', 'user_ai_limit']);

    if (error || !data) {
      return { guest: DEFAULT_GUEST_AI_DAILY_LIMIT, user: DEFAULT_USER_AI_DAILY_LIMIT };
    }

    let guest = DEFAULT_GUEST_AI_DAILY_LIMIT;
    let user = DEFAULT_USER_AI_DAILY_LIMIT;

    data.forEach((setting) => {
      const parsed = Number(setting.setting_value);
      if (setting.setting_key === 'guest_ai_limit' && !Number.isNaN(parsed) && parsed >= 0) {
        guest = parsed;
      }
      if (setting.setting_key === 'user_ai_limit' && !Number.isNaN(parsed) && parsed >= 0) {
        user = parsed;
      }
    });

    return { guest, user };
  } catch {
    return { guest: DEFAULT_GUEST_AI_DAILY_LIMIT, user: DEFAULT_USER_AI_DAILY_LIMIT };
  }
}

function readLocalGuestAiFallback(fingerprint: string, max: number): AiQuotaInfo {
  const today = getJakartaDateString();
  try {
    const raw = localStorage.getItem(AI_GUEST_FALLBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; fp?: string; count?: number };
      if (parsed.date === today && parsed.fp === fingerprint && typeof parsed.count === 'number') {
        const count = Math.max(0, parsed.count);
        return { count, max, remaining: Math.max(0, max - count), quotaDate: today };
      }
    }
  } catch {
    // ignore
  }
  return { count: 0, max, remaining: max, quotaDate: today };
}

function writeLocalGuestAiFallback(fingerprint: string, count: number): void {
  const today = getJakartaDateString();
  try {
    localStorage.setItem(
      AI_GUEST_FALLBACK_STORAGE_KEY,
      JSON.stringify({ date: today, fp: fingerprint, count })
    );
  } catch {
    // ignore
  }
}

/**
 * Mengambil sisa kuota AI harian (reset otomatis setiap 00:00 WIB).
 */
export async function getRemainingAiQuota(isLoggedIn: boolean): Promise<AiQuotaInfo> {
  const limits = await getAiLimits();

  if (isLoggedIn) {
    const { data, error } = await supabase.rpc('get_user_ai_quota_status');
    if (!error && data) {
      const parsed = data as {
        count: number;
        max: number;
        remaining: number;
        total_ai?: number;
        quota_date?: string;
        custom_limit?: number | null;
      };
      return {
        count: parsed.count,
        max: parsed.max,
        remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
        totalAi: parsed.total_ai,
        quotaDate: parsed.quota_date,
        customLimit: parsed.custom_limit ?? null,
      };
    }

    // Fallback metadata jika SQL AI belum dijalankan
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const today = getJakartaDateString();
    const meta = user?.user_metadata || {};
    const count = meta.ai_daily_quota_date === today ? Number(meta.ai_daily_count || 0) : 0;
    const max = typeof meta.ai_custom_limit === 'number' ? meta.ai_custom_limit : limits.user;
    return {
      count,
      max,
      remaining: Math.max(0, max - count),
      totalAi: Number(meta.ai_total_count || 0),
      quotaDate: today,
    };
  }

  const ip = await getClientIP();
  const fingerprint = getDeviceFingerprint();
  const { data, error } = await supabase.rpc('get_guest_ai_quota_status', {
    p_ip: ip,
    p_fingerprint: fingerprint,
  });

  if (!error && data) {
    const parsed = data as {
      count: number;
      max: number;
      remaining: number;
      quota_date?: string;
      custom_limit?: number | null;
    };
    return {
      count: parsed.count,
      max: parsed.max,
      remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
      quotaDate: parsed.quota_date,
      customLimit: parsed.custom_limit ?? null,
    };
  }

  return readLocalGuestAiFallback(fingerprint, limits.guest);
}

export async function precheckAiQuota(isLoggedIn: boolean): Promise<{
  allowed: boolean;
  count: number;
  max: number;
  remaining: number;
}> {
  const info = await getRemainingAiQuota(isLoggedIn);
  return {
    allowed: info.count < info.max,
    count: info.count,
    max: info.max,
    remaining: info.remaining,
  };
}

/**
 * Mencatat 1 pemakaian AI setelah AI berhasil mengembalikan hasil (reset tiap 00:00 WIB).
 */
export async function recordCompletedAiUsage(isLoggedIn: boolean): Promise<AiQuotaInfo> {
  const [limits, device] = await Promise.all([getAiLimits(), detectDeviceInfo()]);
  let resultInfo: AiQuotaInfo;

  if (isLoggedIn) {
    const { data, error } = await supabase.rpc('consume_user_ai_quota', {
      p_device_model: device.deviceModel,
      p_device_os: device.deviceOs,
      p_device_browser: device.deviceBrowser,
      p_device_type: device.deviceType,
      p_user_agent: device.userAgent,
    });

    if (!error && data) {
      const parsed = data as {
        count: number;
        max: number;
        remaining: number;
        total_ai?: number;
        quota_date?: string;
      };
      resultInfo = {
        count: parsed.count,
        max: parsed.max,
        remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
        totalAi: parsed.total_ai,
        quotaDate: parsed.quota_date,
      };
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const today = getJakartaDateString();
      const meta = user?.user_metadata || {};
      const currentDaily = meta.ai_daily_quota_date === today ? Number(meta.ai_daily_count || 0) : 0;
      const max = typeof meta.ai_custom_limit === 'number' ? meta.ai_custom_limit : limits.user;
      const nextDaily = currentDaily + 1;
      const nextTotal = Number(meta.ai_total_count || 0) + 1;

      if (user) {
        await supabase.auth.updateUser({
          data: {
            ai_daily_count: nextDaily,
            ai_total_count: nextTotal,
            ai_daily_quota_date: today,
          },
        });
      }

      resultInfo = {
        count: nextDaily,
        max,
        remaining: Math.max(0, max - nextDaily),
        totalAi: nextTotal,
        quotaDate: today,
      };
    }
  } else {
    const ip = await getClientIP();
    const fingerprint = getDeviceFingerprint();
    const { data, error } = await supabase.rpc('consume_guest_ai_quota', {
      p_ip: ip,
      p_fingerprint: fingerprint,
      p_device_model: device.deviceModel,
      p_device_os: device.deviceOs,
      p_device_browser: device.deviceBrowser,
      p_device_type: device.deviceType,
      p_user_agent: device.userAgent,
    });

    if (!error && data) {
      const parsed = data as {
        count: number;
        max: number;
        remaining: number;
        quota_date?: string;
      };
      writeLocalGuestAiFallback(fingerprint, parsed.count);
      resultInfo = {
        count: parsed.count,
        max: parsed.max,
        remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
        quotaDate: parsed.quota_date,
      };
    } else {
      const local = readLocalGuestAiFallback(fingerprint, limits.guest);
      const nextCount = local.count + 1;
      writeLocalGuestAiFallback(fingerprint, nextCount);
      resultInfo = {
        count: nextCount,
        max: limits.guest,
        remaining: Math.max(0, limits.guest - nextCount),
        quotaDate: getJakartaDateString(),
      };
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AI_QUOTA_UPDATED_EVENT, { detail: resultInfo }));
  }

  return resultInfo;
}
