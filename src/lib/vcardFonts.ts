export const VCARD_SERIF_STACK =
  "Fraunces, 'Iowan Old Style', Georgia, serif";

export const VCARD_MONO_STACK =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

const VCARD_THEME_FONTS_LINK_ID = 'vcard-theme-fonts';
const VCARD_THEME_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..600;1,9..144,400&family=JetBrains+Mono:wght@400;500&display=swap';

/**
 * Menyisipkan Google Fonts (Fraunces & JetBrains Mono) secara lazy dan idempoten
 * hanya saat tampilan vCard bertema Editorial atau Executive Card dirender.
 */
export function ensureVCardThemeFonts(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(VCARD_THEME_FONTS_LINK_ID)) return;

  const link = document.createElement('link');
  link.id = VCARD_THEME_FONTS_LINK_ID;
  link.rel = 'stylesheet';
  link.href = VCARD_THEME_FONTS_HREF;
  document.head.appendChild(link);
}
