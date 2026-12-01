import { loadPdfJs } from './pdfJsLoader';
import {
  analyzeBasicPdfSignals,
  detectOutOfOrderTextStream,
  normalizeExtractedPdfText,
  reconstructPdfPageLines,
  type CVReviewSignals,
  type PositionedPdfTextItem,
} from './cvPdfReview';

export interface ExtractedPdfCvResult {
  text: string;
  signals: CVReviewSignals;
  extractedPageCount: number;
  totalPageCount: number;
}

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

const MAX_PAGES_TO_EXTRACT = 8;

/**
 * Mengekstrak layer teks dari file PDF yang diunggah pengguna langsung di browser menggunakan pdfjs-dist,
 * dengan pengurutan koordinat visual (atas-ke-bawah, kiri-ke-kanan).
 */
export async function extractTextFromPdfFile(file: File): Promise<ExtractedPdfCvResult> {
  const pdfjsLib = await loadPdfJs();
  const buffer = await file.arrayBuffer();
  const standardFontDataUrl = `${window.location.origin}/standard_fonts/`;

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    standardFontDataUrl,
  });

  try {
    const pdfDoc = await loadingTask.promise;
    const totalPageCount = pdfDoc.numPages;
    const pagesToRead = Math.min(totalPageCount, MAX_PAGES_TO_EXTRACT);
    const pagesText: string[] = [];
    let hasScrambledStreamOrder = false;

    for (let pageNo = 1; pageNo <= pagesToRead; pageNo += 1) {
      const page = await pdfDoc.getPage(pageNo);
      const textContent = await page.getTextContent();
      const positionedItems: PositionedPdfTextItem[] = [];

      for (const rawItem of textContent.items) {
        const item = rawItem as PdfTextItemLike;
        if (typeof item.str !== 'string') continue;
        const transform = Array.isArray(item.transform) ? item.transform : null;
        const x = transform && transform.length >= 6 ? Number(transform[4]) : 0;
        const y = transform && transform.length >= 6 ? Number(transform[5]) : 0;
        const scaleHeight = transform && transform.length >= 4 ? Math.abs(Number(transform[3])) : 10;
        const height =
          typeof item.height === 'number' && item.height > 0 ? item.height : scaleHeight || 10;
        const width = typeof item.width === 'number' && item.width >= 0 ? item.width : 0;

        positionedItems.push({
          str: item.str,
          x: Number.isFinite(x) ? x : 0,
          y: Number.isFinite(y) ? y : 0,
          width: Number.isFinite(width) ? width : 0,
          height: Number.isFinite(height) && height > 0 ? height : 10,
        });
      }

      if (detectOutOfOrderTextStream(positionedItems)) {
        hasScrambledStreamOrder = true;
      }

      const lines = reconstructPdfPageLines(positionedItems);
      pagesText.push(lines.join('\n'));
    }

    const text = normalizeExtractedPdfText(pagesText);
    const signals = analyzeBasicPdfSignals(text, totalPageCount, hasScrambledStreamOrder);

    return {
      text,
      signals,
      extractedPageCount: pagesToRead,
      totalPageCount,
    };
  } finally {
    void loadingTask.destroy().catch(() => {});
  }
}
