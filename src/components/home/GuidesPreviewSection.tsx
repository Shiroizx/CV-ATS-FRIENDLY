import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { CAREER_GUIDES, type CareerGuide } from '../../data/careerGuides';
import { fetchPublicCareerGuides } from '../../lib/guideService';

interface GuidesPreviewSectionProps {
  onLayoutChange?: () => void;
}

/**
 * Seksi pratinjau panduan karier di halaman utama untuk mengarahkan pengunjung ke panduan edukasi CV & portofolio.
 */
export default function GuidesPreviewSection({ onLayoutChange }: GuidesPreviewSectionProps) {
  const [guides, setGuides] = useState<CareerGuide[]>(CAREER_GUIDES);

  useEffect(() => {
    let cancelled = false;
    void fetchPublicCareerGuides().then((liveGuides) => {
      if (cancelled) return;
      setGuides(liveGuides);
      if (onLayoutChange) {
        window.requestAnimationFrame(onLayoutChange);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [onLayoutChange]);

  const featured = guides.slice(0, 3);
  if (featured.length === 0) {
    return null;
  }

  return (
    <section
      id="guides"
      className="relative py-20 sm:py-24 bg-[#f8fafc] border-t border-zinc-200/70"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-semibold mb-3">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Panduan Karier &amp; ATS</span>
            </div>
            <h2 className="font-home-display text-2xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight">
              Pelajari cara membuat CV yang lolos seleksi
            </h2>
            <p className="text-zinc-600 text-sm sm:text-base mt-2 max-w-[54ch] leading-relaxed">
              Panduan praktis seputar struktur CV ATS, penulisan action verbs, hingga penyusunan portofolio tanpa pengalaman kerja.
            </p>
          </div>

          <Link
            to="/panduan"
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200/90 text-sm font-semibold text-zinc-800 transition-colors self-start sm:self-auto"
          >
            <span>Semua Panduan ({guides.length})</span>
            <ArrowRight className="w-4 h-4 text-blue-600" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featured.map((guide) => (
            <Link
              key={guide.slug}
              to={`/panduan/${guide.slug}`}
              className="group flex flex-col justify-between bg-white rounded-2xl border border-zinc-200/90 p-5 sm:p-6 hover:border-blue-200 hover:shadow-[0_14px_34px_-18px_rgba(37,99,235,0.28)] transition-all"
            >
              <div>
                {guide.coverImageUrl && (
                  <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-zinc-100 border border-zinc-100 mb-4">
                    <img
                      src={guide.coverImageUrl}
                      alt={guide.coverImageAlt || guide.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-3">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-100">
                    {guide.category}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {guide.readMinutes} menit
                  </span>
                </div>
                <h3 className="font-home-display text-lg font-bold text-zinc-900 group-hover:text-blue-700 transition-colors leading-snug">
                  {guide.title}
                </h3>
                <p className="mt-2.5 text-sm text-zinc-600 leading-relaxed line-clamp-3">
                  {guide.subtitle || guide.metaDescription}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs font-semibold text-blue-600">
                <span>Baca panduan</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
