import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { CareerGuide } from '../../data/careerGuides';
import { getGuideCategoryTheme } from './guideCategoryThemes';

const STACK_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 22,
};

const BACK_LAYER_VARIANTS = {
  rest: { y: 0, rotate: 0, scale: 1 },
  hover: { y: -18, rotate: 2.5, scale: 1.02 },
};

const MIDDLE_LAYER_VARIANTS = {
  rest: { y: 0, rotate: 0, scale: 1 },
  hover: { y: -12, rotate: -2, scale: 1.01 },
};

const FOREGROUND_CARD_VARIANTS = {
  rest: { y: 0 },
  hover: { y: -6 },
};

interface GuideCardStackProps {
  guide: CareerGuide;
}

/**
 * Kartu panduan interaktif dengan 2 lapisan belakang berwarna pastel kategori
 * serta dukungan gambar sampul rasio 16:10 WebP.
 */
export default function GuideCardStack({ guide }: GuideCardStackProps) {
  const prefersReducedMotion = useReducedMotion();
  const theme = getGuideCategoryTheme(guide.category);

  return (
    <motion.div
      initial="rest"
      animate="rest"
      whileHover={prefersReducedMotion ? undefined : 'hover'}
      className="relative pt-4 h-full flex flex-col group"
    >
      {/* Topmost Back Layer */}
      <motion.div
        variants={BACK_LAYER_VARIANTS}
        transition={STACK_SPRING}
        className={`pointer-events-none absolute top-[4px] inset-x-0 mx-auto w-[88%] h-24 rounded-[18px] border shadow-2xs ${theme.backLayerClass}`}
        aria-hidden="true"
      />

      {/* Middle Backing Layer */}
      <motion.div
        variants={MIDDLE_LAYER_VARIANTS}
        transition={STACK_SPRING}
        className={`pointer-events-none absolute top-[10px] inset-x-0 mx-auto w-[94%] h-24 rounded-[18px] border shadow-2xs ${theme.middleLayerClass}`}
        aria-hidden="true"
      />

      {/* Foreground Guide Card */}
      <motion.div
        variants={FOREGROUND_CARD_VARIANTS}
        transition={STACK_SPRING}
        className="relative z-10 flex-1 flex"
      >
        <Link
          to={`/panduan/${guide.slug}`}
          className="flex-1 bg-white rounded-[20px] p-5 sm:p-6 border border-white shadow-[0px_18px_40px_rgba(112,144,176,0.12)] group-hover:shadow-[0px_22px_45px_rgba(67,24,255,0.15)] transition-shadow duration-300 flex flex-col justify-between"
        >
          <div>
            {guide.coverImageUrl && (
              <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#F4F7FE] border border-[#E9EDF7] mb-4 relative">
                <img
                  src={guide.coverImageUrl}
                  alt={guide.coverImageAlt || guide.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {guide.badge && (
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[#4318FF] text-[10.5px] font-extrabold shadow-xs">
                    {guide.badge}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${theme.badgeBgClass} ${theme.badgeTextClass}`}
                >
                  {guide.category}
                </span>
                {!guide.coverImageUrl && guide.badge && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F4F7FE] text-[#4318FF]">
                    {guide.badge}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3AED0] shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#707EAE]" />
                {guide.readMinutes} mnt
              </span>
            </div>

            <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-base sm:text-[17px] font-bold text-[#1B2559] leading-snug mb-2.5 group-hover:text-[#4318FF] transition-colors">
              {guide.title}
            </h3>

            <p className="text-xs sm:text-[13px] text-[#707EAE] leading-relaxed line-clamp-3 mb-5">
              {guide.subtitle || guide.metaDescription}
            </p>
          </div>

          <div className="pt-4 border-t border-[#F4F7FE] flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-bold ${theme.linkAccentClass}`}
            >
              <span>Baca selengkapnya</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </Link>
      </motion.div>
    </motion.div>
  );
}
