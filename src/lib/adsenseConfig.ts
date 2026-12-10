export const ADSENSE_CLIENT_ID = 'ca-pub-5130327248259316';

export type AdSensePlacement =
  | 'home_mid'
  | 'panduan_index'
  | 'panduan_detail_inline'
  | 'panduan_detail_sidebar'
  | 'builder_ats'
  | 'builder_creative'
  | 'builder_portfolio'
  | 'cek_cv'
  | 'qr_generator';

export interface AdPlacementSpec {
  envKey: string;
  format: 'auto' | 'horizontal' | 'rectangle';
  minHeightClass: string;
  label: string;
  layoutKey?: string;
}

export const AD_PLACEMENT_SPECS: Record<AdSensePlacement, AdPlacementSpec> = {
  home_mid: {
    envKey: 'VITE_ADSENSE_SLOT_HOME',
    format: 'horizontal',
    minHeightClass: 'min-h-[96px]',
    label: 'Iklan Beranda',
  },
  panduan_index: {
    envKey: 'VITE_ADSENSE_SLOT_PANDUAN_INDEX',
    format: 'horizontal',
    minHeightClass: 'min-h-[96px]',
    label: 'Iklan Katalog Panduan',
  },
  panduan_detail_inline: {
    envKey: 'VITE_ADSENSE_SLOT_PANDUAN_DETAIL',
    format: 'auto',
    minHeightClass: 'min-h-[100px]',
    label: 'Iklan Dalam Panduan',
  },
  panduan_detail_sidebar: {
    envKey: 'VITE_ADSENSE_SLOT_PANDUAN_SIDEBAR',
    format: 'rectangle',
    minHeightClass: 'min-h-[250px]',
    label: 'Iklan Sidebar Panduan',
  },
  builder_ats: {
    envKey: 'VITE_ADSENSE_SLOT_BUILDER',
    format: 'horizontal',
    minHeightClass: 'min-h-[90px]',
    label: 'Iklan CV ATS Builder',
  },
  builder_creative: {
    envKey: 'VITE_ADSENSE_SLOT_CREATIVE',
    format: 'horizontal',
    minHeightClass: 'min-h-[90px]',
    label: 'Iklan Creative Builder',
  },
  builder_portfolio: {
    envKey: 'VITE_ADSENSE_SLOT_PORTFOLIO',
    format: 'horizontal',
    minHeightClass: 'min-h-[90px]',
    label: 'Iklan Portfolio Builder',
  },
  cek_cv: {
    envKey: 'VITE_ADSENSE_SLOT_CEK_CV',
    format: 'horizontal',
    minHeightClass: 'min-h-[96px]',
    label: 'Iklan Cek Kualitas CV',
  },
  qr_generator: {
    envKey: 'VITE_ADSENSE_SLOT_QR',
    format: 'horizontal',
    minHeightClass: 'min-h-[90px]',
    label: 'Iklan QR Generator',
  },
};

const VALID_SLOT_ID_REGEX = /^\d{6,20}$/;

const AD_BLOCKED_PATH_PREFIXES = [
  '/login',
  '/register',
  '/email-confirmed',
  '/my-resumes',
  '/my-qr-codes',
  '/download-history',
  '/settings',
  '/admin',
  '/partner-logout',
  '/q/',
  '/privacy',
  '/terms',
  '/cookies',
  '/donate',
  '/changelog',
];

export function sanitizeAdSlotId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return VALID_SLOT_ID_REGEX.test(trimmed) ? trimmed : null;
}

export function resolveAdSenseSlotId(
  placement: AdSensePlacement,
  envRecord: Record<string, unknown>
): string | null {
  const spec = AD_PLACEMENT_SPECS[placement];
  if (!spec) return null;
  const specific = sanitizeAdSlotId(envRecord[spec.envKey]);
  if (specific) return specific;
  return sanitizeAdSlotId(envRecord.VITE_ADSENSE_SLOT_DEFAULT);
}

export function isAdAllowedOnPathname(rawPathname: string): boolean {
  const pathname = (rawPathname || '/').split('?')[0].split('#')[0].trim().toLowerCase() || '/';
  return !AD_BLOCKED_PATH_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
