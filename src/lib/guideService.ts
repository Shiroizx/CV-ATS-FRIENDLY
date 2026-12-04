import { CAREER_GUIDES } from '../data/careerGuides';
import type { CareerGuide, GuideFaqItem, GuideSection } from '../data/careerGuidesData.d.ts';
import { getJakartaDateString } from './deviceInfo';
import {
  getGuideEffectiveContentHtml,
  selectPublicGuidesFromRpcResult,
} from './guideSeoCore.js';
import { supabase } from './supabase';

export interface AdminGuideFormValues {
  id?: string;
  slug: string;
  title: string;
  seoTitle: string;
  category: string;
  badge: string;
  readMinutes: number;
  displayOrder: number;
  isFeatured: boolean;
  isPublished: boolean;
  publishedAt: string;
  updatedAt: string;
  author: string;
  authorTitle: string;
  authorSpecialty: string;
  authorBio: string;
  coverImageUrl: string;
  coverImageAlt: string;
  coverImageCaption: string;
  excerpt: string;
  metaDescription: string;
  ctaLabel: string;
  ctaPath: string;
  executivePoints: string[];
  keyTakeaways: string[];
  focusKeywords: string[];
  keywords: string[];
  contentHtml: string;
  sections: GuideSection[];
  faqs: GuideFaqItem[];
}

export interface AdminGuidesListResponse {
  ok: boolean;
  items: CareerGuide[];
  hasAnyRows: boolean;
}

const PUBLIC_CACHE_TTL_MS = 60_000;
let cachedPublicGuides: { items: CareerGuide[]; expiresAt: number } | null = null;
let inflightPublicPromise: Promise<CareerGuide[]> | null = null;

export function invalidatePublicGuidesCache(): void {
  cachedPublicGuides = null;
  inflightPublicPromise = null;
}

export function createEmptyGuideDraft(): AdminGuideFormValues {
  const todayWib = getJakartaDateString();
  return {
    slug: '',
    title: '',
    seoTitle: '',
    category: 'CV & ATS',
    badge: '',
    readMinutes: 5,
    displayOrder: 0,
    isFeatured: false,
    isPublished: true,
    publishedAt: todayWib,
    updatedAt: todayWib,
    author: 'Tim Redaksi FreeBuild CV',
    authorTitle: 'Tim Redaksi & Career Research',
    authorSpecialty: 'CV ATS & Strategi Rekrutmen Indonesia',
    authorBio: 'Menyusun panduan praktis berbasis standar ATS dan praktik rekrutmen modern di Indonesia.',
    coverImageUrl: '',
    coverImageAlt: '',
    coverImageCaption: '',
    excerpt: '',
    metaDescription: '',
    ctaLabel: 'Buat CV ATS Gratis Sekarang',
    ctaPath: '/builder',
    executivePoints: [],
    keyTakeaways: [],
    focusKeywords: ['', '', ''],
    keywords: [],
    contentHtml: '',
    sections: [],
    faqs: [{ q: '', a: '' }],
  };
}

export function guideToFormValues(guide: CareerGuide): AdminGuideFormValues {
  const todayWib = getJakartaDateString();
  const focus = [...(guide.focusKeywords || guide.keywords || [])].slice(0, 3);
  while (focus.length < 3) focus.push('');

  const derivedHtml = getGuideEffectiveContentHtml(guide);

  return {
    id: guide.id,
    slug: guide.slug,
    title: guide.title,
    seoTitle: guide.seoTitle || '',
    category: guide.category || 'CV & ATS',
    badge: guide.badge || '',
    readMinutes: guide.readMinutes || 5,
    displayOrder: guide.displayOrder ?? 0,
    isFeatured: Boolean(guide.isFeatured),
    isPublished: guide.isPublished !== false,
    publishedAt: guide.publishedAt || todayWib,
    updatedAt: guide.updatedAt || todayWib,
    author: guide.author || 'Tim Redaksi FreeBuild CV',
    authorTitle: guide.authorTitle || '',
    authorSpecialty: guide.authorSpecialty || '',
    authorBio: guide.authorBio || '',
    coverImageUrl: guide.coverImageUrl || '',
    coverImageAlt: guide.coverImageAlt || '',
    coverImageCaption: guide.coverImageCaption || '',
    excerpt: guide.subtitle || guide.metaDescription || '',
    metaDescription: guide.metaDescription || guide.subtitle || '',
    ctaLabel: guide.ctaLabel || 'Buat CV ATS Gratis Sekarang',
    ctaPath: guide.ctaPath || '/builder',
    executivePoints: guide.executivePoints || [],
    keyTakeaways: guide.keyTakeaways || [],
    focusKeywords: focus,
    keywords: guide.keywords || [],
    contentHtml: derivedHtml,
    sections: guide.sections || [],
    faqs: guide.faqs && guide.faqs.length > 0 ? guide.faqs : [],
  };
}

export async function fetchPublicCareerGuides(options?: {
  forceRefresh?: boolean;
}): Promise<CareerGuide[]> {
  if (!options?.forceRefresh && cachedPublicGuides && Date.now() < cachedPublicGuides.expiresAt) {
    return cachedPublicGuides.items;
  }

  if (!options?.forceRefresh && inflightPublicPromise) {
    return inflightPublicPromise;
  }

  if (!supabase) {
    return CAREER_GUIDES;
  }

  const run = (async () => {
    try {
      const { data, error } = await supabase.rpc('get_public_career_guides');
      if (error) {
        return CAREER_GUIDES;
      }
      const resolved = selectPublicGuidesFromRpcResult(data, CAREER_GUIDES);
      cachedPublicGuides = {
        items: resolved,
        expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS,
      };
      return resolved;
    } catch {
      return CAREER_GUIDES;
    } finally {
      inflightPublicPromise = null;
    }
  })();

  inflightPublicPromise = run;
  return run;
}

export async function fetchPublicGuideBySlug(slug: string): Promise<CareerGuide | null> {
  const guides = await fetchPublicCareerGuides();
  return guides.find((g) => g.slug === slug) || null;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  if (!supabase) {
    throw new Error('Konfigurasi Supabase belum aktif.');
  }
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error('Sesi login admin tidak ditemukan. Silakan masuk ulang.');
  }
  return {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

async function parseApiJson<T>(res: Response): Promise<T> {
  const raw = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    throw new Error(res.ok ? 'Respon server tidak valid.' : `Server error (${res.status}).`);
  }
  if (!res.ok || parsed.ok === false) {
    const msg =
      typeof parsed.error === 'string' && parsed.error
        ? parsed.error
        : `Permintaan gagal (${res.status}).`;
    throw new Error(msg);
  }
  return parsed as T;
}

export async function fetchAdminGuides(): Promise<AdminGuidesListResponse> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/admin-qr-domains?__scope=guides', {
    method: 'GET',
    headers: { Authorization: headers.Authorization },
  });
  return parseApiJson<AdminGuidesListResponse>(res);
}

export async function saveAdminGuide(
  payload: AdminGuideFormValues & { coverImageDataUrl?: string }
): Promise<{ ok: true; guide: CareerGuide }> {
  const headers = await getAdminAuthHeaders();
  const isUpdate = Boolean(payload.id);
  const res = await fetch('/api/admin-qr-domains?__scope=guides', {
    method: isUpdate ? 'PUT' : 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const result = await parseApiJson<{ ok: true; guide: CareerGuide }>(res);
  invalidatePublicGuidesCache();
  return result;
}

export async function deleteAdminGuide(id: string): Promise<void> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch(`/api/admin-qr-domains?__scope=guides&id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: headers.Authorization },
  });
  await parseApiJson<{ ok: true }>(res);
  invalidatePublicGuidesCache();
}

export async function seedDefaultGuidesToDb(): Promise<{ inserted: number; total: number }> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/admin-qr-domains?__scope=guides', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'seed-defaults' }),
  });
  const result = await parseApiJson<{ ok: true; inserted: number; total: number }>(res);
  invalidatePublicGuidesCache();
  return { inserted: result.inserted ?? 0, total: result.total ?? 0 };
}

export interface SyncBuiltinSeoResult {
  updated: number;
  skippedAlready100: number;
  skippedAlreadySynced: number;
  skippedCustom: number;
}

export async function syncBuiltinSeoGuidesToDb(): Promise<SyncBuiltinSeoResult> {
  const headers = await getAdminAuthHeaders();
  const res = await fetch('/api/admin-qr-domains?__scope=guides', {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'sync-seo-defaults' }),
  });
  const result = await parseApiJson<{ ok: true } & SyncBuiltinSeoResult>(res);
  invalidatePublicGuidesCache();
  return {
    updated: result.updated ?? 0,
    skippedAlready100: result.skippedAlready100 ?? 0,
    skippedAlreadySynced: result.skippedAlreadySynced ?? 0,
    skippedCustom: result.skippedCustom ?? 0,
  };
}
