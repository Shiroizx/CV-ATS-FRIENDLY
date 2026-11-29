import { Download, FileCheck2, Globe, Layers, QrCode, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';

const CAPABILITY_ITEMS = [
  { icon: ShieldCheck, label: 'Struktur Ramah Mesin ATS' },
  { icon: FileCheck2, label: 'Ekspor PDF A4 Sekali Klik' },
  { icon: QrCode, label: 'QR Code Kustom & Bingkai' },
  { icon: Smartphone, label: 'vCard & Halaman Bisnis Digital' },
  { icon: Globe, label: 'Custom Subdomain Gratis' },
  { icon: Layers, label: '5 Gaya Tampilan Modern' },
  { icon: Download, label: 'Simpan Riwayat di Cloud' },
  { icon: Sparkles, label: 'Gratis Tanpa Watermark CV' },
];

/**
 * Strip ticker tunggal dengan lintasan horizontal GSAP serta offset scroll parallax halus.
 */
export default function CapabilityTicker() {
  return (
    <div
      data-gsap-section="ticker"
      className="relative border-b border-zinc-200/80 bg-slate-50/90 py-3.5 overflow-hidden select-none"
    >
      <div data-ticker-parallax className="will-change-transform">
        <div
          data-ticker-track
          className="flex items-center gap-6 w-max will-change-transform"
        >
          {[...CAPABILITY_ITEMS, ...CAPABILITY_ITEMS].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={`${item.label}-${idx}`}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-zinc-200/80 text-xs font-semibold text-zinc-700 whitespace-nowrap shadow-2xs"
              >
                <Icon className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                <span>{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
