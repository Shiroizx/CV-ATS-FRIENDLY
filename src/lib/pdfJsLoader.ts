let cachedWorkerConfigured = false;

/**
 * Memuat modul pdfjs-dist secara malas (lazy) dan mengonfigurasi web worker sekali saja.
 */
export async function loadPdfJs() {
  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  if (!cachedWorkerConfigured) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    cachedWorkerConfigured = true;
  }
  return pdfjsLib;
}
