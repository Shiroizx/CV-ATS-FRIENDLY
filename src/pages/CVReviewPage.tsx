import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileSearch,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  UploadCloud,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  AiAuditProgressCard,
  AiButtonProgressContent,
} from '../components/AiProgressLoading';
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

function getScoreTheme(score: number) {
  if (score >= 82) {
    return {
      ringClass: 'border-emerald-500 text-emerald-700 bg-emerald-50',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      barClass: 'bg-emerald-500',
    };
  }
  if (score >= 66) {
    return {
      ringClass: 'border-[#4318FF] text-[#4318FF] bg-[#4318FF]/5',
      badgeClass: 'bg-indigo-50 text-[#4318FF] border-indigo-200',
      barClass: 'bg-[#4318FF]',
    };
  }
  if (score >= 45) {
    return {
      ringClass: 'border-amber-500 text-amber-700 bg-amber-50',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      barClass: 'bg-amber-500',
    };
  }
  return {
    ringClass: 'border-rose-500 text-rose-700 bg-rose-50',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
    barClass: 'bg-rose-500',
  };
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

  useEffect(() => {
    document.title = 'Cek Kualitas CV PDF dengan AI - FreeBuild CV';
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
  const linkRecommendedForRole = isPortfolioLinkExpected(
    [targetRole, reviewResult?.detectedRole].filter(Boolean).join(' ')
  );

  return (
    <div className="min-h-[calc(100dvh-64px)] bg-[#F4F7FE] text-[#1B2559] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9">
        {/* Hero Header Card */}
        <section className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6 sm:p-8 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4318FF]/10 text-[#4318FF] text-xs font-bold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI CV ATS REVIEWER</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1B2559]">
                Cek Kualitas CV PDF Lama Anda dengan AI
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#707EAE] leading-relaxed">
                Unggah file CV PDF yang sudah Anda miliki untuk mengukur skor kesiapan ATS, mengecek keterbacaan teks, dan memperoleh rangkuman perbaikan terstruktur dalam hitungan detik.
              </p>
            </div>

            {/* Quota / Info Card */}
            <div className="w-full lg:w-[330px] shrink-0 bg-[#F4F7FE] rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
              {user ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B2559]">
                      <Sparkles className="w-4 h-4 text-[#4318FF]" />
                      Kredit AI Hari Ini
                    </span>
                    <span className="font-mono text-xs font-extrabold text-[#4318FF]">
                      {quota ? `Sisa ${quota.remaining}/${quota.max}` : 'Memuat...'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white overflow-hidden border border-[#E2E8F0]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isQuotaExhausted ? 'bg-rose-500' : 'bg-[#4318FF]'
                      }`}
                      style={{
                        width: quota && quota.max > 0
                          ? `${Math.min(100, (quota.count / quota.max) * 100)}%`
                          : '0%',
                      }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#707EAE]">
                    1x analisis CV = 1 kredit AI akun Anda · Reset otomatis setiap <strong>00:00 WIB</strong>.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B2559] mb-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#4318FF]" />
                    Cek ATS Lintas Profesi
                  </div>
                  <p className="text-xs text-[#707EAE] leading-relaxed">
                    Mendukung CV bahasa Indonesia maupun internasional untuk berbagai bidang profesi. Teks PDF diekstrak langsung di browser tanpa menyimpan file Anda.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Upload & Input */}
          <section className="lg:col-span-5 bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-[#1B2559] flex items-center gap-2">
                <FileSearch className="w-5 h-5 text-[#4318FF]" />
                1. Unggah File CV (PDF)
              </h2>
              {selectedFile && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#707EAE] hover:text-[#1B2559] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ganti File
                </button>
              )}
            </div>

            <>
                {/* PDF Dropzone */}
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
                  className={`rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer ${
                    isDragging
                      ? 'border-[#4318FF] bg-[#4318FF]/5 scale-[1.01]'
                      : selectedFile
                        ? 'border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50/60'
                        : 'border-[#CBD5E1] bg-[#F4F7FE]/60 hover:border-[#4318FF]/60 hover:bg-[#4318FF]/[0.03]'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileInputChange}
                    className="hidden"
                    aria-label="Pilih file CV PDF"
                  />

                  {isExtracting ? (
                    <div className="py-3 flex flex-col items-center">
                      <Loader2 className="w-8 h-8 animate-spin text-[#4318FF] mb-2.5" />
                      <p className="text-sm font-bold text-[#1B2559]">
                        Membaca teks dari file PDF...
                      </p>
                      <p className="text-xs text-[#707EAE] mt-1">
                        Diekstrak langsung di browser Anda (file tidak disimpan ke server).
                      </p>
                    </div>
                  ) : selectedFile && extractedData ? (
                    <div className="py-1 flex flex-col items-center">
                      <div className="w-11 h-11 rounded-2xl bg-white border border-emerald-200 text-emerald-600 flex items-center justify-center mb-2.5 shadow-2xs">
                        <FileCheck2 className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-[#1B2559] break-all max-w-full px-2">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-[#707EAE] mt-1">
                        {user ? (
                          <>
                            {formatFileSize(selectedFile.size)} · {extractedData.totalPageCount}{' '}
                            halaman · <strong>{extractedData.signals.wordCount} kata</strong>{' '}
                            terbaca
                          </>
                        ) : (
                          `${formatFileSize(selectedFile.size)} · File PDF siap dianalisis`
                        )}
                      </p>
                      <span className="mt-2.5 text-[11px] font-semibold text-[#4318FF] underline underline-offset-2">
                        Klik untuk mengganti file PDF
                      </span>
                    </div>
                  ) : (
                    <div className="py-2 flex flex-col items-center">
                      <div className="w-12 h-12 rounded-2xl bg-white border border-[#E2E8F0] text-[#4318FF] flex items-center justify-center mb-3 shadow-2xs">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-[#1B2559]">
                        Klik atau tarik file CV PDF ke sini
                      </p>
                      <p className="text-xs text-[#707EAE] mt-1">
                        Format .pdf · Maksimal 5 MB · Privasi terjaga
                      </p>
                    </div>
                  )}
                </div>

                {/* Extract Warning / Error */}
                {extractError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-rose-900">PDF Tidak Dapat Dianalisis</p>
                      <p className="mt-0.5">{extractError}</p>
                    </div>
                  </div>
                )}

                {/* Collapsible Extracted Text Inspector (Hanya tampil setelah login) */}
                {user && extractedData && !extractedData.signals.isLikelyScannedOrEmpty && (
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F4F7FE]/60 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowRawText((prev) => !prev)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-[#1B2559] hover:bg-[#E9EDF7]/60 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#4318FF]" />
                        Lihat Teks yang Terbaca Mesin ATS
                      </span>
                      {showRawText ? (
                        <ChevronUp className="w-4 h-4 text-[#707EAE]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#707EAE]" />
                      )}
                    </button>
                    {showRawText && (
                      <div className="px-3.5 pb-3 pt-1 border-t border-[#E2E8F0]">
                        <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[11px] font-mono text-zinc-700 bg-white rounded-lg border border-[#E2E8F0] p-2.5 leading-relaxed">
                          {extractedData.text}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {/* Target Role Field */}
                <div>
                  <label
                    htmlFor="target-role-input"
                    className="block text-xs font-bold text-[#1B2559] mb-1.5"
                  >
                    Target Posisi yang Dilamar <span className="font-normal text-[#707EAE]">(Opsional)</span>
                  </label>
                  <input
                    id="target-role-input"
                    type="text"
                    maxLength={120}
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="Contoh: Staf Accounting, Sales Executive, Legal, Guru, HRD, atau Web Dev"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-sm text-[#1B2559] placeholder:text-[#A3AED0] focus:outline-none focus:ring-2 focus:ring-[#4318FF]/30 focus:border-[#4318FF]"
                  />
                </div>

                {/* Quota Exhausted Notice */}
                {isQuotaExhausted && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2.5 text-xs text-amber-900">
                    <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Kredit AI harian Anda ({quota?.count}/{quota?.max}) sudah habis hari ini. Kuota akan terisi ulang otomatis pukul <strong>00:00 WIB</strong>.
                    </span>
                  </div>
                )}

                {/* Analyze CTA Button */}
                <button
                  type="button"
                  onClick={() => void handleAnalyzeClick()}
                  disabled={!canAnalyze}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#4318FF] hover:bg-[#3311DB] text-white text-sm font-bold shadow-[0_10px_24px_rgba(67,24,255,0.22)] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {isAnalyzing ? (
                    <AiButtonProgressContent
                      active={isAnalyzing}
                      steps={CV_REVIEW_PROGRESS_STEPS}
                    />
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {user ? 'Analisis Kualitas CV (1 Kredit AI)' : 'Analisis Kualitas CV dengan AI'}
                    </>
                  )}
                </button>
              </>

            {/* Privacy Note */}
            <div className="pt-2 border-t border-[#E2E8F0] flex items-start gap-2 text-[11px] text-[#707EAE] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                File PDF diproses di browser untuk mengekstrak teksnya saja dan tidak disimpan ke database kami. Hanya teks bersih yang dikirim ke AI untuk dianalisis.
              </span>
            </div>
          </section>

          {/* Right Panel: AI Review Summary & Results */}
          <section className="lg:col-span-7 space-y-5">
            {isAnalyzing ? (
              <AiAuditProgressCard active={isAnalyzing} steps={CV_REVIEW_PROGRESS_STEPS} />
            ) : user && reviewResult ? (
              <>
                {/* Score & ATS Overview Card */}
                <div className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <div
                      className={`w-24 h-24 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${scoreTheme.ringClass}`}
                    >
                      <span className="text-3xl font-black leading-none">{reviewResult.score}</span>
                      <span className="text-[11px] font-bold opacity-80 mt-1">/ 100</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold ${scoreTheme.badgeClass}`}
                        >
                          <Award className="w-3.5 h-3.5" />
                          {reviewResult.grade}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F4F7FE] border border-[#E2E8F0] text-xs font-bold text-[#1B2559]">
                          Keterbacaan ATS: {reviewResult.atsCompatibility}
                        </span>
                      </div>

                      <h3 className="text-lg font-extrabold text-[#1B2559]">
                        Profil Terdeteksi: {reviewResult.detectedRole}
                      </h3>

                      <div className="mt-3 h-2 w-full rounded-full bg-[#F4F7FE] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${scoreTheme.barClass}`}
                          style={{ width: `${reviewResult.score}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Objective PDF Signals */}
                  {reviewResult.detectedSignals && (
                    <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="px-2.5 py-1 rounded-lg bg-[#F4F7FE] text-[#1B2559]">
                        {reviewResult.detectedSignals.pageCount} Halaman
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#F4F7FE] text-[#1B2559]">
                        {reviewResult.detectedSignals.wordCount} Kata
                      </span>
                      <SignalChip label="Email" ok={reviewResult.detectedSignals.hasEmail} />
                      <SignalChip label="Telepon/WA" ok={reviewResult.detectedSignals.hasPhone} />
                      {reviewResult.detectedSignals.hasLinks ? (
                        <SignalChip label="Link Profil/Portofolio" ok />
                      ) : linkRecommendedForRole ? (
                        <SignalChip label="Link/Portofolio Disarankan" ok={false} />
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4F7FE] text-[#707EAE]">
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
                  )}
                </div>

                {/* Executive Summary Card */}
                <div className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6">
                  <h3 className="text-base font-extrabold text-[#1B2559] flex items-center gap-2 mb-2.5">
                    <FileText className="w-4 h-4 text-[#4318FF]" />
                    Rangkuman Analisis AI
                  </h3>
                  <p className="text-sm text-[#2B3674] leading-relaxed">
                    {reviewResult.executiveSummary}
                  </p>
                </div>

                {/* Strengths & Weaknesses Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="bg-white rounded-[20px] border border-emerald-200/80 shadow-[0_14px_40px_rgba(112,144,176,0.08)] p-5">
                    <h4 className="text-sm font-extrabold text-emerald-800 flex items-center gap-2 mb-3">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      Kelebihan CV
                    </h4>
                    <ul className="space-y-2.5 text-xs sm:text-sm text-zinc-700 leading-relaxed">
                      {reviewResult.strengths.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-2" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div
                    className={`bg-white rounded-[20px] shadow-[0_14px_40px_rgba(112,144,176,0.08)] p-5 border ${
                      reviewResult.hasOptionalNotesOnly
                        ? 'border-indigo-200/80'
                        : 'border-amber-200/80'
                    }`}
                  >
                    <h4
                      className={`text-sm font-extrabold flex items-center gap-2 mb-2 ${
                        reviewResult.hasOptionalNotesOnly ? 'text-[#1B2559]' : 'text-amber-800'
                      }`}
                    >
                      {reviewResult.hasOptionalNotesOnly ? (
                        <Info className="w-4 h-4 text-[#4318FF]" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                      )}
                      {reviewResult.hasOptionalNotesOnly
                        ? 'Catatan Optimasi (Opsional)'
                        : 'Kekurangan & Masalah ATS'}
                    </h4>

                    <p
                      className={`text-[11px] leading-relaxed mb-3 px-2.5 py-2 rounded-xl border ${
                        reviewResult.hasOptionalNotesOnly
                          ? 'bg-[#F4F7FE] border-[#E2E8F0] text-[#707EAE]'
                          : 'bg-amber-50/70 border-amber-200/70 text-amber-900/80'
                      }`}
                    >
                      {reviewResult.hasOptionalNotesOnly
                        ? 'Seluruh indikator utama ATS sudah hijau dan CV dinilai sangat baik. Poin berikut hanya catatan polesan opsional dari AI, bukan kesalahan fatal.'
                        : 'Fokus benahi poin di bawah yang relevan dengan target pekerjaan Anda agar peluang lolos screening ATS lebih tinggi.'}
                    </p>

                    {reviewResult.weaknesses.length === 0 ? (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3.5 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Tidak ditemukan masalah ATS atau kekurangan penting. CV Anda siap digunakan melamar.</span>
                      </div>
                    ) : (
                      <ul className="space-y-2.5 text-xs sm:text-sm text-zinc-700 leading-relaxed">
                        {reviewResult.weaknesses.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 mt-2 ${
                                reviewResult.hasOptionalNotesOnly ? 'bg-[#4318FF]' : 'bg-amber-500'
                              }`}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Concrete Recommendations */}
                {reviewResult.recommendations.length > 0 && (
                  <div className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6">
                    <h3 className="text-base font-extrabold text-[#1B2559] flex items-center gap-2 mb-3.5">
                      <Wrench className="w-4 h-4 text-[#4318FF]" />
                      {reviewResult.hasOptionalNotesOnly
                        ? 'Saran Optimasi Tambahan (Opsional)'
                        : 'Saran Perbaikan Prioritas'}
                    </h3>
                    <ol className="space-y-3">
                      {reviewResult.recommendations.map((rec, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-3 bg-[#F4F7FE] rounded-xl p-3.5 text-xs sm:text-sm text-[#1B2559] leading-relaxed"
                        >
                          <span className="w-6 h-6 rounded-full bg-[#4318FF] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Keyword Suggestions */}
                {reviewResult.keywordSuggestions.length > 0 && (
                  <div className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6">
                    <h3 className="text-sm font-extrabold text-[#1B2559] flex items-center gap-2 mb-3">
                      <Tag className="w-4 h-4 text-[#4318FF]" />
                      Kata Kunci yang Disarankan untuk Diperkuat
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {reviewResult.keywordSuggestions.map((kw, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1.5 rounded-full bg-[#E9EDF7] text-[#4318FF] text-xs font-bold"
                        >
                          + {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* CTA Footer Card */}
                <div className="bg-gradient-to-r from-[#4318FF] to-[#5B35FF] rounded-[20px] p-6 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_14px_34px_rgba(67,24,255,0.24)]">
                  <div>
                    <h4 className="text-base font-extrabold">
                      Ingin merapikan ulang ke format CV ATS 100% presisi?
                    </h4>
                    <p className="text-xs sm:text-sm text-white/80 mt-1">
                      Gunakan CV ATS Builder kami dengan live PDF preview A4/Letter/F4.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Link
                      to="/builder"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#4318FF] hover:bg-zinc-100 text-xs sm:text-sm font-extrabold transition-colors"
                    >
                      Buka CV ATS Builder
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              /* Placeholder Preview Card Before Analysis */
              <div className="bg-white rounded-[20px] border border-[#E2E8F0]/80 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-6 sm:p-8">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F7FE] text-[#4318FF] text-xs font-bold mb-3">
                  <Info className="w-3.5 h-3.5" />
                  Apa saja yang akan dirangkum AI?
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold text-[#1B2559]">
                  Hasil Audit &amp; Rangkuman CV Anda Akan Tampil di Sini
                </h3>
                <p className="text-sm text-[#707EAE] mt-1.5 leading-relaxed">
                  Setelah mengunggah file PDF dan menekan tombol analisis, AI akan mengevaluasi CV Anda berdasarkan standar rekrutmen ATS modern:
                </p>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                      className="rounded-2xl bg-[#F4F7FE] border border-[#E2E8F0]/80 p-4"
                    >
                      <p className="text-sm font-bold text-[#1B2559]">{card.title}</p>
                      <p className="text-xs text-[#707EAE] mt-1 leading-relaxed">{card.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function SignalChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg ${
        ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
      }`}
    >
      {ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
      {label}
    </span>
  );
}
