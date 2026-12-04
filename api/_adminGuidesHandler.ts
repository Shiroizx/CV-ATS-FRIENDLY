import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import {
  buildSeedDbRowsFromBuiltInGuides,
  decodeAndValidateWebpDataUrl,
  extractStoragePathFromPublicUrl,
  getJakartaTodayDateString,
  mapDbRowToCareerGuide,
  selectBuiltInSeoSyncUpdates,
  validateAndBuildGuideDbPayload,
} from './_guideMapper.js';
import { createSupabaseAdmin, jsonResponse } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  isAdminAppUser,
  isTrustedRequestOrigin,
  readJsonBodyWithLimit,
} from './_security.js';

const GUIDE_BUCKET = 'panduan-images';
const MAX_GUIDE_BODY_BYTES = 1400 * 1024;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type AdminSupabaseClient = NonNullable<ReturnType<typeof createSupabaseAdmin>>;

type AdminCallerResult =
  | { ok: false; response: Response; supabaseAdmin?: AdminSupabaseClient }
  | { ok: true; response?: Response; supabaseAdmin: AdminSupabaseClient };

async function requireAdminCaller(request: Request): Promise<AdminCallerResult> {
  if (request.method !== 'GET' && !isTrustedRequestOrigin(request)) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: 'Origin permintaan tidak diizinkan.' }, 403),
    };
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearer) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: 'Token otentikasi diperlukan.' }, 401),
    };
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return {
      ok: false,
      response: jsonResponse(
        { ok: false, error: 'Konfigurasi SUPABASE_SERVICE_ROLE_KEY di server belum lengkap.' },
        500
      ),
    };
  }

  const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(bearer);
  if (authErr || !authData?.user) {
    return { ok: false, response: jsonResponse({ ok: false, error: 'Sesi admin tidak valid.' }, 401) };
  }

  if (!isAdminAppUser(authData.user)) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: 'Akses ditolak: khusus Admin FreeBuild CV.' }, 403),
    };
  }

  const rl = await checkDistributedRateLimit({
    namespace: 'admin_guides',
    key: `${authData.user.id}:${getTrustedClientIp(request)}`,
    max: request.method === 'GET' ? 60 : 30,
    windowSec: 60,
    supabaseAdmin,
  });

  if (!rl.allowed) {
    return {
      ok: false,
      response: jsonResponse(
        {
          ok: false,
          error: `Terlalu banyak permintaan admin. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        },
        429
      ),
    };
  }

  return { ok: true, supabaseAdmin };
}

type UploadCoverResult =
  | { ok: true; publicUrl: string; storagePath: string; error?: string }
  | { ok: false; publicUrl?: string; storagePath?: string; error: string };

async function uploadGuideCoverWebp(
  supabaseAdmin: AdminSupabaseClient,
  slug: string,
  coverImageDataUrl: string
): Promise<UploadCoverResult> {
  const decoded = decodeAndValidateWebpDataUrl(coverImageDataUrl);
  if (!decoded.ok) {
    return { ok: false, error: decoded.error };
  }

  const filePath = `guides/${slug}-${Date.now()}.webp`;
  const { error: uploadErr } = await supabaseAdmin.storage
    .from(GUIDE_BUCKET)
    .upload(filePath, decoded.buffer, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: true,
    });

  if (uploadErr) {
    return { ok: false, error: `Gagal mengunggah gambar sampul: ${uploadErr.message}` };
  }

  const { data } = supabaseAdmin.storage.from(GUIDE_BUCKET).getPublicUrl(filePath);
  if (!data?.publicUrl) {
    await supabaseAdmin.storage.from(GUIDE_BUCKET).remove([filePath]).catch(() => {});
    return { ok: false, error: 'Gagal mendapatkan URL publik foto sampul.' };
  }

  return { ok: true, publicUrl: data.publicUrl, storagePath: filePath };
}

async function cleanupGuideCoverUrl(
  supabaseAdmin: AdminSupabaseClient,
  oldUrl: string | null | undefined,
  currentUrl?: string | null
) {
  if (!oldUrl || oldUrl === currentUrl) return;
  const relPath = extractStoragePathFromPublicUrl(oldUrl, GUIDE_BUCKET);
  if (!relPath) return;
  await supabaseAdmin.storage.from(GUIDE_BUCKET).remove([relPath]).catch(() => {});
}

export async function handleAdminGuidesGet(request: Request): Promise<Response> {
  const auth = await requireAdminCaller(request);
  if (!auth.ok) return auth.response;
  const { supabaseAdmin } = auth;

  const { data, error } = await supabaseAdmin
    .from('career_guides')
    .select('*')
    .order('is_featured', { ascending: false })
    .order('display_order', { ascending: true })
    .order('published_at', { ascending: false })
    .order('updated_at', { ascending: false });

  if (error) {
    return jsonResponse(
      { ok: false, error: `Gagal memuat panduan dari database: ${error.message}` },
      500
    );
  }

  const rows = Array.isArray(data) ? data : [];
  return jsonResponse({
    ok: true,
    hasAnyRows: rows.length > 0,
    items: rows.map((row) => mapDbRowToCareerGuide(row as Record<string, unknown>)),
  });
}

export async function handleAdminGuidesPost(request: Request): Promise<Response> {
  const auth = await requireAdminCaller(request);
  if (!auth.ok) return auth.response;
  const { supabaseAdmin } = auth;

  const bodyRes = await readJsonBodyWithLimit<Record<string, unknown>>(request, MAX_GUIDE_BODY_BYTES);
  if (!bodyRes.ok) return bodyRes.response;
  const body = bodyRes.data;

  if (body.action === 'seed-defaults') {
    const seedRows = buildSeedDbRowsFromBuiltInGuides(CAREER_GUIDES);
    const { data, error } = await supabaseAdmin
      .from('career_guides')
      .upsert(seedRows, { onConflict: 'slug', ignoreDuplicates: true })
      .select('id');

    if (error) {
      return jsonResponse({ ok: false, error: `Gagal mengimpor panduan bawaan: ${error.message}` }, 500);
    }

    const { count } = await supabaseAdmin
      .from('career_guides')
      .select('id', { count: 'exact', head: true });

    return jsonResponse({
      ok: true,
      inserted: Array.isArray(data) ? data.length : 0,
      total: typeof count === 'number' ? count : seedRows.length,
    });
  }

  if (body.action === 'sync-seo-defaults') {
    const { data: existingRows, error: fetchErr } = await supabaseAdmin
      .from('career_guides')
      .select('*');

    if (fetchErr) {
      return jsonResponse(
        { ok: false, error: `Gagal memuat data panduan untuk sinkronisasi SEO: ${fetchErr.message}` },
        500
      );
    }

    const rows = Array.isArray(existingRows) ? (existingRows as Array<Record<string, unknown>>) : [];
    const plan = selectBuiltInSeoSyncUpdates(rows, CAREER_GUIDES, getJakartaTodayDateString());

    for (const item of plan.updates) {
      const { error: updErr } = await supabaseAdmin
        .from('career_guides')
        .update(item.patch)
        .eq('id', item.id);

      if (updErr) {
        return jsonResponse(
          {
            ok: false,
            error: `Gagal menyinkronkan SEO untuk "${item.slug}": ${updErr.message}`,
          },
          500
        );
      }
    }

    return jsonResponse({
      ok: true,
      updated: plan.updates.length,
      skippedAlready100: plan.skippedAlready100.length,
      skippedAlreadySynced: plan.skippedAlreadySynced.length,
      skippedCustom: plan.skippedCustom.length,
    });
  }

  const validated = validateAndBuildGuideDbPayload(body);
  if (!validated.valid) {
    return jsonResponse({ ok: false, error: validated.error }, 400);
  }

  let uploadedStoragePath: string | null = null;
  if (typeof body.coverImageDataUrl === 'string' && body.coverImageDataUrl.trim()) {
    const upload = await uploadGuideCoverWebp(
      supabaseAdmin,
      String(validated.payload.slug),
      body.coverImageDataUrl
    );
    if (!upload.ok) {
      return jsonResponse({ ok: false, error: upload.error }, 400);
    }
    validated.payload.cover_image_url = upload.publicUrl;
    uploadedStoragePath = upload.storagePath;
  }

  const { data, error } = await supabaseAdmin
    .from('career_guides')
    .insert(validated.payload)
    .select('*')
    .single();

  if (error || !data) {
    if (uploadedStoragePath) {
      await supabaseAdmin.storage.from(GUIDE_BUCKET).remove([uploadedStoragePath]).catch(() => {});
    }
    if (error?.code === '23505') {
      return jsonResponse(
        {
          ok: false,
          error: `URL slug "${String(validated.payload.slug)}" sudah digunakan panduan lain.`,
        },
        409
      );
    }
    return jsonResponse(
      { ok: false, error: `Gagal menyimpan panduan baru: ${error?.message || 'Unknown error'}` },
      500
    );
  }

  return jsonResponse(
    {
      ok: true,
      guide: mapDbRowToCareerGuide(data as Record<string, unknown>),
    },
    201
  );
}

export async function handleAdminGuidesPut(request: Request): Promise<Response> {
  const auth = await requireAdminCaller(request);
  if (!auth.ok) return auth.response;
  const { supabaseAdmin } = auth;

  const bodyRes = await readJsonBodyWithLimit<Record<string, unknown>>(request, MAX_GUIDE_BODY_BYTES);
  if (!bodyRes.ok) return bodyRes.response;
  const body = bodyRes.data;

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!UUID_REGEX.test(id)) {
    return jsonResponse({ ok: false, error: 'ID panduan tidak valid.' }, 400);
  }

  const validated = validateAndBuildGuideDbPayload(body, { refreshUpdatedAt: true });
  if (!validated.valid) {
    return jsonResponse({ ok: false, error: validated.error }, 400);
  }

  const { data: existingRow, error: existingErr } = await supabaseAdmin
    .from('career_guides')
    .select('id, cover_image_url')
    .eq('id', id)
    .maybeSingle();

  if (existingErr) {
    return jsonResponse({ ok: false, error: `Gagal memeriksa data panduan: ${existingErr.message}` }, 500);
  }
  if (!existingRow) {
    return jsonResponse({ ok: false, error: 'Panduan tidak ditemukan di database.' }, 404);
  }

  const previousCoverUrl =
    typeof existingRow.cover_image_url === 'string' ? existingRow.cover_image_url : null;

  let uploadedStoragePath: string | null = null;
  if (typeof body.coverImageDataUrl === 'string' && body.coverImageDataUrl.trim()) {
    const upload = await uploadGuideCoverWebp(
      supabaseAdmin,
      String(validated.payload.slug),
      body.coverImageDataUrl
    );
    if (!upload.ok) {
      return jsonResponse({ ok: false, error: upload.error }, 400);
    }
    validated.payload.cover_image_url = upload.publicUrl;
    uploadedStoragePath = upload.storagePath;
  }

  const { data, error } = await supabaseAdmin
    .from('career_guides')
    .update(validated.payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    if (uploadedStoragePath) {
      await supabaseAdmin.storage.from(GUIDE_BUCKET).remove([uploadedStoragePath]).catch(() => {});
    }
    if (error?.code === '23505') {
      return jsonResponse(
        {
          ok: false,
          error: `URL slug "${String(validated.payload.slug)}" sudah digunakan panduan lain.`,
        },
        409
      );
    }
    return jsonResponse(
      { ok: false, error: `Gagal memperbarui panduan: ${error?.message || 'Unknown error'}` },
      500
    );
  }

  const newCoverUrl =
    typeof validated.payload.cover_image_url === 'string' ? validated.payload.cover_image_url : null;
  await cleanupGuideCoverUrl(supabaseAdmin, previousCoverUrl, newCoverUrl);

  return jsonResponse({
    ok: true,
    guide: mapDbRowToCareerGuide(data as Record<string, unknown>),
  });
}

export async function handleAdminGuidesDelete(request: Request): Promise<Response> {
  const auth = await requireAdminCaller(request);
  if (!auth.ok) return auth.response;
  const { supabaseAdmin } = auth;

  const url = new URL(request.url);
  const queryId = (url.searchParams.get('id') || '').trim();
  let targetId = queryId;

  if (!targetId) {
    const bodyRes = await readJsonBodyWithLimit<Record<string, unknown>>(request, 16 * 1024);
    if (bodyRes.ok && typeof bodyRes.data.id === 'string') {
      targetId = bodyRes.data.id.trim();
    }
  }

  if (!UUID_REGEX.test(targetId)) {
    return jsonResponse({ ok: false, error: 'ID panduan untuk dihapus tidak valid.' }, 400);
  }

  const { data: existingRow } = await supabaseAdmin
    .from('career_guides')
    .select('id, cover_image_url')
    .eq('id', targetId)
    .maybeSingle();

  const { error } = await supabaseAdmin.from('career_guides').delete().eq('id', targetId);
  if (error) {
    return jsonResponse({ ok: false, error: `Gagal menghapus panduan: ${error.message}` }, 500);
  }

  await cleanupGuideCoverUrl(
    supabaseAdmin,
    typeof existingRow?.cover_image_url === 'string' ? existingRow.cover_image_url : null,
    null
  );

  return jsonResponse({ ok: true });
}
