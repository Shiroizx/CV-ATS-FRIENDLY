export type DeviceCategory = 'mobile' | 'tablet' | 'desktop';

export interface DeviceInfo {
  deviceModel: string;
  deviceOs: string;
  deviceBrowser: string;
  deviceType: DeviceCategory;
  userAgent: string;
  label: string;
}

interface NavigatorUABrand {
  brand: string;
  version: string;
}

interface NavigatorUAData {
  brands?: NavigatorUABrand[];
  mobile?: boolean;
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{
    model?: string;
    platform?: string;
    platformVersion?: string;
    mobile?: boolean;
  }>;
}

const KNOWN_MODEL_MAP: Array<[RegExp, string]> = [
  [/^SM-A07/i, 'Samsung Galaxy A07'],
  [/^SM-A06/i, 'Samsung Galaxy A06'],
  [/^SM-A05/i, 'Samsung Galaxy A05'],
  [/^SM-A04/i, 'Samsung Galaxy A04'],
  [/^SM-A16/i, 'Samsung Galaxy A16'],
  [/^SM-A15/i, 'Samsung Galaxy A15'],
  [/^SM-A14/i, 'Samsung Galaxy A14'],
  [/^SM-A25/i, 'Samsung Galaxy A25'],
  [/^SM-A24/i, 'Samsung Galaxy A24'],
  [/^SM-A35/i, 'Samsung Galaxy A35'],
  [/^SM-A34/i, 'Samsung Galaxy A34'],
  [/^SM-A55/i, 'Samsung Galaxy A55'],
  [/^SM-A54/i, 'Samsung Galaxy A54'],
  [/^SM-A53/i, 'Samsung Galaxy A53'],
  [/^SM-M14/i, 'Samsung Galaxy M14'],
  [/^SM-M15/i, 'Samsung Galaxy M15'],
  [/^SM-S93/i, 'Samsung Galaxy S25'],
  [/^SM-S92/i, 'Samsung Galaxy S24'],
  [/^SM-S91/i, 'Samsung Galaxy S23'],
  [/^SM-S90/i, 'Samsung Galaxy S22'],
  [/^SM-G99/i, 'Samsung Galaxy S21'],
  [/^SM-/i, 'Samsung Galaxy'],
  [/^Pixel\s/i, 'Google Pixel'],
  [/^CPH/i, 'OPPO'],
  [/^RMX/i, 'realme'],
  [/^V2\d{3}/i, 'vivo'],
  [/^X6\d{3}/i, 'Infinix'],
];

let cachedDeviceInfo: DeviceInfo | null = null;

function mapReadableModel(rawModel: string): string {
  const cleaned = rawModel.trim();
  if (!cleaned) return '';

  for (const [pattern, friendlyName] of KNOWN_MODEL_MAP) {
    if (pattern.test(cleaned)) {
      if (cleaned.toLowerCase().startsWith(friendlyName.toLowerCase())) {
        return cleaned;
      }
      if (friendlyName === 'Samsung Galaxy' || friendlyName === 'OPPO' || friendlyName === 'realme' || friendlyName === 'vivo' || friendlyName === 'Infinix') {
        return `${friendlyName} (${cleaned})`;
      }
      return `${friendlyName} (${cleaned})`;
    }
  }

  return cleaned;
}

function parseBrowserFromUA(ua: string): string {
  if (/SamsungBrowser\//i.test(ua)) return 'Samsung Internet';
  if (/EdgA?\/|EdgiOS\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/Firefox\/|FxiOS\//i.test(ua)) return 'Firefox';
  if (/Chrome\/|CriOS\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome|Chromium/i.test(ua)) return 'Safari';
  return 'Browser';
}

function parseOsFromUA(ua: string): string {
  const androidMatch = ua.match(/Android\s+([\d.]+)/i);
  if (androidMatch) return `Android ${androidMatch[1]}`;

  if (/iPhone|iPad|iPod/i.test(ua)) {
    const iosMatch = ua.match(/OS\s+([\d_]+)/i);
    return iosMatch ? `iOS ${iosMatch[1].replace(/_/g, '.')}` : 'iOS';
  }

  if (/Windows NT 10\.0/i.test(ua)) return 'Windows';
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Mac OS X/i.test(ua)) return 'macOS';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Unknown OS';
}

function parseModelFromUA(ua: string, deviceType: DeviceCategory): string {
  if (/iPhone/i.test(ua)) return 'Apple iPhone';
  if (/iPad/i.test(ua)) return 'Apple iPad';

  // Pola klasik Android UA: "; <Model> Build/" atau "; <Model>)"
  const androidBuildMatch = ua.match(/Android[^;]*;\s*(?:wv;\s*)?([^;)]+?)\s*(?:Build\/|\))/i);
  if (androidBuildMatch?.[1]) {
    const candidate = androidBuildMatch[1].trim();
    // Chrome User-Agent Reduction memakai token generik "K"
    if (candidate && candidate !== 'K' && candidate !== 'Linux' && !/^arm|^x86/i.test(candidate)) {
      return mapReadableModel(candidate);
    }
  }

  if (deviceType === 'mobile') {
    if (/Android/i.test(ua)) return 'Android Phone';
    return 'Mobile Device';
  }
  if (deviceType === 'tablet') {
    if (/Android/i.test(ua)) return 'Android Tablet';
    return 'Tablet Device';
  }
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Desktop';
  if (/Windows/i.test(ua)) return 'Windows PC';
  if (/CrOS/i.test(ua)) return 'Chromebook';
  if (/Linux/i.test(ua)) return 'Linux Desktop';
  return 'Desktop';
}

function inferDeviceType(ua: string, hintMobile?: boolean): DeviceCategory {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'tablet';
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return 'tablet';
  if (hintMobile || /Mobi|iPhone|iPod|Android.*Mobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

export interface DeviceInputSnapshot {
  userAgent: string;
  hintModel?: string;
  hintPlatform?: string;
  hintPlatformVersion?: string;
  hintMobile?: boolean;
}

/**
 * Mengurai snapshot User-Agent dan Client Hints menjadi DeviceInfo terstruktur.
 */
export function resolveDeviceInfoFromInputs(input: DeviceInputSnapshot): DeviceInfo {
  const ua = input.userAgent || '';
  const hintModel = (input.hintModel || '').trim();
  const hintPlatform = (input.hintPlatform || '').trim();
  const hintPlatformVersion = (input.hintPlatformVersion || '').trim();
  const deviceType = inferDeviceType(ua, input.hintMobile);
  const deviceBrowser = parseBrowserFromUA(ua);

  let deviceOs = parseOsFromUA(ua);
  if (hintPlatform) {
    const majorVer = hintPlatformVersion ? hintPlatformVersion.split('.')[0] : '';
    if (hintPlatform === 'Windows' && Number(majorVer) >= 13) {
      deviceOs = 'Windows 11';
    } else if (hintPlatform === 'Windows' && Number(majorVer) > 0) {
      deviceOs = 'Windows 10';
    } else if (majorVer && majorVer !== '0') {
      deviceOs = `${hintPlatform} ${majorVer}`;
    } else {
      deviceOs = hintPlatform;
    }
  }

  const deviceModel = hintModel
    ? mapReadableModel(hintModel)
    : parseModelFromUA(ua, deviceType);

  const label = [deviceModel, deviceOs, deviceBrowser].filter(Boolean).join(' · ');

  return {
    deviceModel,
    deviceOs,
    deviceBrowser,
    deviceType,
    userAgent: ua.slice(0, 300),
    label,
  };
}

/**
 * Mendeteksi model perangkat, sistem operasi, dan browser secara aman dari User-Agent Client Hints & UA string.
 */
export async function detectDeviceInfo(): Promise<DeviceInfo> {
  if (cachedDeviceInfo) return cachedDeviceInfo;

  if (typeof navigator === 'undefined') {
    return {
      deviceModel: 'Unknown',
      deviceOs: 'Unknown',
      deviceBrowser: 'Unknown',
      deviceType: 'desktop',
      userAgent: '',
      label: 'Unknown Device',
    };
  }

  const ua = navigator.userAgent || '';
  const uaData = (navigator as Navigator & { userAgentData?: NavigatorUAData }).userAgentData;

  let hintModel = '';
  let hintPlatform = uaData?.platform || '';
  let hintPlatformVersion = '';
  let hintMobile = uaData?.mobile;

  if (uaData?.getHighEntropyValues) {
    try {
      const highEntropy = await uaData.getHighEntropyValues([
        'model',
        'platform',
        'platformVersion',
        'mobile',
      ]);
      hintModel = (highEntropy.model || '').trim();
      hintPlatform = (highEntropy.platform || hintPlatform || '').trim();
      hintPlatformVersion = (highEntropy.platformVersion || '').trim();
      if (typeof highEntropy.mobile === 'boolean') {
        hintMobile = highEntropy.mobile;
      }
    } catch {
      // Abaikan jika browser menolak akses high-entropy hints
    }
  }

  cachedDeviceInfo = resolveDeviceInfoFromInputs({
    userAgent: ua,
    hintModel,
    hintPlatform,
    hintPlatformVersion,
    hintMobile,
  });

  return cachedDeviceInfo;
}

/**
 * Mengembalikan tanggal hari ini pada zona waktu WIB (Asia/Jakarta) dalam format YYYY-MM-DD.
 */
export function getJakartaDateString(date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const utcPlus7 = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    return utcPlus7.toISOString().slice(0, 10);
  }
}
