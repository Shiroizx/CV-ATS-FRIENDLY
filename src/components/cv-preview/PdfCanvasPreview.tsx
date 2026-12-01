import { useEffect, useRef, useState } from 'react';
import { AlertCircle, FileText, Loader2 } from 'lucide-react';
import type { ResolvedCVPdfLayoutConfig } from '../../lib/cvAtsPdfLayout';
import { loadPdfJs } from '../../lib/pdfJsLoader';

interface PdfCanvasPreviewProps {
  pdfBlob: Blob | null;
  isGenerating: boolean;
  error: string | null;
  config: ResolvedCVPdfLayoutConfig;
  onPageCountChange?: (pageCount: number) => void;
}

interface RenderedPageMeta {
  pageNumber: number;
  widthCss: number;
  heightCss: number;
}

/**
 * Merender langsung halaman PDF hasil @react-pdf/renderer ke elemen <canvas> beresolusi tinggi
 * sehingga pratinjau di layar 100% identik dengan file PDF yang diunduh.
 */
export default function PdfCanvasPreview({
  pdfBlob,
  isGenerating,
  error,
  config,
  onPageCountChange,
}: PdfCanvasPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const [containerWidth, setContainerWidth] = useState<number>(794);
  const [renderState, setRenderState] = useState<{
    blob: Blob | null;
    width: number;
    pages: RenderedPageMeta[];
    error: string | null;
  }>({
    blob: null,
    width: 0,
    pages: [],
    error: null,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const measured = Math.floor(el.clientWidth);
      if (measured > 120) {
        setContainerWidth(Math.min(820, measured));
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!pdfBlob) return;

    let cancelled = false;
    let destroyTask: (() => Promise<void>) | null = null;

    const renderPdfToCanvases = async () => {
      try {
        const pdfjsLib = await loadPdfJs();
        if (cancelled) return;

        const buffer = await pdfBlob.arrayBuffer();
        if (cancelled) return;

        const standardFontDataUrl = `${window.location.origin}/standard_fonts/`;
        const loadingTask = pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
          standardFontDataUrl,
        });
        destroyTask = () => loadingTask.destroy();

        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        onPageCountChange?.(pdfDoc.numPages);

        const nextMeta: RenderedPageMeta[] = [];
        for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo += 1) {
          const page = await pdfDoc.getPage(pageNo);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const targetCssWidth = Math.min(800, Math.max(240, containerWidth));
          const cssScale = targetCssWidth / unscaledViewport.width;
          const displayViewport = page.getViewport({ scale: cssScale });
          nextMeta.push({
            pageNumber: pageNo,
            widthCss: displayViewport.width,
            heightCss: displayViewport.height,
          });
        }

        if (cancelled) return;
        setRenderState({
          blob: pdfBlob,
          width: containerWidth,
          pages: nextMeta,
          error: null,
        });

        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        if (cancelled) return;

        const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 2));

        for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo += 1) {
          if (cancelled) break;
          const canvas = canvasRefs.current[pageNo - 1];
          if (!canvas) continue;

          const page = await pdfDoc.getPage(pageNo);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const targetCssWidth = Math.min(800, Math.max(240, containerWidth));
          const cssScale = targetCssWidth / unscaledViewport.width;
          const displayViewport = page.getViewport({ scale: cssScale });
          const hiResViewport = page.getViewport({ scale: cssScale * dpr });

          // Render ke canvas offscreen lebih dulu agar preview tidak berkedip kosong saat mengetik
          const offscreen = document.createElement('canvas');
          offscreen.width = Math.floor(hiResViewport.width);
          offscreen.height = Math.floor(hiResViewport.height);
          const offCtx = offscreen.getContext('2d');
          if (!offCtx) continue;

          offCtx.setTransform(1, 0, 0, 1, 0, 0);
          offCtx.clearRect(0, 0, offscreen.width, offscreen.height);

          await page.render({
            canvas: offscreen,
            canvasContext: offCtx,
            viewport: hiResViewport,
          }).promise;

          if (cancelled) break;

          canvas.width = offscreen.width;
          canvas.height = offscreen.height;
          canvas.style.width = `${displayViewport.width}px`;
          canvas.style.height = `${displayViewport.height}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(offscreen, 0, 0);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderState((prev) => ({
            ...prev,
            blob: pdfBlob,
            width: containerWidth,
            error: err instanceof Error ? err.message : 'Gagal menampilkan pratinjau PDF.',
          }));
        }
      }
    };

    void renderPdfToCanvases();

    return () => {
      cancelled = true;
      if (destroyTask) void destroyTask().catch(() => {});
    };
  }, [pdfBlob, containerWidth, onPageCountChange]);

  const renderingCanvas =
    Boolean(pdfBlob) &&
    (renderState.blob !== pdfBlob || renderState.width !== containerWidth) &&
    !renderState.error;
  const activeError = error || renderState.error;
  const pagesMeta = renderState.pages;

  return (
    <div ref={containerRef} className="w-full max-w-[820px] mx-auto py-4 sm:py-5">
      {activeError ? (
        <div className="bg-white rounded-2xl border border-red-200 p-8 text-center shadow-xs">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="font-bold text-zinc-900">Gagal Merender Pratinjau PDF</p>
          <p className="text-sm text-zinc-600 mt-1">{activeError}</p>
        </div>
      ) : (isGenerating || renderingCanvas) && pagesMeta.length === 0 ? (
        <div
          className="bg-white rounded-md shadow-lg border border-zinc-200/80 mx-auto flex flex-col items-center justify-center text-zinc-500 w-full max-w-[800px]"
          style={{ aspectRatio: `${config.paper.widthMm} / ${config.paper.heightMm}` }}
        >
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
          <p className="text-sm font-medium">
            Menyiapkan pratinjau PDF presisi ({config.paper.shortLabel})...
          </p>
        </div>
      ) : (
        <div className="space-y-6 relative">
          {(isGenerating || renderingCanvas) && (
            <div className="sticky top-2 z-10 flex justify-center pointer-events-none">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-zinc-900/85 text-white text-xs font-semibold shadow-md backdrop-blur-xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Memperbarui pratinjau PDF...
              </span>
            </div>
          )}

          {pagesMeta.map((meta, idx) => (
            <div key={meta.pageNumber} className="flex flex-col items-center">
              <div className="w-full max-w-[800px] flex items-center justify-between text-[11px] font-semibold text-zinc-500 mb-2 px-1">
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  Halaman {meta.pageNumber} dari {pagesMeta.length}
                </span>
                <span>
                  {config.paper.shortLabel} ({config.paper.dimensionsLabel}) · Margin{' '}
                  {config.margin.verticalMm}×{config.margin.horizontalMm} mm
                </span>
              </div>

              <div className="bg-white shadow-[0_12px_36px_rgba(15,23,42,0.12)] ring-1 ring-zinc-200/90 overflow-hidden rounded-xs">
                <canvas
                  ref={(el) => {
                    canvasRefs.current[idx] = el;
                  }}
                  className="block max-w-full h-auto"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
