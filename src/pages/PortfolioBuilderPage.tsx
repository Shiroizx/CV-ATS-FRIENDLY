import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    FileSpreadsheet,
    LayoutGrid,
    Loader2,
    LogIn,
    Palette,
    Save,
    SlidersHorizontal,
    Wand2,
} from "lucide-react";
import Swal from "sweetalert2";
import { useAuth } from "../contexts/AuthContext";
import { dummyPortfolioDeckData } from "../lib/dummyData";
import { precheckDownloadQuota, recordCompletedDownload } from "../lib/downloadCredit";
import { prepareCropSourceUrl } from "../lib/portfolioAssets";
import {
    buildDeckSlideBlueprints,
    DECK_STYLES,
    resolvePageDimensions,
} from "../lib/portfolioLayout";
import { getPortfolioResumeById, savePortfolioResume } from "../lib/resumeService";
import {
    createEmptyProjectPage,
    createPortfolioItemId,
    initialPortfolioDeckData,
    normalizePortfolioDeckData,
    PORTFOLIO_MAX_PROJECTS,
    type PortfolioClosingData,
    type PortfolioCoverData,
    type PortfolioDeckConfig,
    type PortfolioDeckData,
    type PortfolioProjectPage,
} from "../types/portfolio";
import PageSetupModal, {
    type SetupModalTab,
} from "../components/portfolio/PageSetupModal";
import PortfolioDeckNavigator, {
    type ActiveSlideTarget,
} from "../components/portfolio/PortfolioDeckNavigator";
import PortfolioPageEditor, {
    type CropRequestPayload,
} from "../components/portfolio/PortfolioPageEditor";
import SlideBlueprintCanvas from "../components/portfolio/SlideBlueprintCanvas";
import QRImageEditorModal from "../components/qr-generator/QRImageEditorModal";

const DRAFT_KEY_PREFIX = "portfolio_deck_draft_v2_";

function loadSessionDraft(draftKey: string): PortfolioDeckData | null {
    try {
        const raw = sessionStorage.getItem(draftKey);
        if (!raw) return null;
        return normalizePortfolioDeckData(JSON.parse(raw), { markFormatChosen: true });
    } catch {
        return null;
    }
}

function saveSessionDraft(draftKey: string, deck: PortfolioDeckData): void {
    try {
        sessionStorage.setItem(draftKey, JSON.stringify(deck));
    } catch {
        // Abaikan jika ukuran gambar melebihi kuota sessionStorage sementara
    }
}

function sanitizeDownloadBaseName(raw: string): string {
    const clean = raw
        .trim()
        .replace(/[^a-zA-Z0-9\s_-]/g, "")
        .replace(/\s+/g, "_");
    return clean || "Portfolio_Deck";
}

export default function PortfolioBuilderPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user, loading: authLoading } = useAuth();
    const draftKey = `${DRAFT_KEY_PREFIX}${id || "new"}`;

    const [deck, setDeck] = useState<PortfolioDeckData>(() => {
        if (!id) {
            const draft = loadSessionDraft(draftKey);
            if (draft) return draft;
        }
        return initialPortfolioDeckData;
    });

    const [resumeName, setResumeName] = useState<string>("My Portfolio");
    const [activeTarget, setActiveTarget] = useState<ActiveSlideTarget>({ type: "cover" });
    const [setupModalTab, setSetupModalTab] = useState<SetupModalTab | null>(null);
    const [mobileTab, setMobileTab] = useState<"slides" | "editor" | "preview">("editor");
    const [previewAllPages, setPreviewAllPages] = useState<boolean>(false);

    const [cropRequest, setCropRequest] = useState<CropRequestPayload | null>(null);
    const [isPreparingCrop, setIsPreparingCrop] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [exportingFormat, setExportingFormat] = useState<"pdf" | "pptx" | null>(null);
    const [loadedId, setLoadedId] = useState<string | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);

    const fetchedIdRef = useRef<string | null>(null);

    useEffect(() => {
        document.title = "Portfolio Builder - FreeBuild CV";
    }, []);

    // Muat data dari cloud jika parameter :id ada & user sudah login
    useEffect(() => {
        if (!id || authLoading || !user) return;
        if (fetchedIdRef.current === id) return;
        fetchedIdRef.current = id;

        getPortfolioResumeById(id).then(({ data, error }) => {
            if (data && data.portfolio_data) {
                const normalized = normalizePortfolioDeckData(data.portfolio_data, {
                    markFormatChosen: true,
                });
                setDeck(normalized);
                setResumeName(data.resume_name);
                setLoadedId(id);
                setLoadError(null);
            } else {
                setLoadError(error?.message || "Portfolio tidak ditemukan atau Anda tidak memiliki akses.");
            }
        });
    }, [id, authLoading, user]);

    const updateDeck = (updater: (prev: PortfolioDeckData) => PortfolioDeckData) => {
        setDeck((prev) => {
            const next = updater(prev);
            saveSessionDraft(draftKey, next);
            return next;
        });
    };

    const slides = useMemo(() => buildDeckSlideBlueprints(deck), [deck]);
    const pageDims = useMemo(
        () => resolvePageDimensions(deck.pageConfig.size, deck.pageConfig.orientation),
        [deck.pageConfig.size, deck.pageConfig.orientation]
    );

    const activeSlideIndex = useMemo(() => {
        if (activeTarget.type === "cover") return 0;
        if (activeTarget.type === "closing") return slides.length - 1;
        const projIdx = deck.projects.findIndex((p) => p.id === activeTarget.projectId);
        if (projIdx < 0) return 0;
        return Math.min(slides.length - 1, projIdx + 1);
    }, [activeTarget, deck.projects, slides.length]);

    const selectSlideByIndex = (idx: number) => {
        const clamped = Math.max(0, Math.min(slides.length - 1, idx));
        if (clamped === 0) {
            setActiveTarget({ type: "cover" });
        } else if (clamped === slides.length - 1) {
            setActiveTarget({ type: "closing" });
        } else {
            const proj = deck.projects[clamped - 1];
            if (proj) {
                setActiveTarget({ type: "project", projectId: proj.id });
            }
        }
    };

    const handleApplyPageConfig = (nextConfig: PortfolioDeckConfig) => {
        updateDeck((prev) => ({
            ...prev,
            hasChosenFormat: true,
            pageConfig: nextConfig,
        }));
        setSetupModalTab(null);
    };

    const handleUpdateCover = (nextCover: PortfolioCoverData) => {
        updateDeck((prev) => ({ ...prev, cover: nextCover }));
    };

    const handleUpdateProject = (
        projectId: string,
        updater: (prev: PortfolioProjectPage) => PortfolioProjectPage
    ) => {
        updateDeck((prev) => ({
            ...prev,
            projects: prev.projects.map((p) => (p.id === projectId ? updater(p) : p)),
        }));
    };

    const handleUpdateClosing = (nextClosing: PortfolioClosingData) => {
        updateDeck((prev) => ({ ...prev, closing: nextClosing }));
    };

    const handleAddProject = () => {
        if (deck.projects.length >= PORTFOLIO_MAX_PROJECTS) return;
        const nextProject = createEmptyProjectPage();
        updateDeck((prev) => ({
            ...prev,
            projects: [...prev.projects, nextProject],
        }));
        setActiveTarget({ type: "project", projectId: nextProject.id });
        setMobileTab("editor");
    };

    const handleDuplicateProject = (projectId: string) => {
        if (deck.projects.length >= PORTFOLIO_MAX_PROJECTS) return;
        const idx = deck.projects.findIndex((p) => p.id === projectId);
        if (idx < 0) return;
        const src = deck.projects[idx];
        const cloned: PortfolioProjectPage = {
            ...src,
            id: createPortfolioItemId("proj"),
            title: src.title ? `${src.title} (Salinan)` : "",
            images: src.images.map((img) => ({ ...img, id: createPortfolioItemId("img") })),
        };
        updateDeck((prev) => {
            const copy = [...prev.projects];
            copy.splice(idx + 1, 0, cloned);
            return { ...prev, projects: copy };
        });
        setActiveTarget({ type: "project", projectId: cloned.id });
    };

    const handleMoveProject = (projectId: string, direction: "up" | "down") => {
        const idx = deck.projects.findIndex((p) => p.id === projectId);
        if (idx < 0) return;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= deck.projects.length) return;
        updateDeck((prev) => {
            const next = [...prev.projects];
            [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
            return { ...prev, projects: next };
        });
    };

    const handleRemoveProject = (projectId: string) => {
        const idx = deck.projects.findIndex((p) => p.id === projectId);
        if (idx < 0) return;
        const remaining = deck.projects.filter((p) => p.id !== projectId);
        updateDeck((prev) => ({ ...prev, projects: remaining }));

        if (activeTarget.type === "project" && activeTarget.projectId === projectId) {
            if (remaining.length > 0) {
                const nextIdx = Math.min(idx, remaining.length - 1);
                setActiveTarget({ type: "project", projectId: remaining[nextIdx].id });
            } else {
                setActiveTarget({ type: "cover" });
            }
        }
    };

    const handleOpenCropModal = async (req: CropRequestPayload) => {
        setIsPreparingCrop(true);
        try {
            const safeUrl = await prepareCropSourceUrl(req.imageUrl);
            setCropRequest({ ...req, imageUrl: safeUrl });
        } finally {
            setIsPreparingCrop(false);
        }
    };

    const handleFillDummy = () => {
        updateDeck(() => ({
            ...dummyPortfolioDeckData,
            hasChosenFormat: true,
        }));
        setActiveTarget({ type: "cover" });
    };

    const handleSaveCloud = async () => {
        if (!user) {
            const res = await Swal.fire({
                icon: "info",
                title: "Simpan ke Cloud",
                text: "Masuk ke akun FreeBuild CV untuk menyimpan portofolio Anda di cloud agar dapat diedit kapan saja.",
                showCancelButton: true,
                confirmButtonText: "Login Sekarang",
                cancelButtonText: "Nanti Saja",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-5 py-2.5 rounded-xl font-semibold bg-blue-600 text-white",
                    cancelButton: "px-5 py-2.5 rounded-xl font-semibold bg-zinc-200 text-zinc-800",
                },
                buttonsStyling: false,
            });
            if (res.isConfirmed) navigate("/login");
            return;
        }

        let targetName = resumeName.trim() || "My Portfolio";
        if (!id) {
            const { value: enteredName } = await Swal.fire({
                title: "Simpan Portofolio",
                input: "text",
                inputLabel: "Nama Portofolio di Riwayat",
                inputValue: deck.cover.portfolioTitle || targetName,
                showCancelButton: true,
                confirmButtonText: "Simpan",
                cancelButtonText: "Batal",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-5 py-2.5 rounded-xl font-semibold bg-blue-600 text-white",
                    cancelButton: "px-5 py-2.5 rounded-xl font-semibold bg-zinc-200 text-zinc-800",
                },
                buttonsStyling: false,
                inputValidator: (v) => {
                    if (!v || !v.trim()) return "Nama portofolio wajib diisi.";
                    return null;
                },
            });
            if (!enteredName) return;
            targetName = enteredName.trim();
            setResumeName(targetName);
        }

        setIsSaving(true);
        const { data, error } = await savePortfolioResume(targetName, deck, id);
        setIsSaving(false);

        if (error) {
            Swal.fire("Gagal Menyimpan", error.message || "Terjadi kesalahan saat menyimpan.", "error");
            return;
        }

        if (data?.portfolio_data) {
            setDeck(data.portfolio_data);
            saveSessionDraft(`${DRAFT_KEY_PREFIX}${data.id}`, data.portfolio_data);
        }
        try {
            sessionStorage.removeItem(draftKey);
        } catch {
            // Abaikan
        }

        if (!id && data) {
            fetchedIdRef.current = data.id;
            setLoadedId(data.id);
            navigate(`/builder/portfolio/${data.id}`, { replace: true });
        }

        Swal.fire({
            icon: "success",
            title: "Tersimpan",
            text: "Portofolio dan seluruh aset gambar berhasil disimpan ke cloud.",
            timer: 1800,
            showConfirmButton: false,
            customClass: { popup: "rounded-2xl" },
        });
    };

    const handleExport = async (format: "pdf" | "pptx") => {
        if (exportingFormat) return;

        const isLoggedIn = Boolean(user);
        const precheck = await precheckDownloadQuota(isLoggedIn, 1);

        if (!precheck.allowed) {
            if (isLoggedIn) {
                Swal.fire({
                    icon: "error",
                    title: "Batas Download Tercapai",
                    html: `Anda sudah menggunakan <strong>${precheck.count}/${precheck.max}</strong> kredit download.`,
                    confirmButtonText: "Mengerti",
                    customClass: {
                        popup: "rounded-2xl",
                        confirmButton: "px-6 py-2 rounded-xl font-semibold bg-red-600 text-white",
                    },
                    buttonsStyling: false,
                });
            } else {
                const res = await Swal.fire({
                    icon: "warning",
                    title: "Kredit Download Tamu Habis",
                    html: `Anda sudah menggunakan <strong>${precheck.count}/${precheck.max}</strong> unduhan gratis. Masuk untuk mendapatkan kredit ekstra.`,
                    confirmButtonText: "Login Sekarang",
                    showCancelButton: true,
                    cancelButtonText: "Nanti Saja",
                    customClass: {
                        popup: "rounded-2xl",
                        confirmButton: "px-5 py-2 rounded-xl font-semibold bg-blue-600 text-white",
                        cancelButton: "px-5 py-2 rounded-xl font-semibold bg-zinc-200 text-zinc-800",
                    },
                    buttonsStyling: false,
                });
                if (res.isConfirmed) navigate("/login");
            }
            return;
        }

        setExportingFormat(format);
        try {
            const base = sanitizeDownloadBaseName(
                deck.cover.fullName || deck.cover.portfolioTitle || resumeName
            );
            const labelName = `${deck.cover.portfolioTitle || resumeName || "Portfolio"} (${format.toUpperCase()})`;

            if (format === "pdf") {
                const { exportPortfolioDeckToPdf } = await import("../lib/portfolioPdfExport");
                await exportPortfolioDeckToPdf(deck, `${base}_Portfolio.pdf`);
            } else {
                const { exportPortfolioDeckToPptx } = await import("../lib/portfolioPptxExport");
                await exportPortfolioDeckToPptx(deck, `${base}_Portfolio.pptx`);
            }

            // Catat kredit HANYA setelah proses ekspor PDF/PPTX benar-benar selesai tanpa error
            await recordCompletedDownload(isLoggedIn, "portfolio", labelName, 1);
        } catch (err) {
            console.error(`Gagal mengekspor ${format.toUpperCase()}:`, err);
            Swal.fire({
                icon: "error",
                title: `Ekspor ${format.toUpperCase()} Gagal`,
                text:
                    err instanceof Error
                        ? err.message
                        : "Terjadi kendala saat membuat dokumen. Kredit download Anda tidak dikurangi.",
                customClass: { popup: "rounded-2xl" },
            });
        } finally {
            setExportingFormat(null);
        }
    };

    // Guard akses jika guest membuka URL dengan :id
    if (id && !authLoading && !user) {
        return (
            <div className="min-h-[calc(100dvh-4rem)] bg-[#f8fafc] flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-2xl border border-zinc-200 p-8 text-center shadow-sm">
                    <h1 className="font-home-display text-xl font-bold text-zinc-950">
                        Login Diperlukan
                    </h1>
                    <p className="text-sm text-zinc-600 mt-2 mb-6">
                        Masuk terlebih dahulu untuk membuka dan mengedit portofolio yang tersimpan di akun Anda.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                        <Link
                            to="/login"
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                        >
                            <LogIn className="w-4 h-4" />
                            <span>Login Sekarang</span>
                        </Link>
                        <Link
                            to="/builder/portfolio"
                            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-sm font-semibold"
                        >
                            Buat Deck Baru
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="min-h-[calc(100dvh-4rem)] bg-[#f8fafc] flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-2xl border border-zinc-200 p-8 text-center shadow-sm">
                    <h1 className="font-home-display text-xl font-bold text-zinc-950">
                        Gagal Memuat Portofolio
                    </h1>
                    <p className="text-sm text-zinc-600 mt-2 mb-6">{loadError}</p>
                    <Link
                        to="/builder/portfolio"
                        className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
                    >
                        Kembali ke Portfolio Builder
                    </Link>
                </div>
            </div>
        );
    }

    const isFetchingSaved = Boolean(id && (authLoading || (user && loadedId !== id)));
    const activeSlide = slides[activeSlideIndex] || slides[0];

    return (
        <div className="min-h-[calc(100dvh-4rem)] lg:h-[calc(100dvh-4rem)] lg:overflow-hidden flex flex-col bg-[#f8fafc] text-zinc-900">
            {/* Builder Top Toolbar (duduk rapi di bawah Navbar tanpa tumpang tindih sticky top-0) */}
            <div className="shrink-0 bg-white border-b border-zinc-200/80 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <Link
                        to="/"
                        aria-label="Kembali ke beranda"
                        className="p-2 rounded-full text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 transition-colors shrink-0"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>

                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-home-display font-bold text-sm sm:text-base text-zinc-950 truncate">
                                Portfolio Builder
                            </span>
                            <button
                                type="button"
                                onClick={() => setSetupModalTab("format")}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200/80 border border-zinc-200/80 font-home-mono text-[11px] font-medium text-zinc-700 transition-colors cursor-pointer shrink-0"
                                title="Ubah orientasi & ukuran halaman"
                            >
                                <SlidersHorizontal className="w-3 h-3 text-blue-600" />
                                <span>{pageDims.label}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSetupModalTab("appearance")}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-zinc-200/80 border border-zinc-200/80 text-[11px] font-semibold text-zinc-700 transition-colors cursor-pointer shrink-0"
                                title="Ubah gaya, palet warna & pemilihan font"
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-xs border border-black/15 shrink-0"
                                    style={{ backgroundColor: deck.pageConfig.palette?.primary || deck.pageConfig.accentColor }}
                                />
                                <Palette className="w-3 h-3 text-zinc-500" />
                                <span>{DECK_STYLES[deck.pageConfig.styleId].name} · Font</span>
                            </button>
                        </div>
                        {id && user && (
                            <input
                                type="text"
                                aria-label="Nama portofolio tersimpan"
                                value={resumeName}
                                onChange={(e) => setResumeName(e.target.value)}
                                className="mt-0.5 text-xs text-zinc-600 bg-transparent border-b border-transparent hover:border-zinc-300 focus:border-blue-600 focus:outline-none px-0.5 max-w-[220px] truncate"
                            />
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    {user?.user_metadata?.is_admin && (
                        <button
                            type="button"
                            onClick={handleFillDummy}
                            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>Isi Contoh</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleSaveCloud}
                        disabled={isSaving || isFetchingSaved}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-zinc-800 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                        {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" /> : <Save className="w-3.5 h-3.5 text-blue-600" />}
                        <span>{isSaving ? "Menyimpan..." : user ? "Simpan" : "Simpan Cloud"}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleExport("pptx")}
                        disabled={Boolean(exportingFormat) || isFetchingSaved}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                        {exportingFormat === "pptx" ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                        )}
                        <span>{exportingFormat === "pptx" ? "Menyusun..." : "Ekspor PPTX"}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleExport("pdf")}
                        disabled={Boolean(exportingFormat) || isFetchingSaved}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-2xs disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                        {exportingFormat === "pdf" ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Download className="w-3.5 h-3.5" />
                        )}
                        <span>{exportingFormat === "pdf" ? "Menyusun..." : "Ekspor PDF"}</span>
                    </button>
                </div>
            </div>

            {/* Mobile Tab Switcher (tanpa berpindah route sehingga 0 risiko hilang data) */}
            <div className="lg:hidden sticky top-16 z-20 bg-white border-b border-zinc-200/80 px-3 py-2 grid grid-cols-3 gap-1.5">
                <button
                    type="button"
                    onClick={() => setMobileTab("slides")}
                    className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mobileTab === "slides" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-700"
                    }`}
                >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Halaman ({slides.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("editor")}
                    className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mobileTab === "editor" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-700"
                    }`}
                >
                    <span>Editor</span>
                </button>
                <button
                    type="button"
                    onClick={() => setMobileTab("preview")}
                    className={`py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mobileTab === "preview" ? "bg-blue-600 text-white" : "bg-zinc-100 text-zinc-700"
                    }`}
                >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pratinjau</span>
                </button>
            </div>

            {isFetchingSaved ? (
                <div className="flex-1 flex flex-col items-center justify-center py-24">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
                    <p className="text-sm text-zinc-600 font-medium">Memuat data deck portofolio...</p>
                </div>
            ) : (
                <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12">
                    {/* Pane 1: Slide Navigator */}
                    <div
                        className={`${
                            mobileTab === "slides" ? "flex-1" : "hidden"
                        } lg:block lg:col-span-3 xl:col-span-2 lg:min-h-0 lg:overflow-hidden`}
                    >
                        <PortfolioDeckNavigator
                            projects={deck.projects}
                            activeTarget={activeTarget}
                            portfolioTitle={deck.cover.portfolioTitle}
                            onSelect={(target) => {
                                setActiveTarget(target);
                                setMobileTab("editor");
                            }}
                            onAddProject={handleAddProject}
                            onDuplicateProject={handleDuplicateProject}
                            onMoveProject={handleMoveProject}
                            onRemoveProject={handleRemoveProject}
                        />
                    </div>

                    {/* Pane 2: Focused Active Slide Editor */}
                    <div
                        className={`${
                            mobileTab === "editor" ? "block" : "hidden"
                        } lg:block lg:col-span-5 xl:col-span-5 lg:min-h-0 lg:overflow-y-auto bg-white border-r border-zinc-200/80`}
                    >
                        <div className="max-w-2xl mx-auto p-4 sm:p-6 pb-20 lg:pb-10">
                            <PortfolioPageEditor
                                deck={deck}
                                activeTarget={activeTarget}
                                onUpdateCover={handleUpdateCover}
                                onUpdateProject={handleUpdateProject}
                                onUpdateClosing={handleUpdateClosing}
                                onOpenCropModal={handleOpenCropModal}
                            />
                        </div>
                    </div>

                    {/* Pane 3: Live Scaled Blueprint Preview (1:1 PDF/PPTX proportions) */}
                    <div
                        className={`${
                            mobileTab === "preview" ? "flex-1 flex" : "hidden"
                        } lg:flex lg:col-span-4 xl:col-span-5 lg:min-h-0 flex-col bg-[#edf1f7]`}
                    >
                        <div className="shrink-0 px-4 py-2.5 bg-white/80 backdrop-blur-sm border-b border-zinc-200/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="font-home-mono text-[11px] font-semibold text-zinc-700">
                                    {String(activeSlideIndex + 1).padStart(2, "0")} /{" "}
                                    {String(slides.length).padStart(2, "0")}
                                </span>
                                <span className="text-xs font-medium text-zinc-500 truncate">
                                    {activeSlide?.label}
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setPreviewAllPages((prev) => !prev)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                                        previewAllPages
                                            ? "bg-blue-600 border-blue-600 text-white"
                                            : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                                    }`}
                                >
                                    {previewAllPages ? "1 Halaman" : "Semua Halaman"}
                                </button>
                                {!previewAllPages && (
                                    <div className="inline-flex items-center rounded-full border border-zinc-200 bg-white overflow-hidden">
                                        <button
                                            type="button"
                                            aria-label="Halaman sebelumnya"
                                            disabled={activeSlideIndex <= 0}
                                            onClick={() => selectSlideByIndex(activeSlideIndex - 1)}
                                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer"
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="Halaman berikutnya"
                                            disabled={activeSlideIndex >= slides.length - 1}
                                            onClick={() => selectSlideByIndex(activeSlideIndex + 1)}
                                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-30 cursor-pointer"
                                        >
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                            {previewAllPages ? (
                                slides.map((slide, idx) => (
                                    <div key={slide.id} className="space-y-2">
                                        <div className="flex items-center justify-between px-1">
                                            <span className="font-home-mono text-[11px] font-semibold text-zinc-500">
                                                Halaman {String(idx + 1).padStart(2, "0")} · {slide.label}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    selectSlideByIndex(idx);
                                                    setPreviewAllPages(false);
                                                }}
                                                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                                            >
                                                Edit halaman ini
                                            </button>
                                        </div>
                                        <SlideBlueprintCanvas slide={slide} />
                                    </div>
                                ))
                            ) : (
                                activeSlide && (
                                    <div className="min-h-full flex flex-col items-center justify-center">
                                        <SlideBlueprintCanvas slide={activeSlide} />
                                        <p className="mt-3 font-home-mono text-[11px] text-zinc-500 text-center">
                                            Skala presisi {pageDims.sizeBadge} · Hasil PDF &amp; PPTX mengikuti tata letak ini
                                        </p>
                                    </div>
                                )
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Wajib Format Awal atau Ganti Format / Palet & Font */}
            {(!deck.hasChosenFormat || setupModalTab !== null) && !isFetchingSaved && (
                <PageSetupModal
                    initialConfig={deck.pageConfig}
                    initialTab={!deck.hasChosenFormat ? "format" : setupModalTab ?? "format"}
                    isInitialGate={!deck.hasChosenFormat}
                    onApply={handleApplyPageConfig}
                    onClose={() => setSetupModalTab(null)}
                />
            )}

            {/* Overlay persiapan crop gambar cloud */}
            {isPreparingCrop && (
                <div className="fixed inset-0 z-[80] bg-zinc-950/40 backdrop-blur-xs flex items-center justify-center">
                    <div className="bg-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 text-sm font-medium text-zinc-800">
                        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                        <span>Mempersiapkan editor crop gambar...</span>
                    </div>
                </div>
            )}

            {/* Modal Cropper Rasio Presisi untuk Foto Cover & Slot Bento */}
            {cropRequest && (
                <QRImageEditorModal
                    imageUrl={cropRequest.imageUrl}
                    aspectRatio={cropRequest.aspectRatio}
                    cropShape={cropRequest.shape}
                    squareCrop={cropRequest.aspectRatio === 1}
                    targetLabel={cropRequest.targetLabel}
                    styleLabel="Portfolio Bento"
                    ratioLabel={cropRequest.ratioLabel}
                    recommendedSizeText={`Output JPEG optimal · Rasio ${cropRequest.ratioLabel}`}
                    outputFormat="jpeg"
                    maxSide={1280}
                    maxChars={320000}
                    onClose={() => setCropRequest(null)}
                    onSave={(processed) => {
                        cropRequest.onComplete(processed);
                        setCropRequest(null);
                    }}
                />
            )}
        </div>
    );
}
