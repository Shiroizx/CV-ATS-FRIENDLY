import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

interface FaqSectionProps {
  onLayoutChange?: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Apakah FreeBuild CV benar-benar gratis?',
    a: 'Ya. Anda dapat langsung membuat dan mengunduh CV tanpa login dengan kuota 6 unduhan per hari, sedangkan mendaftar akun gratis membuka kuota 12 unduhan per hari. Seluruh kuota direset otomatis setiap pukul 00:00 WIB.',
  },
  {
    q: 'Apakah data CV dan QR Code saya aman?',
    a: 'Jika tidak masuk akun, data hanya tersimpan di browser perangkat Anda sendiri. Jika login, data CV dan halaman QR disimpan aman di database cloud agar dapat diakses ulang dari perangkat lain.',
  },
  {
    q: 'Apakah template CV di sini ramah mesin ATS?',
    a: 'Template ATS Simple dirancang khusus dengan satu kolom bersih dan teks PDF terseleksi sehingga mudah dipindai sistem Applicant Tracking System. Tersedia juga Creative Management dan Portfolio untuk kebutuhan visual.',
  },
  {
    q: 'Bisakah saya mengedit ulang CV atau halaman QR yang sudah dibuat?',
    a: 'Bisa. Semua dokumen CV maupun QR Code yang dibuat saat login otomatis masuk ke menu Riwayat CV dan Riwayat QR untuk diperbarui serta diunduh ulang kapan saja.',
  },
  {
    q: 'Apakah nyaman digunakan melalui ponsel?',
    a: 'Ya, seluruh editor formulir dan layar pratinjau dirancang responsif agar tetap nyaman diisi, dipotong rasio gambarnya, dan ditinjau langsung lewat ponsel.',
  },
];

/**
 * Seksi FAQ dengan tata letak dua kolom asimetris, sticky header, dan akordeon grid halus.
 */
export default function FaqSection({ onLayoutChange }: FaqSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const handleToggle = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
    if (onLayoutChange) {
      window.setTimeout(onLayoutChange, 340);
    }
  };

  return (
    <section
      id="faq"
      data-gsap-section="faq"
      className="relative py-20 sm:py-28 bg-white border-t border-zinc-200/70 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Kolom Kiri: Pengantar Sticky Parallax */}
          <div
            data-faq-parallax="left"
            className="lg:col-span-4 lg:sticky lg:top-24 will-change-transform"
          >
            <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center mb-5">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h2 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight leading-[1.15]">
              Pertanyaan yang sering ditanyakan
            </h2>
            <p className="text-zinc-600 text-sm sm:text-base mt-3.5 leading-relaxed max-w-[38ch]">
              Informasi penting seputar kuota unduhan, keamanan penyimpanan cloud, dan format dokumen sebelum mulai membuat.
            </p>
          </div>

          {/* Kolom Kanan: Daftar Akordeon Halus */}
          <div className="lg:col-span-8 space-y-3">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={faq.q}
                  data-faq-item
                  className={`rounded-2xl border transition-all duration-200 ${
                    isOpen
                      ? 'bg-slate-50/70 border-blue-200 shadow-[0_10px_30px_-20px_rgba(37,99,235,0.25)]'
                      : 'bg-white border-zinc-200/90 hover:border-zinc-300'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => handleToggle(idx)}
                    className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                  >
                    <h3
                      className={`font-home-display text-base sm:text-lg font-semibold transition-colors ${
                        isOpen ? 'text-zinc-900' : 'text-zinc-800'
                      }`}
                    >
                      {faq.q}
                    </h3>
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border transition-all duration-300 ${
                        isOpen
                          ? 'bg-blue-600 border-blue-600 text-white rotate-180'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-500'
                      }`}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </button>

                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-5 pt-0 text-sm sm:text-base text-zinc-600 leading-relaxed">
                        {faq.a}
                      </p>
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
