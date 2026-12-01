import { useState } from "react";
import {
    Check,
    Layers,
    Monitor,
    Palette,
    RotateCcw,
    Smartphone,
    Type,
    X,
} from "lucide-react";
import {
    DEFAULT_PALETTE_BY_STYLE,
    DEFAULT_TYPOGRAPHY_BY_STYLE,
    type DeckOrientation,
    type DeckPageSize,
    type DeckStyleId,
    type PortfolioColorPalette,
    type PortfolioDeckConfig,
    type PortfolioFontId,
    type PortfolioTypographyConfig,
} from "../../types/portfolio.ts";
import {
    DECK_PAGE_SIZE_PRESETS,
    DECK_STYLES,
    PORTFOLIO_FONT_CATALOG,
    PORTFOLIO_FONT_PAIR_PRESETS,
    STYLE_COLOR_PALETTE_PRESETS,
    type FontThemeGroup,
} from "../../lib/portfolioLayout.ts";
import { parseCommittedHexInput } from "../../lib/vcardThemes.ts";

export type SetupModalTab = "format" | "appearance";

interface PageSetupModalProps {
    initialConfig: PortfolioDeckConfig;
    initialTab?: SetupModalTab;
    isInitialGate: boolean;
    onApply: (nextConfig: PortfolioDeckConfig) => void;
    onClose?: () => void;
}

const PALETTE_FIELDS: Array<{
    key: keyof PortfolioColorPalette;
    label: string;
    hint: string;
}> = [
    { key: "primary", label: "Primary (Aksen)", hint: "Tombol CTA, bar aksen, & tautan" },
    { key: "secondary", label: "Secondary", hint: "Deskripsi, subtitle, & meta" },
    { key: "surface", label: "Latar Halaman", hint: "Warna dasar kanvas slide" },
    { key: "cardSurface", label: "Latar Kartu", hint: "Panel kontak, profil, & chip" },
    { key: "text", label: "Teks Utama", hint: "Nama, judul proyek, & heading" },
];

const FONT_GROUP_ORDER: FontThemeGroup[] = [
    "Tech & Code",
    "Brutalism",
    "Comic Pop",
    "Modern & Editorial",
];

const ALL_FONT_IDS = Object.keys(PORTFOLIO_FONT_CATALOG) as PortfolioFontId[];

const FONT_OPTIONS_BY_GROUP = FONT_GROUP_ORDER.map((group) => ({
    group,
    fonts: ALL_FONT_IDS.filter((fid) => PORTFOLIO_FONT_CATALOG[fid].themeGroup === group),
}));

const ALL_STYLE_IDS = Object.keys(DECK_STYLES) as DeckStyleId[];

const ALL_PALETTE_GROUPS = ALL_STYLE_IDS.map((sid) => ({
    styleId: sid,
    styleName: DECK_STYLES[sid].name,
    presets: STYLE_COLOR_PALETTE_PRESETS[sid] || [],
}));

function isSamePalette(a: PortfolioColorPalette, b: PortfolioColorPalette): boolean {
    return (
        a.primary.toUpperCase() === b.primary.toUpperCase() &&
        a.secondary.toUpperCase() === b.secondary.toUpperCase() &&
        a.surface.toUpperCase() === b.surface.toUpperCase() &&
        a.cardSurface.toUpperCase() === b.cardSurface.toUpperCase() &&
        a.text.toUpperCase() === b.text.toUpperCase()
    );
}

function renderFontOptGroups() {
    return FONT_OPTIONS_BY_GROUP.map(({ group, fonts }) => (
        <optgroup key={group} label={group}>
            {fonts.map((fid) => (
                <option key={fid} value={fid}>
                    {PORTFOLIO_FONT_CATALOG[fid].label} ({PORTFOLIO_FONT_CATALOG[fid].category})
                </option>
            ))}
        </optgroup>
    ));
}

function ColorFieldInput({
    label,
    hint,
    value,
    onChange,
}: {
    label: string;
    hint: string;
    value: string;
    onChange: (nextHex: string) => void;
}) {
    const [draft, setDraft] = useState(value);
    const [lastPropValue, setLastPropValue] = useState(value);

    if (value !== lastPropValue) {
        setLastPropValue(value);
        setDraft(value);
    }

    const handleTextChange = (raw: string) => {
        setDraft(raw);
        const committed = parseCommittedHexInput(raw);
        if (committed) {
            onChange(committed);
        }
    };

    const handleBlur = () => {
        const committed = parseCommittedHexInput(draft);
        if (committed) {
            setDraft(committed);
            onChange(committed);
        } else {
            setDraft(value);
        }
    };

    return (
        <div className="p-2.5 rounded-xl bg-zinc-50/90 border border-zinc-200/80 space-y-1.5">
            <div>
                <span className="block text-xs font-semibold text-zinc-800">{label}</span>
                <span className="block text-[10px] text-zinc-500">{hint}</span>
            </div>
            <div className="flex items-center gap-2">
                <input
                    type="color"
                    aria-label={`Pilih warna ${label}`}
                    value={value}
                    onChange={(e) => {
                        const next = e.target.value.toUpperCase();
                        setDraft(next);
                        onChange(next);
                    }}
                    className="w-8 h-8 rounded-lg border border-zinc-200 bg-white p-0.5 cursor-pointer shrink-0"
                />
                <input
                    type="text"
                    aria-label={`Kode hex ${label}`}
                    value={draft}
                    maxLength={7}
                    onChange={(e) => handleTextChange(e.target.value)}
                    onBlur={handleBlur}
                    className="w-full min-w-0 px-2.5 py-1.5 text-xs font-home-mono bg-white border border-zinc-200 rounded-lg text-zinc-800 focus:outline-none focus:border-blue-600 uppercase"
                />
            </div>
        </div>
    );
}

/**
 * Modal konfigurasi format halaman (Portrait/Landscape & Ukuran), palet warna per gaya/custom, serta pemilihan font.
 */
export default function PageSetupModal({
    initialConfig,
    initialTab = "format",
    isInitialGate,
    onApply,
    onClose,
}: PageSetupModalProps) {
    const [activeTab, setActiveTab] = useState<SetupModalTab>(initialTab);
    const [orientation, setOrientation] = useState<DeckOrientation>(initialConfig.orientation);
    const [size, setSize] = useState<DeckPageSize>(initialConfig.size);
    const [styleId, setStyleId] = useState<DeckStyleId>(initialConfig.styleId);
    const [palette, setPalette] = useState<PortfolioColorPalette>(
        () => initialConfig.palette || { ...DEFAULT_PALETTE_BY_STYLE[initialConfig.styleId] }
    );
    const [typography, setTypography] = useState<PortfolioTypographyConfig>(
        () => initialConfig.typography || { ...DEFAULT_TYPOGRAPHY_BY_STYLE[initialConfig.styleId] }
    );
    const [showPageNumbers, setShowPageNumbers] = useState<boolean>(initialConfig.showPageNumbers);
    const [showFooterBrand, setShowFooterBrand] = useState<boolean>(initialConfig.showFooterBrand);

    const handleSelectStyle = (nextStyleId: DeckStyleId) => {
        setStyleId(nextStyleId);
        setPalette({ ...DEFAULT_PALETTE_BY_STYLE[nextStyleId] });
        setTypography({ ...DEFAULT_TYPOGRAPHY_BY_STYLE[nextStyleId] });
    };

    const handleResetStylePalette = () => {
        setPalette({ ...DEFAULT_PALETTE_BY_STYLE[styleId] });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onApply({
            orientation,
            size,
            styleId,
            accentColor: palette.primary,
            palette,
            typography,
            showPageNumbers,
            showFooterBrand,
        });
    };

    const stylePresets = STYLE_COLOR_PALETTE_PRESETS[styleId] || STYLE_COLOR_PALETTE_PRESETS.swiss_editorial;
    const matchedGlobalPreset = ALL_PALETTE_GROUPS.flatMap((g) => g.presets).find((p) =>
        isSamePalette(p.palette, palette)
    );
    const selectedPaletteId = matchedGlobalPreset ? matchedGlobalPreset.id : "custom";
    const matchedFontPairPreset = PORTFOLIO_FONT_PAIR_PRESETS.find(
        (pair) =>
            pair.typography.primaryFont === typography.primaryFont &&
            pair.typography.secondaryFont === typography.secondaryFont &&
            pair.typography.metaFont === typography.metaFont
    );
    const selectedFontPairId = matchedFontPairPreset ? matchedFontPairPreset.id : "custom";

    return (
        <div
            className="fixed inset-0 z-[70] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="portfolio-setup-title"
        >
            <form
                onSubmit={handleSubmit}
                className="w-full max-w-3xl bg-white border border-zinc-200 rounded-2xl shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] overflow-hidden my-auto"
            >
                {/* Header */}
                <div className="px-5 sm:px-7 pt-5 pb-4 border-b border-zinc-200/80 bg-[#f8fafc]">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <span className="inline-flex items-center gap-1.5 font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                                <Layers className="w-3.5 h-3.5" />
                                {isInitialGate ? "Konfigurasi Awal Deck" : "Pengaturan Tampilan & Format"}
                            </span>
                            <h2
                                id="portfolio-setup-title"
                                className="font-home-display text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight mt-1"
                            >
                                Format Halaman, Palet Warna &amp; Tipografi
                            </h2>
                        </div>
                        {!isInitialGate && onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Tutup pengaturan"
                                className="p-2 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 transition-colors cursor-pointer shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        )}
                    </div>

                    {/* Tab Switcher */}
                    <div className="mt-4 inline-flex p-1 rounded-xl bg-zinc-200/70 gap-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab("format")}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                activeTab === "format"
                                    ? "bg-white text-zinc-950 shadow-2xs"
                                    : "text-zinc-600 hover:text-zinc-900"
                            }`}
                        >
                            <Layers className="w-3.5 h-3.5 text-blue-600" />
                            <span>Format &amp; Ukuran Halaman</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab("appearance")}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                activeTab === "appearance"
                                    ? "bg-white text-zinc-950 shadow-2xs"
                                    : "text-zinc-600 hover:text-zinc-900"
                            }`}
                        >
                            <Palette className="w-3.5 h-3.5 text-blue-600" />
                            <span>Gaya, Palet Warna &amp; Font</span>
                        </button>
                    </div>
                </div>

                {/* Body */}
                <div className="p-5 sm:p-7 space-y-6 max-h-[68vh] overflow-y-auto">
                    {activeTab === "format" ? (
                        <>
                            {/* 1. Orientasi */}
                            <div>
                                <label className="block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                                    1. Orientasi Halaman (Wajib Pilih)
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <button
                                        type="button"
                                        onClick={() => setOrientation("landscape")}
                                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-4 ${
                                            orientation === "landscape"
                                                ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/15"
                                                : "border-zinc-200 hover:border-zinc-300 bg-white"
                                        }`}
                                    >
                                        <div className="w-16 h-12 rounded-lg border-2 border-current flex items-center justify-center shrink-0 bg-white text-zinc-700 p-1.5">
                                            <div className="w-full h-full flex gap-1">
                                                <div className="w-1/3 h-full bg-zinc-200 rounded-[2px]" />
                                                <div className="w-2/3 h-full grid grid-cols-2 gap-0.5">
                                                    <div className="col-span-2 bg-blue-500/25 rounded-[2px]" />
                                                    <div className="bg-zinc-200 rounded-[2px]" />
                                                    <div className="bg-zinc-200 rounded-[2px]" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-home-display font-bold text-sm text-zinc-950 inline-flex items-center gap-1.5">
                                                    <Monitor className="w-4 h-4 text-blue-600" />
                                                    Landscape
                                                </span>
                                                {orientation === "landscape" && (
                                                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                                                        <Check className="w-3 h-3" />
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-zinc-500 mt-1">
                                                Ideal untuk presentasi layar, pitch deck, dan PPTX modern.
                                            </p>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setOrientation("portrait")}
                                        className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex items-center gap-4 ${
                                            orientation === "portrait"
                                                ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/15"
                                                : "border-zinc-200 hover:border-zinc-300 bg-white"
                                        }`}
                                    >
                                        <div className="w-12 h-16 rounded-lg border-2 border-current flex flex-col gap-1 shrink-0 bg-white text-zinc-700 p-1.5">
                                            <div className="w-full h-1/3 bg-zinc-200 rounded-[2px]" />
                                            <div className="w-full h-2/3 grid grid-cols-2 gap-0.5">
                                                <div className="col-span-2 bg-blue-500/25 rounded-[2px]" />
                                                <div className="bg-zinc-200 rounded-[2px]" />
                                                <div className="bg-zinc-200 rounded-[2px]" />
                                            </div>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-home-display font-bold text-sm text-zinc-950 inline-flex items-center gap-1.5">
                                                    <Smartphone className="w-4 h-4 text-blue-600" />
                                                    Portrait
                                                </span>
                                                {orientation === "portrait" && (
                                                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                                                        <Check className="w-3 h-3" />
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-zinc-500 mt-1">
                                                Ideal untuk lampiran PDF lamaran kerja, cetak A4, dan baca di ponsel.
                                            </p>
                                        </div>
                                    </button>
                                </div>
                            </div>

                            {/* 2. Ukuran Halaman */}
                            <div>
                                <label className="block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-3">
                                    2. Ukuran Halaman
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {DECK_PAGE_SIZE_PRESETS.map((preset) => {
                                        const selected = size === preset.id;
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => setSize(preset.id)}
                                                className={`text-left p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                                                    selected
                                                        ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/15"
                                                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                                                }`}
                                            >
                                                <div>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-home-display font-bold text-sm text-zinc-950">
                                                            {preset.title}
                                                        </span>
                                                        {selected && (
                                                            <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                                                                <Check className="w-2.5 h-2.5" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                                                        {preset.subtitle}
                                                    </p>
                                                </div>
                                                <span className="mt-3 inline-block font-home-mono text-[11px] font-semibold px-2 py-1 rounded-md bg-zinc-100 text-zinc-700">
                                                    {preset.dimensionsLabel[orientation]}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Quick link to Appearance */}
                            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <span className="block text-xs font-semibold text-zinc-800">
                                        Gaya Aktif: {DECK_STYLES[styleId].name} ·{" "}
                                        {PORTFOLIO_FONT_CATALOG[typography.primaryFont].label} /{" "}
                                        {PORTFOLIO_FONT_CATALOG[typography.secondaryFont].label}
                                    </span>
                                    <span className="block text-[11px] text-zinc-500 mt-0.5">
                                        Anda dapat memilih palet warna khusus dan pasangan font pada tab sebelah.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("appearance")}
                                    className="px-3 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-xs font-semibold text-blue-600 shrink-0 cursor-pointer"
                                >
                                    Atur Palet &amp; Font
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            {/* 1. Gaya Deck */}
                            <div>
                                <label className="block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2.5">
                                    1. Gaya Desain Deck ({ALL_STYLE_IDS.length} Pilihan)
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                    {ALL_STYLE_IDS.map((id) => {
                                        const st = DECK_STYLES[id];
                                        const active = styleId === id;
                                        return (
                                            <button
                                                key={id}
                                                type="button"
                                                onClick={() => handleSelectStyle(id)}
                                                className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                                                    active
                                                        ? "border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20"
                                                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                                                }`}
                                            >
                                                <span
                                                    className="w-8 h-8 shrink-0 flex items-center justify-center mt-0.5 relative"
                                                    style={{
                                                        backgroundColor: st.pageBg,
                                                        borderColor: st.cardStrokeColor,
                                                        borderWidth: st.shapeScale === "sharp" || st.shapeScale === "panel" ? "2px" : "1px",
                                                        borderStyle: "solid",
                                                        borderRadius: `${st.shapeScale === "sharp" ? 0 : st.shapeScale === "technical" ? 4 : 6}px`,
                                                        boxShadow:
                                                            st.shadowOffsetPt > 0
                                                                ? `2px 2px 0 ${st.shadowColor}`
                                                                : undefined,
                                                    }}
                                                >
                                                    {st.shapeScale === "technical" ? (
                                                        <span
                                                            className="font-home-mono text-[9px] font-bold leading-none"
                                                            style={{ color: st.defaultAccent }}
                                                        >
                                                            {"//"}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className="w-3.5 h-1.5"
                                                            style={{
                                                                backgroundColor: st.defaultAccent,
                                                                borderRadius: st.shapeScale === "sharp" ? 0 : 999,
                                                            }}
                                                        />
                                                    )}
                                                </span>
                                                <div className="min-w-0">
                                                    <span className="block font-home-display font-bold text-xs text-zinc-950">
                                                        {st.name}
                                                    </span>
                                                    <span className="block text-[11px] text-zinc-500 leading-snug mt-0.5">
                                                        {st.description}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 2. Preset Palet Warna per Style + Dropdown Semua Palet + Custom 5 Warna */}
                            <div className="space-y-3 pt-2 border-t border-zinc-200/80">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                        htmlFor="palette-preset-select"
                                        className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                                    >
                                        2. Palet Warna {DECK_STYLES[styleId].name} &amp; Kustomisasi
                                    </label>
                                    <button
                                        type="button"
                                        onClick={handleResetStylePalette}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 cursor-pointer"
                                    >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Reset Palet</span>
                                    </button>
                                </div>

                                {/* Dropdown Semua Preset Palet Warna Lintas Tema */}
                                <div className="p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                    <div className="min-w-0">
                                        <span className="block text-xs font-semibold text-zinc-800">
                                            Dropdown Preset Color Palette (Semua Tema)
                                        </span>
                                        <span className="block text-[10px] text-zinc-500">
                                            Pilih palet dari tema Tech/Code, Brutalism, Comic Pop, atau Editorial lalu sesuaikan bebas.
                                        </span>
                                    </div>
                                    <select
                                        id="palette-preset-select"
                                        value={selectedPaletteId}
                                        onChange={(e) => {
                                            const chosenId = e.target.value;
                                            const found = ALL_PALETTE_GROUPS.flatMap((g) => g.presets).find(
                                                (p) => p.id === chosenId
                                            );
                                            if (found) {
                                                setPalette({ ...found.palette });
                                            }
                                        }}
                                        className="w-full sm:w-64 px-2.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-blue-600 cursor-pointer shrink-0"
                                    >
                                        {selectedPaletteId === "custom" && (
                                            <option value="custom">Kustom (Warna Pilihan Sendiri)</option>
                                        )}
                                        {ALL_PALETTE_GROUPS.map((grp) => (
                                            <optgroup key={grp.styleId} label={grp.styleName}>
                                                {grp.presets.map((preset) => (
                                                    <option key={preset.id} value={preset.id}>
                                                        {grp.styleName} · {preset.name}
                                                    </option>
                                                ))}
                                            </optgroup>
                                        ))}
                                    </select>
                                </div>

                                {/* Preset Swatches untuk Style Aktif */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                                    {stylePresets.map((preset) => {
                                        const isActive = isSamePalette(preset.palette, palette);
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => setPalette({ ...preset.palette })}
                                                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                                    isActive
                                                        ? "border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20"
                                                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                                                }`}
                                            >
                                                <div className="flex items-center h-5 rounded-md overflow-hidden border border-zinc-200/80 mb-1.5">
                                                    <span className="flex-1 h-full" style={{ backgroundColor: preset.palette.primary }} />
                                                    <span className="flex-1 h-full" style={{ backgroundColor: preset.palette.secondary }} />
                                                    <span className="flex-1 h-full" style={{ backgroundColor: preset.palette.cardSurface }} />
                                                    <span className="flex-1 h-full" style={{ backgroundColor: preset.palette.surface }} />
                                                    <span className="flex-1 h-full" style={{ backgroundColor: preset.palette.text }} />
                                                </div>
                                                <span className="block text-[11px] font-semibold text-zinc-800 truncate">
                                                    {preset.name}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* 5 Custom Color Inputs */}
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 pt-1">
                                    {PALETTE_FIELDS.map((field) => (
                                        <ColorFieldInput
                                            key={field.key}
                                            label={field.label}
                                            hint={field.hint}
                                            value={palette[field.key]}
                                            onChange={(nextHex) =>
                                                setPalette((prev) => ({
                                                    ...prev,
                                                    [field.key]: nextHex,
                                                }))
                                            }
                                        />
                                    ))}
                                </div>
                            </div>

                            {/* 3. Tipografi: Font Presets + Dropdown Semua Font di Primary, Secondary, Meta */}
                            <div className="space-y-3 pt-2 border-t border-zinc-200/80">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                        htmlFor="font-pair-preset-select"
                                        className="inline-flex items-center gap-1.5 font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500"
                                    >
                                        <Type className="w-3.5 h-3.5 text-blue-600" />
                                        <span>3. Pemilihan Font ({ALL_FONT_IDS.length} Font · Primary, Secondary, Meta)</span>
                                    </label>
                                    <select
                                        id="font-pair-preset-select"
                                        aria-label="Pilih kombinasi preset font"
                                        value={selectedFontPairId}
                                        onChange={(e) => {
                                            const pair = PORTFOLIO_FONT_PAIR_PRESETS.find(
                                                (item) => item.id === e.target.value
                                            );
                                            if (pair) {
                                                setTypography({ ...pair.typography });
                                            }
                                        }}
                                        className="w-full sm:w-56 px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                                    >
                                        {selectedFontPairId === "custom" && (
                                            <option value="custom">Kustom (Kombinasi Sendiri)</option>
                                        )}
                                        {PORTFOLIO_FONT_PAIR_PRESETS.map((pair) => (
                                            <option key={pair.id} value={pair.id}>
                                                {pair.name} ({pair.description})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* 8 Curated Font Pairing Presets */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {PORTFOLIO_FONT_PAIR_PRESETS.map((pair) => {
                                        const active = selectedFontPairId === pair.id;
                                        return (
                                            <button
                                                key={pair.id}
                                                type="button"
                                                onClick={() => setTypography({ ...pair.typography })}
                                                className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                                    active
                                                        ? "border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20"
                                                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                                                }`}
                                            >
                                                <span
                                                    className="block text-xs font-bold text-zinc-950 truncate"
                                                    style={{
                                                        fontFamily:
                                                            PORTFOLIO_FONT_CATALOG[pair.typography.primaryFont].webCss,
                                                    }}
                                                >
                                                    {pair.name}
                                                </span>
                                                <span className="block text-[10px] text-zinc-500 mt-0.5 truncate">
                                                    {pair.description}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Independent Font Selectors (Semua 13 Font tersedia di setiap dropdown) */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 space-y-2">
                                        <label
                                            htmlFor="font-primary-select"
                                            className="block text-xs font-semibold text-zinc-800"
                                        >
                                            Primary Font (Judul &amp; Nama)
                                        </label>
                                        <select
                                            id="font-primary-select"
                                            value={typography.primaryFont}
                                            onChange={(e) =>
                                                setTypography((prev) => ({
                                                    ...prev,
                                                    primaryFont: e.target.value as PortfolioFontId,
                                                }))
                                            }
                                            className="w-full px-2.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                                        >
                                            {renderFontOptGroups()}
                                        </select>
                                        <p
                                            className="text-sm font-bold text-zinc-900 truncate"
                                            style={{
                                                fontFamily: PORTFOLIO_FONT_CATALOG[typography.primaryFont].webCss,
                                            }}
                                        >
                                            Karya Pilihan 2026
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 space-y-2">
                                        <label
                                            htmlFor="font-secondary-select"
                                            className="block text-xs font-semibold text-zinc-800"
                                        >
                                            Secondary Font (Isi &amp; Deskripsi)
                                        </label>
                                        <select
                                            id="font-secondary-select"
                                            value={typography.secondaryFont}
                                            onChange={(e) =>
                                                setTypography((prev) => ({
                                                    ...prev,
                                                    secondaryFont: e.target.value as PortfolioFontId,
                                                }))
                                            }
                                            className="w-full px-2.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                                        >
                                            {renderFontOptGroups()}
                                        </select>
                                        <p
                                            className="text-xs text-zinc-600 truncate"
                                            style={{
                                                fontFamily: PORTFOLIO_FONT_CATALOG[typography.secondaryFont].webCss,
                                            }}
                                        >
                                            Merancang pengalaman digital rapi.
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-xl bg-zinc-50/90 border border-zinc-200/80 space-y-2">
                                        <label
                                            htmlFor="font-meta-select"
                                            className="block text-xs font-semibold text-zinc-800"
                                        >
                                            Meta Font (Periode &amp; Label)
                                        </label>
                                        <select
                                            id="font-meta-select"
                                            value={typography.metaFont}
                                            onChange={(e) =>
                                                setTypography((prev) => ({
                                                    ...prev,
                                                    metaFont: e.target.value as PortfolioFontId,
                                                }))
                                            }
                                            className="w-full px-2.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:border-blue-600 cursor-pointer"
                                        >
                                            {renderFontOptGroups()}
                                        </select>
                                        <p
                                            className="text-xs font-semibold text-zinc-600 truncate"
                                            style={{
                                                fontFamily: PORTFOLIO_FONT_CATALOG[typography.metaFont].webCss,
                                            }}
                                        >
                                            01 / 04 · MEI 2026 - NOV 2026
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Footer & Page Numbers toggles */}
                            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                                    <span>Tampilkan nomor halaman (01 / 04)</span>
                                    <input
                                        type="checkbox"
                                        checked={showPageNumbers}
                                        onChange={(e) => setShowPageNumbers(e.target.checked)}
                                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                    />
                                </label>
                                <label className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
                                    <span>Tampilkan kredit kecil di footer</span>
                                    <input
                                        type="checkbox"
                                        checked={showFooterBrand}
                                        onChange={(e) => setShowFooterBrand(e.target.checked)}
                                        className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                    />
                                </label>
                            </div>
                        </>
                    )}
                </div>

                {/* Footer Action */}
                <div className="px-5 sm:px-7 py-4 border-t border-zinc-200/80 bg-[#f8fafc] flex flex-col sm:flex-row items-center justify-between gap-3">
                    <span className="text-xs text-zinc-500">
                        {isInitialGate
                            ? "Format, palet warna, dan font dapat diubah sewaktu-waktu dari toolbar."
                            : "Preview web, PDF, dan PPTX otomatis mengikuti font dan palet ini."}
                    </span>
                    <button
                        type="submit"
                        className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
                    >
                        {isInitialGate ? "Mulai Susun Portofolio" : "Terapkan Perubahan"}
                    </button>
                </div>
            </form>
        </div>
    );
}
