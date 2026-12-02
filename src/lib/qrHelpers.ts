import {
  BUSINESS_DAYS,
  DEFAULT_VCARD_BRUTALISM_PALETTE,
} from '../types/qrGenerator.ts';
import {
  getVCardThemePaletteKey,
  isVCardPremiumStyle,
  resolveVCardThemePalette,
} from './vcardThemes.ts';
import type {
  BusinessContent,
  BusinessDayKey,
  BusinessScheduleMode,
  QRContentData,
  QRDomainMode,
  QRPasswordOptions,
  QRStyleOptions,
  UrlContent,
  VCardBrutalismPalette,
  VCardContent,
  VCardEmailItem,
  VCardSocialItem,
} from '../types/qrGenerator.ts';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const UNSAFE_SCHEME_PREFIX = /^(javascript|vbscript|data):/i;
const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB (sesuai referensi UI)
const ALLOWED_LOGO_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/svg+xml',
  'image/webp',
]);

/**
 * Menambahkan protokol https:// secara otomatis bila belum ada.
 */
export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (UNSAFE_SCHEME_PREFIX.test(trimmed)) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Memvalidasi format URL situs web yang aman.
 */
export function validateUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (UNSAFE_SCHEME_PREFIX.test(trimmed)) return false;

  const normalized = normalizeUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname;
    if (!host) return false;
    return host === 'localhost' || (host.includes('.') && !host.startsWith('.') && !host.endsWith('.'));
  } catch {
    return false;
  }
}

/**
 * Menjaga tautan eksternal tetap aman dari skema berbahaya (XSS).
 */
export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || UNSAFE_SCHEME_PREFIX.test(trimmed)) return '#';

  const normalized = normalizeUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return '#';
    }
    return parsed.toString().replace(/\/$/, trimmed.endsWith('/') ? '/' : '');
  } catch {
    return '#';
  }
}

/**
 * Mengambil label domain/path ringkas untuk bilah alamat mockup ponsel.
 */
export function extractDisplayHost(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'www.mywebsite.com';
  try {
    const parsed = new URL(normalizeUrl(trimmed));
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.hostname}${path}`;
  } catch {
    return trimmed;
  }
}

function validatePasswordOptions(
  passwordOpts: QRPasswordOptions,
  errors: Record<string, string>
): void {
  if (passwordOpts.enabled && !passwordOpts.alreadyProtected) {
    if (!passwordOpts.password || passwordOpts.password.trim().length < 4) {
      errors.password = 'Kata sandi minimal 4 karakter.';
    }
  } else if (
    passwordOpts.enabled &&
    passwordOpts.password.trim().length > 0 &&
    passwordOpts.password.trim().length < 4
  ) {
    errors.password = 'Kata sandi baru minimal 4 karakter.';
  }
}

/**
 * Validasi format email sederhana yang aman.
 */
export function validateEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Validasi form URL Situs Web + Kata sandi opsional di Langkah 2 & 3.
 */
export function validateUrlQRForm(
  content: UrlContent,
  passwordOpts: QRPasswordOptions
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!content.url.trim()) {
    errors.url = 'URL Situs Web wajib diisi.';
  } else if (!validateUrl(content.url)) {
    errors.url = 'Masukkan URL situs web yang valid (misalnya https://www.mywebsite.com).';
  }

  validatePasswordOptions(passwordOpts, errors);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

function validateCommonOptionalContactFields(
  fields: {
    website: string;
    addressMode: 'manual' | 'url';
    addressUrl: string;
    emails: VCardEmailItem[];
    socials: VCardSocialItem[];
  },
  errors: Record<string, string>
): void {
  if (fields.website.trim() && !validateUrl(fields.website)) {
    errors.website = 'Masukkan URL situs web yang valid (misalnya https://adlzil.engineer).';
  }

  if (fields.addressMode === 'url' && fields.addressUrl.trim() && !validateUrl(fields.addressUrl)) {
    errors.addressUrl = 'Masukkan URL alamat/peta yang valid.';
  }

  const invalidEmail = fields.emails.some(
    (item) => item.email.trim().length > 0 && !validateEmailAddress(item.email)
  );
  if (invalidEmail) {
    errors.emails = 'Periksa format alamat email agar valid.';
  }

  const invalidSocial = fields.socials.some(
    (item) => item.url.trim().length > 0 && !validateUrl(item.url)
  );
  if (invalidSocial) {
    errors.socials = 'Periksa URL tautan media sosial agar valid.';
  }
}

/**
 * Validasi form vCard + Kata sandi opsional di Langkah 2 & 3.
 */
export function validateVCardQRForm(
  content: VCardContent,
  passwordOpts: QRPasswordOptions
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!content.fullName.trim()) {
    errors.fullName = 'Nama lengkap wajib diisi.';
  }

  validateCommonOptionalContactFields(content, errors);
  validatePasswordOptions(passwordOpts, errors);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validasi form Halaman Bisnis + Kata sandi opsional di Langkah 2 & 3.
 */
export function validateBusinessQRForm(
  content: BusinessContent,
  passwordOpts: QRPasswordOptions
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!content.companyName.trim()) {
    errors.companyName = 'Nama perusahaan wajib diisi.';
  }

  for (const btn of content.buttons) {
    const cleanLabel = btn.label.trim();
    const cleanUrl = btn.url.trim();
    if (!cleanLabel && !cleanUrl) continue;
    if (!cleanLabel) {
      errors[`button_label_${btn.id}`] = 'Teks tombol wajib diisi.';
    }
    if (!cleanUrl) {
      errors[`button_url_${btn.id}`] = 'URL tombol wajib diisi.';
    } else if (!validateUrl(cleanUrl)) {
      errors[`button_url_${btn.id}`] = 'Anda memasukkan tautan yang tidak valid.';
    }
  }

  validateCommonOptionalContactFields(content, errors);
  validatePasswordOptions(passwordOpts, errors);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validasi terpadu untuk semua jenis konten QR aktif.
 */
export function validateQRForm(
  content: QRContentData,
  passwordOpts: QRPasswordOptions
): { isValid: boolean; errors: Record<string, string> } {
  if (content.type === 'vcard') {
    return validateVCardQRForm(content, passwordOpts);
  }
  if (content.type === 'business') {
    return validateBusinessQRForm(content, passwordOpts);
  }
  return validateUrlQRForm(content, passwordOpts);
}

/**
 * Menentukan string yang di-encode ke matriks QR:
 * Seluruh QR URL selalu diarahkan ke tautan dinamis `/q/:shortCode` agar QR
 * baru aktif setelah pengguna masuk akun dan mengklik Simpan atau Unduh QR,
 * sekaligus mendukung proteksi sandi, pelacakan scan, dan edit URL tujuan.
 */
export function resolveUrlQRPayload(
  origin: string,
  shortCode: string,
  domainMode: QRDomainMode = 'default',
  publicDomain: string = PUBLIC_QR_DOMAIN
): string {
  const cleanCode = shortCode.trim();
  const resolvedDomain = normalizePublicQRDomain(publicDomain);
  if (domainMode !== 'default' && cleanCode) {
    return `https://${cleanCode.toLowerCase()}.${resolvedDomain}`;
  }
  const cleanOrigin = origin.replace(/\/$/, '');
  return `${cleanOrigin}/q/${cleanCode || 'preview'}`;
}

/**
 * Menentukan tautan buka pratinjau langsung di aplikasi:
 * Saat diakses dari server development/lokal (localhost / LAN IP), arahkan ke rute `/q/:shortCode`
 * di origin aktif agar perubahan lokal bisa langsung diuji tanpa terlempar ke server production.
 */
export function resolveQRViewerLink(
  origin: string,
  shortCode: string,
  domainMode: QRDomainMode = 'default',
  publicDomain: string = PUBLIC_QR_DOMAIN
): string {
  const cleanOrigin = origin.replace(/\/$/, '');
  const cleanCode = shortCode.trim();
  const resolvedDomain = normalizePublicQRDomain(publicDomain);
  let isProdHost = false;
  try {
    const host = new URL(cleanOrigin).hostname.toLowerCase();
    isProdHost = KNOWN_QR_PUBLIC_DOMAINS.some(
      (knownDomain) => host === knownDomain || host.endsWith(`.${knownDomain}`)
    );
  } catch {
    isProdHost = false;
  }

  if (isProdHost) {
    return resolveUrlQRPayload(origin, shortCode, domainMode, resolvedDomain);
  }
  const basePath = `${cleanOrigin}/q/${cleanCode || 'preview'}`;
  if (resolvedDomain !== PUBLIC_QR_DOMAIN) {
    return `${basePath}?domain=${encodeURIComponent(resolvedDomain)}`;
  }
  return basePath;
}

/**
 * Mengurai warna hex #rgb atau #rrggbb menjadi RGB 0..255.
 */
function parseHexRgb(hex: string): [number, number, number] | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  return null;
}

/**
 * Menghitung luminansi relatif WCAG (0..1).
 */
export function calculateRelativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0;

  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Menghitung rasio kontras WCAG antara dua warna hex.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = calculateRelativeLuminance(hexA);
  const lumB = calculateRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function normalizeHexOrFallback(raw: string | undefined, fallback: string): string {
  const clean = (raw || '').trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(clean)) {
    return clean.toUpperCase();
  }
  return fallback;
}

/**
 * Menormalkan palet warna Brutalism vCard agar seluruh token warna memiliki hex valid.
 */
export function resolveVCardBrutalismPalette(
  palette?: Partial<VCardBrutalismPalette> | null
): VCardBrutalismPalette {
  return {
    primary: normalizeHexOrFallback(
      palette?.primary,
      DEFAULT_VCARD_BRUTALISM_PALETTE.primary
    ),
    secondary: normalizeHexOrFallback(
      palette?.secondary,
      DEFAULT_VCARD_BRUTALISM_PALETTE.secondary
    ),
    surface: normalizeHexOrFallback(
      palette?.surface,
      DEFAULT_VCARD_BRUTALISM_PALETTE.surface
    ),
    text: normalizeHexOrFallback(
      palette?.text,
      DEFAULT_VCARD_BRUTALISM_PALETTE.text
    ),
  };
}

/**
 * Memilih warna teks paling terbaca (WCAG AA) di atas latar warna tertentu.
 */
export function pickAccessibleInkOnColor(
  bgHex: string,
  preferredDark = '#111827',
  preferredLight = '#FFFFFF'
): string {
  const darkRatio = getContrastRatio(bgHex, preferredDark);
  const lightRatio = getContrastRatio(bgHex, preferredLight);
  if (darkRatio >= lightRatio && darkRatio >= 4.5) return preferredDark;
  if (lightRatio > darkRatio && lightRatio >= 4.5) return preferredLight;
  const fallbackDarkRatio = getContrastRatio(bgHex, '#09090B');
  const fallbackLightRatio = getContrastRatio(bgHex, '#FFFFFF');
  return fallbackDarkRatio >= fallbackLightRatio ? '#09090B' : '#FFFFFF';
}

/**
 * Mendeteksi apakah dua warna memiliki rasio kontras di bawah ambang WCAG AA.
 */
export function hasLowColorContrast(
  hexA: string,
  hexB: string,
  minRatio = 4.5
): boolean {
  return getContrastRatio(hexA, hexB) < minRatio;
}

/**
 * Menentukan warna status bar atas dan bottom bar Home Indicator mockup iPhone untuk vCard.
 */
export function resolveVCardPreviewChrome(content: VCardContent): {
  statusBarBg: string;
  bottomBg: string;
  overlayStatusBar: boolean;
  statusBarLightText: boolean;
} {
  const hasBanner = Boolean(content.bannerDataUrl);
  const style = content.designStyle ?? 'default';
  if (style === 'brutalism') {
    const palette = resolveVCardBrutalismPalette(content.brutalismPalette);
    return {
      statusBarBg: palette.primary,
      bottomBg: palette.surface,
      overlayStatusBar: hasBanner,
      statusBarLightText:
        hasBanner || calculateRelativeLuminance(palette.primary) <= 0.45,
    };
  }

  if (isVCardPremiumStyle(style)) {
    const palette = resolveVCardThemePalette(
      style,
      content[getVCardThemePaletteKey(style)]
    );
    return {
      statusBarBg: palette.surface,
      bottomBg: palette.surface,
      overlayStatusBar: false,
      statusBarLightText: calculateRelativeLuminance(palette.surface) <= 0.45,
    };
  }

  const primaryBg = normalizeHexOrFallback(content.primaryColor, '#6594FF');
  const secondaryBg = normalizeHexOrFallback(content.secondaryColor, '#FFFFFF');
  return {
    statusBarBg: primaryBg,
    bottomBg: secondaryBg,
    overlayStatusBar: hasBanner,
    statusBarLightText: hasBanner,
  };
}

/**
 * Menentukan warna status bar atas dan bottom bar Home Indicator mockup iPhone untuk Halaman Bisnis.
 */
export function resolveBusinessPreviewChrome(content: BusinessContent): {
  statusBarBg: string;
  bottomBg: string;
  statusBarLightText: boolean;
} {
  const style = content.designStyle ?? 'default';
  if (style === 'brutalism') {
    const palette = resolveVCardBrutalismPalette(content.brutalismPalette);
    return {
      statusBarBg: palette.primary,
      bottomBg: palette.surface,
      statusBarLightText: calculateRelativeLuminance(palette.primary) <= 0.45,
    };
  }

  if (isVCardPremiumStyle(style)) {
    const palette = resolveVCardThemePalette(
      style,
      content[getVCardThemePaletteKey(style)]
    );
    return {
      statusBarBg: palette.surface,
      bottomBg: palette.surface,
      statusBarLightText: calculateRelativeLuminance(palette.surface) <= 0.45,
    };
  }

  const primaryBg = normalizeHexOrFallback(content.primaryColor, '#ECEDF1');
  return {
    statusBarBg: primaryBg,
    bottomBg: '#F8FAFC',
    statusBarLightText: calculateRelativeLuminance(primaryBg) < 0.45,
  };
}

/**
 * Memeriksa keterbacaan QR (kontras warna rendah atau warna terbalik).
 */
export function checkQRScannability(style: QRStyleOptions): {
  ratio: number;
  isLowContrast: boolean;
  isInverted: boolean;
  warnings: string[];
} {
  const effectiveBg = style.bgTransparent ? '#FFFFFF' : style.bgColor;
  const fgRatio = getContrastRatio(style.dotColor, effectiveBg);
  const ratio = style.useGradient
    ? Math.min(fgRatio, getContrastRatio(style.gradientSecondaryColor, effectiveBg))
    : fgRatio;

  const fgLum = calculateRelativeLuminance(style.dotColor);
  const bgLum = calculateRelativeLuminance(effectiveBg);

  const isLowContrast = ratio < 3.0;
  const isInverted = fgLum > bgLum + 0.05;
  const warnings: string[] = [];

  if (isLowContrast) {
    warnings.push('Kontras warna titik dan latar terlalu rendah — kamera mungkin kesulitan memindai QR.');
  }
  if (isInverted) {
    warnings.push('Warna titik lebih terang dari latar belakang (QR terbalik) — beberapa kamera HP lama tidak mendukung pola ini.');
  }

  return { ratio, isLowContrast, isInverted, warnings };
}

/**
 * Memvalidasi metadata file logo / gambar unggahan (maks 5 MB, JPG/PNG/SVG/WebP/JFIF).
 */
export function validateLogoFileMeta(meta: { size: number; type: string; name?: string }): {
  valid: boolean;
  error?: string;
} {
  const mime = meta.type.toLowerCase();
  const isJfif = /\.jfif$/i.test(meta.name || '');
  if (!ALLOWED_LOGO_MIME.has(mime) && !isJfif) {
    return {
      valid: false,
      error: 'Format gambar harus PNG, JPG, SVG, atau WebP.',
    };
  }
  if (meta.size > MAX_LOGO_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Ukuran file gambar melebihi batas maksimum 5 MB.',
    };
  }
  return { valid: true };
}

/**
 * Menghasilkan short_code unik 8 karakter alfanumerik aman.
 */
export function generateShortCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

/**
 * Menghasilkan ID baris deterministik-aman untuk daftar dinamis di form QR.
 */
export function createRowId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Menentukan judul QR yang rapi untuk ditampilkan di daftar tersimpan.
 */
export function getQRDisplayTitle(content: QRContentData): string {
  if (content.qrName.trim()) return content.qrName.trim();
  if (content.type === 'vcard') {
    return content.fullName.trim() || 'Kartu Nama vCard';
  }
  if (content.type === 'business') {
    return content.companyName.trim() || 'Halaman Bisnis';
  }
  const host = extractDisplayHost(content.url);
  return host || 'Kode QR Situs Web';
}

const WEEKDAY_KEYS = new Set<BusinessDayKey>(['mon', 'tue', 'wed', 'thu', 'fri']);

/**
 * Memformat string waktu HH:mm ke format tampilan 24 jam atau 12 jam AM/PM.
 */
export function formatBusinessTimeLabel(
  hhmm: string,
  mode: BusinessScheduleMode
): string {
  const [hRaw = '09', mRaw = '00'] = hhmm.trim().split(':');
  const hourNum = Math.min(23, Math.max(0, Number.parseInt(hRaw, 10) || 0));
  const minNum = Math.min(59, Math.max(0, Number.parseInt(mRaw, 10) || 0));
  const mm = String(minNum).padStart(2, '0');

  if (mode !== 'ampm') {
    return `${String(hourNum).padStart(2, '0')}:${mm}`;
  }

  const period = hourNum >= 12 ? 'PM' : 'AM';
  const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${String(hour12).padStart(2, '0')}:${mm} ${period}`;
}

export interface BusinessScheduleRow {
  key: BusinessDayKey;
  label: string;
  enabled: boolean;
  formattedIntervals: string[];
}

/**
 * Menghasilkan jadwal 7 hari terformat untuk Halaman Bisnis (termasuk mode Senin–Jumat massal).
 */
export function resolveBusinessScheduleRows(
  business: BusinessContent
): BusinessScheduleRow[] {
  return BUSINESS_DAYS.map((day) => {
    const useBulk = business.useWeekdayGroup && WEEKDAY_KEYS.has(day.key);
    const intervals = useBulk
      ? business.weekdayGroupIntervals
      : business.days[day.key]?.intervals ?? [];
    const enabled = useBulk
      ? intervals.length > 0
      : Boolean(business.days[day.key]?.enabled && intervals.length > 0);

    return {
      key: day.key,
      label: day.label,
      enabled,
      formattedIntervals: enabled
        ? intervals.map(
            (slot) =>
              `${formatBusinessTimeLabel(slot.start, business.scheduleMode)} - ${formatBusinessTimeLabel(
                slot.end,
                business.scheduleMode
              )}`
          )
        : [],
    };
  });
}

function escapeVCardText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function mapPhoneTypeToVcf(label: string): string {
  switch (label) {
    case 'Cara Kerja':
      return 'WORK,VOICE';
    case 'Ponsel':
      return 'CELL';
    case 'Rumah':
      return 'HOME';
    case 'Faks':
      return 'FAX';
    default:
      return 'VOICE';
  }
}

function mapEmailTypeToVcf(label: string): string {
  switch (label) {
    case 'Kerja':
      return 'WORK';
    case 'Pribadi':
      return 'HOME';
    default:
      return 'INTERNET';
  }
}

/**
 * Memformat data alamat manual vCard menjadi string satu baris yang rapi.
 */
export function formatVCardManualAddress(address: {
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}): string {
  return [
    address.street.trim(),
    address.city.trim(),
    address.state.trim(),
    address.postalCode.trim(),
    address.country.trim(),
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * Menghasilkan payload standar vCard 3.0 (.vcf) agar dapat langsung disimpan ke kontak ponsel.
 */
export function generateVCardVcfString(vcard: VCardContent): string {
  const fullName = vcard.fullName.trim() || 'Kontak Baru';
  const nameParts = fullName.split(/\s+/);
  const firstName = nameParts[0] || fullName;
  const lastName = nameParts.slice(1).join(' ');

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapeVCardText(fullName)}`,
    `N:${escapeVCardText(lastName)};${escapeVCardText(firstName)};;;`,
  ];

  if (vcard.company.trim()) {
    lines.push(`ORG:${escapeVCardText(vcard.company.trim())}`);
  }
  if (vcard.profession.trim()) {
    lines.push(`TITLE:${escapeVCardText(vcard.profession.trim())}`);
  }

  for (const phone of vcard.phones) {
    const cleanPhone = phone.number.replace(/[\r\n]+/g, ' ').trim();
    if (cleanPhone) {
      lines.push(`TEL;TYPE=${mapPhoneTypeToVcf(phone.label)}:${cleanPhone}`);
    }
  }

  for (const email of vcard.emails) {
    const cleanEmail = email.email.replace(/[\r\n]+/g, '').trim();
    if (cleanEmail) {
      lines.push(`EMAIL;TYPE=${mapEmailTypeToVcf(email.label)}:${cleanEmail}`);
    }
  }

  if (vcard.website.trim()) {
    const safeWeb = sanitizeExternalUrl(vcard.website);
    if (safeWeb !== '#') {
      lines.push(`URL:${safeWeb}`);
    }
  }

  if (vcard.addressMode === 'manual') {
    const hasManual =
      vcard.street.trim() ||
      vcard.city.trim() ||
      vcard.state.trim() ||
      vcard.postalCode.trim() ||
      vcard.country.trim();
    if (hasManual) {
      lines.push(
        `ADR;TYPE=WORK:;;${escapeVCardText(vcard.street.trim())};${escapeVCardText(
          vcard.city.trim()
        )};${escapeVCardText(vcard.state.trim())};${escapeVCardText(
          vcard.postalCode.trim()
        )};${escapeVCardText(vcard.country.trim())}`
      );
    }
  } else if (vcard.addressUrl.trim()) {
    const safeMap = sanitizeExternalUrl(vcard.addressUrl);
    if (safeMap !== '#') {
      lines.push(`URL;TYPE=Location:${safeMap}`);
    }
  }

  for (const social of vcard.socials) {
    const safeSocial = sanitizeExternalUrl(social.url);
    const safePlatform = String(social.platform || 'OTHER')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 32) || 'OTHER';
    if (safeSocial !== '#') {
      lines.push(`X-SOCIALPROFILE;TYPE=${safePlatform}:${safeSocial}`);
    }
  }

  if (vcard.summary.trim()) {
    lines.push(`NOTE:${escapeVCardText(vcard.summary.trim())}`);
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * Memicu pengunduhan file kontak `.vcf` pada perangkat pengguna.
 */
export function downloadVCardFile(vcard: VCardContent): void {
  const vcfContent = generateVCardVcfString(vcard);
  const blob = new Blob([vcfContent], { type: 'text/vcard;charset=utf-8' });
  const slug =
    (vcard.fullName.trim() || vcard.qrName.trim() || 'kontak')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .toLowerCase() || 'kontak';
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}.vcf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Menghasilkan data URL SVG pola watermark diagonal bertingkat untuk layar pratinjau QR.
 */
export function buildWatermarkTileDataUrl(isDarkSurface = false): string {
  const fillHex = isDarkSurface ? '#ffffff' : '#0f172a';
  const fillOpacity = isDarkSurface ? '0.26' : '0.16';
  const tileSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="150" viewBox="0 0 220 150"><g transform="rotate(-26 55 38)"><text x="55" y="34" text-anchor="middle" fill="${fillHex}" fill-opacity="${fillOpacity}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="800" letter-spacing="1.4">FREEBUILD CV</text><text x="55" y="49" text-anchor="middle" fill="${fillHex}" fill-opacity="${fillOpacity}" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="700" letter-spacing="1.2">PRATINJAU</text></g><g transform="rotate(-26 165 113)"><text x="165" y="109" text-anchor="middle" fill="${fillHex}" fill-opacity="${fillOpacity}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="800" letter-spacing="1.4">FREEBUILD CV</text><text x="165" y="124" text-anchor="middle" fill="${fillHex}" fill-opacity="${fillOpacity}" font-family="system-ui, -apple-system, sans-serif" font-size="9.5" font-weight="700" letter-spacing="1.2">PRATINJAU</text></g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tileSvg)}`;
}

export interface VCardImageCropLayout {
  normalizedRot: number;
  baseW: number;
  baseH: number;
  drawW: number;
  drawH: number;
  dx: number;
  dy: number;
  maxOffsetX: number;
  maxOffsetY: number;
  clampedOffsetX: number;
  clampedOffsetY: number;
}

/**
 * Menghitung ukuran render & batas pergeseran (pan/crop) yang identik untuk pratinjau CSS maupun kanvas.
 */
export function computeVCardImageCropLayout(params: {
  srcW: number;
  srcH: number;
  frameW: number;
  frameH: number;
  zoom: number;
  rotateDeg: number;
  cover?: boolean;
  offsetX?: number;
  offsetY?: number;
}): VCardImageCropLayout {
  const safeSrcW = Math.max(1, params.srcW);
  const safeSrcH = Math.max(1, params.srcH);
  const safeFrameW = Math.max(1, params.frameW);
  const safeFrameH = Math.max(1, params.frameH);

  const normalizedRot = ((params.rotateDeg % 360) + 360) % 360;
  const swapped = normalizedRot === 90 || normalizedRot === 270;
  const baseW = swapped ? safeSrcH : safeSrcW;
  const baseH = swapped ? safeSrcW : safeSrcH;

  const baseScale =
    params.cover !== false
      ? Math.max(safeFrameW / baseW, safeFrameH / baseH)
      : Math.min(safeFrameW / baseW, safeFrameH / baseH);
  const finalScale = baseScale * Math.max(1, params.zoom);

  const drawW = safeSrcW * finalScale;
  const drawH = safeSrcH * finalScale;
  const renderedW = baseW * finalScale;
  const renderedH = baseH * finalScale;

  const maxShiftX = Math.max(0, (renderedW - safeFrameW) / 2);
  const maxShiftY = Math.max(0, (renderedH - safeFrameH) / 2);
  const maxOffsetX = maxShiftX / safeFrameW;
  const maxOffsetY = maxShiftY / safeFrameH;

  const rawX = params.offsetX ?? 0;
  const rawY = params.offsetY ?? 0;
  const clampedOffsetX = Math.max(-maxOffsetX, Math.min(maxOffsetX, rawX));
  const clampedOffsetY = Math.max(-maxOffsetY, Math.min(maxOffsetY, rawY));

  return {
    normalizedRot,
    baseW,
    baseH,
    drawW,
    drawH,
    dx: clampedOffsetX * safeFrameW,
    dy: clampedOffsetY * safeFrameH,
    maxOffsetX,
    maxOffsetY,
    clampedOffsetX,
    clampedOffsetY,
  };
}

export interface VCardWavePoint {
  x: number;
  y: number;
}

export interface VCardWaveLayer {
  d: string;
  opacity: number;
}

function createSeededWaveRng(seed: number): () => number {
  let state = (Math.floor(Math.abs(seed)) || 1) >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clampWaveY(y: number): number {
  return Math.max(2, Math.min(98, Math.round(y * 10) / 10));
}

function mirrorWavePoints(points: VCardWavePoint[]): VCardWavePoint[] {
  return [...points]
    .reverse()
    .map((p) => ({ x: Math.round((400 - p.x) * 10) / 10, y: p.y }));
}

function buildClosedSmoothWavePath(points: VCardWavePoint[]): string {
  if (points.length < 2) {
    return 'M 0 100 L 400 100 Z';
  }
  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = Math.round((p1.x + (p2.x - p0.x) / 6) * 10) / 10;
    const cp1y = clampWaveY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = Math.round((p2.x - (p3.x - p1.x) / 6) * 10) / 10;
    const cp2y = clampWaveY(p2.y - (p3.y - p1.y) / 6);
    cmds.push(`C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`);
  }
  cmds.push('L 400 100 L 0 100 Z');
  return cmds.join(' ');
}

function buildClosedPolygonWavePath(points: VCardWavePoint[]): string {
  if (points.length < 2) {
    return 'M 0 100 L 400 100 Z';
  }
  const cmds = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length; i++) {
    cmds.push(`L ${points[i].x} ${points[i].y}`);
  }
  cmds.push('L 400 100 L 0 100 Z');
  return cmds.join(' ');
}

function sampleWavePoints(
  shape: 'smooth' | 'organic' | 'layered' | 'arch' | 'sharp',
  complexity: number,
  amp: number,
  seed: number,
  heightScale = 1
): VCardWavePoint[] {
  const rng = createSeededWaveRng(seed);
  const scaledAmp = Math.min(86, amp * heightScale);
  const yBottom = 94;
  const yTop = Math.max(8, yBottom - scaledAmp);

  if (shape === 'arch') {
    const peakCount = Math.max(2, Math.min(4, Math.round(complexity / 2) + 1));
    const tiltBias = (rng() - 0.5) * scaledAmp * 0.45;
    const pts: VCardWavePoint[] = [];
    for (let i = 0; i <= peakCount; i++) {
      const t = i / peakCount;
      const x = Math.round(t * 400 * 10) / 10;
      const archCurve = Math.sin(t * Math.PI);
      const jitter = i === 0 || i === peakCount ? tiltBias * (i === 0 ? -1 : 1) : (rng() - 0.5) * 12;
      const y = clampWaveY(yBottom - archCurve * scaledAmp * 0.85 - scaledAmp * 0.1 + jitter);
      pts.push({ x, y });
    }
    return pts;
  }

  const steps = Math.max(2, Math.min(12, complexity * 2));
  const phase = rng() > 0.5 ? 1 : -1;
  const pts: VCardWavePoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const baseT = i / steps;
    const xJitter =
      i === 0 || i === steps || shape === 'smooth'
        ? 0
        : (rng() - 0.5) * (400 / steps) * (shape === 'sharp' ? 0.28 : 0.34);
    const x = Math.round(Math.max(0, Math.min(400, baseT * 400 + xJitter)) * 10) / 10;

    const isCrest = (i % 2 === 0 ? 1 : -1) * phase > 0;
    const baseY = isCrest ? yTop + scaledAmp * 0.12 : yBottom - scaledAmp * 0.12;
    const variance =
      shape === 'smooth'
        ? (rng() - 0.5) * scaledAmp * 0.18
        : (rng() - 0.5) * scaledAmp * 0.48;
    const y = clampWaveY(baseY + variance);
    pts.push({ x, y });
  }

  return pts;
}

/**
 * Menghasilkan path SVG gelombang deterministik (`viewBox="0 0 400 100"`) untuk pemisah bawah banner vCard.
 */
export function generateVCardBannerWavePaths(wave: {
  shape: 'smooth' | 'organic' | 'layered' | 'arch' | 'sharp';
  complexity: number;
  height: number;
  seed: number;
  flipX?: boolean;
}): {
  backdropLayers: VCardWaveLayer[];
  foregroundPath: string;
} {
  const complexity = Math.max(1, Math.min(6, Math.round(wave.complexity)));
  const amp = Math.max(20, Math.min(78, wave.height));
  const seed = Math.max(1, Math.round(wave.seed || 1));

  const formatPath = (pts: VCardWavePoint[], usePolygon: boolean) => {
    const ordered = wave.flipX ? mirrorWavePoints(pts) : pts;
    return usePolygon
      ? buildClosedPolygonWavePath(ordered)
      : buildClosedSmoothWavePath(ordered);
  };

  if (wave.shape === 'layered') {
    const backPts = sampleWavePoints('organic', complexity, amp, seed + 41, 1.08).map((p) => ({
      x: p.x,
      y: clampWaveY(p.y - 10),
    }));
    const midPts = sampleWavePoints('smooth', Math.max(2, complexity), amp, seed + 89, 0.92).map((p) => ({
      x: p.x,
      y: clampWaveY(p.y - 4),
    }));
    const frontPts = sampleWavePoints('smooth', complexity, amp, seed, 0.78);
    return {
      backdropLayers: [
        { d: formatPath(backPts, false), opacity: 0.34 },
        { d: formatPath(midPts, false), opacity: 0.55 },
      ],
      foregroundPath: formatPath(frontPts, false),
    };
  }

  const pts = sampleWavePoints(wave.shape, complexity, amp, seed, 1);
  return {
    backdropLayers: [],
    foregroundPath: formatPath(pts, wave.shape === 'sharp'),
  };
}

/**
 * Menormalkan daftar tag keahlian/layanan vCard: trim spasi, hapus kosong/duplikat,
 * batas panjang 32 karakter per tag dan maksimal 12 tag.
 */
export function normalizeVCardSkills(skills: readonly string[] | undefined): string[] {
  if (!Array.isArray(skills)) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of skills) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, 32);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
    if (normalized.length >= 12) break;
  }

  return normalized;
}

export const PUBLIC_QR_DOMAIN = 'freebuildcv.tech';
export const KNOWN_QR_PUBLIC_DOMAINS = [
  PUBLIC_QR_DOMAIN,
  'narainstitute.net',
] as const;

export const PARTNER_BRAND_META: Record<
  string,
  { name: string; homeUrl: string }
> = {
  'freebuildcv.tech': {
    name: 'FreeBuild CV',
    homeUrl: 'https://www.freebuildcv.tech',
  },
  'narainstitute.net': {
    name: 'Nara Institute',
    homeUrl: 'https://narainstitute.net',
  },
};

export const CUSTOM_DOMAIN_CREDIT_COST = 3;

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'app',
  'admin',
  'auth',
  'login',
  'register',
  'cdn',
  'static',
  'assets',
  'mail',
  'smtp',
  'imap',
  'pop',
  'ftp',
  'ns1',
  'ns2',
  'vercel',
  'supabase',
  'freebuildcv',
  'dashboard',
  'settings',
  'builder',
  'qr',
  'q',
  'help',
  'support',
  'status',
  'blog',
  'docs',
  'cpanel',
  'webmail',
  'whm',
  'autodiscover',
  'autoconfig',
  'cpcalendars',
  'cpcontacts',
  'webdisk',
  'exam',
  'assessment',
  'portal',
  'client',
]);

const PRIMARY_APP_HOSTS = new Set(
  KNOWN_QR_PUBLIC_DOMAINS.flatMap((domain) => [domain, `www.${domain}`])
);

/**
 * Menormalkan domain publik QR agar selalu huruf kecil dan jatuh ke default `freebuildcv.tech`.
 */
export function normalizePublicQRDomain(domain?: string | null): string {
  const cleaned = (domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\.+|\.+$/g, '');
  if (!cleaned || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(cleaned)) {
    return PUBLIC_QR_DOMAIN;
  }
  return cleaned;
}

export interface PartnerAccountMeta {
  isPartner: boolean;
  orgSlug: string;
  orgName: string;
  domain: string;
  laravelUserId?: string;
  dashboardUrl: string;
  switchAccountUrl: string;
}

/**
 * Mengekstrak metadata akun partner (mis. Nara Institute) dari user_metadata Supabase.
 */
export function getPartnerAccountMeta(
  userMetadata?: Record<string, unknown> | null
): PartnerAccountMeta | null {
  if (!userMetadata || userMetadata.is_partner_account !== true) {
    return null;
  }
  const domain = normalizePublicQRDomain(
    typeof userMetadata.partner_domain === 'string'
      ? userMetadata.partner_domain
      : 'narainstitute.net'
  );
  const orgSlug =
    typeof userMetadata.partner_org === 'string' && userMetadata.partner_org.trim()
      ? userMetadata.partner_org.trim().toLowerCase()
      : 'narainstitute';
  const orgName =
    typeof userMetadata.partner_org_name === 'string' &&
    userMetadata.partner_org_name.trim()
      ? userMetadata.partner_org_name.trim()
      : 'Nara Institute';
  const laravelUserId =
    typeof userMetadata.laravel_user_id === 'string' &&
    userMetadata.laravel_user_id.trim()
      ? userMetadata.laravel_user_id.trim()
      : undefined;
  const dashboardUrl =
    typeof userMetadata.partner_dashboard_url === 'string' &&
    isAllowedPartnerReturnUrl(userMetadata.partner_dashboard_url, domain)
      ? userMetadata.partner_dashboard_url
      : `https://${domain}/sales/vcard`;
  const switchAccountUrl =
    typeof userMetadata.partner_switch_url === 'string' &&
    isAllowedPartnerReturnUrl(userMetadata.partner_switch_url, domain)
      ? userMetadata.partner_switch_url
      : `https://${domain}/sales/vcard/switch-account`;

  return {
    isPartner: true,
    orgSlug,
    orgName,
    domain,
    laravelUserId,
    dashboardUrl,
    switchAccountUrl,
  };
}

/**
 * Menentukan apakah sebuah QR bebas biaya kredit (0 kredit & bebas limit unduh).
 * Sesuai kebijakan partner: HANYA vCard dengan domain resmi partner (bukan freebuildcv.tech)
 * yang digratiskan; fitur lain (URL, Halaman Bisnis, CV Builder, domain freebuildcv.tech)
 * tetap terkena kredit normal FreeBuild CV.
 */
export function isFreePartnerVCardRule(
  qrType: string | null | undefined,
  publicDomain?: string | null,
  waiveDomainCredit = true
): boolean {
  if (qrType !== 'vcard') return false;
  if (!waiveDomainCredit) return false;
  const resolved = normalizePublicQRDomain(publicDomain);
  return resolved !== PUBLIC_QR_DOMAIN;
}

/**
 * Memastikan returnUrl callback dari integrasi partner hanya mengarah ke origin resmi atau lokal dev.
 */
export function isAllowedPartnerReturnUrl(
  rawUrl: string | undefined | null,
  partnerDomain: string
): boolean {
  if (!rawUrl || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    const normDomain = normalizePublicQRDomain(partnerDomain);

    if (parsed.protocol === 'https:') {
      return host === normDomain || host.endsWith(`.${normDomain}`);
    }
    const isProdBuild = Boolean(
      (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD
    );
    if (
      !isProdBuild &&
      parsed.protocol === 'http:' &&
      (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.test'))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Membersihkan input teks agar aman menjadi slug subdomain huruf kecil `[a-z0-9-]`.
 */
export function sanitizeSubdomainInput(raw: string, stripEdgeHyphens = true): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 32);
  if (!stripEdgeHyphens) {
    return cleaned.replace(/^-+/, '');
  }
  return cleaned.replace(/^-+|-+$/g, '');
}

/**
 * Memvalidasi apakah slug subdomain memenuhi aturan DNS & bukan nama terlarang.
 */
export function validateSubdomainSlug(raw: string): {
  valid: boolean;
  reason?: 'empty' | 'too_short' | 'format' | 'reserved';
  error?: string;
} {
  const slug = raw.trim().toLowerCase();
  if (!slug) {
    return { valid: false, reason: 'empty', error: 'Masukkan nama subdomain terlebih dahulu.' };
  }
  if (slug.length < 3) {
    return { valid: false, reason: 'too_short', error: 'Nama domain minimal 3 karakter.' };
  }
  if (!/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(slug)) {
    return {
      valid: false,
      reason: 'format',
      error: 'Gunakan hanya huruf kecil, angka, dan tanda hubung (-) di tengah.',
    };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    return {
      valid: false,
      reason: 'reserved',
      error: `Nama "${slug}" dicadangkan untuk sistem. Pilih nama lain.`,
    };
  }
  return { valid: true };
}

function cleanSlugWords(raw: string): string[] {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Menghasilkan daftar kandidat slug subdomain unik & valid dari profil vCard, Bisnis, atau URL QR.
 */
export function generateDomainCandidates(
  content: QRContentData,
  fallbackShortCode: string,
  maxCount = 14
): string[] {
  const cleanSeed =
    fallbackShortCode
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 4) || 'qr26';

  let nameWords: string[] = [];
  let orgWords: string[] = [];

  if (content.type === 'vcard') {
    nameWords = cleanSlugWords(content.fullName || content.qrName || content.company);
    orgWords = cleanSlugWords(content.company);
  } else if (content.type === 'business') {
    nameWords = cleanSlugWords(content.companyName || content.qrName || content.headline);
    orgWords = cleanSlugWords(content.headline);
  } else {
    const rawHost = extractDisplayHost(content.url).split('/')[0] || '';
    const firstLabel = rawHost.replace(/^www\./, '').split('.')[0] || '';
    nameWords = cleanSlugWords(content.qrName || firstLabel);
  }

  const first = nameWords[0] || '';
  const last = nameWords.length > 1 ? nameWords[nameWords.length - 1] : '';
  const org = orgWords[0] || '';

  const rawCandidates: string[] = [];
  if (first) {
    rawCandidates.push(first);
    if (last && last !== first) {
      rawCandidates.push(`${first}-${last}`);
      rawCandidates.push(`${first[0]}-${last}`);
    }
    if (org && org !== first) {
      rawCandidates.push(`${first}-${org}`);
    }
    rawCandidates.push(`${first}-${cleanSeed}`);
    rawCandidates.push(`${first}-id`);
    rawCandidates.push(`${first}-cv`);
    rawCandidates.push(`${first}-pro`);
  }

  rawCandidates.push(
    `profil-${cleanSeed}`,
    `kartu-${cleanSeed}`,
    `tautan-${cleanSeed}`,
    `qr-${cleanSeed}`,
    `connect-${cleanSeed}`,
    `link-${cleanSeed}`
  );

  const unique: string[] = [];
  const seen = new Set<string>();
  for (const candidate of rawCandidates) {
    const sanitized = sanitizeSubdomainInput(candidate);
    if (!validateSubdomainSlug(sanitized).valid) continue;
    if (seen.has(sanitized)) continue;
    seen.add(sanitized);
    unique.push(sanitized);
    if (unique.length === maxCount) break;
  }

  return unique;
}

/**
 * Menghasilkan tepat 4 saran nama subdomain unik & valid dari profil vCard atau URL QR.
 */
export function generateDomainSuggestions(
  content: QRContentData,
  fallbackShortCode: string
): string[] {
  return generateDomainCandidates(content, fallbackShortCode, 4);
}

/**
 * Menyaring kandidat saran domain agar subdomain yang sudah terpakai QR lain
 * tidak disarankan, lalu mengisi kekosongannya dengan kandidat berikutnya yang tersedia.
 */
export function pickAvailableDomainSuggestions(
  candidates: readonly string[],
  availabilityResults: readonly { slug: string; available: boolean }[],
  maxCount = 4
): string[] {
  const availabilityBySlug = new Map<string, boolean>();
  for (const item of availabilityResults) {
    availabilityBySlug.set(item.slug.trim().toLowerCase(), item.available);
  }

  const picked: string[] = [];
  for (const candidate of candidates) {
    const key = candidate.trim().toLowerCase();
    if (availabilityBySlug.get(key) === false) continue;
    picked.push(candidate);
    if (picked.length === maxCount) break;
  }
  return picked;
}

export interface QRHostTarget {
  shortCode: string;
  domain: string;
}

/**
 * Mengekstrak slug subdomain dan base domain QR dari hostname browser
 * (mis. 'adlzil.freebuildcv.tech' -> { shortCode: 'adlzil', domain: 'freebuildcv.tech' },
 * 'asep.narainstitute.net' -> { shortCode: 'asep', domain: 'narainstitute.net' }).
 */
export function extractQRHostTargetFromHostname(
  hostname: string
): QRHostTarget | null {
  const clean = hostname.trim().toLowerCase().replace(/:\d+$/, '');
  if (!clean || PRIMARY_APP_HOSTS.has(clean)) return null;

  for (const domain of KNOWN_QR_PUBLIC_DOMAINS) {
    const suffix = `.${domain}`;
    if (!clean.endsWith(suffix)) continue;
    const sub = clean.slice(0, -suffix.length);
    if (!sub || sub.includes('.') || sub === 'www') return null;
    return { shortCode: sub, domain };
  }

  return null;
}

/**
 * Mengekstrak subdomain kustom QR dari hostname browser (mis. 'adlzil' dari 'adlzil.freebuildcv.tech').
 */
export function extractQRSubdomainFromHostname(hostname: string): string | null {
  return extractQRHostTargetFromHostname(hostname)?.shortCode ?? null;
}
