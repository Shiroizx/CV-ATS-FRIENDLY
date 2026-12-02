import {
  createSupabaseAdmin,
  jsonResponse,
  notifyNaraWebhook,
  removeQRStorageImages,
} from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  readJsonBodyWithLimit,
} from './_security.js';

interface PartnerSyncBody {
  event?: 'saved' | 'deleted';
  qrId?: string;
}

/**
 * Endpoint server-side yang dipanggil setelah user menyimpan QR, atau saat user menghapus QR
 * (pada event 'deleted', server memverifikasi kepemilikan DB terlebih dahulu sebelum menghapus
 * baris DB, membersihkan Storage resmi milik baris tsb, lalu mengirim webhook terverifikasi).
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!bearer) {
      return jsonResponse({ ok: false, error: 'Token otentikasi Supabase diperlukan.' }, 401);
    }

    const supabaseAdmin = createSupabaseAdmin();
    if (!supabaseAdmin) {
      return jsonResponse({ ok: false, error: 'Supabase admin belum dikonfigurasi.' }, 500);
    }

    const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(bearer);
    if (authErr || !authData?.user) {
      return jsonResponse({ ok: false, error: 'Sesi pengguna tidak valid.' }, 401);
    }

    const caller = authData.user;
    const rl = await checkDistributedRateLimit({
      namespace: 'partner_sync',
      key: `${caller.id}:${getTrustedClientIp(request)}`,
      max: 30,
      windowSec: 60,
      supabaseAdmin,
    });
    if (!rl.allowed) {
      return jsonResponse(
        { ok: false, error: `Terlalu banyak permintaan sinkronisasi. Coba lagi dalam ${rl.retryAfterSeconds} detik.` },
        429
      );
    }

    const parsed = await readJsonBodyWithLimit<PartnerSyncBody & Record<string, unknown>>(request, 16384);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;

    if (body.event !== 'saved' && body.event !== 'deleted') {
      return jsonResponse({ ok: false, error: 'Event sinkronisasi tidak valid.' }, 400);
    }

    const qrId = typeof body.qrId === 'string' ? body.qrId.trim() : '';
    if (!qrId) {
      return jsonResponse({ ok: false, error: 'qrId wajib dikirim.' }, 400);
    }

    // Baca metadata partner hanya dari app_metadata (server-only, tidak bisa dipalsukan user)
    const callerAppMeta = (caller.app_metadata || {}) as Record<string, unknown>;
    const trustedLaravelUserId =
      typeof callerAppMeta.laravel_user_id === 'string' && callerAppMeta.laravel_user_id.trim()
        ? callerAppMeta.laravel_user_id.trim()
        : null;
    const nowSec = Math.floor(Date.now() / 1000);

    if (body.event === 'saved') {
      const { data: row, error: rowErr } = await supabaseAdmin
        .from('qr_codes')
        .select('id, short_code, public_domain, org_slug, external_owner_ref, qr_type, title, user_id')
        .eq('id', qrId)
        .eq('user_id', caller.id)
        .maybeSingle();

      if (rowErr || !row) {
        return jsonResponse({ ok: false, error: 'Data QR tidak ditemukan pada akun Anda.' }, 404);
      }

      const rowDomain = (row.public_domain || 'freebuildcv.tech').toLowerCase();
      const rowOrgSlug = (row.org_slug || '').toLowerCase();

      // Hanya baris DB yang benar-benar milik domain/org partner yang boleh memicu webhook
      if (rowDomain !== 'narainstitute.net' && rowOrgSlug !== 'narainstitute') {
        return jsonResponse({ ok: true, skipped: true });
      }

      const liveUrl = `https://${String(row.short_code).toLowerCase()}.${rowDomain}`;
      const externalUserId = row.external_owner_ref || trustedLaravelUserId || null;

      const webhookRes = await notifyNaraWebhook({
        event: 'saved',
        org_slug: rowOrgSlug || 'narainstitute',
        external_user_id: externalUserId,
        email: caller.email || null,
        qr_id: row.id,
        slug: String(row.short_code).toLowerCase(),
        domain: rowDomain,
        url: liveUrl,
        title: row.title,
        qr_type: row.qr_type,
        timestamp: nowSec,
      });

      return jsonResponse({ ok: true, synced: webhookRes.sent, webhook: webhookRes });
    }

    // Event 'deleted': VERIFIKASI kepemilikan DB terlebih dahulu sebelum hapus DB/Storage/Webhook!
    const { data: ownedRow, error: ownedErr } = await supabaseAdmin
      .from('qr_codes')
      .select(
        'id, user_id, short_code, public_domain, org_slug, external_owner_ref, qr_type, title, content_data, style_options'
      )
      .eq('id', qrId)
      .eq('user_id', caller.id)
      .maybeSingle();

    if (ownedErr || !ownedRow) {
      return jsonResponse(
        { ok: false, error: 'Data QR tidak ditemukan atau bukan milik akun Anda.' },
        404
      );
    }

    const { error: deleteErr } = await supabaseAdmin
      .from('qr_codes')
      .delete()
      .eq('id', ownedRow.id)
      .eq('user_id', caller.id);

    if (deleteErr) {
      return jsonResponse({ ok: false, error: 'Gagal menghapus data QR dari database.' }, 500);
    }

    const removedImages = await removeQRStorageImages(
      supabaseAdmin,
      ownedRow.content_data as Record<string, unknown> | null,
      ownedRow.style_options as Record<string, unknown> | null
    );

    const verifiedDomain = (ownedRow.public_domain || 'freebuildcv.tech').toLowerCase();
    const verifiedOrgSlug = (ownedRow.org_slug || '').toLowerCase();

    if (verifiedDomain !== 'narainstitute.net' && verifiedOrgSlug !== 'narainstitute') {
      return jsonResponse({ ok: true, deleted: true, skipped: true, removedImages });
    }

    const externalUserId = ownedRow.external_owner_ref || trustedLaravelUserId || null;

    const webhookRes = await notifyNaraWebhook({
      event: 'deleted',
      org_slug: verifiedOrgSlug || 'narainstitute',
      external_user_id: externalUserId,
      email: caller.email || null,
      qr_id: ownedRow.id,
      slug: String(ownedRow.short_code).toLowerCase(),
      domain: verifiedDomain,
      url: null,
      title: ownedRow.title || null,
      qr_type: ownedRow.qr_type || 'vcard',
      timestamp: nowSec,
    });

    return jsonResponse({
      ok: true,
      deleted: true,
      synced: webhookRes.sent,
      removedImages,
      webhook: webhookRes,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menyinkronkan data partner.',
      },
      500
    );
  }
}

export async function GET(): Promise<Response> {
  return jsonResponse({ ok: false, error: 'Method Not Allowed' }, 405);
}
