import { createSupabaseAdmin, jsonResponse, verifyPartnerJwt } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  readJsonBodyWithLimit,
} from './_security.js';

/**
 * Memverifikasi signed logout_token dari halaman Konfirmasi Ganti Akun di Dashboard Nara.
 * Hanya setelah token ini tervalidasi di server, akun partner diizinkan logout dari FreeBuild CV.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const supabaseAdmin = createSupabaseAdmin();
    const rl = await checkDistributedRateLimit({
      namespace: 'partner_logout',
      key: getTrustedClientIp(request),
      max: 20,
      windowSec: 60,
      supabaseAdmin,
    });
    if (!rl.allowed) {
      return jsonResponse(
        { ok: false, error: `Terlalu banyak percobaan. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
        429
      );
    }

    const parsed = await readJsonBodyWithLimit<{ token?: string }>(request, 8192);
    if (!parsed.ok) return parsed.response;
    const token = typeof parsed.data.token === 'string' ? parsed.data.token.trim() : '';

    if (!token) {
      return jsonResponse({ ok: false, error: 'Token konfirmasi logout tidak ditemukan.' }, 400);
    }

    const verified = verifyPartnerJwt(token, undefined, 'partner_logout');
    if (!verified.valid) {
      return jsonResponse({ ok: false, error: verified.error }, 401);
    }

    const payload = verified.payload;
    if (payload.action !== 'partner_logout') {
      return jsonResponse(
        { ok: false, error: 'Token ini bukan token konfirmasi ganti akun.' },
        400
      );
    }

    const safeOrgName = (payload.org_name || 'Nara Institute').replace(/[<>"'`]/g, '').trim().slice(0, 80);

    return jsonResponse({
      ok: true,
      switchConfirmed: true,
      email: (payload.email || '').trim().toLowerCase(),
      orgName: safeOrgName || 'Nara Institute',
      orgSlug: (payload.org_slug || 'narainstitute').trim().toLowerCase().slice(0, 64),
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal memverifikasi konfirmasi ganti akun.',
      },
      500
    );
  }
}

export async function GET(): Promise<Response> {
  return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405);
}
