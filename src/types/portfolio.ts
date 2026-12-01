// Portfolio Deck v2 Interfaces & Legacy v1 Compatibility

export type DeckOrientation = "portrait" | "landscape";
export type DeckPageSize = "a4" | "widescreen_16_9" | "letter";
export type DeckStyleId =
    | "swiss_editorial"
    | "warm_atelier"
    | "monochrome_studio"
    | "tech_terminal"
    | "neo_brutalism"
    | "comic_pop";

export type PortfolioFontId =
    | "plus_jakarta_sans"
    | "inter"
    | "dm_sans"
    | "outfit"
    | "lora"
    | "jetbrains_mono"
    | "space_grotesk"
    | "chakra_petch"
    | "ibm_plex_mono"
    | "syne"
    | "space_mono"
    | "fredoka"
    | "comic_neue";

export interface PortfolioTypographyConfig {
    primaryFont: PortfolioFontId;
    secondaryFont: PortfolioFontId;
    metaFont: PortfolioFontId;
}

export interface PortfolioColorPalette {
    primary: string;     // Aksen utama (tombol, bar aksen, tautan aktif)
    secondary: string;   // Teks sekunder & deskripsi
    surface: string;     // Latar halaman utama
    cardSurface: string; // Latar kartu, panel & chip
    text: string;        // Teks tinta utama (heading, nama)
}

export interface PortfolioDeckConfig {
    orientation: DeckOrientation;
    size: DeckPageSize;
    styleId: DeckStyleId;
    accentColor: string;
    palette: PortfolioColorPalette;
    typography: PortfolioTypographyConfig;
    showPageNumbers: boolean;
    showFooterBrand: boolean;
}

export interface PortfolioImageItem {
    id: string;
    url: string;
    caption?: string;
}

export interface PortfolioProjectPage {
    id: string;
    projectType: string;
    title: string;
    description: string;
    dateMode: "single" | "range";
    startDate: string; // Format YYYY-MM atau teks terformat
    endDate?: string;  // Format YYYY-MM
    isOngoing?: boolean;
    tools?: string;
    projectUrl?: string;
    repositoryUrl?: string;
    images: PortfolioImageItem[]; // Maksimal 4 gambar per halaman proyek
}

export interface PortfolioEducation {
    id: string;
    institution: string;
    degree: string;
    year: string;
}

export interface PortfolioCoverData {
    profilePhoto: string;
    fullName: string;
    portfolioTitle: string;
    roleTitle: string;
    summary: string;
    email: string;
    phone: string;
    location: string;
    website?: string;
    linkedin?: string;
    github?: string;
    skills: string[];
    education: PortfolioEducation[];
}

export interface PortfolioClosingData {
    headline: string;
    message: string;
    ctaLabel?: string;
    ctaUrl?: string;
    repeatContacts: boolean;
}

export interface PortfolioDeckData {
    schemaVersion: 2;
    hasChosenFormat: boolean;
    pageConfig: PortfolioDeckConfig;
    cover: PortfolioCoverData;
    projects: PortfolioProjectPage[];
    closing: PortfolioClosingData;
}

// Legacy v1 interfaces retained for migration & compatibility
export interface PortfolioProject {
    id: string;
    title: string;
    category: string;
    description: string;
    techStack: string;
    projectUrl?: string;
    repositoryUrl?: string;
    imageUrl?: string;
}

export interface PortfolioData {
    profilePhoto: string;
    fullName: string;
    title: string;
    email: string;
    phone: string;
    location: string;
    website?: string;
    linkedin?: string;
    github?: string;
    summary: string;
    projects: PortfolioProject[];
    skills: string[];
    education: PortfolioEducation[];
    themeColor?: string;
}

export const PORTFOLIO_MAX_PROJECTS = 15;
export const PORTFOLIO_MAX_IMAGES_PER_PROJECT = 4;
export const PORTFOLIO_MAX_SKILLS = 8;
export const PORTFOLIO_MAX_EDUCATION = 3;

export const PROJECT_TYPE_PRESETS = [
    "UI/UX Design",
    "Web / App",
    "Branding & Visual",
    "Riset & Analisis",
    "Produk & Arsitektur",
    "Fotografi & Media",
] as const;

export const DEFAULT_PALETTE_BY_STYLE: Record<DeckStyleId, PortfolioColorPalette> = {
    swiss_editorial: {
        primary: "#2563EB",
        secondary: "#475569",
        surface: "#FFFFFF",
        cardSurface: "#F8FAFC",
        text: "#0F172A",
    },
    warm_atelier: {
        primary: "#B4532A",
        secondary: "#57534E",
        surface: "#F8F6F1",
        cardSurface: "#EFECE4",
        text: "#181614",
    },
    monochrome_studio: {
        primary: "#3B82F6",
        secondary: "#CBD5E1",
        surface: "#111318",
        cardSurface: "#1A1D24",
        text: "#F8FAFC",
    },
    tech_terminal: {
        primary: "#10B981",
        secondary: "#94A3B8",
        surface: "#0B0F17",
        cardSurface: "#131A26",
        text: "#E2E8F0",
    },
    neo_brutalism: {
        primary: "#FACC15",
        secondary: "#334155",
        surface: "#FBFBF9",
        cardSurface: "#FFFFFF",
        text: "#111827",
    },
    comic_pop: {
        primary: "#E11D48",
        secondary: "#334155",
        surface: "#FFFDF5",
        cardSurface: "#FEF3C7",
        text: "#18181B",
    },
};

export const DEFAULT_TYPOGRAPHY_BY_STYLE: Record<DeckStyleId, PortfolioTypographyConfig> = {
    swiss_editorial: {
        primaryFont: "plus_jakarta_sans",
        secondaryFont: "inter",
        metaFont: "jetbrains_mono",
    },
    warm_atelier: {
        primaryFont: "lora",
        secondaryFont: "dm_sans",
        metaFont: "jetbrains_mono",
    },
    monochrome_studio: {
        primaryFont: "outfit",
        secondaryFont: "inter",
        metaFont: "jetbrains_mono",
    },
    tech_terminal: {
        primaryFont: "space_grotesk",
        secondaryFont: "inter",
        metaFont: "ibm_plex_mono",
    },
    neo_brutalism: {
        primaryFont: "syne",
        secondaryFont: "dm_sans",
        metaFont: "space_mono",
    },
    comic_pop: {
        primaryFont: "fredoka",
        secondaryFont: "comic_neue",
        metaFont: "space_mono",
    },
};

const VALID_STYLE_IDS = new Set<DeckStyleId>([
    "swiss_editorial",
    "warm_atelier",
    "monochrome_studio",
    "tech_terminal",
    "neo_brutalism",
    "comic_pop",
]);

const VALID_FONT_IDS = new Set<PortfolioFontId>([
    "plus_jakarta_sans",
    "inter",
    "dm_sans",
    "outfit",
    "lora",
    "jetbrains_mono",
    "space_grotesk",
    "chakra_petch",
    "ibm_plex_mono",
    "syne",
    "space_mono",
    "fredoka",
    "comic_neue",
]);

function normalizeStyleId(raw: unknown): DeckStyleId {
    if (typeof raw === "string" && VALID_STYLE_IDS.has(raw as DeckStyleId)) {
        return raw as DeckStyleId;
    }
    return "swiss_editorial";
}

function normalizeFontId(raw: unknown, fallback: PortfolioFontId): PortfolioFontId {
    if (typeof raw === "string" && VALID_FONT_IDS.has(raw as PortfolioFontId)) {
        return raw as PortfolioFontId;
    }
    return fallback;
}

function normalizePaletteHex(raw: unknown, fallback: string): string {
    if (typeof raw === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(raw.trim())) {
        return raw.trim().toUpperCase();
    }
    return fallback;
}

export function createPortfolioItemId(prefix = "item"): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return `${prefix}_${crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyProjectPage(): PortfolioProjectPage {
    return {
        id: createPortfolioItemId("proj"),
        projectType: "UI/UX Design",
        title: "",
        description: "",
        dateMode: "single",
        startDate: "",
        endDate: "",
        isOngoing: false,
        tools: "",
        projectUrl: "",
        repositoryUrl: "",
        images: [],
    };
}

export const initialPortfolioDeckData: PortfolioDeckData = {
    schemaVersion: 2,
    hasChosenFormat: false,
    pageConfig: {
        orientation: "landscape",
        size: "a4",
        styleId: "swiss_editorial",
        accentColor: DEFAULT_PALETTE_BY_STYLE.swiss_editorial.primary,
        palette: { ...DEFAULT_PALETTE_BY_STYLE.swiss_editorial },
        typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE.swiss_editorial },
        showPageNumbers: true,
        showFooterBrand: true,
    },
    cover: {
        profilePhoto: "",
        fullName: "",
        portfolioTitle: "Selected Works",
        roleTitle: "",
        summary: "",
        email: "",
        phone: "",
        location: "",
        website: "",
        linkedin: "",
        github: "",
        skills: [],
        education: [],
    },
    projects: [createEmptyProjectPage()],
    closing: {
        headline: "Terima Kasih Telah Meninjau",
        message: "Saya terbuka untuk diskusi kolaborasi proyek, posisi penuh waktu, maupun konsultasi desain dan pengembangan.",
        ctaLabel: "Hubungi Saya",
        ctaUrl: "",
        repeatContacts: true,
    },
};

export const initialPortfolioData: PortfolioData = {
    profilePhoto: "",
    fullName: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    website: "",
    linkedin: "",
    github: "",
    summary: "",
    projects: [],
    skills: [],
    education: [],
    themeColor: "#2563EB",
};

/**
 * Mengonversi data portfolio v1 maupun parsial v2 menjadi struktur PortfolioDeckData v2 yang valid.
 */
export function normalizePortfolioDeckData(
    raw: unknown,
    options?: { markFormatChosen?: boolean }
): PortfolioDeckData {
    if (!raw || typeof raw !== "object") {
        return {
            ...initialPortfolioDeckData,
            projects: [createEmptyProjectPage()],
        };
    }

    const obj = raw as Record<string, unknown>;

    if (obj.schemaVersion === 2 && obj.cover && obj.pageConfig) {
        const rawConfig = obj.pageConfig as Partial<PortfolioDeckConfig>;
        const styleId = normalizeStyleId(rawConfig.styleId);
        const basePalette = DEFAULT_PALETTE_BY_STYLE[styleId];
        const baseTypo = DEFAULT_TYPOGRAPHY_BY_STYLE[styleId];

        const rawPalette = (rawConfig.palette || {}) as Partial<PortfolioColorPalette>;
        const resolvedPrimary = normalizePaletteHex(
            rawPalette.primary ?? rawConfig.accentColor,
            basePalette.primary
        );
        const palette: PortfolioColorPalette = {
            primary: resolvedPrimary,
            secondary: normalizePaletteHex(rawPalette.secondary, basePalette.secondary),
            surface: normalizePaletteHex(rawPalette.surface, basePalette.surface),
            cardSurface: normalizePaletteHex(rawPalette.cardSurface, basePalette.cardSurface),
            text: normalizePaletteHex(rawPalette.text, basePalette.text),
        };

        const rawTypo = (rawConfig.typography || {}) as Partial<PortfolioTypographyConfig>;
        const typography: PortfolioTypographyConfig = {
            primaryFont: normalizeFontId(rawTypo.primaryFont, baseTypo.primaryFont),
            secondaryFont: normalizeFontId(rawTypo.secondaryFont, baseTypo.secondaryFont),
            metaFont: normalizeFontId(rawTypo.metaFont, baseTypo.metaFont),
        };

        const rawCover = obj.cover as Partial<PortfolioCoverData>;
        const rawClosing = (obj.closing || {}) as Partial<PortfolioClosingData>;
        const rawProjects = Array.isArray(obj.projects) ? obj.projects : [];

        return {
            schemaVersion: 2,
            hasChosenFormat: options?.markFormatChosen ?? (typeof obj.hasChosenFormat === "boolean" ? obj.hasChosenFormat : true),
            pageConfig: {
                orientation: rawConfig.orientation === "portrait" ? "portrait" : "landscape",
                size:
                    rawConfig.size === "widescreen_16_9" || rawConfig.size === "letter"
                        ? rawConfig.size
                        : "a4",
                styleId,
                accentColor: resolvedPrimary,
                palette,
                typography,
                showPageNumbers: rawConfig.showPageNumbers ?? true,
                showFooterBrand: rawConfig.showFooterBrand ?? true,
            },
            cover: {
                profilePhoto: typeof rawCover.profilePhoto === "string" ? rawCover.profilePhoto : "",
                fullName: typeof rawCover.fullName === "string" ? rawCover.fullName : "",
                portfolioTitle: typeof rawCover.portfolioTitle === "string" ? rawCover.portfolioTitle : "Selected Works",
                roleTitle: typeof rawCover.roleTitle === "string" ? rawCover.roleTitle : "",
                summary: typeof rawCover.summary === "string" ? rawCover.summary : "",
                email: typeof rawCover.email === "string" ? rawCover.email : "",
                phone: typeof rawCover.phone === "string" ? rawCover.phone : "",
                location: typeof rawCover.location === "string" ? rawCover.location : "",
                website: typeof rawCover.website === "string" ? rawCover.website : "",
                linkedin: typeof rawCover.linkedin === "string" ? rawCover.linkedin : "",
                github: typeof rawCover.github === "string" ? rawCover.github : "",
                skills: Array.isArray(rawCover.skills)
                    ? rawCover.skills.filter((s): s is string => typeof s === "string").slice(0, PORTFOLIO_MAX_SKILLS)
                    : [],
                education: Array.isArray(rawCover.education)
                    ? rawCover.education.slice(0, PORTFOLIO_MAX_EDUCATION).map((e) => ({
                        id: typeof e?.id === "string" ? e.id : createPortfolioItemId("edu"),
                        institution: typeof e?.institution === "string" ? e.institution : "",
                        degree: typeof e?.degree === "string" ? e.degree : "",
                        year: typeof e?.year === "string" ? e.year : "",
                    }))
                    : [],
            },
            projects: rawProjects.slice(0, PORTFOLIO_MAX_PROJECTS).map((p) => {
                const item = (p || {}) as Partial<PortfolioProjectPage>;
                return {
                    id: typeof item.id === "string" && item.id ? item.id : createPortfolioItemId("proj"),
                    projectType: typeof item.projectType === "string" ? item.projectType : "UI/UX Design",
                    title: typeof item.title === "string" ? item.title : "",
                    description: typeof item.description === "string" ? item.description : "",
                    dateMode: item.dateMode === "range" ? "range" : "single",
                    startDate: typeof item.startDate === "string" ? item.startDate : "",
                    endDate: typeof item.endDate === "string" ? item.endDate : "",
                    isOngoing: Boolean(item.isOngoing),
                    tools: typeof item.tools === "string" ? item.tools : "",
                    projectUrl: typeof item.projectUrl === "string" ? item.projectUrl : "",
                    repositoryUrl: typeof item.repositoryUrl === "string" ? item.repositoryUrl : "",
                    images: Array.isArray(item.images)
                        ? item.images
                            .filter((img): img is PortfolioImageItem => Boolean(img && typeof img.url === "string" && img.url.trim()))
                            .slice(0, PORTFOLIO_MAX_IMAGES_PER_PROJECT)
                            .map((img) => ({
                                id: typeof img.id === "string" && img.id ? img.id : createPortfolioItemId("img"),
                                url: img.url,
                                caption: typeof img.caption === "string" ? img.caption : "",
                            }))
                        : [],
                };
            }),
            closing: {
                headline: typeof rawClosing.headline === "string" ? rawClosing.headline : initialPortfolioDeckData.closing.headline,
                message: typeof rawClosing.message === "string" ? rawClosing.message : initialPortfolioDeckData.closing.message,
                ctaLabel: typeof rawClosing.ctaLabel === "string" ? rawClosing.ctaLabel : "Hubungi Saya",
                ctaUrl: typeof rawClosing.ctaUrl === "string" ? rawClosing.ctaUrl : "",
                repeatContacts: rawClosing.repeatContacts ?? true,
            },
        };
    }

    // Legacy v1 conversion
    const legacy = obj as Partial<PortfolioData>;
    const legacyProjects = Array.isArray(legacy.projects) ? legacy.projects : [];
    const convertedProjects: PortfolioProjectPage[] =
        legacyProjects.length > 0
            ? legacyProjects.slice(0, PORTFOLIO_MAX_PROJECTS).map((proj) => ({
                id: proj.id || createPortfolioItemId("proj"),
                projectType: proj.category || "Proyek",
                title: proj.title || "",
                description: proj.description || "",
                dateMode: "single",
                startDate: "",
                endDate: "",
                isOngoing: false,
                tools: proj.techStack || "",
                projectUrl: proj.projectUrl || "",
                repositoryUrl: proj.repositoryUrl || "",
                images: proj.imageUrl
                    ? [{ id: createPortfolioItemId("img"), url: proj.imageUrl, caption: "" }]
                    : [],
            }))
            : [createEmptyProjectPage()];

    const legacyPrimary = normalizePaletteHex(
        legacy.themeColor,
        DEFAULT_PALETTE_BY_STYLE.swiss_editorial.primary
    );

    return {
        schemaVersion: 2,
        hasChosenFormat: options?.markFormatChosen ?? true,
        pageConfig: {
            orientation: "portrait",
            size: "a4",
            styleId: "swiss_editorial",
            accentColor: legacyPrimary,
            palette: {
                ...DEFAULT_PALETTE_BY_STYLE.swiss_editorial,
                primary: legacyPrimary,
            },
            typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE.swiss_editorial },
            showPageNumbers: true,
            showFooterBrand: true,
        },
        cover: {
            profilePhoto: legacy.profilePhoto || "",
            fullName: legacy.fullName || "",
            portfolioTitle: "Portfolio",
            roleTitle: legacy.title || "",
            summary: legacy.summary || "",
            email: legacy.email || "",
            phone: legacy.phone || "",
            location: legacy.location || "",
            website: legacy.website || "",
            linkedin: legacy.linkedin || "",
            github: legacy.github || "",
            skills: Array.isArray(legacy.skills) ? legacy.skills.slice(0, PORTFOLIO_MAX_SKILLS) : [],
            education: Array.isArray(legacy.education) ? legacy.education.slice(0, PORTFOLIO_MAX_EDUCATION) : [],
        },
        projects: convertedProjects,
        closing: {
            headline: "Terima Kasih Telah Meninjau",
            message: "Silakan hubungi saya melalui kontak berikut untuk diskusi proyek atau peluang kerja.",
            ctaLabel: legacy.website ? "Kunjungi Situs" : legacy.email ? "Kirim Email" : "Hubungi Saya",
            ctaUrl: legacy.website || (legacy.email ? `mailto:${legacy.email}` : ""),
            repeatContacts: true,
        },
    };
}
