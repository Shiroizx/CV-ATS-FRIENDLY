import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

interface ChangelogSectionProps {
  onLayoutChange?: () => void;
}

const RELEASES = [
  {
    version: '1.6.0',
    date: 'November 2026',
    latest: true,
    summary: 'Gaya Kartu QR Premium, Custom Subdomain & Pembaruan Halaman Utama',
    items: [
      'Menambahkan gaya kartu Editorial, Executive Card, dan Bento Grid untuk vCard & Halaman Bisnis QR.',
      'Cropper foto otomatis menyesuaikan rasio serta bentuk bingkai masing-masing gaya tampilan.',
      'Menyatukan kartu QR Code Generator di etalase utama serta efek scroll parallax GSAP di setiap section.',
    ],
  },
  {
    version: '1.5.0',
    date: 'Mei 2026',
    latest: false,
    summary: 'Sistem Pendukung Keputusan (SPK DSS)',
    items: [
      'Menambahkan metode perhitungan SAW, TOPSIS, dan AHP.',
      'Visualisasi grafik interaktif Bar, Pie, Radar, Ranking Table, serta ekspor PDF profesional.',
      'Integrasi riwayat analisis SPK langsung ke akun pengguna.',
    ],
  },
  {
    version: '1.4.0',
    date: 'Februari 2026',
    latest: false,
    summary: 'Penyimpanan Cloud & Kredit Unduhan',
    items: [
      'Menyimpan riwayat CV ke database cloud agar mudah diedit ulang lintas perangkat.',
      'Sistem kredit unduhan gratis untuk tamu dan pengguna terdaftar.',
      'Fitur unggah foto profil yang tersimpan di penyimpanan cloud.',
    ],
  },
  {
    version: '1.3.0',
    date: 'Januari 2026',
    latest: false,
    summary: 'Portfolio Builder & Responsivitas Mobile',
    items: [
      'Rilis builder Portfolio untuk menampilkan proyek beserta lencana keahlian.',
      'Optimalisasi pratinjau langsung pada layar ponsel.',
    ],
  },
  {
    version: '1.2.0',
    date: 'Desember 2025',
    latest: false,
    summary: 'Peningkatan Pengalaman Form & Tata Letak',
    items: [
      'Pembaruan antarmuka formulir builder dan optimasi jarak teks template Creative Management.',
      'Navigasi global untuk akses cepat Template, Donate, Changelog, dan QR Generator.',
    ],
  },
];

/**
 * Riwayat pembaruan produk dalam format linimasa vertikal yang digerakkan oleh ScrollTrigger.
 */
export default function ChangelogSection({ onLayoutChange }: ChangelogSectionProps) {
  const [openVersion, setOpenVersion] = useState<string | null>('1.6.0');

  const toggleVersion = (version: string) => {
    setOpenVersion((prev) => (prev === version ? null : version));
    if (onLayoutChange) {
      window.setTimeout(onLayoutChange, 340);
    }
  };

  return (
    <section
      id="changelog"
      data-gsap-section="changelog"
      className="relative py-20 sm:py-24 border-t border-zinc-200/80 bg-white overflow-hidden"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div data-changelog-header className="mb-12">
          <h2 className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-900 tracking-tight">
            Catatan Pembaruan Produk
          </h2>
          <p className="text-zinc-500 text-sm sm:text-base mt-2">
            Rekam jejak peningkatan template CV, QR Code Generator, dan stabilitas aplikasi.
          </p>
        </div>

        <div data-changelog-parallax className="relative will-change-transform">
          {/* Rel linimasa terpusat tepat dengan simpul */}
          <div
            aria-hidden="true"
            className="absolute left-3 sm:left-4 top-[27px] bottom-8 w-[2px] -translate-x-1/2 bg-zinc-200/80 rounded-full overflow-hidden"
          >
            <div
              data-changelog-line
              className="w-full h-full bg-zinc-900 rounded-full origin-top will-change-transform"
            />
          </div>

          <div className="space-y-3.5">
            {RELEASES.map((release) => {
              const isOpen = openVersion === release.version;
              return (
                <div
                  key={release.version}
                  data-changelog-item
                  className="relative pl-8 sm:pl-10"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-3 sm:left-4 top-5 -translate-x-1/2 z-10 w-3.5 h-3.5 rounded-full border-2 ${
                      release.latest
                        ? 'bg-blue-600 border-blue-600'
                        : 'bg-white border-zinc-400'
                    }`}
                  />

                  <div
                    className={`rounded-2xl border transition-all duration-200 ${
                      isOpen
                        ? 'bg-slate-50/70 border-zinc-300 shadow-2xs'
                        : 'bg-white border-zinc-200/90 hover:border-zinc-300'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleVersion(release.version)}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-home-mono text-xs sm:text-sm font-bold text-zinc-900">
                            v{release.version}
                          </span>
                          {release.latest && (
                            <span className="px-2 py-0.5 bg-blue-600 text-white text-[10px] font-bold rounded-full uppercase tracking-wider">
                              Terbaru
                            </span>
                          )}
                          <span className="text-xs text-zinc-400">{release.date}</span>
                        </div>
                        <p className="text-sm font-semibold text-zinc-800 mt-1 truncate">
                          {release.summary}
                        </p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-zinc-500 flex-shrink-0 transition-transform duration-300 ${
                          isOpen ? 'rotate-180 text-zinc-900' : ''
                        }`}
                      />
                    </button>

                    <div
                      className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <div className="px-5 pb-4 pt-1 border-t border-zinc-200/70">
                          <ul className="space-y-1.5 text-sm text-zinc-600 pt-2">
                            {release.items.map((item) => (
                              <li key={item} className="flex items-start gap-2.5">
                                <Check className="w-3.5 h-3.5 text-blue-600 mt-1 flex-shrink-0" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
