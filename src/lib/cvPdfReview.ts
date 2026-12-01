export const MAX_CV_REVIEW_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_CV_REVIEW_CHARS = 16_000;
export const MIN_CV_REVIEW_CHARS = 100;
export const MIN_CV_REVIEW_WORDS = 20;

export type CVReviewGrade = 'Sangat Baik' | 'Baik' | 'Perlu Perbaikan' | 'Kritis';
export type CVAtsCompatibility = 'Tinggi' | 'Sedang' | 'Rendah';

export interface PositionedPdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CVReviewSignals {
  pageCount: number;
  wordCount: number;
  charCount: number;
  hasEmail: boolean;
  hasPhone: boolean;
  hasLinks: boolean;
  hasQuantifiableMetrics: boolean;
  isLikelyScannedOrEmpty: boolean;
  hasScrambledStreamOrder: boolean;
}

export interface CVReviewResult {
  score: number;
  grade: CVReviewGrade;
  atsCompatibility: CVAtsCompatibility;
  detectedRole: string;
  executiveSummary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  keywordSuggestions: string[];
  hasOptionalNotesOnly?: boolean;
  detectedSignals?: CVReviewSignals;
}

/**
 * Memvalidasi file PDF CV sebelum diekstrak di browser.
 */
export function validatePdfFileSelection(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const lowerName = (file.name || '').toLowerCase();
  const isPdfMime = file.type === 'application/pdf' || file.type === 'application/x-pdf';
  const hasPdfExt = lowerName.endsWith('.pdf');

  if (!isPdfMime && !hasPdfExt) {
    return {
      valid: false,
      error: 'Format file harus berupa PDF (.pdf).',
    };
  }

  if (!file.size || file.size <= 0) {
    return {
      valid: false,
      error: 'File PDF kosong atau tidak dapat dibaca.',
    };
  }

  if (file.size > MAX_CV_REVIEW_FILE_BYTES) {
    return {
      valid: false,
      error: 'Ukuran file PDF maksimal 5 MB.',
    };
  }

  return { valid: true };
}

/**
 * Membersihkan dan menormalisasi teks per halaman hasil ekstraksi PDF serta membatasi panjang token.
 */
export function normalizeExtractedPdfText(pagesText: string[]): string {
  const cleanedPages = pagesText
    .map((page, index) => {
      const normalized = page
        .replace(/\r\n?/g, '\n')
        .replace(/[ \t\f\v]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      if (!normalized) return '';
      return pagesText.length > 1 ? `--- Halaman ${index + 1} ---\n${normalized}` : normalized;
    })
    .filter(Boolean);

  const combined = cleanedPages.join('\n\n').trim();
  if (combined.length <= MAX_CV_REVIEW_CHARS) {
    return combined;
  }
  return `${combined.slice(0, MAX_CV_REVIEW_CHARS).trim()}\n\n[...teks dipotong karena melebihi batas panjang analisis]`;
}

/**
 * Mendeteksi apakah urutan objek teks internal PDF melompat-lompat (tidak dari atas ke bawah),
 * yang umum terjadi pada ekspor desain/Canva atau textbox terpisah.
 */
export function detectOutOfOrderTextStream(rawItems: PositionedPdfTextItem[]): boolean {
  const nonEmpty = rawItems.filter((item) => item.str && item.str.trim().length > 0);
  if (nonEmpty.length < 4) return false;

  let upwardJumpCount = 0;
  let maxUpwardJump = 0;
  let prevY = nonEmpty[0].y;

  for (let i = 1; i < nonEmpty.length; i += 1) {
    const currY = nonEmpty[i].y;
    const upwardJump = currY - prevY;
    if (upwardJump > 28) {
      upwardJumpCount += 1;
      if (upwardJump > maxUpwardJump) {
        maxUpwardJump = upwardJump;
      }
    }
    prevY = currY;
  }

  return upwardJumpCount >= 2 || maxUpwardJump > 180;
}

/**
 * Mengurutkan fragmen teks satu halaman PDF secara visual (atas-ke-bawah, kiri-ke-kanan)
 * agar urutan bagian tidak terbalik dan kata yang terpecah kerning tidak tersisipi spasi liar.
 */
export function reconstructPdfPageLines(rawItems: PositionedPdfTextItem[]): string[] {
  const nonEmpty = rawItems
    .filter((item) => item.str && item.str.trim().length > 0)
    .map((item) => {
      const normalizedHeight =
        Number.isFinite(item.height) && item.height > 0 ? item.height : 10;
      const estimatedWidth = item.str.length * normalizedHeight * 0.48;
      return {
        ...item,
        height: normalizedHeight,
        width: Number.isFinite(item.width) && item.width > 0 ? item.width : estimatedWidth,
      };
    });

  if (nonEmpty.length === 0) return [];

  // Dalam koordinat PDF, y=0 di pojok kiri-bawah sehingga atas halaman memiliki y paling besar
  const sortedByY = [...nonEmpty].sort((a, b) => b.y - a.y || a.x - b.x);

  interface VisualRow {
    anchorY: number;
    avgHeight: number;
    items: typeof nonEmpty;
  }

  const rows: VisualRow[] = [];

  for (const item of sortedByY) {
    const lastRow = rows[rows.length - 1];
    const tolerance = lastRow
      ? Math.max(4, Math.min(8, Math.max(lastRow.avgHeight, item.height) * 0.45))
      : 5;

    if (lastRow && Math.abs(item.y - lastRow.anchorY) <= tolerance) {
      lastRow.items.push(item);
      lastRow.avgHeight = (lastRow.avgHeight + item.height) / 2;
    } else {
      rows.push({
        anchorY: item.y,
        avgHeight: item.height,
        items: [item],
      });
    }
  }

  const lines: string[] = [];
  let prevRowY: number | null = null;

  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);

    let lineText = '';
    let prevEndX: number | null = null;
    let prevStartX: number | null = null;
    let prevStr = '';

    for (const item of row.items) {
      const chunk = item.str.replace(/\s+/g, ' ').trim();
      if (!chunk) continue;

      // Abaikan duplikat faux-bold yang menumpuk tepat di posisi yang sama
      if (
        prevStartX !== null &&
        Math.abs(item.x - prevStartX) < 1.5 &&
        chunk === prevStr
      ) {
        continue;
      }

      if (!lineText) {
        lineText = chunk;
      } else if (prevEndX !== null) {
        const gap = item.x - prevEndX;
        const spaceThreshold = Math.max(1.4, Math.min(4, item.height * 0.16));
        if (gap > -3 && gap <= spaceThreshold) {
          lineText += chunk;
        } else {
          lineText += ` ${chunk}`;
        }
      } else {
        lineText += ` ${chunk}`;
      }

      prevStartX = item.x;
      prevEndX = item.x + item.width;
      prevStr = chunk;
    }

    const trimmedLine = lineText.trim();
    if (!trimmedLine) continue;

    if (prevRowY !== null && prevRowY - row.anchorY > Math.max(16, row.avgHeight * 1.65)) {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
    }

    lines.push(trimmedLine);
    prevRowY = row.anchorY;
  }

  return lines;
}

const PHONE_CANDIDATE_REGEX =
  /(?:\+\d{1,3}[\s.-]?|\(\d{2,4}\)[\s.-]?|\b0\d{1,3}[\s.-]?|\b\d{3}[\s.-])\d[\d\s().-]{5,16}\d/g;

/**
 * Mendeteksi nomor telepon Indonesia (+62, 08, 021) maupun format internasional (+1, +44, +65, dll).
 */
export function detectPhoneInText(text: string): boolean {
  const matches = text.match(PHONE_CANDIDATE_REGEX);
  if (!matches) return false;
  return matches.some((candidate) => {
    const trimmedCandidate = candidate.trim();
    if (/^(?:19|20)\d{2}\s*[-/]\s*(?:19|20)\d{2}$/.test(trimmedCandidate)) {
      return false;
    }
    const digitsOnly = trimmedCandidate.replace(/\D/g, '');
    return digitsOnly.length >= 8 && digitsOnly.length <= 15;
  });
}

/**
 * Mengembalikan true hanya untuk profesi yang secara umum mengharapkan link portofolio/kode/karya visual.
 * Untuk profesi non-IT (hukum, logistik, sales, manajemen, accounting, pendidikan, keagamaan, HR, dll), link bersifat opsional.
 */
export function isPortfolioLinkExpected(roleHint?: string): boolean {
  const normalized = (roleHint || '').toLowerCase().trim();
  if (!normalized) return false;
  return /\b(?:developer|programmer|software\s+engineer|frontend|backend|fullstack|full-stack|devops|ui\/ux|ui\s+designer|ux\s+designer|product\s+designer|graphic\s+designer|desainer\s+grafis|illustrator|video\s+editor|animator|photographer|fotografer|arsitek|architect)\b/i.test(
    normalized
  );
}

/**
 * Mendeteksi sinyal dasar keterbacaan ATS langsung dari teks PDF yang terekstrak.
 */
export function analyzeBasicPdfSignals(
  fullText: string,
  pageCount: number,
  hasScrambledStreamOrder = false
): CVReviewSignals {
  const trimmed = fullText.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const charCount = trimmed.length;

  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed);
  const hasPhone = detectPhoneInText(trimmed);
  const hasLinks = /(?:https?:\/\/|www\.|linkedin\.com|github\.com|behance\.net|dribbble\.com)/i.test(
    trimmed
  );
  const hasQuantifiableMetrics =
    /(?:\d+\+?\s?%|(?:rp|idr|usd|sgd|myr|eur|aud)\s?\d+|\$\s?\d+|€\s?\d+|£\s?\d+|¥\s?\d+|\b\d+\+?\s+(?:proyek|project|projects|klien|client|clients|pelanggan|customer|customers|pengguna|user|users|orang|anggota|member|members|tim|team|kali|times|siswa|siswi|murid|mahasiswa|student|students|peserta|participant|participants|jamaah|jemaat|santri|pasien|patient|patients|sesi|session|sessions|kelas|class|classes|kasus|case|cases|perkara|kontrak|contract|contracts|dokumen|document|documents|transaksi|transaction|transactions|unit|paket|pengiriman|shipment|shipments|delivery|deliveries|order|pesanan|vendor|supplier|outlet|cabang|branch|branches|toko|store|stores|gudang|warehouse|karyawan|employee|employees|kandidat|candidate|candidates|rekrutmen|laporan|report|reports|audit|akun|account|accounts|kampanye|campaign|campaigns|acara|event|events|program|ton|kg|halaman|fitur|modul|aplikasi|juta|miliar|ribu|million|billion)\b|\b(?:ipk|gpa|toefl|ielts|juara|rank)\s+[:.]?\s*\d)/i.test(
      trimmed
    );

  const isLikelyScannedOrEmpty =
    charCount < MIN_CV_REVIEW_CHARS || wordCount < MIN_CV_REVIEW_WORDS;

  return {
    pageCount: Math.max(1, pageCount),
    wordCount,
    charCount,
    hasEmail,
    hasPhone,
    hasLinks,
    hasQuantifiableMetrics,
    isLikelyScannedOrEmpty,
    hasScrambledStreamOrder,
  };
}

function clampScore(value: unknown, fallback = 65): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function resolveGradeFromScore(rawGrade: unknown, score: number): CVReviewGrade {
  if (
    rawGrade === 'Sangat Baik' ||
    rawGrade === 'Baik' ||
    rawGrade === 'Perlu Perbaikan' ||
    rawGrade === 'Kritis'
  ) {
    return rawGrade;
  }
  if (score >= 82) return 'Sangat Baik';
  if (score >= 66) return 'Baik';
  if (score >= 45) return 'Perlu Perbaikan';
  return 'Kritis';
}

function resolveCompatibility(raw: unknown, score: number): CVAtsCompatibility {
  if (raw === 'Tinggi' || raw === 'Sedang' || raw === 'Rendah') {
    return raw;
  }
  if (score >= 75) return 'Tinggi';
  if (score >= 50) return 'Sedang';
  return 'Rendah';
}

function normalizeStringList(raw: unknown, maxItems = 6): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((text) => text.length > 0)
    .slice(0, maxItems);
}

/**
 * Mengurai output JSON dari Gemini API menjadi struktur CVReviewResult yang aman dan valid.
 */
export function parseCvReviewModelJson(rawText: string): CVReviewResult | null {
  if (!rawText || !rawText.trim()) return null;

  const stripped = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let jsonCandidate = stripped;
  if (!jsonCandidate.startsWith('{')) {
    const startIdx = stripped.indexOf('{');
    const endIdx = stripped.lastIndexOf('}');
    if (startIdx >= 0 && endIdx > startIdx) {
      jsonCandidate = stripped.slice(startIdx, endIdx + 1);
    }
  }

  let parsed: Record<string, unknown>;
  try {
    const val = JSON.parse(jsonCandidate);
    if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
    parsed = val as Record<string, unknown>;
  } catch {
    return null;
  }

  const executiveSummary =
    typeof parsed.executiveSummary === 'string' ? parsed.executiveSummary.trim() : '';
  if (!executiveSummary) return null;

  const score = clampScore(parsed.score);
  const detectedRole =
    typeof parsed.detectedRole === 'string' && parsed.detectedRole.trim()
      ? parsed.detectedRole.trim().slice(0, 120)
      : 'Kandidat Umum';

  return {
    score,
    grade: resolveGradeFromScore(parsed.grade, score),
    atsCompatibility: resolveCompatibility(parsed.atsCompatibility, score),
    detectedRole,
    executiveSummary,
    strengths: normalizeStringList(parsed.strengths, 6),
    weaknesses: normalizeStringList(parsed.weaknesses, 6),
    recommendations: normalizeStringList(parsed.recommendations, 6),
    keywordSuggestions: normalizeStringList(parsed.keywordSuggestions, 10),
  };
}

/**
 * Mengembalikan true jika seluruh indikator wajib ATS pada file PDF berstatus hijau.
 * Link portofolio/LinkedIn hanya diwajibkan untuk peran yang memang umum membutuhkan portofolio/kode.
 */
export function areAllAtsSignalsGreen(signals?: CVReviewSignals, roleHint?: string): boolean {
  if (!signals) return false;
  const requiresPortfolioLink = isPortfolioLinkExpected(roleHint);
  return (
    !signals.isLikelyScannedOrEmpty &&
    signals.hasEmail &&
    signals.hasPhone &&
    (!requiresPortfolioLink || signals.hasLinks) &&
    signals.hasQuantifiableMetrics &&
    !signals.hasScrambledStreamOrder
  );
}

/**
 * Menggabungkan sinyal objektif PDF ke hasil AI: jika seluruh sinyal wajib ATS hijau dan konten
 * sudah dinilai kuat (Sangat Baik, ATS Tinggi, >= 85), skor 1 halaman dikalibrasi menjadi 100
 * serta catatan tersisa ditandai sebagai saran optimasi opsional.
 */
export function applySignalsAndCalibration(
  review: CVReviewResult,
  signals: CVReviewSignals,
  targetRole?: string
): CVReviewResult {
  const combinedRoleHint = [targetRole, review.detectedRole].filter(Boolean).join(' ');
  const allGreen = areAllAtsSignalsGreen(signals, combinedRoleHint);
  const strongContent =
    review.score >= 85 &&
    review.atsCompatibility === 'Tinggi' &&
    signals.wordCount >= 180;

  if (allGreen && strongContent) {
    if (signals.pageCount === 1) {
      return {
        ...review,
        score: 100,
        grade: 'Sangat Baik',
        hasOptionalNotesOnly: true,
        detectedSignals: signals,
      };
    }

    if (signals.pageCount === 2) {
      const adjustedScore = review.score >= 92 ? 100 : Math.max(review.score, 92);
      return {
        ...review,
        score: adjustedScore,
        grade: 'Sangat Baik',
        hasOptionalNotesOnly: true,
        detectedSignals: signals,
      };
    }
  }

  return {
    ...review,
    hasOptionalNotesOnly: review.weaknesses.length === 0 || (allGreen && review.score >= 90),
    detectedSignals: signals,
  };
}
