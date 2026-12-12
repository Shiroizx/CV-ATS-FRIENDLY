import type { CreativeManagementData, CmTemplateStyle } from "../../types/creativeManagement";

export interface CmStyleOption {
  id: CmTemplateStyle;
  label: string;
  desc: string;
  defaultAccent: string;
}

export const CM_STYLES: CmStyleOption[] = [
  { id: "classic", label: "Classic Banner", desc: "Header berwarna penuh, rapi & profesional", defaultAccent: "#1e3a5f" },
  { id: "sidebar", label: "Modern Sidebar", desc: "Dua kolom dengan sidebar berwarna", defaultAccent: "#0f766e" },
  { id: "minimal", label: "Minimal Clean", desc: "Putih bersih dengan aksen tipis", defaultAccent: "#4338ca" },
  { id: "executive", label: "Executive Timeline", desc: "Banner gelap, sidebar abu-abu, garis timeline", defaultAccent: "#2f3b52" },
  { id: "blossom", label: "Blossom Pink", desc: "Pastel feminin, panel melengkung & label pil", defaultAccent: "#f0928f" },
  { id: "elegant", label: "Elegant Serif", desc: "Tipografi serif, tengah, berkelas", defaultAccent: "#7c2d12" },
];

export const CM_ACCENTS: { name: string; value: string }[] = [
  { name: "Navy", value: "#1e3a5f" },
  { name: "Teal", value: "#0f766e" },
  { name: "Indigo", value: "#4338ca" },
  { name: "Burgundy", value: "#9f1239" },
  { name: "Cokelat", value: "#7c2d12" },
  { name: "Pink", value: "#f0928f" },
  { name: "Slate", value: "#2f3b52" },
  { name: "Charcoal", value: "#27272a" },
];

export interface CmTheme {
  style: CmTemplateStyle;
  accent: string;
}

export function resolveTheme(data: Pick<CreativeManagementData, "templateStyle" | "accentColor">): CmTheme {
  const style = data.templateStyle ?? "classic";
  const def = CM_STYLES.find((s) => s.id === style)?.defaultAccent ?? "#1e3a5f";
  const accent = /^#[0-9a-fA-F]{6}$/.test(data.accentColor ?? "") ? (data.accentColor as string) : def;
  return { style, accent };
}

export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export const formatDateRange = (start?: string, end?: string, isCurrent?: boolean) => {
  if (!start) return "";
  const startYear = start.includes("-") ? start.split("-")[0] : start;
  if (isCurrent) return `${startYear} - Sekarang`;
  if (!end) return startYear;
  const endYear = end.includes("-") ? end.split("-")[0] : end;
  return `${startYear} - ${endYear}`;
};

export interface ContactItem {
  label: string;
  value: string;
}

export function getContacts(data: CreativeManagementData): ContactItem[] {
  const items: ContactItem[] = [];
  if (data.whatsapp) items.push({ label: "WhatsApp", value: data.whatsapp });
  if (data.email) items.push({ label: "Email", value: data.email });
  if (data.location) items.push({ label: "Domisili", value: data.location });
  if (data.linkedin) items.push({ label: "Link", value: data.linkedin });
  return items;
}

export interface PhotoSpec {
  /** lebar / tinggi hasil crop */
  aspect: number;
  shape: "circle" | "rounded";
  shapeLabel: string;
}

export function getPhotoSpec(style: CmTemplateStyle): PhotoSpec {
  if (style === "blossom") return { aspect: 226 / 250, shape: "rounded", shapeLabel: "Kapsul vertikal" };
  return { aspect: 1, shape: "circle", shapeLabel: "Lingkaran" };
}
