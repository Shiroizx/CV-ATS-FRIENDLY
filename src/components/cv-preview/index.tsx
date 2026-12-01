import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import type { CVData } from '../../types';
import {
  CV_MARGIN_PRESETS,
  CV_PAPER_PRESETS,
  CV_TYPOGRAPHY_PRESETS,
  hasCvPdfContent,
  resolveCVPdfLayoutConfig,
  type CVMarginPreset,
  type CVPaperSize,
  type CVPdfLayoutSettings,
  type CVTypographyPreset,
  type ResolvedCVPdfLayoutConfig,
} from '../../lib/cvAtsPdfLayout';
import { buildCvAtsPdfBlob } from '../../lib/cvAtsPdfExport';
import PdfCanvasPreview from './PdfCanvasPreview';

interface CvPdfFormatControlsProps {
  config: ResolvedCVPdfLayoutConfig;
  onChange: (next: CVPdfLayoutSettings) => void;
  compact?: boolean;
}

/**
 * Kontrol pemilihan ukuran kertas, margin, dan gaya font untuk output PDF CV ATS.
 */
export function CvPdfFormatControls({
  config,
  onChange,
  compact = false,
}: CvPdfFormatControlsProps) {
  const pillClass = compact
    ? 'inline-flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-lg px-2 py-1 text-[11px]'
    : 'inline-flex items-center gap-1.5 bg-zinc-50 border border-zinc-200 rounded-xl px-2.5 py-1.5 text-xs';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-500 mr-0.5">
        <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
        Format PDF:
      </span>

      <label className={pillClass}>
        <span className="font-semibold text-zinc-500">Kertas</span>
        <select
          aria-label="Pilih ukuran kertas PDF"
          value={config.paper.id}
          onChange={(e) =>
            onChange({
              ...config.settings,
              paperSize: e.target.value as CVPaperSize,
            })
          }
          className="bg-transparent font-bold text-zinc-900 outline-none cursor-pointer"
        >
          {Object.values(CV_PAPER_PRESETS).map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      </label>

      <label className={pillClass}>
        <span className="font-semibold text-zinc-500">Margin</span>
        <select
          aria-label="Pilih margin kertas PDF"
          value={config.margin.id}
          onChange={(e) =>
            onChange({
              ...config.settings,
              marginPreset: e.target.value as CVMarginPreset,
            })
          }
          className="bg-transparent font-bold text-zinc-900 outline-none cursor-pointer"
        >
          {Object.values(CV_MARGIN_PRESETS).map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      </label>

      <label className={pillClass}>
        <span className="font-semibold text-zinc-500">Font</span>
        <select
          aria-label="Pilih gaya font & ukuran PDF"
          value={config.typography.id}
          onChange={(e) =>
            onChange({
              ...config.settings,
              typographyPreset: e.target.value as CVTypographyPreset,
            })
          }
          className="bg-transparent font-bold text-zinc-900 outline-none cursor-pointer"
        >
          {Object.values(CV_TYPOGRAPHY_PRESETS).map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

interface CvPdfPreviewSurfaceProps {
  hasContent: boolean;
  pdfBlob: Blob | null;
  isGenerating: boolean;
  error: string | null;
  config: ResolvedCVPdfLayoutConfig;
  onPageCountChange?: (pageCount: number) => void;
}

/**
 * Permukaan pratinjau PDF (menampilkan kanvas PDF asli atau lembar kosong proporsional jika form masih kosong).
 */
export function CvPdfPreviewSurface({
  hasContent,
  pdfBlob,
  isGenerating,
  error,
  config,
  onPageCountChange,
}: CvPdfPreviewSurfaceProps) {
  if (!hasContent) {
    return (
      <div className="w-full max-w-[820px] mx-auto py-4 sm:py-5">
        <div
          className="w-full max-w-[740px] mx-auto bg-white rounded-xs shadow-[0_12px_36px_rgba(15,23,42,0.08)] ring-1 ring-zinc-200/90 flex flex-col items-center justify-center text-center p-8 sm:p-12"
          style={{ aspectRatio: `${config.paper.widthMm} / ${config.paper.heightMm}` }}
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
            <FileText className="w-6 h-6" />
          </div>
          <p className="text-base sm:text-lg font-bold text-zinc-900">
            Live PDF Preview Siap
          </p>
          <p className="text-xs sm:text-sm text-zinc-500 mt-1.5 max-w-sm leading-relaxed">
            Mulai isi data CV di sebelah kiri untuk melihat pratinjau PDF secara langsung — tata letak dan margin 100% sama dengan file PDF unduhan.
          </p>
          <div className="mt-5 inline-flex flex-wrap justify-center gap-2 text-[11px] font-semibold text-zinc-600">
            <span className="px-2.5 py-1 rounded-full bg-zinc-100">
              {config.paper.label}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-zinc-100">
              Margin {config.margin.verticalMm}×{config.margin.horizontalMm} mm
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PdfCanvasPreview
      pdfBlob={pdfBlob}
      isGenerating={isGenerating}
      error={error}
      config={config}
      onPageCountChange={onPageCountChange}
    />
  );
}

interface CVPreviewProps {
  data: CVData;
  pdfLayout: CVPdfLayoutSettings;
  onChangePdfLayout: (next: CVPdfLayoutSettings) => void;
  onBack: () => void;
  onDownloadPdf: (precompiledBlob?: Blob | null) => Promise<void> | void;
  isDownloading?: boolean;
  onSave?: () => void;
  isSaving?: boolean;
  isLoggedIn?: boolean;
}

export default function CVPreview({
  data,
  pdfLayout,
  onChangePdfLayout,
  onBack,
  onDownloadPdf,
  isDownloading = false,
  onSave,
  isSaving,
  isLoggedIn,
}: CVPreviewProps) {
  const [renderedState, setRenderedState] = useState<{
    signature: string;
    blob: Blob | null;
    error: string | null;
  }>({
    signature: '',
    blob: null,
    error: null,
  });
  const [pageCount, setPageCount] = useState<number>(1);
  const generationSeqRef = useRef(0);

  const resolvedConfig = useMemo(() => resolveCVPdfLayoutConfig(pdfLayout), [pdfLayout]);
  const hasContent = useMemo(() => hasCvPdfContent(data), [data]);
  const currentSignature = useMemo(
    () => JSON.stringify({ data, pdfLayout: resolvedConfig.settings }),
    [data, resolvedConfig.settings]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!hasContent) return;
    const seq = generationSeqRef.current + 1;
    generationSeqRef.current = seq;

    const timerId = window.setTimeout(() => {
      void buildCvAtsPdfBlob(data, resolvedConfig.settings)
        .then(({ blob }) => {
          if (generationSeqRef.current !== seq) return;
          setRenderedState({
            signature: currentSignature,
            blob,
            error: null,
          });
        })
        .catch((err) => {
          if (generationSeqRef.current !== seq) return;
          setRenderedState((prev) => ({
            ...prev,
            signature: currentSignature,
            error: err instanceof Error ? err.message : 'Gagal membuat pratinjau PDF.',
          }));
        });
    }, 100);

    return () => window.clearTimeout(timerId);
  }, [data, hasContent, resolvedConfig.settings, currentSignature]);

  const isGenerating = hasContent && renderedState.signature !== currentSignature;
  const pdfBlob = hasContent ? renderedState.blob : null;
  const buildError = isGenerating ? null : renderedState.error;

  return (
    <div className="min-h-screen bg-[#EEF2F7] relative">
      <nav className="sticky top-0 bg-white/95 backdrop-blur-md border-b border-zinc-200 shadow-xs z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:justify-between">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center justify-center gap-2 px-4 py-2 text-zinc-700 bg-zinc-100 rounded-xl hover:bg-zinc-200 transition-colors text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke Form
              </button>

              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Pratinjau 100% Sama Dengan PDF ({pageCount} Hal)
              </span>
            </div>

            <div className="flex gap-2 w-full sm:w-auto">
              {isLoggedIn && onSave && (
                <button
                  type="button"
                  onClick={onSave}
                  disabled={isSaving}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors text-sm font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {isSaving ? 'Menyimpan...' : 'Simpan CV'}
                </button>
              )}

              <button
                type="button"
                onClick={() => void onDownloadPdf(isGenerating ? null : pdfBlob)}
                disabled={isDownloading}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {isDownloading ? 'Menyiapkan PDF...' : 'Download PDF'}
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100">
            <CvPdfFormatControls config={resolvedConfig} onChange={onChangePdfLayout} />
          </div>
        </div>
      </nav>

      <main className="px-3 sm:px-6 pb-16">
        <CvPdfPreviewSurface
          hasContent={hasContent}
          pdfBlob={pdfBlob}
          isGenerating={isGenerating}
          error={buildError}
          config={resolvedConfig}
          onPageCountChange={setPageCount}
        />
      </main>
    </div>
  );
}
