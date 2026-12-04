import { CAREER_GUIDES as RAW_CAREER_GUIDES } from './careerGuidesData.js';
import type {
  CareerGuide,
  CareerGuideCategory,
  GuideFaqItem,
  GuideSection,
} from './careerGuidesData.d.ts';

export type { CareerGuide, CareerGuideCategory, GuideFaqItem, GuideSection };

export const GUIDE_CATEGORIES: readonly string[] = [
  'CV & ATS',
  'Portofolio',
  'Tips Karier',
  'Personal Branding',
  'Interview & Negosiasi',
  'Fresh Graduate',
];

export interface ToolCtaPreset {
  path: string;
  name: string;
  defaultLabel: string;
  description: string;
}

export const TOOL_CTA_PRESETS: readonly ToolCtaPreset[] = [
  {
    path: '/builder',
    name: 'CV ATS Simple',
    defaultLabel: 'Buat CV ATS Gratis Sekarang',
    description: 'Editor CV 1 kolom bersih siap dipindai mesin ATS.',
  },
  {
    path: '/builder/creative-management',
    name: 'Creative & Management CV',
    defaultLabel: 'Coba Template Creative & Management',
    description: 'Tata letak modern untuk posisi kreatif & manajerial.',
  },
  {
    path: '/builder/portfolio',
    name: 'Portfolio Builder',
    defaultLabel: 'Susun Portfolio Deck Sekarang',
    description: 'Buat deck portofolio PDF & PPTX tanpa software desain.',
  },
  {
    path: '/cek-cv',
    name: 'Cek Kualitas CV',
    defaultLabel: 'Cek Skor CV Gratis',
    description: 'Audit otomatis skor ATS dan kelengkapan isi CV.',
  },
  {
    path: '/qr-generator',
    name: 'QR Code & vCard Generator',
    defaultLabel: 'Buat QR Code & vCard Gratis',
    description: 'Bagikan kontak & tautan portofolio lewat kartu nama digital.',
  },
  {
    path: '/#templates',
    name: 'Katalog Template CV',
    defaultLabel: 'Bandingkan Template CV di Sini',
    description: 'Lihat perbandingan lengkap seluruh template CV di FreeBuild CV.',
  },
];

export const CAREER_GUIDES: CareerGuide[] = RAW_CAREER_GUIDES;

export function getCareerGuideBySlug(slug: string): CareerGuide | undefined {
  return CAREER_GUIDES.find((guide) => guide.slug === slug);
}
