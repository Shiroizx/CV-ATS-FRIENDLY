import {
  createSupabaseAdmin,
  jsonResponse,
  verifyPartnerJwt,
} from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  isAllowedPublicQrDomain,
  readJsonBodyWithLimit,
} from './_security.js';

function sanitizePartnerUrl(rawUrl: string | undefined, domain: string, fallback: string): string {
  if (!rawUrl || !rawUrl.trim()) return fallback;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return fallback;
    const host = parsed.hostname.toLowerCase();
    if (host === domain || host.endsWith(`.${domain}`)) {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      return jsonResponse(
        {
          ok: false,
          error:
            'Server Vercel belum memiliki SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY untuk auto-login partner.',
        },
        500
      );
    }

    const rl = await checkDistributedRateLimit({
      namespace: 'partner_sso',
      key: getTrustedClientIp(request),
      max: 20,
      windowSec: 60,
      supabaseAdmin,
    });
    if (!rl.allowed) {
      return jsonResponse(
        { ok: false, error: `Terlalu banyak percobaan SSO partner. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
        429
      );
    }

    const parsed = await readJsonBodyWithLimit<{ token?: string }>(request, 16384);
    if (!parsed.ok) return parsed.response;
    const token = typeof parsed.data.token === 'string' ? parsed.data.token.trim() : '';

    if (!token) {
      return jsonResponse({ ok: false, error: 'Token partner tidak ditemukan.' }, 400);
    }

    const verified = verifyPartnerJwt(token, undefined, 'launch');
    if (!verified.valid) {
      return jsonResponse({ ok: false, error: verified.error }, 401);
    }

    const payload = verified.payload;
    if (payload.action && payload.action !== 'launch') {
      return jsonResponse({ ok: false, error: 'Jenis token partner tidak sesuai untuk login.' }, 400);
    }

    const email = (payload.email || '').trim().toLowerCase();
    const domain = (payload.domain || '').trim().toLowerCase();
    const orgSlug = (payload.org_slug || 'narainstitute').trim().toLowerCase().slice(0, 64);
    const orgName = (payload.org_name || 'Nara Institute').replace(/[<>"'`]/g, '').trim().slice(0, 80) || 'Nara Institute';
    const externalUserId = (payload.external_user_id || '').trim().slice(0, 120);
    const fullName = (payload.name || email.split('@')[0] || 'Staf Partner').replace(/[<>"'`]/g, '').trim().slice(0, 120);

    if (!email || !email.includes('@') || !domain || !externalUserId) {
      return jsonResponse(
        { ok: false, error: 'Data identitas partner (email/domain/user_id) tidak lengkap.' },
        400
      );
    }

    if (!isAllowedPublicQrDomain(domain) || domain === 'freebuildcv.tech') {
      return jsonResponse({ ok: false, error: 'Domain partner tidak diizinkan untuk SSO.' }, 403);
    }

    const { data: partnerRow } = await supabaseAdmin
      .from('qr_partner_domains')
      .select('domain, org_slug, is_active')
      .eq('domain', domain)
      .eq('is_active', true)
      .maybeSingle();

    if (!partnerRow) {
      return jsonResponse({ ok: false, error: 'Domain partner tidak terdaftar atau tidak aktif.' }, 403);
    }

    const defaultVCardPrefix = payload.role === 'admin' ? 'admin/hub/vcard' : 'sales/vcard';
    const safeDashboardUrl = sanitizePartnerUrl(
      payload.dashboard_url,
      domain,
      `https://${domain}/${defaultVCardPrefix}`
    );
    const safeSwitchUrl = sanitizePartnerUrl(
      payload.switch_account_url,
      domain,
      `https://${domain}/${defaultVCardPrefix}/switch-account`
    );
    const safeReturnUrl = sanitizePartnerUrl(payload.return_url, domain, '');

    // Metadata keamanan partner disimpan di app_metadata (server-only, tidak bisa diubah oleh user)
    const partnerAppMetadata: Record<string, unknown> = {
      is_partner_account: true,
      partner_org: partnerRow.org_slug || orgSlug,
      partner_org_name: orgName,
      partner_domain: domain,
      laravel_user_id: externalUserId,
      partner_role: payload.role === 'admin' ? 'admin' : 'sales',
      partner_dashboard_url: safeDashboardUrl,
      partner_switch_url: safeSwitchUrl,
    };

    // 1. Buat akun Supabase baru secara otomatis jika belum terdaftar
    let isNewAccount = false;
    let userId: string | null = null;

    const createRes = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      app_metadata: partnerAppMetadata,
      user_metadata: { full_name: fullName },
    });

    if (!createRes.error && createRes.data?.user) {
      isNewAccount = true;
      userId = createRes.data.user.id;
    }

    // 2. Hasilkan one-time magiclink token_hash (sekaligus mengambil user existing jika sudah terdaftar)
    let linkRes = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    if (linkRes.error || !linkRes.data?.user || !linkRes.data.properties?.hashed_token) {
      return jsonResponse(
        {
          ok: false,
          error:
            linkRes.error?.message ||
            createRes.error?.message ||
            'Gagal menyiapkan sesi otomatis akun partner.',
        },
        500
      );
    }

    const resolvedUser = linkRes.data.user;
    userId = resolvedUser.id;
    const existingAppMeta = (resolvedUser.app_metadata as Record<string, unknown> | undefined) || {};
    const existingUserMeta = (resolvedUser.user_metadata as Record<string, unknown> | undefined) || {};

    // Proteksi pengambilalihan akun: Partner SSO TIDAK BOLEH masuk ke akun Admin FreeBuild CV
    if (existingAppMeta.is_admin === true) {
      return jsonResponse(
        { ok: false, error: 'Akun administrator utama tidak dapat diakses melalui Partner SSO.' },
        403
      );
    }

    // 3. Sinkronkan app_metadata partner pada akun existing & terbitkan ulang magiclink
    if (!isNewAccount) {
      const needsAppUpdate = Object.entries(partnerAppMetadata).some(
        ([k, v]) => existingAppMeta[k] !== v
      );
      const needsNameUpdate = existingUserMeta.full_name !== fullName;
      if (needsAppUpdate || needsNameUpdate) {
        await supabaseAdmin.auth.admin.updateUserById(userId, {
          app_metadata: {
            ...existingAppMeta,
            ...partnerAppMetadata,
          },
          user_metadata: {
            ...existingUserMeta,
            full_name: fullName,
          },
        });
        const refreshedLink = await supabaseAdmin.auth.admin.generateLink({
          type: 'magiclink',
          email,
        });
        if (
          !refreshedLink.error &&
          refreshedLink.data?.user &&
          refreshedLink.data.properties?.hashed_token
        ) {
          linkRes = refreshedLink;
        }
      }
    }

    // 4. Rekonsiliasi kepemilikan vCard lama — HANYA bila external_owner_ref cocok eksak (tidak klaim milik null)
    let resolvedEditQrId = payload.create_new ? '' : (payload.edit_qr_id || '').trim();

    if (resolvedEditQrId && userId) {
      const { data: existingQr } = await supabaseAdmin
        .from('qr_codes')
        .select('id, user_id, org_slug, external_owner_ref, public_domain')
        .eq('id', resolvedEditQrId)
        .maybeSingle();

      if (existingQr) {
        const matchesOrg =
          (existingQr.org_slug || '').toLowerCase() === (partnerRow.org_slug || orgSlug) ||
          (existingQr.public_domain || '').toLowerCase() === domain;
        const matchesOwner =
          existingQr.user_id === userId ||
          (Boolean(existingQr.external_owner_ref) &&
            String(existingQr.external_owner_ref) === externalUserId);

        if (matchesOrg && matchesOwner && existingQr.user_id !== userId) {
          await supabaseAdmin
            .from('qr_codes')
            .update({
              user_id: userId,
              org_slug: partnerRow.org_slug || orgSlug,
              external_owner_ref: externalUserId,
            })
            .eq('id', existingQr.id);
        } else if (!matchesOrg || !matchesOwner) {
          resolvedEditQrId = '';
        }
      } else {
        resolvedEditQrId = '';
      }
    }

    if (!resolvedEditQrId && !payload.create_new && userId) {
      const { data: ownedQr } = await supabaseAdmin
        .from('qr_codes')
        .select('id')
        .eq('user_id', userId)
        .eq('qr_type', 'vcard')
        .eq('public_domain', domain)
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (ownedQr?.id) {
        resolvedEditQrId = ownedQr.id;
      }
    }

    return jsonResponse({
      ok: true,
      isNewAccount,
      email,
      userId,
      tokenHash: linkRes.data.properties.hashed_token,
      resolvedEditQrId: resolvedEditQrId || null,
      partner: {
        domain,
        orgSlug: partnerRow.org_slug || orgSlug,
        orgName,
        externalUserId,
        name: fullName,
        email,
        phone: (payload.phone || '').slice(0, 40),
        position: (payload.position || '').slice(0, 120),
        company: (payload.company || orgName).slice(0, 120),
        website: sanitizePartnerUrl(payload.website, domain, `https://${domain}`),
        suggestedSlug: (payload.suggested_slug || '').slice(0, 40),
        returnUrl: safeReturnUrl,
        callbackState: (payload.callback_state || '').slice(0, 120),
        dashboardUrl: safeDashboardUrl,
        switchAccountUrl: safeSwitchUrl,
        editQrId: resolvedEditQrId || '',
        createNew: Boolean(payload.create_new),
      },
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menyiapkan akun partner.',
      },
      500
    );
  }
}

export async function GET(): Promise<Response> {
  return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405);
}
