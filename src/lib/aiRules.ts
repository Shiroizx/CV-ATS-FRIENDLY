import type { CVData, Experience } from '../types/cv.ts';

export const AI_RATE_LIMIT_MAX_PER_MIN = 3;
export const AI_RATE_LIMIT_WINDOW_MS = 60_000;

export function stripAiHtmlTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function formatSkillsText(data: CVData): string {
  return [
    data.skills?.hardSkills?.trim(),
    data.skills?.softwareSkills?.trim(),
    data.skills?.softSkills?.trim(),
  ]
    .filter(Boolean)
    .join(', ');
}

export function formatEducationText(data: CVData): string {
  return (data.education || [])
    .filter((edu) => edu.institution?.trim() || edu.field?.trim())
    .map((edu) => {
      const parts = [edu.level, edu.field, edu.institution].filter((p) => p?.trim());
      const gpaPart = edu.gpa?.trim()
        ? ` (IPK/Nilai ${edu.gpa.trim()}${edu.maxGpa?.trim() ? `/${edu.maxGpa.trim()}` : ''})`
        : '';
      const statusPart = edu.isCurrentStudy
        ? ` [STATUS: MASIH AKTIF BERSEKOLAH/KULIAH - BELUM LULUS, mulai ${edu.startDate || '-'}]`
        : ` [STATUS: SUDAH LULUS${edu.endDate ? `, selesai ${edu.endDate}` : ''}]`;
      const desc = stripAiHtmlTags(edu.description || '').slice(0, 400);
      return `${parts.join(' - ')}${gpaPart}${statusPart}${desc ? ` | Aktivitas/Catatan: ${desc}` : ''}`;
    })
    .join('\n  * ');
}

/**
 * Mengevaluasi sliding window rate limit (maksimal 3 permintaan per 60 detik).
 */
export function evaluateSlidingWindowRateLimit(
  timestamps: number[],
  nowMs = Date.now(),
  maxPerWindow = AI_RATE_LIMIT_MAX_PER_MIN,
  windowMs = AI_RATE_LIMIT_WINDOW_MS
): { allowed: boolean; retryAfterSeconds: number; activeTimestamps: number[] } {
  const windowStart = nowMs - windowMs;
  const active = timestamps.filter((ts) => typeof ts === 'number' && ts > windowStart && ts <= nowMs);

  if (active.length >= maxPerWindow) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    return { allowed: false, retryAfterSeconds, activeTimestamps: active };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    activeTimestamps: [...active, nowMs],
  };
}

/**
 * Mengecek kelengkapan data pengalaman sebelum AI merapikan deskripsi (draf deskripsi wajib diisi, tidak boleh kosong).
 */
export function checkAiExperiencePrerequisites(
  _data: CVData,
  exp: Experience
): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!exp.company?.trim()) missing.push('Nama Perusahaan');
  if (!exp.position?.trim()) missing.push('Posisi / Jabatan');
  const draftText = stripAiHtmlTags(exp.description || '');
  if (draftText.length < 10) {
    missing.push('Draf Deskripsi Pekerjaan (tulis minimal 1 kalimat singkat terlebih dahulu)');
  }

  return {
    ready: missing.length === 0,
    missing,
  };
}
