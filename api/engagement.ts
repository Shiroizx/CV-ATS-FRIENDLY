import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdmin, jsonResponse } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  isAdminAppUser,
  isTrustedRequestOrigin,
  readJsonBodyWithLimit,
} from './_security.js';
import {
  evaluateServerBotSignals,
  extractServerRequestMeta,
  recordAndCountIpBurst,
} from './_visitorServer.js';

const VALID_EVENT_TYPES = new Set(['view', 'share', 'cta_click']);
const VALID_SERVICES = new Set(['cv_ats', 'creative_cv', 'portfolio', 'cek_cv', 'qr_generator']);
const SAFE_SLUG_RE = /^[a-z0-9][a-z0-9-]{1,118}[a-z0-9]$/i;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.split('\0').join('').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanSlug(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().toLowerCase();
  return SAFE_SLUG_RE.test(trimmed) ? trimmed : '';
}

async function resolveCallerUser(
  request: Request,
  supabaseAdmin: SupabaseClient
): Promise<{ userId: string; email: string; isAdmin: boolean } | null> {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearer || bearer.length > 4096) return null;

  try {
    const { data, error } = await supabaseAdmin.auth.getUser(bearer);
    if (error || !data?.user) return null;
    return {
      userId: data.user.id,
      email: (data.user.email || '').trim(),
      isAdmin: isAdminAppUser(data.user),
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request): Promise<Response> {
  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return jsonResponse({ ok: false, error: 'Database belum dikonfigurasi.' }, 500);
  }

  const url = new URL(request.url);
  const isAdminScope = url.searchParams.get('admin') === '1';

  if (isAdminScope) {
    const caller = await resolveCallerUser(request, supabaseAdmin);
    if (!caller) {
      return jsonResponse({ ok: false, error: 'Silakan login terlebih dahulu.' }, 401);
    }
    if (!caller.isAdmin) {
      return jsonResponse({ ok: false, error: 'Akses khusus admin.' }, 403);
    }

    const [statsRes, commentsRes, feedbackRes] = await Promise.all([
      supabaseAdmin.rpc('get_public_guide_stats'),
      supabaseAdmin
        .from('guide_comments')
        .select('id, slug, author_name, comment_text, visitor_kind, is_visible, created_at')
        .order('created_at', { ascending: false })
        .limit(150),
      supabaseAdmin
        .from('service_feedback')
        .select('id, service_key, action_label, rating, comment, author_name, visitor_kind, user_email, created_at')
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

    const missingTable =
      statsRes.error?.code === '42883' ||
      commentsRes.error?.code === '42P01' ||
      feedbackRes.error?.code === '42P01';

    if (missingTable) {
      return jsonResponse({
        ok: true,
        needsSqlSetup: true,
        guideStats: [],
        comments: [],
        feedback: [],
      });
    }

    return jsonResponse({
      ok: true,
      needsSqlSetup: false,
      guideStats: Array.isArray(statsRes.data) ? statsRes.data : [],
      comments: Array.isArray(commentsRes.data) ? commentsRes.data : [],
      feedback: Array.isArray(feedbackRes.data) ? feedbackRes.data : [],
    });
  }

  const slug = cleanSlug(url.searchParams.get('slug'));
  const sessionKey = cleanText(url.searchParams.get('sessionKey'), 96);

  const statsRes = await supabaseAdmin.rpc('get_public_guide_stats');
  if (statsRes.error) {
    return jsonResponse({ ok: true, statsList: [], comments: [], likedByMe: false });
  }

  const statsList = Array.isArray(statsRes.data) ? statsRes.data : [];
  if (!slug) {
    return jsonResponse({ ok: true, statsList });
  }

  const guideStat = statsList.find((item: { slug?: string }) => item.slug === slug) || {
    slug,
    human_views: 0,
    bot_views: 0,
    shares: 0,
    cta_clicks: 0,
    likes_count: 0,
    comments_count: 0,
  };

  const caller = await resolveCallerUser(request, supabaseAdmin);
  const effectiveSessionKey = caller ? `user:${caller.userId}` : sessionKey;

  const [commentsRes, likeRes] = await Promise.all([
    supabaseAdmin
      .from('guide_comments')
      .select('id, slug, author_name, comment_text, visitor_kind, created_at')
      .eq('slug', slug)
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(50),
    effectiveSessionKey
      ? supabaseAdmin
          .from('guide_likes')
          .select('id')
          .eq('slug', slug)
          .eq('session_key', effectiveSessionKey)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  return jsonResponse({
    ok: true,
    slug,
    stats: guideStat,
    likedByMe: Boolean(likeRes.data?.id),
    comments: Array.isArray(commentsRes.data) ? commentsRes.data : [],
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isTrustedRequestOrigin(request)) {
    return jsonResponse({ ok: false, error: 'Origin tidak diizinkan.' }, 403);
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (!supabaseAdmin) {
    return jsonResponse({ ok: false, error: 'Database belum dikonfigurasi.' }, 500);
  }

  const meta = extractServerRequestMeta(request);
  const rl = await checkDistributedRateLimit({
    namespace: 'engagement_ip',
    key: meta.ip,
    max: 45,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!rl.allowed) {
    return jsonResponse({ ok: false, error: 'Terlalu banyak permintaan. Coba sebentar lagi.' }, 429);
  }

  const parsed = await readJsonBodyWithLimit<Record<string, unknown>>(request, 8192);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;
  const action = cleanText(body.action, 32);
  const caller = await resolveCallerUser(request, supabaseAdmin);

  if (action.startsWith('admin_')) {
    if (!caller) return jsonResponse({ ok: false, error: 'Silakan login terlebih dahulu.' }, 401);
    if (!caller.isAdmin) return jsonResponse({ ok: false, error: 'Akses khusus admin.' }, 403);

    const id = cleanText(body.id, 64);
    if (!id) return jsonResponse({ ok: false, error: 'ID data wajib diisi.' }, 400);

    if (action === 'admin_toggle_comment') {
      const isVisible = Boolean(body.isVisible);
      const { error } = await supabaseAdmin
        .from('guide_comments')
        .update({ is_visible: isVisible })
        .eq('id', id);
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse({ ok: true, id, isVisible });
    }

    if (action === 'admin_delete_comment') {
      const { error } = await supabaseAdmin.from('guide_comments').delete().eq('id', id);
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse({ ok: true, id });
    }

    if (action === 'admin_delete_feedback') {
      const { error } = await supabaseAdmin.from('service_feedback').delete().eq('id', id);
      if (error) return jsonResponse({ ok: false, error: error.message }, 500);
      return jsonResponse({ ok: true, id });
    }

    return jsonResponse({ ok: false, error: 'Aksi admin tidak dikenal.' }, 400);
  }

  const burstCount = recordAndCountIpBurst(meta.ip);
  const botEval = evaluateServerBotSignals({
    isAuthenticated: Boolean(caller),
    userAgent: meta.userAgent,
    acceptLanguage: meta.acceptLanguage,
    webdriver: Boolean(body.webdriver),
    headlessSignals: typeof body.headlessSignals === 'number' ? body.headlessSignals : 0,
    interactionEvents: typeof body.interactionEvents === 'number' ? body.interactionEvents : 0,
    activeSeconds: typeof body.activeSeconds === 'number' ? body.activeSeconds : 0,
    burstCount,
    isPreviewEndpoint: false,
  });

  const sessionKey = caller
    ? `user:${caller.userId}`
    : cleanText(body.sessionKey || body.sessionId, 96) || `ip:${meta.ip}`;

  if (action === 'track') {
    const slug = cleanSlug(body.slug);
    const eventType = cleanText(body.eventType, 24);
    if (!slug || !VALID_EVENT_TYPES.has(eventType)) {
      return jsonResponse({ ok: false, error: 'Parameter tracking tidak valid.' }, 400);
    }

    const { error } = await supabaseAdmin.from('guide_engagement_events').insert({
      slug,
      event_type: eventType,
      session_id: cleanText(body.sessionId, 96),
      visitor_kind: botEval.visitorKind,
      classification: botEval.classification,
      is_bot: botEval.isBot,
      bot_score: botEval.botScore,
      detection_reason: botEval.reason,
      cta_target: cleanText(body.ctaTarget, 120),
      user_id: caller?.userId ?? null,
      ip_address: meta.ip,
    });

    if (error) {
      return jsonResponse({ ok: false, skipped: true, error: error.message }, 200);
    }

    return jsonResponse({
      ok: true,
      classification: botEval.classification,
      isBot: botEval.isBot,
    });
  }

  if (botEval.isBot && botEval.botScore >= 70) {
    return jsonResponse({ ok: false, error: 'Permintaan terdeteksi otomatis.' }, 403);
  }

  if (action === 'like') {
    const slug = cleanSlug(body.slug);
    if (!slug) return jsonResponse({ ok: false, error: 'Slug panduan tidak valid.' }, 400);

    const existing = await supabaseAdmin
      .from('guide_likes')
      .select('id')
      .eq('slug', slug)
      .eq('session_key', sessionKey)
      .maybeSingle();

    let liked = false;
    if (existing.data?.id) {
      await supabaseAdmin.from('guide_likes').delete().eq('id', existing.data.id);
      liked = false;
    } else {
      await supabaseAdmin.from('guide_likes').insert({
        slug,
        session_key: sessionKey,
        visitor_kind: botEval.visitorKind,
        user_id: caller?.userId ?? null,
      });
      liked = true;
    }

    const { count } = await supabaseAdmin
      .from('guide_likes')
      .select('id', { count: 'exact', head: true })
      .eq('slug', slug);

    return jsonResponse({
      ok: true,
      liked,
      likesCount: typeof count === 'number' ? count : 0,
    });
  }

  if (action === 'comment') {
    const slug = cleanSlug(body.slug);
    const commentText = cleanText(body.commentText, 800);
    const authorName = cleanText(body.authorName, 60) || (caller ? 'Pengguna Terdaftar' : 'Pengunjung');

    if (!slug) return jsonResponse({ ok: false, error: 'Slug panduan tidak valid.' }, 400);
    if (commentText.length < 3) {
      return jsonResponse({ ok: false, error: 'Komentar minimal 3 karakter.' }, 400);
    }
    if (/https?:\/\/|www\./i.test(commentText)) {
      return jsonResponse({ ok: false, error: 'Komentar tidak boleh berisi tautan URL.' }, 400);
    }

    const { data, error } = await supabaseAdmin
      .from('guide_comments')
      .insert({
        slug,
        author_name: authorName,
        comment_text: commentText,
        visitor_kind: botEval.visitorKind,
        user_id: caller?.userId ?? null,
        session_key: sessionKey,
        is_visible: true,
      })
      .select('id, slug, author_name, comment_text, visitor_kind, created_at')
      .single();

    if (error) return jsonResponse({ ok: false, error: error.message }, 500);
    return jsonResponse({ ok: true, comment: data });
  }

  if (action === 'feedback') {
    const serviceKey = cleanText(body.serviceKey, 32);
    const actionLabel = cleanText(body.actionLabel, 80);
    const ratingNum = typeof body.rating === 'number' ? Math.round(body.rating) : 0;
    const comment = cleanText(body.comment, 600);
    const authorName =
      cleanText(body.authorName, 60) || (caller ? 'Pengguna Terdaftar' : 'Tamu');

    if (!VALID_SERVICES.has(serviceKey)) {
      return jsonResponse({ ok: false, error: 'Jenis layanan tidak valid.' }, 400);
    }
    if (ratingNum < 1 || ratingNum > 5) {
      return jsonResponse({ ok: false, error: 'Penilaian harus antara 1 sampai 5 bintang.' }, 400);
    }

    const { error } = await supabaseAdmin.from('service_feedback').insert({
      service_key: serviceKey,
      action_label: actionLabel,
      rating: ratingNum,
      comment,
      author_name: authorName,
      visitor_kind: botEval.visitorKind,
      user_id: caller?.userId ?? null,
      user_email: caller?.email || '',
      session_key: sessionKey,
    });

    if (error) return jsonResponse({ ok: false, error: error.message }, 500);
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: 'Aksi tidak dikenal.' }, 400);
}
