import type { RefObject } from 'react';
import Lottie from 'lottie-react';
import { CheckCircle, ChevronRight, QrCode, Star } from 'lucide-react';
import starAnimation from '../../assets/animations/star.json';

interface TemplatesShowcaseSectionProps {
  sectionRef: RefObject<HTMLDivElement | null>;
  onNavigate: (path: string) => void;
}

const TEMPLATE_CARDS = [
  {
    id: 'ats-simple',
    title: 'ATS Simple',
    description:
      'Tata letak bersih satu kolom yang dioptimalkan untuk lolos pemindaian sistem rekrutmen ATS.',
    features: ['Struktur bersih', 'Ramah mesin ATS', 'Mudah dibaca HR'],
    route: '/builder',
    badge: { label: 'Popular', tone: 'dark' as const },
    ctaLabel: 'Gunakan Template',
    domId: 'template-card-ats-simple',
    ctaId: undefined,
  },
  {
    id: 'creative-management',
    title: 'Creative Management',
    description:
      'Desain modern dua aksen warna untuk posisi manajerial, pimpinan tim, dan spesialis.',
    features: ['Desain modern', 'Tampilan eksekutif', 'Tata letak seimbang'],
    route: '/builder/creative-management',
    badge: null,
    ctaLabel: 'Gunakan Template',
    domId: 'template-card-creative-management',
    ctaId: undefined,
  },
  {
    id: 'portfolio',
    title: 'Portfolio',
    description:
      'Pamerkan proyek unggulan, studi kasus, dan keahlianmu dalam format visual yang ringkas.',
    features: ['Etalase proyek', 'Lencana keahlian', 'Ekspor PDF'],
    route: '/builder/portfolio',
    badge: null,
    ctaLabel: 'Gunakan Template',
    domId: 'template-card-portfolio',
    ctaId: undefined,
  },
  {
    id: 'qr-generator',
    title: 'QR Code Generator',
    description:
      'Ubah tautan, vCard, atau halaman bisnis menjadi Kode QR profesional siap pakai.',
    features: [
      'URL, vCard & Halaman Bisnis',
      'Bingkai, logo & gaya kartu',
      'Proteksi sandi & unduh QR',
    ],
    route: '/qr-generator',
    badge: { label: 'Baru', tone: 'blue' as const },
    ctaLabel: 'Buat QR Code',
    domId: 'template-card-qr-generator',
    ctaId: 'cta-qr-generator',
  },
];

function MiniCardVisual({ id }: { id: string }) {
  if (id === 'ats-simple') {
    return (
      <div className="h-44 relative overflow-hidden bg-slate-50 border-b border-zinc-100 flex-shrink-0">
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        <div className="absolute inset-x-5 top-5 bottom-0 bg-white rounded-t-xl shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] border border-zinc-200/80 p-3.5 group-hover:top-3 transition-all duration-300 text-left">
          <div className="border-b border-zinc-200 pb-2 mb-2">
            <p className="text-[11px] font-bold text-zinc-900 leading-none">Nadia Kusuma</p>
            <p className="text-[8.5px] text-zinc-500 mt-1">Financial Analyst · Jakarta</p>
          </div>
          <p className="text-[8px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
            Pengalaman
          </p>
          <p className="text-[8.5px] font-semibold text-zinc-800 leading-tight">
            Senior Analyst · Bank Mandiri
          </p>
          <p className="text-[8px] text-zinc-500 mt-1 leading-snug">
            Menyusun laporan kinerja kuartalan dan pemodelan risiko portofolio ritel.
          </p>
        </div>
      </div>
    );
  }

  if (id === 'creative-management') {
    return (
      <div className="h-44 relative overflow-hidden bg-slate-50 border-b border-zinc-100 flex-shrink-0">
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        <div className="absolute inset-x-5 top-5 bottom-0 bg-white rounded-t-xl shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] border border-zinc-200/80 overflow-hidden group-hover:top-3 transition-all duration-300 text-left">
          <div className="bg-[#1e3a5f] px-3.5 py-2.5 text-white">
            <p className="text-[10.5px] font-bold leading-none">Andi Wijaya</p>
            <p className="text-[8px] text-slate-200 mt-1">Operations Lead</p>
          </div>
          <div className="p-3 grid grid-cols-3 gap-2">
            <div className="col-span-2 space-y-1">
              <p className="text-[8px] font-bold text-[#1e3a5f] uppercase">Ringkasan</p>
              <p className="text-[8px] text-zinc-500 leading-snug">
                Memimpin 14 anggota tim operasional logistik dengan efisiensi biaya.
              </p>
            </div>
            <div className="col-span-1 border-l border-zinc-100 pl-2 space-y-1">
              <p className="text-[8px] font-bold text-[#1e3a5f] uppercase">Skill</p>
              <span className="block text-[7.5px] text-zinc-600">OKR</span>
              <span className="block text-[7.5px] text-zinc-600">Agile</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === 'portfolio') {
    return (
      <div className="h-44 relative overflow-hidden bg-slate-50 border-b border-zinc-100 flex-shrink-0">
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
            backgroundSize: '14px 14px',
          }}
        />
        <div className="absolute inset-x-5 top-5 bottom-0 bg-white rounded-t-xl shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] border border-zinc-200/80 p-3.5 group-hover:top-3 transition-all duration-300 text-left">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-[10px] font-bold text-zinc-900">Karya Terpilih</p>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[8px] font-semibold">
              3 Proyek
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 p-2">
              <p className="text-[8.5px] font-bold text-zinc-900 truncate">Sistem Desain UI</p>
              <p className="text-[7.5px] text-zinc-500 mt-0.5">Figma &amp; React</p>
            </div>
            <div className="rounded-lg bg-zinc-50 border border-zinc-200/80 p-2">
              <p className="text-[8.5px] font-bold text-zinc-900 truncate">Aplikasi Kasir Web</p>
              <p className="text-[7.5px] text-zinc-500 mt-0.5">Fullstack TS</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-44 relative overflow-hidden bg-slate-50 border-b border-zinc-100 flex-shrink-0">
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />
      <div className="absolute inset-x-5 top-5 bottom-0 bg-white rounded-t-xl shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] border border-zinc-200/80 p-4 group-hover:top-3 transition-all duration-300 flex flex-col items-center justify-center gap-2.5">
        <svg viewBox="0 0 36 36" className="w-16 h-16 text-zinc-900" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
          <rect x="5" y="5" width="4" height="4" rx="0.8" fill="#2563eb" />
          <rect x="24" y="2" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
          <rect x="27" y="5" width="4" height="4" rx="0.8" fill="currentColor" />
          <rect x="2" y="24" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
          <rect x="5" y="27" width="4" height="4" rx="0.8" fill="currentColor" />
          <rect x="16" y="3" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="16" y="9" width="3" height="3" rx="0.6" fill="#2563eb" />
          <rect x="3" y="16" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="9" y="16" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="15" y="15" width="6" height="6" rx="1.2" fill="#2563eb" />
          <rect x="24" y="16" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="30" y="16" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="16" y="24" width="3" height="3" rx="0.6" fill="currentColor" />
          <rect x="22" y="22" width="4" height="4" rx="0.8" fill="currentColor" />
          <rect x="29" y="24" width="4" height="4" rx="0.8" fill="#2563eb" />
          <rect x="16" y="30" width="4" height="3" rx="0.6" fill="currentColor" />
          <rect x="24" y="29" width="4" height="4" rx="0.8" fill="currentColor" />
        </svg>
        <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 text-white text-[9px] font-bold tracking-widest uppercase">
          Scan QR
        </span>
      </div>
    </div>
  );
}

/**
 * Etalase 4 builder sejajar dengan efek kedalaman scroll parallax GSAP antar kolom.
 */
export default function TemplatesShowcaseSection({
  sectionRef,
  onNavigate,
}: TemplatesShowcaseSectionProps) {
  return (
    <section
      ref={sectionRef}
      id="templates"
      data-gsap-section="templates"
      className="py-20 sm:py-28 bg-[#f8fafc] border-t border-zinc-200/70 relative overflow-hidden"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div data-templates-header className="max-w-2xl mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-zinc-200 text-zinc-700 text-xs font-semibold mb-4 shadow-2xs">
            <Lottie animationData={starAnimation} loop={true} className="w-4 h-4" />
            <span>Template Pilihan</span>
          </div>
          <h2 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight leading-[1.15]">
            Pilih format yang tepat untuk target kariermu
          </h2>
          <p className="text-zinc-600 text-base mt-3 max-w-[52ch] leading-relaxed">
            Dari CV ATS klasik hingga QR Code interaktif yang bisa langsung dibuka dari kamera ponsel.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {TEMPLATE_CARDS.map((card, index) => (
            <div
              key={card.id}
              data-template-col={index}
              className="flex will-change-transform"
            >
              <div
                data-template-card
                onClick={() => onNavigate(card.route)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate(card.route);
                  }
                }}
                id={card.domId}
                className="w-full group cursor-pointer relative bg-white rounded-2xl border border-zinc-200/90 overflow-hidden hover:shadow-[0_20px_44px_-18px_rgba(37,99,235,0.22)] hover:border-blue-300/80 transition-all duration-300 hover:-translate-y-1 flex flex-col"
              >
                {card.badge && (
                  <div
                    className={`absolute top-4 right-4 z-10 inline-flex items-center gap-1 px-2.5 py-1 text-white text-[10px] font-bold rounded-full uppercase tracking-wider shadow-sm ${
                      card.badge.tone === 'blue' ? 'bg-blue-600' : 'bg-zinc-900'
                    }`}
                  >
                    {card.badge.tone === 'blue' ? (
                      <QrCode className="w-3 h-3 text-white" />
                    ) : (
                      <Star className="w-3 h-3 text-white" />
                    )}
                    <span>{card.badge.label}</span>
                  </div>
                )}

                <MiniCardVisual id={card.id} />

                <div className="p-6 flex-1 flex flex-col">
                  <h3 className="font-home-display text-xl font-bold text-zinc-900 mb-2">
                    {card.title}
                  </h3>
                  <p className="text-zinc-600 text-sm leading-relaxed mb-5 flex-1">
                    {card.description}
                  </p>

                  <ul className="space-y-2 mb-6">
                    {card.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-zinc-600 text-sm">
                        <CheckCircle className="w-4 h-4 flex-shrink-0 text-blue-600/80" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <div
                    id={card.ctaId}
                    className="w-full py-3 rounded-xl font-semibold text-sm text-center transition-all flex items-center justify-center gap-1.5 group-hover:gap-2.5 bg-zinc-900 text-white group-hover:bg-blue-600 shadow-2xs active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>{card.ctaLabel}</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
