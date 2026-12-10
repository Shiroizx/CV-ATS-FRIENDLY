import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FilePenLine,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Save,
  Wand2,
  X,
} from "lucide-react";
import Swal from "sweetalert2";
import type { CVData } from "../types";
import { initialCVData } from "../types";
import CVForm from "../components/cv-form";
import { CvPdfFormatControls, CvPdfPreviewSurface } from "../components/cv-preview";
import AdSenseBanner from "../components/ads/AdSenseBanner";
import ServiceRatingModal from "../components/feedback/ServiceRatingModal";
import { canPromptServiceRating, markServiceRatingPrompted } from "../lib/engagementService";
import { useAuth } from "../contexts/AuthContext";
import { isAdminUser } from "../lib/authRole";
import { dummyCVData } from "../lib/dummyData";
import { buildCvDownloadHash } from "../lib/downloadHash";
import { authorizeBuilderDownload, finalizeBuilderDownload } from "../lib/downloadAlerts";
import { saveResume, getResumeById } from "../lib/resumeService";
import {
  DEFAULT_CV_PDF_LAYOUT,
  hasCvPdfContent,
  resolveCVPdfLayoutConfig,
  type CVPdfLayoutSettings,
} from "../lib/cvAtsPdfLayout";
import { buildCvAtsPdfBlob } from "../lib/cvAtsPdfExport";
import { triggerBlobDownload } from "../lib/portfolioAssets";

const PDF_LAYOUT_STORAGE_KEY = "freebuild_cv_ats_pdf_layout_v1";

function loadSavedPdfLayout(): CVPdfLayoutSettings {
  try {
    const raw = localStorage.getItem(PDF_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_CV_PDF_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<CVPdfLayoutSettings>;
    return resolveCVPdfLayoutConfig(parsed).settings;
  } catch {
    return DEFAULT_CV_PDF_LAYOUT;
  }
}

export default function CVBuilderPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [cvData, setCVData] = useState<CVData>(initialCVData);
  const [pdfLayout, setPdfLayout] = useState<CVPdfLayoutSettings>(loadSavedPdfLayout);
  const [isDownloading, setIsDownloading] = useState(false);

  const [showDesktopPreview, setShowDesktopPreview] = useState(true);
  const [isExpandedPreview, setIsExpandedPreview] = useState(false);
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 1024px)").matches : true
  );

  const [pdfRenderState, setPdfRenderState] = useState<{
    signature: string;
    blob: Blob | null;
    error: string | null;
  }>({
    signature: "",
    blob: null,
    error: null,
  });
  const [pageCount, setPageCount] = useState<number>(1);

  const [isSaving, setIsSaving] = useState(false);
  const [resumeName, setResumeName] = useState("My Resume");
  const [ratingModalOpen, setRatingModalOpen] = useState(false);

  const loadedResumeIdRef = useRef<string | null>(null);
  const generationSeqRef = useRef(0);
  const lastLayoutSignatureRef = useRef<string>("");
  const wasPreviewVisibleRef = useRef(false);

  const resolvedConfig = useMemo(() => resolveCVPdfLayoutConfig(pdfLayout), [pdfLayout]);
  const hasContent = useMemo(() => hasCvPdfContent(cvData), [cvData]);
  const layoutSignature = useMemo(
    () => JSON.stringify(resolvedConfig.settings),
    [resolvedConfig.settings]
  );
  const currentSignature = useMemo(
    () => JSON.stringify({ cvData, layout: resolvedConfig.settings }),
    [cvData, resolvedConfig.settings]
  );

  const isPreviewVisible =
    hasContent && (isExpandedPreview || (isDesktop ? showDesktopPreview : mobileTab === "preview"));
  const isCompilingPdf = isPreviewVisible && pdfRenderState.signature !== currentSignature;
  const activePdfError = isCompilingPdf ? null : pdfRenderState.error;
  const precompiledMatchingBlob =
    hasContent && pdfRenderState.signature === currentSignature ? pdfRenderState.blob : null;

  // Fetch specific resume if ID is present (only load once per resume ID)
  useEffect(() => {
    if (id && user && loadedResumeIdRef.current !== id) {
      loadedResumeIdRef.current = id;
      getResumeById(id).then(({ data, error }) => {
        if (data && data.template_type === "ats_builder") {
          setCVData(data.cv_data);
          setResumeName(data.resume_name);
        } else if (error) {
          console.error("Error loading resume:", error);
          Swal.fire("Error", "Gagal memuat CV. Mungkin Anda tidak memiliki akses.", "error");
          navigate("/");
        }
      });
    }
  }, [id, user, navigate]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const handleMediaChange = () => setIsDesktop(mq.matches);
    handleMediaChange();
    mq.addEventListener("change", handleMediaChange);
    return () => mq.removeEventListener("change", handleMediaChange);
  }, []);

  useEffect(() => {
    if (!isExpandedPreview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsExpandedPreview(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpandedPreview]);

  // Compile PDF asli secara langsung dengan debounce agar tetap ringan saat mengetik
  useEffect(() => {
    const wasVisible = wasPreviewVisibleRef.current;
    wasPreviewVisibleRef.current = isPreviewVisible;
    if (!isPreviewVisible) return;

    const seq = generationSeqRef.current + 1;
    generationSeqRef.current = seq;

    const layoutChanged = lastLayoutSignatureRef.current !== layoutSignature;
    lastLayoutSignatureRef.current = layoutSignature;
    const delayMs = !wasVisible || layoutChanged ? 40 : 380;

    const timerId = window.setTimeout(() => {
      void buildCvAtsPdfBlob(cvData, resolvedConfig.settings)
        .then(({ blob }) => {
          if (generationSeqRef.current !== seq) return;
          setPdfRenderState({
            signature: currentSignature,
            blob,
            error: null,
          });
        })
        .catch((err) => {
          if (generationSeqRef.current !== seq) return;
          setPdfRenderState((prev) => ({
            ...prev,
            signature: currentSignature,
            error: err instanceof Error ? err.message : "Gagal membuat pratinjau PDF.",
          }));
        });
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [isPreviewVisible, cvData, resolvedConfig.settings, currentSignature, layoutSignature]);

  const handleFormChange = (data: CVData) => {
    setCVData(data);
  };

  const handleFillDummy = () => {
    setCVData(dummyCVData);
  };

  const handleChangePdfLayout = (next: CVPdfLayoutSettings) => {
    setPdfLayout(next);
    try {
      localStorage.setItem(PDF_LAYOUT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleOpenMobilePreview = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setMobileTab("preview");
  };

  const handleBackToHome = () => {
    navigate("/");
  };

  const handleDownloadPdf = async () => {
    const isLoggedIn = Boolean(user);
    const contentHash = buildCvDownloadHash("ats_builder", cvData);
    const authCheck = await authorizeBuilderDownload({
      isLoggedIn,
      contentHash,
      onNavigateLogin: () => navigate("/login"),
    });
    if (!authCheck.allowed) return;

    setIsDownloading(true);
    try {
      const pdfBlob =
        precompiledMatchingBlob ?? (await buildCvAtsPdfBlob(cvData, resolvedConfig.settings)).blob;
      const baseName =
        (cvData.fullName || resumeName || "CV_ATS")
          .trim()
          .replace(/[^\w\s-]/g, "")
          .replace(/\s+/g, "_") || "CV_ATS";
      const fileName = `${baseName}_${resolvedConfig.paper.id.toUpperCase()}.pdf`;

      triggerBlobDownload(pdfBlob, fileName);

      await finalizeBuilderDownload({
        isLoggedIn,
        templateType: "ats_builder",
        labelName: resumeName || cvData.fullName || "Untitled",
        contentHash,
        formatLabel: `PDF CV ATS (${resolvedConfig.paper.id.toUpperCase()})`,
      });
      if (canPromptServiceRating("cv_ats")) {
        markServiceRatingPrompted("cv_ats");
        setRatingModalOpen(true);
      }
    } catch (error) {
      console.error("Error generating ATS PDF:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal Mengunduh PDF",
        text: "Terjadi kendala saat membuat file PDF. Kredit unduhan Anda tidak dikurangi.",
        confirmButtonText: "OK",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    let finalName = resumeName;
    if (!id) {
      const { value: name } = await Swal.fire({
        title: "Simpan CV",
        input: "text",
        inputLabel: "Nama CV",
        inputValue: "My Resume",
        showCancelButton: true,
        confirmButtonText: "Simpan",
        cancelButtonText: "Batal",
        inputValidator: (value) => {
          if (!value) return "Nama CV tidak boleh kosong!";
        },
      });
      if (!name) return;
      finalName = name;
      setResumeName(name);
    }

    setIsSaving(true);
    const { data, error } = await saveResume("ats_builder", finalName, cvData, id);
    setIsSaving(false);

    if (error) {
      Swal.fire("Error", error.message || "Gagal menyimpan CV", "error");
    } else {
      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: "CV berhasil disimpan ke riwayat Anda.",
        timer: 2000,
        showConfirmButton: false,
      });
      if (!id && data) {
        loadedResumeIdRef.current = data.id;
        navigate(`/cv-builder/${data.id}`, { replace: true });
      }
    }
  };

  const displayPageCount = hasContent ? pageCount : 1;

  return (
    <div className="min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] lg:overflow-hidden bg-[#F4F7FE] flex flex-col relative">
      {/* Top Workspace Header */}
      <header className="shrink-0 bg-white border-b border-zinc-200/90 sticky top-16 lg:static z-30">
        <div className="px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackToHome}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors text-xs sm:text-sm font-semibold shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Kembali</span>
            </button>

            <div className="h-5 w-px bg-zinc-200 hidden sm:block shrink-0" />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-zinc-900 truncate">
                  CV ATS Builder
                </h1>
                {id && user && (
                  <span className="hidden md:inline-block text-xs font-medium text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded-full truncate max-w-[180px]">
                    {resumeName}
                  </span>
                )}
              </div>
              <p className="hidden sm:block text-[11px] text-zinc-500">
                Editor &amp; Live PDF Preview · 100% Sama Dengan Hasil Unduhan
              </p>
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdminUser(user) && (
              <button
                type="button"
                onClick={handleFillDummy}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                title="Isi form dengan data contoh"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Isi Data Dummy</span>
                <span className="xl:hidden hidden sm:inline">Dummy</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDesktopPreview((prev) => !prev)}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
              title={showDesktopPreview ? "Sembunyikan panel preview" : "Tampilkan panel preview"}
            >
              {showDesktopPreview ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5 text-zinc-500" />
                  <span className="hidden xl:inline">Sembunyikan Preview</span>
                  <span className="xl:hidden">Fokus Form</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tampilkan Preview</span>
                </>
              )}
            </button>

            {showDesktopPreview && (
              <button
                type="button"
                onClick={() => setIsExpandedPreview(true)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
                title="Perbesar pratinjau PDF"
              >
                <Maximize2 className="w-3.5 h-3.5 text-zinc-500" />
                <span>Perbesar</span>
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{isSaving ? "Menyimpan..." : "Simpan CV"}</span>
                <span className="sm:hidden">{isSaving ? "..." : "Simpan"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={isDownloading}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isDownloading ? "Menyiapkan..." : "Download PDF"}</span>
            </button>
          </div>
        </div>

        {/* Desktop PDF Format Bar + Sync Indicator */}
        <div className="hidden lg:flex items-center justify-between gap-3 px-5 py-2 border-t border-zinc-100 bg-zinc-50/70">
          <CvPdfFormatControls
            config={resolvedConfig}
            onChange={handleChangePdfLayout}
            compact
          />

          <div className="flex items-center gap-2 shrink-0">
            {isCompilingPdf ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 text-[11px] font-semibold">
                <Loader2 className="w-3 h-3 animate-spin" />
                Menyesuaikan PDF...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3" />
                100% Sama Dengan PDF ({displayPageCount} Hal)
              </span>
            )}
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden grid grid-cols-2 gap-1.5 px-3 py-2 border-t border-zinc-100 bg-zinc-50/80">
          <button
            type="button"
            onClick={() => setMobileTab("edit")}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mobileTab === "edit"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white text-zinc-700 border border-zinc-200"
            }`}
          >
            <FilePenLine className="w-3.5 h-3.5" />
            Edit Data CV
          </button>
          <button
            type="button"
            onClick={handleOpenMobilePreview}
            className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mobileTab === "preview"
                ? "bg-blue-600 text-white shadow-xs"
                : "bg-white text-zinc-700 border border-zinc-200"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Preview PDF ({displayPageCount} Hal)
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left Form Panel (tetap mounted agar state input & tipTap tidak hilang saat pindah tab mobile) */}
        <section
          aria-label="Form isian CV"
          className={`${
            !isDesktop && mobileTab === "preview" ? "hidden" : "block"
          } ${
            showDesktopPreview
              ? "w-full lg:w-[47%] xl:w-[46%] lg:border-r lg:border-zinc-200/90"
              : "w-full"
          } lg:h-full lg:overflow-y-auto bg-white`}
        >
          <div className={showDesktopPreview ? "" : "max-w-3xl mx-auto"}>
            <CVForm
              embedded
              data={cvData}
              onChange={handleFormChange}
              onPreview={handleOpenMobilePreview}
            />
            <AdSenseBanner placement="builder_ats" compact className="mt-4 mb-6 mx-4 sm:mx-6 !w-auto" />
          </div>
        </section>

        {/* Right Live PDF Preview Panel (Desktop Split-Screen) */}
        {isDesktop && showDesktopPreview && !isExpandedPreview && (
          <aside
            aria-label="Live preview PDF CV ATS"
            className="lg:w-[53%] xl:w-[54%] lg:h-full lg:overflow-y-auto bg-[#E9EDF5] px-4 xl:px-6 pb-8"
          >
            <CvPdfPreviewSurface
              hasContent={hasContent}
              pdfBlob={pdfRenderState.blob}
              isGenerating={isCompilingPdf}
              error={activePdfError}
              config={resolvedConfig}
              onPageCountChange={setPageCount}
            />
          </aside>
        )}

        {/* Mobile Preview Tab Content */}
        {!isDesktop && mobileTab === "preview" && !isExpandedPreview && (
          <section
            aria-label="Preview PDF CV ATS"
            className="flex-1 bg-[#E9EDF5] flex flex-col"
          >
            <div className="bg-white border-b border-zinc-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <CvPdfFormatControls
                config={resolvedConfig}
                onChange={handleChangePdfLayout}
                compact
              />
              <button
                type="button"
                onClick={() => setIsExpandedPreview(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 text-[11px] font-semibold cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                Layar Penuh
              </button>
            </div>
            <div className="px-3 pb-16">
              <CvPdfPreviewSurface
                hasContent={hasContent}
                pdfBlob={pdfRenderState.blob}
                isGenerating={isCompilingPdf}
                error={activePdfError}
                config={resolvedConfig}
                onPageCountChange={setPageCount}
              />
            </div>
          </section>
        )}
      </div>

      {/* Expanded Preview Overlay (Desktop & Mobile) */}
      {isExpandedPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Penuh PDF CV ATS"
          className="fixed inset-0 z-[60] bg-zinc-950/55 backdrop-blur-xs flex flex-col"
        >
          <div className="shrink-0 bg-white border-b border-zinc-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Pratinjau Penuh · 100% Sama Dengan PDF ({displayPageCount} Hal)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <CvPdfFormatControls
                config={resolvedConfig}
                onChange={handleChangePdfLayout}
                compact
              />
              <button
                type="button"
                onClick={() => void handleDownloadPdf()}
                disabled={isDownloading}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {isDownloading ? "Menyiapkan..." : "Download PDF"}
              </button>
              <button
                type="button"
                onClick={() => setIsExpandedPreview(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5 hidden sm:inline" />
                <X className="w-4 h-4 sm:hidden" />
                <span>Tutup</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto bg-[#E9EDF5] px-3 sm:px-6 pb-12">
            <CvPdfPreviewSurface
              hasContent={hasContent}
              pdfBlob={pdfRenderState.blob}
              isGenerating={isCompilingPdf}
              error={activePdfError}
              config={resolvedConfig}
              onPageCountChange={setPageCount}
            />
          </div>
        </div>
      )}

      <ServiceRatingModal
        open={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        serviceKey="cv_ats"
        actionLabel={`Download PDF CV ATS (${resolvedConfig.paper.id.toUpperCase()})`}
        defaultAuthorName={cvData.fullName || ""}
      />
    </div>
  );
}
