import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Heart,
  Mail,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { CAREER_GUIDES, type CareerGuide } from '../data/careerGuides';
import { fetchPublicCareerGuides } from '../lib/guideService';
import { fetchAllPublicGuideStats, type GuidePublicStats } from '../lib/engagementService';
import GuideCardStack from '../components/guides/GuideCardStack';
import { getGuideCategoryTheme } from '../components/guides/guideCategoryThemes';
import AdSenseBanner from '../components/ads/AdSenseBanner';
import { usePageSeo } from '../hooks/usePageSeo';

const GUIDES_PER_PAGE = 6;
type GuideSortMode = 'latest' | 'most_viewed' | 'most_shared';

const CATEGORY_PILL_SPRING = {
  layout: {
    type: 'spring' as const,
    stiffness: 400,
    damping: 26,
    mass: 0.8,
  },
};

export default function CareerGuidesIndexPage() {
  const prefersReducedMotion = useReducedMotion();
  const [guides, setGuides] = useState<CareerGuide[]>(CAREER_GUIDES);
  const [statsMap, setStatsMap] = useState<Record<string, GuidePublicStats>>({});
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | CareerGuide['category']>('Semua');
  const [sortMode, setSortMode] = useState<GuideSortMode>('latest');
  const [query, setQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  usePageSeo('/panduan');

  useEffect(() => {
    window.scrollTo(0, 0);
    let cancelled = false;
    void fetchPublicCareerGuides().then((liveGuides) => {
      if (!cancelled) {
        setGuides(liveGuides);
      }
    });
    void fetchAllPublicGuideStats().then((stats) => {
      if (!cancelled) {
        setStatsMap(stats);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const dynamicCats = Array.from(new Set(guides.map((g) => g.category).filter(Boolean)));
    return ['Semua', ...dynamicCats];
  }, [guides]);

  const popularGuides = useMemo(() => {
    const scored = [...guides].map((g) => {
      const s = statsMap[g.slug];
      const views = s?.human_views ?? 0;
      const shares = s?.shares ?? 0;
      return { guide: g, views, shares, score: views + shares * 3 };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3);
  }, [guides, statsMap]);

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = guides.filter((item) => {
      const matchCat = selectedCategory === 'Semua' || item.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'most_viewed') {
      return [...list].sort(
        (a, b) => (statsMap[b.slug]?.human_views ?? 0) - (statsMap[a.slug]?.human_views ?? 0)
      );
    }
    if (sortMode === 'most_shared') {
      return [...list].sort(
        (a, b) => (statsMap[b.slug]?.shares ?? 0) - (statsMap[a.slug]?.shares ?? 0)
      );
    }
    return list;
  }, [guides, selectedCategory, query, sortMode, statsMap]);

  const showFeaturedBanner =
    currentPage === 1 && selectedCategory === 'Semua' && !query.trim() && sortMode === 'latest';
  const featuredGuide = showFeaturedBanner ? filteredGuides[0] : undefined;
  const listForPagination = showFeaturedBanner ? filteredGuides.slice(1) : filteredGuides;
  const totalPages = Math.max(1, Math.ceil(listForPagination.length / GUIDES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedGuides = useMemo(() => {
    const start = (safePage - 1) * GUIDES_PER_PAGE;
    return listForPagination.slice(start, start + GUIDES_PER_PAGE);
  }, [listForPagination, safePage]);
  const featuredTheme = featuredGuide ? getGuideCategoryTheme(featuredGuide.category) : null;

  return (
    <div className="min-h-screen bg-[#F4F7FE] font-['Plus_Jakarta_Sans','DM_Sans',sans-serif] text-[#1B2559]">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 sm:pt-12 pb-20">
        {/* Header Editorial & Filter */}
        <section className="mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E9EDF7] text-[#4318FF] text-xs font-bold tracking-wide uppercase mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan Karier &amp; Penyusunan Dokumen</span>
          </div>

          <h1 className="text-3xl sm:text-[38px] font-extrabold text-[#1B2559] tracking-tight leading-[1.18] max-w-4xl">
            Panduan Menulis CV ATS, Portofolio, dan Karier
          </h1>

          <p className="mt-3 text-sm sm:text-base text-[#707EAE] font-medium max-w-3xl leading-relaxed">
            Kumpulan panduan praktis untuk mahasiswa, fresh graduate, dan profesional agar dokumen lamaran lebih siap melewati penyaringan sistem ATS dan memikat HRD.
          </p>

          {/* Segmented Category Filter Pills + Search Pill */}
          <div className="mt-8 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <LayoutGroup id="panduan-category-filter">
              <div className="bg-white rounded-2xl lg:rounded-full p-1.5 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] flex items-center lg:flex-wrap gap-1 overflow-x-auto lg:overflow-visible self-start max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {categories.map((category) => {
                  const active = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(category);
                        setCurrentPage(1);
                      }}
                      className={`relative px-3.5 py-2 rounded-full text-xs sm:text-[13px] font-bold whitespace-nowrap cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 ${
                        active ? 'text-white' : 'text-[#707EAE] hover:text-[#4318FF]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="panduanActiveCategoryPill"
                          transition={
                            prefersReducedMotion ? { duration: 0.12 } : CATEGORY_PILL_SPRING
                          }
                          style={{ borderRadius: 9999 }}
                          className="absolute inset-0 z-0 rounded-full bg-[#4318FF] shadow-[0_6px_16px_rgba(67,24,255,0.25)] pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{category}</span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            <label className="relative w-full lg:w-72 shrink-0 block">
              <Search className="w-4 h-4 text-[#707EAE] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari topik panduan..."
                className="w-full pl-11 pr-5 py-2.5 bg-white text-xs sm:text-sm font-medium text-[#1B2559] placeholder-[#A3AED0] rounded-full shadow-[0px_18px_40px_rgba(112,144,176,0.12)] border-0 focus:ring-2 focus:ring-[#4318FF] focus:outline-none transition-all"
              />
            </label>
          </div>

          {/* Sort / Filter Populer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#707EAE]">Urutkan:</span>
              {[
                { id: 'latest' as const, label: 'Terbaru' },
                { id: 'most_viewed' as const, label: 'Paling Banyak Dilihat' },
                { id: 'most_shared' as const, label: 'Paling Banyak Dibagikan' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSortMode(opt.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    sortMode === opt.id
                      ? 'bg-[#1B2559] text-white'
                      : 'bg-white text-[#707EAE] hover:text-[#4318FF] border border-[#E9EDF7]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-[#707EAE]">
              Menampilkan {filteredGuides.length} panduan
            </span>
          </div>
        </section>

        {/* Daftar Artikel */}
        {filteredGuides.length === 0 ? (
          <div className="bg-white rounded-[20px] p-12 text-center shadow-[0px_18px_40px_rgba(112,144,176,0.12)]">
            <p className="text-[#707EAE] text-sm sm:text-base font-medium">
              Belum ada panduan yang sesuai dengan kata kunci pencarian Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Semua');
                setQuery('');
              }}
              className="mt-5 px-6 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#4318FF] hover:bg-[#3311DB] rounded-full shadow-[0_10px_20px_rgba(67,24,255,0.22)] transition-all cursor-pointer"
            >
              Tampilkan Semua Panduan
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Featured Hero Card */}
            {featuredGuide && featuredTheme && (
              <Link
                to={`/panduan/${featuredGuide.slug}`}
                className="block bg-white rounded-[20px] p-7 sm:p-9 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] hover:shadow-[0px_22px_45px_rgba(67,24,255,0.15)] border border-white transition-all duration-300 relative overflow-hidden group"
              >
                <div
                  className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-gradient-to-br from-[#F4F7FE] to-[#E9EDF7] opacity-75 pointer-events-none group-hover:scale-110 transition-transform duration-500"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
                  <div className={`${featuredGuide.coverImageUrl ? 'lg:col-span-7' : 'lg:col-span-8'} flex flex-col items-start`}>
                    <div className="flex flex-wrap items-center gap-3 mb-4">
                      <span
                        className={`px-3.5 py-1 rounded-full text-xs font-bold ${featuredTheme.badgeBgClass} ${featuredTheme.badgeTextClass}`}
                      >
                        {featuredGuide.category}
                      </span>
                      {featuredGuide.badge && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#F4F7FE] text-[#4318FF]">
                          {featuredGuide.badge}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3AED0]">
                        <Clock className="w-3.5 h-3.5 text-[#707EAE]" />
                        {featuredGuide.readMinutes} menit baca
                      </span>
                      <span className="text-[#A3AED0] text-xs" aria-hidden="true">
                        •
                      </span>
                      <span className="text-xs font-medium text-[#A3AED0]">
                        Diperbarui {featuredGuide.updatedAt}
                      </span>
                    </div>

                    <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#1B2559] tracking-tight leading-snug mb-3 group-hover:text-[#4318FF] transition-colors">
                      {featuredGuide.title}
                    </h2>

                    <p className="text-sm sm:text-[15px] text-[#707EAE] leading-relaxed mb-6 max-w-3xl">
                      {featuredGuide.subtitle}
                    </p>

                    <span className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#4318FF] text-white text-xs sm:text-[13px] font-bold tracking-wide shadow-[0_10px_22px_rgba(67,24,255,0.25)] group-hover:bg-[#3311DB] group-hover:gap-3.5 transition-all duration-200">
                      <span>Baca panduan lengkap</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Cover Image 16:10 atau Dekorasi Horizon Fallback */}
                  {featuredGuide.coverImageUrl ? (
                    <div className="lg:col-span-5">
                      <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#E9EDF7] bg-[#F4F7FE] shadow-md">
                        <img
                          src={featuredGuide.coverImageUrl}
                          alt={featuredGuide.coverImageAlt || featuredGuide.title}
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="lg:col-span-4 hidden sm:flex items-center justify-center lg:justify-end">
                      <div className="relative w-52 h-52 md:w-56 md:h-56 bg-gradient-to-tr from-[#F4F7FE] to-[#E9EDF7] rounded-3xl p-6 flex flex-col justify-between shadow-inner border border-white group-hover:-translate-y-1 transition-transform duration-300">
                        <div className="flex items-center justify-between">
                          <div className="w-10 h-10 rounded-2xl bg-[#4318FF] flex items-center justify-center text-white shadow-md shadow-[#4318FF]/30">
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-white text-[#018A58] shadow-xs">
                            {featuredGuide.sections.length || 5} Bagian
                          </span>
                        </div>

                        <div className="space-y-2 my-auto">
                          <div className="h-2.5 bg-[#4318FF]/80 rounded-full w-4/5" />
                          <div className="h-2 bg-[#A3AED0]/40 rounded-full w-full" />
                          <div className="h-2 bg-[#A3AED0]/30 rounded-full w-3/4" />
                          <div className="h-2 bg-[#A3AED0]/30 rounded-full w-5/6" />
                        </div>

                        <div className="flex items-center gap-2 bg-white/85 backdrop-blur-xs rounded-xl px-3 py-1.5 border border-white">
                          <span className="w-2 h-2 rounded-full bg-[#01B574] shrink-0" />
                          <span className="text-[11px] font-bold text-[#1B2559] truncate">
                            Struktur Standar ATS
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </Link>
            )}

            {/* Section Khusus: Paling Banyak Dilihat & Dibagikan */}
            {showFeaturedBanner && popularGuides.length > 0 && (
              <section className="bg-white rounded-[20px] p-6 sm:p-7 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] border border-white">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#4318FF]">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <span>Paling Banyak Dilihat &amp; Dibagikan</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#707EAE]">
                    Berdasarkan pembaca terverifikasi
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {popularGuides.map(({ guide: pg, views, shares }, idx) => {
                    const likes = statsMap[pg.slug]?.likes_count ?? 0;
                    return (
                      <Link
                        key={pg.slug}
                        to={`/panduan/${pg.slug}`}
                        className="rounded-2xl bg-[#F8FAFC] hover:bg-[#F4F7FE] border border-[#E9EDF7] p-4 transition-colors flex flex-col justify-between gap-3 group"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#4318FF]/10 text-[#4318FF]">
                              #{idx + 1} Populer
                            </span>
                            <span className="text-[11px] font-semibold text-[#707EAE]">
                              {pg.category}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-[#1B2559] group-hover:text-[#4318FF] transition-colors line-clamp-2 leading-snug">
                            {pg.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-semibold text-[#707EAE]">
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3.5 h-3.5" />
                            {views}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Share2 className="w-3.5 h-3.5" />
                            {shares}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5" />
                            {likes}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Grid Artikel dengan Stack Card Interaktif + Pagination */}
            {paginatedGuides.length > 0 && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paginatedGuides.map((guide) => (
                    <GuideCardStack key={guide.slug} guide={guide} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Navigasi halaman panduan"
                    className="flex flex-wrap items-center justify-center gap-2 pt-4"
                  >
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setCurrentPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 240, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B2559] hover:border-[#4318FF] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Sebelumnya</span>
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => {
                          setCurrentPage(pageNum);
                          window.scrollTo({ top: 240, behavior: 'smooth' });
                        }}
                        className={`w-9 h-9 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          safePage === pageNum
                            ? 'bg-[#4318FF] text-white shadow-[0_6px_16px_rgba(67,24,255,0.25)]'
                            : 'bg-white border border-[#E2E8F0] text-[#707EAE] hover:text-[#4318FF]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 240, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#1B2559] hover:border-[#4318FF] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        )}

        {/* Standar Editorial & Transparansi (E-E-A-T) */}
        <AdSenseBanner placement="panduan_index" className="mt-10" />

        <section className="mt-10 bg-white rounded-[20px] p-6 sm:p-8 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4318FF]">
              <ShieldCheck className="w-4 h-4" />
              <span>Standar Editorial FreeBuild CV</span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1B2559]">
              Bagaimana panduan karier ini disusun dan diperbarui?
            </h2>
            <p className="text-sm text-[#707EAE] leading-relaxed">
              Setiap panduan ditulis dan ditinjau ulang berdasarkan praktik penyaringan ATS (stream teks PDF linear), standar struktur CV satu kolom, serta masukan pengguna nyata di Indonesia.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/about"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#1B2559] text-xs font-bold transition-colors"
            >
              <span>Tentang Redaksi</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#4318FF]" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#E9EDF7] hover:border-[#4318FF]/40 text-[#4318FF] text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Usulkan Topik / Koreksi</span>
            </Link>
          </div>
        </section>

        {/* Bottom Horizon Gradient Banner CTA */}
        <section className="mt-14">
          <div
            className="relative overflow-hidden rounded-[24px] p-8 md:p-10 shadow-[0px_22px_45px_rgba(67,24,255,0.2)]"
            style={{ background: 'linear-gradient(135deg, #4318FF 0%, #7551FF 100%)' }}
          >
            <div
              className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-white/10 blur-xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute -left-16 -bottom-16 w-72 h-72 rounded-full bg-[#3311DB]/30 blur-2xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute right-1/4 top-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-white/15 pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute right-1/3 top-1/2 -translate-y-1/2 w-60 h-60 rounded-full border border-white/10 pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-bold mb-3 border border-white/20">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Siap Praktik Langsung?</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-snug mb-2.5">
                  Terapkan panduan di atas langsung ke CV &amp; Portofolio Anda
                </h2>
                <p className="text-white/85 text-xs md:text-sm font-medium leading-relaxed">
                  Gratis tanpa watermark dengan kuota harian 6 unduhan untuk tamu dan 12 unduhan per hari untuk akun terdaftar (reset otomatis pukul 00:00 WIB).
                </p>
              </div>

              <div className="flex items-center gap-6 shrink-0 w-full lg:w-auto justify-between lg:justify-end">
                <div
                  className="hidden md:flex backdrop-blur-md bg-white/12 border border-white/25 rounded-[18px] p-4 shadow-2xl w-[210px] -rotate-2 shrink-0 flex-col"
                  aria-hidden="true"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-md text-[#4318FF]">
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <span className="bg-[#01B574]/25 text-[#A7F3D0] text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#01B574]/30">
                      SIAP UNDUH
                    </span>
                  </div>
                  <div className="space-y-2 mb-3.5">
                    <div className="h-2.5 w-[68%] rounded-full bg-white/90" />
                    <div className="h-2 w-full rounded-full bg-white/30" />
                    <div className="h-2 w-[82%] rounded-full bg-white/30" />
                  </div>
                  <div className="bg-white/15 border border-white/20 rounded-full px-2.5 py-1 flex items-center gap-1.5 w-fit">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#01B574]" />
                    <span className="text-[11px] font-semibold text-white tracking-wide">
                      ATS &amp; PDF Ready
                    </span>
                  </div>
                </div>

                <Link
                  to="/builder"
                  className="inline-flex items-center justify-center gap-2.5 w-full lg:w-auto px-8 py-4 rounded-full bg-white text-[#4318FF] text-sm font-extrabold shadow-lg hover:shadow-xl hover:bg-[#F4F7FE] hover:gap-3.5 transition-all duration-200 whitespace-nowrap"
                >
                  <span>Buka CV Builder</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
