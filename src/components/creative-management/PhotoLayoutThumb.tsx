import { Camera } from "lucide-react";
import type { CmTemplateStyle } from "../../types/creativeManagement";
import { getPhotoSpec } from "./cmThemes";

interface Props {
  style: CmTemplateStyle;
  accent: string;
  photo?: string;
}

// Posisi slot foto (persen dari lebar/tinggi halaman) per gaya.
// w = lebar slot (% lebar halaman). Tinggi slot dihitung dari rasio foto & rasio halaman A4.
const SLOT: Record<CmTemplateStyle, { left: number; top: number; w: number; h?: number }> = {
  classic: { left: 7, top: 3.5, w: 20 },
  sidebar: { left: 5, top: 5, w: 24 },
  minimal: { left: 73, top: 4, w: 20 },
  elegant: { left: 39, top: 3.5, w: 22 },
  executive: { left: 5, top: 8, w: 24 },
  blossom: { left: 6, top: 4, w: 38, h: 29 },
};

const PAGE_RATIO = 210 / 297;

/** Miniatur halaman CV: menunjukkan di mana foto akan diletakkan pada gaya terpilih. */
export default function PhotoLayoutThumb({ style, accent, photo }: Props) {
  const spec = getPhotoSpec(style);
  const slot = SLOT[style];
  const h = slot.h ?? (slot.w / spec.aspect) * PAGE_RATIO;
  const bar = "absolute rounded-sm bg-gray-300/80";
  const lines = (left: number, top: number, w: number, n = 5) =>
    Array.from({ length: n }).map((_, i) => (
      <div key={i} className={bar} style={{ left: `${left}%`, top: `${top + i * 4.2}%`, width: `${i % 3 === 2 ? w * 0.65 : w}%`, height: "1.6%" }} />
    ));

  return (
    <div className="relative w-28 flex-shrink-0 overflow-hidden rounded-md border border-gray-300 bg-white shadow-sm" style={{ aspectRatio: "210 / 297", backgroundColor: style === "blossom" ? "#fff5f6" : "#fff" }}>
      {style === "classic" && <div className="absolute inset-x-0 top-0 h-[24%]" style={{ backgroundColor: accent }} />}
      {style === "sidebar" && <div className="absolute inset-y-0 left-0 w-[34%]" style={{ backgroundColor: accent }} />}
      {style === "executive" && (
        <>
          <div className="absolute inset-y-0 left-0 w-[32%] bg-gray-200" />
          <div className="absolute inset-x-0 top-0 h-[18%]" style={{ backgroundColor: accent }} />
        </>
      )}
      {style === "blossom" && <div className="absolute rounded-xl" style={{ left: "6%", top: "20%", width: "38%", bottom: "4%", backgroundColor: accent, opacity: 0.35 }} />}

      {style === "classic" && lines(8, 32, 84, 9)}
      {style === "sidebar" && lines(40, 28, 54, 9)}
      {style === "minimal" && lines(8, 32, 84, 9)}
      {style === "elegant" && lines(10, 34, 80, 9)}
      {style === "executive" && lines(38, 28, 56, 9)}
      {style === "blossom" && lines(50, 36, 44, 9)}

      <div
        className={`absolute flex items-center justify-center overflow-hidden border-2 border-white shadow ring-2 ring-blue-500 ${spec.shape === "circle" ? "rounded-full" : "rounded-[40%]"}`}
        style={{ left: `${slot.left}%`, top: `${slot.top}%`, width: `${slot.w}%`, height: `${h}%`, backgroundColor: photo ? undefined : "#dbeafe" }}
      >
        {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <Camera className="h-1/3 w-1/3 text-blue-500" />}
      </div>
    </div>
  );
}
