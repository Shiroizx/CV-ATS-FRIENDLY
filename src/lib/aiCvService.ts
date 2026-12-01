import Swal from 'sweetalert2';
import type { CVData, Experience } from '../types';
import {
  checkAndRecordClientAiRateLimit,
  precheckAiQuota,
  recordCompletedAiUsage,
  type AiQuotaInfo,
} from './aiQuota';
import { getDeviceFingerprint } from './downloadCredit';
import {
  checkAiExperiencePrerequisites,
  formatEducationText,
  formatSkillsText,
  stripAiHtmlTags,
} from './aiRules';

export { checkAiExperiencePrerequisites, formatEducationText, formatSkillsText };

export interface AiCvContext {
  fullName?: string;
  position?: string;
  company?: string;
  employmentType?: string;
  skills?: string;
  education?: string;
  experiencesSummary?: string;
  bootcamps?: string;
  awards?: string;
  hobbies?: string;
}

export interface GenerateAiCvParams {
  mode: 'summary' | 'experience';
  currentText: string;
  context?: AiCvContext;
}

export interface AiPrerequisiteCheck {
  ready: boolean;
  missing: string[];
  checks: {
    hasName: boolean;
    hasEducation: boolean;
    hasSkills: boolean;
  };
}

export function buildAiCvContext(data: CVData, experience?: Experience): AiCvContext {
  const experiencesSummary = (data.experiences || [])
    .filter((exp) => exp.position?.trim() || exp.company?.trim())
    .map((exp) => {
      const title = [exp.position?.trim(), exp.company?.trim()].filter(Boolean).join(' di ');
      const status = exp.isCurrentJob ? 'Masih bekerja di sini' : exp.endDate || 'Selesai';
      const desc = stripAiHtmlTags(exp.description || '').slice(0, 320);
      return `${title} [${status}]${desc ? `: ${desc}` : ''}`;
    })
    .join('\n  * ');

  const bootcamps = (data.bootcamps || [])
    .filter((b) => b.name?.trim() || b.institution?.trim())
    .map((b) => [b.name?.trim(), b.institution?.trim()].filter(Boolean).join(' - '))
    .join('; ');

  const awards = (data.awards || [])
    .filter((a) => a.title?.trim())
    .map((a) => [a.title?.trim(), a.institution?.trim(), a.year?.trim()].filter(Boolean).join(' - '))
    .join('; ');

  return {
    fullName: data.fullName?.trim() || '',
    education: formatEducationText(data),
    skills: formatSkillsText(data),
    experiencesSummary,
    bootcamps,
    awards,
    hobbies: data.hobbies?.trim() || '',
    ...(experience
      ? {
          position: experience.position?.trim() || '',
          company: experience.company?.trim() || '',
          employmentType: experience.employmentType?.trim() || '',
        }
      : {}),
  };
}

/**
 * Mengecek apakah data dasar (Nama, Pendidikan, dan Keahlian) sudah diisi sebelum AI membuat Ringkasan Profil.
 */
export function checkAiSummaryPrerequisites(data: CVData): AiPrerequisiteCheck {
  const hasName = Boolean(data.fullName?.trim());
  const hasEducation = Boolean(formatEducationText(data));
  const hasSkills = Boolean(formatSkillsText(data));

  const missing: string[] = [];
  if (!hasName) missing.push('Nama Lengkap');
  if (!hasEducation) missing.push('Pendidikan');
  if (!hasSkills) missing.push('Keahlian (Skills)');

  return {
    ready: missing.length === 0,
    missing,
    checks: { hasName, hasEducation, hasSkills },
  };
}

export class AiServiceError extends Error {
  rateLimited?: boolean;
  freeTierExhausted?: boolean;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    opts?: { rateLimited?: boolean; freeTierExhausted?: boolean; retryAfterSeconds?: number }
  ) {
    super(message);
    this.name = 'AiServiceError';
    this.rateLimited = opts?.rateLimited;
    this.freeTierExhausted = opts?.freeTierExhausted;
    this.retryAfterSeconds = opts?.retryAfterSeconds;
  }
}

export async function generateAiCvContent(
  params: GenerateAiCvParams,
  userId?: string | null
): Promise<string> {
  const clientKey = userId ? `user:${userId}` : `guest:${getDeviceFingerprint()}`;
  const res = await fetch('/api/ai-cv', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-ai-client-key': clientKey,
    },
    body: JSON.stringify(params),
  });

  if (res.status === 404) {
    throw new AiServiceError(
      "Endpoint /api/ai-cv belum aktif. Jalankan 'npm run dev' di lokal atau deploy ke Vercel."
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    text?: string;
    error?: string;
    rateLimited?: boolean;
    freeTierExhausted?: boolean;
    retryAfterSeconds?: number;
  };
  if (!res.ok || !data.text) {
    throw new AiServiceError(data.error || 'Gagal menghasilkan teks AI.', {
      rateLimited: data.rateLimited,
      freeTierExhausted: data.freeTierExhausted,
      retryAfterSeconds: data.retryAfterSeconds,
    });
  }

  return data.text;
}

/**
 * Menjalankan permintaan AI CV lengkap dengan pengecekan kuota harian (5/10),
 * anti-spam rate limit (3x/menit), dan penanganan batas Free Tier.
 */
export async function runGuardedAiRequest(options: {
  params: GenerateAiCvParams;
  isLoggedIn: boolean;
  userId?: string | null;
  onRequireLogin?: () => void;
}): Promise<{ text: string; quota: AiQuotaInfo } | null> {
  const { params, isLoggedIn, userId, onRequireLogin } = options;

  const quota = await precheckAiQuota(isLoggedIn);
  if (!quota.allowed) {
    if (!isLoggedIn) {
      const res = await Swal.fire({
        icon: 'warning',
        title: 'Kredit AI Harian Tamu Habis',
        html: `Anda sudah menggunakan <strong>${quota.count}/${quota.max}</strong> kredit AI gratis hari ini.<br/><br/>Login gratis untuk mendapatkan kuota AI <strong>10x/hari</strong>, atau tunggu reset otomatis setiap pukul <strong>00:00 WIB</strong>.`,
        confirmButtonText: 'Login Sekarang',
        showCancelButton: true,
        cancelButtonText: 'Nanti Saja',
        customClass: {
          popup: 'rounded-2xl',
          confirmButton: 'px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold',
          cancelButton: 'px-5 py-2 rounded-xl bg-zinc-200 text-zinc-700 font-semibold',
        },
        buttonsStyling: false,
      });
      if (res.isConfirmed && onRequireLogin) {
        onRequireLogin();
      }
    } else {
      await Swal.fire({
        icon: 'error',
        title: 'Batas Kredit AI Harian Tercapai',
        html: `Anda sudah menggunakan <strong>${quota.count}/${quota.max}</strong> kredit AI hari ini. Kuota direset otomatis setiap pukul <strong>00:00 WIB</strong>.`,
        confirmButtonText: 'Mengerti',
        customClass: {
          popup: 'rounded-2xl',
          confirmButton: 'px-5 py-2 rounded-xl bg-red-600 text-white font-semibold',
        },
        buttonsStyling: false,
      });
    }
    return null;
  }

  const rate = checkAndRecordClientAiRateLimit();
  if (!rate.allowed) {
    await Swal.fire({
      icon: 'warning',
      title: 'Terlalu Cepat (Anti-Spam)',
      html: `Penggunaan AI dibatasi maksimal <strong>3 kali dalam 1 menit</strong>.<br/><br/>Silakan tunggu <strong>${rate.retryAfterSeconds} detik</strong> sebelum mencoba lagi.`,
      confirmButtonText: 'Mengerti',
      customClass: {
        popup: 'rounded-2xl',
        confirmButton: 'px-5 py-2 rounded-xl bg-amber-600 text-white font-semibold',
      },
      buttonsStyling: false,
    });
    return null;
  }

  try {
    const text = await generateAiCvContent(params, userId);
    const updatedQuota = await recordCompletedAiUsage(isLoggedIn);
    return { text, quota: updatedQuota };
  } catch (err) {
    if (err instanceof AiServiceError && err.freeTierExhausted) {
      await Swal.fire({
        icon: 'warning',
        title: 'Layanan AI Gratis Sedang Penuh',
        html: 'Kuota seluruh model AI gratis (Free Tier) saat ini sudah mencapai batas. <strong>Silakan coba lagi di hari lain atau lain waktu.</strong>',
        confirmButtonText: 'Mengerti',
        customClass: {
          popup: 'rounded-2xl',
          confirmButton: 'px-5 py-2 rounded-xl bg-amber-600 text-white font-semibold',
        },
        buttonsStyling: false,
      });
      return null;
    }

    if (err instanceof AiServiceError && err.rateLimited) {
      await Swal.fire({
        icon: 'warning',
        title: 'Terlalu Cepat (Anti-Spam)',
        text: err.message,
        confirmButtonText: 'Mengerti',
        customClass: {
          popup: 'rounded-2xl',
          confirmButton: 'px-5 py-2 rounded-xl bg-amber-600 text-white font-semibold',
        },
        buttonsStyling: false,
      });
      return null;
    }

    await Swal.fire({
      icon: 'error',
      title: 'AI Gagal Memproses',
      text: err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil AI.',
      confirmButtonText: 'Mengerti',
      customClass: {
        popup: 'rounded-2xl',
        confirmButton: 'px-5 py-2 rounded-xl bg-zinc-900 text-white font-semibold',
      },
      buttonsStyling: false,
    });
    return null;
  }
}
