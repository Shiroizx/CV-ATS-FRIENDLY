import { createSupabaseAdmin, getSupabaseAdminConfig } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  evaluateHoneypotAndTiming,
  getTrustedClientIp,
  jsonSecurityResponse,
  readJsonBodyWithLimit,
  verifyTurnstileToken,
} from './_security.js';

interface AuthLoginBody {
  identifier?: string;
  password?: string;
  captchaToken?: string;
  hp_ref_code?: string;
  formRenderedAt?: number;
}

const GENERIC_LOGIN_ERROR = 'Email/username atau kata sandi tidak valid.';

/**
 * Proxy login aman sisi server:
 * - Menutup celah enumerasi email lewat `get_email_by_username` di browser
 * - Menegakkan distributed rate limit per IP & per identifier (anti brute-force)
 * - Memeriksa honeypot + timing trap & Cloudflare Turnstile sisi server
 */
export async function POST(request: Request): Promise<Response> {
  const supabaseAdmin = createSupabaseAdmin();
  const { url: supabaseUrl } = getSupabaseAdminConfig();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseAdmin || !supabaseUrl || !anonKey) {
    return jsonSecurityResponse(
      { ok: false, fallbackClientAuth: true, error: 'Konfigurasi server login belum lengkap.' },
      503
    );
  }

  const clientIp = getTrustedClientIp(request);

  // Rate limit global per IP (maks 20 percobaan per 15 menit)
  const ipRate = await checkDistributedRateLimit({
    namespace: 'auth_login_ip',
    key: clientIp,
    max: 20,
    windowSec: 900,
    supabaseAdmin,
  });
  if (!ipRate.allowed) {
    return jsonSecurityResponse(
      {
        ok: false,
        rateLimited: true,
        retryAfterSeconds: ipRate.retryAfterSeconds,
        error: `Terlalu banyak percobaan login dari jaringan Anda. Coba lagi dalam ${Math.ceil(ipRate.retryAfterSeconds / 60)} menit.`,
      },
      429,
      { 'Retry-After': String(ipRate.retryAfterSeconds) }
    );
  }

  const parsed = await readJsonBodyWithLimit<AuthLoginBody & Record<string, unknown>>(
    request,
    4096
  );
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  // Honeypot + timing check sisi server
  const trap = evaluateHoneypotAndTiming(body, 600);
  if (trap.triggered) {
    return jsonSecurityResponse({ ok: false, error: GENERIC_LOGIN_ERROR }, 401);
  }

  const identifier =
    typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase().slice(0, 160) : '';
  const password = typeof body.password === 'string' ? body.password.slice(0, 128) : '';

  if (!identifier || !password) {
    return jsonSecurityResponse({ ok: false, error: 'Email/username dan kata sandi wajib diisi.' }, 400);
  }

  // Rate limit ketat per pasangan (IP + identifier): maks 5 percobaan per 5 menit
  const idRate = await checkDistributedRateLimit({
    namespace: 'auth_login_id',
    key: `${clientIp}:${identifier}`,
    max: 5,
    windowSec: 300,
    supabaseAdmin,
  });
  if (!idRate.allowed) {
    return jsonSecurityResponse(
      {
        ok: false,
        rateLimited: true,
        retryAfterSeconds: idRate.retryAfterSeconds,
        error: `Terlalu banyak percobaan login gagal. Silakan tunggu ${Math.ceil(idRate.retryAfterSeconds / 60)} menit.`,
      },
      429,
      { 'Retry-After': String(idRate.retryAfterSeconds) }
    );
  }

  // Verifikasi Turnstile sisi server (aktif bila TURNSTILE_SECRET_KEY terpasang)
  const captcha = await verifyTurnstileToken(body.captchaToken, clientIp);
  if (!captcha.ok) {
    return jsonSecurityResponse({ ok: false, error: captcha.error }, 400);
  }

  let resolvedEmail = identifier;
  if (!identifier.includes('@')) {
    const { data: emailFromRpc, error: rpcErr } = await supabaseAdmin.rpc(
      'get_email_by_username',
      { p_username: identifier }
    );

    if (!rpcErr && typeof emailFromRpc === 'string' && emailFromRpc.includes('@')) {
      resolvedEmail = emailFromRpc.trim().toLowerCase();
    } else {
      // Jangan pernah membocorkan apakah username ada atau tidak
      return jsonSecurityResponse({ ok: false, error: GENERIC_LOGIN_ERROR }, 401);
    }
  }

  try {
    const tokenPayload: Record<string, unknown> = {
      email: resolvedEmail,
      password,
    };
    if (body.captchaToken && typeof body.captchaToken === 'string') {
      tokenPayload.gotrue_meta_security = { captcha_token: body.captchaToken.trim() };
    }

    const goTrueRes = await fetch(
      `${supabaseUrl.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
        },
        body: JSON.stringify(tokenPayload),
        signal: AbortSignal.timeout(10000),
      }
    );

    const goTrueData = (await goTrueRes.json().catch(() => null)) as {
      access_token?: string;
      refresh_token?: string;
      error_description?: string;
      msg?: string;
    } | null;

    if (!goTrueRes.ok || !goTrueData?.access_token || !goTrueData?.refresh_token) {
      const msg = (goTrueData?.error_description || goTrueData?.msg || '').toLowerCase();
      if (msg.includes('email not confirmed')) {
        return jsonSecurityResponse(
          { ok: false, error: 'Email belum dikonfirmasi. Cek kotak masuk atau folder spam Anda.' },
          401
        );
      }
      return jsonSecurityResponse({ ok: false, error: GENERIC_LOGIN_ERROR }, 401);
    }

    return jsonSecurityResponse(
      {
        ok: true,
        session: {
          access_token: goTrueData.access_token,
          refresh_token: goTrueData.refresh_token,
        },
      },
      200
    );
  } catch {
    return jsonSecurityResponse(
      { ok: false, error: 'Gagal menghubungi layanan autentikasi. Coba lagi.' },
      503
    );
  }
}

export async function GET(): Promise<Response> {
  return jsonSecurityResponse({ ok: false, error: 'Method Not Allowed' }, 405);
}
