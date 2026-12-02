import { supabase, deleteImage } from './supabase';
import { runBulkDelete, type BulkDeleteResult } from './bulkDelete';
import {
  PUBLIC_QR_DOMAIN,
  generateShortCode,
  isAllowedPartnerReturnUrl,
  normalizePublicQRDomain,
  pickAvailableDomainSuggestions,
} from './qrHelpers';
import { shrinkLogoDataUrl } from './qrExport';
import { checkAndRecordUserDownload } from './downloadCredit';
import type { DownloadCreditInfo } from './downloadCredit';
import type {
  QRAllowedDomainOption,
  QRContentData,
  QRPartnerContext,
  QRStyleOptions,
  QRType,
  SavedQRCode,
} from '../types/qrGenerator';

const QR_SELECT_COLUMNS =
  'id, short_code, public_domain, org_slug, external_owner_ref, user_id, qr_type, title, content_data, style_options, requires_password, scan_count, is_active, created_at, updated_at';

const QR_SELECT_COLUMNS_LEGACY =
  'id, short_code, user_id, qr_type, title, content_data, style_options, requires_password, scan_count, is_active, created_at, updated_at';

export const DEFAULT_ALLOWED_DOMAIN_OPTION: QRAllowedDomainOption = {
  domain: PUBLIC_QR_DOMAIN,
  orgSlug: 'freebuildcv',
  orgName: 'FreeBuild CV',
  waiveCredit: false,
  authSource: 'default',
};

function isMissingPartnerSchemaError(err: unknown): boolean {
  const msg =
    err instanceof Error
      ? err.message
      : String((err as { message?: string })?.message || err);
  return /public_domain|org_slug|external_owner_ref|p_public_domain|p_partner_token|verify_qr_partner_token|get_my_allowed_qr_domains|could not find the function|schema cache|does not exist/i.test(
    msg
  );
}

function formatSupabaseError(err: unknown): Error {
  const msg =
    err instanceof Error
      ? err.message
      : String((err as { message?: string })?.message || err);
  if (
    /verify_qr_partner_token|get_my_allowed_qr_domains|qr_partner_domains|p_public_domain|p_partner_token/i.test(
      msg
    ) &&
    /does not exist|not found|schema cache|could not find the function/i.test(msg)
  ) {
    return new Error(
      'Skema multi-domain partner di Supabase belum tersedia. Jalankan skrip sql/sql_qr_partner_domains_setup.sql di Supabase SQL Editor terlebih dahulu.'
    );
  }
  if (
    /qr_codes|save_user_qr|get_public_qr/i.test(msg) &&
    /does not exist|not found|schema cache/i.test(msg)
  ) {
    return new Error(
      'Tabel atau fungsi QR di Supabase belum tersedia. Jalankan skrip sql/sql_qr_codes_setup.sql di Supabase SQL Editor terlebih dahulu.'
    );
  }
  if (/duplicate key|23505|short_code|idx_qr_codes_slug_domain_unique/i.test(msg)) {
    return new Error('Nama domain tersebut sudah digunakan oleh QR lain. Pilih nama lain.');
  }
  return err instanceof Error ? err : new Error(msg || 'Terjadi kesalahan pada layanan database QR.');
}

export interface SaveQRParams {
  id?: string | null;
  shortCode?: string | null;
  publicDomain?: string | null;
  partnerToken?: string | null;
  orgSlug?: string | null;
  externalOwnerRef?: string | null;
  qrType: QRType;
  title: string;
  content: QRContentData;
  style: QRStyleOptions;
  passwordEnabled: boolean;
  newPassword?: string;
}

const QR_IMAGE_CONTENT_FIELDS = [
  'avatarDataUrl',
  'bannerDataUrl',
  'coverDataUrl',
  'splashDataUrl',
] as const;

const MAX_QR_CONTENT_JSON_BYTES = 65536;

function isPortfolioStorageUrl(url: unknown): url is string {
  return typeof url === 'string' && url.includes('/portfolio-images/');
}

const ALLOWED_QR_STORAGE_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

async function uploadQRImageDataUrl(
  userId: string,
  folderKey: string,
  fieldKey: string,
  dataUrl: string
): Promise<string> {
  const base64Match = dataUrl.match(/^data:(image\/([a-zA-Z0-9+.-]+));base64,(.+)$/i);
  let bytes: Uint8Array;
  let contentType: string;
  let ext: string;

  if (base64Match) {
    contentType = base64Match[1].toLowerCase();
    const mappedExt = ALLOWED_QR_STORAGE_MIME[contentType];
    if (!mappedExt) {
      throw new Error('Format gambar tidak diizinkan (gunakan PNG, JPG, atau WEBP).');
    }
    ext = mappedExt;
    if (contentType === 'image/jpg') contentType = 'image/jpeg';
    const bin = atob(base64Match[3]);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
  } else {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    contentType = (blob.type || '').toLowerCase();
    const mappedExt = ALLOWED_QR_STORAGE_MIME[contentType];
    if (!mappedExt) {
      throw new Error('Format gambar tidak diizinkan (gunakan PNG, JPG, atau WEBP).');
    }
    ext = mappedExt;
    if (contentType === 'image/jpg') contentType = 'image/jpeg';
    bytes = new Uint8Array(await blob.arrayBuffer());
  }

  if (bytes.byteLength > 5 * 1024 * 1024) {
    throw new Error('Ukuran gambar melebihi batas 5 MB.');
  }

  const filePath = `${userId}/qr/${folderKey}/${fieldKey}_${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from('portfolio-images')
    .upload(filePath, bytes, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('portfolio-images').getPublicUrl(filePath);
  return publicUrl;
}

/**
 * Mengunggah gambar inline `data:image/...` pada konten QR (vCard/Business) ke bucket
 * `portfolio-images` agar `content_data` JSONB tetap ringkas (< 64 KB) dan aset terkelola rapi.
 */
async function prepareContentImagesForSave(
  userId: string,
  qrId: string | null | undefined,
  shortCode: string,
  content: QRContentData
): Promise<{
  contentToPersist: QRContentData;
  newlyUploadedUrls: string[];
  staleUrlsToDelete: string[];
}> {
  const record = { ...(content as unknown as Record<string, unknown>) };
  const newlyUploadedUrls: string[] = [];
  const staleUrlsToDelete: string[] = [];

  let previousContent: Record<string, unknown> | null = null;
  if (qrId) {
    const { data: prevRow } = await supabase
      .from('qr_codes')
      .select('content_data')
      .eq('id', qrId)
      .eq('user_id', userId)
      .maybeSingle();
    if (prevRow?.content_data && typeof prevRow.content_data === 'object') {
      previousContent = prevRow.content_data as Record<string, unknown>;
    }
  }

  const folderKey =
    (qrId || shortCode || 'draft').replace(/[^a-zA-Z0-9_-]/g, '') || 'draft';

  for (const field of QR_IMAGE_CONTENT_FIELDS) {
    const val = record[field];
    const prevVal = previousContent?.[field];

    if (typeof val === 'string' && val.startsWith('data:image/')) {
      try {
        const publicUrl = await uploadQRImageDataUrl(userId, folderKey, field, val);
        record[field] = publicUrl;
        newlyUploadedUrls.push(publicUrl);
        if (isPortfolioStorageUrl(prevVal) && prevVal !== publicUrl) {
          staleUrlsToDelete.push(prevVal);
        }
      } catch {
        // Fallback sementara ke inline base64 bila bucket Storage belum dikonfigurasi
      }
    } else if (isPortfolioStorageUrl(prevVal) && prevVal !== val) {
      staleUrlsToDelete.push(prevVal);
    }
  }

  const contentBytes = new TextEncoder().encode(JSON.stringify(record)).length;
  if (contentBytes > MAX_QR_CONTENT_JSON_BYTES) {
    await Promise.all(newlyUploadedUrls.map((url) => deleteImage(url)));
    throw new Error(
      'Ukuran data & gambar konten QR melebihi batas 64 KB database. Kurangi ukuran gambar atau pastikan bucket Supabase Storage "portfolio-images" aktif.'
    );
  }

  return {
    contentToPersist: record as unknown as QRContentData,
    newlyUploadedUrls,
    staleUrlsToDelete,
  };
}

/**
 * Menyimpan atau memperbarui QR Code milik user yang login via RPC `save_user_qr`.
 */
export async function saveUserQR(
  params: SaveQRParams
): Promise<{ data: SavedQRCode | null; error: Error | null }> {
  let newlyUploadedUrls: string[] = [];
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        data: null,
        error: new Error('Anda harus login terlebih dahulu untuk menyimpan QR Code.'),
      };
    }

    const shortCode = params.shortCode || generateShortCode(8);
    const trimmedPassword = params.newPassword?.trim() || null;
    const resolvedDomain = normalizePublicQRDomain(
      params.publicDomain || params.style.publicDomain
    );

    const prepared = await prepareContentImagesForSave(
      user.id,
      params.id,
      shortCode,
      params.content
    );
    newlyUploadedUrls = prepared.newlyUploadedUrls;

    let styleToPersist: QRStyleOptions = {
      ...params.style,
      publicDomain: resolvedDomain,
    };
    if (params.style.logoDataUrl && params.style.logoDataUrl.length > 24000) {
      const compactLogo = await shrinkLogoDataUrl(params.style.logoDataUrl, 24000);
      styleToPersist = { ...styleToPersist, logoDataUrl: compactLogo };
    }

    let { data, error } = await supabase.rpc('save_user_qr', {
      p_id: params.id || null,
      p_short_code: shortCode,
      p_qr_type: params.qrType,
      p_title: params.title,
      p_content_data: prepared.contentToPersist,
      p_style_options: styleToPersist,
      p_password_enabled: params.passwordEnabled,
      p_new_password: trimmedPassword,
      p_public_domain: resolvedDomain,
      p_partner_token: params.partnerToken || null,
      p_org_slug: params.orgSlug || null,
      p_external_owner_ref: params.externalOwnerRef || null,
    });

    if (
      error &&
      resolvedDomain === PUBLIC_QR_DOMAIN &&
      isMissingPartnerSchemaError(error)
    ) {
      const legacyRes = await supabase.rpc('save_user_qr', {
        p_id: params.id || null,
        p_short_code: shortCode,
        p_qr_type: params.qrType,
        p_title: params.title,
        p_content_data: prepared.contentToPersist,
        p_style_options: styleToPersist,
        p_password_enabled: params.passwordEnabled,
        p_new_password: trimmedPassword,
      });
      data = legacyRes.data;
      error = legacyRes.error;
    }

    if (error) throw error;

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new Error('Tidak ada data yang dikembalikan setelah menyimpan QR Code.');
    }

    if (prepared.staleUrlsToDelete.length > 0) {
      void Promise.all(prepared.staleUrlsToDelete.map((url) => deleteImage(url)));
    }

    const normalizedRow: SavedQRCode = {
      ...(row as SavedQRCode),
      public_domain: normalizePublicQRDomain(
        (row as SavedQRCode).public_domain || resolvedDomain
      ),
    };

    return { data: normalizedRow, error: null };
  } catch (err) {
    if (newlyUploadedUrls.length > 0) {
      void Promise.all(newlyUploadedUrls.map((url) => deleteImage(url)));
    }
    return { data: null, error: formatSupabaseError(err) };
  }
}

/**
 * Mengambil seluruh riwayat QR Code milik user yang sedang login.
 */
export async function getUserQRCodes(): Promise<{
  data: SavedQRCode[] | null;
  error: Error | null;
}> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { data: null, error: new Error('User belum login.') };
    }

    const primary = await supabase
      .from('qr_codes')
      .select(QR_SELECT_COLUMNS)
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (primary.error && isMissingPartnerSchemaError(primary.error)) {
      const legacy = await supabase
        .from('qr_codes')
        .select(QR_SELECT_COLUMNS_LEGACY)
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });
      if (legacy.error) throw legacy.error;
      return { data: (legacy.data || []) as SavedQRCode[], error: null };
    }

    if (primary.error) throw primary.error;
    return { data: (primary.data || []) as SavedQRCode[], error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err) };
  }
}

/**
 * Mengambil satu data QR Code berdasarkan ID untuk diedit pemiliknya.
 */
export async function getQRCodeById(
  id: string
): Promise<{ data: SavedQRCode | null; error: Error | null }> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { data: null, error: new Error('User belum login.') };
    }

    const primary = await supabase
      .from('qr_codes')
      .select(QR_SELECT_COLUMNS)
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (primary.error && isMissingPartnerSchemaError(primary.error)) {
      const legacy = await supabase
        .from('qr_codes')
        .select(QR_SELECT_COLUMNS_LEGACY)
        .eq('id', id)
        .eq('user_id', user.id)
        .single();
      if (legacy.error) throw legacy.error;
      return { data: legacy.data as SavedQRCode, error: null };
    }

    if (primary.error) throw primary.error;
    return { data: primary.data as SavedQRCode, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err) };
  }
}

/**
 * Menghapus file gambar Supabase Storage (jika ada URL storage) yang tertaut pada QR.
 */
async function cleanupQRStorageImages(qr?: Partial<SavedQRCode> | null): Promise<void> {
  if (!qr) return;
  const content = (qr.content_data || {}) as Record<string, unknown>;
  const style = (qr.style_options || {}) as Record<string, unknown>;
  const urls = [
    content.avatarDataUrl,
    content.bannerDataUrl,
    content.splashDataUrl,
    content.coverDataUrl,
    style.logoDataUrl,
  ].filter((u): u is string => typeof u === 'string' && u.includes('/portfolio-images/'));

  await Promise.all(urls.map((url) => deleteImage(url)));
}

/**
 * Menghapus QR Code milik user yang login beserta gambar terkait (dan menyinkronkan ke webhook partner bila ada).
 */
export async function deleteQRCode(
  id: string,
  qrSnapshot?: SavedQRCode | null
): Promise<{ error: Error | null }> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: new Error('User belum login.') };
    }

    // Coba hapus atomik terverifikasi lewat server (/api/partner-sync) terlebih dahulu:
    // server memverifikasi kepemilikan DB -> hapus baris -> bersihkan Storage -> kirim webhook Nara
    const serverDeleted = await syncPartnerQREvent({
      event: 'deleted',
      qrId: id,
    });
    if (serverDeleted.ok) {
      return { error: null };
    }

    // Fallback lokal (bila server API belum dikonfigurasi service_role di lingkungan dev)
    const { error } = await supabase
      .from('qr_codes')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) throw error;

    await cleanupQRStorageImages(qrSnapshot);
    return { error: null };
  } catch (err) {
    return { error: formatSupabaseError(err) };
  }
}

/**
 * Menghapus beberapa QR Code sekaligus beserta gambar Storage & sinkronisasi webhook partner.
 */
export async function deleteQRCodesBulk(
  items: SavedQRCode[]
): Promise<BulkDeleteResult> {
  return runBulkDelete(items, (qr) => qr.id, (qr) => deleteQRCode(qr.id, qr));
}

export interface PublicQRResult {
  id: string;
  short_code: string;
  public_domain?: string;
  qr_type: QRType;
  title: string;
  requires_password: boolean;
  content_data: QRContentData | null;
}

/**
 * Mengambil metadata QR publik via RPC get_public_qr (aman, tanpa mengekspos URL jika terkunci sandi).
 */
export async function getPublicQRByCode(
  shortCode: string,
  publicDomain?: string
): Promise<{ data: PublicQRResult | null; notFound?: boolean; error: Error | null }> {
  try {
    const normalizedDomain = publicDomain
      ? normalizePublicQRDomain(publicDomain)
      : null;

    let { data, error } = await supabase.rpc(
      'get_public_qr',
      normalizedDomain
        ? { p_short_code: shortCode, p_public_domain: normalizedDomain }
        : { p_short_code: shortCode }
    );

    if (error && normalizedDomain && isMissingPartnerSchemaError(error)) {
      const legacy = await supabase.rpc('get_public_qr', {
        p_short_code: shortCode,
      });
      data = legacy.data;
      error = legacy.error;
    }

    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return { data: null, notFound: true, error: null };
    }

    return { data: row as PublicQRResult, error: null };
  } catch (err) {
    return { data: null, error: formatSupabaseError(err) };
  }
}

/**
 * Memverifikasi kata sandi QR publik dan membuka URL tujuan jika cocok.
 */
export async function verifyPublicQRPassword(
  shortCode: string,
  password: string,
  publicDomain?: string,
  securityOpts?: {
    captchaToken?: string;
    hp_ref_code?: string;
    formRenderedAt?: number;
  }
): Promise<{
  valid: boolean;
  content_data: QRContentData | null;
  title?: string;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
  error: Error | null;
}> {
  try {
    const normalizedDomain = publicDomain
      ? normalizePublicQRDomain(publicDomain)
      : null;

    // Jalur utama terproteksi: lewat /api/verify-qr-password (rate limit + honeypot + Turnstile)
    try {
      const apiRes = await fetch('/api/verify-qr-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          shortCode,
          password,
          publicDomain: normalizedDomain,
          captchaToken: securityOpts?.captchaToken,
          hp_ref_code: securityOpts?.hp_ref_code,
          formRenderedAt: securityOpts?.formRenderedAt,
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (apiRes.status !== 404 && apiRes.status !== 500 && apiRes.status !== 503) {
        const payload = (await apiRes.json().catch(() => null)) as {
          valid?: boolean;
          content_data?: QRContentData;
          title?: string;
          error?: string;
          rateLimited?: boolean;
          retryAfterSeconds?: number;
        } | null;

        if (apiRes.ok && payload?.valid && payload.content_data) {
          return {
            valid: true,
            content_data: payload.content_data,
            title: payload.title,
            error: null,
          };
        }

        return {
          valid: false,
          content_data: null,
          rateLimited: Boolean(payload?.rateLimited || apiRes.status === 429),
          retryAfterSeconds: payload?.retryAfterSeconds,
          error: payload?.error ? new Error(payload.error) : null,
        };
      }
    } catch {
      // Lanjut fallback RPC hanya bila endpoint lokal tidak tersedia di dev
    }

    let { data, error } = await supabase.rpc(
      'verify_qr_password',
      normalizedDomain
        ? {
            p_short_code: shortCode,
            p_password: password,
            p_public_domain: normalizedDomain,
          }
        : { p_short_code: shortCode, p_password: password }
    );

    if (error && normalizedDomain && isMissingPartnerSchemaError(error)) {
      const legacy = await supabase.rpc('verify_qr_password', {
        p_short_code: shortCode,
        p_password: password,
      });
      data = legacy.data;
      error = legacy.error;
    }

    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.valid) {
      return { valid: false, content_data: null, error: null };
    }

    return {
      valid: true,
      content_data: row.content_data as QRContentData,
      title: row.title as string,
      error: null,
    };
  } catch (err) {
    return { valid: false, content_data: null, error: formatSupabaseError(err) };
  }
}

/**
 * Memeriksa apakah slug subdomain / short_code masih tersedia untuk domain tertentu.
 */
export async function checkQRSlugAvailable(
  slug: string,
  excludeId?: string | null,
  publicDomain: string = PUBLIC_QR_DOMAIN
): Promise<{ available: boolean; checkSkipped?: boolean; error?: string }> {
  const clean = slug.trim().toLowerCase();
  if (clean.length < 3) {
    return { available: false, error: 'Minimal 3 karakter.' };
  }

  const normalizedDomain = normalizePublicQRDomain(publicDomain);

  try {
    let { data, error } = await supabase.rpc('check_qr_slug_available', {
      p_slug: clean,
      p_exclude_id: excludeId || null,
      p_public_domain: normalizedDomain,
    });

    if (error && isMissingPartnerSchemaError(error)) {
      const legacy = await supabase.rpc('check_qr_slug_available', {
        p_slug: clean,
        p_exclude_id: excludeId || null,
      });
      data = legacy.data;
      error = legacy.error;
    }

    if (error) {
      if (/check_qr_slug_available|does not exist|not found/i.test(error.message)) {
        return { available: true, checkSkipped: true };
      }
      return { available: true, checkSkipped: true, error: error.message };
    }
    return { available: Boolean(data) };
  } catch {
    return { available: true, checkSkipped: true };
  }
}

/**
 * Memeriksa kandidat saran subdomain terhadap Supabase secara paralel dan menyaring
 * slug yang sudah terpakai sehingga hanya saran yang benar-benar tersedia yang ditampilkan.
 */
export async function filterAvailableDomainSuggestions(
  candidates: readonly string[],
  excludeId?: string | null,
  publicDomain: string = PUBLIC_QR_DOMAIN,
  maxCount = 4
): Promise<string[]> {
  const pool = candidates.slice(0, 14);
  if (pool.length === 0) return [];

  const normalizedDomain = normalizePublicQRDomain(publicDomain);

  try {
    const { data, error } = await supabase.rpc('check_qr_slugs_available', {
      p_slugs: pool,
      p_exclude_id: excludeId || null,
      p_public_domain: normalizedDomain,
    });

    if (!error && Array.isArray(data)) {
      const batchResults = (data as Array<{ slug?: string; available?: boolean }>)
        .filter((row) => typeof row?.slug === 'string')
        .map((row) => ({ slug: String(row.slug), available: Boolean(row.available) }));
      if (batchResults.length > 0) {
        return pickAvailableDomainSuggestions(pool, batchResults, maxCount);
      }
    }
  } catch {
    // Fallback ke pengecekan paralel bila RPC batch belum terpasang
  }

  const firstBatch = pool.slice(0, 8);
  const firstResults = await Promise.all(
    firstBatch.map(async (slug) => {
      const res = await checkQRSlugAvailable(slug, excludeId, normalizedDomain);
      return { slug, available: res.available };
    })
  );

  const firstAvailableCount = firstResults.filter((r) => r.available).length;
  if (firstAvailableCount >= maxCount || pool.length <= 8) {
    return pickAvailableDomainSuggestions(pool, firstResults, maxCount);
  }

  const secondBatch = pool.slice(8);
  const secondResults = await Promise.all(
    secondBatch.map(async (slug) => {
      const res = await checkQRSlugAvailable(slug, excludeId, normalizedDomain);
      return { slug, available: res.available };
    })
  );

  return pickAvailableDomainSuggestions(
    pool,
    [...firstResults, ...secondResults],
    maxCount
  );
}

interface VerifyPartnerRpcRow {
  valid: boolean;
  domain: string | null;
  org_slug: string | null;
  org_name: string | null;
  waive_credit: boolean;
  payload: Record<string, unknown> | null;
  error_message: string | null;
}

/**
 * Memverifikasi Signed Partner Token (HS256) dari dashboard eksternal (mis. Laravel Nara Institute).
 */
export async function verifyQRPartnerToken(
  token: string
): Promise<{ context: QRPartnerContext | null; error: string | null }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { context: null, error: 'Token partner kosong.' };
  }

  try {
    const { data, error } = await supabase.rpc('verify_qr_partner_token', {
      p_token: cleanToken,
    });

    if (error) {
      return { context: null, error: formatSupabaseError(error).message };
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | VerifyPartnerRpcRow
      | undefined;
    if (!row || !row.valid || !row.domain) {
      return {
        context: null,
        error:
          row?.error_message ||
          'Token integrasi partner tidak valid atau sudah kedaluwarsa.',
      };
    }

    const payload = row.payload || {};
    const str = (key: string): string | undefined => {
      const val = payload[key];
      return typeof val === 'string' && val.trim() ? val.trim() : undefined;
    };

    const rawReturnUrl = str('return_url');
    const safeReturnUrl = isAllowedPartnerReturnUrl(rawReturnUrl, row.domain)
      ? rawReturnUrl
      : undefined;

    return {
      context: {
        token: cleanToken,
        domain: normalizePublicQRDomain(row.domain),
        orgSlug: row.org_slug || 'partner',
        orgName: row.org_name || row.domain,
        waiveCredit: Boolean(row.waive_credit),
        externalUserId: str('external_user_id'),
        userName: str('name'),
        userEmail: str('email'),
        userPhone: str('phone'),
        userPosition: str('position'),
        userCompany: str('company') || row.org_name || undefined,
        userWebsite: str('website'),
        suggestedSlug: str('suggested_slug'),
        returnUrl: safeReturnUrl,
        callbackState: str('callback_state'),
        editQrId: str('edit_qr_id'),
      },
      error: null,
    };
  } catch (err) {
    return { context: null, error: formatSupabaseError(err).message };
  }
}

interface AllowedDomainRpcRow {
  domain: string;
  org_slug: string;
  org_name: string;
  waive_credit: boolean;
  auth_source: 'default' | 'partner_token' | 'email_domain';
}

/**
 * Mengambil daftar base domain yang diizinkan untuk user saat ini
 * (selalu mencakup freebuildcv.tech + domain partner bila terverifikasi via token atau email resmi).
 */
export async function getAllowedQRDomains(
  partnerToken?: string | null
): Promise<QRAllowedDomainOption[]> {
  try {
    const { data, error } = await supabase.rpc('get_my_allowed_qr_domains', {
      p_partner_token: partnerToken || null,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return [DEFAULT_ALLOWED_DOMAIN_OPTION];
    }

    const mapped = (data as AllowedDomainRpcRow[])
      .filter((row) => Boolean(row?.domain))
      .map((row) => ({
        domain: normalizePublicQRDomain(row.domain),
        orgSlug: row.org_slug || 'partner',
        orgName: row.org_name || row.domain,
        waiveCredit: Boolean(row.waive_credit),
        authSource: row.auth_source || 'default',
      }));

    if (!mapped.some((item) => item.domain === PUBLIC_QR_DOMAIN)) {
      mapped.push(DEFAULT_ALLOWED_DOMAIN_OPTION);
    }

    // Urutkan domain partner resmi di depan agar mudah dipilih admin/sales
    return mapped.sort((a, b) => {
      if (a.domain === PUBLIC_QR_DOMAIN && b.domain !== PUBLIC_QR_DOMAIN) return 1;
      if (a.domain !== PUBLIC_QR_DOMAIN && b.domain === PUBLIC_QR_DOMAIN) return -1;
      return a.domain.localeCompare(b.domain);
    });
  } catch {
    return [DEFAULT_ALLOWED_DOMAIN_OPTION];
  }
}

export interface PartnerSsoExchangeResult {
  ok: boolean;
  apiUnavailable?: boolean;
  isNewAccount?: boolean;
  resolvedEditQrId?: string | null;
  context: QRPartnerContext | null;
  error: string | null;
}

/**
 * Menukar Signed Partner Token dari Laravel lewat Vercel Serverless Function `/api/partner-sso`:
 * otomatis membuat akun partner Supabase jika belum ada, lalu otomatis login ke akun tersebut via verifyOtp.
 */
export async function exchangePartnerSsoToken(
  token: string
): Promise<PartnerSsoExchangeResult> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { ok: false, context: null, error: 'Token partner kosong.' };
  }

  try {
    const res = await fetch('/api/partner-sso', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ token: cleanToken }),
    });

    if (res.status === 404) {
      return {
        ok: false,
        apiUnavailable: true,
        context: null,
        error: 'Endpoint /api/partner-sso tidak tersedia di mode dev lokal.',
      };
    }

    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      isNewAccount?: boolean;
      email?: string;
      tokenHash?: string;
      resolvedEditQrId?: string | null;
      partner?: {
        domain?: string;
        orgSlug?: string;
        orgName?: string;
        externalUserId?: string;
        name?: string;
        email?: string;
        phone?: string;
        position?: string;
        company?: string;
        website?: string;
        suggestedSlug?: string;
        returnUrl?: string;
        callbackState?: string;
        dashboardUrl?: string;
        switchAccountUrl?: string;
        editQrId?: string;
        createNew?: boolean;
      };
    } | null;

    if (!res.ok || !data?.ok || !data.tokenHash || !data.partner?.domain) {
      return {
        ok: false,
        context: null,
        error: data?.error || 'Gagal menyiapkan sesi otomatis akun partner.',
      };
    }

    // Jika sedang login dengan akun berbeda (mis. akun admin FreeBuild CV), tukar ke akun partner milik staf ini
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();
    const targetEmail = (data.email || data.partner.email || '').trim().toLowerCase();
    if (
      currentUser &&
      currentUser.email &&
      targetEmail &&
      currentUser.email.trim().toLowerCase() !== targetEmail
    ) {
      await supabase.auth.signOut();
    }

    const { error: otpError } = await supabase.auth.verifyOtp({
      token_hash: data.tokenHash,
      type: 'magiclink',
    });

    if (otpError) {
      return {
        ok: false,
        context: null,
        error: `Akun partner siap, tetapi login otomatis gagal: ${otpError.message}`,
      };
    }

    const domain = normalizePublicQRDomain(data.partner.domain);
    const safeReturnUrl = isAllowedPartnerReturnUrl(data.partner.returnUrl, domain)
      ? data.partner.returnUrl
      : undefined;
    const safeDashboardUrl = isAllowedPartnerReturnUrl(data.partner.dashboardUrl, domain)
      ? data.partner.dashboardUrl
      : undefined;
    const safeSwitchUrl = isAllowedPartnerReturnUrl(data.partner.switchAccountUrl, domain)
      ? data.partner.switchAccountUrl
      : undefined;

    return {
      ok: true,
      isNewAccount: Boolean(data.isNewAccount),
      resolvedEditQrId: data.resolvedEditQrId || data.partner.editQrId || null,
      context: {
        token: cleanToken,
        domain,
        orgSlug: data.partner.orgSlug || 'narainstitute',
        orgName: data.partner.orgName || 'Nara Institute',
        waiveCredit: true,
        externalUserId: data.partner.externalUserId,
        userName: data.partner.name,
        userEmail: data.partner.email,
        userPhone: data.partner.phone,
        userPosition: data.partner.position,
        userCompany: data.partner.company,
        userWebsite: data.partner.website,
        suggestedSlug: data.partner.suggestedSlug,
        returnUrl: safeReturnUrl,
        callbackState: data.partner.callbackState,
        dashboardUrl: safeDashboardUrl,
        switchAccountUrl: safeSwitchUrl,
        editQrId: data.resolvedEditQrId || data.partner.editQrId || undefined,
        createNew: Boolean(data.partner.createNew),
      },
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      context: null,
      error:
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke layanan SSO Partner.',
    };
  }
}

/**
 * Mengirim event sinkronisasi real-time (saved / deleted) ke server Vercel -> Webhook Laravel MySQL.
 */
export async function syncPartnerQREvent(params: {
  event: 'saved' | 'deleted';
  qrId: string;
  slug?: string;
  domain?: string;
  url?: string;
  title?: string;
  qrType?: string;
  externalUserId?: string;
  contentData?: Record<string, unknown> | null;
  styleOptions?: Record<string, unknown> | null;
}): Promise<{ ok: boolean; synced?: boolean }> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token;
    if (!accessToken) return { ok: false };

    const res = await fetch('/api/partner-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(params),
    });

    if (!res.ok) return { ok: false };
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      synced?: boolean;
    } | null;
    return { ok: Boolean(data?.ok), synced: Boolean(data?.synced) };
  } catch {
    return { ok: false };
  }
}

/**
 * Memverifikasi one-time signed logout_token yang diterbitkan setelah konfirmasi ganti akun di Dashboard Nara.
 */
export async function verifyPartnerLogoutToken(
  token: string
): Promise<{ valid: boolean; orgName?: string; error?: string }> {
  try {
    const res = await fetch('/api/partner-logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ token: token.trim() }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      switchConfirmed?: boolean;
      orgName?: string;
      error?: string;
    } | null;

    if (!res.ok || !data?.ok || !data.switchConfirmed) {
      return {
        valid: false,
        error: data?.error || 'Konfirmasi ganti akun tidak valid atau kedaluwarsa.',
      };
    }

    return { valid: true, orgName: data.orgName };
  } catch (err) {
    return {
      valid: false,
      error:
        err instanceof Error
          ? err.message
          : 'Gagal memverifikasi konfirmasi ganti akun.',
    };
  }
}

/**
 * Memeriksa dan memotong kredit unduhan akun untuk unduhan QR Code atau aktivasi domain kustom,
 * dengan dukungan deduplikasi content hash harian.
 */
export async function consumeQRDownloadCredit(
  label: string,
  creditCost = 1,
  contentHash?: string
): Promise<{
  allowed: boolean;
  deduplicated: boolean;
  chargedCost: number;
  rateLimited?: boolean;
  retryAfterSeconds?: number;
  credit: DownloadCreditInfo;
}> {
  const res = await checkAndRecordUserDownload(
    'qr_code',
    label,
    creditCost,
    contentHash
  );
  return {
    allowed: res.allowed,
    deduplicated: res.deduplicated,
    chargedCost: res.chargedCost,
    rateLimited: res.rateLimited,
    retryAfterSeconds: res.retryAfterSeconds,
    credit: {
      count: res.count,
      max: res.max,
      remaining: Math.max(0, res.max - res.count),
    },
  };
}
