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

export type QRImageCropShape = 'circle' | 'rounded' | 'square' | 'free';

export interface QRImageCropSpec {
  styleLabel: string;
  targetLabel: string;
  ratioLabel: string;
  shapeLabel: string;
  recommendedSizeText: string;
  aspectRatio?: number;
  cropShape: QRImageCropShape;
  maxChars: number;
}

const STYLE_LABELS: Record<VCardDesignStyle, string> = {
  default: 'Default',
  brutalism: 'Brutalism',
  editorial: 'Editorial',
  executive: 'Executive Card',
  bento: 'Bento Grid',
};

/**
 * Mengembalikan spesifikasi rasio crop, bentuk bingkai, dan ukuran output gambar
 * sesuai jenis QR (`vcard` / `business`), target (`avatar` / `banner` / `cover` / `splash`),
 * dan gaya tampilan aktif. Mengembalikan `null` jika slot gambar tidak digunakan di gaya aktif.
 */
export function resolveQRImageCropSpec(
  qrType: 'vcard' | 'business',
  target: 'avatar' | 'banner' | 'cover' | 'splash',
  designStyle?: VCardDesignStyle
): QRImageCropSpec | null {
  const style = normalizeVCardDesignStyle(designStyle);
  const styleLabel = STYLE_LABELS[style];

  if (target === 'splash') {
    return {
      styleLabel,
      targetLabel: 'Layar Selamat Datang',
      ratioLabel: 'Bebas',
      shapeLabel: 'Proporsional',
      recommendedSizeText: 'Maks. 360 px (proporsional)',
      aspectRatio: undefined,
      cropShape: 'free',
      maxChars: 14000,
    };
  }

  if (qrType === 'vcard' && target === 'avatar') {
    if (style === 'editorial') {
      return {
        styleLabel,
        targetLabel: 'Foto Profil',
        ratioLabel: '3:4',
        shapeLabel: 'Potret Tajam',
        recommendedSizeText: '480 × 640 px',
        aspectRatio: 3 / 4,
        cropShape: 'square',
        maxChars: 16000,
      };
    }
    if (style === 'brutalism') {
      return {
        styleLabel,
        targetLabel: 'Foto Profil',
        ratioLabel: '1:1',
        shapeLabel: 'Kotak Membulat Tegas',
        recommendedSizeText: '360 × 360 px',
        aspectRatio: 1,
        cropShape: 'rounded',
        maxChars: 14000,
      };
    }
    if (style === 'bento') {
      return {
        styleLabel,
        targetLabel: 'Foto Profil',
        ratioLabel: '1:1',
        shapeLabel: 'Kotak Membulat',
        recommendedSizeText: '360 × 360 px',
        aspectRatio: 1,
        cropShape: 'rounded',
        maxChars: 14000,
      };
    }
    return {
      styleLabel,
      targetLabel: 'Foto Profil',
      ratioLabel: '1:1',
      shapeLabel: 'Lingkaran',
      recommendedSizeText: '360 × 360 px',
      aspectRatio: 1,
      cropShape: 'circle',
      maxChars: 14000,
    };
  }

  if (qrType === 'vcard' && target === 'banner') {
    if (style === 'editorial' || style === 'executive') {
      return null;
    }
    if (style === 'bento') {
      return {
        styleLabel,
        targetLabel: 'Latar Ubin Hero',
        ratioLabel: '2:1',
        shapeLabel: 'Lanskap Membulat',
        recommendedSizeText: '800 × 400 px',
        aspectRatio: 2,
        cropShape: 'rounded',
        maxChars: 28000,
      };
    }
    return {
      styleLabel,
      targetLabel: 'Banner Atas',
      ratioLabel: '4:3',
      shapeLabel: style === 'brutalism' ? 'Banner Kotak' : 'Banner Hero',
      recommendedSizeText: '800 × 600 px',
      aspectRatio: 4 / 3,
      cropShape: 'square',
      maxChars: 28000,
    };
  }

  // qrType === 'business' && target === 'cover'
  if (style === 'executive') {
    return {
      styleLabel,
      targetLabel: 'Logo / Ikon Bisnis',
      ratioLabel: '1:1',
      shapeLabel: 'Kotak Membulat',
      recommendedSizeText: '360 × 360 px',
      aspectRatio: 1,
      cropShape: 'rounded',
      maxChars: 16000,
    };
  }
  if (style === 'bento') {
    return {
      styleLabel,
      targetLabel: 'Latar Ubin Hero',
      ratioLabel: '2:1',
      shapeLabel: 'Lanskap Membulat',
      recommendedSizeText: '800 × 400 px',
      aspectRatio: 2,
      cropShape: 'rounded',
      maxChars: 28000,
    };
  }
  if (style === 'brutalism' || style === 'editorial') {
    return {
      styleLabel,
      targetLabel: 'Gambar Header Bisnis',
      ratioLabel: '16:9',
      shapeLabel: style === 'brutalism' ? 'Lanskap Membulat' : 'Lanskap Tajam',
      recommendedSizeText: '800 × 450 px',
      aspectRatio: 16 / 9,
      cropShape: style === 'brutalism' ? 'rounded' : 'square',
      maxChars: 28000,
    };
  }

  return {
    styleLabel,
    targetLabel: 'Gambar Header Bisnis',
    ratioLabel: '16:10',
    shapeLabel: 'Header Membulat',
    recommendedSizeText: '800 × 500 px',
    aspectRatio: 16 / 10,
    cropShape: 'rounded',
    maxChars: 28000,
  };
}
