import Lottie from 'lottie-react';
import { ArrowUpRight, Check } from 'lucide-react';
import thunderAnimation from '../../assets/animations/thunder.json';
import shieldAnimation from '../../assets/animations/shield.json';
import downloadAnimation from '../../assets/animations/download.json';
import websiteAnimation from '../../assets/animations/website.json';

interface FeaturesBentoSectionProps {
  onStartBuilder: () => void;
  onOpenAccount: () => void;
}

/**
 * Bento grid fitur asimetris dengan variasi latar dan parallax GSAP antar kolom.
 */
export default function FeaturesBentoSection({
  onStartBuilder,
  onOpenAccount,
}: FeaturesBentoSectionProps) {
  return (
    <section
      id="features"
      data-gsap-section="features"
      className="relative py-20 sm:py-28 bg-[#f8fafc] overflow-hidden"
    >
      {/* Lapisan latar arsitektural parallax halus */}
      <div
        data-bento-parallax="bg"
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none will-change-transform"
      >
        <div
          className="w-full h-[120%] -top-[10%] relative opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(15,23,42,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.03) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div data-bento-header className="max-w-2xl mb-12 sm:mb-16">
          <h2 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight leading-[1.15]">
            Semua kebutuhan berkas karier dalam satu alur kerja cepat
          </h2>
          <p className="text-zinc-600 text-base sm:text-lg mt-3.5 max-w-[54ch] leading-relaxed">
            Tidak perlu mengatur margin manual atau memikirkan format. Fokus pada pengalamanmu, hasilnya rapi seketika.
          </p>
        </div>

        {/* Grid Bento 6 Kolom dengan keragaman visual nyata */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
          {/* Kartu 1: Lebar 4 - Putih bersih dengan alur langkah mikro */}
          <div data-bento-parallax="left" className="md:col-span-4 flex will-change-transform">
            <div
              data-bento-card
              className="w-full bg-white rounded-3xl border border-zinc-200/90 p-7 sm:p-9 shadow-[0_14px_40px_-24px_rgba(15,23,42,0.12)] hover:border-blue-300/80 transition-colors flex flex-col justify-between gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                <div>
                  <div className="w-13 h-13 rounded-2xl bg-zinc-50 border border-zinc-200/80 flex items-center justify-center mb-5 overflow-hidden">
                    <Lottie animationData={thunderAnimation} loop={true} className="w-9 h-9" />
                  </div>
                  <h3 className="font-home-display text-xl sm:text-2xl font-bold text-zinc-900 mb-2.5">
                    Cepat &amp; Mudah Digunakan
                  </h3>
                  <p className="text-zinc-600 text-sm sm:text-base leading-relaxed max-w-[44ch]">
                    Isi formulir terpandu berbahasa Indonesia, pantau pratinjau seketika, dan unduh PDF siap kirim dalam hitungan menit.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onStartBuilder}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <span>Coba Sekarang</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-5 border-t border-zinc-100">
                {['Isi Data Diri', 'Pilih Gaya', 'Ekspor PDF'].map((stepText, index) => (
                  <div
                    key={stepText}
                    className="rounded-xl bg-slate-50 border border-zinc-200/70 px-3 py-2.5 flex items-center gap-2"
                  >
                    <span className="font-home-mono text-[11px] font-semibold text-blue-600">
                      0{index + 1}
                    </span>
                    <span className="text-xs font-semibold text-zinc-800">{stepText}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Kartu 2: Lebar 2 - Latar biru lembut */}
          <div data-bento-parallax="right" className="md:col-span-2 flex will-change-transform">
            <div
              data-bento-card
              className="w-full bg-blue-50/75 rounded-3xl border border-blue-200/70 p-7 sm:p-8 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="w-13 h-13 rounded-2xl bg-white border border-blue-200/80 flex items-center justify-center mb-5 shadow-2xs overflow-hidden">
                  <Lottie animationData={shieldAnimation} loop={true} className="w-9 h-9" />
                </div>
                <h3 className="font-home-display text-xl font-bold text-zinc-900 mb-2">
                  Ramah Mesin ATS
                </h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Struktur heading standar, hirarki bersih, dan teks PDF yang dapat diseleksi oleh sistem rekrutmen.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 border border-blue-200/60 text-xs font-semibold text-blue-800 w-fit">
                <Check className="w-3.5 h-3.5 text-blue-600" />
                <span>Teks PDF Terbaca</span>
              </div>
            </div>
          </div>

          {/* Kartu 3: Lebar 2 - Latar abu-abu sejuk */}
          <div data-bento-parallax="left" className="md:col-span-2 flex will-change-transform">
            <div
              data-bento-card
              className="w-full bg-slate-100/90 rounded-3xl border border-zinc-200/90 p-7 sm:p-8 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="w-13 h-13 rounded-2xl bg-white border border-zinc-200 flex items-center justify-center mb-5 shadow-2xs overflow-hidden">
                  <Lottie animationData={downloadAnimation} loop={true} className="w-9 h-9" />
                </div>
                <h3 className="font-home-display text-xl font-bold text-zinc-900 mb-2">
                  Unduh Gratis
                </h3>
                <p className="text-zinc-600 text-sm leading-relaxed">
                  Ekspor dokumen CV ke PDF A4 maupun gambar QR resolusi tinggi langsung dari peramban tanpa biaya.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 font-home-mono text-[11px] font-medium text-zinc-700">
                {['PDF A4', 'PNG', 'JPG', 'SVG'].map((ext) => (
                  <span
                    key={ext}
                    className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200/80"
                  >
                    {ext}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Kartu 4: Lebar 4 - Slate gelap arsitektural (konsisten palet brand) */}
          <div data-bento-parallax="right" className="md:col-span-4 flex will-change-transform">
            <div
              data-bento-card
              className="w-full bg-slate-900 rounded-3xl border border-slate-800 p-7 sm:p-9 relative overflow-hidden flex flex-col justify-between gap-6"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 85% 15%, rgba(37,99,235,0.28) 0%, rgba(15,23,42,0) 58%)',
                }}
              />
              <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                <div>
                  <div className="w-13 h-13 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-5 overflow-hidden">
                    <Lottie animationData={websiteAnimation} loop={true} className="w-9 h-9" />
                  </div>
                  <h3 className="font-home-display text-xl sm:text-2xl font-bold text-white mb-2.5">
                    Akses &amp; Edit dari Perangkat Mana Saja
                  </h3>
                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-[46ch]">
                    Masuk untuk menyimpan riwayat CV dan QR Code ke cloud. Perbarui tautan, warna, atau pengalaman kapan pun dari desktop maupun ponsel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAccount}
                  className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  <span>Simpan di Cloud</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 pt-5 border-t border-white/10 text-xs text-slate-300">
                <span>Sinkronisasi Riwayat CV</span>
                <span className="text-slate-600" aria-hidden="true">/</span>
                <span>Kelola QR &amp; Custom Domain</span>
                <span className="text-slate-600" aria-hidden="true">/</span>
                <span>Kredit Unduhan Tambahan</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
