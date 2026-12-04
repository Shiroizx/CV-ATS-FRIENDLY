const VALID_TOOL_CTA_PATHS = new Set([
  '/builder',
  '/builder/creative-management',
  '/builder/portfolio',
  '/cek-cv',
  '/qr-generator',
  '/#templates',
]);

export const GUIDE_TEXT_ALIGN_TAGS = new Set(['p', 'h2', 'h3', 'h4', 'blockquote', 'li']);
const ALLOWED_ALIGN_VALUES = new Set(['left', 'center', 'right', 'justify']);

function escapeSectionTextHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sectionsToGuideHtml(sections) {
  if (!Array.isArray(sections) || sections.length === 0) return '';
  return sections
    .map((sec) => {
      if (!sec || typeof sec !== 'object') return '';
      const headingText = typeof sec.heading === 'string' ? sec.heading.trim() : '';
      const headingId = slugifyHeadingId(headingText);
      const h2Html = headingText
        ? `<h2${headingId ? ` id="${escapeSectionTextHtml(headingId)}"` : ''}>${escapeSectionTextHtml(headingText)}</h2>`
        : '';
      const paragraphsHtml = Array.isArray(sec.paragraphs)
        ? sec.paragraphs
            .filter((p) => typeof p === 'string' && p.trim())
            .map((p) => `<p>${escapeSectionTextHtml(p.trim())}</p>`)
            .join('')
        : '';
      const bulletsHtml =
        Array.isArray(sec.bullets) && sec.bullets.length > 0
          ? `<ul>${sec.bullets
              .filter((b) => typeof b === 'string' && b.trim())
              .map((b) => `<li>${escapeSectionTextHtml(b.trim())}</li>`)
              .join('')}</ul>`
          : '';
      const tipHtml =
        typeof sec.tip === 'string' && sec.tip.trim()
          ? `<blockquote><p><strong>Tips Praktis:</strong> ${escapeSectionTextHtml(sec.tip.trim())}</p></blockquote>`
          : '';
      return `${h2Html}${paragraphsHtml}${bulletsHtml}${tipHtml}`;
    })
    .filter(Boolean)
    .join('');
}

export function getGuideEffectiveContentHtml(guide) {
  if (!guide || typeof guide !== 'object') return '';
  if (typeof guide.contentHtml === 'string' && guide.contentHtml.trim()) {
    return guide.contentHtml;
  }
  return sectionsToGuideHtml(guide.sections);
}

export function extractSafeTextAlign(rawStyle) {
  if (!rawStyle || typeof rawStyle !== 'string') return null;
  const parts = rawStyle.split(';');
  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim().toLowerCase().replace(/\s*!important$/i, '').trim();
    if (prop === 'text-align' && ALLOWED_ALIGN_VALUES.has(val)) {
      return val;
    }
  }
  return null;
}

export function slugifyHeadingId(rawText) {
  return String(rawText ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);
}

export function stripHtmlToPlainText(htmlOrText) {
  if (!htmlOrText || typeof htmlOrText !== 'string') return '';
  return htmlOrText
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function countPlainWords(htmlOrText) {
  const plain = stripHtmlToPlainText(htmlOrText);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function ensureHeadingIdsInHtml(html) {
  if (!html || typeof html !== 'string') return '';
  const usedIds = new Map();

  return html.replace(/<(h[23])\b([^>]*)>([\s\S]*?)<\/\1>/gi, (_full, tag, attrs, inner) => {
    const tagLower = tag.toLowerCase();
    const plainText = stripHtmlToPlainText(inner);
    const baseId = slugifyHeadingId(plainText) || 'bagian';
    const seen = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, seen + 1);
    const finalId = seen === 0 ? baseId : `${baseId}-${seen + 1}`;
    const cleanedAttrs = attrs.replace(/\s+id\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '').trim();
    return cleanedAttrs
      ? `<${tagLower} ${cleanedAttrs} id="${finalId}">${inner}</${tagLower}>`
      : `<${tagLower} id="${finalId}">${inner}</${tagLower}>`;
  });
}

export function extractTocFromHtml(html) {
  if (!html || typeof html !== 'string') return [];
  const items = [];
  const usedIds = new Map();
  const headingRegex = /<(h[23])\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match;

  while ((match = headingRegex.exec(html)) !== null) {
    const level = match[1].toLowerCase() === 'h3' ? 3 : 2;
    const text = stripHtmlToPlainText(match[3]);
    if (!text) continue;

    const baseId = slugifyHeadingId(text) || 'bagian';
    const seen = usedIds.get(baseId) ?? 0;
    usedIds.set(baseId, seen + 1);
    const id = seen === 0 ? baseId : `${baseId}-${seen + 1}`;
    items.push({ id, text, level });
  }

  return items;
}

function countKeywordMatchesInText(haystackLower, focusKeywords) {
  let hits = 0;
  for (const kw of focusKeywords) {
    if (haystackLower.includes(kw.toLowerCase())) {
      hits += 1;
    }
  }
  return hits;
}

export function evaluateGuideSeoScore(input = {}) {
  const seoTitle = typeof input.seoTitle === 'string' ? input.seoTitle.trim() : '';
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const effectiveTitle = seoTitle || title;
  const effectiveDesc = String(input.metaDescription || input.excerpt || '').trim();
  const slugLower = String(input.slug || '').trim().toLowerCase();
  const slugWords = slugLower.replace(/-/g, ' ');
  const focusKeywords = Array.isArray(input.focusKeywords)
    ? input.focusKeywords.map((k) => String(k ?? '').trim()).filter(Boolean).slice(0, 3)
    : [];

  const titleLength = effectiveTitle.length;
  const descriptionLength = effectiveDesc.length;
  const wordCount = countPlainWords(input.contentHtml || '');
  const hasCoverImage = Boolean(
    (typeof input.coverImageUrl === 'string' && input.coverImageUrl.trim()) ||
      (typeof input.coverImageDataUrl === 'string' && input.coverImageDataUrl.trim())
  );
  const hasInternalCta = VALID_TOOL_CTA_PATHS.has(String(input.ctaPath || '').trim());

  const titleKwHits = countKeywordMatchesInText(effectiveTitle.toLowerCase(), focusKeywords);
  const descKwHits = countKeywordMatchesInText(effectiveDesc.toLowerCase(), focusKeywords);
  const slugKwHits = focusKeywords.filter((kw) => {
    const normKw = slugifyHeadingId(kw);
    return (
      (normKw && slugLower.includes(normKw)) ||
      slugWords.includes(kw.toLowerCase())
    );
  }).length;

  const titleLengthPts =
    titleLength >= 40 && titleLength <= 60
      ? 15
      : titleLength >= 25 && titleLength <= 65
        ? 8
        : 0;

  const descLengthPts =
    descriptionLength >= 120 && descriptionLength <= 160
      ? 15
      : descriptionLength >= 80 && descriptionLength <= 170
        ? 8
        : 0;

  const wordPts = wordCount >= 400 ? 15 : wordCount >= 200 ? 8 : 0;

  const indicators = [
    {
      id: 'keywords_in_title',
      label: 'Kata Kunci di Judul',
      passed: titleKwHits > 0,
      points: titleKwHits > 0 ? 15 : 0,
      maxPoints: 15,
      detail:
        focusKeywords.length === 0
          ? 'Isi minimal 1 kata kunci sasaran untuk menguji judul.'
          : titleKwHits > 0
            ? `${titleKwHits} dari ${focusKeywords.length} kata kunci ditemukan di judul (+15)`
            : 'Belum ada kata kunci sasaran pada judul panduan.',
    },
    {
      id: 'title_length_ideal',
      label: 'Panjang Judul Ideal',
      passed: titleLengthPts === 15,
      points: titleLengthPts,
      maxPoints: 15,
      detail:
        titleLengthPts === 15
          ? `Panjang judul ideal (${titleLength} karakter) (+15)`
          : titleLength === 0
            ? 'Judul panduan masih kosong.'
            : `Saat ini ${titleLength} karakter (target optimal 40–60 karakter).`,
    },
    {
      id: 'keywords_in_description',
      label: 'Kata Kunci di Ringkasan',
      passed: descKwHits > 0,
      points: descKwHits > 0 ? 15 : 0,
      maxPoints: 15,
      detail:
        focusKeywords.length === 0
          ? 'Tambahkan kata kunci sasaran lebih dulu.'
          : descKwHits > 0
            ? `${descKwHits} dari ${focusKeywords.length} kata kunci ada di ringkasan (+15)`
            : 'Sisipkan minimal 1 kata kunci sasaran di ringkasan meta.',
    },
    {
      id: 'description_length_ideal',
      label: 'Panjang Ringkasan Ideal',
      passed: descLengthPts === 15,
      points: descLengthPts,
      maxPoints: 15,
      detail:
        descLengthPts === 15
          ? `Panjang ringkasan meta sangat ideal (${descriptionLength} karakter) (+15)`
          : descriptionLength === 0
            ? 'Ringkasan meta description masih kosong.'
            : `Saat ini ${descriptionLength} karakter (target optimal 120–160 karakter).`,
    },
    {
      id: 'keywords_in_slug',
      label: 'Kata Kunci di URL Slug',
      passed: slugKwHits > 0,
      points: slugKwHits > 0 ? 10 : 0,
      maxPoints: 10,
      detail:
        slugKwHits > 0
          ? 'URL slug ramah SEO & memuat kata kunci (+10)'
          : 'Sertakan kata kunci sasaran di URL slug.',
    },
    {
      id: 'content_word_count',
      label: 'Panjang Naskah Panduan',
      passed: wordPts === 15,
      points: wordPts,
      maxPoints: 15,
      detail:
        wordPts === 15
          ? `Naskah mendalam (${wordCount} kata) (+15)`
          : `Baru ${wordCount} kata (target minimal 400 kata untuk peringkat Google optimal).`,
    },
    {
      id: 'cover_image_ready',
      label: 'Foto Sampul (16:10 WebP)',
      passed: hasCoverImage,
      points: hasCoverImage ? 10 : 0,
      maxPoints: 10,
      detail: hasCoverImage
        ? 'Foto sampul 16:10 WebP siap untuk kartu & OpenGraph (+10)'
        : 'Unggah dan crop foto sampul 16:10 WebP untuk thumbnail & SERP.',
    },
    {
      id: 'internal_tool_cta',
      label: 'Tautan Alat FreeBuild CV',
      passed: hasInternalCta,
      points: hasInternalCta ? 5 : 0,
      maxPoints: 5,
      detail: hasInternalCta
        ? 'Terkoneksi ke alat karier FreeBuild CV terkait (+5)'
        : 'Pilih alat FreeBuild CV terkait di kolom CTA.',
    },
  ];

  const score = indicators.reduce((acc, item) => acc + item.points, 0);
  const grade =
    score >= 85
      ? 'sangat_optimal'
      : score >= 70
        ? 'baik'
        : score >= 50
          ? 'cukup'
          : 'perlu_perbaikan';

  return {
    score,
    grade,
    titleLength,
    titleMax: 60,
    descriptionLength,
    descriptionMax: 160,
    wordCount,
    indicators,
  };
}

const DEFAULT_CTA_LABEL_BY_PATH = {
  '/builder': 'Buat CV ATS Gratis Sekarang',
  '/builder/creative-management': 'Coba Template Creative & Management',
  '/builder/portfolio': 'Susun Portfolio Deck Sekarang',
  '/cek-cv': 'Cek Skor CV Gratis',
  '/qr-generator': 'Buat QR Code & vCard Gratis',
  '/#templates': 'Bandingkan Template CV di Sini',
};

export function getJakartaTodayDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function asCleanStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
}

export function mapDbRowToCareerGuide(row) {
  const rec = row && typeof row === 'object' ? row : {};
  const excerpt = typeof rec.excerpt === 'string' ? rec.excerpt.trim() : '';
  const metaDesc =
    typeof rec.meta_description === 'string' && rec.meta_description.trim()
      ? rec.meta_description.trim()
      : excerpt;
  const publishedAt =
    typeof rec.published_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.published_at)
      ? rec.published_at
      : getJakartaTodayDateString();
  const updatedAt =
    typeof rec.updated_at_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.updated_at_date)
      ? rec.updated_at_date
      : publishedAt;

  const rawCtaPath = typeof rec.cta_path === 'string' ? rec.cta_path.trim() : '/builder';
  const ctaPath = VALID_TOOL_CTA_PATHS.has(rawCtaPath) ? rawCtaPath : '/builder';

  const sections = Array.isArray(rec.sections)
    ? rec.sections
        .filter((item) => Boolean(item && typeof item === 'object'))
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `bagian-${idx + 1}`,
          heading: typeof item.heading === 'string' ? item.heading.trim() : '',
          paragraphs: asCleanStringArray(item.paragraphs),
          bullets: Array.isArray(item.bullets) ? asCleanStringArray(item.bullets) : undefined,
          tip: typeof item.tip === 'string' && item.tip.trim() ? item.tip.trim() : undefined,
        }))
        .filter((sec) => sec.heading.length > 0 || sec.paragraphs.length > 0)
    : [];

  const faqs = Array.isArray(rec.faqs)
    ? rec.faqs
        .filter((item) => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          q: typeof item.q === 'string' ? item.q.trim() : '',
          a: typeof item.a === 'string' ? item.a.trim() : '',
        }))
        .filter((item) => item.q.length > 0 && item.a.length > 0)
    : [];

  return {
    id: typeof rec.id === 'string' ? rec.id : undefined,
    slug: typeof rec.slug === 'string' ? rec.slug : '',
    title: typeof rec.title === 'string' ? rec.title : '',
    seoTitle: typeof rec.seo_title === 'string' && rec.seo_title.trim() ? rec.seo_title.trim() : undefined,
    subtitle: excerpt,
    category: typeof rec.category === 'string' && rec.category.trim() ? rec.category.trim() : 'CV & ATS',
    badge: typeof rec.badge === 'string' && rec.badge.trim() ? rec.badge.trim() : undefined,
    readMinutes:
      typeof rec.read_minutes === 'number' && Number.isFinite(rec.read_minutes)
        ? Math.max(1, Math.min(120, Math.round(rec.read_minutes)))
        : 5,
    displayOrder:
      typeof rec.display_order === 'number' && Number.isFinite(rec.display_order)
        ? Math.round(rec.display_order)
        : 0,
    isFeatured: Boolean(rec.is_featured),
    isPublished: rec.is_published !== false,
    publishedAt,
    updatedAt,
    author:
      typeof rec.author === 'string' && rec.author.trim()
        ? rec.author.trim()
        : 'Tim Redaksi FreeBuild CV',
    authorTitle:
      typeof rec.author_title === 'string' && rec.author_title.trim()
        ? rec.author_title.trim()
        : undefined,
    authorSpecialty:
      typeof rec.author_specialty === 'string' && rec.author_specialty.trim()
        ? rec.author_specialty.trim()
        : undefined,
    authorBio:
      typeof rec.author_bio === 'string' && rec.author_bio.trim()
        ? rec.author_bio.trim()
        : undefined,
    coverImageUrl:
      typeof rec.cover_image_url === 'string' && rec.cover_image_url.trim()
        ? rec.cover_image_url.trim()
        : undefined,
    coverImageAlt:
      typeof rec.cover_image_alt === 'string' && rec.cover_image_alt.trim()
        ? rec.cover_image_alt.trim()
        : undefined,
    coverImageCaption:
      typeof rec.cover_image_caption === 'string' && rec.cover_image_caption.trim()
        ? rec.cover_image_caption.trim()
        : undefined,
    metaDescription: metaDesc,
    ctaLabel:
      typeof rec.cta_label === 'string' && rec.cta_label.trim()
        ? rec.cta_label.trim()
        : DEFAULT_CTA_LABEL_BY_PATH[ctaPath] || 'Buat CV ATS Gratis Sekarang',
    ctaPath,
    executivePoints: asCleanStringArray(rec.executive_points),
    keyTakeaways: asCleanStringArray(rec.key_takeaways),
    focusKeywords: asCleanStringArray(rec.focus_keywords),
    keywords: asCleanStringArray(rec.keywords),
    contentHtml: typeof rec.content_html === 'string' ? rec.content_html : '',
    sections,
    faqs,
  };
}

export function selectPublicGuidesFromRpcResult(rpcData, fallbackGuides) {
  if (!rpcData || typeof rpcData !== 'object') {
    return [...fallbackGuides];
  }
  const totalCount =
    typeof rpcData.total_count === 'number'
      ? rpcData.total_count
      : Number(rpcData.total_count ?? -1);
  if (!Number.isFinite(totalCount) || totalCount < 0) {
    return [...fallbackGuides];
  }
  if (totalCount === 0) {
    return [...fallbackGuides];
  }
  const items = Array.isArray(rpcData.items) ? rpcData.items : [];
  return items
    .filter((item) => Boolean(item && typeof item === 'object'))
    .map(mapDbRowToCareerGuide);
}
