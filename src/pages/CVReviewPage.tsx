import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  AiAuditProgressCard,
  AiButtonProgressContent,
} from '../components/AiProgressLoading';
import AdSenseBanner from '../components/ads/AdSenseBanner';
import ServiceRatingModal from '../components/feedback/ServiceRatingModal';
import { canPromptServiceRating, markServiceRatingPrompted } from '../lib/engagementService';
import { CV_REVIEW_PROGRESS_STEPS } from '../lib/aiProgressSteps';
import { runGuardedAiCvReview } from '../lib/aiCvService';
import {
  AI_QUOTA_UPDATED_EVENT,
  getRemainingAiQuota,
  type AiQuotaInfo,
} from '../lib/aiQuota';
import { extractTextFromPdfFile, type ExtractedPdfCvResult } from '../lib/cvPdfExtractor';
import {
  isPortfolioLinkExpected,
  validatePdfFileSelection,
  type CVReviewResult,
} from '../lib/cvPdfReview';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getScoreTheme(score: number) {
  if (score >= 82) {
    return {
      badgeClass: 'bg-[#E6FAF5] text-[#01B574]',
      glowClass: 'bg-[#01B574]/15',
      gradStart: '#4318FF',
      gradEnd: '#01B574',
    };
  }
  if (score >= 66) {
    return {
      badgeClass: 'bg-[#E9EDF7] text-[#4318FF]',
      glowClass: 'bg-[#4318FF]/15',
      gradStart: '#4318FF',
      gradEnd: '#7551FF',
    };
  }
  if (score >= 45) {
    return {
      badgeClass: 'bg-amber-100 text-amber-800',
      glowClass: 'bg-amber-400/20',
      gradStart: '#F59E0B',
      gradEnd: '#4318FF',
    };
  }
  return {
    badgeClass: 'bg-rose-100 text-rose-800',
    glowClass: 'bg-rose-400/20',
    gradStart: '#E11D48',
    gradEnd: '#F59E0B',
  };
}

function computeSubMetrics(result: CVReviewResult) {
  const sig = result.detectedSignals;
  const base = result.score;

  const atsBase =
    result.atsCompatibility === 'Tinggi'
      ? Math.max(base, 92)
      : result.atsCompatibility === 'Sedang'
        ? Math.min(Math.max(base, 65), 82)
        : Math.min(base, 55);
  const structureScore = clampPct(
    sig?.hasScrambledStreamOrder ? atsBase - 25 : atsBase
  );

  const keywordPenalty = Math.min(20, (result.keywordSuggestions?.length ?? 0) * 2);
  const keywordScore = clampPct(Math.max(base - keywordPenalty * 0.35, base >= 85 ? 92 : base - 4));

  const impactScore = clampPct(
    sig
      ? sig.hasQuantifiableMetrics
        ? Math.max(base - 2, 86)
        : Math.min(base, 68)
      : base
  );

  let formatScore = base;
  if (sig) {
    formatScore = 70;
    if (sig.hasEmail) formatScore += 10;
    if (sig.hasPhone) formatScore += 10;
    if (sig.pageCount >= 1 && sig.pageCount <= 2) formatScore += 5;
    if (!sig.hasScrambledStreamOrder) formatScore += 5;
  }

  return [
    { label: 'Struktur & Parsing ATS', value: structureScore, highlight: structureScore >= 90 },
    { label: 'Relevansi Kata Kunci', value: keywordScore, highlight: keywordScore >= 90 },
    { label: 'Dampak & Metrik Angka', value: impactScore, highlight: impactScore >= 90 },
    { label: 'Keterbacaan & Format', value: clampPct(formatScore), highlight: formatScore >= 90 },
  ];
}

export default function CVReviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [quotaInfo, setQuotaInfo] = useState<AiQuotaInfo | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<ExtractedPdfCvResult | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [reviewResult, setReviewResult] = useState<CVReviewResult | null>(null);
  const [ratingModalOpen, setRatingModalOpen] = useState<boolean>(false);
  const [copiedKeyword, setCopiedKeyword] = useState<string | null>(null);

  const handleCopyKeyword = (kw: string) => {
    navigator.clipboard?.writeText(kw).then(() => {
      setCopiedKeyword(kw);
      window.setTimeout(() => {
        setCopiedKeyword((prev) => (prev === kw ? null : prev));
      }, 1200);
    }).catch(() => {});
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    void getRemainingAiQuota(true).then((info) => {
      if (!cancelled) {
        setQuotaInfo(info);
      }
    });

    const handleQuotaEvent = (ev: Event) => {
      const custom = ev as CustomEvent<AiQuotaInfo>;
      if (custom.detail) {
        setQuotaInfo(custom.detail);
      } else {
        void getRemainingAiQuota(true).then((info) => {
          if (!cancelled) setQuotaInfo(info);
        });
      }
    };

    window.addEventListener(AI_QUOTA_UPDATED_EVENT, handleQuotaEvent);
    return () => {
      cancelled = true;
      window.removeEventListener(AI_QUOTA_UPDATED_EVENT, handleQuotaEvent);
    };
  }, [user]);

  const goToLogin = () => {
    navigate('/login', { state: { from: '/cek-cv' } });
  };

  const handleReset = () => {
    setSelectedFile(null);
    setExtractedData(null);
    setExtractError(null);
    setReviewResult(null);
    setShowRawText(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processSelectedFile = async (file: File) => {
    const validation = validatePdfFileSelection({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.valid) {
      setExtractError(validation.error || 'File PDF tidak valid.');
      setSelectedFile(null);
      setExtractedData(null);
      setReviewResult(null);
      return;
    }

    setSelectedFile(file);
    setExtractError(null);
    setExtractedData(null);
    setReviewResult(null);
    setShowRawText(false);
    setIsExtracting(true);

    try {
      const extracted = await extractTextFromPdfFile(file);
      setExtractedData(extracted);
      if (extracted.signals.isLikelyScannedOrEmpty) {
        setExtractError(
          'Teks di dalam PDF ini hampir kosong (kemungkinan berupa gambar/hasil scan). Mesin ATS tidak dapat membaca teks di dalam gambar.'
        );
      }
    } catch (err) {
      setExtractError(
        err instanceof Error
          ? err.message
          : 'Gagal membaca file PDF. Pastikan file tidak terenkripsi password atau rusak.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processSelectedFile(file);
    }
  };

  const handleAnalyzeClick = async () => {
    if (!extractedData || extractedData.signals.isLikelyScannedOrEmpty || isAnalyzing) {
      return;
    }

    if (!user) {
      goToLogin();
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await runGuardedAiCvReview({
        cvText: extractedData.text,
        targetRole,
        fileName: selectedFile?.name,
        signals: extractedData.signals,
        isLoggedIn: Boolean(user),
        userId: user?.id ?? null,
        onRequireLogin: goToLogin,
      });

      if (response) {
        setReviewResult(response.review);
        setQuotaInfo(response.quota);
        if (canPromptServiceRating('cek_cv')) {
          markServiceRatingPrompted('cek_cv');
          setRatingModalOpen(true);
        }
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const quota = user ? quotaInfo : null;
  const remainingCredits = quota ? quota.remaining : null;
  const isQuotaExhausted = remainingCredits !== null && remainingCredits <= 0;
  const canAnalyze =
    Boolean(extractedData) &&
    !extractedData?.signals.isLikelyScannedOrEmpty &&
    !isExtracting &&
    !isAnalyzing &&
    !isQuotaExhausted;

  const scoreTheme = getScoreTheme(reviewResult?.score ?? 0);
  const subMetrics = reviewResult ? computeSubMetrics(reviewResult) : [];
  const linkRecommendedForRole = isPortfolioLinkExpected(
    [targetRole, reviewResult?.detectedRole].filter(Boolean).join(' ')
  );

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-[#F4F7FE] text-[#1B2559] pb-16">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-6 sm:pt-8">
        {/* Hero Header Card with Horizon Organic Radius & Decorative Micro-Graphics */}
        <section className="bg-white rounded-[28px] p-7 sm:p-8 md:p-10 shadow-[0px_20px_45px_rgba(112,144,176,0.12)] mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative overflow-hidden">
          {/* Subtle ambient light blooms */}
          <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#4318FF]/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 right-1/3 w-64 h-64 rounded-full bg-[#01B574]/10 blur-3xl pointer-events-none" />

          {/* Left Info Column */}
          <div className="flex flex-col relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E9EDF7] text-[#4318FF] text-[11px] tracking-wider uppercase mb-3.5 w-fit font-bold shadow-2xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI CV ATS Reviewer</span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] md:text-[36px] font-extrabold tracking-tight text-[#1B2559] leading-[1.2] mb-3">
              Cek Kualitas CV PDF Lama Anda dengan AI
            </h1>
            <p className="text-[#707EAE] text-[14px] sm:text-[15px] leading-relaxed">
              Unggah file CV PDF yang sudah Anda miliki untuk mengukur skor kesiapan ATS, mengecek keterbacaan teks, dan memperoleh rangkuman perbaikan terstruktur dalam hitungan detik.
            </p>
          </div>

          {/* Right side: AI Credit Gauge Card & Layered Scan Document Micro-Graphic */}
          <div className="flex flex-col sm:flex-row items-center gap-5 relative z-10 lg:shrink-0">
            {/* Sleek AI Scan Document Illustration */}
            <div className="relative w-28 h-28 hidden xl:flex items-center justify-center shrink-0" aria-hidden="true">
              <div className="absolute inset-0 bg-gradient-to-tr from-[#4318FF]/15 to-[#01B574]/20 rounded-2xl blur-lg" />
              <div className="relative w-24 h-28 bg-white/95 rounded-[18px] border border-[#E9EDF7] p-2.5 shadow-[0_12px_28px_rgba(67,24,255,0.14)] flex flex-col justify-between">
                <div className="w-full h-1 bg-gradient-to-r from-transparent via-[#4318FF] to-transparent rounded-full shadow-[0_0_8px_#4318FF] animate-pulse" />
                <div className="space-y-1.5 my-1">
                  <div className="w-8 h-1.5 bg-[#4318FF] rounded-full" />
                  <div className="w-16 h-1 bg-[#E9EDF7] rounded-full" />
                  <div className="w-14 h-1 bg-[#E9EDF7] rounded-full" />
                  <div className="w-12 h-1 bg-[#E9EDF7] rounded-full" />
                </div>
                <div className="self-end w-6 h-6 rounded-full bg-[#E6FAF5] text-[#01B574] flex items-center justify-center shadow-2xs">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
              </div>
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center text-[11px] shadow-sm animate-bounce">
                ✦
              </div>
              <div className="absolute bottom-1 -left-2 w-4 h-4 rounded-full bg-[#E6FAF5] text-[#01B574] flex items-center justify-center text-[9px] shadow-sm">
                ✦
              </div>
            </div>

            {/* AI Credit Gauge / Info Card */}
            <div className="bg-[#F8F9FE] rounded-[22px] p-5 w-full sm:w-[295px] shrink-0 flex flex-col border border-white/80 shadow-[0px_8px_20px_rgba(112,144,176,0.06)]">
              {user ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#E9EDF7] flex items-center justify-center text-[#4318FF]">
                        <Zap className="w-4 h-4" />
                      </div>
                      <span className="text-[13px] text-[#707EAE] font-semibold">Kredit AI Hari Ini</span>
                    </div>
                    <span className="text-[14px] font-extrabold text-[#4318FF] ml-auto">
                      {quota ? `Sisa ${quota.remaining}/${quota.max}` : 'Memuat...'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#E9EDF7] rounded-full overflow-hidden my-3">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isQuotaExhausted
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-[#4318FF] to-[#7551FF] shadow-[0_2px_8px_rgba(67,24,255,0.4)]'
                      }`}
                      style={{
                        width:
                          quota && quota.max > 0
                            ? `${Math.min(100, (quota.remaining / quota.max) * 100)}%`
                            : '0%',
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-[#A3AED0] leading-snug">
                    1x analisis CV = 1 kredit AI akun Anda • Reset otomatis setiap{' '}
                    <strong className="text-[#707EAE]">00:00 WIB</strong>.
                  </span>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B2559] mb-1.5">
                    <div className="w-7 h-7 rounded-full bg-[#E9EDF7] flex items-center justify-center text-[#4318FF]">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <span>Cek ATS Lintas Profesi</span>
                  </div>
                  <p className="text-xs text-[#707EAE] leading-relaxed">
                    Mendukung CV bahasa Indonesia maupun internasional untuk berbagai bidang profesi. Teks PDF diekstrak langsung di browser tanpa menyimpan file Anda.
                  </p>
                </>
              )}
            </div>
          </div>
        </section>

        {/* 2-Column Asymmetric Workspace */}
        <div className="grid grid-cols-12 gap-8 items-start">
          {/* Left Column (4 cols) */}
          <aside className="col-span-12 lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-6">
            <div className="bg-white rounded-[28px] p-6 md:p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)] flex flex-col gap-5">
              {/* Card Header with Duotone 44px Squircle */}
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-[14px] bg-[#E9EDF7] flex items-center justify-center text-[#4318FF] shrink-0 shadow-2xs">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z"
                        fill="#868CFF"
                        fillOpacity="0.35"
                      />
                      <path d="M14 2V8H20L14 2Z" fill="#4318FF" />
                      <path
                        d="M12 18V12M12 12L9.5 14.5M12 12L14.5 14.5"
                        stroke="#4318FF"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                    </svg>
                  </div>
                  <h2 className="text-[16px] text-[#1B2559] font-bold">1. Unggah File CV (PDF)</h2>
                </div>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 text-[12px] text-[#4318FF] font-bold hover:underline cursor-pointer transition-all"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ganti File
                  </button>
                )}
              </div>

              {/* PDF Dropzone with radar rings & micro-accents */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`relative overflow-hidden rounded-[22px] border-2 border-dashed p-6 text-center flex flex-col items-center gap-2 cursor-pointer transition-all group shadow-sm ${
                  isDragging
                    ? 'border-[#4318FF] bg-[#4318FF]/5 scale-[1.01]'
                    : selectedFile && extractedData
                      ? 'border-[#4318FF]/30 bg-[#F8F9FE] hover:border-[#4318FF]/60 hover:bg-[#F4F7FE]'
                      : 'border-[#4318FF]/25 bg-[#F8F9FE] hover:border-[#4318FF]/60 hover:bg-[#F4F7FE]'
                }`}
              >
                {/* Concentric soft-lavender radar scan rings */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40" aria-hidden="true">
                  <div className="w-32 h-32 rounded-full border border-[#4318FF]/15" />
                  <div className="absolute w-44 h-44 rounded-full border border-[#4318FF]/10" />
                </div>

                {/* Dot-matrix micro-accents in corners */}
                <div className="absolute top-2.5 left-2.5 text-[#A3AED0]/40 text-[9px] tracking-widest leading-3 select-none" aria-hidden="true">
                  ••••<br />••••
                </div>
                <div className="absolute bottom-2.5 right-2.5 text-[#A3AED0]/40 text-[9px] tracking-widest leading-3 select-none" aria-hidden="true">
                  ••••<br />••••
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileInputChange}
                  className="hidden"
                  aria-label="Pilih file CV PDF"
                />

                {isExtracting ? (
                  <div className="py-3 flex flex-col items-center relative z-10">
                    <Loader2 className="w-8 h-8 animate-spin text-[#4318FF] mb-2.5" />
                    <p className="text-sm font-bold text-[#1B2559]">
                      Membaca teks dari file PDF...
                    </p>
                    <p className="text-xs text-[#707EAE] mt-1">
                      Diekstrak langsung di browser Anda (file tidak disimpan ke server).
                    </p>
                  </div>
                ) : selectedFile && extractedData ? (
                  <>
                    <div className="relative w-14 h-14 rounded-[18px] bg-white text-[#4318FF] flex items-center justify-center shadow-[0_8px_18px_rgba(67,24,255,0.12)] mb-1 group-hover:scale-105 transition-transform z-10">
                      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          d="M14 2H6C4.89543 2 4 2.89543 4 4V20C4 21.1046 4.89543 22 6 22H18C19.1046 22 20 21.1046 20 20V8L14 2Z"
                          fill="#E9EDF7"
                        />
                        <path d="M14 2V8H20L14 2Z" fill="#4318FF" />
                        <path
                          d="M8.5 13H15.5M8.5 16H13"
                          stroke="#4318FF"
                          strokeLinecap="round"
                          strokeWidth="1.8"
                        />
                      </svg>
                      <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#01B574] text-white flex items-center justify-center shadow-sm">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </div>
                    <span className="text-[15px] font-bold text-[#1B2559] truncate max-w-[240px] relative z-10">
                      {selectedFile.name}
                    </span>
                    <span className="text-[12px] text-[#707EAE] relative z-10">
                      {user ? (
                        <>
                          {formatFileSize(selectedFile.size)} • {extractedData.totalPageCount}{' '}
                          halaman • <strong>{extractedData.signals.wordCount} kata</strong> terbaca
                        </>
                      ) : (
                        `${formatFileSize(selectedFile.size)} • File PDF siap dianalisis`
                      )}
                    </span>
                    <span className="text-[13px] text-[#4318FF] font-bold mt-1 group-hover:underline relative z-10">
                      Klik untuk mengganti file PDF
                    </span>
                  </>
                ) : (
                  <div className="py-2 flex flex-col items-center relative z-10">
                    <div className="w-14 h-14 rounded-[18px] bg-white text-[#4318FF] flex items-center justify-center mb-3 shadow-[0_8px_18px_rgba(67,24,255,0.12)] group-hover:scale-105 transition-transform">
                      <UploadCloud className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-[#1B2559]">
                      Klik atau tarik file CV PDF ke sini
                    </p>
                    <p className="text-xs text-[#707EAE] mt-1">
                      Format .pdf • Maksimal 5 MB • Privasi terjaga
                    </p>
                  </div>
                )}
              </div>

              {/* Extract Warning / Error */}
              {extractError && (
                <div className="rounded-[18px] bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-rose-900">PDF Tidak Dapat Dianalisis</p>
                    <p className="mt-0.5">{extractError}</p>
                  </div>
                </div>
              )}

              {/* Collapsible Extracted Text Inspector (Hanya tampil setelah login) */}
              {user && extractedData && !extractedData.signals.isLikelyScannedOrEmpty && (
                <div className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setShowRawText((prev) => !prev)}
                    className="rounded-[18px] bg-[#F8F9FE] px-4 py-3.5 flex items-center justify-between text-[13px] text-[#1B2559] font-bold cursor-pointer hover:bg-[#E9EDF7]/60 transition-colors border border-transparent hover:border-[#4318FF]/15"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center">
                        <FileText className="w-3.5 h-3.5" />
                      </div>
                      <span>Lihat Teks yang Terbaca Mesin ATS</span>
                    </div>
                    {showRawText ? (
                      <ChevronUp className="w-4 h-4 text-[#707EAE]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#707EAE]" />
                    )}
                  </button>
                  {showRawText && (
                    <div className="mt-2 p-4 bg-[#F8F9FE] rounded-[18px] text-[12px] text-[#2B3674] overflow-y-auto max-h-48 leading-relaxed select-text border border-[#E9EDF7]">
                      <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                        {extractedData.text}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* Target Role Input */}
              <div className="flex flex-col gap-2">
                <label className="text-[13px] font-bold text-[#1B2559]" htmlFor="target-role-input">
                  Target Posisi yang Dilamar <span className="font-normal text-[#707EAE]">(Opsional)</span>
                </label>
                <input
                  id="target-role-input"
                  type="text"
                  maxLength={120}
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="Misal: Fullstack Developer, HRD, Staff Accounting"
                  className="w-full px-4 py-3 rounded-[18px] bg-[#F8F9FE] text-[14px] font-semibold text-[#1B2559] outline-none focus:bg-white focus:ring-2 focus:ring-[#4318FF]/20 border border-[#E9EDF7] placeholder:text-[#A3AED0] transition-all"
                />
              </div>

              {/* Quota Exhausted Notice */}
              {isQuotaExhausted && (
                <div className="rounded-[18px] bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Kredit AI harian Anda ({quota?.count}/{quota?.max}) sudah habis hari ini. Kuota akan terisi ulang otomatis pukul <strong>00:00 WIB</strong>.
                  </span>
                </div>
              )}

              {/* Primary CTA Button with Horizon rounded pill styling */}
              <button
                type="button"
                onClick={() => void handleAnalyzeClick()}
                disabled={!canAnalyze}
                className="w-full py-4 px-6 rounded-full bg-[#4318FF] text-white text-[14px] font-bold shadow-[0px_12px_24px_rgba(67,24,255,0.3)] hover:bg-[#3600e1] hover:shadow-[0px_16px_32px_rgba(67,24,255,0.38)] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
              >
                {isAnalyzing ? (
                  <AiButtonProgressContent
                    active={isAnalyzing}
                    steps={CV_REVIEW_PROGRESS_STEPS}
                  />
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    <span>
                      {user ? 'Analisis Kualitas CV (1 Kredit AI)' : 'Analisis Kualitas CV dengan AI'}
                    </span>
                  </>
                )}
              </button>

              {/* Privacy Notice Box with mint tint & shield badge */}
              <div className="rounded-[18px] bg-[#E6FAF5]/90 border border-[#01B574]/20 p-4 flex items-start gap-3 text-left">
                <div className="w-7 h-7 rounded-full bg-[#01B574]/15 text-[#01B574] flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <p className="text-[12px] leading-relaxed text-[#01B574] font-semibold">
                  File PDF diproses di browser untuk mengekstrak teksnya saja dan tidak disimpan ke database kami. Hanya teks bersih yang dikirim ke AI untuk dianalisis.
                </p>
              </div>
            </div>
          </aside>

          {/* Right Column (8 cols) */}
          <section className="col-span-12 lg:col-span-8 flex flex-col gap-6">
            {isAnalyzing ? (
              <AiAuditProgressCard active={isAnalyzing} steps={CV_REVIEW_PROGRESS_STEPS} />
            ) : user && reviewResult ? (
              <>
                {/* Card 1 — Multi-Metric Horizon Data Visualization Score Widget */}
                <div className="bg-white rounded-[28px] p-7 md:p-8 shadow-[0px_20px_45px_rgba(112,144,176,0.12)]">
                  <div className="flex flex-col md:flex-row items-center md:items-start gap-7">
                    {/* Left: Multi-Layered Glowing Radial Gauge */}
                    <div className="relative w-[96px] h-[96px] shrink-0 flex items-center justify-center">
                      <div className={`absolute inset-0 rounded-full blur-md ${scoreTheme.glowClass}`} />
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                        <path
                          className="text-[#E9EDF7]"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3.5"
                        />
                        <defs>
                          <linearGradient id="scoreGrad" x1="0%" x2="100%" y1="0%" y2="100%">
                            <stop offset="0%" stopColor={scoreTheme.gradStart} />
                            <stop offset="100%" stopColor={scoreTheme.gradEnd} />
                          </linearGradient>
                        </defs>
                        <path
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="url(#scoreGrad)"
                          strokeDasharray={`${clampPct(reviewResult.score)}, 100`}
                          strokeLinecap="round"
                          strokeWidth="3.6"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-[28px] font-extrabold text-[#1B2559] leading-none">
                          {reviewResult.score}
                        </span>
                        <span className="text-[11px] text-[#A3AED0] font-bold leading-tight mt-0.5">
                          / 100
                        </span>
                      </div>
                    </div>

                    {/* Right: Header row & 4-Bar Horizontal Mini Breakdown Chart */}
                    <div className="flex-1 w-full flex flex-col">
                      <div className="flex flex-wrap items-center gap-2.5 mb-2">
                        <span
                          className={`rounded-full px-3.5 py-1 text-[12px] font-bold flex items-center gap-1.5 shadow-2xs ${scoreTheme.badgeClass}`}
                        >
                          <Award className="w-3.5 h-3.5" />
                          {reviewResult.grade}
                        </span>
                        <span className="rounded-full px-3.5 py-1 bg-[#E9EDF7] text-[#4318FF] text-[12px] font-bold">
                          Keterbacaan ATS: {reviewResult.atsCompatibility}
                        </span>
                      </div>

                      <h2 className="text-[20px] font-extrabold text-[#1B2559] mb-4">
                        Profil Terdeteksi: {reviewResult.detectedRole}
                      </h2>

                      {/* 4-bar horizontal mini breakdown chart */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5 bg-[#F8F9FE] p-4 rounded-[20px] border border-[#E9EDF7]">
                        {subMetrics.map((metric) => (
                          <div key={metric.label}>
                            <div className="flex justify-between items-center text-[11px] font-bold text-[#707EAE] mb-1">
                              <span>{metric.label}</span>
                              <span className={metric.highlight ? 'text-[#01B574]' : 'text-[#4318FF]'}>
                                {metric.value}%
                              </span>
                            </div>
                            <div className="h-2 w-full bg-[#E9EDF7] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#4318FF] to-[#01B574] rounded-full transition-all duration-500"
                                style={{ width: `${metric.value}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Objective PDF Signals */}
                  {reviewResult.detectedSignals && (
                    <>
                      <div className="w-full h-px bg-[#F4F7FE] my-5" />
                      <div className="flex flex-wrap gap-2">
                        <span className="bg-[#F8F9FE] text-[#1B2559] text-[12px] font-semibold px-3.5 py-1.5 rounded-full border border-[#E9EDF7]">
                          {reviewResult.detectedSignals.pageCount} Halaman
                        </span>
                        <span className="bg-[#F8F9FE] text-[#1B2559] text-[12px] font-semibold px-3.5 py-1.5 rounded-full border border-[#E9EDF7]">
                          {reviewResult.detectedSignals.wordCount} Kata
                        </span>
                        <SignalChip label="Email" ok={reviewResult.detectedSignals.hasEmail} />
                        <SignalChip label="Telepon/WA" ok={reviewResult.detectedSignals.hasPhone} />
                        {reviewResult.detectedSignals.hasLinks ? (
                          <SignalChip label="Link Profil/Portofolio" ok />
                        ) : linkRecommendedForRole ? (
                          <SignalChip label="Link/Portofolio Disarankan" ok={false} />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8F9FE] border border-[#E9EDF7] text-[12px] font-semibold text-[#707EAE]">
                            <Info className="w-3.5 h-3.5 text-[#4318FF]" />
                            Link/LinkedIn (Opsional)
                          </span>
                        )}
                        <SignalChip
                          label="Angka Pencapaian"
                          ok={reviewResult.detectedSignals.hasQuantifiableMetrics}
                        />
                        <SignalChip
                          label={
                            reviewResult.detectedSignals.hasScrambledStreamOrder
                              ? 'Alur Stream PDF Acak (Textbox)'
                              : 'Alur Stream PDF Linear'
                          }
                          ok={!reviewResult.detectedSignals.hasScrambledStreamOrder}
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* Card 2 — Rangkuman Analisis AI (with AI Sparkle Constellation Watermark) */}
                <div className="bg-white rounded-[28px] p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)] relative overflow-hidden">
                  <div className="absolute -top-3 -right-3 w-40 h-40 pointer-events-none opacity-10" aria-hidden="true">
                    <svg className="w-full h-full text-[#4318FF]" fill="none" viewBox="0 0 100 100">
                      <circle cx="20" cy="20" fill="currentColor" r="3" />
                      <circle cx="65" cy="18" fill="currentColor" r="4" />
                      <circle cx="85" cy="55" fill="currentColor" r="3" />
                      <circle cx="45" cy="65" fill="currentColor" r="4" />
                      <circle cx="75" cy="85" fill="currentColor" r="2.5" />
                      <line stroke="currentColor" strokeDasharray="3 3" strokeWidth="1.2" x1="20" x2="65" y1="20" y2="18" />
                      <line stroke="currentColor" strokeWidth="1.2" x1="65" x2="85" y1="18" y2="55" />
                      <line stroke="currentColor" strokeDasharray="2 2" strokeWidth="1.2" x1="85" x2="45" y1="55" y2="65" />
                      <line stroke="currentColor" strokeWidth="1.2" x1="45" x2="75" y1="65" y2="85" />
                      <polygon fill="currentColor" fillOpacity="0.1" points="65,18 85,55 45,65" />
                    </svg>
                  </div>

                  <div className="flex items-center gap-3.5 mb-3.5 relative z-10">
                    <div className="w-11 h-11 rounded-[14px] bg-[#E9EDF7] flex items-center justify-center text-[#4318FF] shrink-0 shadow-2xs">
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <rect fill="#868CFF" fillOpacity="0.35" height="15" rx="3" width="18" x="3" y="4" />
                        <rect fill="#4318FF" height="7" rx="1.5" width="10" x="7" y="8" />
                        <circle cx="9" cy="11.5" fill="#FFFFFF" r="1" />
                        <circle cx="15" cy="11.5" fill="#FFFFFF" r="1" />
                        <path d="M12 2V4M7 21L8 19M17 21L16 19" stroke="#4318FF" strokeLinecap="round" strokeWidth="2" />
                      </svg>
                    </div>
                    <h3 className="text-[18px] text-[#1B2559] font-bold">Rangkuman Analisis AI</h3>
                  </div>
                  <p className="text-[14px] text-[#2B3674] leading-relaxed relative z-10">
                    {reviewResult.executiveSummary}
                  </p>
                </div>

                {/* Card 3 — 2-Column Strengths & Optimization Split */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Left: Strengths */}
                  <div className="bg-white rounded-[24px] p-6 md:p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-11 h-11 rounded-[14px] bg-[#E6FAF5] text-[#01B574] flex items-center justify-center shrink-0 shadow-2xs">
                          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="12" cy="12" fill="#68D391" fillOpacity="0.3" r="10" />
                            <path d="M7.5 12L10.5 15L16.5 9" stroke="#01B574" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" />
                          </svg>
                        </div>
                        <h3 className="text-[16px] text-[#1B2559] font-bold">Kelebihan CV</h3>
                      </div>
                      <ul className="flex flex-col gap-3 text-[13px] text-[#2B3674] leading-relaxed">
                        {reviewResult.strengths.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="w-2 h-2 rounded-full bg-[#01B574] mt-2 shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Right: Optimization Notes / Weaknesses */}
                  <div className="bg-white rounded-[24px] p-6 md:p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)] flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-3.5">
                        <div
                          className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 shadow-2xs ${
                            reviewResult.hasOptionalNotesOnly
                              ? 'bg-[#E9EDF7] text-[#4318FF]'
                              : 'bg-amber-50 text-amber-600'
                          }`}
                        >
                          {reviewResult.hasOptionalNotesOnly ? (
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                              <circle cx="12" cy="12" fill="#868CFF" fillOpacity="0.3" r="10" />
                              <circle cx="12" cy="8" fill="#4318FF" r="1.2" />
                              <path d="M12 11V16" stroke="#4318FF" strokeLinecap="round" strokeWidth="2" />
                            </svg>
                          ) : (
                            <AlertTriangle className="w-5 h-5" />
                          )}
                        </div>
                        <h3 className="text-[16px] text-[#1B2559] font-bold">
                          {reviewResult.hasOptionalNotesOnly
                            ? 'Catatan Optimasi (Opsional)'
                            : 'Kekurangan & Masalah ATS'}
                        </h3>
                      </div>

                      <p
                        className={`text-[13px] leading-relaxed mb-4 ${
                          reviewResult.hasOptionalNotesOnly ? 'text-[#707EAE]' : 'text-amber-800/90'
                        }`}
                      >
                        {reviewResult.hasOptionalNotesOnly
                          ? 'Seluruh indikator utama ATS sudah hijau dan CV dinilai sangat baik. Poin berikut hanya catatan polesan opsional dari AI.'
                          : 'Fokus benahi poin di bawah yang relevan dengan target pekerjaan Anda agar peluang lolos screening ATS lebih tinggi.'}
                      </p>

                      {reviewResult.weaknesses.length > 0 && (
                        <ul className="flex flex-col gap-3 text-[13px] text-[#2B3674] leading-relaxed">
                          {reviewResult.weaknesses.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span
                                className={`w-2 h-2 rounded-full mt-2 shrink-0 ${
                                  reviewResult.hasOptionalNotesOnly ? 'bg-[#4318FF]' : 'bg-amber-500'
                                }`}
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {reviewResult.weaknesses.length === 0 && (
                      <div className="rounded-[18px] bg-[#E6FAF5]/90 border border-[#01B574]/20 p-4 text-[#01B574] text-[13px] font-bold leading-snug flex items-center gap-3">
                        <CheckCheck className="w-5 h-5 shrink-0" />
                        <span>Tidak ditemukan masalah ATS atau kekurangan penting. CV Anda siap digunakan melamar.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card 4 — Saran Optimasi Tambahan / Prioritas */}
                {reviewResult.recommendations.length > 0 && (
                  <div className="bg-white rounded-[28px] p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)]">
                    <div className="flex items-center gap-3.5 mb-5">
                      <div className="w-11 h-11 rounded-[14px] bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center shrink-0 shadow-2xs">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
                            fill="#868CFF"
                            fillOpacity="0.35"
                          />
                          <path
                            d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"
                            stroke="#4318FF"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </div>
                      <h3 className="text-[18px] text-[#1B2559] font-bold">
                        {reviewResult.hasOptionalNotesOnly
                          ? 'Saran Optimasi Tambahan (Opsional)'
                          : 'Saran Perbaikan Prioritas'}
                      </h3>
                    </div>
                    <div className="flex flex-col gap-3.5">
                      {reviewResult.recommendations.map((rec, idx) => (
                        <div
                          key={idx}
                          className="rounded-[20px] bg-[#F8F9FE] p-4 flex items-start gap-4 border border-[#E9EDF7]/70"
                        >
                          <div className="w-7 h-7 rounded-full bg-[#4318FF] text-white flex items-center justify-center text-[12px] font-bold shrink-0 shadow-sm mt-0.5">
                            {idx + 1}
                          </div>
                          <p className="text-[13px] text-[#2B3674] leading-relaxed font-medium">
                            {rec}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Card 5 — Kata Kunci yang Disarankan untuk Diperkuat */}
                {reviewResult.keywordSuggestions.length > 0 && (
                  <div className="bg-white rounded-[28px] p-7 shadow-[0px_20px_45px_rgba(112,144,176,0.12)]">
                    <div className="flex items-center gap-3.5 mb-5">
                      <div className="w-11 h-11 rounded-[14px] bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center shrink-0 shadow-2xs">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"
                            fill="#868CFF"
                            fillOpacity="0.35"
                          />
                          <path
                            d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"
                            stroke="#4318FF"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                          />
                          <circle cx="7" cy="7" fill="#4318FF" r="1.5" />
                        </svg>
                      </div>
                      <h3 className="text-[18px] text-[#1B2559] font-bold">
                        Kata Kunci yang Disarankan untuk Diperkuat
                      </h3>
                      <span className="text-[12px] text-[#707EAE] ml-auto hidden sm:block">
                        Klik untuk menyalin kata kunci ke clipboard
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      {reviewResult.keywordSuggestions.map((kw, idx) => {
                        const isCopied = copiedKeyword === kw;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleCopyKeyword(kw)}
                            className={`text-[13px] font-bold px-4 py-2 rounded-full cursor-pointer transition-all active:scale-95 shadow-2xs ${
                              isCopied
                                ? 'bg-[#01B574] text-white'
                                : 'bg-[#E9EDF7] hover:bg-[#4318FF] hover:text-white text-[#4318FF]'
                            }`}
                          >
                            {isCopied ? '✓ Tersalin!' : `+ ${kw}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Card 6 — Bottom Horizon Gradient CTA Banner with Glassmorphism Template Preview */}
                <div className="rounded-[28px] bg-gradient-to-r from-[#4318FF] via-[#5229FF] to-[#7551FF] p-7 md:p-9 text-white relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0px_20px_45px_rgba(67,24,255,0.32)]">
                  <div className="opacity-15 pointer-events-none absolute -right-16 -bottom-16 w-72 h-72 rounded-full border-[22px] border-white" />
                  <div className="opacity-10 pointer-events-none absolute -left-10 -top-10 w-48 h-48 rounded-full border-[16px] border-white" />

                  <div className="flex flex-col relative z-10 text-center md:text-left max-w-md">
                    <h3 className="text-[22px] font-extrabold text-white leading-snug mb-2">
                      Ingin merapikan ulang ke format CV ATS 100% presisi?
                    </h3>
                    <p className="text-[14px] text-white/80 leading-relaxed">
                      Gunakan CV ATS Builder kami dengan live PDF preview A4/Letter/F4.
                    </p>
                  </div>

                  {/* Center: Floating Glassmorphism CV Template Preview Illustration */}
                  <div className="relative hidden lg:flex items-center justify-center shrink-0 z-10 -rotate-3 hover:rotate-0 transition-transform duration-300" aria-hidden="true">
                    <div className="w-24 h-32 rounded-[16px] bg-white/15 backdrop-blur-md border border-white/30 p-2.5 shadow-xl flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <div className="w-10 h-1.5 bg-white/90 rounded-full" />
                        <div className="w-16 h-1 bg-white/50 rounded-full" />
                        <div className="w-14 h-1 bg-white/50 rounded-full" />
                        <div className="w-12 h-1 bg-white/50 rounded-full" />
                      </div>
                      <div className="self-end px-2 py-0.5 rounded-full bg-[#01B574] text-white text-[9px] font-bold flex items-center gap-0.5 shadow-sm">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                        ATS
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/builder"
                    className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-white text-[#4318FF] text-[14px] font-extrabold shadow-[0px_10px_20px_rgba(0,0,0,0.12)] hover:bg-[#F4F7FE] hover:shadow-[0px_14px_28px_rgba(0,0,0,0.16)] transition-all shrink-0 whitespace-nowrap relative z-10 cursor-pointer active:scale-95"
                  >
                    Buka CV ATS Builder
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </>
            ) : (
              /* Placeholder Preview Card Before Analysis */
              <div className="bg-white rounded-[28px] p-7 md:p-8 shadow-[0px_20px_45px_rgba(112,144,176,0.12)]">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E9EDF7] text-[#4318FF] text-[11px] uppercase tracking-wider font-bold mb-4">
                  <Info className="w-3.5 h-3.5" />
                  <span>Apa saja yang akan dirangkum AI?</span>
                </div>
                <h3 className="text-[20px] sm:text-[22px] font-extrabold text-[#1B2559]">
                  Hasil Audit &amp; Rangkuman CV Anda Akan Tampil di Sini
                </h3>
                <p className="text-[14px] text-[#707EAE] mt-2 leading-relaxed">
                  Setelah mengunggah file PDF dan menekan tombol analisis, AI akan mengevaluasi CV Anda berdasarkan standar rekrutmen ATS modern:
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      title: 'Skor Kualitas & Kesiapan ATS',
                      desc: 'Nilai objektif 0–100 beserta indikator keterbacaan teks PDF, halaman, kontak, dan pencapaian terukur.',
                    },
                    {
                      title: 'Rangkuman Profil Singkat',
                      desc: 'Ringkasan 3–4 kalimat tentang kesan pertama yang ditangkap rekruter dari CV Anda.',
                    },
                    {
                      title: 'Kelebihan & Masalah Utama',
                      desc: 'Membedah poin yang sudah kuat serta kesalahan umum yang sering membuat CV gagal lolos screening.',
                    },
                    {
                      title: 'Saran Perbaikan & Kata Kunci',
                      desc: 'Daftar langkah perbaikan konkret dan kata kunci industri sesuai target posisi yang dilamar.',
                    },
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="rounded-[20px] bg-[#F8F9FE] border border-[#E9EDF7] p-5"
                    >
                      <p className="text-[14px] font-bold text-[#1B2559]">{card.title}</p>
                      <p className="text-[12px] text-[#707EAE] mt-1.5 leading-relaxed">{card.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <AdSenseBanner placement="cek_cv" />
          </section>
        </div>
      </div>

      <ServiceRatingModal
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        serviceKey="cek_cv"
        actionLabel={targetRole ? `Audit CV (${targetRole})` : 'Audit Kualitas CV PDF'}
      />
    </div>
  );
}

function SignalChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold ${
        ok ? 'bg-[#E6FAF5] text-[#01B574]' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
      {label}
    </span>
  );
}
