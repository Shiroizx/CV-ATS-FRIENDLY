import { VCARD_THEME_PRESETS } from '../types/qrGenerator.ts';
import type {
  VCardDesignStyle,
  VCardPremiumStyle,
  VCardThemePalette,
} from '../types/qrGenerator.ts';

const VALID_DESIGN_STYLES = new Set<VCardDesignStyle>([
  'default',
  'brutalism',
  'editorial',
  'executive',
  'bento',
]);

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function normalizeHexOrFallback(raw: string | undefined, fallback: string): string {
  const clean = (raw || '').trim();
  if (HEX_COLOR_RE.test(clean)) {
    return clean.toUpperCase();
  }
  return fallback;
}

export function normalizeVCardDesignStyle(raw: unknown): VCardDesignStyle {
  if (typeof raw === 'string' && VALID_DESIGN_STYLES.has(raw as VCardDesignStyle)) {
    return raw as VCardDesignStyle;
  }
  return 'default';
}

export function isVCardPremiumStyle(
  style: VCardDesignStyle | undefined
): style is VCardPremiumStyle {
  return style === 'editorial' || style === 'executive' || style === 'bento';
}

export function getVCardThemePaletteKey(
  style: VCardPremiumStyle
): 'editorialPalette' | 'executivePalette' | 'bentoPalette' {
  switch (style) {
    case 'editorial':
      return 'editorialPalette';
    case 'executive':
      return 'executivePalette';
    case 'bento':
      return 'bentoPalette';
  }
}

export function resolveVCardThemePalette(
  style: VCardPremiumStyle,
  palette?: Partial<VCardThemePalette> | null
): VCardThemePalette {
  const fallback = VCARD_THEME_PRESETS[style].defaultPalette;
  return {
    primary: normalizeHexOrFallback(palette?.primary, fallback.primary),
    secondary: normalizeHexOrFallback(palette?.secondary, fallback.secondary),
    surface: normalizeHexOrFallback(palette?.surface, fallback.surface),
    text: normalizeHexOrFallback(palette?.text, fallback.text),
  };
}

export function getVCardThemeContrastPair(
  style: VCardPremiumStyle,
  palette: VCardThemePalette
): [string, string] {
  if (style === 'executive') {
    return [palette.primary, palette.text];
  }
  return [palette.surface, palette.text];
}

export function withAlpha(hex: string, alpha: number): string {
  const clean = (hex || '').trim();
  if (!HEX_COLOR_RE.test(clean)) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const body = clean.slice(1);
  const full =
    body.length === 3
      ? body
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : body;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getNameInitials(fullName: string): string {
  const words = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

export interface BentoTileSpec {
  id: string;
  span: 1 | 2;
}

/**
 * Menyusun ubin grid 2 kolom agar ubin span-1 yang tidak berpasangan
 * (sebelum ubin span-2 atau di akhir daftar) otomatis diperlebar ke span-2.
 */
export function layoutBentoTiles<T extends BentoTileSpec>(
  tiles: readonly T[]
): T[] {
  const result: T[] = [];
  let col = 0;

  for (const tile of tiles) {
    if (tile.span === 2) {
      if (col === 1 && result.length > 0) {
        result[result.length - 1] = {
          ...result[result.length - 1],
          span: 2,
        };
        col = 0;
      }
      result.push({ ...tile, span: 2 });
    } else {
      result.push({ ...tile, span: 1 });
      col = col === 0 ? 1 : 0;
    }
  }

  if (col === 1 && result.length > 0) {
    result[result.length - 1] = {
      ...result[result.length - 1],
      span: 2,
    };
  }

  return result;
}

/**
 * Mengembalikan hex kapital (#RGB atau #RRGGBB) jika ketikan sudah lengkap & valid;
 * mengembalikan null saat pengguna masih mengetik karakter parsial agar input tidak me-reset.
 */
export function parseCommittedHexInput(raw: string): string | null {
  const clean = (raw || '').trim();
  if (HEX_COLOR_RE.test(clean)) {
    return clean.toUpperCase();
  }
  return null;
}

/**
 * Memastikan Enter/Space hanya membalik kartu Executive saat fokus berada pada kartu itu sendiri,
 * bukan pada tautan/tombol interaktif di sisi belakang kartu.
 */
export function shouldFlipExecutiveCardOnKeyDown(
  key: string,
  isSelfTarget: boolean
): boolean {
  return isSelfTarget && (key === 'Enter' || key === ' ');
}
