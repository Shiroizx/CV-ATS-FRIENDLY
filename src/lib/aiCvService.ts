import Swal from 'sweetalert2';
import type { CVData, Experience } from '../types';
import {
  checkAndRecordClientAiRateLimit,
  precheckAiQuota,
  recordCompletedAiUsage,
  type AiQuotaInfo,
} from './aiQuota';
import {
  checkAiExperiencePrerequisites,
  formatEducationText,
  formatSkillsText,
  stripAiHtmlTags,
} from './aiRules';
import {
  applySignalsAndCalibration,
  parseCvReviewModelJson,
  type CVReviewResult,
  type CVReviewSignals,
} from './cvPdfReview';
import { supabase } from './supabase';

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
  requiresAuth?: boolean;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    opts?: {
      rateLimited?: boolean;
      freeTierExhausted?: boolean;
      requiresAuth?: boolean;
      retryAfterSeconds?: number;
    }
  ) {
    super(message);
    this.name = 'AiServiceError';
    this.rateLimited = opts?.rateLimited;
    this.freeTierExhausted = opts?.freeTierExhausted;
    this.requiresAuth = opts?.requiresAuth;
    this.retryAfterSeconds = opts?.retryAfterSeconds;
  }
}

async function executeGuardedAiOperation<T>(options: {
  isLoggedIn: boolean;
  userId?: string | null;
  onRequireLogin?: () => void;
  action: (ctx: { accessToken: string; userId: string }) => Promise<{ data: T; serverQuotaConsumed: boolean }>;
}): Promise<{ result: T; quota: AiQuotaInfo } | null> {
  const { isLoggedIn, userId, onRequireLogin, action } = options;

  if (!isLoggedIn || !userId) {
    onRequireLogin?.();
    return null;
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    onRequireLogin?.();
    return null;
  }

  const quota = await precheckAiQuota(true);
  if (!quota.allowed) {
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
    const { data: result, serverQuotaConsumed } = await action({
      accessToken: session.access_token,
      userId,
    });
    // Jika server (/api/ai-cv) sudah memotong kuota harian secara atomik, cukup segarkan tampilan kuota
    const updatedQuota = serverQuotaConsumed
      ? await precheckAiQuota(true)
      : await recordCompletedAiUsage(true);
    return { result, quota: updatedQuota };
  } catch (err) {
    if (err instanceof AiServiceError && err.requiresAuth) {
      onRequireLogin?.();
      return null;
    }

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

export async function generateAiCvContent(
  params: GenerateAiCvParams,
  userId: string,
  accessToken: string
): Promise<{ data: string; serverQuotaConsumed: boolean }> {
  const res = await fetch('/api/ai-cv', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'x-ai-client-key': `user:${userId}`,
    },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(40000),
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
    requiresAuth?: boolean;
    retryAfterSeconds?: number;
    serverQuotaConsumed?: boolean;
  };
  if (!res.ok || !data.text) {
    throw new AiServiceError(data.error || 'Gagal menghasilkan teks AI.', {
      rateLimited: data.rateLimited,
      freeTierExhausted: data.freeTierExhausted,
      requiresAuth: data.requiresAuth || res.status === 401,
      retryAfterSeconds: data.retryAfterSeconds,
    });
  }

  return { data: data.text, serverQuotaConsumed: Boolean(data.serverQuotaConsumed) };
}

/**
 * Menjalankan permintaan AI CV lengkap dengan kewajiban login, kuota harian per-user,
 * anti-spam rate limit (3x/menit), dan penanganan batas Free Tier.
 */
export async function runGuardedAiRequest(options: {
  params: GenerateAiCvParams;
  isLoggedIn: boolean;
  userId?: string | null;
  onRequireLogin?: () => void;
}): Promise<{ text: string; quota: AiQuotaInfo } | null> {
  const executed = await executeGuardedAiOperation({
    isLoggedIn: options.isLoggedIn,
    userId: options.userId,
    onRequireLogin: options.onRequireLogin,
    action: ({ accessToken, userId }) => generateAiCvContent(options.params, userId, accessToken),
  });
  return executed ? { text: executed.result, quota: executed.quota } : null;
}

/**
 * Menganalisis teks CV PDF milik user yang sudah login melalui Gemini AI Free Tier,
 * sekaligus mencatat pemakaiannya ke kredit AI per-user (reset 00:00 WIB).
 */
export async function runGuardedAiCvReview(options: {
  cvText: string;
  targetRole?: string;
  fileName?: string;
  signals: CVReviewSignals;
  isLoggedIn: boolean;
  userId?: string | null;
  onRequireLogin?: () => void;
}): Promise<{ review: CVReviewResult; quota: AiQuotaInfo } | null> {
  const { cvText, targetRole, fileName, signals, isLoggedIn, userId, onRequireLogin } = options;

  const executed = await executeGuardedAiOperation({
    isLoggedIn,
    userId,
    onRequireLogin,
    action: async ({ accessToken, userId: verifiedUserId }) => {
      const res = await fetch('/api/ai-cv', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'x-ai-client-key': `user:${verifiedUserId}`,
        },
        body: JSON.stringify({
          mode: 'review',
          cvText,
          targetRole: targetRole?.trim() || '',
          pageCount: signals.pageCount,
          fileName: fileName || 'cv.pdf',
          hasScrambledStreamOrder: signals.hasScrambledStreamOrder,
        }),
        signal: AbortSignal.timeout(45000),
      });

      if (res.status === 404) {
        throw new AiServiceError(
          "Endpoint /api/ai-cv belum aktif. Jalankan 'npm run dev' di lokal atau deploy ke Vercel."
        );
      }

      const payload = (await res.json().catch(() => ({}))) as {
        review?: unknown;
        text?: string;
        error?: string;
        rateLimited?: boolean;
        freeTierExhausted?: boolean;
        requiresAuth?: boolean;
        retryAfterSeconds?: number;
        serverQuotaConsumed?: boolean;
      };

      if (!res.ok) {
        throw new AiServiceError(payload.error || 'Gagal menganalisis CV PDF.', {
          rateLimited: payload.rateLimited,
          freeTierExhausted: payload.freeTierExhausted,
          requiresAuth: payload.requiresAuth || res.status === 401,
          retryAfterSeconds: payload.retryAfterSeconds,
        });
      }

      const rawJson =
        payload.review && typeof payload.review === 'object'
          ? JSON.stringify(payload.review)
          : payload.text || '';
      const parsed = parseCvReviewModelJson(rawJson);
      if (!parsed) {
        throw new AiServiceError('Format rangkuman AI tidak valid, silakan coba lagi.');
      }

      return {
        data: applySignalsAndCalibration(parsed, signals, targetRole),
        serverQuotaConsumed: Boolean(payload.serverQuotaConsumed),
      };
    },
  });

  return executed ? { review: executed.result, quota: executed.quota } : null;
}
