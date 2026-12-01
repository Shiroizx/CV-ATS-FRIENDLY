import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Download,
  Edit,
  ExternalLink,
  FilterX,
  Link2,
  Loader2,
  Lock,
  Plus,
  QrCode,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import type { SavedQRCode } from '../../types/qrGenerator';
import { DEFAULT_QR_STYLE } from '../../types/qrGenerator';
import {
  extractDisplayHost,
  isFreePartnerVCardRule,
  resolveQRViewerLink,
  resolveUrlQRPayload,
  sanitizeExternalUrl,
} from '../../lib/qrHelpers';
import { exportQRFile } from '../../lib/qrExport';
import {
  consumeQRDownloadCredit,
  deleteQRCode,
  deleteQRCodesBulk,
} from '../../lib/qrService';
import { precheckDownloadQuota, type DownloadCreditInfo } from '../../lib/downloadCredit';
import { buildQrDownloadHashes } from '../../lib/downloadHash';
import { showReDownloadRateLimitAlert } from '../../lib/downloadAlerts';
import {
  showDeleteConfirm,
  showDownloadLimitReached,
  showError,
  showSuccess,
  showToast,
} from '../../utils/swal';
import FramedQRCanvas from '../qr-generator/FramedQRCanvas';
import BulkSelectionBar, { SelectionCheckbox } from './BulkSelectionBar';
import { confirmAndRunBulkDelete, useBulkSelection } from './useBulkSelection';

const QR_TYPE_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  vcard: {
    label: 'vCard',
    badgeClass: 'bg-[#ececff] text-[#4318ff]',
  },
  business: {
    label: 'Halaman Bisnis',
    badgeClass: 'bg-[#e0f2fe] text-[#0369a1]',
  },
  url: {
    label: 'URL Situs Web',
    badgeClass: 'bg-[#f4f2ff] text-[#4318ff]',
  },
};

function getAppOrigin(): string {
  return typeof window !== 'undefined' ? window.location.origin : 'https://www.freebuildcv.tech';
}

function getQrDomain(qr: SavedQRCode): string | undefined {
  return qr.public_domain || qr.style_options?.publicDomain;
}

function getQrPayload(qr: SavedQRCode): string {
  return resolveUrlQRPayload(
    getAppOrigin(),
    qr.short_code,
    qr.style_options?.domainMode ?? 'default',
    getQrDomain(qr)
  );
}

function getQrViewerHref(qr: SavedQRCode): string {
  return resolveQRViewerLink(
    getAppOrigin(),
    qr.short_code,
    qr.style_options?.domainMode ?? 'default',
    getQrDomain(qr)
  );
}

function QRCardThumbnail({ qr, payload }: { qr: SavedQRCode; payload: string }) {
  const frameLabel = qr.style_options?.frameText?.trim() || 'Pindai saya!';

  return (
    <div className="sm:w-44 shrink-0 bg-[#f4f2ff] rounded-[20px] p-4 flex flex-col items-center justify-between gap-2.5">
      <span className="px-3 py-0.5 rounded-full bg-white text-[#0b164a] font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-bold tracking-wide shadow-2xs truncate max-w-full">
        {frameLabel}
      </span>

      <div className="bg-white rounded-[16px] p-2 shadow-xs flex items-center justify-center">
        <FramedQRCanvas
          data={payload}
          style={{ ...DEFAULT_QR_STYLE, ...qr.style_options }}
          resolution={240}
          className="w-28 sm:w-32 pointer-events-none"
        />
      </div>

      <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-bold tracking-wider uppercase text-[#777589]">
        PNG • SVG Siap
      </span>
    </div>
  );
}

interface QrHistoryTabProps {
  items: SavedQRCode[];
  loading: boolean;
  errorMsg: string | null;
  creditInfo: DownloadCreditInfo | null;
  hasActiveFilter?: boolean;
  onResetFilter?: () => void;
  onRetry: () => void;
  onItemsChange: (updater: (prev: SavedQRCode[]) => SavedQRCode[]) => void;
  onCreditChange: (credit: DownloadCreditInfo) => void;
}

export default function QrHistoryTab({
  items,
  loading,
  errorMsg,
  creditInfo,
  hasActiveFilter = false,
  onResetFilter,
  onRetry,
  onItemsChange,
  onCreditChange,
}: QrHistoryTabProps) {
  const navigate = useNavigate();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const itemIds = items.map((qr) => qr.id);
  const {
    selectedIds,
    selectedCount,
    allSelected,
    isSelected,
    toggleItem,
    toggleAll,
    clearSelection,
  } = useBulkSelection(itemIds);

  const handleDeleteSingle = async (qr: SavedQRCode) => {
    const isPartnerVCard = isFreePartnerVCardRule(
      qr.qr_type,
      qr.public_domain || qr.style_options?.publicDomain
    );
    const res = await showDeleteConfirm(
      'Hapus QR Code?',
      isPartnerVCard
        ? `vCard "${qr.title}" (${qr.short_code}.${qr.public_domain || qr.style_options?.publicDomain}) beserta gambarnya akan dihapus permanen dari FreeBuild CV & Dashboard Nara Institute sehingga tautannya tidak dapat diakses lagi.`
        : `QR "${qr.title}" akan dihapus permanen dari akun Anda.`
    );
    if (!res.isConfirmed) return;

    const { error } = await deleteQRCode(qr.id, qr);
    if (error) {
      await showError('Gagal Menghapus', error.message);
      return;
    }
    onItemsChange((prev) => prev.filter((item) => item.id !== qr.id));
    await showSuccess(
      'Terhapus',
      isPartnerVCard
        ? 'vCard, gambar, dan tautannya telah dihapus dari FreeBuild CV & disinkronkan ke Dashboard Nara.'
        : 'QR Code berhasil dihapus.'
    );
  };

  const runBulkDeletion = async (targetItems: SavedQRCode[], isAll: boolean) => {
    if (targetItems.length === 0) return;

    const partnerCount = targetItems.filter((qr) =>
      isFreePartnerVCardRule(qr.qr_type, qr.public_domain || qr.style_options?.publicDomain)
    ).length;

    const baseMessage = isAll
      ? hasActiveFilter
        ? `Semua ${targetItems.length} Kode QR yang sedang ditampilkan pada filter ini akan dihapus permanen sehingga tautannya tidak dapat diakses lagi.`
        : `Semua ${targetItems.length} Kode QR yang tersimpan di akun Anda akan dihapus permanen sehingga tautannya tidak dapat diakses lagi.`
      : `${targetItems.length} Kode QR yang dipilih akan dihapus permanen.`;

    const partnerSuffix =
      partnerCount > 0
        ? ` Termasuk ${partnerCount} vCard Partner yang akan otomatis disinkronkan penghapusannya ke Dashboard Nara.`
        : '';

    await confirmAndRunBulkDelete({
      title: isAll
        ? hasActiveFilter
          ? `Hapus Semua (${targetItems.length}) QR di Filter?`
          : `Hapus Semua (${targetItems.length}) QR Code?`
        : `Hapus ${targetItems.length} QR Terpilih?`,
      text: `${baseMessage}${partnerSuffix}`,
      successTitle: 'Terhapus',
      successMessage: (count) =>
        partnerCount > 0
          ? `${count} QR Code berhasil dihapus & disinkronkan ke Dashboard Nara.`
          : `${count} QR Code berhasil dihapus.`,
      onStart: () => setIsBulkDeleting(true),
      onFinish: () => setIsBulkDeleting(false),
      runDelete: () => deleteQRCodesBulk(targetItems),
      onDeletedIds: (deletedIds) => {
        const deletedSet = new Set(deletedIds);
        onItemsChange((prev) => prev.filter((item) => !deletedSet.has(item.id)));
        clearSelection();
      },
    });
  };

  const handleDownloadQuick = async (qr: SavedQRCode, format: 'png' | 'svg') => {
    setDownloadingId(qr.id);
    try {
      const qrDomain = qr.public_domain || qr.style_options?.publicDomain;
      const isFreePartnerVCard = isFreePartnerVCardRule(qr.qr_type, qrDomain);
      const mergedStyle = { ...DEFAULT_QR_STYLE, ...qr.style_options };
      const { recordHash: qrHash } = buildQrDownloadHashes({
        shortCode: qr.short_code,
        publicDomain: qrDomain,
        qrType: qr.qr_type,
        content: qr.content_data,
        style: mergedStyle as unknown as Record<string, unknown>,
        requiresPassword: qr.requires_password,
      });

      if (!isFreePartnerVCard) {
        const preCheck = await precheckDownloadQuota(true, 1, qrHash);
        onCreditChange({
          count: preCheck.count,
          max: preCheck.max,
          remaining: preCheck.remaining,
        });
        if (!preCheck.allowed) {
          if (preCheck.rateLimited) {
            await showReDownloadRateLimitAlert(preCheck.retryAfterSeconds ?? 30);
          } else {
            await showDownloadLimitReached(preCheck.count, preCheck.max);
          }
          return;
        }
      }

      const origin = window.location.origin;
      const payload = resolveUrlQRPayload(
        origin,
        qr.short_code,
        qr.style_options?.domainMode ?? 'default',
        qrDomain
      );
      await exportQRFile(payload, mergedStyle, format, qr.title);

      let latestCredit = creditInfo;
      let wasDeduplicated = false;
      if (!isFreePartnerVCard) {
        const { allowed, deduplicated, rateLimited, retryAfterSeconds, credit } =
          await consumeQRDownloadCredit(
            `${qr.title} (${format.toUpperCase()})`,
            1,
            qrHash
          );
        latestCredit = credit;
        wasDeduplicated = deduplicated;
        onCreditChange(credit);
        if (!allowed) {
          if (rateLimited) {
            await showReDownloadRateLimitAlert(retryAfterSeconds ?? 30);
          } else {
            await showDownloadLimitReached(credit.count, credit.max);
          }
          return;
        }
      }

      void showToast(
        'success',
        isFreePartnerVCard
          ? `QR vCard (${format.toUpperCase()}) diunduh • Gratis Partner (0 Kredit)`
          : wasDeduplicated
            ? `QR (${format.toUpperCase()}) diunduh ulang · 0 Kredit (data tidak berubah) · Sisa: ${latestCredit?.remaining ?? '-'}/${latestCredit?.max ?? '-'}`
            : `QR (${format.toUpperCase()}) diunduh · Sisa kredit: ${latestCredit?.remaining ?? '-'}/${latestCredit?.max ?? '-'}`
      );
    } catch (err) {
      await showError(
        'Gagal Mengunduh',
        err instanceof Error ? err.message : 'Gagal membuat file QR.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyPayload = async (qr: SavedQRCode) => {
    const payload = getQrPayload(qr);
    await navigator.clipboard.writeText(payload);
    void showToast('success', 'Tautan QR disalin ke clipboard!');
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)] py-20 flex flex-col items-center justify-center">
        <Loader2 className="w-9 h-9 animate-spin text-[#4318ff] mb-3" />
        <p className="text-sm font-medium text-[#777589]">Memuat daftar QR Code Anda...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)] p-8 text-center space-y-3">
        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-base font-bold text-[#ba1a1a]">
          Gagal Memuat Data
        </p>
        <p className="text-sm text-[#777589] max-w-lg mx-auto">{errorMsg}</p>
        <button
          type="button"
          onClick={onRetry}
          className="px-6 py-2.5 rounded-full bg-[#0b164a] text-white text-sm font-bold hover:bg-[#19286e] transition-colors cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    if (hasActiveFilter && onResetFilter) {
      return (
        <div className="bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)] py-16 px-6 text-center">
          <div className="w-14 h-14 rounded-[18px] bg-[#f4f2ff] text-[#4318ff] flex items-center justify-center mx-auto mb-4">
            <FilterX className="w-7 h-7" />
          </div>
          <h2 className="font-['Plus_Jakarta_Sans',sans-serif] text-xl font-bold text-[#0b164a] mb-2">
            Tidak Ada QR di Kategori Ini
          </h2>
          <p className="text-sm text-[#777589] max-w-sm mx-auto mb-6">
            Coba tampilkan semua kategori atau buat QR Code baru sesuai kebutuhan Anda.
          </p>
          <button
            type="button"
            onClick={onResetFilter}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#ececff] hover:bg-[#e1e0ff] text-[#4318ff] text-sm font-bold transition-colors cursor-pointer"
          >
            Tampilkan Semua Kategori
          </button>
        </div>
      );
    }

    return (
      <div className="bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)] py-20 px-6 text-center">
        <div className="w-16 h-16 rounded-[20px] bg-[#ececff] text-[#4318ff] flex items-center justify-center mx-auto mb-4">
          <QrCode className="w-8 h-8" />
        </div>
        <h2 className="font-['Plus_Jakarta_Sans',sans-serif] text-xl font-bold text-[#0b164a] mb-2">
          Belum Ada Kode QR
        </h2>
        <p className="text-sm text-[#777589] max-w-sm mx-auto mb-6">
          Anda belum menyimpan Kode QR apa pun. Mulai buat QR Code kustom untuk tautan website Anda!
        </p>
        <Link
          to="/qr-generator"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4318ff] hover:bg-[#3311db] text-white text-sm font-bold shadow-[0_10px_24px_rgba(67,24,255,0.22)] transition-all"
        >
          <Plus className="w-4 h-4" />
          Buat QR Sekarang
        </Link>
      </div>
    );
  }

  const selectedItems = items.filter((qr) => selectedIds.includes(qr.id));

  return (
    <>
      <BulkSelectionBar
        totalCount={items.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        isDeleting={isBulkDeleting}
        itemLabel={hasActiveFilter ? 'QR Code tampil' : 'QR Code'}
        onToggleSelectAll={toggleAll}
        onClearSelection={clearSelection}
        onDeleteSelected={() => void runBulkDeletion(selectedItems, false)}
        onDeleteAll={() => void runBulkDeletion(items, true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {items.map((qr) => {
          const checked = isSelected(qr.id);
          const payload = getQrPayload(qr);
          const viewerHref = getQrViewerHref(qr);
          const qrDomain = getQrDomain(qr);
          const typeMeta = QR_TYPE_META[qr.qr_type] ?? QR_TYPE_META.url;
          const targetHref =
            qr.content_data?.type === 'url'
              ? sanitizeExternalUrl(qr.content_data.url)
              : '#';
          const shortDisplayUrl = payload.replace(/^https?:\/\//, '');
          const formattedUpdatedAt = new Date(qr.updated_at).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          return (
            <div
              key={qr.id}
              className={`bg-white rounded-[24px] p-6 sm:p-7 flex flex-col sm:flex-row gap-6 transition-all duration-300 ${
                checked
                  ? 'ring-2 ring-[#4318ff] shadow-[0px_20px_44px_rgba(67,24,255,0.16)] bg-[#fbfaff]'
                  : 'shadow-[0px_18px_40px_rgba(112,144,176,0.12)] hover:shadow-[0px_24px_48px_rgba(112,144,176,0.18)]'
              }`}
            >
              <QRCardThumbnail qr={qr} payload={payload} />

              <div className="min-w-0 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-3 py-1 rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold tracking-wider uppercase ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${
                          qr.is_active !== false
                            ? 'bg-[#E6FAF5] text-[#006d44]'
                            : 'bg-[#f4f2ff] text-[#777589]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            qr.is_active !== false ? 'bg-[#006d44]' : 'bg-[#777589]'
                          }`}
                        />
                        {qr.is_active !== false ? 'Aktif' : 'Nonaktif'} • {qr.scan_count}× scan
                      </span>

                      {qrDomain && qrDomain !== 'freebuildcv.tech' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ececff] text-[#4318ff] text-[11px] font-mono font-bold">
                          {qr.short_code}.{qrDomain}
                        </span>
                      )}

                      {qr.requires_password && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                          <Lock className="w-3 h-3" />
                          Sandi
                        </span>
                      )}
                    </div>

                    <SelectionCheckbox
                      checked={checked}
                      disabled={isBulkDeleting}
                      ariaLabel={`Pilih QR ${qr.title}`}
                      onChange={() => toggleItem(qr.id)}
                    />
                  </div>

                  <h3
                    className="font-['Plus_Jakarta_Sans',sans-serif] text-lg sm:text-[19px] font-bold text-[#0b164a] tracking-tight truncate"
                    title={qr.title}
                  >
                    {qr.title}
                  </h3>

                  {qr.content_data?.type === 'vcard' ? (
                    <a
                      href={viewerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777589] hover:text-[#4318ff] truncate max-w-full mt-1"
                    >
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {[
                          qr.content_data.fullName,
                          qr.content_data.profession,
                          qr.content_data.company,
                        ]
                          .filter(Boolean)
                          .join(' • ') || 'Kartu Nama Digital'}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : qr.content_data?.type === 'business' ? (
                    <a
                      href={viewerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777589] hover:text-[#4318ff] truncate max-w-full mt-1"
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {[qr.content_data.companyName, qr.content_data.headline]
                          .filter(Boolean)
                          .join(' • ') || 'Halaman Bisnis Digital'}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <a
                      href={targetHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777589] hover:text-[#4318ff] truncate max-w-full mt-1"
                    >
                      <span className="truncate">
                        {extractDisplayHost(
                          qr.content_data?.type === 'url' ? qr.content_data.url : ''
                        )}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}

                  <p className="text-[11px] font-medium text-[#777589] mt-1.5">
                    Diperbarui: {formattedUpdatedAt}
                  </p>

                  {/* Copyable Short URL Pill Box */}
                  <div className="mt-3 px-3 py-2 bg-[#f4f2ff] rounded-[12px] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link2 className="w-3.5 h-3.5 text-[#4318ff] shrink-0" />
                      <span
                        className="font-mono text-[11px] font-semibold text-[#0b164a] truncate"
                        title={payload}
                      >
                        {shortDisplayUrl}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="mt-5 flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => navigate(`/qr-generator/${qr.id}`)}
                    className="flex-1 min-w-[82px] py-2.5 px-3.5 rounded-[14px] bg-[#ececff] hover:bg-[#e1e0ff] text-[#4318ff] font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === qr.id || isBulkDeleting}
                    onClick={() => void handleDownloadQuick(qr, 'png')}
                    className="py-2.5 px-3.5 rounded-[14px] bg-[#0b164a] hover:bg-[#19286e] text-white font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PNG
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === qr.id || isBulkDeleting}
                    onClick={() => void handleDownloadQuick(qr, 'svg')}
                    className="py-2.5 px-3.5 rounded-[14px] bg-[#f4f2ff] hover:bg-[#ececff] text-[#0b164a] font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    SVG
                  </button>
                  <button
                    type="button"
                    title="Salin tautan QR"
                    aria-label={`Salin tautan ${qr.title}`}
                    onClick={() => void handleCopyPayload(qr)}
                    className="w-10 h-10 rounded-full bg-[#f4f2ff] hover:bg-[#ececff] text-[#0b164a] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isBulkDeleting}
                    title="Hapus QR"
                    aria-label={`Hapus ${qr.title}`}
                    onClick={() => void handleDeleteSingle(qr)}
                    className="w-10 h-10 rounded-full bg-[#ffdad6]/75 hover:bg-[#ba1a1a] text-[#ba1a1a] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
