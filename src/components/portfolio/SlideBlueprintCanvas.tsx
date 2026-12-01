import { useEffect, useRef, useState } from "react";
import {
    PORTFOLIO_FONT_CATALOG,
    type BlueprintImageElement,
    type BlueprintRectElement,
    type BlueprintTextElement,
    type SlideBlueprint,
} from "../../lib/portfolioLayout.ts";

interface SlideBlueprintCanvasProps {
    slide: SlideBlueprint;
    maxHeightPx?: number;
}

function getWebFontFamily(el: Pick<BlueprintTextElement, "fontFamily" | "fontId">): string {
    if (el.fontId && PORTFOLIO_FONT_CATALOG[el.fontId]) {
        return PORTFOLIO_FONT_CATALOG[el.fontId].webCss;
    }
    if (el.fontFamily === "display") {
        return PORTFOLIO_FONT_CATALOG.plus_jakarta_sans.webCss;
    }
    if (el.fontFamily === "mono") {
        return PORTFOLIO_FONT_CATALOG.jetbrains_mono.webCss;
    }
    return PORTFOLIO_FONT_CATALOG.inter.webCss;
}

function WebRect({ el }: { el: BlueprintRectElement }) {
    return (
        <div
            style={{
                position: "absolute",
                left: `${el.xPt}px`,
                top: `${el.yPt}px`,
                width: `${el.wPt}px`,
                height: `${el.hPt}px`,
                backgroundColor: el.fill,
                border:
                    el.stroke && el.strokeWidthPt && el.strokeWidthPt > 0
                        ? `${el.strokeWidthPt}px solid ${el.stroke}`
                        : undefined,
                borderRadius: el.radiusPt ? `${el.radiusPt}px` : undefined,
                boxSizing: "border-box",
            }}
        />
    );
}

function WebText({ el }: { el: BlueprintTextElement }) {
    const isMiddle = el.valign === "middle";
    const commonStyle: React.CSSProperties = {
        position: "absolute",
        left: `${el.xPt}px`,
        top: `${el.yPt}px`,
        width: `${el.wPt}px`,
        height: `${el.hPt}px`,
        fontFamily: getWebFontFamily(el),
        fontSize: `${el.fontSizePt}px`,
        fontWeight: el.fontWeight,
        color: el.color,
        lineHeight: el.lineHeight ?? 1.25,
        textAlign: el.align ?? "left",
        overflow: "hidden",
        whiteSpace: el.maxLines === 1 ? "nowrap" : "pre-wrap",
        textOverflow: el.maxLines === 1 ? "ellipsis" : undefined,
        wordBreak: "break-word",
        ...(isMiddle
            ? {
                  display: "flex",
                  alignItems: "center",
                  justifyContent:
                      el.align === "center"
                          ? "center"
                          : el.align === "right"
                            ? "flex-end"
                            : "flex-start",
              }
            : {}),
    };

    if (el.href) {
        return (
            <a
                href={el.href}
                target="_blank"
                rel="noopener noreferrer"
                style={{ ...commonStyle, textDecoration: "none" }}
                className="hover:underline"
            >
                {el.text}
            </a>
        );
    }

    return <div style={commonStyle}>{el.text}</div>;
}

function WebImage({ el }: { el: BlueprintImageElement }) {
    const borderWidth = el.borderWidthPt ?? 1;
    return (
        <div
            style={{
                position: "absolute",
                left: `${el.xPt}px`,
                top: `${el.yPt}px`,
                width: `${el.wPt}px`,
                height: `${el.hPt}px`,
                borderRadius: el.radiusPt ? `${el.radiusPt}px` : undefined,
                border: el.borderColor && borderWidth > 0 ? `${borderWidth}px solid ${el.borderColor}` : undefined,
                backgroundColor: el.placeholderBg || "#F1F5F9",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
            }}
        >
            {el.url ? (
                <img
                    src={el.url}
                    alt={el.alt}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                    }}
                />
            ) : (
                <span
                    style={{
                        fontFamily: getWebFontFamily({ fontFamily: "mono", fontId: el.placeholderFontId }),
                        fontSize: `${Math.min(18, Math.max(9, Math.round(el.wPt * 0.14)))}px`,
                        fontWeight: 600,
                        color: el.placeholderColor || "#64748B",
                    }}
                >
                    {el.placeholderText || "IMG"}
                </span>
            )}

            {el.url && el.caption && (
                <div
                    style={{
                        position: "absolute",
                        left: "6px",
                        right: "6px",
                        bottom: "6px",
                        padding: "4px 7px",
                        borderRadius: "4px",
                        backgroundColor: el.captionBg || "rgba(15, 23, 42, 0.78)",
                        color: el.captionColor || "#FFFFFF",
                        fontFamily: getWebFontFamily({ fontFamily: "body", fontId: el.captionFontId }),
                        fontSize: "7.5px",
                        fontWeight: 500,
                        lineHeight: 1.25,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                    }}
                >
                    {el.caption}
                </div>
            )}
        </div>
    );
}

/**
 * Merender halaman portofolio sesuai koordinat blueprint fisik dengan skala responsif ResizeObserver.
 */
export default function SlideBlueprintCanvas({
    slide,
    maxHeightPx,
}: SlideBlueprintCanvasProps) {
    const hostRef = useRef<HTMLDivElement>(null);
    const [hostWidth, setHostWidth] = useState(520);

    useEffect(() => {
        const el = hostRef.current;
        if (!el) return;
        const update = () => {
            if (el.clientWidth > 0) {
                setHostWidth(el.clientWidth);
            }
        };
        update();
        if (typeof ResizeObserver === "undefined") return;
        const obs = new ResizeObserver(update);
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    let scale = hostWidth / slide.widthPt;
    if (maxHeightPx && slide.heightPt * scale > maxHeightPx) {
        scale = maxHeightPx / slide.heightPt;
    }
    scale = Math.max(0.2, Math.min(1.35, scale));

    const renderedW = Math.round(slide.widthPt * scale);
    const renderedH = Math.round(slide.heightPt * scale);

    return (
        <div ref={hostRef} className="w-full flex justify-center">
            <div
                className="relative shadow-[0_18px_46px_-16px_rgba(15,23,42,0.22)] border border-zinc-200/90 rounded-[6px] overflow-hidden shrink-0"
                style={{
                    width: `${renderedW}px`,
                    height: `${renderedH}px`,
                    backgroundColor: slide.backgroundColor,
                }}
            >
                <div
                    style={{
                        width: `${slide.widthPt}px`,
                        height: `${slide.heightPt}px`,
                        transform: `scale(${scale})`,
                        transformOrigin: "top left",
                        position: "relative",
                        backgroundColor: slide.backgroundColor,
                    }}
                >
                    {slide.elements.map((el) => {
                        if (el.kind === "rect") return <WebRect key={el.id} el={el} />;
                        if (el.kind === "text") return <WebText key={el.id} el={el} />;
                        return <WebImage key={el.id} el={el} />;
                    })}
                </div>
            </div>
        </div>
    );
}
