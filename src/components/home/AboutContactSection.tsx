import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { CAREER_GUIDES } from '../../data/careerGuides';
import { COMPANY_NAME, OFFICIAL_CONTACT_EMAIL } from '../../lib/seo';

/**
 * Seksi ringkasan Tentang Kami & Kontak Resmi di halaman utama
 * untuk transparansi pengelola, standar editorial, dan kemudahan akses review pengguna.
 */
export default function AboutContactSection() {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2400);
    } catch {
      // Abaikan jika browser membatasi akses clipboard
    }
  };

  return (
    <section
      id="about-contact"
      data-gsap-section="about-contact"
      className="relative py-20 sm:py-24 bg-[#f8fafc] border-t border-zinc-200/80 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Kolom Kiri: Tentang FreeBuild CV */}
          <div
            id="about"
            data-about-contact-card
            className="lg:col-span-7 bg-white rounded-3xl border border-zinc-200/90 p-7 sm:p-9 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.16)] flex flex-col justify-between"
          >
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-semibold mb-4">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Tentang FreeBuild CV</span>
              </div>

              <h2 className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight leading-tight">
                Dibangun untuk mempermudah persiapan karier tanpa paywall
              </h2>

              <p className="mt-3.5 text-sm sm:text-base text-zinc-600 leading-relaxed max-w-[62ch]">
                <strong>FreeBuild CV</strong> dikembangkan dan dikelola bersama oleh tim <strong>{COMPANY_NAME}</strong> di Indonesia. Platform ini menyediakan editor CV ATS satu kolom, Creative Management, Portfolio Deck PDF/PPTX, pemeriksaan kualitas CV PDF, serta generator QR Code dan vCard digital gratis langsung dari browser.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-slate-50 border border-zinc-200/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 mb-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Privasi &amp; Transparansi Data</span>
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    Draf pengguna tamu diproses lokal di browser. Akun terdaftar diamankan enkripsi Supabase &amp; Row Level Security.
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-zinc-200/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 mb-1.5">
                    <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>Standar Editorial Panduan</span>
                  </div>
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {CAREER_GUIDES.length} artikel panduan karier disusun berdasarkan standar keterbacaan ATS dan diperbarui berkala.
                  </p>
                </div>
              </div>

              <ul className="mt-5 space-y-2 text-xs sm:text-sm text-zinc-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Kuota gratis 6 unduhan/hari untuk tamu dan 12 unduhan/hari untuk akun terdaftar.</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Didukung penayangan iklan Google AdSense dan donasi sukarela agar fitur utama tetap gratis.</span>
                </li>
              </ul>
            </div>

            <div className="mt-7 pt-5 border-t border-zinc-100 flex flex-wrap items-center gap-3">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Baca Profil &amp; Standar Editorial</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/privacy"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Kebijakan Privasi</span>
              </Link>
            </div>
          </div>

          {/* Kolom Kanan: Kontak Resmi */}
          <div
            id="contact"
            data-about-contact-card
            className="lg:col-span-5 bg-white rounded-3xl border border-zinc-200/90 p-7 sm:p-9 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.16)] flex flex-col justify-between"
          >
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-zinc-200 text-zinc-700 text-xs font-semibold mb-4">
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>Kontak &amp; Bantuan</span>
              </div>

              <h2 className="font-home-display text-2xl font-extrabold text-zinc-950 tracking-tight leading-snug">
                Butuh bantuan akun, laporan bug, atau hapus data?
              </h2>

              <p className="mt-3 text-sm text-zinc-600 leading-relaxed">
                Hubungi tim pengelola FreeBuild CV melalui saluran resmi untuk pertanyaan fitur, kendala ekspor PDF, koreksi panduan, maupun kerja sama.
              </p>

              <div className="mt-5 rounded-2xl bg-blue-50/70 border border-blue-100 p-4">
                <p className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                  Email Resmi Dukungan
                </p>
                <p className="mt-1 text-sm sm:text-base font-bold text-zinc-950 break-all">
                  {OFFICIAL_CONTACT_EMAIL}
                </p>
                <p className="mt-1 text-xs text-zinc-600">
                  Senin–Jumat, 09.00–17.00 WIB (estimasi respon 1–2 hari kerja).
                </p>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-200/90 hover:bg-blue-50 text-xs font-semibold text-zinc-800 transition-colors cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Alamat Email Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-blue-600" />
                      <span>Salin Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="mt-7 pt-5 border-t border-zinc-100 flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/contact"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Buka Halaman Kontak</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-800 text-xs sm:text-sm font-semibold transition-colors"
              >
                <span>Kirim Email</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
