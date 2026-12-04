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
  | 'Personal Branding'
  | 'Interview & Negosiasi'
  | 'Fresh Graduate'
  | (string & {});

export interface CareerGuide {
  id?: string;
  slug: string;
  title: string;
  seoTitle?: string;
  subtitle: string;
  category: CareerGuideCategory;
  badge?: string;
  readMinutes: number;
  displayOrder?: number;
  isFeatured?: boolean;
  isPublished?: boolean;
  publishedAt: string;
  updatedAt: string;
  author: string;
  authorTitle?: string;
  authorSpecialty?: string;
  authorBio?: string;
  coverImageUrl?: string;
  coverImageAlt?: string;
  coverImageCaption?: string;
  metaDescription: string;
  ctaLabel: string;
  ctaPath: string;
  executivePoints?: string[];
  keyTakeaways?: string[];
  focusKeywords?: string[];
  keywords: string[];
  contentHtml?: string;
  sections: GuideSection[];
  faqs: GuideFaqItem[];
}

export const CAREER_GUIDES: CareerGuide[];
