import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Layers,
  Mail,
  QrCode,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { usePageSeo } from '../hooks/usePageSeo';
import { CAREER_GUIDES } from '../data/careerGuides';
import { fetchPublicCareerGuides } from '../lib/guideService';
import { COMPANY_NAME, OFFICIAL_CONTACT_EMAIL } from '../lib/seo';

const PLATFORM_TOOLS = [
  {
    title: 'CV ATS Simple',
    desc: 'Tata letak satu kolom vertikal dengan struktur judul baku agar teks PDF terbaca urut oleh sistem Applicant Tracking System.',
    to: '/builder',
    cta: 'Buka CV ATS Builder',
    icon: FileText,
    featured: true,
  },
  {
    title: 'Creative & Management CV',
    desc: 'Format dua kolom terkontrol untuk lamaran langsung ke email HRD, startup, dan agensi kreatif.',
    to: '/builder/creative-management',
    cta: 'Buka Creative Builder',
    icon: Sparkles,
    featured: false,
  },
  {
    title: 'Portfolio Deck (PDF & PPTX)',
    desc: 'Susun studi kasus proyek dalam rasio 16:9 atau A4 lalu ekspor ke PDF maupun presentasi PPTX.',
    to: '/builder/portfolio',
    cta: 'Susun Portofolio',
    icon: Layers,
    featured: false,
  },
  {
    title: 'Cek Kualitas CV PDF',
    desc: 'Evaluasi keterbacaan stream teks PDF, kelengkapan bagian inti, dan saran perbaikan sebelum dikirim.',
    to: '/cek-cv',
    cta: 'Periksa CV PDF',
    icon: ScanSearch,
    featured: false,
  },
  {
    title: 'QR Code & vCard Digital',
    desc: 'Buat QR Code kustom berbingkai, kartu nama digital vCard, dan halaman profil bisnis yang dapat disunting kapan saja.',
    to: '/qr-generator',
    cta: 'Buka QR Generator',
    icon: QrCode,
    featured: false,
  },
];

export default function AboutPage() {
  usePageSeo('/about');
  const [guideCount, setGuideCount] = useState<number>(CAREER_GUIDES.length);

  useEffect(() => {
    window.scrollTo(0, 0);
    let cancelled = false;
    void fetchPublicCareerGuides().then((items) => {
      if (!cancelled) {
        setGuideCount(items.length);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#f8fafc] py-10 sm:py-14 px-4 sm:px-6 lg:px-8 text-zinc-900">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Breadcrumb + Header Utama */}
        <section className="bg-white rounded-3xl border border-zinc-200/90 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.18)] p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-500"
            >
              <Link to="/" className="hover:text-blue-600 transition-colors">
                Beranda
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-zinc-900 font-semibold">Tentang Kami</span>
            </nav>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-4">
              <span className="inline-block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full">
                Profil Platform &amp; Redaksi
              </span>
              <h1 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight leading-[1.15] text-balance">
                Tentang FreeBuild CV
              </h1>
              <p className="text-base text-zinc-600 leading-relaxed max-w-[65ch]">
                <strong>FreeBuild CV</strong> (<code className="text-sm bg-zinc-100 px-1.5 py-0.5 rounded">www.freebuildcv.tech</code>) adalah platform pembuat dokumen karier gratis di Indonesia untuk membantu mahasiswa, <em>fresh graduate</em>, dan profesional muda menyusun CV ramah ATS, portofolio digital, serta kartu nama QR tanpa paywall maupun watermark.
              </p>
              <p className="text-base text-zinc-600 leading-relaxed max-w-[65ch]">
                Banyak pelamar kerja menghadapi kendala format CV yang sulit dibaca sistem perekrutan otomatis (ATS) atau baru mengetahui hasil ekspornya berbayar setelah selesai mengisi data. Platform ini dirancang agar proses penyusunan hingga unduh PDF A4 langsung berjalan di browser: tamu mendapat kuota <strong>6 unduhan per hari</strong>, sedangkan akun terdaftar gratis memperoleh <strong>12 unduhan per hari</strong> yang direset otomatis setiap pukul 00:00 WIB.
              </p>
            </div>

            {/* Panel Ringkasan Operasional */}
            <aside className="lg:col-span-4 rounded-2xl bg-slate-50 border border-zinc-200/80 p-5 space-y-4">
              <div>
                <p className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Perusahaan Pengelola
                </p>
                <p className="font-home-display text-lg font-bold text-zinc-900 mt-1">
                  {COMPANY_NAME}
                </p>
                <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
                  Dikembangkan dan dikelola bersama oleh tim {COMPANY_NAME} di Indonesia.
                </p>
              </div>

              <div className="pt-3 border-t border-zinc-200/80 space-y-2 text-xs text-zinc-600">
                <div className="flex items-center justify-between gap-2">
                  <span>Email Dukungan</span>
                  <a
                    href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                    className="font-semibold text-blue-600 hover:underline truncate"
                  >
                    {OFFICIAL_CONTACT_EMAIL}
                  </a>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Panduan Terbit</span>
                  <span className="font-semibold text-zinc-900">{guideCount} Panduan</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Jam Layanan</span>
                  <span className="font-semibold text-zinc-900">Sen–Jum, 09–17 WIB</span>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Hubungi {COMPANY_NAME}</span>
                </Link>
                <Link
                  to="/panduan"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 text-xs font-semibold transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Baca Panduan Karier</span>
                </Link>
              </div>
            </aside>
          </div>
        </section>

        {/* Ekosistem Produk (Asymmetric Grid) */}
        <section className="bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-10">
          <div className="max-w-2xl mb-6">
            <span className="font-home-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Cakupan Layanan Aktif
            </span>
            <h2 className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight mt-1">
              Alat Bantu Karier &amp; Identitas Profesional dalam Satu Platform
            </h2>
            <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
              Seluruh editor dapat dicoba langsung dari peramban tanpa instalasi perangkat lunak tambahan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            {PLATFORM_TOOLS.map((tool, index) => {
              const Icon = tool.icon;
              const colSpan = index === 0 ? 'md:col-span-6 lg:col-span-3' : index === 1 ? 'md:col-span-6 lg:col-span-3' : 'md:col-span-2';
              return (
                <div
                  key={tool.to}
                  className={`${colSpan} rounded-2xl border p-5 flex flex-col justify-between transition-colors ${
                    tool.featured
                      ? 'bg-blue-50/55 border-blue-200/80'
                      : 'bg-slate-50/80 border-zinc-200/80'
                  }`}
                >
                  <div>
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                        tool.featured
                          ? 'bg-blue-600 text-white'
                          : 'bg-white border border-zinc-200 text-blue-600'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-home-display text-base font-bold text-zinc-900">
                      {tool.title}
                    </h3>
                    <p className="text-sm text-zinc-600 mt-1.5 leading-relaxed">
                      {tool.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-zinc-200/60">
                    <Link
                      to={tool.to}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      <span>{tool.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Standar Editorial + Transparansi Privasi & AdSense */}
        <section
          id="editorial"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        >
          <article className="lg:col-span-6 bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 mb-3">
                <BookOpen className="w-4 h-4" />
                <span>Standar Editorial Panduan Karier</span>
              </div>
              <h2 className="font-home-display text-xl sm:text-2xl font-bold text-zinc-950 mb-3">
                Bagaimana Panduan Edukasi Kami Disusun
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                Selain alat penyusunan dokumen, halaman{' '}
                <Link to="/panduan" className="text-blue-600 font-semibold hover:underline">
                  Panduan Karier
                </Link>{' '}
                menyediakan {guideCount} panduan praktis yang disusun oleh <strong>Tim Redaksi FreeBuild CV</strong> untuk menjawab kendala umum pelamar di Indonesia.
              </p>
              <ul className="space-y-2.5 text-sm text-zinc-600">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>Berbasis praktik teknis parser PDF ATS (urutan teks linear, kontras, dan struktur bagian baku) serta etika rekrutmen umum.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>Setiap panduan mencantumkan tanggal terbit, tanggal pembaruan, daftar isi terstruktur, dan tanya jawab ringkas.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>Terbuka terhadap koreksi dan pembaruan dari pembaca maupun praktisi HRD melalui halaman kontak resmi.</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap gap-3">
              <Link
                to="/panduan"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors"
              >
                <span>Jelajahi Semua Panduan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>

          <article className="lg:col-span-6 bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700 mb-3">
                <ShieldCheck className="w-4 h-4" />
                <span>Privasi, Keamanan &amp; Transparansi Iklan</span>
              </div>
              <h2 className="font-home-display text-xl sm:text-2xl font-bold text-zinc-950 mb-3">
                Komitmen Perlindungan Data &amp; Pendanaan Layanan
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed mb-4">
                Kami menjaga kejelasan pengelolaan data pengguna dan sumber pendanaan agar seluruh alat inti FreeBuild CV tetap dapat dipakai gratis tanpa watermark.
              </p>
              <ul className="space-y-2.5 text-sm text-zinc-600">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Pengguna tamu memproses draf CV sepenuhnya di penyimpanan lokal browser perangkat masing-masing.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Pengguna akun terdaftar dilindungi enkripsi database Supabase beserta kebijakan Row Level Security (RLS) agar riwayat CV dan QR hanya dapat diakses pemiliknya.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Biaya server dan domain didukung donasi sukarela serta penayangan iklan Google AdSense dengan kontrol persetujuan cookie yang jelas.</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap gap-3 text-xs font-semibold">
              <Link to="/privacy" className="text-blue-600 hover:underline">
                Kebijakan Privasi
              </Link>
              <span className="text-zinc-300" aria-hidden="true">/</span>
              <Link to="/cookies" className="text-blue-600 hover:underline">
                Kebijakan Cookie
              </Link>
              <span className="text-zinc-300" aria-hidden="true">/</span>
              <Link to="/terms" className="text-blue-600 hover:underline">
                Syarat &amp; Ketentuan
              </Link>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
