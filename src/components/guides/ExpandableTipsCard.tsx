import { useState } from 'react';
import { ArrowRight, ChevronUp, Lightbulb } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface ExpandableTipsCardProps {
  tip: string;
}

const EXPAND_SURFACE_TRANSITION = {
  layout: {
    type: 'spring' as const,
    stiffness: 340,
    damping: 28,
    mass: 0.85,
  },
};

/**
 * Callout "Tips Praktis" yang ringkas secara default (tertambat pada garis kiri #4318FF),
 * lalu melebar mulus dari kiri ke kanan ketika diklik untuk menampilkan isi tips lengkap.
 */
export default function ExpandableTipsCard({ tip }: ExpandableTipsCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="my-6 flex justify-start">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((prev) => !prev)}
        className={`group relative overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 rounded-2xl ${
          isExpanded ? 'w-full p-5' : 'w-fit max-w-full px-4 py-3'
        }`}
      >
        {/* Expanding #F4F7FE backdrop anchored at originX: 0 */}
        <motion.span
          layout={!prefersReducedMotion}
          transition={EXPAND_SURFACE_TRANSITION}
          style={{ originX: 0, borderRadius: 16 }}
          className="absolute inset-0 z-0 bg-[#F4F7FE] group-hover:bg-[#EDF1FD] transition-colors pointer-events-none"
          aria-hidden="true"
        />

        {/* Fixed 4px #4318FF vertical left accent bar */}
        <span
          className="absolute left-0 top-0 bottom-0 z-20 w-1 bg-[#4318FF] pointer-events-none"
          aria-hidden="true"
        />

        {/* Compact Header */}
        <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-white text-[#4318FF] flex items-center justify-center shrink-0 shadow-xs">
              <Lightbulb className="w-[18px] h-[18px]" />
            </span>
            <span className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold text-[#1B2559] whitespace-nowrap">
              Tips Praktis
            </span>
            {!isExpanded && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4318FF] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                <span>Klik untuk lihat tips</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          {isExpanded && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#707EAE] group-hover:text-[#4318FF] transition-colors shrink-0">
              <span>Tutup</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </span>
          )}
        </div>

        {/* Left-to-right expanding tips paragraph */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="tips-body"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, height: 0, clipPath: 'inset(0 100% 0 0)' }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, height: 'auto', clipPath: 'inset(0 0% 0 0)' }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      height: 0,
                      clipPath: 'inset(0 100% 0 0)',
                      transition: { duration: 0.2, ease: 'easeOut' },
                    }
              }
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              style={{ originX: 0 }}
              className="relative z-10 overflow-hidden"
            >
              <motion.p
                initial={prefersReducedMotion ? false : { x: -16, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { x: -10, opacity: 0 }}
                transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
                className="pt-3 pl-0 sm:pl-12 text-sm sm:text-[15px] text-[#2B3674] leading-relaxed"
              >
                {tip}
              </motion.p>
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
