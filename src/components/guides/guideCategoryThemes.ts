import type { CareerGuide } from '../../data/careerGuides';

export interface GuideCategoryTheme {
  badgeBgClass: string;
  badgeTextClass: string;
  middleLayerClass: string;
  backLayerClass: string;
  linkAccentClass: string;
}

const DEFAULT_CATEGORY_THEME: GuideCategoryTheme = {
  badgeBgClass: 'bg-[#E9EDF7]',
  badgeTextClass: 'text-[#4318FF]',
  middleLayerClass: 'bg-[#E9EDF7] border-[#DDE3F5]',
  backLayerClass: 'bg-[#E9EDF7]/75 border-[#E9EDF7]',
  linkAccentClass: 'text-[#4318FF]',
};

export const GUIDE_CATEGORY_THEMES: Record<string, GuideCategoryTheme> = {
  'CV & ATS': DEFAULT_CATEGORY_THEME,
  Portofolio: {
    badgeBgClass: 'bg-[#E6FAF5]',
    badgeTextClass: 'text-[#018A58]',
    middleLayerClass: 'bg-[#E6FAF5] border-[#CEF2E7]',
    backLayerClass: 'bg-[#E6FAF5]/75 border-[#E6FAF5]',
    linkAccentClass: 'text-[#018A58]',
  },
  'Personal Branding': {
    badgeBgClass: 'bg-[#F3E8FF]',
    badgeTextClass: 'text-[#7551FF]',
    middleLayerClass: 'bg-[#F3E8FF] border-[#E7D6FE]',
    backLayerClass: 'bg-[#F3E8FF]/75 border-[#F3E8FF]',
    linkAccentClass: 'text-[#7551FF]',
  },
  'Tips Karier': {
    badgeBgClass: 'bg-[#FFF6E5]',
    badgeTextClass: 'text-[#B76E00]',
    middleLayerClass: 'bg-[#FFF6E5] border-[#FFE8BD]',
    backLayerClass: 'bg-[#FFF6E5]/75 border-[#FFF6E5]',
    linkAccentClass: 'text-[#B76E00]',
  },
  'Interview & Negosiasi': {
    badgeBgClass: 'bg-[#EFF6FF]',
    badgeTextClass: 'text-[#1D4ED8]',
    middleLayerClass: 'bg-[#EFF6FF] border-[#DBEAFE]',
    backLayerClass: 'bg-[#EFF6FF]/75 border-[#EFF6FF]',
    linkAccentClass: 'text-[#1D4ED8]',
  },
  'Fresh Graduate': {
    badgeBgClass: 'bg-[#ECFDF5]',
    badgeTextClass: 'text-[#047857]',
    middleLayerClass: 'bg-[#ECFDF5] border-[#D1FAE5]',
    backLayerClass: 'bg-[#ECFDF5]/75 border-[#ECFDF5]',
    linkAccentClass: 'text-[#047857]',
  },
};

export function getGuideCategoryTheme(category: CareerGuide['category'] | string): GuideCategoryTheme {
  return GUIDE_CATEGORY_THEMES[category] ?? DEFAULT_CATEGORY_THEME;
}
