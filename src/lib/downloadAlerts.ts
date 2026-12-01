import Swal from 'sweetalert2';
import {
  precheckDownloadQuota,
  recordCompletedDownload,
  type RecordDownloadResult,
} from './downloadCredit';

export function showReDownloadRateLimitAlert(retryAfterSeconds = 30) {
  return Swal.fire({
    icon: 'warning',
    title: 'Terlalu Banyak Unduhan Ulang',
    html: `Anda melakukan terlalu banyak unduhan ulang dalam waktu singkat. Silakan tunggu <strong>${retryAfterSeconds} detik</strong> sebelum mencoba lagi.`,
    confirmButtonText: 'Mengerti',
    customClass: {
      popup: 'rounded-2xl',
      confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-amber-600 text-white',
    },
    buttonsStyling: false,
  });
}

export function showDeduplicatedDownloadToast(result: RecordDownloadResult, formatLabel?: string) {
  const remaining = Math.max(0, result.max - result.count);
  const label = formatLabel ? `${formatLabel} ` : '';
  return Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'info',
    title: `${label}diunduh ulang · 0 Kredit (data tidak berubah) · Sisa: ${remaining}/${result.max}`,
    showConfirmButton: false,
    timer: 3200,
    timerProgressBar: true,
    customClass: { popup: 'rounded-xl text-sm' },
  });
}

/**
 * Memeriksa apakah unduhan diizinkan sebelum ekspor dimulai (termasuk cek data identik & batas harian).
 */
export async function authorizeBuilderDownload(params: {
  isLoggedIn: boolean;
  contentHash: string;
  creditCost?: number;
  onNavigateLogin: () => void;
}) {
  const precheck = await precheckDownloadQuota(
    params.isLoggedIn,
    params.creditCost ?? 1,
    params.contentHash
  );

  if (precheck.allowed) {
    return { allowed: true as const, precheck };
  }

  if (precheck.rateLimited) {
    await showReDownloadRateLimitAlert(precheck.retryAfterSeconds ?? 30);
    return { allowed: false as const, precheck };
  }

  if (params.isLoggedIn) {
    await Swal.fire({
      icon: 'error',
      title: 'Batas Download Harian Tercapai',
      html: `Anda sudah menggunakan <strong>${precheck.count}/${precheck.max}</strong> kredit download hari ini. Kuota akan direset otomatis setiap pukul <strong>00:00 WIB</strong>.<br/><br/><span style="font-size:12px;color:#64748b;">Tips: Versi data yang sudah pernah diunduh hari ini tetap dapat diunduh ulang dengan 0 kredit.</span>`,
      confirmButtonText: 'Mengerti',
      customClass: {
        popup: 'rounded-2xl',
        confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-red-600 text-white',
      },
      buttonsStyling: false,
    });
    return { allowed: false as const, precheck };
  }

  const res = await Swal.fire({
    icon: 'warning',
    title: 'Kredit Download Harian Habis',
    html: `Anda sudah menggunakan <strong>${precheck.count}/${precheck.max}</strong> download gratis hari ini. <br/><br/>Login untuk mendapatkan kuota lebih besar atau tunggu reset otomatis pukul <strong>00:00 WIB</strong>.<br/><br/><span style="font-size:12px;color:#64748b;">Versi data yang sudah diunduh hari ini tetap bisa diunduh ulang gratis (0 kredit).</span>`,
    confirmButtonText: 'Login Sekarang',
    showCancelButton: true,
    cancelButtonText: 'Nanti Saja',
    customClass: {
      popup: 'rounded-2xl',
      confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-cyan-600 text-white',
      cancelButton: 'px-6 py-2 rounded-xl font-semibold bg-gray-200 text-gray-700',
    },
    buttonsStyling: false,
  });

  if (res.isConfirmed) {
    params.onNavigateLogin();
  }

  return { allowed: false as const, precheck };
}

/**
 * Mencatat hasil unduhan selesai beserta content hash-nya dan memberi notifikasi bila 0 kredit.
 */
export async function finalizeBuilderDownload(params: {
  isLoggedIn: boolean;
  templateType: string;
  labelName: string;
  contentHash: string;
  creditCost?: number;
  formatLabel?: string;
}): Promise<RecordDownloadResult> {
  const result = await recordCompletedDownload(
    params.isLoggedIn,
    params.templateType,
    params.labelName,
    params.creditCost ?? 1,
    params.contentHash
  );

  if (result.allowed && result.deduplicated) {
    void showDeduplicatedDownloadToast(result, params.formatLabel);
  } else if (!result.allowed && result.rateLimited) {
    void showReDownloadRateLimitAlert(result.retryAfterSeconds ?? 30);
  }

  return result;
}
