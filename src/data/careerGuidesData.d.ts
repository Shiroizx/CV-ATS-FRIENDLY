export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  tip?: string;
}

export interface GuideFaqItem {
  q: string;
  a: string;
}

export type CareerGuideCategory =
  | 'CV & ATS'
  | 'Portofolio'
  | 'Tips Karier'
  | 'Personal Branding';

export interface CareerGuide {
  slug: string;
  title: string;
  subtitle: string;
  category: CareerGuideCategory;
  readMinutes: number;
  publishedAt: string;
  updatedAt: string;
  author: string;
  metaDescription: string;
  keywords: string[];
  ctaLabel: string;
  ctaPath: string;
  sections: GuideSection[];
  faqs: GuideFaqItem[];
}

export const CAREER_GUIDES: CareerGuide[];
