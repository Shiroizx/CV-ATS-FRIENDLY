import DOMPurify from 'dompurify';
import { GUIDE_TEXT_ALIGN_TAGS, extractSafeTextAlign } from '../lib/guideSeoCore.js';

const ALLOWED_GUIDE_HTML_TAGS = [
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
];

const ALLOWED_GUIDE_URI_PATTERN = /^(?:https?:\/\/|mailto:|#|\/(?![/\\]))/i;

const ALLOWED_RICH_TEXT_TAGS = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
];

/**
 * Meng-escape karakter khusus HTML untuk mencegah XSS saat menyisipkan teks biasa ke template HTML
 * (mis. SweetAlert2 `html`).
 */
export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitasi HTML berbasis daftar putih ketat (allowlist) menggunakan DOMPurify
 * untuk konten editor rich-text CV agar kebal terhadap XSS, mXSS, dan protokol `javascript:`/`data:`.
 */
export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  if (typeof window === 'undefined') {
    // Fallback aman pada lingkungan non-DOM (unit test Node)
    return dirty
      .replace(/<(script|style|iframe|object|embed|svg|math|form|template|noscript|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]+>/g, (tag) => {
        const match = tag.match(/^<\/?\s*([a-z0-9]+)/i);
        const name = match?.[1]?.toLowerCase() ?? '';
        if (!ALLOWED_RICH_TEXT_TAGS.includes(name)) return '';
        return tag.startsWith('</') ? `</${name}>` : `<${name}>`;
      });
  }

  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: ALLOWED_RICH_TEXT_TAGS,
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });
}

/**
 * Sanitasi HTML khusus konten redaksi Panduan dengan allowlist kaya (heading, daftar, kutipan, tautan, tabel)
 * sambil memblokir script, handler `on*`, dan URI berbahaya (`javascript:`/`data:`).
 */
export function sanitizeGuideHtml(dirty: string): string {
  if (!dirty) return '';
  if (typeof window === 'undefined') {
    return dirty
      .replace(/<(script|style|iframe|object|embed|svg|math|form|template|noscript|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]+>/g, (tag) => {
        const match = tag.match(/^<\/?\s*([a-z0-9]+)/i);
        const rawName = match?.[1]?.toLowerCase() ?? '';
        const name = rawName === 'h1' ? 'h2' : rawName;
        if (!ALLOWED_GUIDE_HTML_TAGS.includes(name)) return '';
        return tag.startsWith('</') ? `</${name}>` : `<${name}>`;
      });
  }

  const normalized = dirty
    .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
    .replace(/<\/h1>/gi, '</h2>');

  const purified = DOMPurify.sanitize(normalized, {
    ALLOWED_TAGS: ALLOWED_GUIDE_HTML_TAGS,
    ALLOWED_ATTR: ['href', 'target', 'rel', 'id', 'colspan', 'rowspan', 'style'],
    ALLOWED_URI_REGEXP: ALLOWED_GUIDE_URI_PATTERN,
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });

  // Pastikan tautan target="_blank" aman & atribut style hanya mempertahankan text-align yang diizinkan
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(purified, 'text/html');
    const anchors = doc.querySelectorAll('a');
    anchors.forEach((anchor) => {
      const href = anchor.getAttribute('href')?.trim() ?? '';
      if (href && !ALLOWED_GUIDE_URI_PATTERN.test(href)) {
        anchor.removeAttribute('href');
      }
      if (anchor.getAttribute('target') === '_blank') {
        anchor.setAttribute('rel', 'noopener noreferrer');
      } else {
        anchor.removeAttribute('target');
      }
    });

    const styledElements = doc.querySelectorAll('[style]');
    styledElements.forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const safeAlign = GUIDE_TEXT_ALIGN_TAGS.has(tag)
        ? extractSafeTextAlign(el.getAttribute('style'))
        : null;
      if (safeAlign) {
        el.setAttribute('style', `text-align: ${safeAlign}`);
      } else {
        el.removeAttribute('style');
      }
    });

    return doc.body.innerHTML;
  }

  return purified;
}

/**
 * Sanitasi SVG menggunakan profil SVG bawaan DOMPurify (untuk render diagram Mermaid).
 */
export function sanitizeSvgHtml(dirtySvg: string): string {
  if (!dirtySvg) return '';
  if (typeof window === 'undefined') return '';
  return DOMPurify.sanitize(dirtySvg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['script', 'foreignObject'],
  });
}

/**
 * Menetralkan CSV Formula Injection (=, +, -, @, tab, CR) serta meng-escape tanda kutip ganda.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmedStart = raw.replace(/^\s+/, '');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}
