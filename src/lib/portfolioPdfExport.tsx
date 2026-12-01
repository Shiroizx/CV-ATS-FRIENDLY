import { pdf } from "@react-pdf/renderer";
import type { PortfolioDeckData } from "../types/portfolio.ts";
import { buildDeckSlideBlueprints } from "./portfolioLayout.ts";
import { resolveDeckAssetsForExport, triggerBlobDownload } from "./portfolioAssets.ts";
import { PortfolioDeckPDF } from "../components/portfolio/PortfolioDeckPDF.tsx";

/**
 * Mengonversi PortfolioDeckData menjadi PDF vektor multi-halaman siap unduh di browser.
 */
export async function exportPortfolioDeckToPdf(
    deck: PortfolioDeckData,
    fileName: string
): Promise<void> {
    const resolvedDeck = await resolveDeckAssetsForExport(deck);
    const slides = buildDeckSlideBlueprints(resolvedDeck);
    const blob = await pdf(<PortfolioDeckPDF slides={slides} />).toBlob();
    triggerBlobDownload(blob, fileName);
}
