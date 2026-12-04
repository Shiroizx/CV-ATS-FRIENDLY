import type { CareerGuide, GuideFaqItem, GuideSection } from '../src/data/careerGuidesData.d.ts';
import {
  GUIDE_TEXT_ALIGN_TAGS,
  ensureHeadingIdsInHtml,
  evaluateGuideSeoScore,
  extractSafeTextAlign,
  getGuideEffectiveContentHtml,
  getJakartaTodayDateString,
  mapDbRowToCareerGuide,
  sectionsToGuideHtml,
  selectPublicGuidesFromRpcResult,
  slugifyHeadingId,
} from '../src/lib/guideSeoCore.js';

export {
  getGuideEffectiveContentHtml,
  getJakartaTodayDateString,
  mapDbRowToCareerGuide,
  sectionsToGuideHtml,
  selectPublicGuidesFromRpcResult,
};

const ALLOWED_GUIDE_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'code',
  'pre',
  'hr',
]);

const STRIP_BLOCK_REGEX =
  /<(script|style|iframe|object|embed|svg|math|form|template|noscript|link|meta|textarea|title)\b[^>]*>[\s\S]*?<\/\1>/gi;
const STRIP_VOID_DANGEROUS_REGEX =
  /<(script|style|iframe|object|embed|svg|math|form|template|noscript|link|meta)\b[^>]*\/?>/gi;

const CTA_LABEL_BY_PATH: Record<string, string> = {
  '/builder': 'Buat CV ATS Gratis Sekarang',
  '/builder/creative-management': 'Coba Template Creative & Management',
  '/builder/portfolio': 'Susun Portfolio Deck Sekarang',
  '/cek-cv': 'Cek Skor CV Gratis',
  '/qr-generator': 'Buat QR Code & vCard Gratis',
  '/#templates': 'Bandingkan Template CV di Sini',
};

export const ALLOWED_GUIDE_CTA_PATHS = new Set(Object.keys(CTA_LABEL_BY_PATH));

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeSafeHref(rawHref: string): string | null {
  const controlStripped = Array.from(rawHref)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .replace(/&amp;|&#38;|&#x26;/gi, '&')
    .trim();
  if (!controlStripped) return null;
  if (/^(?:https?:\/\/|mailto:|#)/i.test(controlStripped)) {
    return controlStripped;
  }
  if (
    controlStripped.startsWith('/') &&
    !controlStripped.startsWith('//') &&
    !controlStripped.startsWith('/\\')
  ) {
    return controlStripped;
  }
  return null;
}

export function normalizeGuideSlug(raw: string): string {
  return slugifyHeadingId(raw);
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const result: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    result[name] = val;
  }
  return result;
}

export function sanitizeGuideHtmlServer(dirty: string): string {
  if (!dirty || typeof dirty !== 'string') return '';

  let working = dirty.replace(/<!--[\s\S]*?-->/g, '');
  let prev = '';
  while (working !== prev) {
    prev = working;
    working = working.replace(STRIP_BLOCK_REGEX, '');
  }
  working = working.replace(STRIP_VOID_DANGEROUS_REGEX, '');

  const cleaned = working.replace(/<\/?([a-zA-Z0-9]+)\b([^>]*)>/g, (rawTag, rawName: string, rawAttrs: string) => {
    const isClosing = rawTag.startsWith('</');
    const lowerName = rawName.toLowerCase();
    const mappedName = lowerName === 'h1' ? 'h2' : lowerName;

    if (!ALLOWED_GUIDE_TAGS.has(mappedName)) {
      return '';
    }
    if (isClosing) {
      return `</${mappedName}>`;
    }

    const attrs = parseAttributes(rawAttrs);
    const outAttrs: string[] = [];

    if (mappedName === 'a') {
      const safeHref = attrs.href ? sanitizeSafeHref(attrs.href) : null;
      if (safeHref) {
        outAttrs.push(`href="${escapeHtmlAttr(safeHref)}"`);
      }
      if (attrs.target === '_blank' && safeHref) {
        outAttrs.push('target="_blank"');
        outAttrs.push('rel="noopener noreferrer"');
      }
    } else if (mappedName === 'td' || mappedName === 'th') {
      const colspan = Number.parseInt(attrs.colspan ?? '', 10);
      const rowspan = Number.parseInt(attrs.rowspan ?? '', 10);
      if (Number.isFinite(colspan) && colspan >= 2 && colspan <= 20) {
        outAttrs.push(`colspan="${colspan}"`);
      }
      if (Number.isFinite(rowspan) && rowspan >= 2 && rowspan <= 20) {
        outAttrs.push(`rowspan="${rowspan}"`);
      }
    } else if (mappedName === 'h2' || mappedName === 'h3') {
      if (attrs.id) {
        const safeId = normalizeGuideSlug(attrs.id);
        if (safeId) outAttrs.push(`id="${safeId}"`);
      }
    }

    if (GUIDE_TEXT_ALIGN_TAGS.has(mappedName) && attrs.style) {
      const safeAlign = extractSafeTextAlign(attrs.style);
      if (safeAlign) {
        outAttrs.push(`style="text-align: ${safeAlign}"`);
      }
    }

    const closeOutput = mappedName === 'br' || mappedName === 'hr' ? '' : '';
    return outAttrs.length > 0
      ? `<${mappedName} ${outAttrs.join(' ')}>${closeOutput}`
      : `<${mappedName}>`;
  });

  return ensureHeadingIdsInHtml(cleaned).trim();
}

export function extractStoragePathFromPublicUrl(
  url: string,
  bucket = 'panduan-images'
): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) {
      return null;
    }
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const relPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length)).replace(/^\/+/, '');
    return relPath || null;
  } catch {
    return null;
  }
}

export function decodeAndValidateWebpDataUrl(
  dataUrl: string,
  maxBytes = 900 * 1024
): { ok: true; buffer: Buffer; error?: string } | { ok: false; buffer?: Buffer; error: string } {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return { ok: false, error: 'Data gambar WebP kosong.' };
  }
  const match = dataUrl.trim().match(/^data:image\/webp;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return {
      ok: false,
      error: 'Format foto sampul wajib berupa Data URL image/webp yang valid.',
    };
  }

  const base64Clean = match[1].replace(/\s+/g, '');
  let buffer: Buffer;
  try {
    buffer = Buffer.from(base64Clean, 'base64');
  } catch {
    return { ok: false, error: 'Gagal mendekode data gambar WebP.' };
  }

  if (buffer.length < 12) {
    return { ok: false, error: 'File gambar WebP rusak atau terlalu kecil.' };
  }
  if (buffer.length > maxBytes) {
    return {
      ok: false,
      error: `Ukuran file WebP melebihi batas maksimum ${Math.round(maxBytes / 1024)} KB.`,
    };
  }

  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff !== 'RIFF' || webp !== 'WEBP') {
    return {
      ok: false,
      error: 'Header biner gambar bukan format WebP asli (RIFF/WEBP tidak cocok).',
    };
  }

  return { ok: true, buffer };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

function asFaqsArray(value: unknown): GuideFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      q: typeof item.q === 'string' ? item.q.trim() : '',
      a: typeof item.a === 'string' ? item.a.trim() : '',
    }))
    .filter((item) => item.q.length > 0 && item.a.length > 0);
}

function asSectionsArray(value: unknown): GuideSection[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `bagian-${idx + 1}`,
      heading: typeof item.heading === 'string' ? item.heading.trim() : '',
      paragraphs: asStringArray(item.paragraphs),
      bullets: Array.isArray(item.bullets) ? asStringArray(item.bullets) : undefined,
      tip: typeof item.tip === 'string' && item.tip.trim() ? item.tip.trim() : undefined,
    }))
    .filter((sec) => sec.heading.length > 0 || sec.paragraphs.length > 0);
}

export function buildSeedDbRowsFromBuiltInGuides(
  builtInGuides: readonly CareerGuide[]
): Array<Record<string, unknown>> {
  return builtInGuides.map((g, idx) => {
    const focus = (g.focusKeywords?.length ? g.focusKeywords : g.keywords).slice(0, 3);
    const derivedContentHtml = sanitizeGuideHtmlServer(getGuideEffectiveContentHtml(g));
    return {
      slug: normalizeGuideSlug(g.slug),
      title: g.title,
      seo_title: g.seoTitle || null,
      category: g.category || 'CV & ATS',
      badge: g.badge || (idx < 2 ? 'Populer' : null),
      read_minutes: g.readMinutes || 5,
      display_order: g.displayOrder ?? idx + 1,
      is_featured: g.isFeatured ?? idx === 0,
      is_published: g.isPublished ?? true,
      published_at: g.publishedAt || '2026-12-01',
      updated_at_date: g.updatedAt || '2026-12-04',
      author: g.author || 'Tim Redaksi FreeBuild CV',
      author_title: g.authorTitle || 'Tim Redaksi & Career Research',
      author_specialty: g.authorSpecialty || 'CV ATS & Strategi Rekrutmen Indonesia',
      author_bio:
        g.authorBio || 'Tim penyusun panduan karier FreeBuild CV berbasis standar ATS modern.',
      cover_image_url: g.coverImageUrl || null,
      cover_image_alt: g.coverImageAlt || null,
      cover_image_caption: g.coverImageCaption || null,
      excerpt: g.subtitle || g.metaDescription,
      meta_description: g.metaDescription || g.subtitle,
      cta_label: g.ctaLabel || CTA_LABEL_BY_PATH[g.ctaPath] || 'Buat CV ATS Gratis Sekarang',
      cta_path: ALLOWED_GUIDE_CTA_PATHS.has(g.ctaPath) ? g.ctaPath : '/builder',
      executive_points: g.executivePoints || [],
      key_takeaways: g.keyTakeaways || [],
      focus_keywords: focus,
      keywords: g.keywords,
      content_html: derivedContentHtml,
      sections: g.sections || [],
      faqs: g.faqs || [],
    };
  });
}

export interface BuiltInSeoSyncPlanItem {
  id: string;
  slug: string;
  previousScore: number;
  projectedScore: number;
  patch: Record<string, unknown>;
}

export interface BuiltInSeoSyncPlan {
  updates: BuiltInSeoSyncPlanItem[];
  skippedAlready100: string[];
  skippedAlreadySynced: string[];
  skippedCustom: string[];
}

export function selectBuiltInSeoSyncUpdates(
  dbRows: ReadonlyArray<Record<string, unknown>>,
  builtInGuides: readonly CareerGuide[],
  todayWib: string = getJakartaTodayDateString()
): BuiltInSeoSyncPlan {
  const builtInBySlug = new Map<string, CareerGuide>();
  for (const guide of builtInGuides) {
    builtInBySlug.set(normalizeGuideSlug(guide.slug), guide);
  }

  const updates: BuiltInSeoSyncPlanItem[] = [];
  const skippedAlready100: string[] = [];
  const skippedAlreadySynced: string[] = [];
  const skippedCustom: string[] = [];

  for (const row of dbRows) {
    const id = typeof row.id === 'string' ? row.id.trim() : '';
    const slug = normalizeGuideSlug(typeof row.slug === 'string' ? row.slug : '');
    if (!id || !slug) continue;

    const builtIn = builtInBySlug.get(slug);
    if (!builtIn) {
      skippedCustom.push(slug);
      continue;
    }

    const mapped = mapDbRowToCareerGuide(row);
    const currentReport = evaluateGuideSeoScore({
      title: mapped.title,
      seoTitle: mapped.seoTitle,
      slug: mapped.slug,
      excerpt: mapped.subtitle,
      metaDescription: mapped.metaDescription,
      focusKeywords:
        mapped.focusKeywords && mapped.focusKeywords.length > 0
          ? mapped.focusKeywords
          : mapped.keywords.slice(0, 3),
      contentHtml: getGuideEffectiveContentHtml(mapped),
      coverImageUrl: mapped.coverImageUrl,
      ctaPath: mapped.ctaPath,
    });

    if (currentReport.score >= 100) {
      skippedAlready100.push(slug);
      continue;
    }

    const targetFocusKeywords = (
      builtIn.focusKeywords?.length ? builtIn.focusKeywords : builtIn.keywords
    ).slice(0, 3);
    const targetContentHtml = sanitizeGuideHtmlServer(getGuideEffectiveContentHtml(builtIn));
    const targetCtaPath = ALLOWED_GUIDE_CTA_PATHS.has(builtIn.ctaPath)
      ? builtIn.ctaPath
      : '/builder';
    const targetCtaLabel =
      builtIn.ctaLabel || CTA_LABEL_BY_PATH[targetCtaPath] || 'Buat CV ATS Gratis Sekarang';

    const projectedReport = evaluateGuideSeoScore({
      title: builtIn.title,
      seoTitle: builtIn.seoTitle,
      slug,
      excerpt: builtIn.subtitle || builtIn.metaDescription,
      metaDescription: builtIn.metaDescription,
      focusKeywords: targetFocusKeywords,
      contentHtml: targetContentHtml,
      coverImageUrl: mapped.coverImageUrl,
      ctaPath: targetCtaPath,
    });

    const alreadyHasRichStructure =
      Boolean(mapped.seoTitle && mapped.seoTitle === (builtIn.seoTitle || '')) &&
      Boolean(mapped.contentHtml && mapped.contentHtml.trim()) &&
      (mapped.executivePoints?.length ?? 0) > 0 &&
      currentReport.score >= projectedReport.score;

    if (alreadyHasRichStructure) {
      skippedAlreadySynced.push(slug);
      continue;
    }

    // Sengaja tidak menyentuh cover_image_url agar gambar unggahan pengguna tetap aman.
    updates.push({
      id,
      slug,
      previousScore: currentReport.score,
      projectedScore: projectedReport.score,
      patch: {
        title: builtIn.title,
        seo_title: builtIn.seoTitle || null,
        read_minutes: builtIn.readMinutes || mapped.readMinutes || 5,
        excerpt: builtIn.subtitle || builtIn.metaDescription,
        meta_description: builtIn.metaDescription || builtIn.subtitle,
        cta_path: targetCtaPath,
        cta_label: targetCtaLabel,
        executive_points: builtIn.executivePoints || [],
        key_takeaways: builtIn.keyTakeaways || [],
        focus_keywords: targetFocusKeywords,
        keywords: builtIn.keywords,
        content_html: targetContentHtml,
        sections: builtIn.sections || [],
        faqs: builtIn.faqs || [],
        updated_at_date: todayWib,
      },
    });
  }

  return {
    updates,
    skippedAlready100,
    skippedAlreadySynced,
    skippedCustom,
  };
}

export function validateAndBuildGuideDbPayload(
  input: Record<string, unknown>,
  options?: { refreshUpdatedAt?: boolean }
):
  | { valid: true; payload: Record<string, unknown>; error?: string }
  | { valid: false; payload?: Record<string, unknown>; error: string } {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (title.length < 5 || title.length > 180) {
    return { valid: false, error: 'Judul panduan wajib diisi antara 5 hingga 180 karakter.' };
  }

  const rawSlug = typeof input.slug === 'string' && input.slug.trim() ? input.slug : title;
  const slug = normalizeGuideSlug(rawSlug);
  if (slug.length < 3) {
    return { valid: false, error: 'URL slug panduan minimal 3 karakter huruf atau angka.' };
  }

  const excerpt = typeof input.excerpt === 'string' ? input.excerpt.trim() : '';
  if (excerpt.length < 20 || excerpt.length > 600) {
    return { valid: false, error: 'Ringkasan singkat wajib diisi minimal 20 karakter (maks. 600).' };
  }

  const metaDescription =
    typeof input.metaDescription === 'string' && input.metaDescription.trim()
      ? input.metaDescription.trim().slice(0, 320)
      : excerpt.slice(0, 320);

  const ctaPath = typeof input.ctaPath === 'string' ? input.ctaPath.trim() : '/builder';
  if (!ALLOWED_GUIDE_CTA_PATHS.has(ctaPath)) {
    return { valid: false, error: 'Tujuan CTA alat FreeBuild CV tidak dikenali.' };
  }

  const ctaLabelRaw = typeof input.ctaLabel === 'string' ? input.ctaLabel.trim() : '';
  const ctaLabel = ctaLabelRaw || CTA_LABEL_BY_PATH[ctaPath] || 'Coba Sekarang';

  const todayWib = getJakartaTodayDateString();
  const publishedAtRaw = typeof input.publishedAt === 'string' ? input.publishedAt.trim() : todayWib;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAtRaw)) {
    return { valid: false, error: 'Format tanggal tayang wajib YYYY-MM-DD.' };
  }

  const updatedAtRaw = options?.refreshUpdatedAt
    ? todayWib
    : typeof input.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.updatedAt.trim())
      ? input.updatedAt.trim()
      : todayWib;

  const coverUrlRaw = typeof input.coverImageUrl === 'string' ? input.coverImageUrl.trim() : '';
  if (coverUrlRaw) {
    let validCoverUrl = false;
    try {
      const parsed = new URL(coverUrlRaw);
      validCoverUrl = parsed.protocol === 'https:';
    } catch {
      validCoverUrl = false;
    }
    if (!validCoverUrl) {
      return { valid: false, error: 'URL foto sampul tidak valid.' };
    }
  }

  const readMinutesNum = Number(input.readMinutes ?? 5);
  const readMinutes = Number.isFinite(readMinutesNum)
    ? Math.max(1, Math.min(120, Math.round(readMinutesNum)))
    : 5;

  const displayOrderNum = Number(input.displayOrder ?? 0);
  const displayOrder = Number.isFinite(displayOrderNum) ? Math.round(displayOrderNum) : 0;

  const seoTitleRaw = typeof input.seoTitle === 'string' ? input.seoTitle.trim().slice(0, 180) : '';
  const contentHtml = sanitizeGuideHtmlServer(
    typeof input.contentHtml === 'string' ? input.contentHtml : ''
  );

  const focusKeywords = asStringArray(input.focusKeywords).slice(0, 3);
  const keywordsRaw = asStringArray(input.keywords).slice(0, 20);
  const mergedKeywords = Array.from(new Set([...focusKeywords, ...keywordsRaw]));

  return {
    valid: true,
    payload: {
      slug,
      title,
      seo_title: seoTitleRaw || null,
      category:
        typeof input.category === 'string' && input.category.trim()
          ? input.category.trim().slice(0, 60)
          : 'CV & ATS',
      badge:
        typeof input.badge === 'string' && input.badge.trim()
          ? input.badge.trim().slice(0, 40)
          : null,
      read_minutes: readMinutes,
      display_order: displayOrder,
      is_featured: Boolean(input.isFeatured),
      is_published: input.isPublished !== false,
      published_at: publishedAtRaw,
      updated_at_date: updatedAtRaw,
      author:
        typeof input.author === 'string' && input.author.trim()
          ? input.author.trim().slice(0, 120)
          : 'Tim Redaksi FreeBuild CV',
      author_title:
        typeof input.authorTitle === 'string' && input.authorTitle.trim()
          ? input.authorTitle.trim().slice(0, 120)
          : null,
      author_specialty:
        typeof input.authorSpecialty === 'string' && input.authorSpecialty.trim()
          ? input.authorSpecialty.trim().slice(0, 140)
          : null,
      author_bio:
        typeof input.authorBio === 'string' && input.authorBio.trim()
          ? input.authorBio.trim().slice(0, 500)
          : null,
      cover_image_url: coverUrlRaw || null,
      cover_image_alt:
        typeof input.coverImageAlt === 'string' && input.coverImageAlt.trim()
          ? input.coverImageAlt.trim().slice(0, 200)
          : null,
      cover_image_caption:
        typeof input.coverImageCaption === 'string' && input.coverImageCaption.trim()
          ? input.coverImageCaption.trim().slice(0, 260)
          : null,
      excerpt,
      meta_description: metaDescription,
      cta_label: ctaLabel.slice(0, 80),
      cta_path: ctaPath,
      executive_points: asStringArray(input.executivePoints).slice(0, 12),
      key_takeaways: asStringArray(input.keyTakeaways).slice(0, 12),
      focus_keywords: focusKeywords,
      keywords: mergedKeywords,
      content_html: contentHtml,
      sections: asSectionsArray(input.sections),
      faqs: asFaqsArray(input.faqs).slice(0, 20),
    },
  };
}
