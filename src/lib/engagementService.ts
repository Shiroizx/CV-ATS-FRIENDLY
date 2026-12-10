import { supabase } from './supabase';
import { getOrCreateVisitorSessionId } from './visitorTracker';

export type GuideEventType = 'view' | 'share' | 'cta_click';
export type ServiceKey = 'cv_ats' | 'creative_cv' | 'portfolio' | 'cek_cv' | 'qr_generator';

export const SERVICE_DISPLAY_LABELS: Record<ServiceKey, string> = {
  cv_ats: 'CV ATS Builder',
  creative_cv: 'Creative Management CV',
  portfolio: 'Portfolio Deck Builder',
  cek_cv: 'Cek Kualitas CV',
  qr_generator: 'QR Code & vCard',
};

export interface GuidePublicStats {
  slug: string;
  human_views: number;
  bot_views: number;
  shares: number;
  cta_clicks: number;
  likes_count: number;
  comments_count: number;
}

export interface GuideCommentItem {
  id: string;
  slug: string;
  author_name: string;
  comment_text: string;
  visitor_kind: 'user' | 'guest';
  is_visible?: boolean;
  created_at: string;
}

export interface ServiceFeedbackItem {
  id: string;
  service_key: ServiceKey;
  action_label: string;
  rating: number;
  comment: string;
  author_name: string;
  visitor_kind: 'user' | 'guest';
  user_email?: string;
  created_at: string;
}

export interface AdminEngagementPayload {
  needsSqlSetup: boolean;
  guideStats: GuidePublicStats[];
  comments: GuideCommentItem[];
  feedback: ServiceFeedbackItem[];
}

function collectClientSignals() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { webdriver: false, headlessSignals: 0, interactionEvents: 0, activeSeconds: 0 };
  }
  const nav = navigator as Navigator & { webdriver?: boolean };
  let headlessSignals = 0;
  if (!Array.isArray(navigator.languages) || navigator.languages.length === 0) headlessSignals += 1;
  if (window.innerWidth === 0 && window.innerHeight === 0) headlessSignals += 1;

  return {
    webdriver: Boolean(nav.webdriver),
    headlessSignals,
    interactionEvents: 1,
    activeSeconds: Math.min(600, Math.round(performance.now() / 1000)),
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Abaikan jika sesi belum tersedia
  }
  return headers;
}

export function getPersistentVisitorKey(): string {
  const KEY = 'fb_persistent_visitor_key';
  try {
    const existing = localStorage.getItem(KEY);
    if (existing && existing.startsWith('vk_')) return existing;
    const generated = `vk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY, generated);
    return generated;
  } catch {
    return getOrCreateVisitorSessionId();
  }
}

export async function trackGuideEvent(params: {
  slug: string;
  eventType: GuideEventType;
  ctaTarget?: string;
  interactionEvents?: number;
  activeSeconds?: number;
}): Promise<void> {
  if (typeof window === 'undefined' || !params.slug) return;

  if (params.eventType === 'view') {
    const dedupKey = `fb_guide_viewed_${params.slug}`;
    try {
      if (sessionStorage.getItem(dedupKey) === '1') return;
      sessionStorage.setItem(dedupKey, '1');
    } catch {
      // Lanjutkan jika sessionStorage dibatasi
    }
  }

  try {
    const headers = await getAuthHeaders();
    const signals = collectClientSignals();
    await fetch('/api/engagement', {
      method: 'POST',
      headers,
      keepalive: true,
      body: JSON.stringify({
        action: 'track',
        slug: params.slug,
        eventType: params.eventType,
        ctaTarget: params.ctaTarget || '',
        sessionId: getOrCreateVisitorSessionId(),
        sessionKey: getPersistentVisitorKey(),
        webdriver: signals.webdriver,
        headlessSignals: signals.headlessSignals,
        interactionEvents: params.interactionEvents ?? signals.interactionEvents,
        activeSeconds: params.activeSeconds ?? signals.activeSeconds,
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    // Jangan ganggu pengalaman membaca pengguna
  }
}

export async function fetchAllPublicGuideStats(): Promise<Record<string, GuidePublicStats>> {
  try {
    const res = await fetch('/api/engagement', { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return {};
    const payload = (await res.json()) as { ok?: boolean; statsList?: GuidePublicStats[] };
    if (!payload.ok || !Array.isArray(payload.statsList)) return {};
    const map: Record<string, GuidePublicStats> = {};
    for (const row of payload.statsList) {
      if (row?.slug) {
        map[row.slug] = {
          slug: row.slug,
          human_views: Number(row.human_views) || 0,
          bot_views: Number(row.bot_views) || 0,
          shares: Number(row.shares) || 0,
          cta_clicks: Number(row.cta_clicks) || 0,
          likes_count: Number(row.likes_count) || 0,
          comments_count: Number(row.comments_count) || 0,
        };
      }
    }
    return map;
  } catch {
    return {};
  }
}

export async function fetchGuideInteractions(slug: string): Promise<{
  stats: GuidePublicStats;
  likedByMe: boolean;
  comments: GuideCommentItem[];
}> {
  const empty: GuidePublicStats = {
    slug,
    human_views: 0,
    bot_views: 0,
    shares: 0,
    cta_clicks: 0,
    likes_count: 0,
    comments_count: 0,
  };
  try {
    const headers = await getAuthHeaders();
    const sessionKey = encodeURIComponent(getPersistentVisitorKey());
    const res = await fetch(`/api/engagement?slug=${encodeURIComponent(slug)}&sessionKey=${sessionKey}`, {
      headers,
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return { stats: empty, likedByMe: false, comments: [] };
    const data = (await res.json()) as {
      ok?: boolean;
      stats?: GuidePublicStats;
      likedByMe?: boolean;
      comments?: GuideCommentItem[];
    };
    return {
      stats: data.stats || empty,
      likedByMe: Boolean(data.likedByMe),
      comments: Array.isArray(data.comments) ? data.comments : [],
    };
  } catch {
    return { stats: empty, likedByMe: false, comments: [] };
  }
}

export async function toggleGuideLike(slug: string): Promise<{
  ok: boolean;
  liked: boolean;
  likesCount: number;
  error?: string;
}> {
  const headers = await getAuthHeaders();
  const signals = collectClientSignals();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      action: 'like',
      slug,
      sessionKey: getPersistentVisitorKey(),
      sessionId: getOrCreateVisitorSessionId(),
      ...signals,
      interactionEvents: 3,
      activeSeconds: Math.max(2, signals.activeSeconds),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    liked?: boolean;
    likesCount?: number;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    return { ok: false, liked: false, likesCount: 0, error: data.error || 'Gagal menyimpan like.' };
  }
  return {
    ok: true,
    liked: Boolean(data.liked),
    likesCount: Number(data.likesCount) || 0,
  };
}

export async function submitGuideComment(params: {
  slug: string;
  authorName: string;
  commentText: string;
}): Promise<{ ok: boolean; comment?: GuideCommentItem; error?: string }> {
  const headers = await getAuthHeaders();
  const signals = collectClientSignals();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      action: 'comment',
      slug: params.slug,
      authorName: params.authorName,
      commentText: params.commentText,
      sessionKey: getPersistentVisitorKey(),
      sessionId: getOrCreateVisitorSessionId(),
      ...signals,
      interactionEvents: 5,
      activeSeconds: Math.max(3, signals.activeSeconds),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    comment?: GuideCommentItem;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.comment) {
    return { ok: false, error: data.error || 'Gagal mengirim komentar.' };
  }
  return { ok: true, comment: data.comment };
}

export async function submitServiceFeedback(params: {
  serviceKey: ServiceKey;
  actionLabel: string;
  rating: number;
  comment: string;
  authorName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const headers = await getAuthHeaders();
  const signals = collectClientSignals();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      action: 'feedback',
      serviceKey: params.serviceKey,
      actionLabel: params.actionLabel,
      rating: params.rating,
      comment: params.comment,
      authorName: params.authorName,
      sessionKey: getPersistentVisitorKey(),
      sessionId: getOrCreateVisitorSessionId(),
      ...signals,
      interactionEvents: 5,
      activeSeconds: Math.max(3, signals.activeSeconds),
    }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || 'Gagal mengirim penilaian.' };
  }
  return { ok: true };
}

export function canPromptServiceRating(serviceKey: ServiceKey): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(`fb_rated_prompt_${serviceKey}`) !== '1';
  } catch {
    return true;
  }
}

export function markServiceRatingPrompted(serviceKey: ServiceKey): void {
  try {
    sessionStorage.setItem(`fb_rated_prompt_${serviceKey}`, '1');
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
}

export function canPromptGuideEndModal(slug: string): boolean {
  if (typeof window === 'undefined' || !slug) return false;
  try {
    return sessionStorage.getItem(`fb_guide_end_modal_${slug}`) !== '1';
  } catch {
    return true;
  }
}

export function markGuideEndModalPrompted(slug: string): void {
  try {
    sessionStorage.setItem(`fb_guide_end_modal_${slug}`, '1');
  } catch {
    // Abaikan jika sessionStorage dibatasi
  }
}

export async function fetchAdminEngagement(): Promise<AdminEngagementPayload> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/engagement?admin=1', { headers });
  const data = (await res.json().catch(() => ({}))) as Partial<AdminEngagementPayload> & {
    ok?: boolean;
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal memuat data engagement admin.');
  }
  return {
    needsSqlSetup: Boolean(data.needsSqlSetup),
    guideStats: Array.isArray(data.guideStats) ? data.guideStats : [],
    comments: Array.isArray(data.comments) ? data.comments : [],
    feedback: Array.isArray(data.feedback) ? data.feedback : [],
  };
}

export async function adminToggleCommentVisibility(id: string, isVisible: boolean): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'admin_toggle_comment', id, isVisible }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal memperbarui visibilitas komentar.');
  }
}

export async function adminDeleteComment(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'admin_delete_comment', id }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal menghapus komentar.');
  }
}

export async function adminDeleteServiceFeedback(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/engagement', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'admin_delete_feedback', id }),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Gagal menghapus ulasan layanan.');
  }
}
