import { evaluateSlidingWindowRateLimit } from './aiRules.ts';

export const RE_DOWNLOAD_MAX_PER_MIN = 5;
export const RE_DOWNLOAD_WINDOW_MS = 60_000;
const RE_DOWNLOAD_RATE_STORAGE_KEY = 'freebuild_redownload_rate_v1';

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/**
 * Menghitung hash SHA-256 hex sinkron (bekerja di HTTPS, localhost, HTTP LAN, dan Node test).
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return Array.from(h, (word) => word.toString(16).padStart(8, '0')).join('');
}

/**
 * Serialisasi JSON deterministik (key objek selalu terurut abjad) agar perbandingan hash stabil.
 */
export function canonicalSerialize(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());

  if (Array.isArray(value)) {
    return `[${value
      .map((item) =>
        item === undefined || typeof item === 'function' || typeof item === 'symbol'
          ? 'null'
          : canonicalSerialize(item)
      )
      .join(',')}]`;
  }

  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    const parts: string[] = [];
    for (const key of keys) {
      const prop = record[key];
      if (prop === undefined || typeof prop === 'function' || typeof prop === 'symbol') {
        continue;
      }
      parts.push(`${JSON.stringify(key)}:${canonicalSerialize(prop)}`);
    }
    return `{${parts.join(',')}}`;
  }

  return 'null';
}

export function buildCvDownloadHash(
  templateType: 'ats_builder' | 'creative_management',
  cvData: unknown
): string {
  return sha256Hex(canonicalSerialize({ kind: 'cv', templateType, data: cvData }));
}

export function buildPortfolioDownloadHash(deck: unknown): string {
  return sha256Hex(canonicalSerialize({ kind: 'portfolio', deck }));
}

const TRANSIENT_QR_STYLE_KEYS = new Set(['paidCustomDomainSlug']);

export function normalizeQrStyleForHash(
  style: Record<string, unknown> | null | undefined,
  publicDomainFallback?: string
): Record<string, unknown> {
  const source = style || {};
  const normalized: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (TRANSIENT_QR_STYLE_KEYS.has(key)) continue;
    normalized[key] = source[key];
  }
  const rawDomain = publicDomainFallback ?? (normalized.publicDomain as string | undefined) ?? 'freebuildcv.tech';
  normalized.publicDomain = String(rawDomain).trim().toLowerCase() || 'freebuildcv.tech';
  normalized.domainMode = (normalized.domainMode as string | undefined) || 'default';
  return normalized;
}

export interface QrHashParams {
  shortCode: string;
  publicDomain?: string;
  qrType: string;
  content: unknown;
  style?: Record<string, unknown> | null;
  requiresPassword: boolean;
  newPassword?: string;
}

function computeQrBasePayload(params: QrHashParams) {
  const normalizedStyle = normalizeQrStyleForHash(params.style, params.publicDomain);
  return {
    kind: 'qr_code',
    shortCode: params.shortCode.trim(),
    publicDomain: normalizedStyle.publicDomain,
    qrType: params.qrType,
    content: params.content,
    style: normalizedStyle,
    requiresPassword: Boolean(params.requiresPassword || params.newPassword?.trim()),
  };
}

/**
 * Menghasilkan hash precheck & hash simpanan akhir untuk QR Code:
 * - Memasukkan shortCode + publicDomain agar "hapus QR lalu buat QR baru" tetap terhitung baru.
 * - Mengabaikan format export (PNG/JPG/SVG) agar ganti format konten identik gratis.
 * - Menganggap pengisian password baru sebagai perubahan sebelum disimpan.
 */
export function buildQrDownloadHashes(params: QrHashParams): {
  precheckHash: string;
  recordHash: string;
} {
  const base = computeQrBasePayload(params);
  const recordHash = sha256Hex(canonicalSerialize(base));
  const trimmedNewPassword = params.newPassword?.trim();
  const precheckHash = trimmedNewPassword
    ? sha256Hex(canonicalSerialize({ ...base, newPasswordDigest: sha256Hex(trimmedNewPassword) }))
    : recordHash;

  return { precheckHash, recordHash };
}

/**
 * Memilih hash yang dicatat ke riwayat kuota setelah unduhan QR berhasil:
 * - Jika `newPassword` kosong, selalu pakai `finalSavedHash` (mengikuti URL gambar & state terbaru).
 * - Jika `newPassword` baru diisi pada QR yang `finalSavedHash`-nya belum tercatat hari ini,
 *   catat `finalSavedHash` agar unduhan format lain (mis. SVG setelah PNG) tetap 0 kredit.
 * - Jika `finalSavedHash` sudah tercatat hari ini dan pengguna mengganti password lagi,
 *   catat `precheckHash` (berisi digest sandi baru) agar perubahan password tetap dihitung.
 */
export function resolveQrConsumeHash(params: {
  precheckHash: string;
  precheckRecordHash: string;
  finalSavedHash: string;
  downloadedHashes?: readonly string[] | null;
}): string {
  const hasNewPassword = params.precheckHash !== params.precheckRecordHash;
  if (!hasNewPassword) {
    return params.finalSavedHash;
  }
  const alreadyRecordedBase = Boolean(
    params.downloadedHashes?.includes(params.finalSavedHash)
  );
  return alreadyRecordedBase ? params.precheckHash : params.finalSavedHash;
}

function readReDownloadTimestamps(): number[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RE_DOWNLOAD_RATE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is number => typeof v === 'number') : [];
  } catch {
    return [];
  }
}

/**
 * Mengecek batas spam unduh ulang tanpa mencatat percobaan baru (aman untuk precheck).
 */
export function peekReDownloadRateLimit(nowMs = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const existing = readReDownloadTimestamps();
  const windowStart = nowMs - RE_DOWNLOAD_WINDOW_MS;
  const active = existing.filter((ts) => ts > windowStart && ts <= nowMs);
  if (active.length >= RE_DOWNLOAD_MAX_PER_MIN) {
    const oldest = active[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + RE_DOWNLOAD_WINDOW_MS - nowMs) / 1000)),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * Mencegah spam tombol unduh ulang gratis (maksimal 5 kali per 60 detik di sisi klien).
 */
export function checkAndRecordReDownloadRateLimit(nowMs = Date.now()): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const verdict = evaluateSlidingWindowRateLimit(
    readReDownloadTimestamps(),
    nowMs,
    RE_DOWNLOAD_MAX_PER_MIN,
    RE_DOWNLOAD_WINDOW_MS
  );

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        RE_DOWNLOAD_RATE_STORAGE_KEY,
        JSON.stringify(verdict.activeTimestamps)
      );
    } catch {
      // Abaikan kegagalan storage pada mode terbatas
    }
  }

  return {
    allowed: verdict.allowed,
    retryAfterSeconds: verdict.retryAfterSeconds,
  };
}
