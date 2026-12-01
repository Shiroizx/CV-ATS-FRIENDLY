import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, Layers, QrCode, ShieldCheck } from 'lucide-react';

export default function AboutPage() {
  useEffect(() => {
    document.title = 'Tentang Kami - FreeBuild CV';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-[#f8fafc] py-12 px-4 sm:px-6 lg:px-8 text-zinc-900">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-10">
          <div className="flex items-center gap-3 mb-6">
            <Link
              to="/"
              className="p-2 hover:bg-zinc-100 rounded-full transition-colors"
              aria-label="Kembali ke beranda"
            >
              <ArrowLeft className="w-5 h-5 text-zinc-600" />
            </Link>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Tentang Platform
              </span>
              <h1 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-950">
                Tentang FreeBuild CV
              </h1>
            </div>
          </div>

          <div className="space-y-4 text-zinc-600 text-base leading-relaxed">
            <p>
              <strong>FreeBuild CV</strong> (<code className="text-sm bg-zinc-100 px-1.5 py-0.5 rounded">www.freebuildcv.tech</code>) adalah platform pembuat dokumen karier gratis yang dibangun untuk membantu mahasiswa, <em>fresh graduate</em>, dan profesional muda di Indonesia menyusun CV ramah ATS, portofolio digital, serta kartu nama QR modern tanpa hambatan biaya maupun watermark.
            </p>
            <p>
              Banyak pelamar kerja menghadapi kendala format CV yang sulit dibaca sistem perekrutan otomatis (ATS) atau terkunci paywall saat hendak mengunduh hasil akhir. FreeBuild CV hadir sebagai solusi cepat yang dapat langsung digunakan di browser—baik tanpa akun dengan kuota harian <strong>6 unduhan/hari</strong>, maupun dengan akun gratis untuk mendapatkan <strong>12 unduhan/hari</strong> (reset otomatis setiap pukul 00:00 WIB) beserta penyimpanan cloud lintas perangkat.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80">
              <FileText className="w-6 h-6 text-blue-600 mb-3" />
              <h2 className="font-home-display font-bold text-zinc-900 mb-1.5">
                CV ATS &amp; Creative
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Template satu kolom ramah parser ATS serta tata letak Creative Management untuk industri kreatif.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80">
              <Layers className="w-6 h-6 text-blue-600 mb-3" />
              <h2 className="font-home-display font-bold text-zinc-900 mb-1.5">
                Portfolio Deck
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Susun presentasi portofolio proyek dalam rasio 16:9 atau A4 dan ekspor ke format PDF maupun PPTX.
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80">
              <QrCode className="w-6 h-6 text-blue-600 mb-3" />
              <h2 className="font-home-display font-bold text-zinc-900 mb-1.5">
                QR Code &amp; vCard
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                Buat QR Code portofolio, kartu nama digital vCard, dan halaman profil bisnis yang dapat langsung dipindai HRD.
              </p>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-zinc-100 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h2 className="font-home-display text-lg font-bold text-zinc-900 flex items-center gap-2 mb-3">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                Komitmen Privasi &amp; Transparansi
              </h2>
              <ul className="space-y-2.5 text-sm text-zinc-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Pengguna tamu memproses draf CV secara lokal di browser perangkat masing-masing.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Pengguna terdaftar dilindungi enkripsi Supabase &amp; kebijakan Row Level Security (RLS).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Operasional layanan didukung oleh donasi sukarela dan penayangan iklan Google AdSense agar fitur inti tetap gratis.</span>
                </li>
              </ul>
            </div>

            <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <h2 className="font-home-display text-lg font-bold text-zinc-900 mb-2">
                  Pengelola &amp; Kontak Resmi
                </h2>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  Dikembangkan dan dikelola secara independen oleh <strong>Adlildzil</strong> bersama kontributor FreeBuild CV di Indonesia.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  <span>Hubungi Kami</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/panduan"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-sm font-semibold transition-colors"
                >
                  <span>Baca Panduan Karier</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
