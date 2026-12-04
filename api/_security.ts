import type { SupabaseClient } from '@supabase/supabase-js';

const LOCAL_RATE_LIMIT_MAX_KEYS = 5000;
const localRateLimitStore = new Map<string, { count: number; resetAt: number }>();

const ALLOWED_ORIGINS_SUFFIXES = [
  'freebuildcv.tech',
  'narainstitute.net',
  'vercel.app',
];

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function jsonSecurityResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

/**
 * Mengambil alamat IP klien dari header edge terpercaya Vercel terlebih dahulu
 * (`x-vercel-forwarded-for`, lalu `x-real-ip`) agar tidak mudah dipalsukan lewat
 * entri paling kiri `x-forwarded-for` atau `cf-connecting-ip`.
 */
export function getTrustedClientIp(request: Request): string {
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for')?.trim();
  if (vercelForwarded) {
    const parts = vercelForwarded.split(',').map((p) => p.trim()).filter(Boolean);
    const ip = parts[parts.length - 1];
    if (ip) return ip.slice(0, 80);
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 80);

  const rawForwarded = request.headers.get('x-forwarded-for')?.trim();
  if (rawForwarded) {
    const parts = rawForwarded.split(',').map((p) => p.trim()).filter(Boolean);
    // Ambil hop paling kanan yang ditambahkan proxy terdekat agar header palsu klien diabaikan
    const ip = parts[parts.length - 1];
    if (ip) return ip.slice(0, 80);
  }

  return 'unknown';
}

export function isAdminAppUser(
  user: { app_metadata?: Record<string, unknown> } | null | undefined
): boolean {
  return user?.app_metadata?.is_admin === true;
}

export function isValidQrShortCodeQuery(slug: string): boolean {
  const clean = slug.trim();
  if (clean.length < 2 || clean.length > 64) return false;
  return /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/i.test(clean);
}

export function isStrictSubdomainSlug(slug: string): boolean {
  const clean = slug.trim().toLowerCase();
  if (clean.length < 3 || clean.length > 32) return false;
  return /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(clean);
}

export function isAllowedPublicQrDomain(domain: string): boolean {
  const clean = domain.trim().toLowerCase();
  return clean === 'freebuildcv.tech' || clean === 'narainstitute.net';
}

/**
 * Memastikan URL gambar yang boleh di-redirect oleh `/api/og-image` hanya berasal dari
 * bucket Supabase Storage resmi proyek ini (menutup celah Open Redirect / SSRF bot).
 */
export function isAllowedSupabaseStorageImageUrl(rawUrl: string): boolean {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (!supabaseUrl) return false;

  try {
    const target = new URL(rawUrl);
    const base = new URL(supabaseUrl);
    if (target.protocol !== 'https:' || target.origin !== base.origin) {
      return false;
    }
    return target.pathname.startsWith('/storage/v1/object/public/portfolio-images/');
  } catch {
    return false;
  }
}

export function isTrustedRequestOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')?.trim();
  const referer = request.headers.get('referer')?.trim();
  const candidate = origin || referer;
  if (!candidate) return true; // Permintaan server-to-server / same-origin tanpa Origin header

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      return process.env.NODE_ENV !== 'production';
    }
    return ALLOWED_ORIGINS_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
}

export async function readJsonBodyWithLimit<T extends Record<string, unknown>>(
  request: Request,
  maxBytes: number,
  options?: { requireJsonContentType?: boolean }
): Promise<{ ok: true; data: T; response?: Response } | { ok: false; data?: T; response: Response }> {
  const requireJson = options?.requireJsonContentType !== false;
  if (requireJson) {
    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      return {
        ok: false,
        response: jsonSecurityResponse(
          { ok: false, error: 'Content-Type harus application/json.' },
          415
        ),
      };
    }
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: jsonSecurityResponse(
          { ok: false, error: 'Ukuran payload melebihi batas yang diizinkan.' },
          413
        ),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      response: jsonSecurityResponse(
        { ok: false, error: 'Gagal membaca body permintaan.' },
        400
      ),
    };
  }

  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    return {
      ok: false,
      response: jsonSecurityResponse(
        { ok: false, error: 'Ukuran payload melebihi batas yang diizinkan.' },
        413
      ),
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        ok: false,
        response: jsonSecurityResponse(
          { ok: false, error: 'Payload JSON harus berupa objek.' },
          400
        ),
      };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return {
      ok: false,
      response: jsonSecurityResponse(
        { ok: false, error: 'Payload JSON tidak valid.' },
        400
      ),
    };
  }
}

export interface HoneypotCheckResult {
  triggered: boolean;
  reason?: 'honeypot_field' | 'too_fast';
}

/**
 * Memeriksa field umpan honeypot & waktu pengisian minimum form sisi server.
 */
export function evaluateHoneypotAndTiming(
  body: Record<string, unknown>,
  minElapsedMs = 800
): HoneypotCheckResult {
  const honeypotCandidates = [body.hp_ref_code, body.hp_field, body.honeypot];
  for (const val of honeypotCandidates) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return { triggered: true, reason: 'honeypot_field' };
    }
  }

  if (typeof body.formRenderedAt === 'number' && Number.isFinite(body.formRenderedAt)) {
    const elapsed = Date.now() - body.formRenderedAt;
    if (elapsed >= 0 && elapsed < minElapsedMs) {
      return { triggered: true, reason: 'too_fast' };
    }
  }

  return { triggered: false };
}

export interface TurnstileVerifyResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

/**
 * Memverifikasi token Cloudflare Turnstile di sisi server bila `TURNSTILE_SECRET_KEY` dikonfigurasi.
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<TurnstileVerifyResult> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) {
    return { ok: true, skipped: true };
  }

  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    return {
      ok: false,
      error: 'Verifikasi keamanan (CAPTCHA) diperlukan. Silakan selesaikan verifikasi terlebih dahulu.',
    };
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', cleanToken);
    if (remoteIp && remoteIp !== 'unknown') {
      form.set('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'Layanan verifikasi CAPTCHA sedang sibuk. Silakan coba lagi sebentar.',
      };
    }

    const data = (await res.json().catch(() => null)) as {
      success?: boolean;
      'error-codes'?: string[];
    } | null;

    if (data?.success === true) {
      return { ok: true };
    }

    return {
      ok: false,
      error: 'Verifikasi CAPTCHA tidak valid atau sudah kedaluwarsa. Muat ulang verifikasi dan coba lagi.',
    };
  } catch {
    return {
      ok: false,
      error: 'Gagal menghubungi server verifikasi CAPTCHA. Silakan coba lagi.',
    };
  }
}

export interface DistributedRateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend: 'upstash' | 'postgres' | 'memory';
}

function checkMemoryRateLimit(
  compositeKey: string,
  max: number,
  windowSec: number
): DistributedRateLimitResult {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const existing = localRateLimitStore.get(compositeKey);

  if (!existing || existing.resetAt <= now) {
    if (localRateLimitStore.size >= LOCAL_RATE_LIMIT_MAX_KEYS) {
      const oldestKey = localRateLimitStore.keys().next().value;
      if (oldestKey) localRateLimitStore.delete(oldestKey);
    }
    localRateLimitStore.set(compositeKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, max - 1),
      retryAfterSeconds: 0,
      backend: 'memory',
    };
  }

  existing.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  if (existing.count > max) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      backend: 'memory',
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, max - existing.count),
    retryAfterSeconds: 0,
    backend: 'memory',
  };
}

/**
 * Rate limiter terdistribusi 3 lapis untuk Vercel Serverless:
 * 1. Upstash Redis REST (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`) — tercepat & zero-DB load.
 * 2. PostgreSQL token-bucket RPC (`public.check_security_rate_limit`) via `service_role`.
 * 3. Fallback memori lokal sementara bila Redis dan migrasi SQL belum aktif.
 */
export async function checkDistributedRateLimit(params: {
  namespace: string;
  key: string;
  max: number;
  windowSec: number;
  supabaseAdmin?: SupabaseClient | null;
}): Promise<DistributedRateLimitResult> {
  const cleanNs = params.namespace.replace(/[^a-z0-9:_-]/gi, '').slice(0, 40) || 'rl';
  const cleanKey = params.key.replace(/[^a-z0-9:._-]/gi, '').slice(0, 120) || 'unknown';
  const compositeKey = `rl:${cleanNs}:${cleanKey}`;
  const max = Math.max(1, Math.floor(params.max));
  const windowSec = Math.max(1, Math.floor(params.windowSec));

  const upstashUrl = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    process.env.STORAGE_REST_API_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const upstashToken = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    process.env.STORAGE_REST_API_TOKEN ||
    ''
  ).trim();

  if (upstashUrl && upstashToken) {
    try {
      const pipelineRes = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', compositeKey],
          ['TTL', compositeKey],
        ]),
        signal: AbortSignal.timeout(2500),
      });

      if (pipelineRes.ok) {
        const results = (await pipelineRes.json()) as Array<{ result?: number }>;
        const count = Number(results?.[0]?.result ?? 1);
        let ttl = Number(results?.[1]?.result ?? -1);

        if (count === 1 || ttl < 0) {
          ttl = windowSec;
          void fetch(`${upstashUrl}/expire/${encodeURIComponent(compositeKey)}/${windowSec}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${upstashToken}` },
            signal: AbortSignal.timeout(2000),
          }).catch(() => {});
        }

        if (count > max) {
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: Math.max(1, ttl),
            backend: 'upstash',
          };
        }

        return {
          allowed: true,
          remaining: Math.max(0, max - count),
          retryAfterSeconds: 0,
          backend: 'upstash',
        };
      }
    } catch {
      // Fallback ke PostgreSQL / memory jika Upstash sementara gagal dijangkau
    }
  }

  if (params.supabaseAdmin) {
    try {
      const { data, error } = await params.supabaseAdmin.rpc('check_security_rate_limit', {
        p_key: compositeKey,
        p_max: max,
        p_window_seconds: windowSec,
      });

      if (!error && data && typeof data === 'object') {
        const row = data as {
          allowed?: boolean;
          remaining?: number;
          retry_after_seconds?: number;
        };
        if (typeof row.allowed === 'boolean') {
          return {
            allowed: row.allowed,
            remaining: Math.max(0, Number(row.remaining ?? 0)),
            retryAfterSeconds: Math.max(0, Number(row.retry_after_seconds ?? 0)),
            backend: 'postgres',
          };
        }
      }
    } catch {
      // Fallback ke memory jika tabel/RPC belum dimigrasi
    }
  }

  return checkMemoryRateLimit(compositeKey, max, windowSec);
}
