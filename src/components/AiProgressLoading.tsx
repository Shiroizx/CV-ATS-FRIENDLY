import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ClipboardCheck,
  FileText,
  Layers,
  ScanSearch,
  Tag,
} from 'lucide-react';
import {
  AI_PROGRESS_STEP_INTERVAL_MS,
  getNextAiStepIndex,
  type AiProgressIconKey,
  type AiProgressStepSpec,
} from '../lib/aiProgressSteps';

/**
 * Hook untuk menjalankan state langkah 0..N-1 setiap intervalMs (default 2 detik) lalu loop kembali ke awal.
 */
function useAiProgressStepIndex(
  active: boolean,
  totalSteps: number,
  intervalMs = AI_PROGRESS_STEP_INTERVAL_MS
): number {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (!active || totalSteps <= 1) return;

    const resetId = window.setTimeout(() => setStepIndex(0), 0);
    const timerId = window.setInterval(() => {
      setStepIndex((prev) => getNextAiStepIndex(prev, totalSteps));
    }, intervalMs);

    return () => {
      window.clearTimeout(resetId);
      window.clearInterval(timerId);
    };
  }, [active, totalSteps, intervalMs]);

  return active ? stepIndex % Math.max(1, totalSteps) : 0;
}

interface AiStepAnimatedIconProps {
  iconKey: AiProgressIconKey;
  compact?: boolean;
}

/**
 * Ikon dengan koreografi mikro spesifik per tahap (bersih, taktil, tanpa efek glow/spin berlebihan).
 */
export function AiStepAnimatedIcon({ iconKey, compact = false }: AiStepAnimatedIconProps) {
  const prefersReducedMotion = useReducedMotion();
  const iconClass = compact ? 'w-3.5 h-3.5' : 'w-6 h-6';

  if (prefersReducedMotion) {
    return <StaticStepIcon iconKey={iconKey} className={iconClass} />;
  }

  switch (iconKey) {
    case 'document':
      return (
        <motion.div
          animate={{ y: [3, 0, -1.5, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
        >
          <FileText className={iconClass} />
        </motion.div>
      );
    case 'scan':
      return (
        <motion.div
          animate={{ x: [-2, 2, -1, 0], y: [-1, 1, 0] }}
          transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
        >
          <ScanSearch className={iconClass} />
        </motion.div>
      );
    case 'analyze':
      return (
        <motion.div
          animate={{ scale: [0.94, 1.07, 0.98, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
        >
          <Layers className={iconClass} />
        </motion.div>
      );
    case 'keywords':
      return (
        <motion.div
          animate={{ rotate: [-6, 4, -2, 0] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
        >
          <Tag className={iconClass} />
        </motion.div>
      );
    case 'summary':
      return (
        <motion.div
          initial={{ scale: 0.85 }}
          animate={{ scale: [0.94, 1.08, 1] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center justify-center"
        >
          <ClipboardCheck className={iconClass} />
        </motion.div>
      );
  }
}

function StaticStepIcon({
  iconKey,
  className,
}: {
  iconKey: AiProgressIconKey;
  className: string;
}) {
  switch (iconKey) {
    case 'document':
      return <FileText className={className} />;
    case 'scan':
      return <ScanSearch className={className} />;
    case 'analyze':
      return <Layers className={className} />;
    case 'keywords':
      return <Tag className={className} />;
    case 'summary':
      return <ClipboardCheck className={className} />;
  }
}

interface AiAuditProgressCardProps {
  active: boolean;
  steps: AiProgressStepSpec[];
}

/**
 * Kartu loading 5-tahap berprogress untuk analisis CV AI pada halaman Cek CV.
 */
export function AiAuditProgressCard({ active, steps }: AiAuditProgressCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const stepIndex = useAiProgressStepIndex(active, steps.length);
  const currentStep = steps[stepIndex] ?? steps[0];

  return (
    <div className="bg-white rounded-[20px] border border-[#E2E8F0]/90 shadow-[0_14px_40px_rgba(112,144,176,0.10)] p-7 sm:p-10">
      <div className="max-w-lg mx-auto text-center">
        {/* Tactile Animated Step Icon Badge */}
        <div className="relative w-16 h-16 rounded-2xl bg-[#F4F7FE] border border-[#E2E8F0] text-[#4318FF] flex items-center justify-center mx-auto mb-5 overflow-hidden shadow-2xs">
          {!prefersReducedMotion && currentStep.iconKey === 'scan' && (
            <motion.span
              aria-hidden="true"
              animate={{ y: [-24, 24, -24] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-x-2 h-[2px] rounded-full bg-[#4318FF]/30 pointer-events-none"
            />
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep.iconKey}
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.9 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10"
            >
              <AiStepAnimatedIcon iconKey={currentStep.iconKey} />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Step Counter Pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4318FF]/10 text-[#4318FF] text-xs font-bold mb-3">
          <span>
            Tahap {stepIndex + 1} dari {steps.length}
          </span>
          <span className="opacity-40">·</span>
          <span>{currentStep.progress}%</span>
        </div>

        {/* Animated Stage Title & Subtitle */}
        <AnimatePresence mode="wait">
          <motion.div
            key={stepIndex}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="min-h-[68px]"
          >
            <h3 className="text-lg font-extrabold text-[#1B2559]">{currentStep.title}</h3>
            <p className="text-sm text-[#707EAE] mt-1.5 leading-relaxed">{currentStep.subtitle}</p>
          </motion.div>
        </AnimatePresence>

        {/* Smooth Progress Track + 5 Step Segments */}
        <div className="mt-5 space-y-2.5">
          <div className="h-2 w-full rounded-full bg-[#F4F7FE] border border-[#E2E8F0]/80 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[#4318FF]"
              initial={false}
              animate={{ width: `${currentStep.progress}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5 pt-1" aria-hidden="true">
            {steps.map((step, idx) => {
              const isCompletedOrActive = idx <= stepIndex;
              return (
                <div
                  key={step.title}
                  className={`h-1 rounded-full transition-colors duration-300 ${
                    isCompletedOrActive ? 'bg-[#4318FF]' : 'bg-[#E2E8F0]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AiInlineProgressProps {
  active: boolean;
  steps: AiProgressStepSpec[];
}

/**
 * Konten tombol berprogress dengan animasi ikon halus (untuk tombol Rangkum & Rapikan AI).
 */
export function AiButtonProgressContent({ active, steps }: AiInlineProgressProps) {
  const prefersReducedMotion = useReducedMotion();
  const stepIndex = useAiProgressStepIndex(active, steps.length);
  const currentStep = steps[stepIndex] ?? steps[0];

  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <AnimatePresence mode="wait">
        <motion.span
          key={currentStep.iconKey}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.85, y: 3 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: -3 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="inline-flex items-center justify-center shrink-0"
        >
          <AiStepAnimatedIcon iconKey={currentStep.iconKey} compact />
        </motion.span>
      </AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.span
          key={stepIndex}
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -3 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="truncate"
        >
          {currentStep.title}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Strip status ringkas 5-tahap di bawah header editor saat AI Builder sedang memproses.
 */
export function AiInlineProgressStrip({ active, steps }: AiInlineProgressProps) {
  const prefersReducedMotion = useReducedMotion();
  const stepIndex = useAiProgressStepIndex(active, steps.length);
  const currentStep = steps[stepIndex] ?? steps[0];

  if (!active) return null;

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-3 rounded-xl border border-indigo-200/80 bg-[#F4F7FE] px-3.5 py-2.5"
    >
      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
        <div className="flex items-center gap-2 text-[#1B2559] font-semibold min-w-0">
          <span className="w-6 h-6 rounded-lg bg-white border border-[#E2E8F0] text-[#4318FF] flex items-center justify-center shrink-0">
            <AiStepAnimatedIcon iconKey={currentStep.iconKey} compact />
          </span>
          <span className="truncate">{currentStep.subtitle}</span>
        </div>
        <span className="font-mono text-[11px] font-bold text-[#4318FF] shrink-0">
          {stepIndex + 1}/{steps.length}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-white border border-[#E2E8F0]/80 overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-[#4318FF]"
          initial={false}
          animate={{ width: `${currentStep.progress}%` }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </motion.div>
  );
}
