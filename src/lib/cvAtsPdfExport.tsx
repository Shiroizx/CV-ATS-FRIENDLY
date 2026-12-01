import { pdf } from '@react-pdf/renderer';
import type { CVData } from '../types';
import {
  resolveCVPdfLayoutConfig,
  type CVPdfLayoutSettings,
  type ResolvedCVPdfLayoutConfig,
} from './cvAtsPdfLayout';
import { prepareExportImageDataUrl } from './portfolioAssets';
import { CVATSPdfDocument } from '../components/cv-preview/CVATSPdfDocument';

/**
 * Mengonversi CVData ATS menjadi PDF vektor presisi tinggi sesuai pilihan ukuran kertas,
 * margin (mm), dan tipografi yang dipilih pengguna.
 */
export async function buildCvAtsPdfBlob(
  data: CVData,
  settings?: Partial<CVPdfLayoutSettings> | null
): Promise<{ blob: Blob; config: ResolvedCVPdfLayoutConfig }> {
  const config = resolveCVPdfLayoutConfig(settings);

  let resolvedPhotoDataUrl = '';
  if (data.profilePhoto?.trim()) {
    resolvedPhotoDataUrl = await prepareExportImageDataUrl(data.profilePhoto, 46 / 58, 480);
  }

  const blob = await pdf(
    <CVATSPdfDocument
      data={data}
      settings={config.settings}
      resolvedPhotoDataUrl={resolvedPhotoDataUrl}
    />
  ).toBlob();

  return { blob, config };
}
