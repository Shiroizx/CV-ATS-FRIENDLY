export interface GuideTocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface GuideSeoIndicator {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  detail: string;
}

export type GuideSeoGrade = 'perlu_perbaikan' | 'cukup' | 'baik' | 'sangat_optimal';

export interface GuideSeoEvaluationInput {
  title?: string;
  seoTitle?: string;
  slug?: string;
  excerpt?: string;
  metaDescription?: string;
  focusKeywords?: string[];
  contentHtml?: string;
  coverImageUrl?: string;
  coverImageDataUrl?: string;
  ctaPath?: string;
}

export interface GuideSeoReport {
  score: number;
  grade: GuideSeoGrade;
  titleLength: number;
  titleMax: number;
  descriptionLength: number;
  descriptionMax: number;
  wordCount: number;
  indicators: GuideSeoIndicator[];
}

export type GuideTextAlign = 'left' | 'center' | 'right' | 'justify';
export const GUIDE_TEXT_ALIGN_TAGS: ReadonlySet<string>;
export function sectionsToGuideHtml(
  sections: readonly import('../data/careerGuidesData.d.ts').GuideSection[] | null | undefined
): string;
export function getGuideEffectiveContentHtml(
  guide:
    | {
        contentHtml?: string;
        sections?: readonly import('../data/careerGuidesData.d.ts').GuideSection[];
      }
    | null
    | undefined
): string;
export function extractSafeTextAlign(rawStyle: string | null | undefined): GuideTextAlign | null;
export function slugifyHeadingId(rawText: string): string;
export function stripHtmlToPlainText(htmlOrText: string): string;
export function countPlainWords(htmlOrText: string): number;
export function ensureHeadingIdsInHtml(html: string): string;
export function extractTocFromHtml(html: string): GuideTocItem[];
export function evaluateGuideSeoScore(input?: GuideSeoEvaluationInput): GuideSeoReport;
export function getJakartaTodayDateString(date?: Date): string;
export function mapDbRowToCareerGuide(row: Record<string, unknown>): import('../data/careerGuidesData.d.ts').CareerGuide;
export function selectPublicGuidesFromRpcResult(
  rpcData: unknown,
  fallbackGuides: readonly import('../data/careerGuidesData.d.ts').CareerGuide[]
): import('../data/careerGuidesData.d.ts').CareerGuide[];
