import { useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useChromaKeyImage } from '../hooks/useChromaKeyImage';

const SPLASH_IMAGE_SRC = '/images/splash-emblem-3d.png';
const SPLASH_DURATION_MS = 1600;

interface SplashScreenProps {
  onComplete: () => void;
}

/**
 * Layar pembuka editorial FreeBuild CV dengan animasi emblem 3D hasil pembersihan chroma-key dan exit curtain halus.
 */
export default function SplashScreen({ onComplete }: SplashScreenProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const emblemDataUrl = useChromaKeyImage(SPLASH_IMAGE_SRC);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, SPLASH_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <motion.div
      key="freebuild-splash"
      role="status"
      aria-label="Memuat FreeBuild CV"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={
        prefersReducedMotion
          ? { opacity: 0, transition: { duration: 0.18 } }
          : {
              opacity: 0,
              y: -20,
              scale: 1.015,
              transition: { duration: 0.42, ease: [0.16, 1, 0.3, 1] },
            }
      }
      className="fixed inset-0 z-[100] min-h-[100dvh] w-full bg-[#F8FAFC] flex flex-col items-center justify-center px-6 select-none overflow-hidden"
    >
      <div className="flex flex-col items-center">
        {/* Stage 1: Entri spring taktil emblem 3D + bayangan kontak */}
        <div className="relative flex flex-col items-center justify-center mb-6">
          <div className="w-36 h-36 md:w-44 md:h-44 flex items-center justify-center">
            {emblemDataUrl && (
              <motion.img
                src={emblemDataUrl}
                alt="Ilustrasi 3D emblem FreeBuild CV"
                draggable={false}
                initial={
                  prefersReducedMotion
                    ? { opacity: 1, scale: 1, y: 0, rotate: 0 }
                    : { opacity: 0, scale: 0.84, y: 20, rotate: -3 }
                }
                animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 260, damping: 22, mass: 0.9 }
                }
                className="w-36 h-36 md:w-44 md:h-44 object-contain select-none"
              />
            )}
          </div>

          <motion.div
            aria-hidden="true"
            initial={
              prefersReducedMotion
                ? { opacity: 1, scaleX: 1 }
                : { opacity: 0, scaleX: 0.6 }
            }
            animate={{ opacity: 1, scaleX: 1 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 260, damping: 22, mass: 0.9 }
            }
            className="w-28 h-3 bg-slate-900/10 blur-md rounded-full -mt-1"
          />
        </div>

        {/* Stage 2: Wordmark editorial dengan reveal masker */}
        <div className="overflow-hidden">
          <motion.p
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: '100%' }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.5, delay: 0.25, ease: [0.16, 1, 0.3, 1] }
            }
            className="font-home-display text-2xl md:text-3xl font-bold tracking-[-0.025em] leading-[1.15] text-[#0F172A] text-center"
          >
            FreeBuild CV
          </motion.p>
        </div>

        <div className="overflow-hidden mt-1.5">
          <motion.p
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: '100%' }
            }
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.45, delay: 0.3, ease: [0.16, 1, 0.3, 1] }
            }
            className="text-sm font-medium text-[#475569] text-center"
          >
            Penyusun CV ATS &amp; Portofolio QR
          </motion.p>
        </div>

        {/* Stage 3: Garis progres halus */}
        <div
          aria-hidden="true"
          className="mt-6 h-[2px] w-[140px] bg-slate-200/80 rounded-full overflow-hidden"
        >
          <motion.div
            style={{ originX: 0 }}
            initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 1.1, delay: 0.35, ease: [0.22, 1, 0.36, 1] }
            }
            className="h-full w-full bg-[#1D4ED8] rounded-full"
          />
        </div>
      </div>
    </motion.div>
  );
}
