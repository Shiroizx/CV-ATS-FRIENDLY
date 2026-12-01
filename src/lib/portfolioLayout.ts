import {
    DEFAULT_PALETTE_BY_STYLE,
    DEFAULT_TYPOGRAPHY_BY_STYLE,
    type DeckOrientation,
    type DeckPageSize,
    type DeckStyleId,
    type PortfolioColorPalette,
    type PortfolioDeckConfig,
    type PortfolioDeckData,
    type PortfolioFontId,
    type PortfolioProjectPage,
    type PortfolioTypographyConfig,
} from "../types/portfolio.ts";
import { pickAccessibleInkOnColor } from "./qrHelpers.ts";
import { parseCommittedHexInput } from "./vcardThemes.ts";

export type FontThemeGroup =
    | "Modern & Editorial"
    | "Tech & Code"
    | "Brutalism"
    | "Comic Pop";

export type FontWeightValue = 400 | 500 | 600 | 700 | 800;

export interface PortfolioFontSpec {
    id: PortfolioFontId;
    label: string;
    category: string;
    themeGroup: FontThemeGroup;
    webCss: string;
    pdfFamily: string;
    pptxFont: string;
    charFactor: number;
    maxWeight: FontWeightValue;
    supportedWeights: readonly FontWeightValue[];
}

export const PORTFOLIO_FONT_CATALOG: Record<PortfolioFontId, PortfolioFontSpec> = {
    plus_jakarta_sans: {
        id: "plus_jakarta_sans",
        label: "Plus Jakarta Sans",
        category: "Modern Sans",
        themeGroup: "Modern & Editorial",
        webCss: '"Plus Jakarta Sans", "Plus Jakarta Sans Variable", system-ui, sans-serif',
        pdfFamily: "Plus Jakarta Sans",
        pptxFont: "Segoe UI",
        charFactor: 0.58,
        maxWeight: 800,
        supportedWeights: [400, 500, 600, 700, 800],
    },
    inter: {
        id: "inter",
        label: "Inter",
        category: "Clean Neutral Sans",
        themeGroup: "Modern & Editorial",
        webCss: '"Inter", system-ui, -apple-system, sans-serif',
        pdfFamily: "Inter",
        pptxFont: "Arial",
        charFactor: 0.55,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    dm_sans: {
        id: "dm_sans",
        label: "DM Sans",
        category: "Geometric Sans",
        themeGroup: "Modern & Editorial",
        webCss: '"DM Sans", system-ui, sans-serif',
        pdfFamily: "DM Sans",
        pptxFont: "Calibri",
        charFactor: 0.56,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    outfit: {
        id: "outfit",
        label: "Outfit",
        category: "Display Geometric",
        themeGroup: "Modern & Editorial",
        webCss: '"Outfit", system-ui, sans-serif',
        pdfFamily: "Outfit",
        pptxFont: "Segoe UI",
        charFactor: 0.57,
        maxWeight: 800,
        supportedWeights: [400, 500, 600, 700, 800],
    },
    lora: {
        id: "lora",
        label: "Lora",
        category: "Editorial Serif",
        themeGroup: "Modern & Editorial",
        webCss: '"Lora", Georgia, serif',
        pdfFamily: "Lora",
        pptxFont: "Georgia",
        charFactor: 0.58,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    jetbrains_mono: {
        id: "jetbrains_mono",
        label: "JetBrains Mono",
        category: "Technical Mono",
        themeGroup: "Tech & Code",
        webCss: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
        pdfFamily: "JetBrains Mono",
        pptxFont: "Consolas",
        charFactor: 0.64,
        maxWeight: 600,
        supportedWeights: [400, 500, 600],
    },
    space_grotesk: {
        id: "space_grotesk",
        label: "Space Grotesk",
        category: "Tech Geometric Sans",
        themeGroup: "Tech & Code",
        webCss: '"Space Grotesk", system-ui, sans-serif',
        pdfFamily: "Space Grotesk",
        pptxFont: "Segoe UI",
        charFactor: 0.59,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    chakra_petch: {
        id: "chakra_petch",
        label: "Chakra Petch",
        category: "Cyber Tech Display",
        themeGroup: "Tech & Code",
        webCss: '"Chakra Petch", system-ui, sans-serif',
        pdfFamily: "Chakra Petch",
        pptxFont: "Trebuchet MS",
        charFactor: 0.6,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    ibm_plex_mono: {
        id: "ibm_plex_mono",
        label: "IBM Plex Mono",
        category: "Code Terminal Mono",
        themeGroup: "Tech & Code",
        webCss: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
        pdfFamily: "IBM Plex Mono",
        pptxFont: "Consolas",
        charFactor: 0.64,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    syne: {
        id: "syne",
        label: "Syne",
        category: "Brutalist Avant Display",
        themeGroup: "Brutalism",
        webCss: '"Syne", system-ui, sans-serif',
        pdfFamily: "Syne",
        pptxFont: "Segoe UI",
        charFactor: 0.68,
        maxWeight: 800,
        supportedWeights: [400, 500, 600, 700, 800],
    },
    space_mono: {
        id: "space_mono",
        label: "Space Mono",
        category: "Brutalist Editorial Mono",
        themeGroup: "Brutalism",
        webCss: '"Space Mono", ui-monospace, monospace',
        pdfFamily: "Space Mono",
        pptxFont: "Consolas",
        charFactor: 0.65,
        maxWeight: 700,
        supportedWeights: [400, 700],
    },
    fredoka: {
        id: "fredoka",
        label: "Fredoka",
        category: "Comic Pop Display",
        themeGroup: "Comic Pop",
        webCss: '"Fredoka", system-ui, sans-serif',
        pdfFamily: "Fredoka",
        pptxFont: "Trebuchet MS",
        charFactor: 0.58,
        maxWeight: 700,
        supportedWeights: [400, 500, 600, 700],
    },
    comic_neue: {
        id: "comic_neue",
        label: "Comic Neue",
        category: "Comic Lettering",
        themeGroup: "Comic Pop",
        webCss: '"Comic Neue", "Comic Sans MS", cursive, sans-serif',
        pdfFamily: "Comic Neue",
        pptxFont: "Comic Sans MS",
        charFactor: 0.56,
        maxWeight: 700,
        supportedWeights: [400, 700],
    },
};

export const PORTFOLIO_FONT_PAIR_PRESETS: Array<{
    id: string;
    name: string;
    description: string;
    typography: PortfolioTypographyConfig;
}> = [
    {
        id: "swiss_modern",
        name: "Swiss Modern",
        description: "Plus Jakarta Sans + Inter + JetBrains",
        typography: { primaryFont: "plus_jakarta_sans", secondaryFont: "inter", metaFont: "jetbrains_mono" },
    },
    {
        id: "editorial_serif",
        name: "Editorial Serif",
        description: "Lora Serif + DM Sans + JetBrains",
        typography: { primaryFont: "lora", secondaryFont: "dm_sans", metaFont: "jetbrains_mono" },
    },
    {
        id: "studio_geometric",
        name: "Studio Geometric",
        description: "Outfit + Inter + JetBrains",
        typography: { primaryFont: "outfit", secondaryFont: "inter", metaFont: "jetbrains_mono" },
    },
    {
        id: "clean_corporate",
        name: "Clean Corporate",
        description: "DM Sans + Inter + Inter",
        typography: { primaryFont: "dm_sans", secondaryFont: "inter", metaFont: "inter" },
    },
    {
        id: "tech_blueprint",
        name: "Tech Blueprint",
        description: "Space Grotesk + Inter + IBM Plex Mono",
        typography: { primaryFont: "space_grotesk", secondaryFont: "inter", metaFont: "ibm_plex_mono" },
    },
    {
        id: "code_terminal",
        name: "Code Terminal",
        description: "Chakra Petch + DM Sans + IBM Plex Mono",
        typography: { primaryFont: "chakra_petch", secondaryFont: "dm_sans", metaFont: "ibm_plex_mono" },
    },
    {
        id: "brutal_concrete",
        name: "Brutalism Concrete",
        description: "Syne + DM Sans + Space Mono",
        typography: { primaryFont: "syne", secondaryFont: "dm_sans", metaFont: "space_mono" },
    },
    {
        id: "comic_issue",
        name: "Comic Issue",
        description: "Fredoka + Comic Neue + Space Mono",
        typography: { primaryFont: "fredoka", secondaryFont: "comic_neue", metaFont: "space_mono" },
    },
];

export const STYLE_COLOR_PALETTE_PRESETS: Record<
    DeckStyleId,
    Array<{ id: string; name: string; palette: PortfolioColorPalette }>
> = {
    swiss_editorial: [
        {
            id: "swiss_cobalt",
            name: "Cobalt Architectural",
            palette: { primary: "#2563EB", secondary: "#475569", surface: "#FFFFFF", cardSurface: "#F8FAFC", text: "#0F172A" },
        },
        {
            id: "swiss_forest",
            name: "Forest Alpine",
            palette: { primary: "#1F5E4B", secondary: "#4B5563", surface: "#FFFFFF", cardSurface: "#F3F7F5", text: "#111827" },
        },
        {
            id: "swiss_vermilion",
            name: "Vermilion Studio",
            palette: { primary: "#C2410C", secondary: "#52525B", surface: "#FAFAFA", cardSurface: "#F4F4F5", text: "#18181B" },
        },
        {
            id: "swiss_ink",
            name: "Monolith Ink",
            palette: { primary: "#18181B", secondary: "#52525B", surface: "#FFFFFF", cardSurface: "#F4F4F5", text: "#09090B" },
        },
    ],
    warm_atelier: [
        {
            id: "atelier_terracotta",
            name: "Kertas & Terracotta",
            palette: { primary: "#B4532A", secondary: "#57534E", surface: "#F8F6F1", cardSurface: "#EFECE4", text: "#181614" },
        },
        {
            id: "atelier_sage",
            name: "Sage & Krim",
            palette: { primary: "#2D5A45", secondary: "#575E58", surface: "#F5F6F2", cardSurface: "#EAECE5", text: "#18201B" },
        },
        {
            id: "atelier_navy",
            name: "Koran & Navy",
            palette: { primary: "#1E3A8A", secondary: "#52525B", surface: "#FAF9F6", cardSurface: "#F1EFEA", text: "#141414" },
        },
    ],
    monochrome_studio: [
        {
            id: "studio_midnight",
            name: "Midnight Cobalt",
            palette: { primary: "#3B82F6", secondary: "#CBD5E1", surface: "#111318", cardSurface: "#1A1D24", text: "#F8FAFC" },
        },
        {
            id: "studio_amber",
            name: "Charcoal Amber",
            palette: { primary: "#D97706", secondary: "#D4D4D8", surface: "#121212", cardSurface: "#1E1E1E", text: "#FAFAFA" },
        },
        {
            id: "studio_emerald",
            name: "Obsidian Sage",
            palette: { primary: "#10B981", secondary: "#D1D5DB", surface: "#0F1715", cardSurface: "#182320", text: "#ECFDF5" },
        },
    ],
    tech_terminal: [
        {
            id: "tech_emerald",
            name: "Terminal Emerald",
            palette: { primary: "#10B981", secondary: "#94A3B8", surface: "#0B0F17", cardSurface: "#131A26", text: "#E2E8F0" },
        },
        {
            id: "tech_cyan",
            name: "Blueprint Cyan",
            palette: { primary: "#06B6D4", secondary: "#94A3B8", surface: "#09101B", cardSurface: "#111B2B", text: "#F1F5F9" },
        },
        {
            id: "tech_solar",
            name: "Compiler Amber",
            palette: { primary: "#F59E0B", secondary: "#A1A1AA", surface: "#0C0D10", cardSurface: "#17191F", text: "#F4F4F5" },
        },
        {
            id: "tech_daylight",
            name: "Daylight Docs",
            palette: { primary: "#0284C7", secondary: "#475569", surface: "#F8FAFC", cardSurface: "#FFFFFF", text: "#0F172A" },
        },
    ],
    neo_brutalism: [
        {
            id: "brutal_yellow",
            name: "Concrete Yellow",
            palette: { primary: "#FACC15", secondary: "#334155", surface: "#FBFBF9", cardSurface: "#FFFFFF", text: "#111827" },
        },
        {
            id: "brutal_terracotta",
            name: "Raw Terracotta",
            palette: { primary: "#DD614C", secondary: "#3F3F46", surface: "#FFFFFF", cardSurface: "#F4F4F5", text: "#111827" },
        },
        {
            id: "brutal_cobalt",
            name: "Bauhaus Cobalt",
            palette: { primary: "#2563EB", secondary: "#334155", surface: "#F8FAFC", cardSurface: "#FEF08A", text: "#09090B" },
        },
        {
            id: "brutal_mint",
            name: "Acid Mint Slab",
            palette: { primary: "#22C55E", secondary: "#3F3F46", surface: "#F4F4F0", cardSurface: "#FFFFFF", text: "#09090B" },
        },
    ],
    comic_pop: [
        {
            id: "comic_crimson",
            name: "Crimson Issue",
            palette: { primary: "#E11D48", secondary: "#334155", surface: "#FFFDF5", cardSurface: "#FEF3C7", text: "#18181B" },
        },
        {
            id: "comic_cyan",
            name: "Heroic Cyan",
            palette: { primary: "#0284C7", secondary: "#334155", surface: "#F8FAFC", cardSurface: "#E0F2FE", text: "#0F172A" },
        },
        {
            id: "comic_zine",
            name: "Ink & Zine Yellow",
            palette: { primary: "#2563EB", secondary: "#3F3F46", surface: "#FFFFFF", cardSurface: "#FEF08A", text: "#09090B" },
        },
        {
            id: "comic_tangerine",
            name: "Tangerine Panel",
            palette: { primary: "#EA580C", secondary: "#3F3F46", surface: "#FFF7ED", cardSurface: "#FFEDD5", text: "#18181B" },
        },
    ],
};

export interface PageDimensionsSpec {
    size: DeckPageSize;
    orientation: DeckOrientation;
    label: string;
    sizeBadge: string;
    widthPt: number;
    heightPt: number;
    widthIn: number;
    heightIn: number;
    aspectRatio: number;
}

export interface DeckStyleTokens {
    id: DeckStyleId;
    name: string;
    description: string;
    pageBg: string;
    surfaceBg: string;
    surfaceAltBg: string;
    borderColor: string;
    inkPrimary: string;
    inkSecondary: string;
    inkMuted: string;
    defaultAccent: string;
    accentInk: string;
    isDark: boolean;
    shapeScale: "soft" | "technical" | "sharp" | "panel";
    strokeWidthPt: number;
    cardStrokeColor: string;
    shadowOffsetPt: number;
    shadowColor: string;
    cardRadiusPt: number;
    buttonRadiusPt: number;
    closingCtaRadiusPt: number;
    chipRadiusPt: number;
    imageRadiusPt: number;
}

export interface DeckTextLimits {
    portfolioTitle: number;
    fullName: number;
    roleTitle: number;
    summary: number;
    projectTitle: number;
    projectDescription: number;
    closingHeadline: number;
    closingMessage: number;
}

export interface BentoSlotRect {
    index: number;
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    aspectRatio: number;
    ratioLabel: string;
    roleLabel: string;
}

export interface BlueprintRectElement {
    kind: "rect";
    id: string;
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    fill?: string;
    stroke?: string;
    strokeWidthPt?: number;
    radiusPt?: number;
}

export interface BlueprintTextElement {
    kind: "text";
    id: string;
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    text: string;
    fontSizePt: number;
    fontFamily: "display" | "body" | "mono";
    fontId?: PortfolioFontId;
    fontWeight: 400 | 500 | 600 | 700 | 800;
    color: string;
    lineHeight?: number;
    align?: "left" | "center" | "right";
    valign?: "top" | "middle";
    href?: string;
    maxLines?: number;
}

export interface BlueprintImageElement {
    kind: "image";
    id: string;
    xPt: number;
    yPt: number;
    wPt: number;
    hPt: number;
    url: string;
    alt: string;
    radiusPt?: number;
    borderColor?: string;
    borderWidthPt?: number;
    caption?: string;
    captionBg?: string;
    captionColor?: string;
    captionFontId?: PortfolioFontId;
    placeholderBg?: string;
    placeholderText?: string;
    placeholderColor?: string;
    placeholderFontId?: PortfolioFontId;
}

export type SlideBlueprintElement =
    | BlueprintRectElement
    | BlueprintTextElement
    | BlueprintImageElement;

export interface SlideBlueprint {
    id: string;
    slideType: "cover" | "project" | "closing";
    pageNumber: number;
    totalPages: number;
    label: string;
    widthPt: number;
    heightPt: number;
    widthIn: number;
    heightIn: number;
    backgroundColor: string;
    elements: SlideBlueprintElement[];
}

export const DECK_PAGE_SIZE_PRESETS: Array<{
    id: DeckPageSize;
    title: string;
    subtitle: string;
    portraitPt: { w: number; h: number };
    landscapePt: { w: number; h: number };
    dimensionsLabel: Record<DeckOrientation, string>;
}> = [
    {
        id: "a4",
        title: "A4 Standar",
        subtitle: "Ideal untuk lamaran kerja, cetak fisik, dan lampiran email profesional.",
        portraitPt: { w: 595.28, h: 841.89 },
        landscapePt: { w: 841.89, h: 595.28 },
        dimensionsLabel: {
            portrait: "210 x 297 mm",
            landscape: "297 x 210 mm",
        },
    },
    {
        id: "widescreen_16_9",
        title: "Widescreen 16:9",
        subtitle: "Proporsi layar lebar modern untuk presentasi PowerPoint dan pitch deck.",
        portraitPt: { w: 540, h: 960 },
        landscapePt: { w: 960, h: 540 },
        dimensionsLabel: {
            portrait: "190.5 x 338.7 mm (9:16)",
            landscape: "338.7 x 190.5 mm (16:9)",
        },
    },
    {
        id: "letter",
        title: "US Letter",
        subtitle: "Format dokumen internasional standar perusahaan multinasional.",
        portraitPt: { w: 612, h: 792 },
        landscapePt: { w: 792, h: 612 },
        dimensionsLabel: {
            portrait: "215.9 x 279.4 mm",
            landscape: "279.4 x 215.9 mm",
        },
    },
];

export const DECK_STYLES: Record<DeckStyleId, DeckStyleTokens> = {
    swiss_editorial: {
        id: "swiss_editorial",
        name: "Swiss Editorial",
        description: "Putih bersih, garis tipis presisi, kontras tinggi tanpa ornamen berlebih.",
        pageBg: "#FFFFFF",
        surfaceBg: "#F8FAFC",
        surfaceAltBg: "#F1F5F9",
        borderColor: "#E2E8F0",
        inkPrimary: "#0F172A",
        inkSecondary: "#334155",
        inkMuted: "#64748B",
        defaultAccent: "#2563EB",
        accentInk: "#FFFFFF",
        isDark: false,
        shapeScale: "soft",
        strokeWidthPt: 0.85,
        cardStrokeColor: "#E2E8F0",
        shadowOffsetPt: 0,
        shadowColor: "#0F172A",
        cardRadiusPt: 12,
        buttonRadiusPt: 6,
        closingCtaRadiusPt: 16,
        chipRadiusPt: 6,
        imageRadiusPt: 8,
    },
    warm_atelier: {
        id: "warm_atelier",
        name: "Warm Atelier",
        description: "Nuansa kertas hangat editorial ala buku portofolio desain & arsitektur.",
        pageBg: "#F8F6F1",
        surfaceBg: "#EFECE4",
        surfaceAltBg: "#E7E2D6",
        borderColor: "#DDD6C7",
        inkPrimary: "#181614",
        inkSecondary: "#403C36",
        inkMuted: "#736B60",
        defaultAccent: "#B4532A",
        accentInk: "#FFFFFF",
        isDark: false,
        shapeScale: "soft",
        strokeWidthPt: 0.85,
        cardStrokeColor: "#DDD6C7",
        shadowOffsetPt: 0,
        shadowColor: "#181614",
        cardRadiusPt: 12,
        buttonRadiusPt: 6,
        closingCtaRadiusPt: 16,
        chipRadiusPt: 6,
        imageRadiusPt: 8,
    },
    monochrome_studio: {
        id: "monochrome_studio",
        name: "Monochrome Studio",
        description: "Latar gelap matte penuh untuk menonjolkan visual UI, fotografi, & karya kreatif.",
        pageBg: "#111318",
        surfaceBg: "#1A1D24",
        surfaceAltBg: "#232832",
        borderColor: "#2D3340",
        inkPrimary: "#F8FAFC",
        inkSecondary: "#CBD5E1",
        inkMuted: "#94A3B8",
        defaultAccent: "#3B82F6",
        accentInk: "#FFFFFF",
        isDark: true,
        shapeScale: "soft",
        strokeWidthPt: 0.85,
        cardStrokeColor: "#2D3340",
        shadowOffsetPt: 0,
        shadowColor: "#000000",
        cardRadiusPt: 12,
        buttonRadiusPt: 6,
        closingCtaRadiusPt: 16,
        chipRadiusPt: 6,
        imageRadiusPt: 8,
    },
    tech_terminal: {
        id: "tech_terminal",
        name: "Tech / Code",
        description: "Estetika blueprint rekayasa & terminal dengan garis teknis siku dan aksen kode presisi.",
        pageBg: "#0B0F17",
        surfaceBg: "#131A26",
        surfaceAltBg: "#1B2536",
        borderColor: "#263244",
        inkPrimary: "#E2E8F0",
        inkSecondary: "#94A3B8",
        inkMuted: "#64748B",
        defaultAccent: "#10B981",
        accentInk: "#09101B",
        isDark: true,
        shapeScale: "technical",
        strokeWidthPt: 1.0,
        cardStrokeColor: "#263244",
        shadowOffsetPt: 0,
        shadowColor: "#09101B",
        cardRadiusPt: 4,
        buttonRadiusPt: 4,
        closingCtaRadiusPt: 4,
        chipRadiusPt: 3,
        imageRadiusPt: 4,
    },
    neo_brutalism: {
        id: "neo_brutalism",
        name: "Neo-Brutalism",
        description: "Sudut tajam 0px, bingkai tinta tebal tegas, & bayangan blok solid kontras tinggi.",
        pageBg: "#FBFBF9",
        surfaceBg: "#FFFFFF",
        surfaceAltBg: "#F1F5F9",
        borderColor: "#111827",
        inkPrimary: "#111827",
        inkSecondary: "#334155",
        inkMuted: "#475569",
        defaultAccent: "#FACC15",
        accentInk: "#111827",
        isDark: false,
        shapeScale: "sharp",
        strokeWidthPt: 1.85,
        cardStrokeColor: "#111827",
        shadowOffsetPt: 3.5,
        shadowColor: "#111827",
        cardRadiusPt: 0,
        buttonRadiusPt: 0,
        closingCtaRadiusPt: 0,
        chipRadiusPt: 0,
        imageRadiusPt: 0,
    },
    comic_pop: {
        id: "comic_pop",
        name: "Comic Pop",
        description: "Panel komik editorial bergaris tinta tegas, kartu ber-frame kontras, & tombol kapsul.",
        pageBg: "#FFFDF5",
        surfaceBg: "#FEF3C7",
        surfaceAltBg: "#FDE68A",
        borderColor: "#18181B",
        inkPrimary: "#18181B",
        inkSecondary: "#334155",
        inkMuted: "#475569",
        defaultAccent: "#E11D48",
        accentInk: "#FFFFFF",
        isDark: false,
        shapeScale: "panel",
        strokeWidthPt: 2.0,
        cardStrokeColor: "#18181B",
        shadowOffsetPt: 3.5,
        shadowColor: "#18181B",
        cardRadiusPt: 6,
        buttonRadiusPt: 10,
        closingCtaRadiusPt: 16,
        chipRadiusPt: 8,
        imageRadiusPt: 6,
    },
};

function expandHex6(raw: string, fallback: string): string {
    const valid = parseCommittedHexInput(raw) || fallback;
    const body = valid.slice(1);
    const full =
        body.length === 3
            ? body.split("").map((ch) => ch + ch).join("")
            : body;
    return `#${full.toUpperCase()}`;
}

function isDarkHexSurface(hex: string): boolean {
    const clean = expandHex6(hex, "#FFFFFF").slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.45;
}

function mixHexColor(hexA: string, hexB: string, ratioB: number): string {
    const a = expandHex6(hexA, "#FFFFFF").slice(1);
    const b = expandHex6(hexB, "#000000").slice(1);
    const mixCh = (i: number) => {
        const va = parseInt(a.slice(i, i + 2), 16);
        const vb = parseInt(b.slice(i, i + 2), 16);
        return Math.round(va + (vb - va) * ratioB)
            .toString(16)
            .padStart(2, "0")
            .toUpperCase();
    };
    return `#${mixCh(0)}${mixCh(2)}${mixCh(4)}`;
}

export function resolveDeckStyleTokens(config: PortfolioDeckConfig): DeckStyleTokens {
    const baseStyle = DECK_STYLES[config.styleId] || DECK_STYLES.swiss_editorial;
    const fallbackPalette = DEFAULT_PALETTE_BY_STYLE[baseStyle.id];
    const p = config.palette || fallbackPalette;

    const primary = expandHex6(p.primary || config.accentColor, fallbackPalette.primary);
    const secondary = expandHex6(p.secondary, fallbackPalette.secondary);
    const surface = expandHex6(p.surface, fallbackPalette.surface);
    const cardSurface = expandHex6(p.cardSurface, fallbackPalette.cardSurface);
    const text = expandHex6(p.text, fallbackPalette.text);

    const surfaceIsDark = isDarkHexSurface(surface);
    const mixedBorder = mixHexColor(surface, text, baseStyle.shapeScale === "technical" ? 0.2 : 0.14);
    const strongOutline = baseStyle.shapeScale === "sharp" || baseStyle.shapeScale === "panel";

    return {
        ...baseStyle,
        pageBg: surface,
        surfaceBg: cardSurface,
        surfaceAltBg: mixHexColor(cardSurface, text, 0.08),
        borderColor: strongOutline ? text : mixedBorder,
        cardStrokeColor: strongOutline ? text : mixedBorder,
        shadowColor: text,
        inkPrimary: text,
        inkSecondary: secondary,
        inkMuted: mixHexColor(secondary, surface, 0.25),
        defaultAccent: primary,
        accentInk: pickAccessibleInkOnColor(primary),
        isDark: surfaceIsDark,
    };
}

export function resolveDeckTypography(config: PortfolioDeckConfig): PortfolioTypographyConfig {
    const fallback = DEFAULT_TYPOGRAPHY_BY_STYLE[config.styleId] || DEFAULT_TYPOGRAPHY_BY_STYLE.swiss_editorial;
    const t = config.typography || fallback;
    return {
        primaryFont: PORTFOLIO_FONT_CATALOG[t.primaryFont] ? t.primaryFont : fallback.primaryFont,
        secondaryFont: PORTFOLIO_FONT_CATALOG[t.secondaryFont] ? t.secondaryFont : fallback.secondaryFont,
        metaFont: PORTFOLIO_FONT_CATALOG[t.metaFont] ? t.metaFont : fallback.metaFont,
    };
}

export function clampFontWeightForFont(
    fontId: PortfolioFontId,
    desiredWeight: BlueprintTextElement["fontWeight"]
): BlueprintTextElement["fontWeight"] {
    const spec = PORTFOLIO_FONT_CATALOG[fontId];
    const weights = spec?.supportedWeights;
    if (!weights || weights.length === 0) {
        return desiredWeight;
    }
    let best = weights[0];
    let bestDist = Math.abs(desiredWeight - best);
    for (const w of weights) {
        const dist = Math.abs(desiredWeight - w);
        if (dist < bestDist || (dist === bestDist && desiredWeight >= 600 && w > best)) {
            best = w;
            bestDist = dist;
        }
    }
    return best;
}

export const DECK_ACCENT_SWATCHES = [
    { name: "Cobalt Blue", value: "#2563EB" },
    { name: "Deep Indigo", value: "#4F46E5" },
    { name: "Forest Sage", value: "#1F5E4B" },
    { name: "Terracotta", value: "#B4532A" },
    { name: "Slate Ink", value: "#334155" },
    { name: "Crimson Brick", value: "#B91C1C" },
    { name: "Amber Ochre", value: "#B45309" },
    { name: "Cyan Teal", value: "#0F766E" },
] as const;

export const PT_PER_INCH = 72;

export function ptToIn(pt: number): number {
    return Number((pt / PT_PER_INCH).toFixed(4));
}

export function resolvePageDimensions(
    size: DeckPageSize,
    orientation: DeckOrientation
): PageDimensionsSpec {
    const preset = DECK_PAGE_SIZE_PRESETS.find((p) => p.id === size) || DECK_PAGE_SIZE_PRESETS[0];
    const dims = orientation === "portrait" ? preset.portraitPt : preset.landscapePt;
    return {
        size: preset.id,
        orientation,
        label: `${preset.title} ${orientation === "portrait" ? "Portrait" : "Landscape"}`,
        sizeBadge: preset.dimensionsLabel[orientation],
        widthPt: dims.w,
        heightPt: dims.h,
        widthIn: ptToIn(dims.w),
        heightIn: ptToIn(dims.h),
        aspectRatio: Number((dims.w / dims.h).toFixed(4)),
    };
}

export function getDeckTextLimits(config: Pick<PortfolioDeckConfig, "size" | "orientation">): DeckTextLimits {
    const compactVertical = config.orientation === "landscape" && config.size === "widescreen_16_9";
    return {
        portfolioTitle: 56,
        fullName: 48,
        roleTitle: 64,
        summary: compactVertical ? 240 : 320,
        projectTitle: 64,
        projectDescription: compactVertical ? 250 : 320,
        closingHeadline: 64,
        closingMessage: compactVertical ? 220 : 280,
    };
}

export function sanitizeExternalUrl(raw?: string): string {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return "";
    if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

export function formatDisplayUrl(raw?: string): string {
    if (!raw) return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
        const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
        const host = parsed.hostname.replace(/^www\./, "");
        const path = parsed.pathname === "/" ? "" : parsed.pathname;
        return `${host}${path}`.replace(/\/$/, "");
    } catch {
        return trimmed.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
    }
}

const MONTH_NAMES_ID = [
    "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
    "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function formatMonthYearToken(value?: string): string {
    if (!value) return "";
    const trimmed = value.trim();
    const ym = trimmed.match(/^(\d{4})-(\d{2})$/);
    if (ym) {
        const monthIdx = Number(ym[2]) - 1;
        const monthLabel = MONTH_NAMES_ID[monthIdx] || ym[2];
        return `${monthLabel} ${ym[1]}`;
    }
    return trimmed;
}

export function formatPortfolioDateLabel(project: Pick<PortfolioProjectPage, "dateMode" | "startDate" | "endDate" | "isOngoing">): string {
    const start = formatMonthYearToken(project.startDate);
    const end = formatMonthYearToken(project.endDate);
    if (project.dateMode === "range") {
        if (!start && !end && !project.isOngoing) return "";
        const right = project.isOngoing ? "Sekarang" : end || "";
        if (start && right) return `${start} - ${right}`;
        return start || right;
    }
    return start;
}

export function formatAspectRatioLabel(ratio: number): string {
    const candidates: Array<[number, string]> = [
        [16 / 9, "16:9"],
        [16 / 10, "16:10"],
        [3 / 2, "3:2"],
        [4 / 3, "4:3"],
        [5 / 4, "5:4"],
        [1, "1:1"],
        [4 / 5, "4:5"],
        [3 / 4, "3:4"],
        [2 / 3, "2:3"],
    ];
    for (const [target, label] of candidates) {
        if (Math.abs(ratio - target) < 0.08) return label;
    }
    return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`;
}

export type BentoLayoutVariant =
    | "classic_split"
    | "gallery_editorial"
    | "cinema_stage"
    | "tech_grid"
    | "brutal_blocks"
    | "comic_panels";

export function getBentoVariantForStyle(styleId: DeckStyleId): BentoLayoutVariant {
    switch (styleId) {
        case "warm_atelier":
            return "gallery_editorial";
        case "monochrome_studio":
            return "cinema_stage";
        case "tech_terminal":
            return "tech_grid";
        case "neo_brutalism":
            return "brutal_blocks";
        case "comic_pop":
            return "comic_panels";
        case "swiss_editorial":
        default:
            return "classic_split";
    }
}

/**
 * Menghitung posisi kotak Grid Bento yang deterministik untuk 1 s/d 4 gambar dengan varian per style.
 */
export function computeBentoSlotRects(
    area: { xPt: number; yPt: number; wPt: number; hPt: number },
    imageCount: number,
    _orientation: DeckOrientation,
    gapPt = 10,
    variant: BentoLayoutVariant = "classic_split"
): BentoSlotRect[] {
    const count = Math.min(4, Math.max(0, imageCount));
    if (count === 0) return [];

    const areaAspect = area.wPt / Math.max(1, area.hPt);

    const makeSlot = (
        index: number,
        xPt: number,
        yPt: number,
        wPt: number,
        hPt: number,
        roleLabel: string
    ): BentoSlotRect => {
        const aspect = Math.max(0.25, wPt / Math.max(1, hPt));
        return {
            index,
            xPt: Number(xPt.toFixed(2)),
            yPt: Number(yPt.toFixed(2)),
            wPt: Number(wPt.toFixed(2)),
            hPt: Number(hPt.toFixed(2)),
            aspectRatio: Number(aspect.toFixed(4)),
            ratioLabel: formatAspectRatioLabel(aspect),
            roleLabel,
        };
    };

    if (count === 1) {
        return [makeSlot(0, area.xPt, area.yPt, area.wPt, area.hPt, "Visual Utama")];
    }

    if (count === 2) {
        if (variant === "cinema_stage" && areaAspect >= 1.25) {
            const leftW = (area.wPt - gapPt) * 0.62;
            const rightW = area.wPt - gapPt - leftW;
            return [
                makeSlot(0, area.xPt, area.yPt, leftW, area.hPt, "Layar Utama"),
                makeSlot(1, area.xPt + leftW + gapPt, area.yPt, rightW, area.hPt, "Panel Samping"),
            ];
        }
        if ((variant === "gallery_editorial" && areaAspect >= 1.05) || areaAspect >= 1.25) {
            const ratio = variant === "brutal_blocks" ? 0.58 : variant === "gallery_editorial" ? 0.54 : 0.5;
            const leftW = (area.wPt - gapPt) * ratio;
            const rightW = area.wPt - gapPt - leftW;
            return [
                makeSlot(0, area.xPt, area.yPt, leftW, area.hPt, "Panel Kiri"),
                makeSlot(1, area.xPt + leftW + gapPt, area.yPt, rightW, area.hPt, "Panel Kanan"),
            ];
        }
        const topRatio = variant === "comic_panels" ? 0.46 : 0.56;
        const topH = (area.hPt - gapPt) * topRatio;
        const botH = area.hPt - gapPt - topH;
        return [
            makeSlot(0, area.xPt, area.yPt, area.wPt, topH, "Sorotan Atas"),
            makeSlot(1, area.xPt, area.yPt + topH + gapPt, area.wPt, botH, "Detail Bawah"),
        ];
    }

    if (count === 3) {
        // Varian Vertikal-Kiri + 2 Kanan bertumpuk (saat area tidak terlalu sempit vertikal)
        if (
            areaAspect >= 0.95 &&
            (variant === "gallery_editorial" ||
                variant === "cinema_stage" ||
                variant === "tech_grid" ||
                variant === "brutal_blocks" ||
                (variant === "comic_panels" && areaAspect > 1.45))
        ) {
            const leftRatio =
                variant === "gallery_editorial"
                    ? 0.56
                    : variant === "cinema_stage"
                      ? 0.54
                      : variant === "tech_grid"
                        ? 0.52
                        : variant === "comic_panels"
                          ? 0.46
                          : 0.5;
            const topRightRatio = variant === "brutal_blocks" ? 0.42 : 0.5;
            const leftW = (area.wPt - gapPt) * leftRatio;
            const rightW = area.wPt - gapPt - leftW;
            const rightX = area.xPt + leftW + gapPt;
            const topH = (area.hPt - gapPt) * topRightRatio;
            const botH = area.hPt - gapPt - topH;
            return [
                makeSlot(0, area.xPt, area.yPt, leftW, area.hPt, "Hero Utama"),
                makeSlot(1, rightX, area.yPt, rightW, topH, "Detail Atas"),
                makeSlot(2, rightX, area.yPt + topH + gapPt, rightW, botH, "Detail Bawah"),
            ];
        }

        // Classic / Comic Strip: 1 Top Pan + 2 Bottom Split
        const topRatio = variant === "comic_panels" ? 0.48 : 0.56;
        const botSplit = variant === "comic_panels" ? 0.45 : 0.57;
        const topH = (area.hPt - gapPt) * topRatio;
        const botH = area.hPt - gapPt - topH;
        const leftW = (area.wPt - gapPt) * botSplit;
        const rightW = area.wPt - gapPt - leftW;
        const botY = area.yPt + topH + gapPt;
        return [
            makeSlot(0, area.xPt, area.yPt, area.wPt, topH, "Hero Utama"),
            makeSlot(1, area.xPt, botY, leftW, botH, "Kartu Kiri"),
            makeSlot(2, area.xPt + leftW + gapPt, botY, rightW, botH, "Kartu Kanan"),
        ];
    }

    // 4 gambar: Cinema Triptych saat area sangat lebar (>= 1.65)
    if (variant === "cinema_stage" && areaAspect >= 1.65) {
        const usableW = area.wPt - gapPt * 2;
        const col1W = usableW * 0.44;
        const col2W = usableW * 0.28;
        const col3W = usableW - col1W - col2W;
        const midTopH = (area.hPt - gapPt) * 0.5;
        const midBotH = area.hPt - gapPt - midTopH;
        const col2X = area.xPt + col1W + gapPt;
        const col3X = col2X + col2W + gapPt;
        return [
            makeSlot(0, area.xPt, area.yPt, col1W, area.hPt, "Hero Panorama"),
            makeSlot(1, col2X, area.yPt, col2W, midTopH, "Detail Atas"),
            makeSlot(2, col2X, area.yPt + midTopH + gapPt, col2W, midBotH, "Detail Bawah"),
            makeSlot(3, col3X, area.yPt, col3W, area.hPt, "Panel Vertikal"),
        ];
    }

    // Uniform 2x2 untuk Tech Grid & Gallery Editorial
    if (variant === "tech_grid" || variant === "gallery_editorial") {
        const halfW = (area.wPt - gapPt) / 2;
        const halfH = (area.hPt - gapPt) / 2;
        return [
            makeSlot(0, area.xPt, area.yPt, halfW, halfH, "Panel 01"),
            makeSlot(1, area.xPt + halfW + gapPt, area.yPt, halfW, halfH, "Panel 02"),
            makeSlot(2, area.xPt, area.yPt + halfH + gapPt, halfW, halfH, "Panel 03"),
            makeSlot(3, area.xPt + halfW + gapPt, area.yPt + halfH + gapPt, halfW, halfH, "Panel 04"),
        ];
    }

    // Asymmetric 2x2 Mosaic (Classic / Brutal / Comic / Cinema Portrait)
    const row1Ratio = variant === "brutal_blocks" ? 0.47 : variant === "comic_panels" ? 0.47 : 0.53;
    const r1Split = variant === "brutal_blocks" ? 0.42 : variant === "comic_panels" ? 0.56 : 0.59;
    const r2Split = variant === "brutal_blocks" ? 0.58 : variant === "comic_panels" ? 0.44 : 0.41;

    const row1H = (area.hPt - gapPt) * row1Ratio;
    const row2H = area.hPt - gapPt - row1H;
    const row2Y = area.yPt + row1H + gapPt;

    const r1LeftW = (area.wPt - gapPt) * r1Split;
    const r1RightW = area.wPt - gapPt - r1LeftW;

    const r2LeftW = (area.wPt - gapPt) * r2Split;
    const r2RightW = area.wPt - gapPt - r2LeftW;

    return [
        makeSlot(0, area.xPt, area.yPt, r1LeftW, row1H, "Hero Kiri Atas"),
        makeSlot(1, area.xPt + r1LeftW + gapPt, area.yPt, r1RightW, row1H, "Detail Kanan Atas"),
        makeSlot(2, area.xPt, row2Y, r2LeftW, row2H, "Detail Kiri Bawah"),
        makeSlot(3, area.xPt + r2LeftW + gapPt, row2Y, r2RightW, row2H, "Sorotan Kanan Bawah"),
    ];
}

export interface ProjectLayoutAreaGeometry {
    margin: number;
    contentX: number;
    contentY: number;
    contentW: number;
    contentH: number;
    bentoArea: { xPt: number; yPt: number; wPt: number; hPt: number };
    variant: BentoLayoutVariant;
}

export function resolveProjectLayoutGeometry(
    config: Pick<PortfolioDeckConfig, "size" | "orientation"> & { styleId?: DeckStyleId }
): ProjectLayoutAreaGeometry {
    const styleId: DeckStyleId = config.styleId || "swiss_editorial";
    const dims = resolvePageDimensions(config.size, config.orientation);
    const margin = dims.heightPt <= 560 ? 34 : 40;
    const contentX = margin;
    const contentY = margin + 34;
    const contentW = dims.widthPt - margin * 2;
    const contentH = dims.heightPt - margin - 20 - contentY;
    const variant = getBentoVariantForStyle(styleId);

    if (config.orientation === "landscape") {
        if (styleId === "warm_atelier") {
            // Galeri Kiri 61% + Narasi Editorial Kanan 39%
            const rightW = Math.round(contentW * 0.36);
            const gutter = 24;
            return {
                margin,
                contentX,
                contentY,
                contentW,
                contentH,
                variant,
                bentoArea: {
                    xPt: contentX,
                    yPt: contentY,
                    wPt: contentW - rightW - gutter,
                    hPt: contentH,
                },
            };
        }
        if (styleId === "monochrome_studio") {
            // Cinema Panorama: Header Top Strip 98pt + Wide Visual Stage di Bawah
            const headerH = 98;
            const gutter = 14;
            return {
                margin,
                contentX,
                contentY,
                contentW,
                contentH,
                variant,
                bentoArea: {
                    xPt: contentX,
                    yPt: contentY + headerH + gutter,
                    wPt: contentW,
                    hPt: contentH - headerH - gutter,
                },
            };
        }
        if (styleId === "tech_terminal") {
            // Tech Blueprint: Spec Header Top 98pt + Sidebar Tools Kiri 25% + Grid Visual Kanan 75%
            const headerH = 98;
            const gutterY = 14;
            const sideW = Math.round(contentW * 0.25);
            const gutterX = 18;
            return {
                margin,
                contentX,
                contentY,
                contentW,
                contentH,
                variant,
                bentoArea: {
                    xPt: contentX + sideW + gutterX,
                    yPt: contentY + headerH + gutterY,
                    wPt: contentW - sideW - gutterX,
                    hPt: contentH - headerH - gutterY,
                },
            };
        }
        if (styleId === "neo_brutalism") {
            // Brutal Poster: Left Slab Column 42% + Right Asymmetric Blocks 58%
            const leftW = Math.round(contentW * 0.42);
            const gutter = 20;
            return {
                margin,
                contentX,
                contentY,
                contentW,
                contentH,
                variant,
                bentoArea: {
                    xPt: contentX + leftW + gutter,
                    yPt: contentY,
                    wPt: contentW - leftW - gutter,
                    hPt: contentH,
                },
            };
        }
        if (styleId === "comic_pop") {
            // Comic Panels: Left Multi-Panel Strip 34% + Right Comic Page 66%
            const leftW = Math.round(contentW * 0.34);
            const gutter = 18;
            return {
                margin,
                contentX,
                contentY,
                contentW,
                contentH,
                variant,
                bentoArea: {
                    xPt: contentX + leftW + gutter,
                    yPt: contentY,
                    wPt: contentW - leftW - gutter,
                    hPt: contentH,
                },
            };
        }

        // swiss_editorial (Default Classic Split)
        const leftW = Math.round(contentW * 0.36);
        const gutter = 24;
        return {
            margin,
            contentX,
            contentY,
            contentW,
            contentH,
            variant,
            bentoArea: {
                xPt: contentX + leftW + gutter,
                yPt: contentY,
                wPt: contentW - leftW - gutter,
                hPt: contentH,
            },
        };
    }

    // Portrait Geometries
    if (styleId === "warm_atelier") {
        // Gallery-First Portrait: Bento Di Atas + Colophon Narasi di Bawah
        const bottomBandH = Math.min(220, Math.round(contentH * 0.32));
        const gutter = 20;
        return {
            margin,
            contentX,
            contentY,
            contentW,
            contentH,
            variant,
            bentoArea: {
                xPt: contentX,
                yPt: contentY,
                wPt: contentW,
                hPt: contentH - bottomBandH - gutter,
            },
        };
    }

    if (styleId === "monochrome_studio" || styleId === "comic_pop") {
        // Sandwiched: Top Compact Title Strip + Middle Center Bento Visuals + Bottom Specs Band
        const topBandH = styleId === "comic_pop" ? 96 : 82;
        const bottomBandH = styleId === "comic_pop" ? Math.min(182, Math.round(contentH * 0.25)) : Math.min(196, Math.round(contentH * 0.27));
        const gutter = 14;
        return {
            margin,
            contentX,
            contentY,
            contentW,
            contentH,
            variant,
            bentoArea: {
                xPt: contentX,
                yPt: contentY + topBandH + gutter,
                wPt: contentW,
                hPt: contentH - topBandH - bottomBandH - gutter * 2,
            },
        };
    }

    if (styleId === "neo_brutalism") {
        // Brutal Portrait: Top Filled Accent Banner Slab + Middle Bento Blocks + Bottom Dual Slab
        const topBannerH = 104;
        const bottomBandH = Math.min(196, Math.round(contentH * 0.27));
        const gutter = 14;
        return {
            margin,
            contentX,
            contentY,
            contentW,
            contentH,
            variant,
            bentoArea: {
                xPt: contentX,
                yPt: contentY + topBannerH + gutter,
                wPt: contentW,
                hPt: contentH - topBannerH - bottomBandH - gutter * 2,
            },
        };
    }

    if (styleId === "tech_terminal") {
        // Tech Portrait: Spec Header + Tools Bar -> Bottom Tech Grid Bento
        const topMetaH = Math.min(242, Math.round(contentH * 0.35));
        const gutter = 16;
        return {
            margin,
            contentX,
            contentY,
            contentW,
            contentH,
            variant,
            bentoArea: {
                xPt: contentX,
                yPt: contentY + topMetaH + gutter,
                wPt: contentW,
                hPt: contentH - topMetaH - gutter,
            },
        };
    }

    // swiss_editorial Portrait default
    const topMetaH = Math.min(228, Math.round(contentH * 0.33));
    const gutter = 18;
    return {
        margin,
        contentX,
        contentY,
        contentW,
        contentH,
        variant,
        bentoArea: {
            xPt: contentX,
            yPt: contentY + topMetaH + gutter,
            wPt: contentW,
            hPt: contentH - topMetaH - gutter,
        },
    };
}

export function resolveProjectBentoSlots(
    config: Pick<PortfolioDeckConfig, "size" | "orientation"> & { styleId?: DeckStyleId },
    imageCount: number
): BentoSlotRect[] {
    const geom = resolveProjectLayoutGeometry(config);
    return computeBentoSlotRects(
        geom.bentoArea,
        imageCount,
        config.orientation,
        10,
        geom.variant
    );
}

function clampText(text: string, limit: number): string {
    const clean = text.trim();
    if (clean.length <= limit) return clean;
    return `${clean.slice(0, limit - 3).trimEnd()}...`;
}

/**
 * Memastikan teks satu baris tidak melebihi lebar kotak wPt pada font web, PDF, maupun PPTX.
 */
export function fitSingleLineText(
    text: string,
    maxWidthPt: number,
    fontSizePt: number,
    fontFamily: "display" | "body" | "mono" = "body",
    explicitFontId?: PortfolioFontId
): string {
    const clean = text.trim();
    if (!clean) return "";
    const charFactor = explicitFontId
        ? PORTFOLIO_FONT_CATALOG[explicitFontId].charFactor
        : fontFamily === "mono"
          ? 0.64
          : fontFamily === "display"
            ? 0.58
            : 0.55;
    const maxChars = Math.max(6, Math.floor((maxWidthPt * 0.94) / (fontSizePt * charFactor)));
    if (clean.length <= maxChars) return clean;
    return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "PF";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function scaleDisplayFontSize(basePt: number, primaryFontId: PortfolioFontId): number {
    if (primaryFontId === "syne" && basePt >= 18) {
        return Number((basePt * 0.86).toFixed(1));
    }
    return basePt;
}

function pushAccentBarWithMark(
    elements: SlideBlueprintElement[],
    params: {
        idPrefix: string;
        xPt: number;
        yPt: number;
        wPt?: number;
        hPt?: number;
        accent: string;
        style: DeckStyleTokens;
    }
) {
    const { idPrefix, xPt, yPt, wPt = 34, hPt = 3.5, accent, style } = params;
    if (style.shapeScale === "sharp") {
        elements.push({
            kind: "rect",
            id: `${idPrefix}_mark_sq`,
            xPt,
            yPt: yPt - 2,
            wPt: 9,
            hPt: 9,
            fill: accent,
            stroke: style.cardStrokeColor,
            strokeWidthPt: 1.4,
            radiusPt: 0,
        });
        elements.push({
            kind: "rect",
            id: idPrefix,
            xPt: xPt + 13,
            yPt: yPt + 1,
            wPt: Math.max(20, wPt - 6),
            hPt: 3,
            fill: style.inkPrimary,
            radiusPt: 0,
        });
        return;
    }
    if (style.shapeScale === "panel") {
        elements.push({
            kind: "rect",
            id: `${idPrefix}_shadow`,
            xPt: xPt + 2,
            yPt: yPt + 2,
            wPt: wPt + 4,
            hPt: 5.5,
            fill: style.shadowColor,
            radiusPt: 2,
        });
        elements.push({
            kind: "rect",
            id: idPrefix,
            xPt,
            yPt,
            wPt: wPt + 4,
            hPt: 5.5,
            fill: accent,
            stroke: style.cardStrokeColor,
            strokeWidthPt: 1.35,
            radiusPt: 2,
        });
        // Risograph corner halftone blocks beside panel bar
        for (let i = 0; i < 3; i += 1) {
            elements.push({
                kind: "rect",
                id: `${idPrefix}_dot_${i}`,
                xPt: xPt + wPt + 10 + i * 7,
                yPt: yPt + 1,
                wPt: 4,
                hPt: 4,
                fill: i === 0 ? accent : style.inkPrimary,
                radiusPt: 2,
            });
        }
        return;
    }
    if (style.shapeScale === "technical") {
        elements.push({
            kind: "rect",
            id: `${idPrefix}_node`,
            xPt,
            yPt: yPt - 1,
            wPt: 6,
            hPt: 6,
            fill: accent,
            radiusPt: 1,
        });
        elements.push({
            kind: "rect",
            id: idPrefix,
            xPt: xPt + 10,
            yPt: yPt + 1,
            wPt: wPt,
            hPt: 2,
            fill: style.cardStrokeColor,
            radiusPt: 0,
        });
        return;
    }
    elements.push({
        kind: "rect",
        id: idPrefix,
        xPt,
        yPt,
        wPt,
        hPt,
        fill: accent,
        radiusPt: 2,
    });
}

function pushFramedCard(
    elements: SlideBlueprintElement[],
    params: {
        id: string;
        xPt: number;
        yPt: number;
        wPt: number;
        hPt: number;
        style: DeckStyleTokens;
        accent: string;
        fill?: string;
        strokeWidthPt?: number;
        withTechRail?: boolean;
    }
) {
    const {
        id,
        xPt,
        yPt,
        wPt,
        hPt,
        style,
        accent,
        fill = style.surfaceBg,
        strokeWidthPt = style.strokeWidthPt,
        withTechRail = false,
    } = params;

    if (style.shadowOffsetPt > 0) {
        elements.push({
            kind: "rect",
            id: `${id}_shadow`,
            xPt: xPt + style.shadowOffsetPt,
            yPt: yPt + style.shadowOffsetPt,
            wPt,
            hPt,
            fill: style.shadowColor,
            radiusPt: style.cardRadiusPt,
        });
    }

    elements.push({
        kind: "rect",
        id,
        xPt,
        yPt,
        wPt,
        hPt,
        fill,
        stroke: style.cardStrokeColor,
        strokeWidthPt,
        radiusPt: style.cardRadiusPt,
    });

    if (withTechRail && style.shapeScale === "technical" && hPt >= 28) {
        elements.push({
            kind: "rect",
            id: `${id}_rail`,
            xPt: xPt + 0.5,
            yPt: yPt + 6,
            wPt: 3,
            hPt: hPt - 12,
            fill: accent,
            radiusPt: 1.5,
        });
    }
}

function pushFramedButton(
    elements: SlideBlueprintElement[],
    params: {
        id: string;
        xPt: number;
        yPt: number;
        wPt: number;
        hPt: number;
        fill: string;
        stroke: string;
        radiusPt: number;
        style: DeckStyleTokens;
    }
) {
    const { id, xPt, yPt, wPt, hPt, fill, stroke, radiusPt, style } = params;
    if (style.shadowOffsetPt > 0) {
        const btnShadowOffset = Math.min(3, style.shadowOffsetPt);
        elements.push({
            kind: "rect",
            id: `${id}_shadow`,
            xPt: xPt + btnShadowOffset,
            yPt: yPt + btnShadowOffset,
            wPt,
            hPt,
            fill: style.shadowColor,
            radiusPt,
        });
    }
    elements.push({
        kind: "rect",
        id,
        xPt,
        yPt,
        wPt,
        hPt,
        fill,
        stroke,
        strokeWidthPt: style.shapeScale === "sharp" || style.shapeScale === "panel" ? style.strokeWidthPt : 0.75,
        radiusPt,
    });
}

function layoutBadgeChips(params: {
    prefix: string;
    items: string[];
    xPt: number;
    yPt: number;
    maxW: number;
    maxRows?: number;
    fontSizePt: number;
    fontFamily: "body" | "mono";
    fontId: PortfolioFontId;
    fill: string;
    stroke: string;
    strokeWidthPt?: number;
    textColor: string;
    radiusPt?: number;
}): { elements: SlideBlueprintElement[]; bottomY: number } {
    const elements: SlideBlueprintElement[] = [];
    const {
        prefix,
        items,
        xPt,
        yPt,
        maxW,
        maxRows = 2,
        fontSizePt,
        fontFamily,
        fontId,
        fill,
        stroke,
        strokeWidthPt = 0.75,
        textColor,
        radiusPt = 4,
    } = params;

    const cleanItems = items.map((i) => i.trim()).filter(Boolean);
    if (cleanItems.length === 0) return { elements, bottomY: yPt };

    const padX = 8;
    const chipH = fontSizePt + 9;
    const gapX = 6;
    const gapY = 6;
    const specFactor = PORTFOLIO_FONT_CATALOG[fontId]?.charFactor ?? (fontFamily === "mono" ? 0.64 : 0.56);
    const charW = fontSizePt * specFactor;

    let cursorX = xPt;
    let cursorY = yPt;
    let rowIndex = 0;

    cleanItems.forEach((label, idx) => {
        const estW = Math.min(maxW, Math.max(36, Math.ceil(label.length * charW + padX * 2)));
        if (cursorX > xPt && cursorX + estW > xPt + maxW) {
            rowIndex += 1;
            if (rowIndex >= maxRows) return;
            cursorX = xPt;
            cursorY += chipH + gapY;
        }
        if (rowIndex >= maxRows) return;

        elements.push({
            kind: "rect",
            id: `${prefix}_bg_${idx}`,
            xPt: cursorX,
            yPt: cursorY,
            wPt: estW,
            hPt: chipH,
            fill,
            stroke,
            strokeWidthPt,
            radiusPt,
        });
        elements.push({
            kind: "text",
            id: `${prefix}_txt_${idx}`,
            xPt: cursorX,
            yPt: cursorY,
            wPt: estW,
            hPt: chipH,
            text: label,
            fontSizePt,
            fontFamily,
            fontWeight: 600,
            color: textColor,
            align: "center",
            valign: "middle",
            maxLines: 1,
        });
        cursorX += estW + gapX;
    });

    return {
        elements,
        bottomY: elements.length > 0 ? cursorY + chipH : yPt,
    };
}

function buildChromeElements(params: {
    slideId: string;
    eyebrow: string;
    pageNumber: number;
    totalPages: number;
    deck: PortfolioDeckData;
    dims: PageDimensionsSpec;
    style: DeckStyleTokens;
    typography: PortfolioTypographyConfig;
    margin: number;
}): SlideBlueprintElement[] {
    const { slideId, eyebrow, pageNumber, totalPages, deck, dims, style, typography, margin } = params;
    const contentW = dims.widthPt - margin * 2;
    const pageLabel = `${String(pageNumber).padStart(2, "0")} / ${String(totalPages).padStart(2, "0")}`;
    const footerLeft = [deck.cover.fullName.trim(), deck.cover.portfolioTitle.trim()]
        .filter(Boolean)
        .join(" · ");

    const rawEyebrow =
        style.shapeScale === "technical"
            ? `// ${eyebrow.toUpperCase()}`
            : eyebrow.toUpperCase();
    const formattedEyebrow = fitSingleLineText(
        rawEyebrow,
        contentW - 84,
        8,
        "mono",
        typography.metaFont
    );
    const ruleThickness =
        style.shapeScale === "sharp" || style.shapeScale === "panel"
            ? 1.75
            : style.shapeScale === "technical"
              ? 1
              : 0.75;
    const ruleColor = style.shapeScale === "sharp" || style.shapeScale === "panel"
        ? style.cardStrokeColor
        : style.borderColor;

    const items: SlideBlueprintElement[] = [];

    // Tech blueprint registration L-brackets in outer safe corners
    if (style.shapeScale === "technical") {
        const bx = Math.max(14, margin - 14);
        const by = Math.max(14, margin - 10);
        const rx = Math.min(dims.widthPt - 14, dims.widthPt - margin + 14);
        const ry = Math.min(dims.heightPt - 14, dims.heightPt - margin + 10);
        items.push(
            { kind: "rect", id: `${slideId}_brk_tl_h`, xPt: bx, yPt: by, wPt: 10, hPt: 1.5, fill: style.defaultAccent },
            { kind: "rect", id: `${slideId}_brk_tl_v`, xPt: bx, yPt: by, wPt: 1.5, hPt: 10, fill: style.defaultAccent },
            { kind: "rect", id: `${slideId}_brk_br_h`, xPt: rx - 10, yPt: ry - 1.5, wPt: 10, hPt: 1.5, fill: style.defaultAccent },
            { kind: "rect", id: `${slideId}_brk_br_v`, xPt: rx - 1.5, yPt: ry - 10, wPt: 1.5, hPt: 10, fill: style.defaultAccent }
        );
    }

    items.push(
        {
            kind: "text",
            id: `${slideId}_eyebrow`,
            xPt: margin,
            yPt: margin,
            wPt: contentW - 80,
            hPt: 14,
            text: formattedEyebrow,
            fontSizePt: 8,
            fontFamily: "mono",
            fontWeight: 600,
            color: style.shapeScale === "technical" ? style.defaultAccent : style.inkMuted,
            maxLines: 1,
        },
        {
            kind: "rect",
            id: `${slideId}_top_rule`,
            xPt: margin,
            yPt: margin + 18,
            wPt: contentW,
            hPt: ruleThickness,
            fill: ruleColor,
        }
    );

    if (deck.pageConfig.showPageNumbers) {
        items.push({
            kind: "text",
            id: `${slideId}_page_num`,
            xPt: dims.widthPt - margin - 74,
            yPt: margin,
            wPt: 74,
            hPt: 14,
            text: pageLabel,
            fontSizePt: 8,
            fontFamily: "mono",
            fontWeight: 600,
            color: style.inkMuted,
            align: "right",
            maxLines: 1,
        });
    }

    const footerY = dims.heightPt - margin - 11;
    items.push({
        kind: "rect",
        id: `${slideId}_bottom_rule`,
        xPt: margin,
        yPt: footerY - 6,
        wPt: contentW,
        hPt: style.shapeScale === "sharp" || style.shapeScale === "panel" ? 1.5 : 0.5,
        fill: ruleColor,
    });

    if (footerLeft) {
        items.push({
            kind: "text",
            id: `${slideId}_footer_left`,
            xPt: margin,
            yPt: footerY,
            wPt: contentW - 110,
            hPt: 12,
            text: fitSingleLineText(footerLeft, contentW - 110, 7.5, "mono", typography.metaFont),
            fontSizePt: 7.5,
            fontFamily: "mono",
            fontWeight: 400,
            color: style.inkMuted,
            maxLines: 1,
        });
    }

    if (deck.pageConfig.showFooterBrand) {
        items.push({
            kind: "text",
            id: `${slideId}_footer_brand`,
            xPt: dims.widthPt - margin - 104,
            yPt: footerY,
            wPt: 104,
            hPt: 12,
            text: "FreeBuild CV",
            fontSizePt: 7.5,
            fontFamily: "mono",
            fontWeight: 500,
            color: style.inkMuted,
            align: "right",
            maxLines: 1,
        });
    }

    return items;
}

interface CoverContactRow {
    label: string;
    value: string;
    href?: string;
}

function pushProfilePhoto(
    elements: SlideBlueprintElement[],
    params: {
        xPt: number;
        yPt: number;
        size: number;
        cover: PortfolioDeckData["cover"];
        fullName: string;
        style: DeckStyleTokens;
        typography: PortfolioTypographyConfig;
    }
) {
    const { xPt, yPt, size, cover, fullName, style, typography } = params;
    if (style.shadowOffsetPt > 0) {
        elements.push({
            kind: "rect",
            id: "cover_photo_shadow",
            xPt: xPt + Math.min(3, style.shadowOffsetPt),
            yPt: yPt + Math.min(3, style.shadowOffsetPt),
            wPt: size,
            hPt: size,
            fill: style.shadowColor,
            radiusPt: style.imageRadiusPt,
        });
    }
    elements.push({
        kind: "image",
        id: "cover_photo",
        xPt,
        yPt,
        wPt: size,
        hPt: size,
        url: cover.profilePhoto,
        alt: fullName,
        radiusPt: style.imageRadiusPt,
        borderColor: style.cardStrokeColor,
        borderWidthPt: style.strokeWidthPt,
        placeholderBg: style.surfaceAltBg,
        placeholderText: getInitials(fullName),
        placeholderColor: style.inkPrimary,
        placeholderFontId: typography.metaFont,
        captionFontId: typography.secondaryFont,
    });
}

function pushContactListRows(
    elements: SlideBlueprintElement[],
    params: {
        idPrefix: string;
        contacts: CoverContactRow[];
        xPt: number;
        startY: number;
        rowW: number;
        maxBottomY: number;
        style: DeckStyleTokens;
        typography: PortfolioTypographyConfig;
        accent: string;
        inlineMode?: boolean;
        stepY?: number;
        labelW?: number;
    }
): number {
    const {
        idPrefix,
        contacts,
        xPt,
        startY,
        rowW,
        maxBottomY,
        style,
        typography,
        accent,
        inlineMode = true,
        stepY = inlineMode ? 19 : 27,
        labelW = 58,
    } = params;

    let y = startY;
    contacts.slice(0, 6).forEach((row, idx) => {
        if (y + (inlineMode ? 14 : 23) > maxBottomY) return;
        if (inlineMode) {
            elements.push({
                kind: "text",
                id: `${idPrefix}_lbl_${idx}`,
                xPt,
                yPt: y,
                wPt: labelW,
                hPt: 14,
                text: row.label,
                fontSizePt: 8,
                fontFamily: "mono",
                fontWeight: 500,
                color: style.inkMuted,
                maxLines: 1,
            });
            elements.push({
                kind: "text",
                id: `${idPrefix}_val_${idx}`,
                xPt: xPt + labelW + 4,
                yPt: y,
                wPt: rowW - labelW - 4,
                hPt: 14,
                text: fitSingleLineText(row.value, rowW - labelW - 4, 8.5, "body", typography.secondaryFont),
                fontSizePt: 8.5,
                fontFamily: "body",
                fontWeight: 500,
                color: row.href ? accent : style.inkPrimary,
                href: row.href,
                maxLines: 1,
            });
        } else {
            elements.push({
                kind: "text",
                id: `${idPrefix}_lbl_${idx}`,
                xPt,
                yPt: y,
                wPt: rowW,
                hPt: 11,
                text: row.label,
                fontSizePt: 7.5,
                fontFamily: "mono",
                fontWeight: 500,
                color: style.inkMuted,
                maxLines: 1,
            });
            elements.push({
                kind: "text",
                id: `${idPrefix}_val_${idx}`,
                xPt,
                yPt: y + 11,
                wPt: rowW,
                hPt: 13,
                text: fitSingleLineText(row.value, rowW, 8.5, "body", typography.secondaryFont),
                fontSizePt: 8.5,
                fontFamily: "body",
                fontWeight: 500,
                color: row.href ? accent : style.inkPrimary,
                href: row.href,
                maxLines: 1,
            });
        }
        y += stepY;
    });
    return y;
}

function pushEducationBlock(
    elements: SlideBlueprintElement[],
    params: {
        cover: PortfolioDeckData["cover"];
        projectCount: number;
        xPt: number;
        startY: number;
        wPt: number;
        maxBottomY: number;
        style: DeckStyleTokens;
        typography: PortfolioTypographyConfig;
        accent: string;
        showEmptyFallback?: boolean;
        compact?: boolean;
    }
) {
    const {
        cover,
        projectCount,
        xPt,
        startY,
        wPt,
        maxBottomY,
        style,
        typography,
        accent,
        showEmptyFallback = true,
        compact = false,
    } = params;

    let eY = startY;
    if (cover.education.length > 0) {
        const step = compact ? 28 : 42;
        cover.education.slice(0, compact ? 2 : 3).forEach((edu, idx) => {
            if (eY + (compact ? 24 : 36) > maxBottomY) return;
            elements.push({
                kind: "text",
                id: `cover_edu_inst_${idx}`,
                xPt,
                yPt: eY,
                wPt,
                hPt: 14,
                text: fitSingleLineText(edu.institution || "Institusi", wPt, compact ? 9 : 9.5, "display", typography.primaryFont),
                fontSizePt: compact ? 9 : 9.5,
                fontFamily: "display",
                fontWeight: 700,
                color: style.inkPrimary,
                maxLines: 1,
            });
            if (compact) {
                const sub = [edu.degree, edu.year].filter(Boolean).join(" · ");
                if (sub) {
                    elements.push({
                        kind: "text",
                        id: `cover_edu_sub_${idx}`,
                        xPt,
                        yPt: eY + 13,
                        wPt,
                        hPt: 12,
                        text: fitSingleLineText(sub, wPt, 8, "body", typography.secondaryFont),
                        fontSizePt: 8,
                        fontFamily: "body",
                        fontWeight: 400,
                        color: style.inkSecondary,
                        maxLines: 1,
                    });
                }
            } else {
                if (edu.degree) {
                    elements.push({
                        kind: "text",
                        id: `cover_edu_deg_${idx}`,
                        xPt,
                        yPt: eY + 14,
                        wPt,
                        hPt: 13,
                        text: fitSingleLineText(edu.degree, wPt, 8.5, "body", typography.secondaryFont),
                        fontSizePt: 8.5,
                        fontFamily: "body",
                        fontWeight: 400,
                        color: style.inkSecondary,
                        maxLines: 1,
                    });
                }
                if (edu.year) {
                    elements.push({
                        kind: "text",
                        id: `cover_edu_yr_${idx}`,
                        xPt,
                        yPt: eY + 26,
                        wPt,
                        hPt: 12,
                        text: edu.year,
                        fontSizePt: 7.5,
                        fontFamily: "mono",
                        fontWeight: 400,
                        color: style.inkMuted,
                        maxLines: 1,
                    });
                }
            }
            eY += step;
        });
    } else if (showEmptyFallback && eY + 64 <= maxBottomY) {
        elements.push({
            kind: "text",
            id: "cover_projects_stat",
            xPt,
            yPt: eY,
            wPt,
            hPt: 36,
            text: `${projectCount}`,
            fontSizePt: scaleDisplayFontSize(28, typography.primaryFont),
            fontFamily: "display",
            fontWeight: 800,
            color: accent,
            maxLines: 1,
        });
        elements.push({
            kind: "text",
            id: "cover_projects_stat_lbl",
            xPt,
            yPt: eY + 38,
            wPt,
            hPt: 30,
            text: "Proyek pilihan terdokumentasi di dalam deck portofolio ini.",
            fontSizePt: 8.5,
            fontFamily: "body",
            fontWeight: 400,
            color: style.inkSecondary,
            lineHeight: 1.35,
            maxLines: 2,
        });
    }
}

function buildCoverSlide(
    deck: PortfolioDeckData,
    dims: PageDimensionsSpec,
    style: DeckStyleTokens,
    typography: PortfolioTypographyConfig,
    accent: string,
    totalPages: number
): SlideBlueprint {
    const margin = dims.heightPt <= 560 ? 34 : 40;
    const contentX = margin;
    const contentY = margin + 34;
    const contentW = dims.widthPt - margin * 2;
    const contentH = dims.heightPt - margin - 20 - contentY;
    const limits = getDeckTextLimits(deck.pageConfig);
    const { cover } = deck;

    const elements: SlideBlueprintElement[] = buildChromeElements({
        slideId: "cover",
        eyebrow: cover.portfolioTitle || "Portfolio Dossier",
        pageNumber: 1,
        totalPages,
        deck,
        dims,
        style,
        typography,
        margin,
    });

    const fullName = clampText(cover.fullName || "Nama Lengkap", limits.fullName);
    const portfolioTitle = clampText(cover.portfolioTitle || "Selected Works", limits.portfolioTitle);
    const roleTitle = clampText(cover.roleTitle || "Desainer Produk & Pengembang Web", limits.roleTitle);
    const summaryText = clampText(cover.summary || "", limits.summary);

    const contactRows: CoverContactRow[] = [];
    if (cover.email.trim()) contactRows.push({ label: "Email", value: cover.email.trim(), href: `mailto:${cover.email.trim()}` });
    if (cover.phone.trim()) contactRows.push({ label: "Telepon", value: cover.phone.trim() });
    if (cover.location.trim()) contactRows.push({ label: "Lokasi", value: cover.location.trim() });
    if (cover.website?.trim()) {
        contactRows.push({ label: "Website", value: formatDisplayUrl(cover.website), href: sanitizeExternalUrl(cover.website) });
    }
    if (cover.linkedin?.trim()) {
        contactRows.push({ label: "LinkedIn", value: formatDisplayUrl(cover.linkedin), href: sanitizeExternalUrl(cover.linkedin) });
    }
    if (cover.github?.trim()) {
        contactRows.push({ label: "GitHub", value: formatDisplayUrl(cover.github), href: sanitizeExternalUrl(cover.github) });
    }

    const chipStrokeW = style.shapeScale === "sharp" || style.shapeScale === "panel" ? 1.35 : 0.75;
    const heroNameFontPt = scaleDisplayFontSize(dims.heightPt <= 560 ? 28 : 32, typography.primaryFont);
    const styleId = style.id;
    const compact = dims.heightPt <= 560;

    if (styleId === "warm_atelier") {
        // ------------------------------------------------------------------
        // STYLE 2: WARM ATELIER (Editorial Monograph Layout)
        // ------------------------------------------------------------------
        if (dims.orientation === "landscape") {
            const topH = compact ? 156 : 168;
            const photoSize = 84;
            const headW = contentW - photoSize - 32;

            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: contentX, yPt: contentY + 4, wPt: 40, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX, yPt: contentY + 18, wPt: headW, hPt: 15,
                text: portfolioTitle, fontSizePt: 10, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX, yPt: contentY + 38, wPt: headW, hPt: 76,
                text: fullName, fontSizePt: scaleDisplayFontSize(compact ? 30 : 34, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.1, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX, yPt: contentY + (compact ? 116 : 122), wPt: headW, hPt: 22,
                text: roleTitle, fontSizePt: 12.5, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 1,
            });

            const photoX = contentX + contentW - photoSize;
            pushProfilePhoto(elements, { xPt: photoX, yPt: contentY + 8, size: photoSize, cover, fullName, style, typography });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: photoX - 60, yPt: contentY + photoSize + 18, wPt: photoSize + 60, hPt: 13,
                text: `${deck.projects.length} KARYA TERPILIH`, fontSizePt: 8, fontFamily: "mono", fontWeight: 600,
                color: accent, align: "right", maxLines: 1,
            });

            const spreadY = contentY + topH + 14;
            const spreadH = contentY + contentH - spreadY;
            elements.push({
                kind: "rect", id: "cover_monograph_rule", xPt: contentX, yPt: spreadY - 8, wPt: contentW, hPt: 0.75, fill: style.borderColor,
            });

            const leftColW = Math.round(contentW * 0.48);
            const rightColX = contentX + leftColW + 24;
            const rightColW = contentW - leftColW - 24;

            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary_lbl", xPt: contentX, yPt: spreadY + 2, wPt: leftColW, hPt: 12,
                    text: "RINGKASAN MONOGRAF", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX, yPt: spreadY + 18, wPt: leftColW, hPt: Math.min(115, spreadH - 78),
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 6,
                });
            }
            if (cover.skills.length > 0) {
                const skY = contentY + contentH - 54;
                const skillLayout = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: skY, maxW: leftColW, maxRows: 2,
                    fontSizePt: 8, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...skillLayout.elements);
            }

            pushFramedCard(elements, { id: "cover_card_bg", xPt: rightColX, yPt: spreadY, wPt: rightColW, hPt: spreadH, style, accent });
            const cHalf = (rightColW - 42) / 2;
            elements.push({
                kind: "text", id: "cover_contact_heading", xPt: rightColX + 16, yPt: spreadY + 14, wPt: cHalf, hPt: 12,
                text: "KONTAK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            pushContactListRows(elements, {
                idPrefix: "cover_contact", contacts: contactRows, xPt: rightColX + 16, startY: spreadY + 32, rowW: cHalf,
                maxBottomY: spreadY + spreadH - 12, style, typography, accent, inlineMode: false, stepY: 26,
            });
            elements.push({
                kind: "rect", id: "cover_card_v_sep", xPt: rightColX + 16 + cHalf + 8, yPt: spreadY + 14, wPt: 0.75, hPt: spreadH - 28, fill: style.borderColor,
            });
            const eduX = rightColX + 16 + cHalf + 18;
            elements.push({
                kind: "text", id: "cover_edu_heading", xPt: eduX, yPt: spreadY + 14, wPt: cHalf, hPt: 12,
                text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            pushEducationBlock(elements, {
                cover, projectCount: deck.projects.length, xPt: eduX, startY: spreadY + 32, wPt: cHalf,
                maxBottomY: spreadY + spreadH - 12, style, typography, accent, compact: false,
            });
        } else {
            // Portrait Warm Atelier: Centered Gallery Masthead Cover
            const photoSize = 86;
            const photoX = contentX + (contentW - photoSize) / 2;
            pushProfilePhoto(elements, { xPt: photoX, yPt: contentY + 4, size: photoSize, cover, fullName, style, typography });

            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX, yPt: contentY + photoSize + 18, wPt: contentW, hPt: 14,
                text: portfolioTitle, fontSizePt: 10, fontFamily: "mono", fontWeight: 600, color: accent, align: "center", maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX, yPt: contentY + photoSize + 36, wPt: contentW, hPt: 58,
                text: fullName, fontSizePt: scaleDisplayFontSize(26, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, align: "center", lineHeight: 1.12, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX, yPt: contentY + photoSize + 96, wPt: contentW, hPt: 22,
                text: roleTitle, fontSizePt: 12, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, align: "center", maxLines: 2,
            });
            elements.push({
                kind: "rect", id: "cover_accent_bar", xPt: contentX + contentW / 2 - 24, yPt: contentY + photoSize + 124, wPt: 48, hPt: 3, fill: accent, radiusPt: 1.5,
            });

            let curY = contentY + photoSize + 142;
            if (summaryText) {
                pushFramedCard(elements, { id: "cover_summary_box", xPt: contentX, yPt: curY, wPt: contentW, hPt: 112, style, accent });
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX + 18, yPt: curY + 16, wPt: contentW - 36, hPt: 82,
                    text: summaryText, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, align: "center", lineHeight: 1.5, maxLines: 5,
                });
                curY += 128;
            }
            if (cover.skills.length > 0) {
                const skLayout = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: curY, maxW: contentW, maxRows: 2,
                    fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...skLayout.elements);
                curY = skLayout.bottomY + 18;
            }
            const remH = contentY + contentH - curY;
            if (remH >= 110) {
                elements.push({ kind: "rect", id: "cover_ledger_rule", xPt: contentX, yPt: curY, wPt: contentW, hPt: 0.75, fill: style.borderColor });
                const colW = (contentW - 20) / 2;
                elements.push({
                    kind: "text", id: "cover_contact_heading", xPt: contentX, yPt: curY + 12, wPt: colW, hPt: 12,
                    text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                pushContactListRows(elements, {
                    idPrefix: "cover_c", contacts: contactRows, xPt: contentX, startY: curY + 30, rowW: colW,
                    maxBottomY: contentY + contentH - 6, style, typography, accent, inlineMode: false, stepY: 28,
                });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: contentX + colW + 20, yPt: curY + 12, wPt: colW, hPt: 12,
                    text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + colW + 20, startY: curY + 30, wPt: colW,
                    maxBottomY: contentY + contentH - 6, style, typography, accent,
                });
            }
        }
    } else if (styleId === "monochrome_studio") {
        // ------------------------------------------------------------------
        // STYLE 3: MONOCHROME STUDIO (Flipped Left Dossier + Expansive Stage)
        // ------------------------------------------------------------------
        if (dims.orientation === "landscape") {
            const leftW = Math.round(contentW * 0.37);
            const gutter = 28;
            const stageX = contentX + leftW + gutter;
            const stageW = contentW - leftW - gutter;

            // Left Showcase Dossier Card
            pushFramedCard(elements, { id: "cover_card_bg", xPt: contentX, yPt: contentY, wPt: leftW, hPt: contentH, style, accent });
            const pad = 16;
            const innerW = leftW - pad * 2;
            const photoSize = 68;
            pushProfilePhoto(elements, { xPt: contentX + pad, yPt: contentY + pad, size: photoSize, cover, fullName, style, typography });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: contentX + pad + photoSize + 12, yPt: contentY + pad + 4, wPt: innerW - photoSize - 12, hPt: 14,
                text: `${deck.projects.length} KARYA`, fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_meta_loc", xPt: contentX + pad + photoSize + 12, yPt: contentY + pad + 22, wPt: innerW - photoSize - 12, hPt: 38,
                text: cover.location.trim() || "Tersedia untuk Kolaborasi", fontSizePt: 9, fontFamily: "body", fontWeight: 500, color: style.inkSecondary, lineHeight: 1.35, maxLines: 2,
            });

            let cY = contentY + pad + photoSize + 16;
            elements.push({ kind: "rect", id: "cover_card_sep1", xPt: contentX + pad, yPt: cY, wPt: innerW, hPt: 0.75, fill: style.borderColor });
            cY += 12;
            cY = pushContactListRows(elements, {
                idPrefix: "cover_contact", contacts: contactRows, xPt: contentX + pad, startY: cY, rowW: innerW,
                maxBottomY: contentY + contentH - 72, style, typography, accent, inlineMode: true, stepY: 19,
            });
            if (cover.education.length > 0 && cY + 46 <= contentY + contentH - 12) {
                cY += 6;
                elements.push({ kind: "rect", id: "cover_card_sep2", xPt: contentX + pad, yPt: cY, wPt: innerW, hPt: 0.75, fill: style.borderColor });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + pad, startY: cY + 10, wPt: innerW,
                    maxBottomY: contentY + contentH - 10, style, typography, accent, compact: true, showEmptyFallback: false,
                });
            }

            // Right Wide Typographic Showcase Stage
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: stageX, yPt: contentY + 8, wPt: 42, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: stageX, yPt: contentY + 22, wPt: stageW, hPt: 16,
                text: portfolioTitle, fontSizePt: 10.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: stageX, yPt: contentY + 46, wPt: stageW, hPt: 84,
                text: fullName, fontSizePt: scaleDisplayFontSize(compact ? 32 : 36, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.08, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: stageX, yPt: contentY + (compact ? 128 : 138), wPt: stageW, hPt: 26,
                text: roleTitle, fontSizePt: 14, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 2,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: stageX, yPt: contentY + (compact ? 168 : 178), wPt: stageW, hPt: 120,
                    text: summaryText, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 6,
                });
            }
            if (cover.skills.length > 0) {
                const skillY = contentY + contentH - 64;
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: stageX, yPt: skillY, maxW: stageW, maxRows: 2,
                    fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
            }
        } else {
            // Portrait Monochrome Studio: Dark Banner Stage Top -> Bare Bio -> Bottom Unified Studio Panel
            const bannerH = 148;
            pushFramedCard(elements, { id: "cover_banner_box", xPt: contentX, yPt: contentY, wPt: contentW, hPt: bannerH, style, accent });
            const photoSize = 84;
            const textW = contentW - photoSize - 52;
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: contentX + 18, yPt: contentY + 18, wPt: 34, hPt: 3, accent, style });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 18, yPt: contentY + 30, wPt: textW, hPt: 13,
                text: portfolioTitle, fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 18, yPt: contentY + 48, wPt: textW, hPt: 56,
                text: fullName, fontSizePt: scaleDisplayFontSize(24, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 18, yPt: contentY + 108, wPt: textW, hPt: 24,
                text: roleTitle, fontSizePt: 11.5, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 2,
            });
            pushProfilePhoto(elements, { xPt: contentX + contentW - photoSize - 18, yPt: contentY + 32, size: photoSize, cover, fullName, style, typography });

            let curY = contentY + bannerH + 22;
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX, yPt: curY, wPt: contentW, hPt: 110,
                    text: summaryText, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 6,
                });
                curY += 124;
            }
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: curY, maxW: contentW, maxRows: 2,
                    fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
                curY = sk.bottomY + 22;
            }
            const remH = contentY + contentH - curY;
            if (remH >= 120) {
                pushFramedCard(elements, { id: "cover_footer_card", xPt: contentX, yPt: curY, wPt: contentW, hPt: remH, style, accent });
                const colW = (contentW - 44) / 2;
                elements.push({
                    kind: "text", id: "cover_contact_heading", xPt: contentX + 16, yPt: curY + 16, wPt: colW, hPt: 12,
                    text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                pushContactListRows(elements, {
                    idPrefix: "cover_c", contacts: contactRows, xPt: contentX + 16, startY: curY + 34, rowW: colW,
                    maxBottomY: curY + remH - 12, style, typography, accent, inlineMode: false, stepY: 28,
                });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: contentX + colW + 28, yPt: curY + 16, wPt: colW, hPt: 12,
                    text: "PENDIDIKAN & PROYEK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + colW + 28, startY: curY + 34, wPt: colW,
                    maxBottomY: curY + remH - 12, style, typography, accent,
                });
            }
        }
    } else if (styleId === "tech_terminal") {
        // ------------------------------------------------------------------
        // STYLE 4: TECH / CODE (Modular 2+3 Bento Grid Dossier)
        // ------------------------------------------------------------------
        if (dims.orientation === "landscape") {
            const topH = compact ? 154 : 168;
            const gap = 12;
            const idW = Math.round(contentW * 0.65);
            const statX = contentX + idW + gap;
            const statW = contentW - idW - gap;

            // Top Row: Wide Terminal Identity Box + Compact Avatar/Stats Box
            pushFramedCard(elements, { id: "cover_id_card", xPt: contentX, yPt: contentY, wPt: idW, hPt: topH, style, accent, withTechRail: true });
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: contentX + 16, yPt: contentY + 16, wPt: 28, hPt: 2.5, accent, style });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 16, yPt: contentY + 28, wPt: idW - 32, hPt: 14,
                text: `> ${portfolioTitle}`, fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 16, yPt: contentY + 46, wPt: idW - 32, hPt: 66,
                text: fullName, fontSizePt: scaleDisplayFontSize(compact ? 26 : 30, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.1, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 16, yPt: contentY + (compact ? 114 : 122), wPt: idW - 32, hPt: 22,
                text: roleTitle, fontSizePt: 12, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 1,
            });

            pushFramedCard(elements, { id: "cover_card_bg", xPt: statX, yPt: contentY, wPt: statW, hPt: topH, style, accent });
            const photoSize = 64;
            pushProfilePhoto(elements, { xPt: statX + 16, yPt: contentY + 16, size: photoSize, cover, fullName, style, typography });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: statX + 16 + photoSize + 14, yPt: contentY + 20, wPt: statW - 46 - photoSize, hPt: 26,
                text: `${String(deck.projects.length).padStart(2, "0")} REPO`, fontSizePt: 15, fontFamily: "display", fontWeight: 800, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_meta_loc", xPt: statX + 16 + photoSize + 14, yPt: contentY + 48, wPt: statW - 46 - photoSize, hPt: 34,
                text: cover.location.trim() || "Remote Ready", fontSizePt: 9, fontFamily: "mono", fontWeight: 500, color: style.inkSecondary, lineHeight: 1.35, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_status_line", xPt: statX + 16, yPt: contentY + topH - 28, wPt: statW - 32, hPt: 14,
                text: "STATUS // AVAILABLE FOR BUILD", fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });

            // Bottom Row: 3 Spec Bento Modules (Bio+Skills | Contacts | Education)
            const botY = contentY + topH + gap;
            const botH = contentY + contentH - botY;
            const c1W = Math.round((contentW - gap * 2) * 0.43);
            const c2W = Math.round((contentW - gap * 2) * 0.32);
            const c3W = contentW - gap * 2 - c1W - c2W;
            const c2X = contentX + c1W + gap;
            const c3X = c2X + c2W + gap;

            pushFramedCard(elements, { id: "cover_bio_box", xPt: contentX, yPt: botY, wPt: c1W, hPt: botH, style, accent });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: contentX + 14, yPt: botY + 12, wPt: c1W - 28, hPt: 12,
                text: "// TENTANG & STACK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX + 14, yPt: botY + 28, wPt: c1W - 28, hPt: Math.max(66, botH - 108),
                    text: summaryText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 5,
                });
            }
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX + 14, yPt: botY + botH - 64, maxW: c1W - 28, maxRows: 2,
                    fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
            }

            pushFramedCard(elements, { id: "cover_contact_box", xPt: c2X, yPt: botY, wPt: c2W, hPt: botH, style, accent });
            elements.push({
                kind: "text", id: "cover_contact_heading", xPt: c2X + 14, yPt: botY + 12, wPt: c2W - 28, hPt: 12,
                text: "// ENDPOINT KONTAK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            pushContactListRows(elements, {
                idPrefix: "cover_contact", contacts: contactRows, xPt: c2X + 14, startY: botY + 32, rowW: c2W - 28,
                maxBottomY: botY + botH - 12, style, typography, accent, inlineMode: false, stepY: 28,
            });

            pushFramedCard(elements, { id: "cover_edu_box", xPt: c3X, yPt: botY, wPt: c3W, hPt: botH, style, accent });
            elements.push({
                kind: "text", id: "cover_edu_heading", xPt: c3X + 14, yPt: botY + 12, wPt: c3W - 28, hPt: 12,
                text: "// PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            pushEducationBlock(elements, {
                cover, projectCount: deck.projects.length, xPt: c3X + 14, startY: botY + 32, wPt: c3W - 28,
                maxBottomY: botY + botH - 12, style, typography, accent,
            });
        } else {
            // Portrait Tech Terminal: Top Identity Bar (Avatar Right) -> 2-Col Mid -> Bottom Spec Stack
            const topH = 122;
            const photoSize = 78;
            pushFramedCard(elements, { id: "cover_id_card", xPt: contentX, yPt: contentY, wPt: contentW, hPt: topH, style, accent, withTechRail: true });
            const txtW = contentW - photoSize - 46;
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 16, yPt: contentY + 14, wPt: txtW, hPt: 13,
                text: `> ${portfolioTitle}`, fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 16, yPt: contentY + 30, wPt: txtW, hPt: 54,
                text: fullName, fontSizePt: scaleDisplayFontSize(23, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 16, yPt: contentY + 88, wPt: txtW, hPt: 22,
                text: roleTitle, fontSizePt: 11, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 1,
            });
            pushProfilePhoto(elements, { xPt: contentX + contentW - photoSize - 16, yPt: contentY + 22, size: photoSize, cover, fullName, style, typography });

            const midY = contentY + topH + 14;
            const midH = 180;
            const leftW = Math.round(contentW * 0.56);
            const rightW = contentW - leftW - 14;
            const rightX = contentX + leftW + 14;

            pushFramedCard(elements, { id: "cover_summary_box", xPt: contentX, yPt: midY, wPt: leftW, hPt: midH, style, accent });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: contentX + 14, yPt: midY + 12, wPt: leftW - 28, hPt: 12,
                text: "// TENTANG SAYA", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX + 14, yPt: midY + 28, wPt: leftW - 28, hPt: midH - 40,
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.48, maxLines: 7,
                });
            }

            pushFramedCard(elements, { id: "cover_stack_box", xPt: rightX, yPt: midY, wPt: rightW, hPt: midH, style, accent });
            elements.push({
                kind: "text", id: "cover_skills_label", xPt: rightX + 14, yPt: midY + 12, wPt: rightW - 28, hPt: 12,
                text: "// TECH STACK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: rightX + 14, yPt: midY + 32, maxW: rightW - 28, maxRows: 4,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
            }

            const botY = midY + midH + 14;
            const botH = contentY + contentH - botY;
            if (botH >= 120) {
                const cH = Math.round((botH - 14) * 0.56);
                const eY = botY + cH + 14;
                const eH = botH - cH - 14;
                pushFramedCard(elements, { id: "cover_contact_box", xPt: contentX, yPt: botY, wPt: contentW, hPt: cH, style, accent });
                elements.push({
                    kind: "text", id: "cover_contact_heading", xPt: contentX + 14, yPt: botY + 12, wPt: contentW - 28, hPt: 12,
                    text: "// ENDPOINT & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                const subW = (contentW - 44) / 2;
                pushContactListRows(elements, {
                    idPrefix: "cover_c_l", contacts: contactRows.slice(0, 3), xPt: contentX + 14, startY: botY + 30, rowW: subW,
                    maxBottomY: botY + cH - 10, style, typography, accent, inlineMode: false, stepY: 28,
                });
                pushContactListRows(elements, {
                    idPrefix: "cover_c_r", contacts: contactRows.slice(3, 6), xPt: contentX + 14 + subW + 16, startY: botY + 30, rowW: subW,
                    maxBottomY: botY + cH - 10, style, typography, accent, inlineMode: false, stepY: 28,
                });

                pushFramedCard(elements, { id: "cover_edu_box", xPt: contentX, yPt: eY, wPt: contentW, hPt: eH, style, accent });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: contentX + 14, yPt: eY + 12, wPt: contentW - 28, hPt: 12,
                    text: "// RIWAYAT PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + 14, startY: eY + 30, wPt: contentW - 28,
                    maxBottomY: eY + eH - 8, style, typography, accent, compact: true,
                });
            }
        }
    } else if (styleId === "neo_brutalism") {
        // ------------------------------------------------------------------
        // STYLE 5: NEO-BRUTALISM (Top Filled Accent Poster Slab + Offset Slabs)
        // ------------------------------------------------------------------
        if (dims.orientation === "landscape") {
            const topH = compact ? 140 : 148;
            const gap = 14;
            const slabW = Math.round(contentW * 0.72);
            const photoCardX = contentX + slabW + gap;
            const photoCardW = contentW - slabW - gap;

            pushFramedCard(elements, { id: "cover_hero_slab", xPt: contentX, yPt: contentY, wPt: slabW, hPt: topH, style, accent, fill: accent });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 18, yPt: contentY + 14, wPt: slabW - 36, hPt: 14,
                text: portfolioTitle.toUpperCase(), fontSizePt: 9.5, fontFamily: "mono", fontWeight: 700, color: style.accentInk, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 18, yPt: contentY + 34, wPt: slabW - 36, hPt: 66,
                text: fullName, fontSizePt: scaleDisplayFontSize(compact ? 26 : 30, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.accentInk, lineHeight: 1.08, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 18, yPt: contentY + topH - 32, wPt: slabW - 36, hPt: 20,
                text: roleTitle, fontSizePt: 11.5, fontFamily: "display", fontWeight: 700, color: style.accentInk, maxLines: 1,
            });

            pushFramedCard(elements, { id: "cover_card_bg", xPt: photoCardX, yPt: contentY, wPt: photoCardW, hPt: topH, style, accent });
            const photoSize = compact ? 76 : 82;
            pushProfilePhoto(elements, {
                xPt: photoCardX + Math.round((photoCardW - photoSize) / 2), yPt: contentY + 14,
                size: photoSize, cover, fullName, style, typography,
            });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: photoCardX + 10, yPt: contentY + topH - 32, wPt: photoCardW - 20, hPt: 16,
                text: `${deck.projects.length} KARYA PILIHAN`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700,
                color: style.inkPrimary, align: "center", maxLines: 1,
            });

            const botY = contentY + topH + gap;
            const botH = contentY + contentH - botY;
            const leftW = Math.round((contentW - gap) * 0.5);
            const rightX = contentX + leftW + gap;
            const rightW = contentW - leftW - gap;

            pushFramedCard(elements, { id: "cover_bio_slab", xPt: contentX, yPt: botY, wPt: leftW, hPt: botH, style, accent });
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: contentX + 16, yPt: botY + 14, wPt: 28, accent, style });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: contentX + 16, yPt: botY + 28, wPt: leftW - 32, hPt: 12,
                text: "PROFIL & KEAHLIAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: contentX + 16, yPt: botY + 44, wPt: leftW - 32, hPt: Math.max(70, botH - 122),
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 6,
                });
            }
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX + 16, yPt: botY + botH - 64, maxW: leftW - 32, maxRows: 2,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: 0,
                });
                elements.push(...sk.elements);
            }

            const cSlabH = cover.education.length > 0 ? Math.round((botH - gap) * 0.58) : botH;
            pushFramedCard(elements, { id: "cover_contact_box", xPt: rightX, yPt: botY, wPt: rightW, hPt: cSlabH, style, accent });
            elements.push({
                kind: "text", id: "cover_contact_heading", xPt: rightX + 16, yPt: botY + 12, wPt: rightW - 32, hPt: 12,
                text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
            });
            pushContactListRows(elements, {
                idPrefix: "cover_contact", contacts: contactRows, xPt: rightX + 16, startY: botY + 28, rowW: rightW - 32,
                maxBottomY: botY + cSlabH - 8, style, typography, accent, inlineMode: true, stepY: 18,
            });

            if (cover.education.length > 0) {
                const eduY = botY + cSlabH + gap;
                const eduH = botH - cSlabH - gap;
                pushFramedCard(elements, { id: "cover_edu_box", xPt: rightX, yPt: eduY, wPt: rightW, hPt: eduH, style, accent });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: rightX + 16, yPt: eduY + 10, wPt: rightW - 32, hPt: 12,
                    text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: rightX + 16, startY: eduY + 26, wPt: rightW - 32,
                    maxBottomY: eduY + eduH - 6, style, typography, accent, compact: true,
                });
            }
        } else {
            // Portrait Neo-Brutalism: Full Accent Hero Slab Top -> Split Photo+Skills/Summary -> Dual Bottom Slabs
            const topH = 126;
            const gap = 14;
            pushFramedCard(elements, { id: "cover_hero_slab", xPt: contentX, yPt: contentY, wPt: contentW, hPt: topH, style, accent, fill: accent });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 16, yPt: contentY + 14, wPt: contentW - 32, hPt: 13,
                text: portfolioTitle.toUpperCase(), fontSizePt: 9, fontFamily: "mono", fontWeight: 700, color: style.accentInk, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 16, yPt: contentY + 32, wPt: contentW - 32, hPt: 58,
                text: fullName, fontSizePt: scaleDisplayFontSize(26, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.accentInk, lineHeight: 1.1, maxLines: 2,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 16, yPt: contentY + 94, wPt: contentW - 32, hPt: 20,
                text: roleTitle, fontSizePt: 11.5, fontFamily: "display", fontWeight: 700, color: style.accentInk, maxLines: 1,
            });

            const midY = contentY + topH + gap;
            const midH = 228;
            const leftW = Math.round(contentW * 0.38);
            const rightW = contentW - leftW - gap;
            const rightX = contentX + leftW + gap;

            pushFramedCard(elements, { id: "cover_photo_card", xPt: contentX, yPt: midY, wPt: leftW, hPt: midH, style, accent });
            const pSize = Math.min(96, leftW - 28);
            pushProfilePhoto(elements, { xPt: contentX + Math.round((leftW - pSize) / 2), yPt: midY + 14, size: pSize, cover, fullName, style, typography });
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills.slice(0, 4), xPt: contentX + 12, yPt: midY + pSize + 26, maxW: leftW - 24, maxRows: 3,
                    fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: 0,
                });
                elements.push(...sk.elements);
            }

            pushFramedCard(elements, { id: "cover_summary_box", xPt: rightX, yPt: midY, wPt: rightW, hPt: midH, style, accent });
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: rightX + 16, yPt: midY + 14, wPt: 26, accent, style });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: rightX + 16, yPt: midY + 28, wPt: rightW - 32, hPt: 12,
                text: "TENTANG SAYA", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: rightX + 16, yPt: midY + 44, wPt: rightW - 32, hPt: midH - 56,
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 9,
                });
            }

            const botY = midY + midH + gap;
            const botH = contentY + contentH - botY;
            if (botH >= 120) {
                const colW = (contentW - gap) / 2;
                pushFramedCard(elements, { id: "cover_contact_box", xPt: contentX, yPt: botY, wPt: colW, hPt: botH, style, accent });
                elements.push({
                    kind: "text", id: "cover_contact_heading", xPt: contentX + 14, yPt: botY + 14, wPt: colW - 28, hPt: 12,
                    text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
                });
                pushContactListRows(elements, {
                    idPrefix: "cover_c", contacts: contactRows, xPt: contentX + 14, startY: botY + 32, rowW: colW - 28,
                    maxBottomY: botY + botH - 10, style, typography, accent, inlineMode: false, stepY: 28,
                });

                pushFramedCard(elements, { id: "cover_edu_box", xPt: contentX + colW + gap, yPt: botY, wPt: colW, hPt: botH, style, accent });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: contentX + colW + gap + 14, yPt: botY + 14, wPt: colW - 28, hPt: 12,
                    text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: style.inkPrimary, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + colW + gap + 14, startY: botY + 32, wPt: colW - 28,
                    maxBottomY: botY + botH - 10, style, typography, accent,
                });
            }
        }
    } else if (styleId === "comic_pop") {
        // ------------------------------------------------------------------
        // STYLE 6: COMIC POP (Masthead Issue + Multi-Panel Storytelling Spread)
        // ------------------------------------------------------------------
        if (dims.orientation === "landscape") {
            const mastH = compact ? 72 : 80;
            const gap = 14;
            pushFramedCard(elements, { id: "cover_masthead_box", xPt: contentX, yPt: contentY, wPt: contentW, hPt: mastH, style, accent });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 18, yPt: contentY + 10, wPt: contentW * 0.62, hPt: 36,
                text: fullName, fontSizePt: scaleDisplayFontSize(compact ? 24 : 28, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.08, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 18, yPt: contentY + (compact ? 46 : 50), wPt: contentW * 0.62, hPt: 18,
                text: roleTitle, fontSizePt: 11, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 1,
            });
            // Issue Badge in Top-Right of Masthead
            const badgeW = Math.min(220, contentW * 0.3);
            pushFramedButton(elements, {
                id: "cover_issue_badge_bg", xPt: contentX + contentW - badgeW - 14, yPt: contentY + Math.round((mastH - 28) / 2),
                wPt: badgeW, hPt: 28, fill: accent, stroke: style.cardStrokeColor, radiusPt: 10, style,
            });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + contentW - badgeW - 6, yPt: contentY + Math.round((mastH - 28) / 2),
                wPt: badgeW - 16, hPt: 28, text: fitSingleLineText(`ISSUE · ${portfolioTitle}`, badgeW - 16, 8.5, "mono", typography.metaFont),
                fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700, color: style.accentInk, align: "center", valign: "middle", maxLines: 1,
            });

            // 3 Comic Panels Below Masthead
            const rowY = contentY + mastH + gap;
            const rowH = contentY + contentH - rowY;
            const p1W = Math.round((contentW - gap * 2) * 0.27);
            const p2W = Math.round((contentW - gap * 2) * 0.41);
            const p3W = contentW - gap * 2 - p1W - p2W;
            const p2X = contentX + p1W + gap;
            const p3X = p2X + p2W + gap;

            // Panel 1: Portrait Panel
            pushFramedCard(elements, { id: "cover_panel_portrait", xPt: contentX, yPt: rowY, wPt: p1W, hPt: rowH, style, accent });
            const avSize = Math.min(p1W - 28, rowH - 84, 154);
            pushProfilePhoto(elements, {
                xPt: contentX + Math.round((p1W - avSize) / 2), yPt: rowY + 14, size: avSize, cover, fullName, style, typography,
            });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: contentX + 12, yPt: rowY + rowH - 52, wPt: p1W - 24, hPt: 14,
                text: `${deck.projects.length} KARYA TERPILIH`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700, color: accent, align: "center", maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_meta_loc", xPt: contentX + 12, yPt: rowY + rowH - 34, wPt: p1W - 24, hPt: 20,
                text: fitSingleLineText(cover.location.trim() || "Siap Berkolaborasi", p1W - 24, 9, "body", typography.secondaryFont),
                fontSizePt: 9, fontFamily: "body", fontWeight: 500, color: style.inkSecondary, align: "center", maxLines: 1,
            });

            // Panel 2: Story Synopsis & Skill Pop
            pushFramedCard(elements, { id: "cover_panel_story", xPt: p2X, yPt: rowY, wPt: p2W, hPt: rowH, style, accent });
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: p2X + 16, yPt: rowY + 14, wPt: 34, accent, style });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: p2X + 16, yPt: rowY + 28, wPt: p2W - 32, hPt: 12,
                text: "PROLOG KARYA", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: p2X + 16, yPt: rowY + 46, wPt: p2W - 32, hPt: Math.max(80, rowH - 128),
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 7,
                });
            }
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: p2X + 16, yPt: rowY + rowH - 68, maxW: p2W - 32, maxRows: 2,
                    fontSizePt: 8, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.pageBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
            }

            // Panel 3: Credits & Education Panel
            pushFramedCard(elements, { id: "cover_card_bg", xPt: p3X, yPt: rowY, wPt: p3W, hPt: rowH, style, accent });
            elements.push({
                kind: "text", id: "cover_contact_heading", xPt: p3X + 14, yPt: rowY + 14, wPt: p3W - 28, hPt: 12,
                text: "KONTAK & KREDIT", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
            });
            const endY = pushContactListRows(elements, {
                idPrefix: "cover_contact", contacts: contactRows, xPt: p3X + 14, startY: rowY + 32, rowW: p3W - 28,
                maxBottomY: rowY + rowH - 66, style, typography, accent, inlineMode: false, stepY: 26,
            });
            if (cover.education.length > 0 && endY + 42 <= rowY + rowH - 8) {
                elements.push({ kind: "rect", id: "cover_card_sep", xPt: p3X + 14, yPt: endY + 2, wPt: p3W - 28, hPt: 1.25, fill: style.cardStrokeColor });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: p3X + 14, startY: endY + 10, wPt: p3W - 28,
                    maxBottomY: rowY + rowH - 8, style, typography, accent, compact: true, showEmptyFallback: false,
                });
            }
        } else {
            // Portrait Comic Pop: Issue Masthead -> 2 Story Panels -> Skills Bar -> Credit Panels
            const mastH = 88;
            const gap = 14;
            pushFramedCard(elements, { id: "cover_masthead_box", xPt: contentX, yPt: contentY, wPt: contentW, hPt: mastH, style, accent });
            elements.push({
                kind: "text", id: "cover_portfolio_title", xPt: contentX + 16, yPt: contentY + 12, wPt: contentW - 32, hPt: 13,
                text: `ISSUE 01 · ${portfolioTitle}`, fontSizePt: 9, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_name", xPt: contentX + 16, yPt: contentY + 28, wPt: contentW - 32, hPt: 34,
                text: fullName, fontSizePt: scaleDisplayFontSize(24, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.08, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_role", xPt: contentX + 16, yPt: contentY + 62, wPt: contentW - 32, hPt: 18,
                text: roleTitle, fontSizePt: 11, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 1,
            });

            const pY = contentY + mastH + gap;
            const pH = 192;
            const pLeftW = Math.round(contentW * 0.39);
            const pRightW = contentW - pLeftW - gap;
            const pRightX = contentX + pLeftW + gap;

            pushFramedCard(elements, { id: "cover_panel_portrait", xPt: contentX, yPt: pY, wPt: pLeftW, hPt: pH, style, accent });
            const avSize = Math.min(96, pLeftW - 28);
            pushProfilePhoto(elements, { xPt: contentX + Math.round((pLeftW - avSize) / 2), yPt: pY + 14, size: avSize, cover, fullName, style, typography });
            elements.push({
                kind: "text", id: "cover_meta_badge", xPt: contentX + 10, yPt: pY + avSize + 24, wPt: pLeftW - 20, hPt: 13,
                text: `${deck.projects.length} KARYA`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700, color: accent, align: "center", maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_meta_loc", xPt: contentX + 10, yPt: pY + avSize + 40, wPt: pLeftW - 20, hPt: 26,
                text: cover.location.trim() || "Tersedia", fontSizePt: 8.5, fontFamily: "body", fontWeight: 500, color: style.inkSecondary, align: "center", maxLines: 2,
            });

            pushFramedCard(elements, { id: "cover_summary_box", xPt: pRightX, yPt: pY, wPt: pRightW, hPt: pH, style, accent });
            pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: pRightX + 16, yPt: pY + 14, wPt: 30, accent, style });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: pRightX + 16, yPt: pY + 28, wPt: pRightW - 32, hPt: 12,
                text: "PROLOG KARYA", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
            });
            if (summaryText) {
                elements.push({
                    kind: "text", id: "cover_summary", xPt: pRightX + 16, yPt: pY + 44, wPt: pRightW - 32, hPt: pH - 56,
                    text: summaryText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.48, maxLines: 8,
                });
            }

            let nextY = pY + pH + gap;
            if (cover.skills.length > 0) {
                const sk = layoutBadgeChips({
                    prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: nextY, maxW: contentW, maxRows: 2,
                    fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...sk.elements);
                nextY = sk.bottomY + gap;
            }

            const remH = contentY + contentH - nextY;
            if (remH >= 120) {
                const colW = (contentW - gap) / 2;
                pushFramedCard(elements, { id: "cover_contact_box", xPt: contentX, yPt: nextY, wPt: colW, hPt: remH, style, accent });
                elements.push({
                    kind: "text", id: "cover_contact_heading", xPt: contentX + 14, yPt: nextY + 14, wPt: colW - 28, hPt: 12,
                    text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
                });
                pushContactListRows(elements, {
                    idPrefix: "cover_c", contacts: contactRows, xPt: contentX + 14, startY: nextY + 32, rowW: colW - 28,
                    maxBottomY: nextY + remH - 10, style, typography, accent, inlineMode: false, stepY: 28,
                });
                pushFramedCard(elements, { id: "cover_edu_box", xPt: contentX + colW + gap, yPt: nextY, wPt: colW, hPt: remH, style, accent });
                elements.push({
                    kind: "text", id: "cover_edu_heading", xPt: contentX + colW + gap + 14, yPt: nextY + 14, wPt: colW - 28, hPt: 12,
                    text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
                });
                pushEducationBlock(elements, {
                    cover, projectCount: deck.projects.length, xPt: contentX + colW + gap + 14, startY: nextY + 32, wPt: colW - 28,
                    maxBottomY: nextY + remH - 10, style, typography, accent,
                });
            }
        }
    } else if (dims.orientation === "landscape") {
        // ------------------------------------------------------------------
        // STYLE 1: SWISS EDITORIAL (Landscape Split Classic)
        // ------------------------------------------------------------------
        const leftW = Math.round(contentW * 0.58);
        const gutter = 24;
        const rightX = contentX + leftW + gutter;
        const rightW = contentW - leftW - gutter;

        pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: contentX, yPt: contentY + 4, wPt: 34, hPt: 3.5, accent, style });
        elements.push({
            kind: "text", id: "cover_portfolio_title", xPt: contentX, yPt: contentY + 18, wPt: leftW, hPt: 18,
            text: portfolioTitle, fontSizePt: 11, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "cover_name", xPt: contentX, yPt: contentY + 42, wPt: leftW, hPt: 76,
            text: fullName, fontSizePt: heroNameFontPt, fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
        });
        elements.push({
            kind: "text", id: "cover_role", xPt: contentX, yPt: contentY + (compact ? 114 : 124), wPt: leftW, hPt: 26,
            text: roleTitle, fontSizePt: 13, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 2,
        });

        const summaryTop = contentY + (compact ? 150 : 162);
        if (summaryText) {
            elements.push({
                kind: "text", id: "cover_summary", xPt: contentX, yPt: summaryTop, wPt: leftW, hPt: 120,
                text: summaryText, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 7,
            });
        }

        if (cover.skills.length > 0) {
            const skillsTitleY = contentY + contentH - 78;
            elements.push({
                kind: "text", id: "cover_skills_label", xPt: contentX, yPt: skillsTitleY, wPt: leftW, hPt: 13,
                text: "KEAHLIAN UTAMA", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            const skillLayout = layoutBadgeChips({
                prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: skillsTitleY + 18, maxW: leftW, maxRows: 2,
                fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
            });
            elements.push(...skillLayout.elements);
        }

        pushFramedCard(elements, { id: "cover_card_bg", xPt: rightX, yPt: contentY, wPt: rightW, hPt: contentH, style, accent });
        const cardPad = 18;
        const innerW = rightW - cardPad * 2;
        const photoSize = 72;
        pushProfilePhoto(elements, { xPt: rightX + cardPad, yPt: contentY + cardPad, size: photoSize, cover, fullName, style, typography });

        elements.push({
            kind: "text", id: "cover_meta_badge", xPt: rightX + cardPad + photoSize + 12, yPt: contentY + cardPad + 4, wPt: innerW - photoSize - 12, hPt: 14,
            text: `${deck.projects.length} KARYA TERPILIH`, fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "cover_meta_loc", xPt: rightX + cardPad + photoSize + 12, yPt: contentY + cardPad + 24, wPt: innerW - photoSize - 12, hPt: 38,
            text: cover.location.trim() || "Tersedia untuk Kolaborasi", fontSizePt: 9.5, fontFamily: "body", fontWeight: 500, color: style.inkSecondary, lineHeight: 1.35, maxLines: 2,
        });

        let rowY = contentY + cardPad + photoSize + 16;
        elements.push({ kind: "rect", id: "cover_card_sep1", xPt: rightX + cardPad, yPt: rowY, wPt: innerW, hPt: 0.75, fill: style.borderColor });
        rowY += 12;
        elements.push({
            kind: "text", id: "cover_contact_heading", xPt: rightX + cardPad, yPt: rowY, wPt: innerW, hPt: 12,
            text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
        });
        rowY += 18;
        rowY = pushContactListRows(elements, {
            idPrefix: "cover_contact", contacts: contactRows, xPt: rightX + cardPad, startY: rowY, rowW: innerW,
            maxBottomY: contentY + contentH - 70, style, typography, accent, inlineMode: true, stepY: 19,
        });

        if (cover.education.length > 0 && rowY + 56 <= contentY + contentH - 12) {
            rowY += 6;
            elements.push({ kind: "rect", id: "cover_card_sep2", xPt: rightX + cardPad, yPt: rowY, wPt: innerW, hPt: 0.75, fill: style.borderColor });
            rowY += 10;
            elements.push({
                kind: "text", id: "cover_edu_heading", xPt: rightX + cardPad, yPt: rowY, wPt: innerW, hPt: 12,
                text: "PENDIDIKAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            pushEducationBlock(elements, {
                cover, projectCount: deck.projects.length, xPt: rightX + cardPad, startY: rowY + 16, wPt: innerW,
                maxBottomY: contentY + contentH - 10, style, typography, accent, compact: true, showEmptyFallback: false,
            });
        }
    } else {
        // ------------------------------------------------------------------
        // STYLE 1: SWISS EDITORIAL (Portrait Dossier Classic)
        // ------------------------------------------------------------------
        const photoSize = 86;
        pushProfilePhoto(elements, { xPt: contentX, yPt: contentY, size: photoSize, cover, fullName, style, typography });

        const headX = contentX + photoSize + 18;
        const headW = contentW - photoSize - 18;
        pushAccentBarWithMark(elements, { idPrefix: "cover_accent_bar", xPt: headX, yPt: contentY + 2, wPt: 30, hPt: 3, accent, style });
        elements.push({
            kind: "text", id: "cover_portfolio_title", xPt: headX, yPt: contentY + 12, wPt: headW, hPt: 14,
            text: portfolioTitle, fontSizePt: 10, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "cover_name", xPt: headX, yPt: contentY + 30, wPt: headW, hPt: 58,
            text: fullName, fontSizePt: scaleDisplayFontSize(25, typography.primaryFont), fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
        });
        elements.push({
            kind: "text", id: "cover_role", xPt: headX, yPt: contentY + 90, wPt: headW, hPt: 24,
            text: roleTitle, fontSizePt: 12, fontFamily: "display", fontWeight: 600, color: style.inkSecondary, maxLines: 2,
        });

        let cursorY = contentY + Math.max(photoSize, 114) + 22;
        if (summaryText) {
            pushFramedCard(elements, { id: "cover_summary_box", xPt: contentX, yPt: cursorY, wPt: contentW, hPt: 128, style, accent });
            elements.push({
                kind: "text", id: "cover_summary_lbl", xPt: contentX + 16, yPt: cursorY + 14, wPt: contentW - 32, hPt: 13,
                text: "TENTANG SAYA", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "cover_summary", xPt: contentX + 16, yPt: cursorY + 32, wPt: contentW - 32, hPt: 86,
                text: summaryText, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 6,
            });
            cursorY += 146;
        }

        if (cover.skills.length > 0) {
            elements.push({
                kind: "text", id: "cover_skills_label", xPt: contentX, yPt: cursorY, wPt: contentW, hPt: 13,
                text: "KEAHLIAN & KOMPETENSI", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            const skillLayout = layoutBadgeChips({
                prefix: "cover_skill", items: cover.skills, xPt: contentX, yPt: cursorY + 18, maxW: contentW, maxRows: 2,
                fontSizePt: 8.5, fontFamily: "body", fontId: typography.secondaryFont,
                fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
            });
            elements.push(...skillLayout.elements);
            cursorY = skillLayout.bottomY + 20;
        }

        const remainingH = contentY + contentH - cursorY;
        const colGap = 16;
        const colW = (contentW - colGap) / 2;
        if (remainingH >= 120) {
            pushFramedCard(elements, { id: "cover_contact_box", xPt: contentX, yPt: cursorY, wPt: colW, hPt: remainingH, style, accent });
            elements.push({
                kind: "text", id: "cover_contact_heading", xPt: contentX + 14, yPt: cursorY + 14, wPt: colW - 28, hPt: 13,
                text: "KONTAK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            pushContactListRows(elements, {
                idPrefix: "cover_c", contacts: contactRows, xPt: contentX + 14, startY: cursorY + 34, rowW: colW - 28,
                maxBottomY: cursorY + remainingH - 10, style, typography, accent, inlineMode: false, stepY: 29,
            });

            pushFramedCard(elements, { id: "cover_edu_box", xPt: contentX + colW + colGap, yPt: cursorY, wPt: colW, hPt: remainingH, style, accent });
            elements.push({
                kind: "text", id: "cover_edu_heading", xPt: contentX + colW + colGap + 14, yPt: cursorY + 14, wPt: colW - 28, hPt: 13,
                text: "PENDIDIKAN & RINGKASAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
            });
            pushEducationBlock(elements, {
                cover, projectCount: deck.projects.length, xPt: contentX + colW + colGap + 14, startY: cursorY + 34, wPt: colW - 28,
                maxBottomY: cursorY + remainingH - 10, style, typography, accent,
            });
        }
    }

    return {
        id: "slide_cover",
        slideType: "cover",
        pageNumber: 1,
        totalPages,
        label: "Sampul Diri",
        widthPt: dims.widthPt,
        heightPt: dims.heightPt,
        widthIn: dims.widthIn,
        heightIn: dims.heightIn,
        backgroundColor: style.pageBg,
        elements,
    };
}

function buildProjectSlide(
    project: PortfolioProjectPage,
    projectIndex: number,
    deck: PortfolioDeckData,
    dims: PageDimensionsSpec,
    style: DeckStyleTokens,
    typography: PortfolioTypographyConfig,
    accent: string,
    totalPages: number
): SlideBlueprint {
    const geom = resolveProjectLayoutGeometry({
        size: deck.pageConfig.size,
        orientation: deck.pageConfig.orientation,
        styleId: style.id,
    });
    const { margin, contentX, contentY, contentW, contentH, bentoArea, variant } = geom;
    const limits = getDeckTextLimits(deck.pageConfig);

    const dateLabel = formatPortfolioDateLabel(project);
    const eyebrowParts = [
        `PROYEK ${String(projectIndex + 1).padStart(2, "0")}`,
        project.projectType.trim() || "Karya Pilihan",
        dateLabel,
    ].filter(Boolean);

    const slideId = `project_${project.id}`;
    const elements: SlideBlueprintElement[] = buildChromeElements({
        slideId,
        eyebrow: eyebrowParts.join(" · "),
        pageNumber: projectIndex + 2,
        totalPages,
        deck,
        dims,
        style,
        typography,
        margin,
    });

    const titleText = clampText(project.title || `Proyek #${projectIndex + 1}`, limits.projectTitle);
    const descText = clampText(project.description || "", limits.projectDescription);
    const toolItems = (project.tools || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5);
    const demoHref = sanitizeExternalUrl(project.projectUrl);
    const repoHref = sanitizeExternalUrl(project.repositoryUrl);
    const imageList = project.images.slice(0, 4);
    const chipStrokeW = style.shapeScale === "sharp" || style.shapeScale === "panel" ? 1.35 : 0.75;
    const compact = dims.heightPt <= 560;
    const styleId = style.id;
    const projectTypeText = project.projectType.trim() || "Karya Pilihan";

    const buildLinkSpecs = (): Array<{ label: string; href: string; primary: boolean }> => {
        const links: Array<{ label: string; href: string; primary: boolean }> = [];
        if (demoHref) {
            links.push({ label: `Demo · ${formatDisplayUrl(project.projectUrl)}`, href: demoHref, primary: true });
        }
        if (repoHref) {
            links.push({ label: `Kode · ${formatDisplayUrl(project.repositoryUrl)}`, href: repoHref, primary: false });
        }
        return links;
    };

    const renderLinkButtons = (
        x: number,
        y: number,
        w: number,
        options?: { singleOnly?: boolean; alignRight?: boolean; stacked?: boolean }
    ) => {
        const rawLinks = buildLinkSpecs();
        const links = options?.singleOnly ? rawLinks.slice(0, 1) : rawLinks;
        if (links.length === 0) return;

        if (options?.stacked) {
            links.forEach((lnk, idx) => {
                const by = y + idx * 30;
                pushFramedButton(elements, {
                    id: `${slideId}_link_bg_${idx}`, xPt: x, yPt: by, wPt: w, hPt: 23,
                    fill: lnk.primary ? accent : style.surfaceBg,
                    stroke: style.shapeScale === "sharp" || style.shapeScale === "panel" ? style.cardStrokeColor : lnk.primary ? accent : style.borderColor,
                    radiusPt: style.buttonRadiusPt, style,
                });
                elements.push({
                    kind: "text", id: `${slideId}_link_txt_${idx}`, xPt: x + 8, yPt: by, wPt: w - 16, hPt: 23,
                    text: fitSingleLineText(lnk.label, w - 16, 8, "body", typography.secondaryFont),
                    fontSizePt: 8, fontFamily: "body", fontWeight: 600, color: lnk.primary ? style.accentInk : style.inkPrimary,
                    href: lnk.href, align: "center", valign: "middle", maxLines: 1,
                });
            });
            return;
        }

        const btnGap = 8;
        const btnW = links.length === 2 ? Math.min(200, (w - btnGap) / 2) : Math.min(220, w);
        const totalW = links.length * btnW + (links.length - 1) * btnGap;
        const startX = options?.alignRight ? x + w - totalW : x;

        links.forEach((lnk, idx) => {
            const bx = startX + idx * (btnW + btnGap);
            pushFramedButton(elements, {
                id: `${slideId}_link_bg_${idx}`, xPt: bx, yPt: y, wPt: btnW, hPt: 24,
                fill: lnk.primary ? accent : style.surfaceBg,
                stroke: style.shapeScale === "sharp" || style.shapeScale === "panel" ? style.cardStrokeColor : lnk.primary ? accent : style.borderColor,
                radiusPt: style.buttonRadiusPt, style,
            });
            elements.push({
                kind: "text", id: `${slideId}_link_txt_${idx}`, xPt: bx + 8, yPt: y, wPt: btnW - 16, hPt: 24,
                text: fitSingleLineText(lnk.label, btnW - 16, 8, "body", typography.secondaryFont),
                fontSizePt: 8, fontFamily: "body", fontWeight: 600, color: lnk.primary ? style.accentInk : style.inkPrimary,
                href: lnk.href, align: "center", valign: "middle", maxLines: 1,
            });
        });
    };

    const renderBentoImages = (slots: BentoSlotRect[]) => {
        slots.forEach((slot, idx) => {
            const img = imageList[idx];
            if (!img) return;
            if (style.shadowOffsetPt > 0) {
                elements.push({
                    kind: "rect", id: `${slideId}_bento_shadow_${idx}`,
                    xPt: slot.xPt + style.shadowOffsetPt, yPt: slot.yPt + style.shadowOffsetPt,
                    wPt: slot.wPt, hPt: slot.hPt, fill: style.shadowColor, radiusPt: style.imageRadiusPt,
                });
            }
            elements.push({
                kind: "image", id: `${slideId}_bento_img_${idx}`,
                xPt: slot.xPt, yPt: slot.yPt, wPt: slot.wPt, hPt: slot.hPt,
                url: img.url, alt: img.caption?.trim() || `${titleText} visual ${idx + 1}`,
                radiusPt: style.imageRadiusPt, borderColor: style.cardStrokeColor, borderWidthPt: style.strokeWidthPt,
                caption: img.caption?.trim() || undefined,
                captionBg: style.isDark ? "rgba(17, 19, 24, 0.84)" : "rgba(15, 23, 42, 0.80)",
                captionColor: "#FFFFFF", captionFontId: typography.secondaryFont,
                placeholderBg: style.surfaceAltBg, placeholderText: slot.ratioLabel,
                placeholderColor: style.inkMuted, placeholderFontId: typography.metaFont,
            });
        });
    };

    if (imageList.length === 0) {
        // ==================================================================
        // 0-IMAGE FOCUS SLIDES (Distinct Layouts per Style)
        // ==================================================================
        const editorialW = Math.min(contentW, 580);
        if (styleId === "warm_atelier") {
            const leftW = Math.round(contentW * 0.42);
            const rightX = contentX + leftW + 24;
            const rightW = contentW - leftW - 24;

            pushAccentBarWithMark(elements, { idPrefix: `${slideId}_focus_bar`, xPt: contentX, yPt: contentY + 8, wPt: 38, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: `${slideId}_focus_meta`, xPt: contentX, yPt: contentY + 24, wPt: leftW, hPt: 14,
                text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_focus_title`, xPt: contentX, yPt: contentY + 46, wPt: leftW, hPt: 120,
                text: titleText, fontSizePt: scaleDisplayFontSize(26, typography.primaryFont), fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.15, maxLines: 4,
            });

            pushFramedCard(elements, { id: `${slideId}_focus_card`, xPt: rightX, yPt: contentY, wPt: rightW, hPt: contentH - 42, style, accent });
            if (descText) {
                elements.push({
                    kind: "text", id: `${slideId}_focus_desc`, xPt: rightX + 18, yPt: contentY + 18, wPt: rightW - 36, hPt: Math.max(90, contentH - 138),
                    text: descText, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.6, maxLines: 9,
                });
            }
            if (toolItems.length > 0) {
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems, xPt: rightX + 18, yPt: contentY + contentH - 108, maxW: rightW - 36, maxRows: 2,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.pageBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            renderLinkButtons(rightX, contentY + contentH - 28, rightW);
        } else if (styleId === "tech_terminal") {
            const headH = 104;
            pushFramedCard(elements, { id: `${slideId}_head_box`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: headH, style, accent, withTechRail: true });
            elements.push({
                kind: "text", id: `${slideId}_focus_meta`, xPt: contentX + 16, yPt: contentY + 14, wPt: contentW - 32, hPt: 14,
                text: `// ${[projectTypeText, dateLabel].filter(Boolean).join(" · ")}`, fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_focus_title`, xPt: contentX + 16, yPt: contentY + 34, wPt: contentW - 32, hPt: 58,
                text: titleText, fontSizePt: scaleDisplayFontSize(24, typography.primaryFont), fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
            });

            const botY = contentY + headH + 14;
            const botH = contentY + contentH - botY;
            const leftW = Math.round(contentW * 0.6);
            const rightX = contentX + leftW + 14;
            const rightW = contentW - leftW - 14;

            pushFramedCard(elements, { id: `${slideId}_focus_card`, xPt: contentX, yPt: botY, wPt: leftW, hPt: botH, style, accent });
            elements.push({
                kind: "text", id: `${slideId}_spec_lbl`, xPt: contentX + 16, yPt: botY + 14, wPt: leftW - 32, hPt: 12,
                text: "// DOKUMENTASI PROYEK", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            if (descText) {
                elements.push({
                    kind: "text", id: `${slideId}_focus_desc`, xPt: contentX + 16, yPt: botY + 32, wPt: leftW - 32, hPt: botH - 46,
                    text: descText, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 9,
                });
            }

            pushFramedCard(elements, { id: `${slideId}_side_box`, xPt: rightX, yPt: botY, wPt: rightW, hPt: botH, style, accent });
            elements.push({
                kind: "text", id: `${slideId}_tools_lbl`, xPt: rightX + 14, yPt: botY + 14, wPt: rightW - 28, hPt: 12,
                text: "// STACK & TAUTAN", fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            if (toolItems.length > 0) {
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems, xPt: rightX + 14, yPt: botY + 34, maxW: rightW - 28, maxRows: 3,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            const linkCnt = buildLinkSpecs().length;
            if (linkCnt > 0) {
                renderLinkButtons(rightX + 14, botY + botH - (linkCnt * 30 + 6), rightW - 28, { stacked: true });
            }
        } else if (styleId === "neo_brutalism" || styleId === "comic_pop") {
            const headH = 110;
            const useAccentFill = styleId === "neo_brutalism";
            pushFramedCard(elements, {
                id: `${slideId}_head_slab`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: headH, style, accent,
                fill: useAccentFill ? accent : style.surfaceBg,
            });
            elements.push({
                kind: "text", id: `${slideId}_focus_meta`, xPt: contentX + 18, yPt: contentY + 14, wPt: contentW - 36, hPt: 14,
                text: [projectTypeText, dateLabel].filter(Boolean).join(" · "),
                fontSizePt: 9.5, fontFamily: "mono", fontWeight: 700, color: useAccentFill ? style.accentInk : accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_focus_title`, xPt: contentX + 18, yPt: contentY + 34, wPt: contentW - 36, hPt: 64,
                text: titleText, fontSizePt: scaleDisplayFontSize(25, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: useAccentFill ? style.accentInk : style.inkPrimary, lineHeight: 1.12, maxLines: 2,
            });

            const bodyY = contentY + headH + 16;
            const bodyH = Math.min(200, contentY + contentH - bodyY - 46);
            pushFramedCard(elements, { id: `${slideId}_focus_card`, xPt: contentX, yPt: bodyY, wPt: contentW, hPt: bodyH, style, accent });
            if (descText) {
                elements.push({
                    kind: "text", id: `${slideId}_focus_desc`, xPt: contentX + 18, yPt: bodyY + 16, wPt: contentW - 36, hPt: bodyH - 78,
                    text: descText, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 6,
                });
            }
            if (toolItems.length > 0 && bodyH >= 120) {
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems, xPt: contentX + 18, yPt: bodyY + bodyH - 54, maxW: contentW - 36, maxRows: 2,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.pageBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            renderLinkButtons(contentX, contentY + contentH - 28, editorialW);
        } else {
            // Swiss Editorial & Monochrome Studio 0-image Focus
            const isStudio = styleId === "monochrome_studio";
            pushAccentBarWithMark(elements, { idPrefix: `${slideId}_focus_bar`, xPt: contentX, yPt: contentY + 8, wPt: 36, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: `${slideId}_focus_meta`, xPt: contentX, yPt: contentY + 22, wPt: editorialW, hPt: 16,
                text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 10, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_focus_title`, xPt: contentX, yPt: contentY + 46, wPt: editorialW, hPt: 76,
                text: titleText, fontSizePt: scaleDisplayFontSize(isStudio ? 28 : 26, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 2,
            });
            if (descText) {
                pushFramedCard(elements, { id: `${slideId}_focus_card`, xPt: contentX, yPt: contentY + 132, wPt: contentW, hPt: 150, style, accent });
                elements.push({
                    kind: "text", id: `${slideId}_focus_desc`, xPt: contentX + 18, yPt: contentY + 150, wPt: contentW - 36, hPt: 118,
                    text: descText, fontSizePt: 11, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.6, maxLines: 7,
                });
            }
            const toolsY = contentY + 300;
            if (toolItems.length > 0 && toolsY + 40 <= contentY + contentH - 36) {
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems, xPt: contentX, yPt: toolsY, maxW: editorialW, maxRows: 2,
                    fontSizePt: 8.5, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            renderLinkButtons(contentX, contentY + contentH - 28, editorialW);
        }
    } else {
        // ==================================================================
        // 1..4 BENTO VISUAL SLIDES (Distinct Layouts per Style, Matched to resolveProjectLayoutGeometry)
        // ==================================================================
        const bentoSlots = computeBentoSlotRects(bentoArea, imageList.length, dims.orientation, 10, variant);
        const hasLinks = Boolean(demoHref || repoHref);

        if (styleId === "warm_atelier") {
            if (dims.orientation === "landscape") {
                // LEFT Bento Gallery -> RIGHT Narrative Spec Column
                const rightW = Math.round(contentW * 0.36);
                const rightX = contentX + contentW - rightW;

                pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: rightX, yPt: contentY + 4, wPt: 34, hPt: 3, accent, style });
                elements.push({
                    kind: "text", id: `${slideId}_type`, xPt: rightX, yPt: contentY + 16, wPt: rightW, hPt: 14,
                    text: projectTypeText, fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: rightX, yPt: contentY + 36, wPt: rightW, hPt: 66,
                    text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 20 : 22, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
                });
                let cY = contentY + (compact ? 106 : 114);
                if (dateLabel) {
                    elements.push({
                        kind: "text", id: `${slideId}_date`, xPt: rightX, yPt: cY, wPt: rightW, hPt: 14,
                        text: `Periode · ${dateLabel}`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 500, color: style.inkMuted, maxLines: 1,
                    });
                    cY += 22;
                }
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: rightX, yPt: cY, wPt: rightW, hPt: 152,
                        text: descText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 9,
                    });
                }
                const tY = contentY + contentH - (hasLinks ? 90 : 54);
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems, xPt: rightX, yPt: tY, maxW: rightW, maxRows: 2,
                        fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX, contentY + contentH - 26, rightW);
                }
            } else {
                // Portrait Gallery-First: TOP Bento -> Bottom Dual Colophon Band
                const bottomY = bentoArea.yPt + bentoArea.hPt + 20;
                const bottomH = contentY + contentH - bottomY;
                elements.push({ kind: "rect", id: `${slideId}_atelier_rule`, xPt: contentX, yPt: bottomY - 10, wPt: contentW, hPt: 0.75, fill: style.borderColor });

                const leftW = Math.round(contentW * 0.58);
                const rightX = contentX + leftW + 18;
                const rightW = contentW - leftW - 18;

                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX, yPt: bottomY, wPt: leftW, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 8.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX, yPt: bottomY + 16, wPt: leftW, hPt: 44,
                    text: titleText, fontSizePt: scaleDisplayFontSize(18, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.15, maxLines: 2,
                });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX, yPt: bottomY + 64, wPt: leftW, hPt: Math.max(44, bottomH - 64),
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 5,
                    });
                }

                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: rightX, yPt: bottomY + 2, maxW: rightW, maxRows: 3,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX, bottomY + bottomH - 26, rightW, { singleOnly: true });
                }
            }
        } else if (styleId === "monochrome_studio") {
            if (dims.orientation === "landscape") {
                // TOP Cinema Panorama Header Strip (98pt) -> Full Width Bento Below
                const leftW = Math.round(contentW * 0.5);
                const rightX = contentX + leftW + 20;
                const rightW = contentW - leftW - 20;

                pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX, yPt: contentY + 2, wPt: 34, hPt: 3, accent, style });
                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX, yPt: contentY + 13, wPt: leftW, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 8.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX, yPt: contentY + 30, wPt: leftW, hPt: 64,
                    text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 21 : 23, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
                });

                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: rightX, yPt: contentY + 2, wPt: rightW, hPt: 58,
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.4, maxLines: 3,
                    });
                }
                if (toolItems.length > 0) {
                    const toolsW = hasLinks ? rightW * 0.55 : rightW;
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 3), xPt: rightX, yPt: contentY + 68, maxW: toolsW, maxRows: 1,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX + rightW * 0.57, contentY + 68, rightW * 0.43, { singleOnly: true, alignRight: true });
                }
            } else {
                // Portrait Cinema Sandwiched: Top Title Strip (82pt) -> Bento Middle -> Bottom Colophon
                pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX, yPt: contentY, wPt: 30, hPt: 3, accent, style });
                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX, yPt: contentY + 10, wPt: contentW, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX, yPt: contentY + 27, wPt: contentW, hPt: 52,
                    text: titleText, fontSizePt: scaleDisplayFontSize(21, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
                });

                const botY = bentoArea.yPt + bentoArea.hPt + 14;
                const botH = contentY + contentH - botY;
                const leftW = Math.round(contentW * 0.58);
                const rightX = contentX + leftW + 14;
                const rightW = contentW - leftW - 14;

                pushFramedCard(elements, { id: `${slideId}_desc_card`, xPt: contentX, yPt: botY, wPt: leftW, hPt: botH, style, accent });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 14, yPt: botY + 12, wPt: leftW - 28, hPt: botH - 24,
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 6,
                    });
                }
                pushFramedCard(elements, { id: `${slideId}_spec_card`, xPt: rightX, yPt: botY, wPt: rightW, hPt: botH, style, accent });
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: rightX + 12, yPt: botY + 12, maxW: rightW - 24, maxRows: 3,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX + 12, botY + botH - 34, rightW - 24, { singleOnly: true });
                }
            }
        } else if (styleId === "tech_terminal") {
            if (dims.orientation === "landscape") {
                // TOP Framed Spec Banner (98pt) -> BOTTOM Left Stack/Links Rail (25%) + Right Tech Grid Bento
                const headerH = 98;
                pushFramedCard(elements, { id: `${slideId}_spec_banner`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: headerH, style, accent, withTechRail: true });
                const hLeftW = Math.round(contentW * 0.46);
                const hRightX = contentX + hLeftW + 18;
                const hRightW = contentW - hLeftW - 34;

                elements.push({
                    kind: "text", id: `${slideId}_type`, xPt: contentX + 14, yPt: contentY + 12, wPt: hLeftW, hPt: 13,
                    text: `// ${[projectTypeText, dateLabel].filter(Boolean).join(" · ")}`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 14, yPt: contentY + 28, wPt: hLeftW, hPt: 60,
                    text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 19 : 21, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.14, maxLines: 2,
                });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: hRightX, yPt: contentY + 14, wPt: hRightW, hPt: headerH - 28,
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.42, maxLines: 5,
                    });
                }

                const sideY = bentoArea.yPt;
                const sideW = Math.round(contentW * 0.25);
                const sideH = bentoArea.hPt;
                pushFramedCard(elements, { id: `${slideId}_rail_card`, xPt: contentX, yPt: sideY, wPt: sideW, hPt: sideH, style, accent });
                elements.push({
                    kind: "text", id: `${slideId}_tools_lbl`, xPt: contentX + 12, yPt: sideY + 14, wPt: sideW - 24, hPt: 12,
                    text: "// TECH STACK", fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems, xPt: contentX + 12, yPt: sideY + 32, maxW: sideW - 24, maxRows: 4,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                const linkCount = buildLinkSpecs().length;
                if (linkCount > 0) {
                    renderLinkButtons(contentX + 12, sideY + sideH - (linkCount * 30 + 6), sideW - 24, { stacked: true });
                }
            } else {
                // Portrait Tech Terminal: Top Spec Box (topMetaH) + Tech Grid Bento Below
                const topMetaH = Math.min(242, Math.round(contentH * 0.35));
                pushFramedCard(elements, { id: `${slideId}_spec_banner`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: topMetaH, style, accent, withTechRail: true });
                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX + 16, yPt: contentY + 12, wPt: contentW - 32, hPt: 13,
                    text: `// ${[projectTypeText, dateLabel].filter(Boolean).join(" · ")}`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 16, yPt: contentY + 28, wPt: contentW - 32, hPt: 44,
                    text: titleText, fontSizePt: scaleDisplayFontSize(19, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.14, maxLines: 2,
                });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 16, yPt: contentY + 76, wPt: contentW - 32, hPt: Math.max(54, topMetaH - 122),
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.42, maxLines: 5,
                    });
                }
                const bottomRowY = contentY + topMetaH - 36;
                if (toolItems.length > 0) {
                    const toolsW = hasLinks ? contentW * 0.52 : contentW - 32;
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: contentX + 16, yPt: bottomRowY + 2, maxW: toolsW, maxRows: 1,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(contentX + 16 + contentW * 0.53, bottomRowY, contentW * 0.43, { singleOnly: true, alignRight: true });
                }
            }
        } else if (styleId === "neo_brutalism") {
            if (dims.orientation === "landscape") {
                // Left Brutal Column 42%: Filled Accent Title Slab + Description Slab + 0px Buttons -> Right Brutal Blocks
                const leftW = Math.round(contentW * 0.42);
                const slabH = compact ? 104 : 114;
                pushFramedCard(elements, { id: `${slideId}_title_slab`, xPt: contentX, yPt: contentY, wPt: leftW, hPt: slabH, style, accent, fill: accent });
                elements.push({
                    kind: "text", id: `${slideId}_type`, xPt: contentX + 14, yPt: contentY + 12, wPt: leftW - 28, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700, color: style.accentInk, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 14, yPt: contentY + 30, wPt: leftW - 28, hPt: slabH - 40,
                    text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 19 : 21, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.accentInk, lineHeight: 1.12, maxLines: 3,
                });

                const descBoxY = contentY + slabH + 14;
                const descBoxH = contentY + contentH - descBoxY - (hasLinks ? 38 : 0);
                pushFramedCard(elements, { id: `${slideId}_desc_card`, xPt: contentX, yPt: descBoxY, wPt: leftW, hPt: descBoxH, style, accent });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 14, yPt: descBoxY + 14, wPt: leftW - 28, hPt: Math.max(60, descBoxH - 84),
                        text: descText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.48, maxLines: 7,
                    });
                }
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems, xPt: contentX + 14, yPt: descBoxY + descBoxH - 60, maxW: leftW - 28, maxRows: 2,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: 0,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(contentX, contentY + contentH - 26, leftW);
                }
            } else {
                // Portrait Neo-Brutalism: Top Accent Slab (104pt) -> Middle Bento -> Bottom Dual Slab Band
                const topBannerH = 104;
                pushFramedCard(elements, { id: `${slideId}_title_slab`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: topBannerH, style, accent, fill: accent });
                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX + 16, yPt: contentY + 12, wPt: contentW - 32, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 9, fontFamily: "mono", fontWeight: 700, color: style.accentInk, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 16, yPt: contentY + 30, wPt: contentW - 32, hPt: 64,
                    text: titleText, fontSizePt: scaleDisplayFontSize(22, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.accentInk, lineHeight: 1.12, maxLines: 2,
                });

                const botY = bentoArea.yPt + bentoArea.hPt + 14;
                const botH = contentY + contentH - botY;
                const leftW = Math.round(contentW * 0.58);
                const rightX = contentX + leftW + 14;
                const rightW = contentW - leftW - 14;

                pushFramedCard(elements, { id: `${slideId}_desc_card`, xPt: contentX, yPt: botY, wPt: leftW, hPt: botH, style, accent });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 14, yPt: botY + 12, wPt: leftW - 28, hPt: botH - 24,
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 6,
                    });
                }
                pushFramedCard(elements, { id: `${slideId}_spec_card`, xPt: rightX, yPt: botY, wPt: rightW, hPt: botH, style, accent });
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: rightX + 12, yPt: botY + 12, maxW: rightW - 24, maxRows: 3,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.surfaceAltBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: 0,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX + 12, botY + botH - 34, rightW - 24, { singleOnly: true });
                }
            }
        } else if (styleId === "comic_pop") {
            if (dims.orientation === "landscape") {
                // Left Stacked Comic Panels 34%: Issue Title Panel + Narrative Panel + Action Pill Links
                const leftW = Math.round(contentW * 0.34);
                const headH = compact ? 104 : 114;

                pushFramedCard(elements, { id: `${slideId}_head_panel`, xPt: contentX, yPt: contentY, wPt: leftW, hPt: headH, style, accent });
                pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX + 12, yPt: contentY + 12, wPt: 26, accent, style });
                elements.push({
                    kind: "text", id: `${slideId}_type`, xPt: contentX + 12, yPt: contentY + 24, wPt: leftW - 24, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 8, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 12, yPt: contentY + 40, wPt: leftW - 24, hPt: headH - 48,
                    text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 18 : 20, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.14, maxLines: 3,
                });

                const storyY = contentY + headH + 14;
                const storyH = contentY + contentH - storyY - (hasLinks ? 38 : 0);
                pushFramedCard(elements, { id: `${slideId}_story_panel`, xPt: contentX, yPt: storyY, wPt: leftW, hPt: storyH, style, accent });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 12, yPt: storyY + 14, wPt: leftW - 24, hPt: Math.max(54, storyH - 82),
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 7,
                    });
                }
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems, xPt: contentX + 12, yPt: storyY + storyH - 60, maxW: leftW - 24, maxRows: 2,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.pageBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(contentX, contentY + contentH - 26, leftW);
                }
            } else {
                // Portrait Comic Pop: Top Header Panel (96pt) -> Middle Comic Strip -> Bottom Caption/Pill Panels
                const headH = 96;
                pushFramedCard(elements, { id: `${slideId}_head_panel`, xPt: contentX, yPt: contentY, wPt: contentW, hPt: headH, style, accent });
                pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX + 14, yPt: contentY + 12, wPt: 28, accent, style });
                elements.push({
                    kind: "text", id: `${slideId}_meta`, xPt: contentX + 14, yPt: contentY + 24, wPt: contentW - 28, hPt: 13,
                    text: [projectTypeText, dateLabel].filter(Boolean).join(" · "), fontSizePt: 8.5, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `${slideId}_title`, xPt: contentX + 14, yPt: contentY + 40, wPt: contentW - 28, hPt: 48,
                    text: titleText, fontSizePt: scaleDisplayFontSize(20, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                    color: style.inkPrimary, lineHeight: 1.14, maxLines: 2,
                });

                const botY = bentoArea.yPt + bentoArea.hPt + 14;
                const botH = contentY + contentH - botY;
                const leftW = Math.round(contentW * 0.58);
                const rightX = contentX + leftW + 14;
                const rightW = contentW - leftW - 14;

                pushFramedCard(elements, { id: `${slideId}_story_panel`, xPt: contentX, yPt: botY, wPt: leftW, hPt: botH, style, accent });
                if (descText) {
                    elements.push({
                        kind: "text", id: `${slideId}_desc`, xPt: contentX + 14, yPt: botY + 12, wPt: leftW - 28, hPt: botH - 24,
                        text: descText, fontSizePt: 9, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 6,
                    });
                }
                pushFramedCard(elements, { id: `${slideId}_pill_panel`, xPt: rightX, yPt: botY, wPt: rightW, hPt: botH, style, accent });
                if (toolItems.length > 0) {
                    const tl = layoutBadgeChips({
                        prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: rightX + 12, yPt: botY + 12, maxW: rightW - 24, maxRows: 3,
                        fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                        fill: style.pageBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                    });
                    elements.push(...tl.elements);
                }
                if (hasLinks) {
                    renderLinkButtons(rightX + 12, botY + botH - 34, rightW - 24, { singleOnly: true });
                }
            }
        } else if (dims.orientation === "landscape") {
            // STYLE 1: SWISS EDITORIAL Landscape Split
            const leftW = Math.round(contentW * 0.36);
            pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX, yPt: contentY + 2, wPt: 30, hPt: 3, accent, style });
            elements.push({
                kind: "text", id: `${slideId}_type`, xPt: contentX, yPt: contentY + 14, wPt: leftW, hPt: 14,
                text: projectTypeText, fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_title`, xPt: contentX, yPt: contentY + 34, wPt: leftW, hPt: 64,
                text: titleText, fontSizePt: scaleDisplayFontSize(compact ? 20 : 22, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
            });
            let leftCursorY = contentY + (compact ? 104 : 112);
            if (dateLabel) {
                elements.push({
                    kind: "text", id: `${slideId}_date`, xPt: contentX, yPt: leftCursorY, wPt: leftW, hPt: 14,
                    text: `Periode · ${dateLabel}`, fontSizePt: 8.5, fontFamily: "mono", fontWeight: 500, color: style.inkMuted, maxLines: 1,
                });
                leftCursorY += 22;
            }
            if (descText) {
                elements.push({
                    kind: "text", id: `${slideId}_desc`, xPt: contentX, yPt: leftCursorY, wPt: leftW, hPt: 155,
                    text: descText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 9,
                });
            }
            const toolsBaseY = contentY + contentH - (hasLinks ? 90 : 54);
            if (toolItems.length > 0) {
                elements.push({
                    kind: "text", id: `${slideId}_tools_lbl`, xPt: contentX, yPt: toolsBaseY - 15, wPt: leftW, hPt: 12,
                    text: "ALAT & TEKNOLOGI", fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems, xPt: contentX, yPt: toolsBaseY, maxW: leftW, maxRows: 2,
                    fontSizePt: 8, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            if (hasLinks) {
                renderLinkButtons(contentX, contentY + contentH - 26, leftW);
            }
        } else {
            // STYLE 1: SWISS EDITORIAL Portrait Vertical Stack
            const topMetaH = Math.min(228, Math.round(contentH * 0.33));
            const headerBadgeRow = [projectTypeText, dateLabel].filter(Boolean).join(" · ");
            pushAccentBarWithMark(elements, { idPrefix: `${slideId}_bar`, xPt: contentX, yPt: contentY, wPt: 28, hPt: 3, accent, style });
            elements.push({
                kind: "text", id: `${slideId}_meta`, xPt: contentX, yPt: contentY + 10, wPt: contentW, hPt: 14,
                text: headerBadgeRow, fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: `${slideId}_title`, xPt: contentX, yPt: contentY + 28, wPt: contentW, hPt: 46,
                text: titleText, fontSizePt: scaleDisplayFontSize(20, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 2,
            });
            if (descText) {
                elements.push({
                    kind: "text", id: `${slideId}_desc`, xPt: contentX, yPt: contentY + 78, wPt: contentW, hPt: 80,
                    text: descText, fontSizePt: 9.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 5,
                });
            }
            const bottomRowY = contentY + topMetaH - 26;
            if (toolItems.length > 0) {
                const toolsMaxW = hasLinks ? contentW * 0.56 : contentW;
                const tl = layoutBadgeChips({
                    prefix: `${slideId}_tool`, items: toolItems.slice(0, 4), xPt: contentX, yPt: bottomRowY + 1, maxW: toolsMaxW, maxRows: 1,
                    fontSizePt: 7.5, fontFamily: "mono", fontId: typography.metaFont,
                    fill: style.surfaceBg, stroke: style.cardStrokeColor, strokeWidthPt: chipStrokeW, textColor: style.inkPrimary, radiusPt: style.chipRadiusPt,
                });
                elements.push(...tl.elements);
            }
            if (hasLinks) {
                renderLinkButtons(contentX + contentW * 0.58, bottomRowY, contentW * 0.42, { singleOnly: true, alignRight: true });
            }
        }

        renderBentoImages(bentoSlots);
    }

    return {
        id: slideId,
        slideType: "project",
        pageNumber: projectIndex + 2,
        totalPages,
        label: project.title.trim() || `Proyek ${projectIndex + 1}`,
        widthPt: dims.widthPt,
        heightPt: dims.heightPt,
        widthIn: dims.widthIn,
        heightIn: dims.heightIn,
        backgroundColor: style.pageBg,
        elements,
    };
}

function buildClosingSlide(
    deck: PortfolioDeckData,
    dims: PageDimensionsSpec,
    style: DeckStyleTokens,
    typography: PortfolioTypographyConfig,
    accent: string,
    totalPages: number
): SlideBlueprint {
    const margin = dims.heightPt <= 560 ? 34 : 40;
    const contentX = margin;
    const contentY = margin + 34;
    const contentW = dims.widthPt - margin * 2;
    const contentH = dims.heightPt - margin - 20 - contentY;
    const limits = getDeckTextLimits(deck.pageConfig);
    const { closing, cover } = deck;
    const styleId = style.id;
    const compact = dims.heightPt <= 560;

    const elements: SlideBlueprintElement[] = buildChromeElements({
        slideId: "closing",
        eyebrow: "Penutup & Kontak",
        pageNumber: totalPages,
        totalPages,
        deck,
        dims,
        style,
        typography,
        margin,
    });

    const headline = clampText(closing.headline || "Terima Kasih", limits.closingHeadline);
    const message = clampText(closing.message || "", limits.closingMessage);
    const ctaHref = sanitizeExternalUrl(closing.ctaUrl);
    const ctaLabel = (closing.ctaLabel || "Hubungi Saya").trim();

    const contactCards: CoverContactRow[] = [];
    if (closing.repeatContacts) {
        if (cover.email.trim()) contactCards.push({ label: "EMAIL", value: cover.email.trim(), href: `mailto:${cover.email.trim()}` });
        if (cover.phone.trim()) contactCards.push({ label: "TELEPON", value: cover.phone.trim() });
        if (cover.location.trim()) contactCards.push({ label: "LOKASI", value: cover.location.trim() });
        if (cover.website?.trim()) {
            contactCards.push({ label: "WEBSITE", value: formatDisplayUrl(cover.website), href: sanitizeExternalUrl(cover.website) });
        }
        if (cover.linkedin?.trim()) {
            contactCards.push({ label: "LINKEDIN", value: formatDisplayUrl(cover.linkedin), href: sanitizeExternalUrl(cover.linkedin) });
        }
        if (cover.github?.trim()) {
            contactCards.push({ label: "GITHUB", value: formatDisplayUrl(cover.github), href: sanitizeExternalUrl(cover.github) });
        }
    }

    const primaryCharFactor = PORTFOLIO_FONT_CATALOG[typography.primaryFont]?.charFactor ?? 0.6;
    const btnW = Math.min(contentW, 280, Math.max(150, Math.ceil(ctaLabel.length * (10 * primaryCharFactor) + 38)));

    if (styleId === "warm_atelier") {
        // WARM ATELIER: Left Colophon Statement + Right Unified Contact Ledger Card
        if (dims.orientation === "landscape") {
            const leftW = Math.round(contentW * 0.54);
            const rightX = contentX + leftW + 24;
            const rightW = contentW - leftW - 24;

            pushAccentBarWithMark(elements, { idPrefix: "closing_bar", xPt: contentX, yPt: contentY + 12, wPt: 40, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: "closing_subtitle", xPt: contentX, yPt: contentY + 28, wPt: leftW, hPt: 14,
                text: cover.fullName ? `MONOGRAF · ${cover.fullName.toUpperCase()}` : "SIAP BERKOLABORASI",
                fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "closing_headline", xPt: contentX, yPt: contentY + 50, wPt: leftW, hPt: 96,
                text: headline, fontSizePt: scaleDisplayFontSize(compact ? 26 : 30, typography.primaryFont),
                fontFamily: "display", fontWeight: 800, color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
            });
            let cY = contentY + 154;
            if (message) {
                elements.push({
                    kind: "text", id: "closing_message", xPt: contentX, yPt: cY, wPt: leftW, hPt: 98,
                    text: message, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 5,
                });
                cY += 110;
            }
            if (ctaHref) {
                pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX, yPt: cY, wPt: btnW, hPt: 32, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
                elements.push({
                    kind: "text", id: "closing_cta_txt", xPt: contentX + 12, yPt: cY, wPt: btnW - 24, hPt: 32,
                    text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                    fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
                });
            }
            if (contactCards.length > 0) {
                pushFramedCard(elements, { id: "closing_card_bg_0", xPt: rightX, yPt: contentY, wPt: rightW, hPt: contentH, style, accent });
                elements.push({
                    kind: "text", id: "closing_ledger_hdr", xPt: rightX + 20, yPt: contentY + 20, wPt: rightW - 40, hPt: 13,
                    text: "KORESPONDENSI & TAUTAN", fontSizePt: 8.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                let ry = contentY + 46;
                const step = Math.min(54, Math.floor((contentH - 64) / Math.max(1, contactCards.length)));
                contactCards.slice(0, 6).forEach((card, idx) => {
                    elements.push({ kind: "rect", id: `closing_row_line_${idx}`, xPt: rightX + 20, yPt: ry, wPt: rightW - 40, hPt: 0.75, fill: style.borderColor });
                    elements.push({
                        kind: "text", id: `closing_card_lbl_${idx}`, xPt: rightX + 20, yPt: ry + 8, wPt: rightW - 40, hPt: 11,
                        text: card.label, fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                    });
                    elements.push({
                        kind: "text", id: `closing_card_val_${idx}`, xPt: rightX + 20, yPt: ry + 22, wPt: rightW - 40, hPt: 16,
                        text: fitSingleLineText(card.value, rightW - 40, 9.5, "body", typography.secondaryFont),
                        fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                    });
                    ry += step;
                });
            }
        } else {
            // Portrait Warm Atelier: Left Editorial Statement Top + Wide Ledger Bottom
            pushAccentBarWithMark(elements, { idPrefix: "closing_bar", xPt: contentX, yPt: contentY + 8, wPt: 38, hPt: 3.5, accent, style });
            elements.push({
                kind: "text", id: "closing_subtitle", xPt: contentX, yPt: contentY + 24, wPt: contentW, hPt: 14,
                text: cover.fullName ? `MONOGRAF · ${cover.fullName.toUpperCase()}` : "SIAP BERKOLABORASI",
                fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "closing_headline", xPt: contentX, yPt: contentY + 46, wPt: contentW, hPt: 84,
                text: headline, fontSizePt: scaleDisplayFontSize(28, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
            });
            let cY = contentY + 138;
            if (message) {
                elements.push({
                    kind: "text", id: "closing_message", xPt: contentX, yPt: cY, wPt: contentW, hPt: 82,
                    text: message, fontSizePt: 10.5, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 4,
                });
                cY += 94;
            }
            if (ctaHref) {
                pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX, yPt: cY, wPt: btnW, hPt: 32, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
                elements.push({
                    kind: "text", id: "closing_cta_txt", xPt: contentX + 12, yPt: cY, wPt: btnW - 24, hPt: 32,
                    text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                    fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
                });
                cY += 46;
            }
            if (contactCards.length > 0) {
                const lTop = Math.max(cY + 14, contentY + contentH - 252);
                const lH = contentY + contentH - lTop;
                pushFramedCard(elements, { id: "closing_card_bg_0", xPt: contentX, yPt: lTop, wPt: contentW, hPt: lH, style, accent });
                const cHalf = (contentW - 44) / 2;
                contactCards.slice(0, 6).forEach((card, idx) => {
                    const col = idx % 2;
                    const row = Math.floor(idx / 2);
                    const cx = contentX + 18 + col * (cHalf + 12);
                    const cy = lTop + 18 + row * 72;
                    elements.push({ kind: "rect", id: `closing_row_line_${idx}`, xPt: cx, yPt: cy, wPt: cHalf, hPt: 0.75, fill: style.borderColor });
                    elements.push({
                        kind: "text", id: `closing_card_lbl_${idx}`, xPt: cx, yPt: cy + 8, wPt: cHalf, hPt: 11,
                        text: card.label, fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                    });
                    elements.push({
                        kind: "text", id: `closing_card_val_${idx}`, xPt: cx, yPt: cy + 22, wPt: cHalf, hPt: 16,
                        text: fitSingleLineText(card.value, cHalf, 9.5, "body", typography.secondaryFont),
                        fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                    });
                });
            }
        }
    } else if (styleId === "monochrome_studio") {
        // MONOCHROME STUDIO: Centered Cinema Spotlight Closing + Compact Bottom Contact Strip
        const stageW = Math.min(contentW, 560);
        const stageX = contentX + (contentW - stageW) / 2;
        elements.push({
            kind: "rect", id: "closing_bar", xPt: contentX + contentW / 2 - 22, yPt: contentY + 14, wPt: 44, hPt: 3.5, fill: accent, radiusPt: 2,
        });
        elements.push({
            kind: "text", id: "closing_subtitle", xPt: stageX, yPt: contentY + 28, wPt: stageW, hPt: 14,
            text: cover.fullName ? `STUDIO · ${cover.fullName.toUpperCase()}` : "SIAP BERKOLABORASI",
            fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, align: "center", maxLines: 1,
        });
        elements.push({
            kind: "text", id: "closing_headline", xPt: stageX, yPt: contentY + 48, wPt: stageW, hPt: 84,
            text: headline, fontSizePt: scaleDisplayFontSize(compact ? 28 : 34, typography.primaryFont), fontFamily: "display", fontWeight: 800,
            color: style.inkPrimary, align: "center", lineHeight: 1.12, maxLines: 3,
        });
        let cY = contentY + (compact ? 136 : 148);
        if (message) {
            const msgH = compact ? 72 : 84;
            elements.push({
                kind: "text", id: "closing_message", xPt: stageX, yPt: cY, wPt: stageW, hPt: msgH,
                text: message, fontSizePt: 11, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, align: "center", lineHeight: 1.5, maxLines: 4,
            });
            cY += msgH + 10;
        }
        if (ctaHref) {
            const bx = contentX + Math.round((contentW - btnW) / 2);
            pushFramedButton(elements, { id: "closing_cta_bg", xPt: bx, yPt: cY, wPt: btnW, hPt: 34, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
            elements.push({
                kind: "text", id: "closing_cta_txt", xPt: bx + 12, yPt: cY, wPt: btnW - 24, hPt: 34,
                text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
            });
        }
        if (contactCards.length > 0) {
            const cols = dims.orientation === "landscape" ? 3 : 2;
            const gap = 10;
            const cw = (contentW - gap * (cols - 1)) / cols;
            const ch = 48;
            const rows = Math.ceil(Math.min(6, contactCards.length) / cols);
            const gTop = contentY + contentH - (rows * ch + (rows - 1) * gap);
            contactCards.slice(0, 6).forEach((card, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const cx = contentX + col * (cw + gap);
                const cy = gTop + row * (ch + gap);
                pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: cx, yPt: cy, wPt: cw, hPt: ch, style, accent });
                elements.push({
                    kind: "text", id: `closing_card_lbl_${idx}`, xPt: cx + 12, yPt: cy + 8, wPt: cw - 24, hPt: 11,
                    text: card.label, fontSizePt: 7, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `closing_card_val_${idx}`, xPt: cx + 12, yPt: cy + 22, wPt: cw - 24, hPt: 15,
                    text: fitSingleLineText(card.value, cw - 24, 9, "body", typography.secondaryFont),
                    fontSizePt: 9, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                });
            });
        }
    } else if (styleId === "tech_terminal") {
        // TECH TERMINAL: Split CTA Terminal Module + Vertical Stacked Endpoint Bars
        if (dims.orientation === "landscape") {
            const leftW = Math.round(contentW * 0.49);
            const rightX = contentX + leftW + 18;
            const rightW = contentW - leftW - 18;

            pushFramedCard(elements, { id: "closing_cta_box", xPt: contentX, yPt: contentY, wPt: leftW, hPt: contentH, style, accent, withTechRail: true });
            elements.push({
                kind: "text", id: "closing_subtitle", xPt: contentX + 18, yPt: contentY + 20, wPt: leftW - 36, hPt: 14,
                text: cover.fullName ? `> HANDOFF // ${cover.fullName.toUpperCase()}` : "> SIAP BERKOLABORASI",
                fontSizePt: 9, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "closing_headline", xPt: contentX + 18, yPt: contentY + 42, wPt: leftW - 36, hPt: 92,
                text: headline, fontSizePt: scaleDisplayFontSize(compact ? 25 : 28, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
            });
            let cY = contentY + 144;
            if (message) {
                elements.push({
                    kind: "text", id: "closing_message", xPt: contentX + 18, yPt: cY, wPt: leftW - 36, hPt: 94,
                    text: message, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.5, maxLines: 5,
                });
                cY += 108;
            }
            if (ctaHref) {
                pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX + 18, yPt: cY, wPt: Math.min(leftW - 36, btnW), hPt: 32, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
                elements.push({
                    kind: "text", id: "closing_cta_txt", xPt: contentX + 30, yPt: cY, wPt: Math.min(leftW - 36, btnW) - 24, hPt: 32,
                    text: fitSingleLineText(ctaLabel, Math.min(leftW - 36, btnW) - 24, 10, "display", typography.primaryFont),
                    fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
                });
            }

            // Stacked Endpoint Bars on Right
            if (contactCards.length > 0) {
                const count = Math.min(6, contactCards.length);
                const gap = 8;
                const rowH = Math.min(54, Math.floor((contentH - gap * Math.max(0, count - 1)) / Math.max(1, count)));
                contactCards.slice(0, count).forEach((card, idx) => {
                    const cy = contentY + idx * (rowH + gap);
                    pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: rightX, yPt: cy, wPt: rightW, hPt: rowH, style, accent, withTechRail: true });
                    elements.push({
                        kind: "text", id: `closing_card_lbl_${idx}`, xPt: rightX + 14, yPt: cy + Math.round((rowH - 14) / 2), wPt: 82, hPt: 14,
                        text: card.label, fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                    });
                    elements.push({
                        kind: "text", id: `closing_card_val_${idx}`, xPt: rightX + 102, yPt: cy + Math.round((rowH - 16) / 2), wPt: rightW - 116, hPt: 16,
                        text: fitSingleLineText(card.value, rightW - 116, 9.5, "body", typography.secondaryFont),
                        fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                    });
                });
            }
        } else {
            // Portrait Tech Terminal
            pushFramedCard(elements, { id: "closing_cta_box", xPt: contentX, yPt: contentY, wPt: contentW, hPt: 270, style, accent, withTechRail: true });
            elements.push({
                kind: "text", id: "closing_subtitle", xPt: contentX + 18, yPt: contentY + 18, wPt: contentW - 36, hPt: 14,
                text: cover.fullName ? `> HANDOFF // ${cover.fullName.toUpperCase()}` : "> SIAP BERKOLABORASI",
                fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
            });
            elements.push({
                kind: "text", id: "closing_headline", xPt: contentX + 18, yPt: contentY + 40, wPt: contentW - 36, hPt: 82,
                text: headline, fontSizePt: scaleDisplayFontSize(26, typography.primaryFont), fontFamily: "display", fontWeight: 800,
                color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
            });
            let cY = contentY + 130;
            if (message) {
                elements.push({
                    kind: "text", id: "closing_message", xPt: contentX + 18, yPt: cY, wPt: contentW - 36, hPt: 76,
                    text: message, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.48, maxLines: 4,
                });
                cY += 86;
            }
            if (ctaHref) {
                pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX + 18, yPt: cY, wPt: btnW, hPt: 32, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
                elements.push({
                    kind: "text", id: "closing_cta_txt", xPt: contentX + 30, yPt: cY, wPt: btnW - 24, hPt: 32,
                    text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                    fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
                });
            }
            if (contactCards.length > 0) {
                const startListY = contentY + 286;
                const availH = contentY + contentH - startListY;
                const count = Math.min(6, contactCards.length);
                const gap = 8;
                const rowH = Math.min(52, Math.floor((availH - gap * Math.max(0, count - 1)) / Math.max(1, count)));
                contactCards.slice(0, count).forEach((card, idx) => {
                    const cy = startListY + idx * (rowH + gap);
                    pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: contentX, yPt: cy, wPt: contentW, hPt: rowH, style, accent, withTechRail: true });
                    elements.push({
                        kind: "text", id: `closing_card_lbl_${idx}`, xPt: contentX + 16, yPt: cy + Math.round((rowH - 14) / 2), wPt: 88, hPt: 14,
                        text: card.label, fontSizePt: 8, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                    });
                    elements.push({
                        kind: "text", id: `closing_card_val_${idx}`, xPt: contentX + 112, yPt: cy + Math.round((rowH - 16) / 2), wPt: contentW - 128, hPt: 16,
                        text: fitSingleLineText(card.value, contentW - 128, 9.5, "body", typography.secondaryFont),
                        fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                    });
                });
            }
        }
    } else if (styleId === "neo_brutalism") {
        // NEO-BRUTALISM: Bold Filled Accent Slab Banner Top + Contrasting 0px Contact Slabs Bottom
        const slabH = compact ? 208 : 224;
        pushFramedCard(elements, { id: "closing_hero_slab", xPt: contentX, yPt: contentY, wPt: contentW, hPt: slabH, style, accent, fill: accent });
        elements.push({
            kind: "text", id: "closing_subtitle", xPt: contentX + 18, yPt: contentY + 14, wPt: contentW - 36, hPt: 14,
            text: cover.fullName ? `KONTAK · ${cover.fullName.toUpperCase()}` : "SIAP BERKOLABORASI",
            fontSizePt: 9.5, fontFamily: "mono", fontWeight: 700, color: style.accentInk, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "closing_headline", xPt: contentX + 18, yPt: contentY + 34, wPt: contentW - 36, hPt: 68,
            text: headline, fontSizePt: scaleDisplayFontSize(compact ? 25 : 29, typography.primaryFont), fontFamily: "display", fontWeight: 800,
            color: style.accentInk, lineHeight: 1.12, maxLines: 2,
        });
        if (message) {
            elements.push({
                kind: "text", id: "closing_message", xPt: contentX + 18, yPt: contentY + 106, wPt: contentW - 36, hPt: compact ? 44 : 52,
                text: message, fontSizePt: 10, fontFamily: "body", fontWeight: 500, color: style.accentInk, lineHeight: 1.45, maxLines: 3,
            });
        }
        if (ctaHref) {
            const btnY = contentY + slabH - 44;
            pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX + 18, yPt: btnY, wPt: btnW, hPt: 30, fill: style.surfaceBg, stroke: style.cardStrokeColor, radiusPt: 0, style });
            elements.push({
                kind: "text", id: "closing_cta_txt", xPt: contentX + 30, yPt: btnY, wPt: btnW - 24, hPt: 30,
                text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.inkPrimary, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
            });
        }

        if (contactCards.length > 0) {
            const cols = dims.orientation === "landscape" ? 3 : 2;
            const gap = 12;
            const cw = (contentW - gap * (cols - 1)) / cols;
            const ch = 52;
            const rows = Math.ceil(Math.min(6, contactCards.length) / cols);
            const gTop = Math.max(contentY + slabH + 18, contentY + contentH - (rows * ch + (rows - 1) * gap));
            contactCards.slice(0, 6).forEach((card, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const cx = contentX + col * (cw + gap);
                const cy = gTop + row * (ch + gap);
                pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: cx, yPt: cy, wPt: cw, hPt: ch, style, accent });
                elements.push({
                    kind: "text", id: `closing_card_lbl_${idx}`, xPt: cx + 12, yPt: cy + 10, wPt: cw - 24, hPt: 11,
                    text: card.label, fontSizePt: 7.5, fontFamily: "mono", fontWeight: 700, color: style.inkMuted, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `closing_card_val_${idx}`, xPt: cx + 12, yPt: cy + 25, wPt: cw - 24, hPt: 16,
                    text: fitSingleLineText(card.value, cw - 24, 9.5, "body", typography.secondaryFont),
                    fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                });
            });
        }
    } else if (styleId === "comic_pop") {
        // COMIC POP: Framed Comic Feature Panel Top + Credit Strip Bottom
        const panelH = compact ? 224 : 244;
        pushFramedCard(elements, { id: "closing_story_panel", xPt: contentX, yPt: contentY, wPt: contentW, hPt: panelH, style, accent });
        pushAccentBarWithMark(elements, { idPrefix: "closing_bar", xPt: contentX + 18, yPt: contentY + 16, wPt: 36, accent, style });
        elements.push({
            kind: "text", id: "closing_subtitle", xPt: contentX + 18, yPt: contentY + 32, wPt: contentW - 36, hPt: 14,
            text: cover.fullName ? `EPILOG · ${cover.fullName.toUpperCase()}` : "EPILOG KARYA",
            fontSizePt: 9.5, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "closing_headline", xPt: contentX + 18, yPt: contentY + 52, wPt: contentW - 36, hPt: 70,
            text: headline, fontSizePt: scaleDisplayFontSize(compact ? 25 : 29, typography.primaryFont), fontFamily: "display", fontWeight: 800,
            color: style.inkPrimary, lineHeight: 1.12, maxLines: 2,
        });
        const msgBottom = contentY + 126;
        if (message) {
            elements.push({
                kind: "text", id: "closing_message", xPt: contentX + 18, yPt: msgBottom, wPt: contentW - 36, hPt: 44,
                text: message, fontSizePt: 10, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.45, maxLines: 3,
            });
        }
        if (ctaHref) {
            const btnY = contentY + panelH - 44;
            pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX + 18, yPt: btnY, wPt: btnW, hPt: 30, fill: accent, stroke: style.cardStrokeColor, radiusPt: style.closingCtaRadiusPt, style });
            elements.push({
                kind: "text", id: "closing_cta_txt", xPt: contentX + 30, yPt: btnY, wPt: btnW - 24, hPt: 30,
                text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
            });
        }

        if (contactCards.length > 0) {
            const cols = dims.orientation === "landscape" ? 3 : 2;
            const gap = 10;
            const cw = (contentW - gap * (cols - 1)) / cols;
            const ch = 50;
            const rows = Math.ceil(Math.min(6, contactCards.length) / cols);
            const gTop = Math.max(contentY + panelH + 16, contentY + contentH - (rows * ch + (rows - 1) * gap));
            contactCards.slice(0, 6).forEach((card, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const cx = contentX + col * (cw + gap);
                const cy = gTop + row * (ch + gap);
                pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: cx, yPt: cy, wPt: cw, hPt: ch, style, accent });
                elements.push({
                    kind: "text", id: `closing_card_lbl_${idx}`, xPt: cx + 12, yPt: cy + 9, wPt: cw - 24, hPt: 11,
                    text: card.label, fontSizePt: 7.5, fontFamily: "mono", fontWeight: 700, color: accent, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `closing_card_val_${idx}`, xPt: cx + 12, yPt: cy + 24, wPt: cw - 24, hPt: 15,
                    text: fitSingleLineText(card.value, cw - 24, 9, "body", typography.secondaryFont),
                    fontSizePt: 9, fontFamily: "body", fontWeight: 600, color: style.inkPrimary, href: card.href, maxLines: 1,
                });
            });
        }
    } else {
        // STYLE 1: SWISS EDITORIAL Closing (Classic Asymmetric Top Statement + Bottom Cards Grid)
        const headW = dims.orientation === "landscape" ? Math.round(contentW * 0.68) : contentW;
        pushAccentBarWithMark(elements, { idPrefix: "closing_bar", xPt: contentX, yPt: contentY + 10, wPt: 38, hPt: 4, accent, style });
        elements.push({
            kind: "text", id: "closing_subtitle", xPt: contentX, yPt: contentY + 26, wPt: headW, hPt: 14,
            text: cover.fullName ? `PORTOFOLIO · ${cover.fullName.toUpperCase()}` : "SIAP BERKOLABORASI",
            fontSizePt: 9.5, fontFamily: "mono", fontWeight: 600, color: accent, maxLines: 1,
        });
        elements.push({
            kind: "text", id: "closing_headline", xPt: contentX, yPt: contentY + 48, wPt: headW, hPt: 84,
            text: headline, fontSizePt: scaleDisplayFontSize(compact ? 28 : 32, typography.primaryFont), fontFamily: "display", fontWeight: 800,
            color: style.inkPrimary, lineHeight: 1.15, maxLines: 3,
        });

        let cursorY = contentY + (compact ? 136 : 148);
        if (message) {
            const msgH = compact ? 84 : 92;
            elements.push({
                kind: "text", id: "closing_message", xPt: contentX, yPt: cursorY, wPt: headW, hPt: msgH,
                text: message, fontSizePt: 11, fontFamily: "body", fontWeight: 400, color: style.inkSecondary, lineHeight: 1.55, maxLines: 5,
            });
            cursorY += msgH + 12;
        }

        if (ctaHref) {
            pushFramedButton(elements, { id: "closing_cta_bg", xPt: contentX, yPt: cursorY, wPt: btnW, hPt: 32, fill: accent, stroke: accent, radiusPt: style.closingCtaRadiusPt, style });
            elements.push({
                kind: "text", id: "closing_cta_txt", xPt: contentX + 12, yPt: cursorY, wPt: btnW - 24, hPt: 32,
                text: fitSingleLineText(ctaLabel, btnW - 24, 10, "display", typography.primaryFont),
                fontSizePt: 10, fontFamily: "display", fontWeight: 700, color: style.accentInk, href: ctaHref, align: "center", valign: "middle", maxLines: 1,
            });
        }

        if (contactCards.length > 0) {
            const cols = dims.orientation === "landscape" ? 3 : 2;
            const cardGap = 10;
            const cardW = (contentW - cardGap * (cols - 1)) / cols;
            const cardH = 52;
            const rowsCount = Math.ceil(Math.min(6, contactCards.length) / cols);
            const gridTop = contentY + contentH - (rowsCount * cardH + (rowsCount - 1) * cardGap);

            contactCards.slice(0, 6).forEach((card, idx) => {
                const col = idx % cols;
                const row = Math.floor(idx / cols);
                const cx = contentX + col * (cardW + cardGap);
                const cy = gridTop + row * (cardH + cardGap);
                pushFramedCard(elements, { id: `closing_card_bg_${idx}`, xPt: cx, yPt: cy, wPt: cardW, hPt: cardH, style, accent });
                elements.push({
                    kind: "text", id: `closing_card_lbl_${idx}`, xPt: cx + 12, yPt: cy + 10, wPt: cardW - 24, hPt: 11,
                    text: card.label, fontSizePt: 7.5, fontFamily: "mono", fontWeight: 600, color: style.inkMuted, maxLines: 1,
                });
                elements.push({
                    kind: "text", id: `closing_card_val_${idx}`, xPt: cx + 12, yPt: cy + 25, wPt: cardW - 24, hPt: 16,
                    text: fitSingleLineText(card.value, cardW - 24, 9.5, "body", typography.secondaryFont),
                    fontSizePt: 9.5, fontFamily: "body", fontWeight: 600, color: card.href ? accent : style.inkPrimary, href: card.href, maxLines: 1,
                });
            });
        }
    }

    return {
        id: "slide_closing",
        slideType: "closing",
        pageNumber: totalPages,
        totalPages,
        label: "Penutup",
        widthPt: dims.widthPt,
        heightPt: dims.heightPt,
        widthIn: dims.widthIn,
        heightIn: dims.heightIn,
        backgroundColor: style.pageBg,
        elements,
    };
}

/**
 * Menghasilkan blueprint koordinat terpadu untuk seluruh slide deck (Cover + Projects + Closing).
 * Dipakai identik oleh Web Preview, ekspor PDF vector, dan ekspor PPTX editable.
 */
export function buildDeckSlideBlueprints(deck: PortfolioDeckData): SlideBlueprint[] {
    const dims = resolvePageDimensions(deck.pageConfig.size, deck.pageConfig.orientation);
    const style = resolveDeckStyleTokens(deck.pageConfig);
    const typography = resolveDeckTypography(deck.pageConfig);
    const accent = style.defaultAccent;
    const totalPages = 2 + deck.projects.length;

    const rawSlides: SlideBlueprint[] = [
        buildCoverSlide(deck, dims, style, typography, accent, totalPages),
        ...deck.projects.map((proj, index) =>
            buildProjectSlide(proj, index, deck, dims, style, typography, accent, totalPages)
        ),
        buildClosingSlide(deck, dims, style, typography, accent, totalPages),
    ];

    // Terapkan pemilihan font & clamp fontWeight per role secara seragam di seluruh elemen teks & gambar
    return rawSlides.map((slide) => ({
        ...slide,
        elements: slide.elements.map((el) => {
            if (el.kind === "image") {
                return {
                    ...el,
                    captionFontId: el.captionFontId ?? typography.secondaryFont,
                    placeholderFontId: el.placeholderFontId ?? typography.metaFont,
                };
            }
            if (el.kind !== "text") return el;
            const resolvedFontId: PortfolioFontId =
                el.fontFamily === "display"
                    ? typography.primaryFont
                    : el.fontFamily === "mono"
                      ? typography.metaFont
                      : typography.secondaryFont;
            return {
                ...el,
                fontId: resolvedFontId,
                fontWeight: clampFontWeightForFont(resolvedFontId, el.fontWeight),
            };
        }),
    }));
}
