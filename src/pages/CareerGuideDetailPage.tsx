import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Heart,
  HelpCircle,
  Loader2,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Type,
  UserCheck,
} from 'lucide-react';
import { CAREER_GUIDES, type CareerGuide } from '../data/careerGuides';
import { fetchPublicCareerGuides } from '../lib/guideService';
import {
  canPromptGuideEndModal,
  fetchGuideInteractions,
  markGuideEndModalPrompted,
  submitGuideComment,
  toggleGuideLike,
  trackGuideEvent,
  type GuideCommentItem,
  type GuidePublicStats,
} from '../lib/engagementService';
import { ensureHeadingIdsInHtml, extractTocFromHtml } from '../lib/guideSeoCore.js';
import { SITE_URL, buildGuideSeoMeta } from '../lib/seo';
import { sanitizeGuideHtml } from '../utils/sanitizeHtml';
import ExpandableTipsCard from '../components/guides/ExpandableTipsCard';
import GuideCardStack from '../components/guides/GuideCardStack';
import GuideFeedbackModal from '../components/guides/GuideFeedbackModal';
import { getGuideCategoryTheme } from '../components/guides/guideCategoryThemes';
import AdSenseBanner from '../components/ads/AdSenseBanner';
import { usePageSeo } from '../hooks/usePageSeo';

const READING_FONT_SCALES = [
  { label: 'Kecil', pct: '88%', bodyClass: 'text-[14px] leading-[1.75]' },
  { label: 'Normal', pct: '100%', bodyClass: 'text-[15.5px] sm:text-[16px] leading-[1.85]' },
  { label: 'Besar', pct: '115%', bodyClass: 'text-[17.5px] sm:text-[18.5px] leading-[1.85]' },
  { label: 'Ekstra Besar', pct: '128%', bodyClass: 'text-[19.5px] sm:text-[21px] leading-[1.85]' },
] as const;

export default function CareerGuideDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [guides, setGuides] = useState<CareerGuide[]>(CAREER_GUIDES);
  const [loadingLive, setLoadingLive] = useState<boolean>(
    () => !slug || !CAREER_GUIDES.some((g) => g.slug === slug)
  );
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [fontScaleIdx, setFontScaleIdx] = useState<number>(1);
  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const shareMenuRef = useRef<HTMLDivElement | null>(null);
  const endOfArticleRef = useRef<HTMLDivElement | null>(null);

  const [guideStats, setGuideStats] = useState<GuidePublicStats>({
    slug: slug || '',
    human_views: 0,
    bot_views: 0,
    shares: 0,
    cta_clicks: 0,
    likes_count: 0,
    comments_count: 0,
  });
  const [likedByMe, setLikedByMe] = useState<boolean>(false);
  const [liking, setLiking] = useState<boolean>(false);
  const [comments, setComments] = useState<GuideCommentItem[]>([]);
  const [commentAuthor, setCommentAuthor] = useState<string>('');
  const [commentInput, setCommentInput] = useState<string>('');
  const [commentSubmitting, setCommentSubmitting] = useState<boolean>(false);
  const [commentError, setCommentError] = useState<string>('');
  const [endModalOpen, setEndModalOpen] = useState<boolean>(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    let cancelled = false;
    void fetchPublicCareerGuides().then((liveGuides) => {
      if (cancelled) return;
      setGuides(liveGuides);
      setLoadingLive(false);
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const guide = useMemo(
    () => (slug ? guides.find((g) => g.slug === slug) : undefined),
    [guides, slug]
  );

  useEffect(() => {
    if (!guide?.slug) return;
    let cancelled = false;
    void trackGuideEvent({ slug: guide.slug, eventType: 'view' });
    void fetchGuideInteractions(guide.slug).then((data) => {
      if (cancelled) return;
      setGuideStats(data.stats);
      setLikedByMe(data.likedByMe);
      setComments(data.comments);
    });
    return () => {
      cancelled = true;
    };
  }, [guide?.slug]);

  useEffect(() => {
    const targetSlug = guide?.slug;
    const el = endOfArticleRef.current;
    if (!targetSlug || !el || !canPromptGuideEndModal(targetSlug)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (canPromptGuideEndModal(targetSlug)) {
            markGuideEndModalPrompted(targetSlug);
            setEndModalOpen(true);
          }
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [guide?.slug]);

  const safeContentHtml = useMemo(() => {
    if (!guide?.contentHtml || !guide.contentHtml.trim()) return '';
    return ensureHeadingIdsInHtml(sanitizeGuideHtml(guide.contentHtml));
  }, [guide]);

  const tocItems = useMemo(() => {
    if (!guide) return [];
    if (safeContentHtml) {
      return extractTocFromHtml(safeContentHtml);
    }
    return guide.sections.map((s) => ({
      id: s.id,
      text: s.heading,
      level: 2 as const,
    }));
  }, [guide, safeContentHtml]);

  const activeSectionId = tocItems.some((item) => item.id === selectedSectionId)
    ? selectedSectionId
    : (tocItems[0]?.id ?? '');

  useEffect(() => {
    if (!shareOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shareOpen]);

  const dynamicSeoOverride = useMemo(
    () => (guide ? buildGuideSeoMeta(guide) : undefined),
    [guide]
  );

  usePageSeo(
    guide ? `/panduan/${guide.slug}` : '/panduan/not-found',
    dynamicSeoOverride,
    `${guide?.slug ?? slug ?? ''}:${guide?.updatedAt ?? ''}:${guide?.title ?? ''}:${guide?.seoTitle ?? ''}:${guide?.metaDescription ?? ''}:${guide?.coverImageUrl ?? ''}:${guide?.faqs?.length ?? 0}:${guide?.contentHtml?.length ?? 0}`
  );

  useEffect(() => {
    if (tocItems.length === 0) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = tocItems
      .map((item) => document.getElementById(item.id))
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
  }, [tocItems]);

  if (loadingLive && !guide) {
    return (
      <div className="min-h-screen bg-[#F4F7FE] font-['Plus_Jakarta_Sans','DM_Sans',sans-serif] py-24 px-4 flex flex-col items-center justify-center text-[#707EAE]">
        <Loader2 className="w-8 h-8 animate-spin text-[#4318FF] mb-3" />
        <p className="text-sm font-semibold">Memuat panduan...</p>
      </div>
    );
  }

  if (!guide) {
    return (
      <div className="min-h-screen bg-[#F4F7FE] font-['Plus_Jakarta_Sans','DM_Sans',sans-serif] py-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white rounded-[24px] p-8 text-center shadow-[0px_18px_40px_rgba(112,144,176,0.12)]">
          <div className="w-14 h-14 rounded-2xl bg-[#E9EDF7] text-[#4318FF] flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1B2559]">
            Panduan Tidak Ditemukan
          </h1>
          <p className="text-sm text-[#707EAE] mt-2 mb-6 leading-relaxed">
            Tautan panduan yang Anda buka belum diterbitkan atau sudah berpindah.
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

  const categoryTheme = getGuideCategoryTheme(guide.category);
  const relatedGuides = guides.filter((item) => item.slug !== guide.slug).slice(0, 3);
  const activeFontScale = READING_FONT_SCALES[fontScaleIdx] ?? READING_FONT_SCALES[1];
  const shareUrl = `${SITE_URL}/panduan/${guide.slug}`;
  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopyShareUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      if (guide.slug) {
        void trackGuideEvent({ slug: guide.slug, eventType: 'share', ctaTarget: 'copy_link' });
        setGuideStats((prev) => ({ ...prev, shares: prev.shares + 1 }));
      }
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Abaikan jika browser memblokir clipboard
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    try {
      await navigator.share({
        title: guide.title,
        text: guide.subtitle || guide.metaDescription,
        url: shareUrl,
      });
      if (guide.slug) {
        void trackGuideEvent({ slug: guide.slug, eventType: 'share', ctaTarget: 'native_share' });
        setGuideStats((prev) => ({ ...prev, shares: prev.shares + 1 }));
      }
      setShareOpen(false);
    } catch {
      // Pengguna membatalkan dialog share
    }
  };

  const handleToggleLike = async () => {
    if (!guide?.slug || liking) return;
    setLiking(true);
    try {
      const res = await toggleGuideLike(guide.slug);
      if (res.ok) {
        setLikedByMe(res.liked);
        setGuideStats((prev) => ({ ...prev, likes_count: res.likesCount }));
      }
    } finally {
      setLiking(false);
    }
  };

  const handleInlineCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guide?.slug || commentSubmitting) return;
    const trimmed = commentInput.trim();
    if (trimmed.length < 3) {
      setCommentError('Komentar minimal 3 karakter.');
      return;
    }
    setCommentSubmitting(true);
    setCommentError('');
    try {
      const res = await submitGuideComment({
        slug: guide.slug,
        authorName: commentAuthor.trim(),
        commentText: trimmed,
      });
      if (!res.ok || !res.comment) {
        setCommentError(res.error || 'Gagal mengirim komentar.');
        return;
      }
      const newComment = res.comment;
      setComments((prev) => [newComment, ...prev]);
      setGuideStats((prev) => ({ ...prev, comments_count: prev.comments_count + 1 }));
      setCommentInput('');
    } finally {
      setCommentSubmitting(false);
    }
  };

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

          <div className="flex items-center gap-2 flex-wrap mb-4">
            <span
              className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${categoryTheme.badgeBgClass} ${categoryTheme.badgeTextClass}`}
            >
              {guide.category}
            </span>
            {guide.badge && (
              <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#F4F7FE] text-[#4318FF]">
                {guide.badge}
              </span>
            )}
          </div>

          <div className="max-w-4xl mb-6">
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1B2559] leading-[1.22] tracking-tight mb-3.5">
              {guide.title}
            </h1>
            <p className="text-sm sm:text-base text-[#707EAE] leading-relaxed">
              {guide.subtitle || guide.metaDescription}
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

          {guide.coverImageUrl && (
            <figure className="mt-7">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#E9EDF7] bg-[#F4F7FE]">
                <img
                  src={guide.coverImageUrl}
                  alt={guide.coverImageAlt || guide.title}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </div>
              {guide.coverImageCaption && (
                <figcaption className="mt-2.5 text-xs text-center text-[#707EAE] font-medium">
                  {guide.coverImageCaption}
                </figcaption>
              )}
            </figure>
          )}
        </section>

        {/* 2-Column Asymmetric Reading Workspace: Artikel di Kiri (8 col), Sidebar di Kanan (4 col) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Reading Content */}
          <article className="lg:col-span-8 bg-white rounded-[24px] p-6 sm:p-9 md:p-10 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] flex flex-col w-full">
            {/* Bar Kontrol Baca: Ukuran Teks & Share */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#F4F7FE]">
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#707EAE]">
                  <Type className="w-3.5 h-3.5 text-[#4318FF]" />
                  <span className="hidden sm:inline">Ukuran Teks</span>
                </span>
                <div className="inline-flex items-center rounded-full border border-[#E9EDF7] bg-[#F4F7FE] p-1 gap-0.5">
                  <button
                    type="button"
                    aria-label="Perkecil ukuran teks"
                    disabled={fontScaleIdx === 0}
                    onClick={() => setFontScaleIdx((idx) => Math.max(0, idx - 1))}
                    className="px-2.5 py-1 rounded-full text-xs font-extrabold text-[#1B2559] hover:bg-white disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    title="Perkecil teks"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontScaleIdx(1)}
                    className="px-2 py-1 rounded-full text-[11px] font-bold text-[#4318FF] bg-white shadow-2xs tabular-nums cursor-pointer"
                    title="Reset ukuran normal"
                  >
                    {activeFontScale.pct}
                  </button>
                  <button
                    type="button"
                    aria-label="Perbesar ukuran teks"
                    disabled={fontScaleIdx === READING_FONT_SCALES.length - 1}
                    onClick={() =>
                      setFontScaleIdx((idx) => Math.min(READING_FONT_SCALES.length - 1, idx + 1))
                    }
                    className="px-2.5 py-1 rounded-full text-xs font-extrabold text-[#1B2559] hover:bg-white disabled:opacity-35 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    title="Perbesar teks"
                  >
                    A+
                  </button>
                </div>
              </div>

              {/* Tombol Share + Popover */}
              <div className="relative flex items-center gap-2" ref={shareMenuRef}>
                <button
                  type="button"
                  onClick={() => void handleCopyShareUrl()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E9EDF7] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-xs font-bold text-[#1B2559] transition-colors cursor-pointer"
                  title="Salin tautan panduan"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#01B574]" />
                      <span className="text-[#01B574]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#4318FF]" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  aria-expanded={shareOpen}
                  aria-haspopup="menu"
                  onClick={() => setShareOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#4318FF] hover:bg-[#3311DB] text-white text-xs font-bold shadow-[0_6px_16px_rgba(67,24,255,0.22)] transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Bagikan</span>
                </button>

                {shareOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-[#E9EDF7] bg-white shadow-[0_20px_48px_-14px_rgba(15,23,42,0.22)] p-2 z-30 space-y-1"
                  >
                    <div className="px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#A3AED0]">
                      Bagikan Panduan
                    </div>
                    {supportsNativeShare && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleNativeShare()}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1B2559] hover:bg-[#F4F7FE] transition-colors text-left cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#4318FF]" />
                        <span>Bagikan Lewat Perangkat...</span>
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void handleCopyShareUrl();
                        setShareOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1B2559] hover:bg-[#F4F7FE] transition-colors text-left cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#4318FF]" />
                      <span>Salin Tautan Panduan</span>
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`${guide.title} - ${shareUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setShareOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1B2559] hover:bg-[#E6FAF5] transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#01B574]" />
                      <span>Kirim via WhatsApp</span>
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setShareOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1B2559] hover:bg-[#F4F7FE] transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#0A66C2]" />
                      <span>Bagikan ke LinkedIn</span>
                    </a>
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(guide.title)}&url=${encodeURIComponent(shareUrl)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      role="menuitem"
                      onClick={() => setShareOpen(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-[#1B2559] hover:bg-[#F4F7FE] transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5 text-zinc-800" />
                      <span>Bagikan ke X</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            {guide.executivePoints && guide.executivePoints.length > 0 && (
              <div className="mb-8 rounded-2xl border border-[#4318FF]/15 bg-[#F4F7FE]/80 p-5 sm:p-6">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#4318FF] mb-3">
                  Poin Kunci Ringkasan Eksekutif
                </div>
                <ul className="space-y-2.5">
                  {guide.executivePoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-[#1B2559] font-medium leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-[#01B574] shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {safeContentHtml ? (
              <div
                className={`text-[#2B3674] ${activeFontScale.bodyClass} space-y-4 [&_h2]:scroll-mt-24 [&_h2]:font-bold [&_h2]:text-xl [&_h2]:sm:text-[22px] [&_h2]:text-[#1B2559] [&_h2]:mt-8 [&_h2]:mb-3 [&_h2:first-child]:mt-0 [&_h3]:scroll-mt-24 [&_h3]:font-bold [&_h3]:text-lg [&_h3]:text-[#1B2559] [&_h3]:mt-6 [&_h3]:mb-2 [&_h4]:font-bold [&_h4]:text-base [&_h4]:text-[#1B2559] [&_h4]:mt-4 [&_p]:leading-[inherit] [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-2 [&_blockquote]:border-l-4 [&_blockquote]:border-[#4318FF] [&_blockquote]:bg-[#F4F7FE] [&_blockquote]:px-5 [&_blockquote]:py-3.5 [&_blockquote]:rounded-r-2xl [&_blockquote]:my-5 [&_blockquote]:text-[#1B2559] [&_a]:text-[#4318FF] [&_a]:font-semibold [&_a]:underline [&_code]:bg-[#F4F7FE] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-sm [&_table]:w-full [&_table]:border-collapse [&_th]:bg-[#F4F7FE] [&_th]:p-2.5 [&_th]:text-left [&_th]:border [&_th]:border-[#E9EDF7] [&_td]:p-2.5 [&_td]:border [&_td]:border-[#E9EDF7] [&_hr]:my-7 [&_hr]:border-[#F4F7FE] transition-[font-size] duration-200`}
                dangerouslySetInnerHTML={{ __html: safeContentHtml }}
              />
            ) : (
              guide.sections.map((section, idx) => (
                <div key={section.id}>
                  <section id={section.id} className="scroll-mt-24 flex flex-col">
                    <h2 className="font-bold text-xl sm:text-[22px] text-[#1B2559] mb-4 leading-snug">
                      {section.heading}
                    </h2>

                    <div className={`space-y-4 text-[#2B3674] ${activeFontScale.bodyClass}`}>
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
                            <p className={`text-[#2B3674] ${activeFontScale.bodyClass}`}>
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
              ))
            )}

            {guide.keyTakeaways && guide.keyTakeaways.length > 0 && (
              <section className="mt-8 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#047857] mb-2.5">
                  Checklist Praktis
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {guide.keyTakeaways.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[#065F46] font-medium">
                      <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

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
            <AdSenseBanner placement="panduan_detail_inline" className="mt-8" />

            <aside className="mt-8 rounded-2xl border border-[#E9EDF7] bg-[#F8FAFC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B2559]">
                  <ShieldCheck className="w-4 h-4 text-[#01B574]" />
                  <span>Disusun oleh {guide.author}</span>
                  {guide.authorTitle && (
                    <span className="text-[#707EAE] font-medium">· {guide.authorTitle}</span>
                  )}
                </div>
                {guide.authorBio && (
                  <p className="text-xs text-[#2B3674] leading-relaxed">{guide.authorBio}</p>
                )}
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

            {/* Bottom Context CTA Banner */}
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
                onClick={() => {
                  void trackGuideEvent({
                    slug: guide.slug,
                    eventType: 'cta_click',
                    ctaTarget: guide.ctaPath,
                  });
                }}
                className="relative z-10 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#4318FF] font-bold text-sm shadow-lg hover:bg-[#F4F7FE] hover:scale-[1.02] transition-all whitespace-nowrap shrink-0"
              >
                <span>{guide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Sentinel Akhir Artikel untuk Modal Like/Komentar */}
            <div ref={endOfArticleRef} className="h-2 w-full" aria-hidden="true" />

            {/* Bagian Like & Komentar Pembaca */}
            <section className="mt-10 bg-white rounded-[20px] border border-[#E9EDF7] p-6 sm:p-8 shadow-[0px_14px_34px_rgba(112,144,176,0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#F4F7FE]">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#4318FF]">
                    <MessageSquare className="w-4 h-4" />
                    <span>Diskusi &amp; Apresiasi Pembaca</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 mt-2 text-xs font-semibold text-[#707EAE]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {guideStats.human_views} pembaca
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Share2 className="w-3.5 h-3.5" />
                      {guideStats.shares} dibagikan
                    </span>
                    <span>{comments.length} komentar</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleLike()}
                  disabled={liking}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    likedByMe
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/25'
                      : 'bg-[#F4F7FE] text-[#1B2559] hover:bg-rose-50 hover:text-rose-600'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${likedByMe ? 'fill-current' : ''}`} />
                  <span>{likedByMe ? 'Disukai' : 'Suka Panduan Ini'}</span>
                  <span>({guideStats.likes_count})</span>
                </button>
              </div>

              <form onSubmit={handleInlineCommentSubmit} className="mt-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    maxLength={60}
                    placeholder="Nama kamu (opsional)"
                    className="sm:col-span-1 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1B2559] focus:outline-none focus:ring-2 focus:ring-[#4318FF]/30"
                  />
                  <div className="sm:col-span-2 flex gap-2">
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      maxLength={800}
                      placeholder="Tulis komentar atau pertanyaanmu..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-sm text-[#1B2559] focus:outline-none focus:ring-2 focus:ring-[#4318FF]/30"
                    />
                    <button
                      type="submit"
                      disabled={commentSubmitting || !commentInput.trim()}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#4318FF] hover:bg-[#3311DB] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      {commentSubmitting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Kirim</span>
                    </button>
                  </div>
                </div>
                {commentError && (
                  <p className="text-xs font-semibold text-rose-600">{commentError}</p>
                )}
              </form>

              <div className="mt-6 space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-[#707EAE] text-center py-4">
                    Belum ada komentar. Jadilah yang pertama memberi tanggapan!
                  </p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl bg-[#F8FAFC] border border-[#E9EDF7] p-4"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#1B2559]">
                            {c.author_name || 'Pengunjung'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E9EDF7] text-[#4318FF]">
                            {c.visitor_kind === 'user' ? 'Member' : 'Tamu'}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#A3AED0]">
                          {new Date(c.created_at).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="text-sm text-[#2B3674] leading-relaxed">{c.comment_text}</p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </article>

          {/* Right Sticky Sidebar: Daftar Isi, CTA Alat, & Share */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-6 w-full">
            {tocItems.length > 0 && (
              <div className="bg-white rounded-[20px] p-6 shadow-[0px_18px_40px_rgba(112,144,176,0.12)]">
                <p className="uppercase tracking-wider text-xs font-bold text-[#A3AED0] mb-4">
                  Daftar Isi Panduan
                </p>
                <nav aria-label="Daftar isi panduan" className="flex flex-col gap-1.5">
                  {tocItems.map((item, idx) => {
                    const isActive = activeSectionId === item.id;
                    return (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        onClick={() => setSelectedSectionId(item.id)}
                        className={`px-3.5 py-2 rounded-xl flex items-center gap-2 text-sm transition-all ${
                          item.level === 3 ? 'pl-7 text-[13px]' : ''
                        } ${
                          isActive
                            ? 'bg-[#F4F7FE] text-[#4318FF] font-bold border-l-4 border-[#4318FF]'
                            : 'text-[#707EAE] font-medium hover:bg-[#F4F7FE] hover:text-[#1B2559]'
                        }`}
                      >
                        <span className="truncate">
                          {item.level === 2 ? `${idx + 1}. ` : ''}
                          {item.text}
                        </span>
                      </a>
                    );
                  })}
                </nav>
              </div>
            )}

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
                onClick={() => {
                  void trackGuideEvent({
                    slug: guide.slug,
                    eventType: 'cta_click',
                    ctaTarget: `sidebar:${guide.ctaPath}`,
                  });
                }}
                className="bg-[#4318FF] hover:bg-[#3311DB] text-white font-bold py-3 px-5 rounded-full shadow-[0px_10px_20px_rgba(67,24,255,0.25)] flex items-center justify-center gap-2 w-full transition-all text-sm text-center"
              >
                <span>{guide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
            </div>

            <div className="bg-white rounded-[20px] p-6 shadow-[0px_18px_40px_rgba(112,144,176,0.12)] space-y-3">
              <p className="uppercase tracking-wider text-xs font-bold text-[#A3AED0]">
                Bagikan Panduan Ini
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyShareUrl()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#F4F7FE] hover:bg-[#E9EDF7] text-xs font-bold text-[#1B2559] transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#01B574]" />
                      <span className="text-[#01B574]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#4318FF]" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${guide.title} - ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void trackGuideEvent({ slug: guide.slug, eventType: 'share', ctaTarget: 'whatsapp' });
                    setGuideStats((prev) => ({ ...prev, shares: prev.shares + 1 }));
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#E6FAF5] hover:bg-[#CEF2E7] text-xs font-bold text-[#018A58] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    void trackGuideEvent({ slug: guide.slug, eventType: 'share', ctaTarget: 'linkedin' });
                    setGuideStats((prev) => ({ ...prev, shares: prev.shares + 1 }));
                  }}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#E9EDF7] bg-white hover:bg-[#F4F7FE] text-xs font-bold text-[#1B2559] transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#4318FF]" />
                  <span>Bagikan ke LinkedIn</span>
                </a>
              </div>
            </div>

            <AdSenseBanner placement="panduan_detail_sidebar" />
          </aside>
        </div>

        {/* Panduan Karier Lainnya */}
        {relatedGuides.length > 0 && (
          <section className="mt-16 w-full">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
              <div>
                <h2 className="text-2xl sm:text-[26px] font-extrabold text-[#1B2559] mb-1">
                  Panduan Karier Lainnya
                </h2>
                <p className="text-sm font-medium text-[#707EAE]">
                  Rekomendasi panduan terpilih untuk optimasi persiapan kerja Anda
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
        )}
      </main>

      <GuideFeedbackModal
        open={endModalOpen}
        onClose={() => setEndModalOpen(false)}
        slug={guide.slug}
        guideTitle={guide.title}
        liked={likedByMe}
        likesCount={guideStats.likes_count}
        onLikeUpdated={(liked, likesCount) => {
          setLikedByMe(liked);
          setGuideStats((prev) => ({ ...prev, likes_count: likesCount }));
        }}
        onCommentAdded={(newComment) => {
          setComments((prev) => [newComment, ...prev]);
          setGuideStats((prev) => ({ ...prev, comments_count: prev.comments_count + 1 }));
        }}
      />
    </div>
  );
}
