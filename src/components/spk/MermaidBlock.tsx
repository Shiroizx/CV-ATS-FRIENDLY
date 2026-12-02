import { useEffect, useMemo, useRef } from "react";
import mermaid from "mermaid";
import { sanitizeSvgHtml } from "../../utils/sanitizeHtml";

interface MermaidBlockProps {
  diagram: string;
}

export default function MermaidBlock({ diagram }: MermaidBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const id = useMemo(() => `mmd-${crypto.randomUUID()}`, []);

  useEffect(() => {
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el) return;

    void (async () => {
      try {
        const { svg } = await mermaid.render(id, diagram);
        if (cancelled) return;
        el.innerHTML = sanitizeSvgHtml(svg);
      } catch {
        if (cancelled) return;
        el.textContent = "";
        const pre = document.createElement("pre");
        pre.style.whiteSpace = "pre-wrap";
        pre.textContent = diagram;
        el.appendChild(pre);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [diagram, id]);

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 overflow-x-auto">
      <div ref={containerRef} />
    </div>
  );
}

