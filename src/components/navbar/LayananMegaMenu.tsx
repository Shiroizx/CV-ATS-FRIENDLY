import { useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
    ArrowRight,
    ChevronRight,
    Sparkles,
} from 'lucide-react';
import {
    SERVICE_PILLAR_CARDS,
    SERVICE_QUICK_TOOLS,
} from './layananMenuData';

const LIQUID_MENU_SPRING = {
    type: 'spring' as const,
    stiffness: 340,
    damping: 26,
    mass: 0.85,
};

const LIQUID_CARD_BLOB_TRANSITION = {
    layout: {
        type: 'spring' as const,
        stiffness: 390,
        damping: 26,
        mass: 0.72,
    },
    opacity: { duration: 0.16, ease: 'easeOut' as const },
    scaleX: { duration: 0.38, times: [0, 0.36, 0.72, 1], ease: [0.22, 1, 0.36, 1] as const },
    scaleY: { duration: 0.38, times: [0, 0.36, 0.72, 1], ease: [0.22, 1, 0.36, 1] as const },
};

const REDUCED_TRANSITION = {
    duration: 0.14,
};

interface LayananMegaMenuProps {
    isOpen: boolean;
    prefersReducedMotion: boolean;
    menuRef: RefObject<HTMLDivElement | null>;
    isItemActive: (to: string) => boolean;
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocusWithinBlur: (relatedTarget: Node | null) => void;
    onSelectItem: (to: string) => void;
}

export default function LayananMegaMenu({
    isOpen,
    prefersReducedMotion,
    menuRef,
    isItemActive,
    onMouseEnter,
    onMouseLeave,
    onFocusWithinBlur,
    onSelectItem,
}: LayananMegaMenuProps) {
    const [hoverState, setHoverState] = useState<{ id: string | null; switching: boolean }>({
        id: null,
        switching: false,
    });

    const handleCardEnter = (id: string) => {
        setHoverState((prev) => ({
            id,
            switching: prev.id !== null && prev.id !== id,
        }));
    };

    const handleGridLeave = () => {
        setHoverState({ id: null, switching: false });
    };

    const defaultHighlightedId =
        SERVICE_PILLAR_CARDS.find((c) => isItemActive(c.to))?.id ??
        SERVICE_QUICK_TOOLS.find((t) => isItemActive(t.to))?.id ??
        SERVICE_PILLAR_CARDS[0].id;

    const activeLiquidId = hoverState.id ?? defaultHighlightedId;

    return (
        <div className="hidden md:flex justify-center absolute inset-x-0 top-full pointer-events-none z-50">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={menuRef}
                        role="menu"
                        aria-label="Menu Layanan FreeBuild CV"
                        onMouseEnter={onMouseEnter}
                        onMouseLeave={() => {
                            handleGridLeave();
                            onMouseLeave();
                        }}
                        onBlur={(e) => onFocusWithinBlur(e.relatedTarget as Node | null)}
                        initial={
                            prefersReducedMotion
                                ? { opacity: 0, y: 4 }
                                : {
                                      opacity: 0,
                                      y: -14,
                                      scale: 0.94,
                                      scaleX: 0.95,
                                      scaleY: 0.88,
                                      borderRadius: '44px',
                                  }
                        }
                        animate={
                            prefersReducedMotion
                                ? { opacity: 1, y: 0 }
                                : {
                                      opacity: 1,
                                      y: 0,
                                      scale: 1,
                                      scaleX: [0.95, 1.015, 0.994, 1],
                                      scaleY: [0.88, 1.028, 0.992, 1],
                                      borderRadius: '26px',
                                  }
                        }
                        exit={
                            prefersReducedMotion
                                ? { opacity: 0, y: 2, transition: REDUCED_TRANSITION }
                                : {
                                      opacity: 0,
                                      y: -10,
                                      scale: 0.95,
                                      scaleY: 0.9,
                                      transition: { duration: 0.2, ease: [0.4, 0, 1, 1] as const },
                                  }
                        }
                        transition={
                            prefersReducedMotion
                                ? REDUCED_TRANSITION
                                : {
                                      ...LIQUID_MENU_SPRING,
                                      opacity: { duration: 0.18, ease: 'easeOut' as const },
                                      scaleX: { duration: 0.44, times: [0, 0.4, 0.72, 1], ease: [0.22, 1, 0.36, 1] as const },
                                      scaleY: { duration: 0.44, times: [0, 0.4, 0.72, 1], ease: [0.22, 1, 0.36, 1] as const },
                                  }
                        }
                        style={{ transformOrigin: 'top center' }}
                        className="pointer-events-auto pt-2.5 w-[min(1060px,calc(100vw-2rem))]"
                    >
                    <div className="relative overflow-hidden rounded-[26px] border border-[#E9EDF7] bg-white/98 backdrop-blur-2xl shadow-[0_28px_64px_-16px_rgba(27,37,89,0.22)]">
                        {/* Subtle ambient liquid Horizon blobs */}
                        {!prefersReducedMotion && (
                            <>
                                <motion.div
                                    aria-hidden="true"
                                    animate={{
                                        x: [0, 22, -10, 0],
                                        y: [0, -14, 10, 0],
                                        scale: [1, 1.08, 0.96, 1],
                                    }}
                                    transition={{
                                        duration: 9,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                    }}
                                    className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-[#4318FF]/[0.05] blur-3xl"
                                />
                                <motion.div
                                    aria-hidden="true"
                                    animate={{
                                        x: [0, -18, 12, 0],
                                        y: [0, 14, -8, 0],
                                        scale: [1, 0.95, 1.07, 1],
                                    }}
                                    transition={{
                                        duration: 11,
                                        repeat: Infinity,
                                        ease: 'easeInOut',
                                    }}
                                    className="pointer-events-none absolute -bottom-24 left-12 w-64 h-64 rounded-full bg-[#01B574]/[0.05] blur-3xl"
                                />
                            </>
                        )}

                        <LayoutGroup id="layanan-mega-liquid">
                            <div
                                onMouseLeave={handleGridLeave}
                                className="relative z-10 grid grid-cols-12"
                            >
                                {/* Left Suite Overview + 2 Supporting Utility Tools */}
                                <div className="col-span-12 lg:col-span-4 p-5 lg:p-6 bg-[#F8FAFF]/90 border-b lg:border-b-0 lg:border-r border-[#E9EDF7] flex flex-col justify-between gap-4">
                                    <div>
                                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E9EDF7] text-[#4318FF] text-[10px] font-extrabold uppercase tracking-wider mb-3">
                                            <Sparkles className="w-3 h-3" />
                                            <span>FreeBuild Suite · 3 + 2 Pilar</span>
                                        </div>

                                        <h3 className="text-[19px] font-extrabold text-[#1B2559] tracking-tight leading-snug">
                                            Solusi Karier Terpadu
                                        </h3>
                                        <p className="mt-1.5 text-[12.5px] text-[#707EAE] leading-relaxed">
                                            Menyatukan CV ATS terstruktur, desain kreatif, dek portofolio, hingga audit PDF &amp; QR vCard dalam satu platform gratis.
                                        </p>

                                        <div className="mt-4 space-y-2.5">
                                            {SERVICE_QUICK_TOOLS.map((tool, idx) => {
                                                const ToolIcon = tool.icon;
                                                const isActive = isItemActive(tool.to);
                                                const isLiquidTarget = activeLiquidId === tool.id;
                                                return (
                                                    <motion.div
                                                        key={tool.id}
                                                        initial={
                                                            prefersReducedMotion
                                                                ? false
                                                                : { opacity: 0, x: -10, scale: 0.97 }
                                                        }
                                                        animate={{ opacity: 1, x: 0, scale: 1 }}
                                                        transition={
                                                            prefersReducedMotion
                                                                ? REDUCED_TRANSITION
                                                                : {
                                                                      ...LIQUID_MENU_SPRING,
                                                                      delay: 0.04 + idx * 0.045,
                                                                  }
                                                        }
                                                        onMouseEnter={() => handleCardEnter(tool.id)}
                                                        className="relative rounded-2xl"
                                                    >
                                                        {isLiquidTarget && (
                                                            <motion.span
                                                                layoutId="megaCardLiquidBlob"
                                                                animate={
                                                                    !prefersReducedMotion && hoverState.switching
                                                                        ? {
                                                                              scaleX: [1, 1.04, 0.985, 1],
                                                                              scaleY: [1, 0.96, 1.015, 1],
                                                                          }
                                                                        : { scaleX: 1, scaleY: 1 }
                                                                }
                                                                transition={
                                                                    prefersReducedMotion
                                                                        ? REDUCED_TRANSITION
                                                                        : LIQUID_CARD_BLOB_TRANSITION
                                                                }
                                                                aria-hidden="true"
                                                                className="pointer-events-none absolute inset-0 rounded-2xl bg-white border-2 border-[#4318FF]/65 shadow-[0_12px_28px_-10px_rgba(67,24,255,0.22)]"
                                                            />
                                                        )}

                                                        <Link
                                                            to={tool.to}
                                                            role="menuitem"
                                                            onClick={() => onSelectItem(tool.to)}
                                                            className={`relative z-10 flex items-start gap-3 p-3 rounded-2xl border transition-colors ${
                                                                isLiquidTarget
                                                                    ? 'border-transparent'
                                                                    : 'border-[#E9EDF7] bg-white/85 hover:bg-white'
                                                            }`}
                                                        >
                                                            <div
                                                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                                                    isLiquidTarget || isActive
                                                                        ? 'bg-[#4318FF] text-white shadow-sm shadow-[#4318FF]/25'
                                                                        : 'bg-[#F4F7FE] text-[#4318FF]'
                                                                }`}
                                                            >
                                                                <ToolIcon className="w-4 h-4" />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="text-[13px] font-bold text-[#1B2559] truncate">
                                                                        {tool.label}
                                                                    </span>
                                                                    <span
                                                                        className={`px-2 py-0.5 rounded-md text-[9.5px] font-extrabold uppercase tracking-wide shrink-0 ${
                                                                            tool.badgeTone === 'mint'
                                                                                ? 'bg-[#E6FAF5] text-[#018A58]'
                                                                                : 'bg-[#1B2559] text-white'
                                                                        }`}
                                                                    >
                                                                        {tool.badge}
                                                                    </span>
                                                                </div>
                                                                <p className="mt-0.5 text-[11.5px] text-[#707EAE] leading-snug line-clamp-2">
                                                                    {tool.desc}
                                                                </p>
                                                            </div>
                                                        </Link>
                                                    </motion.div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <Link
                                        to="/panduan"
                                        role="menuitem"
                                        onClick={() => onSelectItem('/panduan')}
                                        className="group inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1B2559] hover:text-[#4318FF] transition-colors w-fit pt-1"
                                    >
                                        <span>Jelajahi Panduan Karier</span>
                                        <ChevronRight className="w-3.5 h-3.5 text-[#4318FF] transition-transform duration-200 group-hover:translate-x-0.5" />
                                    </Link>
                                </div>

                                {/* Right 3 Strategic Builder Pillars */}
                                <div className="col-span-12 lg:col-span-8 p-5 lg:p-6 bg-white flex flex-col justify-between">
                                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                                        <h4 className="text-[16px] font-extrabold text-[#1B2559]">
                                            Tiga Pilar Builder Utama
                                        </h4>
                                        <span className="text-[11.5px] font-medium text-[#A3AED0]">
                                            Pilih format builder sesuai jalur melamar Anda
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 flex-1">
                                        {SERVICE_PILLAR_CARDS.map((pillar, idx) => {
                                            const PillarIcon = pillar.icon;
                                            const isActive = isItemActive(pillar.to);
                                            const isLiquidTarget = activeLiquidId === pillar.id;

                                            return (
                                                <motion.div
                                                    key={pillar.id}
                                                    initial={
                                                        prefersReducedMotion
                                                            ? false
                                                            : { opacity: 0, y: 14, scale: 0.96 }
                                                    }
                                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                                    transition={
                                                        prefersReducedMotion
                                                            ? REDUCED_TRANSITION
                                                            : {
                                                                  ...LIQUID_MENU_SPRING,
                                                                  delay: 0.05 + idx * 0.05,
                                                              }
                                                    }
                                                    onMouseEnter={() => handleCardEnter(pillar.id)}
                                                    className="relative rounded-2xl flex"
                                                >
                                                    {isLiquidTarget && (
                                                        <motion.span
                                                            layoutId="megaCardLiquidBlob"
                                                            animate={
                                                                !prefersReducedMotion && hoverState.switching
                                                                    ? {
                                                                          scaleX: [1, 1.045, 0.985, 1],
                                                                          scaleY: [1, 0.96, 1.02, 1],
                                                                      }
                                                                    : { scaleX: 1, scaleY: 1 }
                                                            }
                                                            transition={
                                                                prefersReducedMotion
                                                                    ? REDUCED_TRANSITION
                                                                    : LIQUID_CARD_BLOB_TRANSITION
                                                            }
                                                            aria-hidden="true"
                                                            className="pointer-events-none absolute inset-0 rounded-2xl bg-[#F8FAFF] border-2 border-[#4318FF]/70 shadow-[0_14px_32px_-12px_rgba(67,24,255,0.25)]"
                                                        />
                                                    )}

                                                    <Link
                                                        to={pillar.to}
                                                        role="menuitem"
                                                        onClick={() => onSelectItem(pillar.to)}
                                                        className={`group relative z-10 flex flex-col justify-between p-4 rounded-2xl border w-full transition-colors ${
                                                            isLiquidTarget
                                                                ? 'border-transparent'
                                                                : 'border-[#E9EDF7] bg-white hover:bg-[#F8FAFF]/60'
                                                        }`}
                                                    >
                                                        <div>
                                                            <div className="flex items-start justify-between gap-2 mb-3.5">
                                                                <div
                                                                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                                                                        isLiquidTarget || isActive
                                                                            ? 'bg-[#1B2559] text-white shadow-sm'
                                                                            : 'bg-[#F4F7FE] text-[#4318FF]'
                                                                    }`}
                                                                >
                                                                    <PillarIcon className="w-4.5 h-4.5" />
                                                                </div>
                                                                <span
                                                                    className={`px-2.5 py-1 rounded-full text-[9.5px] font-extrabold uppercase tracking-wide whitespace-nowrap ${
                                                                        pillar.badgeTone === 'navy'
                                                                            ? 'bg-[#1B2559] text-white'
                                                                            : 'bg-[#F4F7FE] text-[#4318FF]'
                                                                    }`}
                                                                >
                                                                    {pillar.badge}
                                                                </span>
                                                            </div>

                                                            <h5 className="text-[15px] font-extrabold text-[#1B2559] leading-snug">
                                                                {pillar.label}
                                                            </h5>
                                                            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#707EAE]">
                                                                {pillar.subtitle}
                                                            </p>

                                                            <p className="mt-2.5 text-[12px] text-[#5C6B9B] leading-relaxed">
                                                                {pillar.desc}
                                                            </p>
                                                        </div>

                                                        <div className="mt-4 pt-3 border-t border-[#E9EDF7] flex items-center justify-between gap-2">
                                                            <span className="text-[11px] font-medium italic text-[#A3AED0]">
                                                                {pillar.footerMeta}
                                                            </span>
                                                            <span
                                                                className={`inline-flex items-center gap-1 text-[12px] font-bold transition-colors ${
                                                                    isLiquidTarget || isActive
                                                                        ? 'text-[#4318FF]'
                                                                        : 'text-[#1B2559] group-hover:text-[#4318FF]'
                                                                }`}
                                                            >
                                                                <span>{pillar.ctaLabel}</span>
                                                                <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                                                            </span>
                                                        </div>
                                                    </Link>
                                                </motion.div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </LayoutGroup>
                    </div>
                </motion.div>
            )}
            </AnimatePresence>
        </div>
    );
}
