export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export interface PageSeoMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType: 'website' | 'article';
  ogImage: string;
  keywords: string[];
  robots: string;
  jsonLd: Array<Record<string, unknown>>;
}

export const SITE_URL: string;
export const SITE_NAME: string;
export const DEFAULT_OG_IMAGE: string;
export const OFFICIAL_CONTACT_EMAIL: string;
export const COMPANY_NAME: string;
export const CREATOR_NAME: string;
export const HOME_FAQ_ITEMS: ReadonlyArray<{ q: string; a: string }>;

export function normalizePathname(rawPathname: string): string;
export function escapeHtmlText(str: string): string;
export function getPublicPrerenderPaths(): string[];
export function buildGuideSeoMeta(guide: import('../data/careerGuidesData.d.ts').CareerGuide): PageSeoMeta;
export function getSeoMetaForPath(rawPathname: string): PageSeoMeta;
export function buildDynamicPanduanSemanticHtml(guide: import('../data/careerGuidesData.d.ts').CareerGuide): string;
export function buildDynamicPanduanIndexSemanticHtml(guidesList?: readonly import('../data/careerGuidesData.d.ts').CareerGuide[]): string;
export function buildPrerenderSemanticHtml(rawPathname: string): string;
export const ADSENSE_CLIENT_ID: string;
export function buildPanduanSsrHtmlDocument(params: {
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: string;
  ogType: string;
  ogImage: string;
  jsonLd: Array<Record<string, unknown>>;
  bodyHtml: string;
}): string;
export function buildSitemapXml(guidesList?: readonly import('../data/careerGuidesData.d.ts').CareerGuide[]): string;
