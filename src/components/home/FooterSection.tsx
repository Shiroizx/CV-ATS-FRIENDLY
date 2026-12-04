import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, QrCode } from 'lucide-react';
import { COMPANY_NAME, OFFICIAL_CONTACT_EMAIL } from '../../lib/seo';

interface FooterSectionProps {
  onScrollToSection: (sectionId: string) => void;
}

const PRODUCT_LINKS = [
  { label: 'CV ATS Simple', to: '/builder' },
  { label: 'Creative Management', to: '/builder/creative-management' },
  { label: 'Portfolio Builder', to: '/builder/portfolio' },
  { label: 'QR Code Generator', to: '/qr-generator' },
];

const SECTION_LINKS = [
  { label: 'Keunggulan', id: 'features' },
  { label: 'Alur Kerja', id: 'workflow' },
  { label: 'Etalase Template', id: 'templates' },
  { label: 'Pertanyaan Umum', id: 'faq' },
  { label: 'Catatan Rilis', id: 'changelog' },
  { label: 'Tentang & Kontak', id: 'about-contact' },
];

/**
 * Footer arsitektural halaman utama dengan struktur tautan terorganisir dan selaras tema terang.
 */
export default function FooterSection({ onScrollToSection }: FooterSectionProps) {
  return (
    <footer
      data-gsap-section="footer"
      className="relative bg-[#f8fafc] border-t border-zinc-200/80 overflow-hidden"
    >
      {/* Tekstur latar halus dengan efek parallax GSAP */}
      <div
        data-footer-parallax
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-[0.42] will-change-transform"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(15, 23, 42, 0.08) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-16 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 pb-12">
          {/* Kolom Kiri: Identitas Produk & Akses Cepat */}
          <div data-footer-col className="lg:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <Link
                to="/"
                onClick={() => onScrollToSection('hero')}
                className="inline-flex items-center gap-3 group"
              >
                <img
                  src="/favicon.png"
                  alt="FreeBuild CV"
                  className="w-9 h-9 object-contain shrink-0"
                />
                <div className="leading-none">
                  <span className="block font-home-display text-lg font-bold tracking-tight text-zinc-950">
                    FreeBuild CV
                  </span>
                  <span className="block text-[11px] font-medium text-zinc-500 mt-0.5">
                    ATS-Friendly Builder &amp; QR Suite
                  </span>
                </div>
              </Link>

              <p className="mt-4 text-sm text-zinc-600 leading-relaxed max-w-md">
                Platform penyusunan CV ATS rapi, portofolio digital, serta QR Code kustom beserta
                halaman vCard dan bisnis secara gratis langsung dari browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/builder"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold rounded-full shadow-2xs transition-all duration-200 whitespace-nowrap"
              >
                <span>Mulai Buat CV</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/qr-generator"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-zinc-100/80 text-zinc-800 border border-zinc-200/90 text-xs sm:text-sm font-semibold rounded-full transition-colors duration-200 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-600" />
                <span>QR Generator</span>
              </Link>
            </div>
          </div>

          {/* Kolom Kanan: Direktori Tautan */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div data-footer-col>
              <h3 className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3.5">
                Produk
              </h3>
              <ul className="space-y-2.5">
                {PRODUCT_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div data-footer-col>
              <h3 className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3.5">
                Jelajahi
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <Link
                    to="/panduan"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Panduan Karier
                  </Link>
                </li>
                <li>
                  <Link
                    to="/about"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Tentang Kami
                  </Link>
                </li>
                <li>
                  <Link
                    to="/contact"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Kontak
                  </Link>
                </li>
                {SECTION_LINKS.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onScrollToSection(item.id)}
                      className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5 cursor-pointer text-left"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div data-footer-col className="col-span-2 sm:col-span-1">
              <h3 className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-3.5">
                Legal &amp; Dukungan
              </h3>
              <ul className="space-y-2.5">
                <li>
                  <button
                    type="button"
                    onClick={() => onScrollToSection('donate')}
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5 cursor-pointer text-left"
                  >
                    Dukung Proyek
                  </button>
                </li>
                <li>
                  <Link
                    to="/privacy"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Kebijakan Privasi
                  </Link>
                </li>
                <li>
                  <Link
                    to="/cookies"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Kebijakan Cookie
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5"
                  >
                    Ketentuan Layanan
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent('freebuild:open-cookie-banner'))}
                    className="text-sm font-medium text-zinc-600 hover:text-zinc-950 transition-colors inline-block py-0.5 cursor-pointer text-left"
                  >
                    Preferensi Cookie
                  </button>
                </li>
                <li>
                  <a
                    href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-blue-600 transition-colors py-0.5 break-all"
                  >
                    <span>{OFFICIAL_CONTACT_EMAIL}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Baris Bawah Hak Cipta & Navigasi Kembali ke Atas */}
        <div className="pt-6 border-t border-zinc-200/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-zinc-500">
            <span>© {new Date().getFullYear()} FreeBuild CV · {COMPANY_NAME}</span>
            <span className="text-zinc-300" aria-hidden="true">
              /
            </span>
            <span className="font-home-mono text-[11px] text-zinc-500">
              Ekspor PDF A4 · Tanpa Watermark
            </span>
          </div>

          <button
            type="button"
            onClick={() => onScrollToSection('hero')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-xs font-medium text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Kembali ke atas</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
