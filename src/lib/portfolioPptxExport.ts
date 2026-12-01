import type PptxGenJS from "pptxgenjs";
import type { PortfolioDeckData } from "../types/portfolio.ts";
import {
    buildDeckSlideBlueprints,
    PORTFOLIO_FONT_CATALOG,
    ptToIn,
    type BlueprintImageElement,
    type BlueprintRectElement,
    type BlueprintTextElement,
} from "./portfolioLayout.ts";
import { resolveDeckAssetsForExport, triggerBlobDownload } from "./portfolioAssets.ts";

function parseColorSpec(raw?: string): { color: string; transparency?: number } | undefined {
    if (!raw) return undefined;
    const trimmed = raw.trim();
    if (trimmed.startsWith("#")) {
        const clean = trimmed.slice(1).toUpperCase();
        if (clean.length === 3) {
            return {
                color: `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`,
            };
        }
        return { color: clean.slice(0, 6) };
    }
    const rgbaMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (rgbaMatch) {
        const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0").toUpperCase();
        const hex = `${toHex(Number(rgbaMatch[1]))}${toHex(Number(rgbaMatch[2]))}${toHex(Number(rgbaMatch[3]))}`;
        const alpha = rgbaMatch[4] !== undefined ? Number(rgbaMatch[4]) : 1;
        return {
            color: hex,
            transparency: Math.round((1 - Math.max(0, Math.min(1, alpha))) * 100),
        };
    }
    return undefined;
}

function mapPptxFontFamily(el: Pick<BlueprintTextElement, "fontFamily" | "fontId">): string {
    if (el.fontId && PORTFOLIO_FONT_CATALOG[el.fontId]) {
        return PORTFOLIO_FONT_CATALOG[el.fontId].pptxFont;
    }
    if (el.fontFamily === "mono") return "Consolas";
    if (el.fontFamily === "display") return "Segoe UI";
    return "Arial";
}

function addRectElement(pptx: PptxGenJS, slide: PptxGenJS.Slide, el: BlueprintRectElement) {
    const x = ptToIn(el.xPt);
    const y = ptToIn(el.yPt);
    const w = ptToIn(el.wPt);
    const h = ptToIn(el.hPt);

    const fillSpec = parseColorSpec(el.fill);
    const strokeSpec = parseColorSpec(el.stroke);
    const hasRadius = Boolean(el.radiusPt && el.radiusPt > 0 && Math.min(el.wPt, el.hPt) >= 4);
    const shapeType = hasRadius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect;

    const options: PptxGenJS.ShapeProps = {
        x,
        y,
        w,
        h,
        fill: fillSpec ? { color: fillSpec.color, transparency: fillSpec.transparency ?? 0 } : undefined,
        line:
            strokeSpec && el.strokeWidthPt && el.strokeWidthPt > 0
                ? { color: strokeSpec.color, width: el.strokeWidthPt }
                : { type: "none" },
    };

    if (hasRadius && el.radiusPt) {
        // pptxgenjs membaca rectRadius dalam satuan INCI lalu mengonversinya terhadap min(w, h)
        const maxRadiusIn = ptToIn(Math.min(el.wPt, el.hPt) / 2);
        const targetRadiusIn = ptToIn(el.radiusPt);
        options.rectRadius = Number(Math.min(maxRadiusIn, targetRadiusIn).toFixed(4));
    }

    slide.addShape(shapeType, options);
}

function addTextElement(pptx: PptxGenJS, slide: PptxGenJS.Slide, el: BlueprintTextElement) {
    const x = ptToIn(el.xPt);
    const y = ptToIn(el.yPt);
    const w = ptToIn(el.wPt);
    const h = el.maxLines === 1 ? ptToIn(el.hPt) : ptToIn(el.hPt * 1.06);
    const colorSpec = parseColorSpec(el.color);

    const textProps: PptxGenJS.TextPropsOptions = {
        x,
        y,
        w,
        h,
        margin: 0,
        valign: el.valign ?? (el.align === "center" && el.hPt <= 36 ? "middle" : "top"),
        align: el.align ?? "left",
        fontFace: mapPptxFontFamily(el),
        fontSize: el.fontSizePt,
        bold: el.fontWeight >= 600,
        color: colorSpec?.color || "0F172A",
        wrap: el.maxLines !== 1,
        fit: "shrink",
    };

    if (el.lineHeight && el.maxLines !== 1) {
        textProps.lineSpacingMultiple = Number((el.lineHeight * 0.92).toFixed(2));
    }

    slide.addText(el.text, textProps);

    // Letakkan hyperlink pada Shape transparan di atas teks (bukan text-run) agar warna & tanpa-underline tetap 100% terjaga di semua viewer PPTX
    if (el.href) {
        slide.addShape(pptx.ShapeType.rect, {
            x,
            y,
            w,
            h,
            fill: { color: "FFFFFF", transparency: 100 },
            line: { type: "none" },
            hyperlink: { url: el.href, tooltip: el.href },
        });
    }
}

function addImageElement(pptx: PptxGenJS, slide: PptxGenJS.Slide, el: BlueprintImageElement) {
    const x = ptToIn(el.xPt);
    const y = ptToIn(el.yPt);
    const w = ptToIn(el.wPt);
    const h = ptToIn(el.hPt);

    const bgSpec = parseColorSpec(el.placeholderBg || "#F1F5F9");
    const borderSpec = parseColorSpec(el.borderColor);
    const bwPt = el.borderWidthPt ?? 0.8;
    const hasRadius = Boolean(el.radiusPt && el.radiusPt > 0 && Math.min(el.wPt, el.hPt) >= 4);

    if (el.url) {
        if (borderSpec && bwPt > 0) {
            const pad = ptToIn(bwPt * 0.75);
            const borderProps: PptxGenJS.ShapeProps = {
                x: x - pad,
                y: y - pad,
                w: w + pad * 2,
                h: h + pad * 2,
                fill: bgSpec ? { color: bgSpec.color } : { color: "FFFFFF" },
                line: { color: borderSpec.color, width: bwPt },
            };
            if (hasRadius && el.radiusPt) {
                borderProps.rectRadius = Number(
                    Math.min(ptToIn(el.radiusPt), ptToIn(Math.min(el.wPt, el.hPt) / 2)).toFixed(4)
                );
            }
            slide.addShape(hasRadius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, borderProps);
        }
        slide.addImage({
            data: el.url,
            x,
            y,
            w,
            h,
            sizing: { type: "cover", w, h },
        });
    } else {
        const phProps: PptxGenJS.ShapeProps = {
            x,
            y,
            w,
            h,
            fill: bgSpec ? { color: bgSpec.color } : { color: "F1F5F9" },
            line: borderSpec && bwPt > 0 ? { color: borderSpec.color, width: bwPt } : { type: "none" },
        };
        if (hasRadius && el.radiusPt) {
            phProps.rectRadius = Number(
                Math.min(ptToIn(el.radiusPt), ptToIn(Math.min(el.wPt, el.hPt) / 2)).toFixed(4)
            );
        }
        slide.addShape(hasRadius ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, phProps);
        const phColor = parseColorSpec(el.placeholderColor || "#64748B");
        slide.addText(el.placeholderText || "IMG", {
            x,
            y,
            w,
            h,
            margin: 0,
            align: "center",
            valign: "middle",
            fontFace: mapPptxFontFamily({ fontFamily: "mono", fontId: el.placeholderFontId }),
            fontSize: Math.min(18, Math.max(9, Math.round(el.wPt * 0.14))),
            bold: true,
            color: phColor?.color || "64748B",
        });
    }

    if (el.url && el.caption) {
        const capHIn = ptToIn(20);
        const capPadIn = ptToIn(6);
        const capBg = parseColorSpec(el.captionBg || "rgba(15, 23, 42, 0.78)");
        const capY = y + h - capHIn - capPadIn;
        const capW = Math.max(0.5, w - capPadIn * 2);

        slide.addShape(pptx.ShapeType.roundRect, {
            x: x + capPadIn,
            y: capY,
            w: capW,
            h: capHIn,
            rectRadius: ptToIn(4),
            fill: capBg
                ? { color: capBg.color, transparency: capBg.transparency ?? 18 }
                : { color: "0F172A", transparency: 18 },
            line: { type: "none" },
        });
        slide.addText(el.caption, {
            x: x + capPadIn + ptToIn(6),
            y: capY + ptToIn(2),
            w: Math.max(0.4, capW - ptToIn(12)),
            h: capHIn - ptToIn(4),
            margin: 0,
            valign: "middle",
            fontFace: mapPptxFontFamily({ fontFamily: "body", fontId: el.captionFontId }),
            fontSize: 7.5,
            color: "FFFFFF",
            fit: "shrink",
        });
    }
}

/**
 * Menyusun buffer PPTX (.pptx ZIP/OOXML) dari PortfolioDeckData yang asetnya telah ter-resolve.
 */
export async function generatePortfolioPptxUint8Array(
    resolvedDeck: PortfolioDeckData
): Promise<Uint8Array> {
    const pptxMod = await import("pptxgenjs");
    const PptxCtor =
        (pptxMod as unknown as { default?: typeof PptxGenJS }).default ??
        (pptxMod as unknown as typeof PptxGenJS);

    const slides = buildDeckSlideBlueprints(resolvedDeck);
    const pptx = new PptxCtor();

    if (slides.length > 0) {
        const first = slides[0];
        pptx.defineLayout({
            name: "PORTFOLIO_CUSTOM",
            width: first.widthIn,
            height: first.heightIn,
        });
        pptx.layout = "PORTFOLIO_CUSTOM";
    }
    pptx.author = resolvedDeck.cover.fullName || "FreeBuild CV User";
    pptx.title = resolvedDeck.cover.portfolioTitle || "Portfolio Deck";
    pptx.subject = "Portfolio Presentation";

    for (const bp of slides) {
        const slide = pptx.addSlide();
        const bgSpec = parseColorSpec(bp.backgroundColor);
        if (bgSpec) {
            slide.background = { color: bgSpec.color };
        }

        for (const el of bp.elements) {
            if (el.kind === "rect") {
                addRectElement(pptx, slide, el);
            } else if (el.kind === "text") {
                addTextElement(pptx, slide, el);
            } else {
                addImageElement(pptx, slide, el);
            }
        }
    }

    const out = await pptx.write({ outputType: "uint8array" });
    return out instanceof Uint8Array ? out : new Uint8Array(out as ArrayBuffer);
}

/**
 * Mengonversi PortfolioDeckData menjadi file PowerPoint (.pptx) editable dari koordinat blueprint yang sama.
 */
export async function exportPortfolioDeckToPptx(
    deck: PortfolioDeckData,
    fileName: string
): Promise<void> {
    const resolvedDeck = await resolveDeckAssetsForExport(deck);
    const bytes = await generatePortfolioPptxUint8Array(resolvedDeck);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy.buffer], {
        type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    triggerBlobDownload(blob, fileName);
}
