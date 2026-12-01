import HeroThreeCanvas from './HeroThreeCanvas';

interface HeroSectionProps {
  onStartBuilder: () => void;
  onExploreTemplates: () => void;
}

/**
 * Hero utama halaman landing FreeBuild CV dengan tata letak editorial SaaS dan showcase 3D Three.js interaktif.
 */
export default function HeroSection({
  onStartBuilder,
  onExploreTemplates,
}: HeroSectionProps) {
  return (
    <header
      id="hero"
      data-gsap-section="hero"
      className="bg-[#F8FAFC] border-b border-slate-200/80"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 sm:pt-10 sm:pb-14 lg:pt-24 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-8 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1 flex flex-col items-start text-left">
            <p
              data-hero-enter
              className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8] mb-4"
            >
              CV ATS &amp; PORTOFOLIO DIGITAL
            </p>

            <h1
              data-hero-enter
              className="font-home-display text-4xl md:text-5xl lg:text-[54px] font-bold text-[#0F172A] tracking-[-0.025em] leading-[1.1] mb-5"
            >
              Susun CV lolos ATS dan portofolio siap kirim.
            </h1>

            <p
              data-hero-enter
              className="text-base sm:text-lg text-[#475569] max-w-[52ch] leading-relaxed mb-8"
            >
              Buat dokumen lamaran satu kolom standar HRD, portofolio proyek, hingga kartu nama QR digital langsung dari browser.
            </p>

            <div
              data-hero-enter
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto"
            >
              <button
                type="button"
                onClick={onStartBuilder}
                id="cta-hero-primary"
                className="bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.98] text-white rounded-xl px-6 py-3.5 font-semibold text-sm sm:text-base whitespace-nowrap transition-colors inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]"
              >
                Mulai Susun CV
              </button>

              <button
                type="button"
                onClick={onExploreTemplates}
                id="cta-hero-secondary"
                className="bg-white hover:bg-slate-100 active:scale-[0.98] text-[#0F172A] border border-slate-200 rounded-xl px-6 py-3.5 font-semibold text-sm sm:text-base whitespace-nowrap transition-colors inline-flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]"
              >
                Lihat Contoh Format
              </button>
            </div>
          </div>

          <div
            data-hero-stage
            className="lg:col-span-6 order-1 lg:order-2 w-full h-[250px] sm:h-[340px] lg:h-auto lg:min-h-[480px] flex items-center justify-center"
          >
            <HeroThreeCanvas />
          </div>
        </div>
      </div>
    </header>
  );
}
