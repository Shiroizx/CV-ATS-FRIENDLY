import type { PortfolioDeckData } from "../types/portfolio.ts";
import { buildDeckSlideBlueprints } from "./portfolioLayout.ts";

/**
 * Mengambil seluruh URL gambar (cover & seluruh halaman proyek) untuk keperluan cleanup storage.
 */
export function triggerBlobDownload(blob: Blob, fileName: string) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export function extractAllPortfolioImageUrls(deck: PortfolioDeckData): string[] {
    const urls: string[] = [];
    if (deck.cover.profilePhoto?.trim()) {
        urls.push(deck.cover.profilePhoto.trim());
    }
    for (const proj of deck.projects) {
        for (const img of proj.images) {
            if (img.url?.trim()) {
                urls.push(img.url.trim());
            }
        }
    }
    return Array.from(new Set(urls));
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        if (!src.startsWith("data:") && !src.startsWith("blob:")) {
            img.crossOrigin = "anonymous";
        }
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src.slice(0, 64)}`));
        img.src = src;
    });
}

async function fetchUrlToBlobDataUrl(url: string): Promise<string | null> {
    if (url.startsWith("data:image/jpeg") || url.startsWith("data:image/jpg") || url.startsWith("data:image/png")) {
        return url;
    }
    if (url.startsWith("data:image/")) {
        return url;
    }
    try {
        const res = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(12000) });
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
            reader.onerror = () => reject(new Error("FileReader gagal membaca gambar"));
            reader.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
}

/**
 * Mengambil gambar remote sebagai Data URL lokal sebelum dibuka di modal crop
 * agar canvas tidak terkena taint error dari cache browser non-CORS.
 */
export async function prepareCropSourceUrl(url: string): Promise<string> {
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
    try {
        const res = await fetch(url, { mode: "cors", cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (!res.ok) return url;
        const blob = await res.blob();
        return await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : url);
            reader.onerror = () => resolve(url);
            reader.readAsDataURL(blob);
        });
    } catch {
        return url;
    }
}

/**
 * Mengonversi gambar (URL / dataURL / WebP / SVG / foto berasio beda) menjadi JPEG Data URL
 * dengan rasio persis targetRatio (cover-centered) agar identik di Web, PDF, PowerPoint, & Google Slides.
 */
export async function prepareExportImageDataUrl(
    sourceUrl: string,
    targetRatio: number,
    maxSidePx = 1200
): Promise<string> {
    if (!sourceUrl.trim()) return "";

    const rawData = await fetchUrlToBlobDataUrl(sourceUrl.trim());
    const loadTarget = rawData || sourceUrl.trim();

    try {
        const img = await loadHtmlImage(loadTarget);
        const natW = img.naturalWidth || img.width || 800;
        const natH = img.naturalHeight || img.height || 600;
        const currentRatio = natW / Math.max(1, natH);
        const ratioMatched = Math.abs(currentRatio - targetRatio) <= 0.025;
        const isAlreadyPdfSafe =
            loadTarget.startsWith("data:image/jpeg") || loadTarget.startsWith("data:image/png");

        if (isAlreadyPdfSafe && ratioMatched && Math.max(natW, natH) <= maxSidePx) {
            return loadTarget;
        }

        const outW =
            targetRatio >= 1
                ? Math.min(maxSidePx, Math.max(480, Math.round(maxSidePx)))
                : Math.min(maxSidePx, Math.max(360, Math.round(maxSidePx * targetRatio)));
        const outH = Math.max(120, Math.round(outW / targetRatio));

        const canvas = document.createElement("canvas");
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return isAlreadyPdfSafe ? loadTarget : "";

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, outW, outH);

        // Cover-centered crop ke dimensi kotak slot target
        const scale = Math.max(outW / natW, outH / natH);
        const drawW = natW * scale;
        const drawH = natH * scale;
        const dx = (outW - drawW) / 2;
        const dy = (outH - drawH) / 2;

        ctx.drawImage(img, dx, dy, drawW, drawH);
        return canvas.toDataURL("image/jpeg", 0.88);
    } catch {
        return "";
    }
}

/**
 * Mengunduh & menormalkan seluruh aset gambar deck menjadi Data URL JPEG sesuai rasio slot masing-masing
 * sebelum diserahkan ke engine ekspor PDF atau PPTX.
 */
export async function resolveDeckAssetsForExport(deck: PortfolioDeckData): Promise<PortfolioDeckData> {
    const slides = buildDeckSlideBlueprints(deck);
    const slotRatios = new Map<string, number>();

    for (const slide of slides) {
        for (const el of slide.elements) {
            if (el.kind === "image" && el.url) {
                slotRatios.set(el.id, el.wPt / Math.max(1, el.hPt));
            }
        }
    }

    const coverRatio = slotRatios.get("cover_photo") ?? 1;
    const resolvedCoverPhoto = deck.cover.profilePhoto
        ? await prepareExportImageDataUrl(deck.cover.profilePhoto, coverRatio, 720)
        : "";

    const resolvedProjects = await Promise.all(
        deck.projects.map(async (project) => {
            const images = await Promise.all(
                project.images.map(async (img, idx) => {
                    const key = `project_${project.id}_bento_img_${idx}`;
                    const ratio = slotRatios.get(key) ?? 1.3333;
                    const prepared = img.url
                        ? await prepareExportImageDataUrl(img.url, ratio, 1200)
                        : "";
                    return {
                        ...img,
                        url: prepared,
                    };
                })
            );
            return { ...project, images };
        })
    );

    return {
        ...deck,
        cover: {
            ...deck.cover,
            profilePhoto: resolvedCoverPhoto,
        },
        projects: resolvedProjects,
    };
}
