import { Document, Image, Link, Page, Text, View } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import {
    PORTFOLIO_FONT_CATALOG,
    type BlueprintImageElement,
    type BlueprintRectElement,
    type BlueprintTextElement,
    type SlideBlueprint,
} from "../../lib/portfolioLayout.ts";
import "../../lib/pdfFonts.ts";

interface PortfolioDeckPDFProps {
    slides: SlideBlueprint[];
}

function mapPdfFontFamily(el: Pick<BlueprintTextElement, "fontFamily" | "fontId">): string {
    if (el.fontId && PORTFOLIO_FONT_CATALOG[el.fontId]) {
        return PORTFOLIO_FONT_CATALOG[el.fontId].pdfFamily;
    }
    if (el.fontFamily === "display") return "Plus Jakarta Sans";
    if (el.fontFamily === "mono") return "JetBrains Mono";
    return "Inter";
}

function renderRect(el: BlueprintRectElement) {
    const style: Style = {
        position: "absolute",
        left: el.xPt,
        top: el.yPt,
        width: el.wPt,
        height: el.hPt,
    };

    if (el.fill) {
        style.backgroundColor = el.fill;
    }
    if (el.stroke && el.strokeWidthPt && el.strokeWidthPt > 0) {
        style.borderColor = el.stroke;
        style.borderWidth = el.strokeWidthPt;
        style.borderStyle = "solid";
    }
    if (el.radiusPt && el.radiusPt > 0) {
        style.borderRadius = el.radiusPt;
    }

    return <View key={el.id} style={style} />;
}

function renderText(el: BlueprintTextElement) {
    const wrapperStyle: Style = {
        position: "absolute",
        left: el.xPt,
        top: el.yPt,
        width: el.wPt,
        height: el.hPt,
        overflow: "hidden",
        ...(el.valign === "middle" ? { justifyContent: "center" } : {}),
    };

    const textStyle: Style = {
        fontFamily: mapPdfFontFamily(el),
        fontSize: el.fontSizePt,
        fontWeight: el.fontWeight,
        color: el.color,
        lineHeight: el.lineHeight ?? 1.25,
        textAlign: el.align ?? "left",
    };

    if (el.href) {
        return (
            <View key={el.id} style={wrapperStyle}>
                <Link src={el.href} style={{ ...textStyle, textDecoration: "none" }}>
                    {el.text}
                </Link>
            </View>
        );
    }

    return (
        <View key={el.id} style={wrapperStyle}>
            <Text style={textStyle}>{el.text}</Text>
        </View>
    );
}

function renderImage(el: BlueprintImageElement) {
    const containerStyle: Style = {
        position: "absolute",
        left: el.xPt,
        top: el.yPt,
        width: el.wPt,
        height: el.hPt,
        backgroundColor: el.placeholderBg || "#F1F5F9",
        overflow: "hidden",
        justifyContent: "center",
        alignItems: "center",
    };

    const bwPt = el.borderWidthPt ?? 0.8;
    if (el.radiusPt && el.radiusPt > 0) {
        containerStyle.borderRadius = el.radiusPt;
    }
    if (el.borderColor && bwPt > 0) {
        containerStyle.borderColor = el.borderColor;
        containerStyle.borderWidth = bwPt;
        containerStyle.borderStyle = "solid";
    }

    return (
        <View key={el.id} style={containerStyle}>
            {el.url ? (
                <Image
                    src={el.url}
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                    }}
                />
            ) : (
                <Text
                    style={{
                        fontFamily: mapPdfFontFamily({ fontFamily: "mono", fontId: el.placeholderFontId }),
                        fontSize: Math.min(18, Math.max(9, Math.round(el.wPt * 0.14))),
                        fontWeight: 600,
                        color: el.placeholderColor || "#64748B",
                    }}
                >
                    {el.placeholderText || "IMG"}
                </Text>
            )}

            {el.url && el.caption && (
                <View
                    style={{
                        position: "absolute",
                        left: 6,
                        right: 6,
                        bottom: 6,
                        paddingHorizontal: 7,
                        paddingVertical: 4,
                        borderRadius: 4,
                        backgroundColor: el.captionBg || "rgba(15, 23, 42, 0.78)",
                    }}
                >
                    <Text
                        style={{
                            fontFamily: mapPdfFontFamily({ fontFamily: "body", fontId: el.captionFontId }),
                            fontSize: 7.5,
                            fontWeight: 500,
                            color: el.captionColor || "#FFFFFF",
                        }}
                    >
                        {el.caption}
                    </Text>
                </View>
            )}
        </View>
    );
}

/**
 * Dokumen PDF vektor multi-halaman yang membaca koordinat identik dari blueprint dek portofolio.
 */
export function PortfolioDeckPDF({ slides }: PortfolioDeckPDFProps) {
    return (
        <Document>
            {slides.map((slide) => (
                <Page
                    key={slide.id}
                    size={{ width: slide.widthPt, height: slide.heightPt }}
                    style={{
                        backgroundColor: slide.backgroundColor,
                        position: "relative",
                    }}
                >
                    {slide.elements.map((el) => {
                        if (el.kind === "rect") return renderRect(el);
                        if (el.kind === "text") return renderText(el);
                        return renderImage(el);
                    })}
                </Page>
            ))}
        </Document>
    );
}
