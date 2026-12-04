import { useState } from 'react';
import { HeartHandshake, QrCode } from 'lucide-react';

interface DonateSectionProps {
  onLayoutChange?: () => void;
}

/**
 * Seksi dukungan sukarela dengan latar grid arsitektural parallax dan panel QRIS interaktif.
 */
export default function DonateSection({ onLayoutChange }: DonateSectionProps) {
  const [showQris, setShowQris] = useState(false);

  const handleToggleQris = () => {
    setShowQris((prev) => !prev);
    if (onLayoutChange) {
      window.setTimeout(onLayoutChange, 340);
    }
  };

  return (
    <section
      id="donate"
      data-gsap-section="donate"
      className="relative py-20 sm:py-28 bg-[#f8fafc] border-t border-zinc-200/70 overflow-hidden"
    >
      {/* Lapisan pola titik dengan gerak parallax */}
      <div
        data-donate-parallax="bg"
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none will-change-transform"
      >
        <div
          className="w-full h-[120%] -top-[10%] relative opacity-[0.45]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(15,23,42,0.08) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div data-donate-parallax="card" className="will-change-transform">
          <div
            data-donate-card
            className="bg-white rounded-3xl border border-zinc-200/90 p-8 sm:p-12 shadow-[0_22px_50px_-24px_rgba(15,23,42,0.14)]"
          >
          <div className="w-15 h-15 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-6 shadow-md">
            <HeartHandshake className="w-7 h-7" />
          </div>

          <h2 className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight mb-3">
            Dukung FreeBuild CV
          </h2>
          <p className="text-zinc-600 text-sm sm:text-base max-w-[46ch] mx-auto mb-7 leading-relaxed">
            Seluruh fitur pembuat CV dan QR Code dapat dipakai gratis tanpa paywall maupun watermark. Dukungan sukarela membantu biaya server dan pengembangan fitur baru.
          </p>

          <button
            type="button"
            onClick={handleToggleQris}
            className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
              showQris
                ? 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
                : 'bg-zinc-900 text-white hover:bg-zinc-800 shadow-2xs'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>{showQris ? 'Sembunyikan Kode QRIS' : 'Tampilkan QRIS (All Payment)'}</span>
          </button>

          <div
            className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              showQris ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
            }`}
          >
            <div className="overflow-hidden">
              <div className="flex flex-col items-center gap-3 pt-7">
                <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 shadow-xs inline-block">
                  <img
                    src="/assets/qrissallpayment.jpeg"
                    alt="QRIS All Payment FreeBuild CV"
                    className="w-64 h-64 sm:w-72 sm:h-72 object-contain rounded-lg"
                  />
                </div>
                <span className="text-xs font-semibold text-zinc-700 bg-slate-100 px-4 py-1.5 rounded-full border border-zinc-200">
                  Pindai kode QRIS di atas melalui aplikasi pembayaran apa pun
                </span>
              </div>
            </div>
          </div>

          {!showQris && (
            <p className="mt-4 text-xs text-zinc-400">
              Pilih tombol di atas untuk membuka gambar QRIS
            </p>
          )}

          <p className="mt-7 pt-6 border-t border-zinc-100 text-xs text-zinc-500 font-medium">
            *Donasi bersifat sukarela. Seluruh fitur aplikasi tetap gratis untuk semua pengguna.
          </p>
          </div>
        </div>
      </div>
    </section>
  );
}
