import { createSupabaseAdmin } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  evaluateHoneypotAndTiming,
  getTrustedClientIp,
  isAllowedPublicQrDomain,
  isValidQrShortCodeQuery,
  jsonSecurityResponse,
  readJsonBodyWithLimit,
  verifyTurnstileToken,
} from './_security.js';

interface VerifyQrPasswordBody {
  shortCode?: string;
  password?: string;
  publicDomain?: string | null;
  captchaToken?: string;
  hp_ref_code?: string;
  formRenderedAt?: number;
}

/**
 * Proxy terproteksi untuk membuka QR berkunci kata sandi:
 * - Rate limit terdistribusi (5x/15m per IP+slug & 20x/15m per IP) -> mencegah brute-force & CPU DoS bcrypt
 * - Verifikasi honeypot + timing check sisi server
 * - Verifikasi Cloudflare Turnstile (saat TURNSTILE_SECRET_KEY aktif)
 */
export async function POST(request: Request): Promise<Response> {
  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return jsonSecurityResponse(
      { valid: false, error: 'Layanan verifikasi QR belum dikonfigurasi di server.' },
      500
    );
  }

  const clientIp = getTrustedClientIp(request);

  // Rate limit global per IP (maks 20 percobaan per 15 menit)
  const ipRate = await checkDistributedRateLimit({
    namespace: 'qr_unlock_ip',
    key: clientIp,
    max: 20,
    windowSec: 900,
    supabaseAdmin,
  });
  if (!ipRate.allowed) {
    return jsonSecurityResponse(
      {
        valid: false,
        rateLimited: true,
        retryAfterSeconds: ipRate.retryAfterSeconds,
        error: `Terlalu banyak percobaan membuka QR. Coba lagi dalam ${Math.ceil(ipRate.retryAfterSeconds / 60)} menit.`,
      },
      429,
      { 'Retry-After': String(ipRate.retryAfterSeconds) }
    );
  }

  const parsed = await readJsonBodyWithLimit<VerifyQrPasswordBody & Record<string, unknown>>(
    request,
    4096
  );
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  // Honeypot & timing trap
  const trap = evaluateHoneypotAndTiming(body, 600);
  if (trap.triggered) {
    return jsonSecurityResponse(
      { valid: false, error: 'Kata sandi salah atau QR tidak ditemukan.' },
      403
    );
  }

  const shortCode = typeof body.shortCode === 'string' ? body.shortCode.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password.slice(0, 128) : '';
  const publicDomain =
    typeof body.publicDomain === 'string' && body.publicDomain.trim()
      ? body.publicDomain.trim().toLowerCase()
      : null;

  if (!shortCode || !isValidQrShortCodeQuery(shortCode) || !password) {
    return jsonSecurityResponse(
      { valid: false, error: 'Kode QR dan kata sandi wajib diisi.' },
      400
    );
  }

  if (publicDomain && !isAllowedPublicQrDomain(publicDomain)) {
    return jsonSecurityResponse({ valid: false, error: 'Domain QR tidak valid.' }, 400);
  }

  // Rate limit ketat per pasangan (IP + slug): maks 5 percobaan per 15 menit
  const slugRate = await checkDistributedRateLimit({
    namespace: 'qr_unlock_slug',
    key: `${clientIp}:${shortCode}`,
    max: 5,
    windowSec: 900,
    supabaseAdmin,
  });
  if (!slugRate.allowed) {
    return jsonSecurityResponse(
      {
        valid: false,
        rateLimited: true,
        retryAfterSeconds: slugRate.retryAfterSeconds,
        error: `Terlalu banyak percobaan kata sandi salah untuk QR ini. Tunggu ${Math.ceil(slugRate.retryAfterSeconds / 60)} menit.`,
      },
      429,
      { 'Retry-After': String(slugRate.retryAfterSeconds) }
    );
  }

  // Verifikasi Cloudflare Turnstile bila secret dikonfigurasi
  const captcha = await verifyTurnstileToken(body.captchaToken, clientIp);
  if (!captcha.ok) {
    return jsonSecurityResponse({ valid: false, error: captcha.error }, 400);
  }

  const { data, error } = await supabaseAdmin.rpc('verify_qr_password', {
    p_short_code: shortCode,
    p_password: password,
    p_public_domain: publicDomain,
  });

  if (error) {
    return jsonSecurityResponse(
      { valid: false, error: 'Gagal memverifikasi kata sandi QR.' },
      500
    );
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.valid) {
    return jsonSecurityResponse(
      { valid: false, error: 'Kata sandi salah. Silakan periksa kembali.' },
      401
    );
  }

  return jsonSecurityResponse(
    {
      valid: true,
      qr_type: row.qr_type,
      title: row.title,
      content_data: row.content_data,
    },
    200
  );
}

export async function GET(): Promise<Response> {
  return jsonSecurityResponse({ valid: false, error: 'Method Not Allowed' }, 405);
}
