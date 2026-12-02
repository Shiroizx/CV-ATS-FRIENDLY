import { detectDeviceInfo, getJakartaDateString } from "./deviceInfo";
import { checkAndRecordReDownloadRateLimit, peekReDownloadRateLimit } from "./downloadHash";
import { supabase } from "./supabase";

export const DEFAULT_GUEST_DAILY_LIMIT = 6;
export const DEFAULT_USER_DAILY_LIMIT = 12;
export const DOWNLOAD_CREDIT_UPDATED_EVENT = "freebuild:download-credit-updated";

const GUEST_FALLBACK_STORAGE_KEY = "freebuild_guest_daily_quota_v1";
const USER_HASHES_STORAGE_PREFIX = "freebuild_user_daily_hashes_v1_";
const MAX_STORED_HASHES_PER_DAY = 200;

function mergeUniqueHashes(base: unknown, extra?: string | string[] | null): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    const pushItem = (val: unknown) => {
        if (typeof val !== "string") return;
        const trimmed = val.trim();
        if (!trimmed || seen.has(trimmed)) return;
        seen.add(trimmed);
        out.push(trimmed);
    };
    if (Array.isArray(base)) base.forEach(pushItem);
    if (typeof extra === "string") pushItem(extra);
    else if (Array.isArray(extra)) extra.forEach(pushItem);
    return out.length > MAX_STORED_HASHES_PER_DAY
        ? out.slice(out.length - MAX_STORED_HASHES_PER_DAY)
        : out;
}

function isMissingContentHashParamError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    const text = `${error.code || ""} ${error.message || ""}`;
    return /p_content_hash|PGRST202|Could not find the function/i.test(text);
}

function readLocalUserHashes(userId: string): string[] {
    const today = getJakartaDateString();
    try {
        const raw = localStorage.getItem(`${USER_HASHES_STORAGE_PREFIX}${userId}`);
        if (!raw) return [];
        const parsed = JSON.parse(raw) as { date?: string; hashes?: unknown };
        if (parsed.date === today) {
            return mergeUniqueHashes(parsed.hashes);
        }
    } catch { /* ignore */ }
    return [];
}

function writeLocalUserHashes(userId: string, hashes: string[]): void {
    const today = getJakartaDateString();
    try {
        localStorage.setItem(
            `${USER_HASHES_STORAGE_PREFIX}${userId}`,
            JSON.stringify({ date: today, hashes: mergeUniqueHashes(hashes) })
        );
    } catch { /* ignore */ }
}

/**
 * Fetch dynamic daily download limits from app_settings
 */
export async function getDownloadLimits(): Promise<{ guest: number; user: number }> {
    try {
        const { data, error } = await supabase
            .from("app_settings")
            .select("setting_key, setting_value")
            .in("setting_key", ["guest_download_limit", "user_download_limit"]);

        if (error || !data) {
            return { guest: DEFAULT_GUEST_DAILY_LIMIT, user: DEFAULT_USER_DAILY_LIMIT };
        }

        let guest = DEFAULT_GUEST_DAILY_LIMIT;
        let user = DEFAULT_USER_DAILY_LIMIT;

        data.forEach((setting) => {
            const parsed = Number(setting.setting_value);
            if (setting.setting_key === "guest_download_limit" && !Number.isNaN(parsed) && parsed >= 0) {
                guest = parsed;
            }
            if (setting.setting_key === "user_download_limit" && !Number.isNaN(parsed) && parsed >= 0) {
                user = parsed;
            }
        });

        return { guest, user };
    } catch {
        return { guest: DEFAULT_GUEST_DAILY_LIMIT, user: DEFAULT_USER_DAILY_LIMIT };
    }
}

/**
 * Generate a deterministic device fingerprint from browser properties.
 */
export function getDeviceFingerprint(): string {
    const components = [
        navigator.userAgent,
        screen.width,
        screen.height,
        screen.colorDepth,
        navigator.language,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
        navigator.hardwareConcurrency || 0,
        navigator.maxTouchPoints || 0,
        (() => {
            try {
                const canvas = document.createElement("canvas");
                const ctx = canvas.getContext("2d");
                if (!ctx) return "no-canvas";
                ctx.textBaseline = "top";
                ctx.font = "14px Arial";
                ctx.fillText("fingerprint", 2, 2);
                return canvas.toDataURL().slice(-50);
            } catch {
                return "no-canvas";
            }
        })(),
    ].join("|");

    let hash = 5381;
    for (let i = 0; i < components.length; i++) {
        hash = ((hash << 5) + hash + components.charCodeAt(i)) & 0xffffffff;
    }
    return `fp_${(hash >>> 0).toString(36)}`;
}

const IP_CACHE_KEY = "dl_client_ip";

async function fetchIPFromAPI(
    url: string,
    extractor: (data: Record<string, unknown>) => unknown
): Promise<string | null> {
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) return null;
        const data = (await res.json()) as Record<string, unknown>;
        const ip = extractor(data);
        return typeof ip === "string" && ip !== "" ? ip : null;
    } catch {
        return null;
    }
}

export async function getClientIP(): Promise<string> {
    try {
        const cached = sessionStorage.getItem(IP_CACHE_KEY);
        if (cached && cached !== "unknown") return cached;
    } catch { /* sessionStorage may not be available */ }

    const apis: Array<{ url: string; extractor: (d: Record<string, unknown>) => unknown }> = [
        { url: "https://api.ipify.org?format=json", extractor: (d) => d.ip },
        { url: "https://ipapi.co/json/", extractor: (d) => d.ip },
        { url: "https://api.db-ip.com/v2/free/self", extractor: (d) => d.ipAddress },
    ];

    for (const api of apis) {
        const ip = await fetchIPFromAPI(api.url, api.extractor);
        if (ip) {
            try { sessionStorage.setItem(IP_CACHE_KEY, ip); } catch { /* ignore */ }
            return ip;
        }
    }

    const fallback = `no-ip_${getDeviceFingerprint()}`;
    try { sessionStorage.setItem(IP_CACHE_KEY, fallback); } catch { /* ignore */ }
    return fallback;
}

function readLocalGuestFallback(
    fingerprint: string,
    max: number
): { count: number; max: number; hashes: string[] } {
    const today = getJakartaDateString();
    try {
        const raw = localStorage.getItem(GUEST_FALLBACK_STORAGE_KEY);
        if (!raw) return { count: 0, max, hashes: [] };
        const parsed = JSON.parse(raw) as {
            date?: string;
            fp?: string;
            count?: number;
            hashes?: unknown;
        };
        if (parsed.date === today && parsed.fp === fingerprint && typeof parsed.count === "number") {
            return {
                count: Math.max(0, parsed.count),
                max,
                hashes: mergeUniqueHashes(parsed.hashes),
            };
        }
    } catch { /* ignore */ }
    return { count: 0, max, hashes: [] };
}

function writeLocalGuestFallback(fingerprint: string, count: number, hashes: string[]): void {
    const today = getJakartaDateString();
    try {
        localStorage.setItem(
            GUEST_FALLBACK_STORAGE_KEY,
            JSON.stringify({ date: today, fp: fingerprint, count, hashes: mergeUniqueHashes(hashes) })
        );
    } catch { /* ignore */ }
}

export interface DownloadCreditInfo {
    remaining: number;
    max: number;
    count: number;
    totalDownloads?: number;
    quotaDate?: string;
    customLimit?: number | null;
    downloadedHashes?: string[];
}

export interface RecordDownloadResult {
    allowed: boolean;
    deduplicated: boolean;
    chargedCost: number;
    count: number;
    max: number;
    rateLimited?: boolean;
    retryAfterSeconds?: number;
}

export function notifyDownloadCreditUpdated(info: DownloadCreditInfo): void {
    if (typeof window === "undefined") return;
    try {
        window.dispatchEvent(new CustomEvent(DOWNLOAD_CREDIT_UPDATED_EVENT, { detail: info }));
    } catch { /* ignore */ }
}

/**
 * Catat/perbarui info perangkat user terdaftar saat membuka aplikasi atau halaman akun.
 */
export async function syncUserDeviceInfo(): Promise<void> {
    try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const device = await detectDeviceInfo();
        await supabase.rpc("get_user_quota_status", {
            p_device_model: device.deviceModel,
            p_device_os: device.deviceOs,
            p_device_browser: device.deviceBrowser,
            p_device_type: device.deviceType,
            p_user_agent: device.userAgent,
        });
    } catch {
        // Silent fail bila migrasi SQL belum dijalankan
    }
}

/**
 * Cek dan catat kuota download guest berbasis kombinasi IP + Fingerprint (reset tiap 00:00 WIB)
 * dengan deduplikasi content hash harian agar konten identik tidak memotong kredit lagi.
 */
export async function checkAndRecordGuestDownload(
    creditCost = 1,
    contentHash?: string
): Promise<RecordDownloadResult> {
    const cost = Math.max(1, Math.floor(creditCost));
    const normalizedHash = contentHash?.trim() || undefined;
    const [ip, device] = await Promise.all([getClientIP(), detectDeviceInfo()]);
    const fingerprint = getDeviceFingerprint();
    const limits = await getDownloadLimits();

    const localState = readLocalGuestFallback(fingerprint, limits.guest);

    const payloadBase = {
        p_ip: ip,
        p_fingerprint: fingerprint,
        p_max: null,
        p_cost: cost,
        p_device_model: device.deviceModel,
        p_device_os: device.deviceOs,
        p_device_browser: device.deviceBrowser,
        p_device_type: device.deviceType,
        p_user_agent: device.userAgent,
    };

    const { data, error } = await supabase.rpc("check_guest_download", {
        ...payloadBase,
        p_content_hash: normalizedHash ?? null,
    });

    if (!error && data) {
        const parsed = data as {
            allowed: boolean;
            deduplicated?: boolean;
            charged_cost?: number;
            count: number;
            max: number;
            downloaded_hashes?: unknown;
        };

        const deduplicated = Boolean(parsed.deduplicated);
        let nextHashes = Array.isArray(parsed.downloaded_hashes)
            ? mergeUniqueHashes(parsed.downloaded_hashes)
            : mergeUniqueHashes(localState.hashes, parsed.allowed ? normalizedHash : null);

        if (parsed.downloaded_hashes === undefined && normalizedHash && parsed.count === 0) {
            nextHashes = parsed.allowed ? [normalizedHash] : [];
        }

        if (deduplicated) {
            const rl = checkAndRecordReDownloadRateLimit();
            if (!rl.allowed) {
                return {
                    allowed: false,
                    deduplicated: true,
                    chargedCost: 0,
                    count: parsed.count,
                    max: parsed.max,
                    rateLimited: true,
                    retryAfterSeconds: rl.retryAfterSeconds,
                };
            }
        }

        writeLocalGuestFallback(fingerprint, parsed.count, nextHashes);
        notifyDownloadCreditUpdated({
            count: parsed.count,
            max: parsed.max,
            remaining: Math.max(0, parsed.max - parsed.count),
            quotaDate: getJakartaDateString(),
            downloadedHashes: nextHashes,
        });

        return {
            allowed: parsed.allowed,
            deduplicated,
            chargedCost: parsed.charged_cost ?? (deduplicated ? 0 : parsed.allowed ? cost : 0),
            count: parsed.count,
            max: parsed.max,
        };
    }

    // Fallback apabila RPC SQL versi content-hash belum dijalankan di Supabase
    if (error && isMissingContentHashParamError(error)) {
        const alreadyDownloadedLocally = Boolean(
            normalizedHash && localState.hashes.includes(normalizedHash)
        );
        if (alreadyDownloadedLocally) {
            const rl = checkAndRecordReDownloadRateLimit();
            const status = await getRemainingDownloads(false);
            if (!rl.allowed) {
                return {
                    allowed: false,
                    deduplicated: true,
                    chargedCost: 0,
                    count: status.count,
                    max: status.max,
                    rateLimited: true,
                    retryAfterSeconds: rl.retryAfterSeconds,
                };
            }
            return {
                allowed: true,
                deduplicated: true,
                chargedCost: 0,
                count: status.count,
                max: status.max,
            };
        }

        const legacyRes = await supabase.rpc("check_guest_download", payloadBase);
        if (!legacyRes.error && legacyRes.data) {
            const parsed = legacyRes.data as { allowed: boolean; count: number; max: number };
            const nextHashes = parsed.allowed
                ? mergeUniqueHashes(localState.hashes, normalizedHash)
                : localState.hashes;
            writeLocalGuestFallback(fingerprint, parsed.count, nextHashes);
            notifyDownloadCreditUpdated({
                count: parsed.count,
                max: parsed.max,
                remaining: Math.max(0, parsed.max - parsed.count),
                quotaDate: getJakartaDateString(),
                downloadedHashes: nextHashes,
            });
            return {
                allowed: parsed.allowed,
                deduplicated: false,
                chargedCost: parsed.allowed ? cost : 0,
                count: parsed.count,
                max: parsed.max,
            };
        }
    }

    // Fallback penuh ke localStorage jika offline / RPC gagal
    if (normalizedHash && localState.hashes.includes(normalizedHash)) {
        const rl = checkAndRecordReDownloadRateLimit();
        if (!rl.allowed) {
            return {
                allowed: false,
                deduplicated: true,
                chargedCost: 0,
                count: localState.count,
                max: limits.guest,
                rateLimited: true,
                retryAfterSeconds: rl.retryAfterSeconds,
            };
        }
        return {
            allowed: true,
            deduplicated: true,
            chargedCost: 0,
            count: localState.count,
            max: limits.guest,
        };
    }

    if (localState.count + cost > limits.guest) {
        return {
            allowed: false,
            deduplicated: false,
            chargedCost: 0,
            count: localState.count,
            max: limits.guest,
        };
    }

    const nextCount = localState.count + cost;
    const nextHashes = mergeUniqueHashes(localState.hashes, normalizedHash);
    writeLocalGuestFallback(fingerprint, nextCount, nextHashes);
    notifyDownloadCreditUpdated({
        count: nextCount,
        max: limits.guest,
        remaining: Math.max(0, limits.guest - nextCount),
        quotaDate: getJakartaDateString(),
        downloadedHashes: nextHashes,
    });
    return {
        allowed: true,
        deduplicated: false,
        chargedCost: cost,
        count: nextCount,
        max: limits.guest,
    };
}

/**
 * Cek dan catat kuota download harian user terdaftar (reset tiap 00:00 WIB)
 * dengan deduplikasi content hash harian.
 */
export async function checkAndRecordUserDownload(
    templateType?: string,
    resumeName?: string,
    creditCost = 1,
    contentHash?: string
): Promise<RecordDownloadResult> {
    const cost = Math.max(1, Math.floor(creditCost));
    const normalizedHash = contentHash?.trim() || undefined;
    const [limits, device, authRes] = await Promise.all([
        getDownloadLimits(),
        detectDeviceInfo(),
        supabase.auth.getUser(),
    ]);
    const user = authRes.data.user;
    if (!user) {
        return {
            allowed: false,
            deduplicated: false,
            chargedCost: 0,
            count: 0,
            max: limits.user,
        };
    }

    const today = getJakartaDateString();
    const meta = user.user_metadata || {};
    const localHashes = mergeUniqueHashes(
        readLocalUserHashes(user.id),
        meta.daily_quota_date === today ? meta.daily_download_hashes : []
    );

    const payloadBase = {
        p_template_type: templateType || "",
        p_resume_name: resumeName || "",
        p_cost: cost,
        p_device_model: device.deviceModel,
        p_device_os: device.deviceOs,
        p_device_browser: device.deviceBrowser,
        p_device_type: device.deviceType,
        p_user_agent: device.userAgent,
    };

    const { data, error } = await supabase.rpc("consume_user_download", {
        ...payloadBase,
        p_content_hash: normalizedHash ?? null,
    });

    if (!error && data) {
        const parsed = data as {
            allowed: boolean;
            deduplicated?: boolean;
            charged_cost?: number;
            count: number;
            max: number;
            total_downloads?: number;
            downloaded_hashes?: unknown;
        };

        const deduplicated = Boolean(parsed.deduplicated);
        const nextHashes = Array.isArray(parsed.downloaded_hashes)
            ? mergeUniqueHashes(parsed.downloaded_hashes)
            : mergeUniqueHashes(localHashes, parsed.allowed ? normalizedHash : null);

        if (deduplicated) {
            const rl = checkAndRecordReDownloadRateLimit();
            if (!rl.allowed) {
                return {
                    allowed: false,
                    deduplicated: true,
                    chargedCost: 0,
                    count: parsed.count,
                    max: parsed.max,
                    rateLimited: true,
                    retryAfterSeconds: rl.retryAfterSeconds,
                };
            }
        }

        writeLocalUserHashes(user.id, nextHashes);
        notifyDownloadCreditUpdated({
            count: parsed.count,
            max: parsed.max,
            remaining: Math.max(0, parsed.max - parsed.count),
            totalDownloads: parsed.total_downloads,
            quotaDate: today,
            downloadedHashes: nextHashes,
        });

        return {
            allowed: parsed.allowed,
            deduplicated,
            chargedCost: parsed.charged_cost ?? (deduplicated ? 0 : parsed.allowed ? cost : 0),
            count: parsed.count,
            max: parsed.max,
        };
    }

    // Fallback apabila RPC SQL versi content-hash belum dijalankan di Supabase
    if (error && isMissingContentHashParamError(error)) {
        if (normalizedHash && localHashes.includes(normalizedHash)) {
            const rl = checkAndRecordReDownloadRateLimit();
            const status = await getRemainingDownloads(true);
            if (!rl.allowed) {
                return {
                    allowed: false,
                    deduplicated: true,
                    chargedCost: 0,
                    count: status.count,
                    max: status.max,
                    rateLimited: true,
                    retryAfterSeconds: rl.retryAfterSeconds,
                };
            }
            return {
                allowed: true,
                deduplicated: true,
                chargedCost: 0,
                count: status.count,
                max: status.max,
            };
        }

        const legacyRes = await supabase.rpc("consume_user_download", payloadBase);
        if (!legacyRes.error && legacyRes.data) {
            const parsed = legacyRes.data as { allowed: boolean; count: number; max: number };
            const nextHashes = parsed.allowed
                ? mergeUniqueHashes(localHashes, normalizedHash)
                : localHashes;
            writeLocalUserHashes(user.id, nextHashes);
            notifyDownloadCreditUpdated({
                count: parsed.count,
                max: parsed.max,
                remaining: Math.max(0, parsed.max - parsed.count),
                quotaDate: today,
                downloadedHashes: nextHashes,
            });
            return {
                allowed: parsed.allowed,
                deduplicated: false,
                chargedCost: parsed.allowed ? cost : 0,
                count: parsed.count,
                max: parsed.max,
            };
        }
    }

    // Fallback apabila migrasi SQL baru belum dijalankan: gunakan metadata harian WIB
    const currentDaily = meta.daily_quota_date === today ? Number(meta.daily_download_count || 0) : 0;
    const customMax = typeof meta.custom_download_limit === "number" ? meta.custom_download_limit : limits.user;

    if (normalizedHash && localHashes.includes(normalizedHash)) {
        const rl = checkAndRecordReDownloadRateLimit();
        if (!rl.allowed) {
            return {
                allowed: false,
                deduplicated: true,
                chargedCost: 0,
                count: currentDaily,
                max: customMax,
                rateLimited: true,
                retryAfterSeconds: rl.retryAfterSeconds,
            };
        }
        return {
            allowed: true,
            deduplicated: true,
            chargedCost: 0,
            count: currentDaily,
            max: customMax,
        };
    }

    if (currentDaily + cost > customMax) {
        return {
            allowed: false,
            deduplicated: false,
            chargedCost: 0,
            count: currentDaily,
            max: customMax,
        };
    }

    const nextDaily = currentDaily + cost;
    const nextTotal = Number(meta.download_count || 0) + cost;
    const nextHashes = mergeUniqueHashes(localHashes, normalizedHash);

    const { error: updateErr } = await supabase.auth.updateUser({
        data: {
            download_count: nextTotal,
            daily_download_count: nextDaily,
            daily_quota_date: today,
            daily_download_hashes: nextHashes,
            device_model: device.deviceModel,
            device_os: device.deviceOs,
            device_browser: device.deviceBrowser,
        },
    });

    if (updateErr) {
        console.error("User download count update failed:", updateErr);
        return {
            allowed: true,
            deduplicated: false,
            chargedCost: 0,
            count: currentDaily,
            max: customMax,
        };
    }

    writeLocalUserHashes(user.id, nextHashes);

    if (templateType) {
        await supabase.rpc("log_download", {
            p_template_type: templateType,
            p_resume_name: resumeName || "",
        });
    }

    notifyDownloadCreditUpdated({
        count: nextDaily,
        max: customMax,
        remaining: Math.max(0, customMax - nextDaily),
        totalDownloads: nextTotal,
        quotaDate: today,
        downloadedHashes: nextHashes,
    });

    return {
        allowed: true,
        deduplicated: false,
        chargedCost: cost,
        count: nextDaily,
        max: customMax,
    };
}

/**
 * Memeriksa sisa kuota unduhan & status deduplikasi content hash tanpa mengurangi kredit.
 */
export async function precheckDownloadQuota(
    isLoggedIn: boolean,
    creditCost = 1,
    contentHash?: string
): Promise<{
    allowed: boolean;
    alreadyPaid: boolean;
    count: number;
    max: number;
    remaining: number;
    downloadedHashes?: string[];
    rateLimited?: boolean;
    retryAfterSeconds?: number;
}> {
    const info = await getRemainingDownloads(isLoggedIn);
    const cost = Math.max(1, Math.floor(creditCost));
    const normalizedHash = contentHash?.trim() || "";
    const alreadyPaid = Boolean(normalizedHash && info.downloadedHashes?.includes(normalizedHash));

    if (alreadyPaid) {
        const rl = peekReDownloadRateLimit();
        if (!rl.allowed) {
            return {
                allowed: false,
                alreadyPaid: true,
                count: info.count,
                max: info.max,
                remaining: info.remaining,
                downloadedHashes: info.downloadedHashes,
                rateLimited: true,
                retryAfterSeconds: rl.retryAfterSeconds,
            };
        }
        return {
            allowed: true,
            alreadyPaid: true,
            count: info.count,
            max: info.max,
            remaining: info.remaining,
            downloadedHashes: info.downloadedHashes,
        };
    }

    return {
        allowed: info.count + cost <= info.max,
        alreadyPaid: false,
        count: info.count,
        max: info.max,
        remaining: info.remaining,
        downloadedHashes: info.downloadedHashes,
    };
}

/**
 * Mencatat penggunaan kredit unduhan setelah file PDF/PPTX/QR berhasil dibuat tanpa error.
 */
export async function recordCompletedDownload(
    isLoggedIn: boolean,
    templateType: string,
    resumeName: string,
    creditCost = 1,
    contentHash?: string
): Promise<RecordDownloadResult> {
    if (isLoggedIn) {
        return checkAndRecordUserDownload(templateType, resumeName, creditCost, contentHash);
    }
    return checkAndRecordGuestDownload(creditCost, contentHash);
}

/**
 * Mengambil sisa kredit unduhan harian untuk ditampilkan di UI.
 */
export async function getRemainingDownloads(isLoggedIn: boolean): Promise<DownloadCreditInfo> {
    const [limits, device] = await Promise.all([getDownloadLimits(), detectDeviceInfo()]);
    const today = getJakartaDateString();

    if (isLoggedIn) {
        const { data: { user } } = await supabase.auth.getUser();
        const { data, error } = await supabase.rpc("get_user_quota_status", {
            p_device_model: device.deviceModel,
            p_device_os: device.deviceOs,
            p_device_browser: device.deviceBrowser,
            p_device_type: device.deviceType,
            p_user_agent: device.userAgent,
        });

        if (!error && data) {
            const parsed = data as {
                count: number;
                max: number;
                remaining: number;
                total_downloads?: number;
                quota_date?: string;
                custom_limit?: number | null;
                downloaded_hashes?: unknown;
            };
            let downloadedHashes: string[];
            if (Array.isArray(parsed.downloaded_hashes)) {
                downloadedHashes = mergeUniqueHashes(parsed.downloaded_hashes);
                if (user) writeLocalUserHashes(user.id, downloadedHashes);
            } else {
                const local = user ? readLocalUserHashes(user.id) : [];
                downloadedHashes = parsed.count === 0 ? [] : local;
                if (user && parsed.count === 0) writeLocalUserHashes(user.id, []);
            }
            return {
                remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
                max: parsed.max,
                count: parsed.count,
                totalDownloads: parsed.total_downloads,
                quotaDate: parsed.quota_date,
                customLimit: parsed.custom_limit ?? null,
                downloadedHashes,
            };
        }

        // Fallback baca dari metadata
        const meta = user?.user_metadata || {};
        const count = meta.daily_quota_date === today ? Number(meta.daily_download_count || 0) : 0;
        const max = typeof meta.custom_download_limit === "number" ? meta.custom_download_limit : limits.user;
        const downloadedHashes = user
            ? mergeUniqueHashes(
                  readLocalUserHashes(user.id),
                  meta.daily_quota_date === today ? meta.daily_download_hashes : []
              )
            : [];
        return {
            remaining: Math.max(0, max - count),
            max,
            count,
            totalDownloads: Number(meta.download_count || 0),
            quotaDate: today,
            downloadedHashes,
        };
    }

    const ip = await getClientIP();
    const fingerprint = getDeviceFingerprint();
    const localFallback = readLocalGuestFallback(fingerprint, limits.guest);

    const { data, error } = await supabase.rpc("get_guest_quota_status", {
        p_ip: ip,
        p_fingerprint: fingerprint,
        p_device_model: device.deviceModel,
        p_device_os: device.deviceOs,
        p_device_browser: device.deviceBrowser,
        p_device_type: device.deviceType,
    });

    if (!error && data) {
        const parsed = data as {
            count: number;
            max: number;
            remaining: number;
            quota_date?: string;
            custom_limit?: number | null;
            downloaded_hashes?: unknown;
        };
        let downloadedHashes: string[];
        if (Array.isArray(parsed.downloaded_hashes)) {
            downloadedHashes = mergeUniqueHashes(parsed.downloaded_hashes);
            writeLocalGuestFallback(fingerprint, parsed.count, downloadedHashes);
        } else {
            downloadedHashes = parsed.count === 0 ? [] : localFallback.hashes;
            if (parsed.count === 0) writeLocalGuestFallback(fingerprint, 0, []);
        }
        return {
            remaining: parsed.remaining ?? Math.max(0, parsed.max - parsed.count),
            max: parsed.max,
            count: parsed.count,
            quotaDate: parsed.quota_date,
            customLimit: parsed.custom_limit ?? null,
            downloadedHashes,
        };
    }

    return {
        remaining: Math.max(0, localFallback.max - localFallback.count),
        max: localFallback.max,
        count: localFallback.count,
        quotaDate: today,
        downloadedHashes: localFallback.hashes,
    };
}

export interface DownloadHistoryItem {
    id: string;
    template_type: string;
    resume_name: string;
    downloaded_at: string;
}

export async function getDownloadHistory(): Promise<DownloadHistoryItem[]> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from("download_history")
        .select("*")
        .eq("user_id", user.id)
        .order("downloaded_at", { ascending: false });

    if (error) {
        console.error("Failed to fetch download history:", error);
        return [];
    }

    return data || [];
}
