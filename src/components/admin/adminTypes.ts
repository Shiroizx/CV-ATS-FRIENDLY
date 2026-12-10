import { getJakartaDateString } from '../../lib/deviceInfo.ts';

export type AdminTabId = 'overview' | 'users' | 'guests' | 'visitors' | 'domains' | 'guides' | 'engagement' | 'settings';

export interface AppUser {
  id: string;
  email: string;
  created_at: string;
  raw_user_meta_data: {
    username?: string;
    full_name?: string;
    is_admin?: boolean;
    download_count?: number;
  };
  daily_count?: number;
  total_downloads?: number;
  custom_limit?: number | null;
  effective_limit?: number;
  quota_date?: string;
  ai_daily_count?: number;
  ai_total_count?: number;
  ai_custom_limit?: number | null;
  ai_effective_limit?: number;
  device_model?: string;
  device_os?: string;
  device_browser?: string;
  device_type?: string;
  last_active_at?: string | null;
}

export interface GuestDownload {
  guest_key?: string;
  ip_address: string;
  fingerprint?: string;
  daily_downloads?: number;
  total_downloads: number;
  custom_limit?: number | null;
  effective_limit?: number;
  quota_date?: string;
  ai_daily_count?: number;
  ai_total_count?: number;
  ai_custom_limit?: number | null;
  ai_effective_limit?: number;
  device_model?: string;
  device_os?: string;
  device_browser?: string;
  device_type?: string;
  last_download: string;
}

export interface QrDomainSummaryStats {
  total: number;
  activeCount: number;
  partnerCount: number;
  totalScans: number;
}

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  usersActive: number;
  guestsActive: number;
  userDl: number;
  guestDl: number;
  totalAi: number;
}

export interface DeviceBucket {
  label: string;
  count: number;
}

export interface AdminDashboardMetrics {
  totalUsers: number;
  totalGuests: number;
  adminCount: number;
  totalDailyDl: number;
  totalDailyAi: number;
  totalAllTimeOutputs: number;
  usersHittingLimit: number;
  guestsHittingLimit: number;
  userSharePct: number;
  guestSharePct: number;
  idleSharePct: number;
  mobileCount: number;
  desktopCount: number;
  tabletCount: number;
  mobilePct: number;
  series7d: DailySeriesPoint[];
  deviceBars: DeviceBucket[];
}

function getPastWibDates(days: number, now = new Date()): { dateKey: string; label: string }[] {
  const formatter = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
  });
  const result: { dateKey: string; label: string }[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    result.push({
      dateKey: getJakartaDateString(d),
      label: formatter.format(d).replace('.', ''),
    });
  }
  return result;
}

function toWibDateKey(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return getJakartaDateString(parsed);
}

/**
 * Menghitung seluruh metrik KPI, grafik 7 hari, perangkat, dan proporsi secara real-time dari data database.
 */
export function computeAdminDashboardMetrics(params: {
  users: AppUser[];
  guests: GuestDownload[];
  userDlLimit: number;
  guestDlLimit: number;
  now?: Date;
}): AdminDashboardMetrics {
  const { users, guests, userDlLimit, guestDlLimit, now = new Date() } = params;

  let totalDailyDl = 0;
  let totalDailyAi = 0;
  let totalAllTimeOutputs = 0;
  let adminCount = 0;
  let usersHittingLimit = 0;
  let guestsHittingLimit = 0;
  let mobileCount = 0;
  let desktopCount = 0;
  let tabletCount = 0;
  let androidCount = 0;
  let iosCount = 0;
  let windowsCount = 0;
  let macOtherCount = 0;

  const trackDevice = (type?: string, os?: string) => {
    const t = (type || '').toLowerCase();
    const o = (os || '').toLowerCase();
    if (t === 'mobile') mobileCount += 1;
    else if (t === 'tablet') tabletCount += 1;
    else if (t) desktopCount += 1;

    if (o.includes('android')) androidCount += 1;
    else if (o.includes('ios') || o.includes('iphone') || o.includes('ipad')) iosCount += 1;
    else if (o.includes('windows')) windowsCount += 1;
    else if (o) macOtherCount += 1;
  };

  for (const u of users) {
    if (u.raw_user_meta_data?.is_admin) adminCount += 1;
    const dl = u.daily_count ?? 0;
    const ai = u.ai_daily_count ?? 0;
    const maxDl = u.effective_limit ?? u.custom_limit ?? userDlLimit;
    if (maxDl > 0 && dl >= maxDl) usersHittingLimit += 1;

    totalDailyDl += dl;
    totalDailyAi += ai;
    totalAllTimeOutputs +=
      (u.total_downloads ?? u.raw_user_meta_data?.download_count ?? 0) +
      (u.ai_total_count ?? 0);
    trackDevice(u.device_type, u.device_os);
  }

  for (const g of guests) {
    const dl = g.daily_downloads ?? 0;
    const ai = g.ai_daily_count ?? 0;
    const maxDl = g.effective_limit ?? g.custom_limit ?? guestDlLimit;
    if (maxDl > 0 && dl >= maxDl) guestsHittingLimit += 1;

    totalDailyDl += dl;
    totalDailyAi += ai;
    totalAllTimeOutputs += (g.total_downloads ?? 0) + (g.ai_total_count ?? 0);
    trackDevice(g.device_type, g.device_os);
  }

  const days = getPastWibDates(7, now);
  const seriesMap = new Map<string, DailySeriesPoint>(
    days.map((d) => [
      d.dateKey,
      {
        dateKey: d.dateKey,
        label: d.label,
        usersActive: 0,
        guestsActive: 0,
        userDl: 0,
        guestDl: 0,
        totalAi: 0,
      },
    ])
  );

  for (const u of users) {
    const key = toWibDateKey(u.last_active_at || u.created_at);
    const point = key ? seriesMap.get(key) : undefined;
    if (point) {
      point.usersActive += 1;
      point.userDl += u.daily_count ?? 0;
      point.totalAi += u.ai_daily_count ?? 0;
    }
  }

  for (const g of guests) {
    const key = toWibDateKey(g.last_download);
    const point = key ? seriesMap.get(key) : undefined;
    if (point) {
      point.guestsActive += 1;
      point.guestDl += g.daily_downloads ?? 0;
      point.totalAi += g.ai_daily_count ?? 0;
    }
  }

  const totalEntities = users.length + guests.length;
  const userSharePct = totalEntities > 0 ? Math.round((users.length / totalEntities) * 100) : 0;
  const guestSharePct = totalEntities > 0 ? Math.max(0, 100 - userSharePct) : 0;

  const totalDevices = mobileCount + desktopCount + tabletCount;
  const mobilePct = totalDevices > 0 ? Math.round((mobileCount / totalDevices) * 100) : 0;

  const deviceBars: DeviceBucket[] = [
    { label: 'Android', count: androidCount },
    { label: 'iOS', count: iosCount },
    { label: 'Win', count: windowsCount },
    { label: 'Other', count: macOtherCount },
    { label: 'Mobile', count: mobileCount },
    { label: 'Desk', count: desktopCount },
    { label: 'Tab', count: tabletCount },
  ];

  return {
    totalUsers: users.length,
    totalGuests: guests.length,
    adminCount,
    totalDailyDl,
    totalDailyAi,
    totalAllTimeOutputs,
    usersHittingLimit,
    guestsHittingLimit,
    userSharePct,
    guestSharePct,
    idleSharePct: totalEntities === 0 ? 100 : 0,
    mobileCount,
    desktopCount,
    tabletCount,
    mobilePct,
    series7d: days.map((d) => seriesMap.get(d.dateKey)!),
    deviceBars,
  };
}
