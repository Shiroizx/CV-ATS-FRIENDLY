import { ArrowRight, CheckCircle2, FileText, Layers, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
import TextType from '../ui/TextType';

interface HeroSectionProps {
  onStartBuilder: () => void;
  onExploreTemplates: () => void;
  onOpenQRGenerator: () => void;
}

/**
 * Hero utama halaman landing dengan panggung produk berlapis untuk animasi scroll parallax GSAP.
 */
export default function HeroSection({
  onStartBuilder,
  onExploreTemplates,
  onOpenQRGenerator,
}: HeroSectionProps) {
  return (
    <header
      id="hero"
      data-gsap-section="hero"
      className="relative overflow-hidden bg-white border-b border-zinc-200/70"
    >
      {/* Lapisan latar belakang dengan kedalaman parallax lambat */}
      <div
        data-hero-parallax="bg"
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none will-change-transform"
      >
        <div
          className="w-full h-[115%] -top-[7%] relative bg-cover bg-center bg-no-repeat opacity-[0.12]"
          style={{ backgroundImage: 'url(/assets/herobackground.png)' }}
        />
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(15, 23, 42, 0.08) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-32"
          style={{
            background: 'linear-gradient(to top, #ffffff 0%, rgba(255,255,255,0) 100%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:min-h-[calc(100dvh-4rem)] lg:flex lg:items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Kolom Kiri: Proposisi Nilai */}
          <div className="lg:col-span-6 order-1">
            <div
              data-hero-enter
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50/80 border border-blue-200/80 text-blue-700 text-xs font-semibold mb-6"
            >
              <Sparkles className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Gratis Tanpa Registrasi · Langsung Ekspor PDF</span>
            </div>

            <h1
              data-hero-enter
              className="font-home-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold text-zinc-900 leading-[1.1] tracking-tight pb-1 mb-5"
            >
              Buat CV yang
              <br />
              <span className="relative inline-block mt-1.5">
                <span className="relative z-10">
                  <TextType
                    text={['Lolos ATS', 'Profesional', 'Memikat HR']}
                    typingSpeed={75}
                    pauseDuration={2000}
                    showCursor={true}
                    cursorCharacter="_"
                    className="text-zinc-900"
                    as="span"
                  />
                </span>
                <span
                  data-hero-underline
                  aria-hidden="true"
                  className="absolute bottom-1 left-0 w-full h-3 bg-blue-100 rounded-xs origin-left -z-0"
                />
              </span>
            </h1>

            <p
              data-hero-enter
              className="text-base sm:text-lg text-zinc-600 max-w-[50ch] leading-relaxed mb-7"
            >
              Susun CV ramah sistem rekrutmen, portofolio proyek modern, hingga kartu nama QR digital dalam satu platform gratis.
            </p>

            <div
              data-hero-enter
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <button
                type="button"
                onClick={onStartBuilder}
                id="cta-hero-primary"
                className="group px-7 py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white rounded-xl font-semibold text-sm sm:text-base shadow-[0_12px_28px_-10px_rgba(37,99,235,0.5)] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>Mulai Buat CV</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                type="button"
                onClick={onExploreTemplates}
                id="cta-hero-secondary"
                className="px-7 py-3.5 bg-white hover:bg-zinc-50 active:scale-[0.98] text-zinc-800 rounded-xl font-semibold text-sm sm:text-base border border-zinc-200 hover:border-zinc-300 shadow-2xs transition-all inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
              >
                Lihat Template
              </button>
            </div>

            {/* Ringkasan Kapabilitas Nyata */}
            <div
              data-hero-enter
              className="grid grid-cols-3 gap-4 sm:gap-6 mt-9 pt-7 border-t border-zinc-200/80 max-w-lg"
            >
              <div>
                <div className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-900 tabular-nums">
                  <span data-hero-counter="4">4</span>
                  <span className="text-blue-600">+</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5 font-medium">Format Builder</p>
              </div>
              <div className="border-l border-zinc-200 pl-4 sm:pl-6">
                <div className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-900 tabular-nums">
                  Rp <span data-hero-counter="0">0</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5 font-medium">Ekspor PDF A4</p>
              </div>
              <div className="border-l border-zinc-200 pl-4 sm:pl-6">
                <div className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-900 tabular-nums">
                  <span data-hero-counter="5">5</span>
                  <span className="text-blue-600">x</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-500 mt-0.5 font-medium">Gaya Kartu QR</p>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Panggung Produk Multi-Lapis Interaktif */}
          <div className="lg:col-span-6 order-2 flex justify-center lg:justify-end">
            <div
              data-hero-stage
              className="relative w-full max-w-[440px] pt-4 pb-8 sm:px-4 select-none"
            >
              {/* Layer Belakang: Kartu Portofolio / Creative Bayangan Kedalaman */}
              <div
                data-hero-parallax="back"
                aria-hidden="true"
                className="hidden sm:block absolute top-1 left-0 right-10 bottom-12 rounded-2xl bg-slate-100 border border-zinc-200/90 -rotate-2 will-change-transform"
              >
                <div className="px-5 py-4 border-b border-zinc-200/80 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-600">
                    <Layers className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Portfolio Showcase</span>
                  </div>
                  <span className="font-home-mono text-[10px] text-zinc-400">PDF A4</span>
                </div>
              </div>

              {/* Layer Tengah: Pratinjau Nyata CV ATS-Friendly */}
              <div
                data-hero-parallax="card"
                onClick={onStartBuilder}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onStartBuilder();
                  }
                }}
                aria-label="Buka CV Builder ATS Simple"
                className="relative z-10 bg-white rounded-2xl border border-zinc-200/90 shadow-[0_28px_60px_-20px_rgba(15,23,42,0.16)] overflow-hidden cursor-pointer group hover:border-blue-300 transition-colors will-change-transform"
              >
                {/* Header Dokumen CV */}
                <div className="bg-zinc-900 px-6 py-5 text-white">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-home-display text-lg font-bold tracking-tight">
                        Raka Mahendra
                      </p>
                      <p className="text-xs text-zinc-300 mt-0.5">
                        Product Engineer · Jakarta Selatan
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-white whitespace-nowrap">
                      <FileText className="w-3 h-3 text-blue-400" />
                      ATS A4
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400 font-home-mono">
                    <span>raka.mahendra@mail.id</span>
                    <span>linkedin.com/in/raka</span>
                  </div>
                </div>

                {/* Isi Nyata CV Terstruktur */}
                <div className="p-6 space-y-4 text-left">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5 font-home-mono">
                      Ringkasan Profesional
                    </p>
                    <p className="text-xs text-zinc-600 leading-relaxed">
                      Frontend engineer dengan fokus sistem desain aksesibel dan optimasi performa aplikasi web.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-100">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2 font-home-mono">
                      Pengalaman Kerja
                    </p>
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-zinc-900">Senior Frontend Engineer</p>
                          <p className="text-[11px] text-zinc-500">PT Karya Digital Nusantara</p>
                        </div>
                        <span className="font-home-mono text-[10px] text-zinc-400 whitespace-nowrap">
                          2023 - Kini
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-zinc-900">UI Developer</p>
                          <p className="text-[11px] text-zinc-500">Studio Produk Jakarta</p>
                        </div>
                        <span className="font-home-mono text-[10px] text-zinc-400 whitespace-nowrap">
                          2021 - 2023
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {['React', 'TypeScript', 'Tailwind CSS'].map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-md bg-zinc-100 text-zinc-700 text-[11px] font-medium"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs font-semibold text-blue-600 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                      Edit CV
                    </span>
                  </div>
                </div>
              </div>

              {/* Layer Depan Kiri Bawah: Kartu Mini vCard QR Terapung */}
              <div
                data-hero-parallax="qr"
                onClick={onOpenQRGenerator}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenQRGenerator();
                  }
                }}
                aria-label="Buka QR Code Generator"
                className="relative sm:absolute sm:-left-6 sm:bottom-0 mt-4 sm:mt-0 z-20 bg-white rounded-2xl border border-zinc-200 p-3.5 shadow-[0_20px_44px_-14px_rgba(15,23,42,0.18)] flex items-center gap-3 max-w-[260px] mx-auto sm:mx-0 cursor-pointer hover:border-blue-300 transition-colors will-change-transform"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-xs font-bold text-zinc-900 truncate">Kartu Nama Digital QR</p>
                  <p className="font-home-mono text-[10px] text-zinc-500 truncate">
                    raka.freebuildcv.tech
                  </p>
                </div>
                <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
              </div>

              {/* Layer Depan Kanan Atas: Lencana Verifikasi ATS */}
              <div
                data-hero-parallax="badge"
                className="hidden sm:inline-flex absolute -top-2 right-1 z-20 bg-zinc-900 text-white text-xs font-semibold px-3.5 py-2 rounded-full shadow-lg items-center gap-1.5 will-change-transform"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>Teks Terbaca ATS 100%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
