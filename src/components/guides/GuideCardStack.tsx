import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { CareerGuide } from '../../data/careerGuides';
import { GUIDE_CATEGORY_THEMES } from './guideCategoryThemes';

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
 * Kartu artikel panduan interaktif dengan 2 lapisan belakang berwarna pastel kategori
 * yang terbuka (fan out) menggunakan spring physics saat di-hover.
 */
export default function GuideCardStack({ guide }: GuideCardStackProps) {
  const prefersReducedMotion = useReducedMotion();
  const theme = GUIDE_CATEGORY_THEMES[guide.category];

  return (
    <motion.div
      initial="rest"
      animate="rest"
      whileHover={prefersReducedMotion ? undefined : 'hover'}
      className="relative pt-4 h-full flex flex-col group"
    >
      {/* Topmost Back Layer (12px offset above foreground top edge) */}
      <motion.div
        variants={BACK_LAYER_VARIANTS}
        transition={STACK_SPRING}
        className={`pointer-events-none absolute top-[4px] inset-x-0 mx-auto w-[88%] h-24 rounded-[18px] border shadow-2xs ${theme.backLayerClass}`}
        aria-hidden="true"
      />

      {/* Middle Backing Layer (6px offset above foreground top edge) */}
      <motion.div
        variants={MIDDLE_LAYER_VARIANTS}
        transition={STACK_SPRING}
        className={`pointer-events-none absolute top-[10px] inset-x-0 mx-auto w-[94%] h-24 rounded-[18px] border shadow-2xs ${theme.middleLayerClass}`}
        aria-hidden="true"
      />

      {/* Foreground Article Card */}
      <motion.div
        variants={FOREGROUND_CARD_VARIANTS}
        transition={STACK_SPRING}
        className="relative z-10 flex-1 flex"
      >
        <Link
          to={`/panduan/${guide.slug}`}
          className="flex-1 bg-white rounded-[20px] p-6 border border-white shadow-[0px_18px_40px_rgba(112,144,176,0.12)] group-hover:shadow-[0px_22px_45px_rgba(67,24,255,0.15)] transition-shadow duration-300 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${theme.badgeBgClass} ${theme.badgeTextClass}`}
              >
                {guide.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3AED0]">
                <Clock className="w-3.5 h-3.5 text-[#707EAE]" />
                {guide.readMinutes} mnt
              </span>
            </div>

            <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-base sm:text-[17px] font-bold text-[#1B2559] leading-snug mb-3 group-hover:text-[#4318FF] transition-colors">
              {guide.title}
            </h3>

            <p className="text-xs sm:text-[13px] text-[#707EAE] leading-relaxed line-clamp-3 mb-5">
              {guide.subtitle}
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
