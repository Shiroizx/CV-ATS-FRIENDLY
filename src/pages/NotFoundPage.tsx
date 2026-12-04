import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, FileText, Home, Mail } from 'lucide-react';
import { usePageSeo } from '../hooks/usePageSeo';

export default function NotFoundPage() {
  usePageSeo('/404-not-found');

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-[#f8fafc] flex items-center justify-center px-4 py-14 text-zinc-900">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-zinc-200/90 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.18)] p-7 sm:p-10 text-center">
        <span className="inline-block font-home-mono text-xs font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full mb-4">
          404 · Halaman Tidak Ditemukan
        </span>
        <h1 className="font-home-display text-2xl sm:text-3xl font-extrabold text-zinc-950 tracking-tight">
          Tautan yang Anda buka tidak tersedia
        </h1>
        <p className="mt-3 text-sm text-zinc-600 leading-relaxed">
          Halaman mungkin sudah dipindahkan atau alamat URL kurang tepat. Anda dapat kembali ke beranda atau langsung membuka salah satu layanan berikut:
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Kembali ke Beranda</span>
          </Link>
          <Link
            to="/builder"
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-800 text-sm font-semibold transition-colors"
          >
            <FileText className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Buat CV ATS</span>
          </Link>
          <Link
            to="/panduan"
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-800 text-sm font-semibold transition-colors"
          >
            <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Panduan Karier</span>
          </Link>
          <Link
            to="/contact"
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-800 text-sm font-semibold transition-colors"
          >
            <Mail className="w-4 h-4 text-blue-600 shrink-0" />
            <span>Kontak Pengelola</span>
          </Link>
        </div>

        <div className="mt-6 pt-5 border-t border-zinc-100">
          <Link
            to="/about"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Lihat profil FreeBuild CV</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
