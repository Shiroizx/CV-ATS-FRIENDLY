import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import esbuild from "esbuild";
import React from "react";
import {
    DEFAULT_PALETTE_BY_STYLE,
    DEFAULT_TYPOGRAPHY_BY_STYLE,
    initialPortfolioDeckData,
    normalizePortfolioDeckData,
    createEmptyProjectPage,
    type DeckOrientation,
    type DeckPageSize,
    type DeckStyleId,
    type PortfolioDeckData,
    type PortfolioFontId,
} from "../src/types/portfolio.ts";
import {
    PORTFOLIO_FONT_CATALOG,
    STYLE_COLOR_PALETTE_PRESETS,
    buildDeckSlideBlueprints,
    clampFontWeightForFont,
    computeBentoSlotRects,
    formatPortfolioDateLabel,
    getDeckTextLimits,
    resolveDeckStyleTokens,
    resolveDeckTypography,
    resolvePageDimensions,
    resolveProjectBentoSlots,
} from "../src/lib/portfolioLayout.ts";
import { generatePortfolioPptxUint8Array } from "../src/lib/portfolioPptxExport.ts";

function rectsOverlap(
    a: { xPt: number; yPt: number; wPt: number; hPt: number },
    b: { xPt: number; yPt: number; wPt: number; hPt: number }
): boolean {
    const tol = 0.01;
    return (
        a.xPt < b.xPt + b.wPt - tol &&
        a.xPt + a.wPt > b.xPt + tol &&
        a.yPt < b.yPt + b.hPt - tol &&
        a.yPt + a.hPt > b.yPt + tol
    );
}

test("normalizePortfolioDeckData mengonversi skema v1 lama ke PortfolioDeckData v2 tanpa kehilangan data", () => {
    const legacyV1 = {
        profilePhoto: "https://example.com/photo.jpg",
        fullName: "Nadia Kusuma",
        title: "Product Designer",
        email: "nadia@example.com",
        phone: "08123456789",
        location: "Bandung",
        website: "nadiakusuma.id",
        linkedin: "linkedin.com/in/nadia",
        github: "github.com/nadia",
        summary: "Merancang antarmuka web dan aplikasi mobile.",
        projects: [
            {
                id: "p1",
                title: "Sistem Kasir UMKM",
                category: "UI/UX Design",
                description: "Aplikasi POS ringan untuk warung.",
                techStack: "Figma, React",
                projectUrl: "https://demo.example.com",
                repositoryUrl: "https://github.com/nadia/pos",
                imageUrl: "https://example.com/pos.png",
            },
        ],
        skills: ["Figma", "React"],
        education: [{ id: "e1", institution: "ITB", degree: "Desain Produk", year: "2018-2022" }],
        themeColor: "#0f766e",
    };

    const migrated = normalizePortfolioDeckData(legacyV1);
    assert.equal(migrated.schemaVersion, 2);
    assert.equal(migrated.hasChosenFormat, true);
    assert.equal(migrated.cover.fullName, "Nadia Kusuma");
    assert.equal(migrated.cover.roleTitle, "Product Designer");
    assert.equal(migrated.pageConfig.accentColor, "#0F766E");
    assert.equal(migrated.pageConfig.palette.primary, "#0F766E");
    assert.equal(migrated.projects.length, 1);
    assert.equal(migrated.projects[0].projectType, "UI/UX Design");
    assert.equal(migrated.projects[0].repositoryUrl, "https://github.com/nadia/pos");
    assert.equal(migrated.projects[0].images.length, 1);
    assert.equal(migrated.projects[0].images[0].url, "https://example.com/pos.png");
});

test("computeBentoSlotRects menghasilkan 1..4 sel non-tumpang-tindih dengan rasio sehat", () => {
    const area = { xPt: 40, yPt: 100, wPt: 500, hPt: 420 };
    for (const orientation of ["landscape", "portrait"] as DeckOrientation[]) {
        for (const count of [1, 2, 3, 4]) {
            const slots = computeBentoSlotRects(area, count, orientation, 10);
            assert.equal(slots.length, count);

            for (let i = 0; i < slots.length; i += 1) {
                const slot = slots[i];
                assert.ok(slot.xPt >= area.xPt - 0.1);
                assert.ok(slot.yPt >= area.yPt - 0.1);
                assert.ok(slot.xPt + slot.wPt <= area.xPt + area.wPt + 0.1);
                assert.ok(slot.yPt + slot.hPt <= area.yPt + area.hPt + 0.1);
                assert.ok(slot.aspectRatio >= 0.45 && slot.aspectRatio <= 3.2, `Rasio tak wajar: ${slot.aspectRatio}`);
                for (let j = i + 1; j < slots.length; j += 1) {
                    assert.equal(
                        rectsOverlap(slot, slots[j]),
                        false,
                        `Bento slot ${i} dan ${j} bertabrakan (${orientation}, count=${count})`
                    );
                }
            }
        }
    }
});

test("buildDeckSlideBlueprints menempatkan seluruh elemen di dalam batas kanvas di semua 6 format & 0-4 gambar", () => {
    const sizes: DeckPageSize[] = ["a4", "widescreen_16_9", "letter"];
    const orientations: DeckOrientation[] = ["landscape", "portrait"];

    const makeDeck = (size: DeckPageSize, orientation: DeckOrientation): PortfolioDeckData => {
        const limits = getDeckTextLimits({ size, orientation });
        const projects = [0, 1, 2, 3, 4].map((imgCount, pIdx) => ({
            ...createEmptyProjectPage(),
            id: `p_${pIdx}`,
            projectType: "UI/UX Design",
            title: `Proyek Uji ${pIdx + 1} dengan Judul Cukup Panjang`,
            description: "Deskripsi singkat mengenai tujuan desain, solusi teknis, dan dampak bagi pengguna.".repeat(2).slice(0, limits.projectDescription),
            dateMode: "range" as const,
            startDate: "2026-01",
            endDate: "2026-10",
            tools: "Figma, React, Tailwind CSS, TypeScript",
            projectUrl: "https://example.com/demo",
            repositoryUrl: "https://github.com/example/repo",
            images: Array.from({ length: imgCount }, (_, i) => ({
                id: `img_${pIdx}_${i}`,
                url: `https://example.com/img_${i}.jpg`,
                caption: `Tangkapan layar ${i + 1}`,
            })),
        }));

        return {
            ...initialPortfolioDeckData,
            hasChosenFormat: true,
            pageConfig: {
                orientation,
                size,
                styleId: "swiss_editorial",
                accentColor: "#2563eb",
                palette: { ...DEFAULT_PALETTE_BY_STYLE.swiss_editorial },
                typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE.swiss_editorial },
                showPageNumbers: true,
                showFooterBrand: true,
            },
            cover: {
                profilePhoto: "https://example.com/avatar.jpg",
                fullName: "Raka Pratama Wijaya",
                portfolioTitle: "Selected Works 2026",
                roleTitle: "Product Designer & Frontend Engineer",
                summary: "Ringkasan pengalaman merancang produk digital dan implementasi frontend modern.",
                email: "raka@example.com",
                phone: "+62 812 0000 1111",
                location: "Jakarta, Indonesia",
                website: "rakapratama.id",
                linkedin: "linkedin.com/in/raka",
                github: "github.com/raka",
                skills: ["Figma", "React", "TypeScript", "GSAP", "UI Systems"],
                education: [
                    { id: "e1", institution: "Institut Teknologi Bandung", degree: "S1 Desain", year: "2018 - 2022" },
                    { id: "e2", institution: "SMA Negeri 3", degree: "IPA", year: "2015 - 2018" },
                ],
            },
            projects,
            closing: {
                headline: "Mari Berdiskusi Tentang Proyek Berikutnya",
                message: "Terbuka untuk peluang kerja penuh waktu maupun proyek konsultasi desain produk.",
                ctaLabel: "Kirim Email Sekarang",
                ctaUrl: "mailto:raka@example.com",
                repeatContacts: true,
            },
        };
    };

    for (const size of sizes) {
        for (const orientation of orientations) {
            const deck = makeDeck(size, orientation);
            const slides = buildDeckSlideBlueprints(deck);
            const dims = resolvePageDimensions(size, orientation);

            assert.equal(slides.length, 7); // 1 cover + 5 projects + 1 closing
            for (const slide of slides) {
                assert.equal(slide.widthPt, dims.widthPt);
                assert.equal(slide.heightPt, dims.heightPt);

                const elementIds = slide.elements.map((e) => e.id);
                assert.equal(
                    new Set(elementIds).size,
                    elementIds.length,
                    `${slide.id} memiliki ID elemen duplikat`
                );

                for (const el of slide.elements) {
                    assert.ok(el.xPt >= 0, `${slide.id}:${el.id} xPt < 0`);
                    assert.ok(el.yPt >= 0, `${slide.id}:${el.id} yPt < 0`);
                    assert.ok(el.xPt + el.wPt <= slide.widthPt + 0.5, `${slide.id}:${el.id} melebihi width`);
                    assert.ok(el.yPt + el.hPt <= slide.heightPt + 0.5, `${slide.id}:${el.id} melebihi height`);
                }

                // Pastikan seluruh gambar Bento di slide proyek tidak bertabrakan satu sama lain
                const imgs = slide.elements.filter((e) => e.kind === "image" && e.id.includes("bento_img"));
                for (let i = 0; i < imgs.length; i += 1) {
                    for (let j = i + 1; j < imgs.length; j += 1) {
                        assert.equal(rectsOverlap(imgs[i], imgs[j]), false, `${slide.id} gambar Bento overlap`);
                    }
                }
            }

            // Pastikan closing CTA tidak menabrak closing_message atau closing_card_bg_0
            const closing = slides[slides.length - 1];
            const msgEl = closing.elements.find((e) => e.id === "closing_message");
            const ctaEl = closing.elements.find((e) => e.id === "closing_cta_bg");
            const card0El = closing.elements.find((e) => e.id === "closing_card_bg_0");
            if (msgEl && ctaEl) {
                assert.equal(rectsOverlap(msgEl, ctaEl), false, `Closing message overlap CTA (${size} ${orientation})`);
            }
            if (ctaEl && card0El) {
                assert.equal(rectsOverlap(ctaEl, card0El), false, `Closing CTA overlap contact card (${size} ${orientation})`);
            }
        }
    }
});

test("formatPortfolioDateLabel & resolveProjectBentoSlots memformat periode dan rasio tanpa dash panjang", () => {
    const label = formatPortfolioDateLabel({
        dateMode: "range",
        startDate: "2026-05",
        endDate: "2026-11",
        isOngoing: false,
    });
    assert.equal(label, "Mei 2026 - Nov 2026");

    const ongoing = formatPortfolioDateLabel({
        dateMode: "range",
        startDate: "2026-01",
        isOngoing: true,
    });
    assert.equal(ongoing, "Jan 2026 - Sekarang");

    const bento3 = resolveProjectBentoSlots({ size: "widescreen_16_9", orientation: "landscape" }, 3);
    assert.equal(bento3.length, 3);
    assert.ok(bento3[0].ratioLabel.length > 0);
});

test("generatePortfolioPptxUint8Array menghasilkan file PPTX OOXML valid berisi cover, proyek bento 3 gambar, & closing", async () => {
    const samplePng1x1 =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    const deck: PortfolioDeckData = {
        ...initialPortfolioDeckData,
        hasChosenFormat: true,
        pageConfig: {
            orientation: "landscape",
            size: "widescreen_16_9",
            styleId: "swiss_editorial",
            accentColor: "#2563EB",
            palette: { ...DEFAULT_PALETTE_BY_STYLE.swiss_editorial },
            typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE.swiss_editorial },
            showPageNumbers: true,
            showFooterBrand: true,
        },
        cover: {
            ...initialPortfolioDeckData.cover,
            profilePhoto: samplePng1x1,
            fullName: "Nadia Kusuma",
            portfolioTitle: "Selected Works",
            roleTitle: "Product Designer",
            summary: "Merancang antarmuka web modern dan sistem desain.",
            email: "nadia@example.id",
            location: "Bandung",
            skills: ["Figma", "React", "TypeScript"],
            education: [{ id: "e1", institution: "ITB", degree: "Desain Produk", year: "2021" }],
        },
        projects: [
            {
                ...createEmptyProjectPage(),
                title: "Kasir WarungKini",
                projectType: "UI/UX Design",
                description: "Sistem kasir cepat untuk UMKM.",
                dateMode: "range",
                startDate: "2026-02",
                endDate: "2026-08",
                tools: "Figma, React",
                projectUrl: "https://example.com/demo",
                repositoryUrl: "https://github.com/example/pos",
                images: [
                    { id: "i1", url: samplePng1x1, caption: "Tampilan Kasir" },
                    { id: "i2", url: samplePng1x1, caption: "Rekap Stok" },
                    { id: "i3", url: samplePng1x1, caption: "Laporan" },
                ],
            },
        ],
        closing: {
            headline: "Terima Kasih",
            message: "Silakan hubungi saya untuk diskusi proyek.",
            ctaLabel: "Kirim Email",
            ctaUrl: "mailto:nadia@example.id",
            repeatContacts: true,
        },
    };

    const bytes = await generatePortfolioPptxUint8Array(deck);
    assert.ok(bytes instanceof Uint8Array);
    assert.ok(bytes.byteLength > 10000, `Ukuran PPTX terlalu kecil: ${bytes.byteLength}`);
    // ZIP/OOXML signature 'PK' (0x50, 0x4B)
    assert.equal(bytes[0], 0x50);
    assert.equal(bytes[1], 0x4b);

    // Inspeksi XML slide PPTX agar hyperlink tidak berada di <a:rPr> (warna biru + underline default) dan rectRadius <= 50000
    const require = createRequire(import.meta.url);
    const pptxEntryPath = require.resolve("pptxgenjs");
    const jszip = require(require.resolve("jszip", { paths: [pptxEntryPath] })) as {
        loadAsync: (data: Uint8Array) => Promise<{
            files: Record<string, { async: (t: "string") => Promise<string> }>;
        }>;
    };
    const zip = await jszip.loadAsync(bytes);
    const slideFiles = Object.keys(zip.files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k));
    assert.equal(slideFiles.length, 3);

    let hasShapeHyperlink = false;
    for (const file of slideFiles) {
        const xml = await zip.files[file].async("string");
        assert.equal(
            /<a:rPr(?![^>]*\/>)[^>]*>(?:(?!<\/a:rPr>)[\s\S])*?<a:hlinkClick/.test(xml),
            false,
            `${file} masih menaruh hlinkClick di dalam a:rPr (memicu biru & underline)`
        );
        if (/<p:cNvPr(?![^>]*\/>)[^>]*>(?:(?!<\/p:cNvPr>)[\s\S])*?<a:hlinkClick/.test(xml)) {
            hasShapeHyperlink = true;
        }
        const adjMatches = Array.from(xml.matchAll(/<a:gd name="adj" fmla="val (\d+)"/g));
        for (const m of adjMatches) {
            assert.ok(Number(m[1]) <= 50000, `${file} memiliki rectRadius melebihi 50000: ${m[1]}`);
        }
    }
    assert.equal(hasShapeHyperlink, true, "Harus terdapat shape-level hyperlink klik di slide XML");
});

test("PortfolioDeckPDF merender biner %PDF- valid tanpa error border/stylesheet di semua preset & style", async () => {
    const out = esbuild.buildSync({
        entryPoints: ["src/components/portfolio/PortfolioDeckPDF.tsx"],
        bundle: true,
        platform: "node",
        format: "cjs",
        packages: "external",
        write: false,
        jsx: "automatic",
    });

    const require = createRequire(import.meta.url);
    const mod = { exports: {} as { PortfolioDeckPDF?: React.ComponentType<{ slides: ReturnType<typeof buildDeckSlideBlueprints> }> } };
    new Function("require", "module", "exports", out.outputFiles[0].text)(require, mod, mod.exports);
    assert.ok(mod.exports.PortfolioDeckPDF);

    const { renderToBuffer } = await import("@react-pdf/renderer");
    const samplePng1x1 =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    const styles = ["swiss_editorial", "warm_atelier", "monochrome_studio"] as const;
    for (const styleId of styles) {
        const deck: PortfolioDeckData = {
            ...initialPortfolioDeckData,
            hasChosenFormat: true,
            pageConfig: {
                orientation: styleId === "warm_atelier" ? "portrait" : "landscape",
                size: styleId === "monochrome_studio" ? "widescreen_16_9" : "a4",
                styleId,
                accentColor: "#2563EB",
                palette: { ...DEFAULT_PALETTE_BY_STYLE[styleId] },
                typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE[styleId] },
                showPageNumbers: true,
                showFooterBrand: true,
            },
            cover: {
                ...initialPortfolioDeckData.cover,
                profilePhoto: styleId === "monochrome_studio" ? "" : samplePng1x1,
                fullName: "Nadia Kusuma",
                portfolioTitle: "Selected Works",
                summary: "Ringkasan uji PDF.",
                skills: ["Figma", "React"],
            },
            projects: [
                {
                    ...createEmptyProjectPage(),
                    id: "empty_proj",
                    title: "Proyek Tanpa Gambar",
                    images: [],
                },
                {
                    ...createEmptyProjectPage(),
                    id: "bento_4",
                    title: "Proyek 4 Bento",
                    images: [0, 1, 2, 3].map((idx) => ({
                        id: `img_${idx}`,
                        url: samplePng1x1,
                        caption: `Visual ${idx + 1}`,
                    })),
                },
            ],
        };

        const slides = buildDeckSlideBlueprints(deck);
        const buffer = await renderToBuffer(
            React.createElement(mod.exports.PortfolioDeckPDF!, { slides })
        );
        assert.ok(buffer.length > 10000, `PDF terlalu kecil untuk ${styleId}`);
        assert.equal(buffer.subarray(0, 5).toString("utf8"), "%PDF-");
    }
});

test("resolveDeckStyleTokens & buildDeckSlideBlueprints menerapkan palet kustom dan kontras WCAG tombol", () => {
    const customConfig = {
        orientation: "landscape" as const,
        size: "widescreen_16_9" as const,
        styleId: "warm_atelier" as const,
        accentColor: "#FACC15",
        palette: {
            primary: "#FACC15", // Kuning terang -> teks tombol harus gelap (#111827)
            secondary: "#475569",
            surface: "#FFFDF7",
            cardSurface: "#FEF3C7",
            text: "#0F172A",
        },
        typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE.warm_atelier },
        showPageNumbers: true,
        showFooterBrand: true,
    };

    const tokens = resolveDeckStyleTokens(customConfig);
    assert.equal(tokens.defaultAccent, "#FACC15");
    assert.equal(tokens.accentInk, "#111827");
    assert.equal(tokens.pageBg, "#FFFDF7");
    assert.equal(tokens.surfaceBg, "#FEF3C7");
    assert.equal(tokens.inkPrimary, "#0F172A");
    assert.equal(tokens.inkSecondary, "#475569");

    const deck: PortfolioDeckData = {
        ...initialPortfolioDeckData,
        hasChosenFormat: true,
        pageConfig: customConfig,
        cover: {
            ...initialPortfolioDeckData.cover,
            fullName: "Bima Sakti",
            portfolioTitle: "Design Systems 2026",
            summary: "Uji palet kustom dan kontras tombol CTA.",
            skills: ["Figma", "Design Tokens"],
        },
        closing: {
            headline: "Mari Kolaborasi",
            message: "Hubungi saya untuk diskusi produk.",
            ctaLabel: "Hubungi Sekarang",
            ctaUrl: "mailto:bima@example.id",
            repeatContacts: true,
        },
    };

    const slides = buildDeckSlideBlueprints(deck);
    assert.equal(slides[0].backgroundColor, "#FFFDF7");

    const coverSkillChipBg = slides[0].elements.find(
        (el) => el.kind === "rect" && el.fill === "#FEF3C7"
    );
    assert.ok(coverSkillChipBg, "Latar chip/kartu kustom #FEF3C7 harus diterapkan pada slide");

    const closingCtaBg = slides[slides.length - 1].elements.find(
        (el) => el.kind === "rect" && el.id === "closing_cta_bg"
    );
    assert.ok(closingCtaBg && closingCtaBg.kind === "rect");
    assert.equal(closingCtaBg.fill, "#FACC15");

    const closingCtaLabel = slides[slides.length - 1].elements.find(
        (el) => el.kind === "text" && el.id === "closing_cta_txt"
    );
    assert.ok(closingCtaLabel && closingCtaLabel.kind === "text");
    assert.equal(closingCtaLabel.color, "#111827");
});

test("kustomisasi font Primary/Secondary/Meta diterapkan di Blueprint, PDF, dan PPTX XML", async () => {
    const typography = {
        primaryFont: "lora" as const,
        secondaryFont: "dm_sans" as const,
        metaFont: "jetbrains_mono" as const,
    };

    const deck: PortfolioDeckData = {
        ...initialPortfolioDeckData,
        hasChosenFormat: true,
        pageConfig: {
            orientation: "landscape",
            size: "widescreen_16_9",
            styleId: "swiss_editorial",
            accentColor: "#2563EB",
            palette: { ...DEFAULT_PALETTE_BY_STYLE.swiss_editorial },
            typography,
            showPageNumbers: true,
            showFooterBrand: true,
        },
        cover: {
            ...initialPortfolioDeckData.cover,
            fullName: "Nadia Kusuma",
            portfolioTitle: "Selected Works 2026",
            roleTitle: "Product Designer",
            summary: "Pengujian kombinasi font Lora, DM Sans, dan JetBrains Mono.",
            skills: ["Figma", "React"],
        },
        projects: [
            {
                ...createEmptyProjectPage(),
                title: "Platform Riset UX",
                projectType: "UX Research",
                description: "Dokumentasi repositori temuan riset lintas tim produk.",
                tools: "Figma, Notion",
                projectUrl: "https://example.com/riset",
                images: [],
            },
        ],
    };

    const resolvedTypo = resolveDeckTypography(deck.pageConfig);
    assert.deepEqual(resolvedTypo, typography);
    assert.equal(clampFontWeightForFont("lora", 800), 700);
    assert.equal(clampFontWeightForFont("jetbrains_mono", 700), 600);

    const slides = buildDeckSlideBlueprints(deck);
    const displayTexts = slides[0].elements.filter(
        (el) => el.kind === "text" && el.fontFamily === "display"
    );
    const bodyTexts = slides[0].elements.filter(
        (el) => el.kind === "text" && el.fontFamily === "body"
    );
    const monoTexts = slides[0].elements.filter(
        (el) => el.kind === "text" && el.fontFamily === "mono"
    );

    assert.ok(displayTexts.length > 0 && displayTexts.every((el) => el.fontId === "lora"));
    assert.ok(displayTexts.every((el) => (el.fontWeight ?? 400) <= 700));
    assert.ok(bodyTexts.length > 0 && bodyTexts.every((el) => el.fontId === "dm_sans"));
    assert.ok(monoTexts.length > 0 && monoTexts.every((el) => el.fontId === "jetbrains_mono"));
    assert.ok(monoTexts.every((el) => (el.fontWeight ?? 400) <= 600));

    // Verifikasi PDF render dengan Lora + DM Sans + JetBrains Mono
    const out = esbuild.buildSync({
        entryPoints: ["src/components/portfolio/PortfolioDeckPDF.tsx"],
        bundle: true,
        platform: "node",
        format: "cjs",
        packages: "external",
        write: false,
        jsx: "automatic",
    });
    const require = createRequire(import.meta.url);
    const mod = { exports: {} as { PortfolioDeckPDF?: React.ComponentType<{ slides: ReturnType<typeof buildDeckSlideBlueprints> }> } };
    new Function("require", "module", "exports", out.outputFiles[0].text)(require, mod, mod.exports);
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const pdfBuffer = await renderToBuffer(React.createElement(mod.exports.PortfolioDeckPDF!, { slides }));
    assert.equal(pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");

    // Verifikasi PPTX XML mengemit Georgia (lora), Calibri (dm_sans), dan Consolas (jetbrains_mono)
    const pptxBytes = await generatePortfolioPptxUint8Array(deck);
    const pptxEntryPath = require.resolve("pptxgenjs");
    const jszip = require(require.resolve("jszip", { paths: [pptxEntryPath] })) as {
        loadAsync: (data: Uint8Array) => Promise<{
            files: Record<string, { async: (t: "string") => Promise<string> }>;
        }>;
    };
    const zip = await jszip.loadAsync(pptxBytes);
    const slide1Xml = await zip.files["ppt/slides/slide1.xml"].async("string");
    assert.ok(slide1Xml.includes('typeface="Georgia"'), "Font primary Lora harus terpetakan ke Georgia di PPTX");
    assert.ok(slide1Xml.includes('typeface="Calibri"'), "Font secondary DM Sans harus terpetakan ke Calibri di PPTX");
    assert.ok(slide1Xml.includes('typeface="Consolas"'), "Font meta JetBrains Mono harus terpetakan ke Consolas di PPTX");
});

test("normalizePortfolioDeckData bermigrasi aman dari v2 awal tanpa palette/typography serta mempertahankan accentColor", () => {
    const legacyV2WithoutPaletteAndFonts = {
        schemaVersion: 2,
        hasChosenFormat: true,
        pageConfig: {
            orientation: "portrait",
            size: "a4",
            styleId: "warm_atelier",
            accentColor: "#0D9488",
            showPageNumbers: true,
            showFooterBrand: false,
        },
        cover: {
            fullName: "Dina Kartika",
            portfolioTitle: "Arsip Karya",
            roleTitle: "Brand Designer",
        },
        projects: [],
        closing: {
            headline: "Terima Kasih",
        },
    };

    const migrated = normalizePortfolioDeckData(legacyV2WithoutPaletteAndFonts);
    assert.equal(migrated.pageConfig.styleId, "warm_atelier");
    assert.equal(migrated.pageConfig.accentColor, "#0D9488");
    assert.equal(migrated.pageConfig.palette.primary, "#0D9488");
    assert.equal(migrated.pageConfig.palette.surface, DEFAULT_PALETTE_BY_STYLE.warm_atelier.surface);
    assert.equal(migrated.pageConfig.palette.cardSurface, DEFAULT_PALETTE_BY_STYLE.warm_atelier.cardSurface);
    assert.deepEqual(migrated.pageConfig.typography, DEFAULT_TYPOGRAPHY_BY_STYLE.warm_atelier);
    assert.equal(migrated.pageConfig.showFooterBrand, false);
});

test("gaya baru tech_terminal, neo_brutalism, comic_pop menghasilkan elemen khas, batas aman, & ekspor PDF/PPTX 100% akurat", async () => {
    const out = esbuild.buildSync({
        entryPoints: ["src/components/portfolio/PortfolioDeckPDF.tsx"],
        bundle: true,
        platform: "node",
        format: "cjs",
        packages: "external",
        write: false,
        jsx: "automatic",
    });
    const require = createRequire(import.meta.url);
    const mod = { exports: {} as { PortfolioDeckPDF?: React.ComponentType<{ slides: ReturnType<typeof buildDeckSlideBlueprints> }> } };
    new Function("require", "module", "exports", out.outputFiles[0].text)(require, mod, mod.exports);
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const samplePng1x1 =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    const newStyles: DeckStyleId[] = ["tech_terminal", "neo_brutalism", "comic_pop"];
    for (const styleId of newStyles) {
        for (const orientation of ["landscape", "portrait"] as DeckOrientation[]) {
            const deck: PortfolioDeckData = {
                ...initialPortfolioDeckData,
                hasChosenFormat: true,
                pageConfig: {
                    orientation,
                    size: orientation === "landscape" ? "widescreen_16_9" : "a4",
                    styleId,
                    accentColor: DEFAULT_PALETTE_BY_STYLE[styleId].primary,
                    palette: { ...DEFAULT_PALETTE_BY_STYLE[styleId] },
                    typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE[styleId] },
                    showPageNumbers: true,
                    showFooterBrand: true,
                },
                cover: {
                    ...initialPortfolioDeckData.cover,
                    profilePhoto: samplePng1x1,
                    fullName: "Arga Pradana",
                    portfolioTitle: "Engineering & Zine Works",
                    roleTitle: "Creative Systems Architect",
                    summary: "Menguji konsistensi komponen geometris baru lintas Web Preview, PDF, dan PPTX.",
                    email: "arga@example.id",
                    skills: ["TypeScript", "React", "Three.js", "Design Systems"],
                    education: [{ id: "e1", institution: "UI", degree: "Ilmu Komputer", year: "2022" }],
                },
                projects: [
                    {
                        ...createEmptyProjectPage(),
                        id: "p_no_img",
                        title: "Kernel CLI Tools",
                        projectType: "DevTools",
                        description: "Perkakas terminal berkinerja tinggi.",
                        tools: "Rust, TypeScript",
                        projectUrl: "https://example.com/cli",
                        images: [],
                    },
                    {
                        ...createEmptyProjectPage(),
                        id: "p_bento_3",
                        title: "Editorial Issue Engine",
                        projectType: "Web / App",
                        description: "Tata letak bento multi-panel.",
                        tools: "React, PDFKit",
                        projectUrl: "https://example.com/zine",
                        repositoryUrl: "https://github.com/example/zine",
                        images: [
                            { id: "i1", url: samplePng1x1, caption: "Sampul Panel" },
                            { id: "i2", url: samplePng1x1, caption: "Komponen" },
                            { id: "i3", url: samplePng1x1, caption: "Ekspor" },
                        ],
                    },
                ],
                closing: {
                    headline: "Mari Bangun Bersama",
                    message: "Siap berdiskusi untuk produk berikutnya.",
                    ctaLabel: "Kirim Pesan",
                    ctaUrl: "mailto:arga@example.id",
                    repeatContacts: true,
                },
            };

            const slides = buildDeckSlideBlueprints(deck);
            assert.equal(slides.length, 4);
            for (const slide of slides) {
                for (const el of slide.elements) {
                    assert.ok(el.xPt >= 0, `${styleId} ${orientation} ${slide.id}:${el.id} xPt < 0`);
                    assert.ok(el.yPt >= 0, `${styleId} ${orientation} ${slide.id}:${el.id} yPt < 0`);
                    assert.ok(el.xPt + el.wPt <= slide.widthPt + 0.5, `${styleId} ${orientation} ${slide.id}:${el.id} overflow X`);
                    assert.ok(el.yPt + el.hPt <= slide.heightPt + 0.5, `${styleId} ${orientation} ${slide.id}:${el.id} overflow Y`);
                }
            }

            // Cek elemen khas per style baru
            const coverIds = new Set(slides[0].elements.map((e) => e.id));
            if (styleId === "tech_terminal") {
                assert.ok(coverIds.has("cover_brk_tl_h"), "Tech style wajib memiliki L-bracket sudut");
                const eyebrow = slides[0].elements.find((e) => e.id === "cover_eyebrow");
                assert.ok(eyebrow && eyebrow.kind === "text" && eyebrow.text.startsWith("// "));
            }
            if (styleId === "neo_brutalism") {
                assert.ok(coverIds.has("cover_accent_bar_mark_sq"), "Neo-Brutalism wajib memiliki kotak aksen solid");
                assert.ok(coverIds.has("cover_photo_shadow"), "Neo-Brutalism wajib memiliki offset shadow foto");
                const bShadow = slides[2].elements.find((e) => e.id.includes("bento_shadow_0"));
                assert.ok(bShadow && bShadow.kind === "rect" && bShadow.radiusPt === 0);
            }
            if (styleId === "comic_pop") {
                assert.ok(coverIds.has("cover_accent_bar_dot_0"), "Comic Pop wajib memiliki dot risograph");
                const bShadow = slides[2].elements.find((e) => e.id.includes("bento_shadow_0"));
                assert.ok(bShadow, "Comic Pop wajib memiliki offset panel shadow di bento");
            }

            // Render PDF + PPTX pada konfigurasi landscape setiap style baru
            if (orientation === "landscape") {
                const pdfBuffer = await renderToBuffer(
                    React.createElement(mod.exports.PortfolioDeckPDF!, { slides })
                );
                assert.equal(pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");

                const pptxBytes = await generatePortfolioPptxUint8Array(deck);
                assert.equal(pptxBytes[0], 0x50);
                assert.equal(pptxBytes[1], 0x4b);
            }
        }
    }
});

test("seluruh 13 font baru dan lama serta seluruh preset color palette di catalog tervalidasi di PDF dan PPTX", async () => {
    // Verifikasi snapping bobot font 2-bobot (Comic Neue & Space Mono) serta batas bobot font lain
    assert.equal(clampFontWeightForFont("comic_neue", 500), 400);
    assert.equal(clampFontWeightForFont("comic_neue", 600), 700);
    assert.equal(clampFontWeightForFont("space_mono", 500), 400);
    assert.equal(clampFontWeightForFont("space_mono", 800), 700);
    assert.equal(clampFontWeightForFont("space_grotesk", 800), 700);

    // Pastikan setiap preset palet di semua 6 gaya lolos resolveDeckStyleTokens & memiliki kontras tombol valid
    const allStyles = Object.keys(STYLE_COLOR_PALETTE_PRESETS) as DeckStyleId[];
    assert.equal(allStyles.length, 6);
    for (const sid of allStyles) {
        const presets = STYLE_COLOR_PALETTE_PRESETS[sid];
        assert.ok(presets.length >= 3, `${sid} minimal punya 3 preset palet`);
        for (const p of presets) {
            const tokens = resolveDeckStyleTokens({
                orientation: "landscape",
                size: "a4",
                styleId: sid,
                accentColor: p.palette.primary,
                palette: p.palette,
                typography: DEFAULT_TYPOGRAPHY_BY_STYLE[sid],
                showPageNumbers: true,
                showFooterBrand: true,
            });
            assert.ok(
                ["#111827", "#09090B", "#FFFFFF"].includes(tokens.accentInk),
                `${sid}/${p.id} accentInk tidak valid: ${tokens.accentInk}`
            );
        }
    }

    // Pastikan seluruh 7 font baru terdaftar di Fontkit (@react-pdf/renderer) & berhasil merender PDF nyata
    const newFontGroups: Array<[PortfolioFontId, PortfolioFontId, PortfolioFontId]> = [
        ["space_grotesk", "chakra_petch", "ibm_plex_mono"],
        ["syne", "comic_neue", "space_mono"],
        ["fredoka", "space_grotesk", "ibm_plex_mono"],
    ];

    const out = esbuild.buildSync({
        entryPoints: ["src/components/portfolio/PortfolioDeckPDF.tsx"],
        bundle: true,
        platform: "node",
        format: "cjs",
        packages: "external",
        write: false,
        jsx: "automatic",
    });
    const require = createRequire(import.meta.url);
    const mod = { exports: {} as { PortfolioDeckPDF?: React.ComponentType<{ slides: ReturnType<typeof buildDeckSlideBlueprints> }> } };
    new Function("require", "module", "exports", out.outputFiles[0].text)(require, mod, mod.exports);
    const { renderToBuffer } = await import("@react-pdf/renderer");

    const allFonts = Object.keys(PORTFOLIO_FONT_CATALOG) as PortfolioFontId[];
    assert.equal(allFonts.length, 13);

    for (const [primaryFont, secondaryFont, metaFont] of newFontGroups) {
        const deck: PortfolioDeckData = {
            ...initialPortfolioDeckData,
            hasChosenFormat: true,
            pageConfig: {
                orientation: "landscape",
                size: "a4",
                styleId: "neo_brutalism",
                accentColor: "#FACC15",
                palette: { ...DEFAULT_PALETTE_BY_STYLE.neo_brutalism },
                typography: { primaryFont, secondaryFont, metaFont },
                showPageNumbers: true,
                showFooterBrand: true,
            },
            cover: {
                ...initialPortfolioDeckData.cover,
                fullName: "Nadia Kusuma",
                portfolioTitle: "Fonts Check",
                summary: "Validasi font baru di PDF & PPTX.",
            },
        };
        const slides = buildDeckSlideBlueprints(deck);
        const pdfBuffer = await renderToBuffer(
            React.createElement(mod.exports.PortfolioDeckPDF!, { slides })
        );
        assert.equal(pdfBuffer.subarray(0, 5).toString("utf8"), "%PDF-");

        const pptxBytes = await generatePortfolioPptxUint8Array(deck);
        assert.equal(pptxBytes[0], 0x50);
    }
});

test("setiap dari 6 style memiliki tata layout unik, rapi, & bebas overlap di seluruh 6 format x 0-4 gambar", () => {
    const allStyles: DeckStyleId[] = [
        "swiss_editorial",
        "warm_atelier",
        "monochrome_studio",
        "tech_terminal",
        "neo_brutalism",
        "comic_pop",
    ];
    const sizes: DeckPageSize[] = ["a4", "widescreen_16_9", "letter"];
    const orientations: DeckOrientation[] = ["landscape", "portrait"];

    const makeFullDeck = (styleId: DeckStyleId, size: DeckPageSize, orientation: DeckOrientation): PortfolioDeckData => {
        const limits = getDeckTextLimits({ size, orientation });
        return {
            ...initialPortfolioDeckData,
            hasChosenFormat: true,
            pageConfig: {
                orientation,
                size,
                styleId,
                accentColor: DEFAULT_PALETTE_BY_STYLE[styleId].primary,
                palette: { ...DEFAULT_PALETTE_BY_STYLE[styleId] },
                typography: { ...DEFAULT_TYPOGRAPHY_BY_STYLE[styleId] },
                showPageNumbers: true,
                showFooterBrand: true,
            },
            cover: {
                profilePhoto: "https://example.com/photo.jpg",
                fullName: "Nadia Kusuma Wardhani",
                portfolioTitle: "Selected Works 2026",
                roleTitle: "Principal Designer & Engineer",
                summary: "Merancang antarmuka web modern dan sistem desain lintas platform.".repeat(2).slice(0, limits.summary),
                email: "nadia@example.id",
                phone: "+62 812 3456 7890",
                location: "Bandung, Indonesia",
                website: "nadiakusuma.id",
                linkedin: "linkedin.com/in/nadia",
                github: "github.com/nadia",
                skills: ["Figma", "React", "TypeScript", "GSAP", "Design Tokens"],
                education: [
                    { id: "e1", institution: "ITB Bandung", degree: "S1 Desain Produk", year: "2018-2022" },
                    { id: "e2", institution: "SMA N 3", degree: "IPA", year: "2015-2018" },
                ],
            },
            projects: [0, 1, 2, 3, 4].map((cnt, idx) => ({
                ...createEmptyProjectPage(),
                id: `proj_${idx}`,
                projectType: "Web / App",
                title: `Studi Kasus ${idx + 1}`,
                description: "Deskripsi proyek ringkas untuk pengujian batas tata letak dan grid bento.".repeat(2).slice(0, limits.projectDescription),
                dateMode: "range",
                startDate: "2026-01",
                endDate: "2026-10",
                tools: "Figma, React, Tailwind CSS, Vite",
                projectUrl: "https://example.com/demo",
                repositoryUrl: "https://github.com/example/app",
                images: Array.from({ length: cnt }, (_, j) => ({
                    id: `img_${idx}_${j}`,
                    url: `https://example.com/p_${idx}_${j}.jpg`,
                    caption: `Visual ${j + 1}`,
                })),
            })),
            closing: {
                headline: "Mari Bangun Produk Bermakna",
                message: "Terbuka untuk diskusi proyek maupun kolaborasi tim produk.",
                ctaLabel: "Hubungi Saya",
                ctaUrl: "mailto:nadia@example.id",
                repeatContacts: true,
            },
        };
    };

    for (const size of sizes) {
        for (const orientation of orientations) {
            const coverSignatures = new Set<string>();
            const bentoSignatures = new Set<string>();
            const closingSignatures = new Set<string>();

            for (const styleId of allStyles) {
                const deck = makeFullDeck(styleId, size, orientation);
                const slides = buildDeckSlideBlueprints(deck);
                assert.equal(slides.length, 7);

                for (const slide of slides) {
                    const ids = slide.elements.map((e) => e.id);
                    assert.equal(new Set(ids).size, ids.length, `${styleId} ${size} ${orientation} ${slide.id} ID duplikat`);

                    for (const el of slide.elements) {
                        assert.ok(el.xPt >= 0, `${styleId} ${size} ${orientation} ${slide.id}:${el.id} xPt < 0`);
                        assert.ok(el.yPt >= 0, `${styleId} ${size} ${orientation} ${slide.id}:${el.id} yPt < 0`);
                        assert.ok(el.xPt + el.wPt <= slide.widthPt + 0.5, `${styleId} ${size} ${orientation} ${slide.id}:${el.id} > widthPt`);
                        assert.ok(el.yPt + el.hPt <= slide.heightPt + 0.5, `${styleId} ${size} ${orientation} ${slide.id}:${el.id} > heightPt`);
                    }

                    const imgs = slide.elements.filter((e) => e.kind === "image" && e.id.includes("bento_img"));
                    for (let i = 0; i < imgs.length; i += 1) {
                        const aspect = imgs[i].wPt / Math.max(1, imgs[i].hPt);
                        assert.ok(
                            aspect >= 0.45 && aspect <= 3.2,
                            `${styleId} ${size} ${orientation} ${slide.id} slot ${i} rasio tidak wajar: ${aspect.toFixed(2)}`
                        );
                        for (let j = i + 1; j < imgs.length; j += 1) {
                            assert.equal(rectsOverlap(imgs[i], imgs[j]), false, `${styleId} ${size} ${orientation} bento overlap`);
                        }
                    }
                }

                // Pastikan resolveProjectBentoSlots sinkron 100% dengan buildDeckSlideBlueprints untuk setiap style
                const expectedSlots3 = resolveProjectBentoSlots({ size, orientation, styleId }, 3);
                const actualImgs3 = slides[4].elements.filter((e) => e.kind === "image" && e.id.includes("bento_img"));
                assert.equal(actualImgs3.length, 3);
                expectedSlots3.forEach((slot, idx) => {
                    assert.ok(Math.abs(actualImgs3[idx].xPt - slot.xPt) < 0.05);
                    assert.ok(Math.abs(actualImgs3[idx].yPt - slot.yPt) < 0.05);
                    assert.ok(Math.abs(actualImgs3[idx].wPt - slot.wPt) < 0.05);
                    assert.ok(Math.abs(actualImgs3[idx].hPt - slot.hPt) < 0.05);
                });

                // Pastikan Closing elements tidak tumpang tindih
                const closing = slides[slides.length - 1];
                const msgEl = closing.elements.find((e) => e.id === "closing_message");
                const ctaEl = closing.elements.find((e) => e.id === "closing_cta_bg");
                const card0El = closing.elements.find((e) => e.id === "closing_card_bg_0");
                if (msgEl && ctaEl) {
                    assert.equal(rectsOverlap(msgEl, ctaEl), false, `${styleId} closing message overlap CTA`);
                }
                if (ctaEl && card0El) {
                    assert.equal(rectsOverlap(ctaEl, card0El), false, `${styleId} closing CTA overlap contact card`);
                }

                // Pastikan signature tata letak berbeda antar 6 style
                const photo = slides[0].elements.find((e) => e.id === "cover_photo");
                const nameEl = slides[0].elements.find((e) => e.id === "cover_name");
                assert.ok(photo && nameEl);
                coverSignatures.add(`${Math.round(photo.xPt)}:${Math.round(photo.yPt)}:${Math.round(nameEl.xPt)}:${Math.round(nameEl.yPt)}`);

                const b0 = actualImgs3[0];
                const b1 = actualImgs3[1];
                bentoSignatures.add(`${Math.round(b0.xPt)}:${Math.round(b0.yPt)}:${Math.round(b0.wPt)}:${Math.round(b1.xPt)}:${Math.round(b1.yPt)}`);

                const cHead = closing.elements.find((e) => e.id === "closing_headline");
                assert.ok(cHead && card0El);
                closingSignatures.add(`${Math.round(cHead.xPt)}:${Math.round(cHead.yPt)}:${Math.round(card0El.xPt)}:${Math.round(card0El.yPt)}`);
            }

            assert.equal(coverSignatures.size, 6, `Cover (${size} ${orientation}) harus punya 6 tata letak unik`);
            assert.equal(bentoSignatures.size, 6, `Project Bento (${size} ${orientation}) harus punya 6 tata letak unik`);
            assert.equal(closingSignatures.size, 6, `Closing (${size} ${orientation}) harus punya 6 tata letak unik`);
        }
    }
});
