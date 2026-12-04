import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { CAREER_GUIDES, getCareerGuideBySlug } from '../data/careerGuides';
import ExpandableTipsCard from '../components/guides/ExpandableTipsCard';
import GuideCardStack from '../components/guides/GuideCardStack';
import { GUIDE_CATEGORY_THEMES } from '../components/guides/guideCategoryThemes';
import { usePageSeo } from '../hooks/usePageSeo';

export default function CareerGuideDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const guide = slug ? getCareerGuideBySlug(slug) : undefined;
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');

  const activeSectionId =
    guide && guide.sections.some((section) => section.id === selectedSectionId)
      ? selectedSectionId
      : (guide?.sections[0]?.id ?? '');

  usePageSeo(
    guide ? `/panduan/${guide.slug}` : '/panduan/not-found',
    undefined,
    guide?.slug ?? slug ?? ''
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [guide]);

  useEffect(() => {
    if (!guide || guide.sections.length === 0) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = guide.sections
      .map((section) => document.getElementById(section.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setSelectedSectionId(visible[0].target.id);
        }
      },
      { rootMargin: '-20% 0px -65% 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [guide]);

  if (!guide) {
    return (
      <div className="min-h-screen bg-[#F4F7FE] font-['Plus_Jakarta_Sans','DM_Sans',sans-serif] py-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-[24px] p-8 text-center shadow-[0px_18px_40px_rgba(112,144,176,0.12)]">
          <div className="w-14 h-14 rounded-2xl bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1B2559]">
            Artikel Panduan Tidak Ditemukan
          </h1>
          <p className="text-sm text-[#707EAE] mt-2 mb-6 leading-relaxed">
            Tautan artikel yang Anda buka mungkin telah berpindah atau tidak tersedia.
          </p>
          <Link
            to="/panduan"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4318FF] hover:bg-[#3311DB] text-white text-sm font-bold shadow-[0_10px_20px_rgba(67,24,255,0.22)] transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Semua Panduan
          </Link>
        </div>
      </div>
    );
  }

  const categoryTheme = GUIDE_CATEGORY_THEMES[guide.category];
  const relatedGuides = CAREER_GUIDES.filter((item) => item.slug !== guide.slug).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F4F7FE] font-['Plus_Jakarta_Sans','DM_Sans',sans-serif] text-[#1B2559] pb-20">
      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        {/* Hero Header Card */}
        <section className="w-full bg-white rounded-[24px] p-6 sm:p-9 md:p-10 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[#A3AED0] min-w-0"
            >
              <Link to="/" className="hover:text-[#4318FF] transition-colors shrink-0">
                Beranda
              </Link>
              <span aria-hidden="true">/</span>
              <Link to="/panduan" className="hover:text-[#4318FF] transition-colors shrink-0">
                Panduan Karier
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[#2B3674] font-semibold truncate">{guide.category}</span>
            </nav>

            <Link
              to="/panduan"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#4318FF] text-xs font-bold transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Panduan</span>
            </Link>
          </div>

          <div className="mb-4">
            <span
              className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${categoryTheme.badgeBgClass} ${categoryTheme.badgeTextClass}`}
            >
              {guide.category}
            </span>
          </div>

          <div className="max-w-4xl mb-6">
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1B2559] leading-[1.22] tracking-tight mb-3.5">
              {guide.title}
            </h1>
            <p className="text-sm sm:text-base text-[#707EAE] leading-relaxed">
              {guide.subtitle}
            </p>
          </div>

          <div className="h-px w-full bg-[#F4F7FE] mb-5" />

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-[#707EAE]">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-full bg-[#F4F7FE] text-[#4318FF] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </span>
              <span className="font-bold text-[#1B2559]">{guide.author}</span>
            </div>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#A3AED0]" />
              {guide.readMinutes} menit baca
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#A3AED0]" />
              Diperbarui <time dateTime={guide.updatedAt}>{guide.updatedAt}</time>
            </span>
          </div>
        </section>

        {/* 2-Column Asymmetric Reading Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sticky Sidebar */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-6 w-full">
            {/* TOC Card */}
            <div className="bg-white rounded-[20px] p-6 shadow-[0px_18px_40px_rgba(112,144,176,0.12)]">
              <p className="uppercase tracking-wider text-xs font-bold text-[#A3AED0] mb-4">
                Ringkasan Isi Panduan
              </p>
              <nav aria-label="Daftar isi panduan" className="flex flex-col gap-1.5">
                {guide.sections.map((section, idx) => {
                  const isActive = activeSectionId === section.id;
                  return (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      onClick={() => setSelectedSectionId(section.id)}
                      className={`px-3.5 py-2.5 rounded-xl flex items-center gap-2 text-sm transition-all ${
                        isActive
                          ? 'bg-[#F4F7FE] text-[#4318FF] font-bold border-l-4 border-[#4318FF]'
                          : 'text-[#707EAE] font-medium hover:bg-[#F4F7FE] hover:text-[#1B2559]'
                      }`}
                    >
                      <span className="truncate">
                        {idx + 1}. {section.heading}
                      </span>
                    </a>
                  );
                })}
              </nav>
            </div>

            {/* Mini Quick-Start CTA Card */}
            <div className="bg-white rounded-[20px] p-6 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] flex flex-col">
              <div className="w-10 h-10 rounded-full bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center mb-3 shadow-2xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-[18px] text-[#1B2559] mb-1.5">
                Coba Langsung Sekarang
              </h2>
              <p className="text-sm text-[#707EAE] mb-5 leading-relaxed">
                Praktikkan poin-poin dalam panduan ini langsung menggunakan editor gratis kami.
              </p>
              <Link
                to={guide.ctaPath}
                className="bg-[#4318FF] hover:bg-[#3311DB] text-white font-bold py-3 px-5 rounded-full shadow-[0px_10px_20px_rgba(67,24,255,0.25)] flex items-center justify-center gap-2 w-full transition-all text-sm text-center"
              >
                <span>{guide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
            </div>
          </aside>

          {/* Right Main Reading Article */}
          <article className="lg:col-span-8 bg-white rounded-[24px] p-6 sm:p-9 md:p-10 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] flex flex-col w-full">
            {guide.sections.map((section, idx) => (
              <div key={section.id}>
                <section id={section.id} className="scroll-mt-24 flex flex-col">
                  <h2 className="font-bold text-xl sm:text-[22px] text-[#1B2559] mb-4 leading-snug">
                    {section.heading}
                  </h2>

                  <div className="space-y-4 text-[#2B3674] text-[15px] sm:text-base leading-[1.8]">
                    {section.paragraphs.map((paragraph, pIndex) => (
                      <p key={pIndex}>{paragraph}</p>
                    ))}
                  </div>

                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="mt-4 flex flex-col gap-3">
                      {section.bullets.map((bullet, bIndex) => (
                        <li key={bIndex} className="flex items-start gap-3.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#4318FF] shrink-0 mt-2"
                            aria-hidden="true"
                          />
                          <p className="text-[#2B3674] text-[15px] sm:text-base leading-relaxed">
                            {bullet}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {section.tip && <ExpandableTipsCard key={`${guide.slug}-${section.id}`} tip={section.tip} />}
                </section>

                {idx < guide.sections.length - 1 && (
                  <div className="border-t border-[#F4F7FE] my-8" aria-hidden="true" />
                )}
              </div>
            ))}

            {guide.faqs && guide.faqs.length > 0 && (
              <section
                id="pertanyaan-terkait"
                className="mt-10 pt-8 border-t border-[#F4F7FE] scroll-mt-24"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4318FF] mb-2">
                  <HelpCircle className="w-4 h-4" />
                  <span>Pertanyaan Terkait</span>
                </div>
                <h2 className="font-bold text-xl sm:text-[22px] text-[#1B2559] mb-4">
                  Tanya Jawab Seputar Topik Ini
                </h2>
                <div className="space-y-3.5">
                  {guide.faqs.map((faq) => (
                    <div
                      key={faq.q}
                      className="rounded-2xl bg-[#F4F7FE]/70 border border-[#E9EDF7] p-4 sm:p-5"
                    >
                      <h3 className="font-bold text-sm sm:text-base text-[#1B2559] mb-1.5">
                        {faq.q}
                      </h3>
                      <p className="text-sm text-[#2B3674] leading-relaxed">
                        {faq.a}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Editorial Author & E-E-A-T Attribution */}
            <aside className="mt-8 rounded-2xl border border-[#E9EDF7] bg-[#F8FAFC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B2559]">
                  <ShieldCheck className="w-4 h-4 text-[#01B574]" />
                  <span>Disusun oleh {guide.author}</span>
                </div>
                <p className="text-xs text-[#707EAE] leading-relaxed">
                  Diterbitkan <time dateTime={guide.publishedAt}>{guide.publishedAt}</time> dan ditinjau ulang <time dateTime={guide.updatedAt}>{guide.updatedAt}</time>. Menemukan poin yang perlu diperbarui?{' '}
                  <Link to="/contact" className="text-[#4318FF] font-semibold hover:underline">
                    Kirim masukan ke redaksi
                  </Link>
                  {' '}atau baca{' '}
                  <Link to="/about" className="text-[#4318FF] font-semibold hover:underline">
                    standar editorial kami
                  </Link>.
                </p>
              </div>
            </aside>

            {/* Bottom Context CTA Banner Inside Article */}
            <div
              className="mt-10 relative overflow-hidden rounded-[20px] p-7 sm:p-8 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0px_18px_40px_rgba(67,24,255,0.28)]"
              style={{ background: 'linear-gradient(135deg, #4318FF 0%, #7551FF 100%)' }}
            >
              <div
                className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-white/10 pointer-events-none blur-xs"
                aria-hidden="true"
              />
              <div
                className="absolute right-24 -bottom-14 w-32 h-32 rounded-full bg-white/10 pointer-events-none"
                aria-hidden="true"
              />

              <div className="relative z-10 flex flex-col gap-1 max-w-md">
                <h3 className="font-bold text-[20px] text-white">
                  Siap menerapkan panduan ini?
                </h3>
                <p className="text-white/85 text-sm mt-1 leading-relaxed">
                  Susun dokumen Anda gratis tanpa watermark langsung di browser.
                </p>
              </div>

              <Link
                to={guide.ctaPath}
                className="relative z-10 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#4318FF] font-bold text-sm shadow-lg hover:bg-[#F4F7FE] hover:scale-[1.02] transition-all whitespace-nowrap shrink-0"
              >
                <span>{guide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>
        </div>

        {/* Panduan Karier Lainnya (3-Column Stacked Card Grid) */}
        <section className="mt-16 w-full">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#1B2559] mb-1">
                Panduan Karier Lainnya
              </h2>
              <p className="text-sm font-medium text-[#707EAE]">
                Rekomendasi artikel terpilih untuk optimasi persiapan kerja Anda
              </p>
            </div>

            <Link
              to="/panduan"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#4318FF] hover:gap-2.5 transition-all"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {relatedGuides.map((item) => (
              <GuideCardStack key={item.slug} guide={item} />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
