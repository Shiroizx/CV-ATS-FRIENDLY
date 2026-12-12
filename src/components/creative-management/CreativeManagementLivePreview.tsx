import { useEffect, useMemo, useRef, useState } from "react";
import { pdf } from "@react-pdf/renderer";
import type { CreativeManagementData } from "../../types/creativeManagement";
import { CreativeManagementPDF } from "./CreativeManagementPDF";
import PdfCanvasPreview from "../cv-preview/PdfCanvasPreview";
import { resolveCVPdfLayoutConfig } from "../../lib/cvAtsPdfLayout";

/** Pratinjau memakai PDF asli (dirender ke canvas) sehingga identik dengan file unduhan. */
export default function CreativeManagementLivePreview({ data, onPageCountChange }: { data: CreativeManagementData; onPageCountChange?: (n: number) => void }) {
  const config = useMemo(() => resolveCVPdfLayoutConfig({ paperSize: data.paperSize }), [data.paperSize]);
  const signature = useMemo(() => JSON.stringify(data), [data]);
  const [state, setState] = useState<{ signature: string; blob: Blob | null; error: string | null }>({ signature: "", blob: null, error: null });
  const seqRef = useRef(0);

  useEffect(() => {
    const seq = ++seqRef.current;
    const t = window.setTimeout(() => {
      pdf(<CreativeManagementPDF data={data} />)
        .toBlob()
        .then((blob) => {
          if (seqRef.current === seq) setState({ signature, blob, error: null });
        })
        .catch((err) => {
          if (seqRef.current === seq) setState((p) => ({ ...p, signature, error: err instanceof Error ? err.message : "Gagal membuat pratinjau PDF." }));
        });
    }, 250);
    return () => window.clearTimeout(t);
  }, [data, signature]);

  const isGenerating = state.signature !== signature;
  return <PdfCanvasPreview pdfBlob={state.blob} isGenerating={isGenerating} error={isGenerating ? null : state.error} config={config} onPageCountChange={onPageCountChange} />;
}
