import { CAREER_GUIDES as RAW_CAREER_GUIDES } from './careerGuidesData.js';
import type {
  CareerGuide,
  CareerGuideCategory,
  GuideFaqItem,
  GuideSection,
} from './careerGuidesData.d.ts';

export type { CareerGuide, CareerGuideCategory, GuideFaqItem, GuideSection };

export const CAREER_GUIDES: CareerGuide[] = RAW_CAREER_GUIDES;

export function getCareerGuideBySlug(slug: string): CareerGuide | undefined {
  return CAREER_GUIDES.find((guide) => guide.slug === slug);
}
