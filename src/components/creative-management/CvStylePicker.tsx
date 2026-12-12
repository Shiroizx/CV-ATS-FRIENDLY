import { Check } from "lucide-react";
import type { CreativeManagementData, CmTemplateStyle } from "../../types/creativeManagement";
import { CV_PAPER_PRESETS, type CVPaperSize } from "../../lib/cvAtsPdfLayout";
import { CM_ACCENTS, CM_STYLES, resolveTheme } from "./cmThemes";

interface Props {
  data: CreativeManagementData;
  onChange: (data: CreativeManagementData) => void;
}

// Miniatur sederhana tiap style
function Thumb({ id, accent }: { id: CmTemplateStyle; accent: string }) {
  const line = "h-1 rounded bg-gray-300";
  return (
    <div className="w-full h-20 rounded-md border border-gray-200 bg-white overflow-hidden flex">
      {id === "blossom" ? (
        <div className="w-full flex" style={{ backgroundColor: "#fff5f6" }}>
          <div className="w-1/3 m-1 rounded-lg" style={{ backgroundColor: accent, opacity: 0.45 }} />
          <div className="flex-1 p-1.5 space-y-1">
            <div className="h-2 w-3/4 rounded" style={{ backgroundColor: accent }} />
            <div className={line} />
            <div className="h-2.5 rounded-l-full" style={{ backgroundColor: accent, opacity: 0.35 }} />
            <div className={`${line} w-2/3`} />
          </div>
        </div>
      ) : id === "executive" ? (
        <div className="w-full relative flex">
          <div className="absolute inset-x-0 top-0 h-6" style={{ backgroundColor: accent }} />
          <div className="w-1/3 h-full bg-gray-200 pt-9" />
          <div className="flex-1 p-1.5 pt-8 space-y-1 relative"><div className="absolute left-0.5 top-6 bottom-0 w-px bg-gray-300" /><div className={line} /><div className={line} /><div className={`${line} w-2/3`} /></div>
        </div>
      ) : id === "sidebar" ? (
        <>
          <div className="w-1/3 h-full" style={{ backgroundColor: accent }} />
          <div className="flex-1 p-1.5 space-y-1"><div className="h-1.5 w-2/3 rounded bg-gray-700" /><div className={line} /><div className={line} /><div className={`${line} w-2/3`} /></div>
        </>
      ) : id === "classic" ? (
        <div className="w-full">
          <div className="h-7" style={{ backgroundColor: accent }} />
          <div className="p-1.5 space-y-1"><div className={line} /><div className={line} /><div className={`${line} w-2/3`} /></div>
        </div>
      ) : id === "minimal" ? (
        <div className="w-full p-2 space-y-1">
          <div className="h-2 w-1/2 rounded bg-gray-700" />
          <div className="h-0.5 w-5" style={{ backgroundColor: accent }} />
          <div className={line} /><div className={line} /><div className={`${line} w-2/3`} />
        </div>
      ) : (
        <div className="w-full p-2 space-y-1 flex flex-col items-center">
          <div className="h-2 w-2/3 rounded bg-gray-700" />
          <div className="w-full border-y border-double" style={{ borderColor: accent }}><div className="h-1" /></div>
          <div className={`${line} w-full`} /><div className={`${line} w-4/5`} />
        </div>
      )}
    </div>
  );
}

export default function CvStylePicker({ data, onChange }: Props) {
  const theme = resolveTheme(data);

  const pickStyle = (id: CmTemplateStyle) => {
    const def = CM_STYLES.find((s) => s.id === id)!.defaultAccent;
    // Ganti style → pakai warna bawaan style tersebut
    onChange({ ...data, templateStyle: id, accentColor: def });
  };

  return (
    <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-gray-900">Gaya Tampilan CV</h3>
        <span className="text-xs text-gray-500">{CM_STYLES.find((s) => s.id === theme.style)?.label}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {CM_STYLES.map((s) => {
          const active = theme.style === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => pickStyle(s.id)}
              title={s.desc}
              className={`text-left rounded-lg p-1.5 border-2 transition-all ${active ? "border-blue-500 ring-2 ring-blue-100" : "border-transparent hover:border-gray-300"}`}
            >
              <Thumb id={s.id} accent={active ? theme.accent : s.defaultAccent} />
              <div className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-gray-800">
                {active && <Check className="w-3 h-3 text-blue-600" />}
                {s.label}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <span className="text-xs font-medium text-gray-600 mr-1">Warna</span>
        {CM_ACCENTS.map((c) => {
          const active = theme.accent.toLowerCase() === c.value.toLowerCase();
          return (
            <button
              key={c.value}
              type="button"
              aria-label={c.name}
              title={c.name}
              onClick={() => onChange({ ...data, templateStyle: theme.style, accentColor: c.value })}
              className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 ${active ? "ring-2 ring-offset-2 ring-gray-400" : ""}`}
              style={{ backgroundColor: c.value }}
            >
              {active && <Check className="w-3.5 h-3.5 text-white" />}
            </button>
          );
        })}
      </div>

      <label className="mt-4 flex items-center gap-2 text-xs">
        <span className="font-medium text-gray-600 mr-1">Ukuran Kertas</span>
        <select
          aria-label="Pilih ukuran kertas PDF"
          value={data.paperSize ?? "a4"}
          onChange={(e) => onChange({ ...data, paperSize: e.target.value as CVPaperSize })}
          className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 font-semibold text-gray-900 outline-none cursor-pointer"
        >
          {Object.values(CV_PAPER_PRESETS).map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
