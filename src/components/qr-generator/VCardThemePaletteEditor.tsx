import { AlertTriangle, RotateCcw } from 'lucide-react';
import { VCARD_THEME_PRESETS } from '../../types/qrGenerator';
import type {
  VCardPremiumStyle,
  VCardThemePalette,
} from '../../types/qrGenerator';
import { hasLowColorContrast } from '../../lib/qrHelpers';
import { getVCardThemeContrastPair, withAlpha } from '../../lib/vcardThemes';
import { ColorHexPicker } from './QRFormPrimitives';

const PALETTE_LABELS: Record<
  VCardPremiumStyle,
  {
    primary: string;
    secondary: string;
    surface: string;
    text: string;
    contrastHint: string;
  }
> = {
  editorial: {
    primary: 'Warna aksen (Garis & Tautan)',
    secondary: 'Warna teks sekunder (Label & Meta)',
    surface: 'Warna kertas (Latar)',
    text: 'Warna tinta (Teks Utama)',
    contrastHint:
      'Kontras antara warna kertas (latar) dan warna tinta terlalu rendah untuk standar WCAG AA.',
  },
  executive: {
    primary: 'Warna kartu',
    secondary: 'Warna aksen foil',
    surface: 'Warna latar halaman',
    text: 'Warna teks di kartu',
    contrastHint:
      'Kontras antara warna kartu dan warna teks di kartu terlalu rendah untuk standar WCAG AA.',
  },
  bento: {
    primary: 'Warna ubin utama (Hero)',
    secondary: 'Warna ubin aksi',
    surface: 'Warna latar halaman',
    text: 'Warna teks & ikon',
    contrastHint:
      'Kontras antara warna latar halaman dan warna teks terlalu rendah untuk standar WCAG AA.',
  },
};

export interface VCardThemePaletteEditorProps {
  style: VCardPremiumStyle;
  palette: VCardThemePalette;
  onChange: (next: VCardThemePalette) => void;
}

export default function VCardThemePaletteEditor({
  style,
  palette,
  onChange,
}: VCardThemePaletteEditorProps) {
  const presetGroup = VCARD_THEME_PRESETS[style];
  const labels = PALETTE_LABELS[style];
  const [contrastBg, contrastFg] = getVCardThemeContrastPair(style, palette);
  const isLowContrast = hasLowColorContrast(contrastBg, contrastFg, 4.5);

  const patchPalette = (patch: Partial<VCardThemePalette>) => {
    onChange({ ...palette, ...patch });
  };

  return (
    <div className="space-y-4 pt-1">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-bold text-zinc-900">
            Preset palet warna {presetGroup.label}
          </p>
          <button
            type="button"
            onClick={() => onChange(presetGroup.defaultPalette)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Palet
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {presetGroup.schemes.map((scheme) => {
            const active =
              palette.primary.toUpperCase() === scheme.palette.primary.toUpperCase() &&
              palette.secondary.toUpperCase() === scheme.palette.secondary.toUpperCase() &&
              palette.surface.toUpperCase() === scheme.palette.surface.toUpperCase() &&
              palette.text.toUpperCase() === scheme.palette.text.toUpperCase();

            return (
              <button
                key={scheme.id}
                type="button"
                onClick={() => onChange(scheme.palette)}
                className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/40'
                    : 'border-zinc-200 hover:border-zinc-300 bg-white'
                }`}
              >
                <div
                  className="flex items-center h-6 rounded border overflow-hidden mb-1.5"
                  style={{ borderColor: withAlpha(scheme.palette.text, 0.25) }}
                >
                  <span
                    className="flex-1 h-full"
                    style={{ backgroundColor: scheme.palette.primary }}
                  />
                  <span
                    className="flex-1 h-full"
                    style={{ backgroundColor: scheme.palette.secondary }}
                  />
                  <span
                    className="flex-1 h-full"
                    style={{ backgroundColor: scheme.palette.surface }}
                  />
                  <span
                    className="w-4 h-full"
                    style={{ backgroundColor: scheme.palette.text }}
                  />
                </div>
                <span className="block text-[11px] font-semibold text-zinc-800 truncate">
                  {scheme.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ColorHexPicker
            label={labels.primary}
            value={palette.primary}
            onChange={(hex) => patchPalette({ primary: hex })}
          />
          <ColorHexPicker
            label={labels.secondary}
            value={palette.secondary}
            onChange={(hex) => patchPalette({ secondary: hex })}
          />
          <ColorHexPicker
            label={labels.surface}
            value={palette.surface}
            onChange={(hex) => patchPalette({ surface: hex })}
          />
          <ColorHexPicker
            label={labels.text}
            value={palette.text}
            onChange={(hex) => patchPalette({ text: hex })}
          />
        </div>

        {isLowContrast && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <span>
              {labels.contrastHint} Pilih warna teks lebih kontras agar kartu tetap terbaca jelas.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
