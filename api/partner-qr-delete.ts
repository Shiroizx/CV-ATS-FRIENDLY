import {
  createSupabaseAdmin,
  jsonResponse,
  removeQRStorageImages,
  verifyWebhookSignature,
  verifyWebhookTimestamp,
} from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  isAllowedPublicQrDomain,
  isValidQrShortCodeQuery,
} from './_security.js';

interface PartnerDeleteBody {
  qr_id?: string | null;
  slug?: string | null;
  domain?: string | null;
  org_slug?: string | null;
  external_user_id?: string | null;
  email?: string | null;
  actor_role?: string | null;
}

/**
 * Endpoint server-to-server yang dipanggil oleh Laravel Nara Institute saat admin/sales
 * menekan tombol Hapus / Putuskan vCard di Dashboard Nara.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      return jsonResponse(
        { ok: false, error: 'Konfigurasi SUPABASE_SERVICE_ROLE_KEY di Vercel belum tersedia.' },
        500
      );
    }

    const rl = await checkDistributedRateLimit({
      namespace: 'partner_delete',
      key: getTrustedClientIp(request),
      max: 30,
      windowSec: 60,
      supabaseAdmin,
    });
    if (!rl.allowed) {
      return jsonResponse(
        { ok: false, error: `Terlalu banyak permintaan. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
        429
      );
    }

    const declaredLen = Number(request.headers.get('content-length') || 0);
    if (Number.isFinite(declaredLen) && declaredLen > 32768) {
      return jsonResponse({ ok: false, error: 'Ukuran payload melebihi batas.' }, 413);
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, 'utf8') > 32768) {
      return jsonResponse({ ok: false, error: 'Ukuran payload melebihi batas.' }, 413);
    }

    const signature = request.headers.get('x-nara-signature');
    const tsHeader = request.headers.get('x-nara-timestamp');

    if (!verifyWebhookTimestamp(tsHeader)) {
      return jsonResponse({ ok: false, error: 'Timestamp webhook kedaluwarsa atau tidak valid.' }, 401);
    }
    if (!verifyWebhookSignature(rawBody, signature)) {
      return jsonResponse({ ok: false, error: 'Tanda tangan HMAC tidak valid.' }, 401);
    }

    let body: PartnerDeleteBody;
    try {
      body = JSON.parse(rawBody) as PartnerDeleteBody;
    } catch {
      return jsonResponse({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
    }

    const qrId = (body.qr_id || '').trim();
    const slug = (body.slug || '').trim().toLowerCase();
    const domain = (body.domain || 'narainstitute.net').trim().toLowerCase();
    const orgSlug = (body.org_slug || 'narainstitute').trim().toLowerCase();
    const externalUserId = (body.external_user_id || '').trim();

    if (!qrId && !slug) {
      return jsonResponse({ ok: false, error: 'qr_id atau slug wajib dikirim.' }, 400);
    }
    if (!isAllowedPublicQrDomain(domain) || domain === 'freebuildcv.tech') {
      return jsonResponse({ ok: false, error: 'Domain partner tidak valid.' }, 403);
    }
    if (slug && !isValidQrShortCodeQuery(slug)) {
      return jsonResponse({ ok: false, error: 'Format slug tidak valid.' }, 400);
    }

    type RowShape = {
      id: string;
      short_code: string;
      public_domain: string | null;
      org_slug: string | null;
      external_owner_ref: string | null;
      content_data: Record<string, unknown> | null;
      style_options: Record<string, unknown> | null;
    };

    const targets: RowShape[] = [];

    if (qrId) {
      const { data } = await supabaseAdmin
        .from('qr_codes')
        .select('id, short_code, public_domain, org_slug, external_owner_ref, content_data, style_options')
        .eq('id', qrId)
        .maybeSingle();
      if (data) targets.push(data as RowShape);
    }

    if (targets.length === 0 && slug) {
      const { data } = await supabaseAdmin
        .from('qr_codes')
        .select('id, short_code, public_domain, org_slug, external_owner_ref, content_data, style_options')
        .eq('short_code', slug)
        .eq('public_domain', domain)
        .limit(5);
      if (Array.isArray(data)) {
        targets.push(...(data as RowShape[]));
      }
    }

    // Filter keamanan: admin partner boleh menghapus milik org-nya, non-admin wajib cocok external_owner_ref
    const authorizedTargets = targets.filter((row) => {
      const rowDomain = (row.public_domain || '').toLowerCase();
      const rowOrg = (row.org_slug || '').toLowerCase();
      const domainOrOrgMatch = rowDomain === domain || rowOrg === orgSlug;
      if (!domainOrOrgMatch) return false;

      if (body.actor_role === 'admin') return true;
      if (!externalUserId || !row.external_owner_ref) return false;
      return String(row.external_owner_ref) === externalUserId;
    });

    const deletedIds: string[] = [];
    const deletedStorageFiles: string[] = [];

    for (const row of authorizedTargets) {
      const removed = await removeQRStorageImages(
        supabaseAdmin,
        row.content_data,
        row.style_options
      );
      deletedStorageFiles.push(...removed);

      const { error: delErr } = await supabaseAdmin
        .from('qr_codes')
        .delete()
        .eq('id', row.id);

      if (!delErr) {
        deletedIds.push(row.id);
      }
    }

    return jsonResponse({
      ok: true,
      deletedCount: deletedIds.length,
      deletedIds,
      deletedStorageFiles,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menghapus data QR partner.',
      },
      500
    );
  }
}

export async function GET(): Promise<Response> {
  return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405);
}
