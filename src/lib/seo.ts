import { getSeoMetaForPath, normalizePathname } from './seoCore.js';
import type { PageSeoMeta } from './seoCore.d.ts';

export type { PageSeoMeta };
export {
  COMPANY_NAME,
  CREATOR_NAME,
  DEFAULT_OG_IMAGE,
  HOME_FAQ_ITEMS,
  OFFICIAL_CONTACT_EMAIL,
  SITE_NAME,
  SITE_URL,
  buildGuideSeoMeta,
  getSeoMetaForPath,
  normalizePathname,
} from './seoCore.js';

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function replaceManagedJsonLd(scripts: Array<Record<string, unknown>>): void {
  if (typeof document === 'undefined') return;

  const existing = document.head.querySelectorAll('script[type="application/ld+json"]');
  existing.forEach((node) => node.remove());

  for (const payload of scripts) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-managed', 'true');
    script.textContent = JSON.stringify(payload);
    document.head.appendChild(script);
  }
}

export function applyDocumentSeo(
  pathname: string,
  overrides?: Partial<PageSeoMeta>
): void {
  if (typeof document === 'undefined') return;
  const base = getSeoMetaForPath(normalizePathname(pathname));
  const merged: PageSeoMeta = {
    ...base,
    ...overrides,
    keywords: overrides?.keywords ?? base.keywords,
    jsonLd: overrides?.jsonLd ?? base.jsonLd,
  };

  document.title = merged.title;
  upsertMetaTag('name', 'description', merged.description);
  upsertMetaTag('name', 'keywords', merged.keywords.join(', '));
  upsertMetaTag('name', 'robots', merged.robots);
  upsertCanonicalLink(merged.canonicalUrl);

  upsertMetaTag('property', 'og:type', merged.ogType);
  upsertMetaTag('property', 'og:title', merged.title);
  upsertMetaTag('property', 'og:description', merged.description);
  upsertMetaTag('property', 'og:url', merged.canonicalUrl);
  upsertMetaTag('property', 'og:image', merged.ogImage);
  upsertMetaTag('property', 'og:site_name', 'FreeBuild CV');
  upsertMetaTag('property', 'og:locale', 'id_ID');

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', merged.title);
  upsertMetaTag('name', 'twitter:description', merged.description);
  upsertMetaTag('name', 'twitter:image', merged.ogImage);

  replaceManagedJsonLd(merged.jsonLd);
}
