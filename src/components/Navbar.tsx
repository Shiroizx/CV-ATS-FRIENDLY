import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
    BookOpen,
    Briefcase,
    ChevronDown,
    Download,
    FileCheck,
    FolderKanban,
    Home,
    Info,
    LogIn,
    LogOut,
    Mail,
    Menu,
    Palette,
    Presentation,
    QrCode,
    ScanSearch,
    Settings,
    ShieldAlert,
    Sparkles,
    User,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Swal from 'sweetalert2';
import { useAuth } from '../contexts/AuthContext';
import { isAdminUser } from '../lib/authRole';
import { escapeHtml } from '../utils/sanitizeHtml';
import {
    DOWNLOAD_CREDIT_UPDATED_EVENT,
    getRemainingDownloads,
    type DownloadCreditInfo,
} from '../lib/downloadCredit';
import { AI_QUOTA_UPDATED_EVENT, getRemainingAiQuota, type AiQuotaInfo } from '../lib/aiQuota';
import { extractQRSubdomainFromHostname } from '../lib/qrHelpers';

gsap.registerPlugin(ScrollTrigger);

const SCROLL_THRESHOLD_PX = 28;

const NAV_HOVER_INITIAL = {
    opacity: 0,
    scale: 0.85,
    scaleX: 1,
    scaleY: 1,
};

const NAV_HOVER_ENTER_ANIMATE = {
    opacity: 1,
    scale: 1,
    scaleX: 1,
    scaleY: 1,
};

const NAV_HOVER_SWITCH_ANIMATE = {
    opacity: 1,
    scale: 1,
    scaleX: [1, 1.12, 0.97, 1],
    scaleY: [1, 0.9, 1.03, 1],
};

const NAV_HOVER_EXIT = {
    opacity: 0,
    scale: 0.85,
    transition: {
        duration: 0.16,
        ease: 'easeOut' as const,
    },
};

const NAV_HOVER_TRANSITION = {
    layout: {
        type: 'spring' as const,
        stiffness: 420,
        damping: 24,
        mass: 0.75,
    },
    opacity: {
        duration: 0.16,
        ease: 'easeOut' as const,
    },
    scale: {
        type: 'spring' as const,
        stiffness: 420,
        damping: 24,
        mass: 0.75,
    },
    scaleX: {
        duration: 0.42,
        times: [0, 0.35, 0.7, 1],
        ease: [0.22, 1, 0.36, 1] as const,
    },
    scaleY: {
        duration: 0.42,
        times: [0, 0.35, 0.7, 1],
        ease: [0.22, 1, 0.36, 1] as const,
    },
};

const NAV_HOVER_REDUCED_TRANSITION = {
    layout: { duration: 0.12 },
    opacity: { duration: 0.12 },
};

interface QuotaCreditCardsProps {
    creditInfo: { count: number; max: number; remaining: number } | null;
    aiCreditInfo: AiQuotaInfo | null;
    onOpenDownloadHistory: () => void;
    compact?: boolean;
}

/** Kartu ringkasan Kredit Hari Ini (download) dan Kredit AI Hari Ini untuk dropdown desktop & drawer mobile. */
function QuotaCreditCards({
    creditInfo,
    aiCreditInfo,
    onOpenDownloadHistory,
    compact = false,
}: QuotaCreditCardsProps) {
    if (!creditInfo && !aiCreditInfo) return null;

    const padClass = compact ? 'px-3.5 py-2.5' : 'px-4 py-3';
    const items = [
        creditInfo && {
            key: 'download',
            label: 'Kredit Hari Ini',
            icon: <Download className="w-3.5 h-3.5" />,
            count: creditInfo.count,
            max: creditInfo.max,
            remaining: creditInfo.remaining,
            barColor:
                creditInfo.remaining === 0
                    ? 'bg-red-500'
                    : creditInfo.remaining <= 2
                        ? 'bg-amber-500'
                        : 'bg-blue-600',
            subtext: `Sisa ${creditInfo.remaining} · Reset 00:00 WIB · Riwayat`,
            onClick: onOpenDownloadHistory,
        },
        aiCreditInfo && {
            key: 'ai',
            label: 'Kredit AI Hari Ini',
            icon: <Sparkles className="w-3.5 h-3.5 text-blue-600" />,
            count: aiCreditInfo.count,
            max: aiCreditInfo.max,
            remaining: aiCreditInfo.remaining,
            barColor:
                aiCreditInfo.remaining === 0
                    ? 'bg-red-500'
                    : aiCreditInfo.remaining <= 2
                        ? 'bg-amber-500'
                        : 'bg-indigo-600',
            subtext: `Sisa ${aiCreditInfo.remaining} AI · Reset 00:00 WIB`,
            onClick: undefined,
        },
    ].filter((item): item is NonNullable<typeof item> => Boolean(item));

    return (
        <div className="divide-y divide-zinc-100">
            {items.map((item) => {
                const widthPercent =
                    item.max > 0 ? Math.min(100, (item.count / item.max) * 100) : 100;
                const inner = (
                    <>
                        <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-medium text-zinc-600 flex items-center gap-1.5">
                                {item.icon}
                                {item.label}
                            </span>
                            <span className="font-home-mono text-xs font-semibold text-zinc-900">
                                {item.count}/{item.max}
                            </span>
                        </div>
                        <div className="w-full bg-zinc-200 rounded-full h-1.5 overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                                style={{ width: `${widthPercent}%` }}
                            />
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-1.5">{item.subtext}</p>
                    </>
                );

                if (item.onClick) {
                    return (
                        <button
                            key={item.key}
                            type="button"
                            onClick={item.onClick}
                            className={`w-full text-left block ${padClass} bg-white hover:bg-zinc-50 transition-colors cursor-pointer`}
                        >
                            {inner}
                        </button>
                    );
                }

                return (
                    <div key={item.key} className={`${padClass} bg-white`}>
                        {inner}
                    </div>
                );
            })}
        </div>
    );
}

export default function Navbar() {
    const location = useLocation();
    const navigate = useNavigate();
    const prefersReducedMotion = useReducedMotion();
    const { user, isPartnerAccount, partnerMeta, signOut } = useAuth();
    const [openPanel, setOpenPanel] = useState<{ kind: 'menu' | 'profile' | 'services' | null; path: string }>({
        kind: null,
        path: location.pathname,
    });
    const [mobileServicesToggled, setMobileServicesToggled] = useState<boolean | null>(null);
    const servicesDropdownRef = useRef<HTMLDivElement | null>(null);
    const closeServicesTimerRef = useRef<number | null>(null);
    const [scrolledPastThreshold, setScrolledPastThreshold] = useState(false);
    const [creditInfo, setCreditInfo] = useState<{ count: number; max: number; remaining: number } | null>(null);
    const [aiCreditInfo, setAiCreditInfo] = useState<AiQuotaInfo | null>(null);
    const [hoverState, setHoverState] = useState<{ index: number | null; switching: boolean }>({
        index: null,
        switching: false,
    });
    const hoveredIndex = hoverState.index;

    const handleNavHover = (index: number) => {
        setHoverState((prev) => ({
            index,
            switching: prev.index !== null && prev.index !== index,
        }));
    };

    const clearNavHover = () => {
        setHoverState({ index: null, switching: false });
    };

    const isMenuOpen = openPanel.kind === 'menu' && openPanel.path === location.pathname;
    const isProfileOpen = openPanel.kind === 'profile' && openPanel.path === location.pathname;
    const isServicesOpen = openPanel.kind === 'services' && openPanel.path === location.pathname;

    const setIsMenuOpen = (next: boolean | ((prev: boolean) => boolean)) => {
        setOpenPanel((prev) => {
            const currentOpen = prev.kind === 'menu' && prev.path === location.pathname;
            const target = typeof next === 'function' ? next(currentOpen) : next;
            return { kind: target ? 'menu' : null, path: location.pathname };
        });
    };

    const setIsProfileOpen = (next: boolean | ((prev: boolean) => boolean)) => {
        setOpenPanel((prev) => {
            const currentOpen = prev.kind === 'profile' && prev.path === location.pathname;
            const target = typeof next === 'function' ? next(currentOpen) : next;
            return { kind: target ? 'profile' : null, path: location.pathname };
        });
    };

    const setIsServicesOpen = (next: boolean | ((prev: boolean) => boolean)) => {
        setOpenPanel((prev) => {
            const currentOpen = prev.kind === 'services' && prev.path === location.pathname;
            const target = typeof next === 'function' ? next(currentOpen) : next;
            return { kind: target ? 'services' : null, path: location.pathname };
        });
    };

    const cancelServicesCloseTimer = () => {
        if (closeServicesTimerRef.current !== null) {
            window.clearTimeout(closeServicesTimerRef.current);
            closeServicesTimerRef.current = null;
        }
    };

    const openServicesHover = () => {
        cancelServicesCloseTimer();
        setIsServicesOpen(true);
    };

    const scheduleServicesClose = () => {
        cancelServicesCloseTimer();
        closeServicesTimerRef.current = window.setTimeout(() => {
            setOpenPanel((prev) =>
                prev.kind === 'services' ? { kind: null, path: location.pathname } : prev
            );
            closeServicesTimerRef.current = null;
        }, 140);
    };

    const isQRSubdomain =
        typeof window !== 'undefined' &&
        Boolean(extractQRSubdomainFromHostname(window.location.hostname));

    const shouldHideNavbar =
        location.pathname === '/login' ||
        location.pathname === '/register' ||
        location.pathname === '/partner-logout' ||
        location.pathname.startsWith('/admin') ||
        location.pathname.startsWith('/q/') ||
        isQRSubdomain;

    const isScrolled = !shouldHideNavbar && scrolledPastThreshold;

    // Pantau posisi gulir via GSAP ScrollTrigger (tanpa window scroll listener) untuk morph full <-> pill
    useEffect(() => {
        if (shouldHideNavbar) {
            return;
        }

        const rafId = window.requestAnimationFrame(() => {
            setScrolledPastThreshold(window.scrollY > SCROLL_THRESHOLD_PX);
        });

        const trigger = ScrollTrigger.create({
            trigger: document.documentElement,
            start: `top -${SCROLL_THRESHOLD_PX}px`,
            end: 'max',
            onEnter: () => setScrolledPastThreshold(true),
            onLeaveBack: () => setScrolledPastThreshold(false),
        });

        return () => {
            window.cancelAnimationFrame(rafId);
            trigger.kill();
        };
    }, [shouldHideNavbar, location.pathname]);

    useEffect(() => {
        return () => cancelServicesCloseTimer();
    }, []);

    useEffect(() => {
        if (!isMenuOpen && !isProfileOpen && !isServicesOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpenPanel({ kind: null, path: location.pathname });
            }
        };
        const onPointerDown = (event: MouseEvent) => {
            if (
                isServicesOpen &&
                servicesDropdownRef.current &&
                !servicesDropdownRef.current.contains(event.target as Node)
            ) {
                setOpenPanel({ kind: null, path: location.pathname });
            }
        };
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('mousedown', onPointerDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('mousedown', onPointerDown);
        };
    }, [isMenuOpen, isProfileOpen, isServicesOpen, location.pathname]);

    // Muat ringkasan kredit download & AI saat user aktif, lalu paksa refresh ketika panel profil/mobile dibuka
    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        const shouldForceRefresh = isProfileOpen || isMenuOpen;

        void Promise.all([
            getRemainingDownloads(shouldForceRefresh),
            getRemainingAiQuota(shouldForceRefresh),
        ]).then(([dlInfo, aiInfo]) => {
            if (cancelled) return;
            setCreditInfo(dlInfo);
            setAiCreditInfo(aiInfo);
        });

        return () => {
            cancelled = true;
        };
    }, [isProfileOpen, isMenuOpen, user]);

    useEffect(() => {
        const handleAiQuotaUpdate = (ev: Event) => {
            const custom = ev as CustomEvent<AiQuotaInfo>;
            if (custom.detail && user) {
                setAiCreditInfo(custom.detail);
            }
        };
        const handleDownloadCreditUpdate = (ev: Event) => {
            const custom = ev as CustomEvent<DownloadCreditInfo>;
            if (custom.detail && user) {
                setCreditInfo(custom.detail);
            }
        };
        window.addEventListener(AI_QUOTA_UPDATED_EVENT, handleAiQuotaUpdate);
        window.addEventListener(DOWNLOAD_CREDIT_UPDATED_EVENT, handleDownloadCreditUpdate);
        return () => {
            window.removeEventListener(AI_QUOTA_UPDATED_EVENT, handleAiQuotaUpdate);
            window.removeEventListener(DOWNLOAD_CREDIT_UPDATED_EVENT, handleDownloadCreditUpdate);
        };
    }, [user]);

    const scrollToSection = (sectionId: string) => {
        setIsMenuOpen(false);

        const performScroll = () => {
            const element = document.getElementById(sectionId);
            if (!element) return;
            const navbarOffset = 72;
            const elementPosition = element.getBoundingClientRect().top + window.scrollY;
            window.scrollTo({
                top: Math.max(0, elementPosition - navbarOffset),
                behavior: 'smooth',
            });
        };

        if (location.pathname !== '/') {
            navigate('/');
            setTimeout(performScroll, 120);
            return;
        }

        performScroll();
    };

    const navLinks: { id: string; label: string; icon: LucideIcon }[] = [
        { id: 'hero', label: 'Home', icon: Home },
    ];

    const serviceLinks: { to: string; label: string; desc: string; icon: LucideIcon }[] = [
        {
            to: '/builder',
            label: 'CV ATS Simple',
            desc: 'Satu kolom bersih ramah mesin ATS & HRD',
            icon: FileCheck,
        },
        {
            to: '/builder/creative-management',
            label: 'Creative & Management CV',
            desc: 'Tata letak modern untuk peran kreatif & manajerial',
            icon: Palette,
        },
        {
            to: '/builder/portfolio',
            label: 'Portfolio Builder',
            desc: 'Deck portofolio interaktif siap ekspor PDF & PPTX',
            icon: Presentation,
        },
        {
            to: '/cek-cv',
            label: 'Cek Kualitas CV',
            desc: 'Audit skor ATS, struktur, dan kelengkapan isi CV',
            icon: ScanSearch,
        },
        {
            to: '/qr-generator',
            label: 'QR Code & vCard Generator',
            desc: 'Kartu nama digital & QR kustom berdomain pribadi',
            icon: QrCode,
        },
    ];

    const routeLinks: { to: string; label: string; icon: LucideIcon }[] = [
        { to: '/panduan', label: 'Panduan', icon: BookOpen },
        { to: '/about', label: 'Tentang', icon: Info },
        { to: '/contact', label: 'Kontak', icon: Mail },
    ];

    const isServiceItemActive = (to: string) => {
        if (to === '/builder') {
            return location.pathname === '/builder' || location.pathname.startsWith('/cv-builder');
        }
        return location.pathname === to || location.pathname.startsWith(`${to}/`);
    };

    const isToolRouteActive = serviceLinks.some((item) => isServiceItemActive(item.to));
    const isMobileServicesOpen = mobileServicesToggled ?? isToolRouteActive;

    const handleSignOut = async () => {
        setIsMenuOpen(false);

        if (isPartnerAccount && partnerMeta) {
            const safeOrgName = escapeHtml(partnerMeta.orgName);
            const safeDomain = escapeHtml(partnerMeta.domain);
            const partnerRes = await Swal.fire({
                title: `Logout Diblokir (Akun Partner ${partnerMeta.orgName})`,
                html: `<p style="font-size:14px;line-height:1.6;color:#475569;">Akun partner ini dikelola otomatis oleh <strong>${safeOrgName}</strong> untuk fitur vCard resmi (<code>*.${safeDomain}</code>) dan tidak dapat keluar secara manual langsung dari FreeBuild CV.</p><p style="font-size:13px;line-height:1.5;color:#64748b;margin-top:8px;">Jika Anda ingin berpindah ke akun FreeBuild CV pribadi lainnya, silakan lakukan <strong>konfirmasi ganti akun</strong> terlebih dahulu di Dashboard ${safeOrgName}.</p>`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: `Konfirmasi di Dashboard ${partnerMeta.orgName}`,
                cancelButtonText: 'Tetap di Akun Partner',
                customClass: {
                    popup: 'rounded-2xl',
                    confirmButton: 'px-5 py-2.5 rounded-xl font-semibold bg-indigo-600 text-white hover:bg-indigo-700',
                    cancelButton: 'px-5 py-2.5 rounded-xl font-semibold bg-zinc-200 text-zinc-800 hover:bg-zinc-300',
                },
                buttonsStyling: false,
            });

            if (partnerRes.isConfirmed) {
                window.location.href = partnerMeta.switchAccountUrl;
            }
            return;
        }

        const result = await Swal.fire({
            title: 'Keluar',
            text: 'Apakah Anda yakin ingin keluar?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Ya, Keluar',
            cancelButtonText: 'Batal',
            customClass: {
                popup: 'rounded-2xl',
                confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-red-600 text-white hover:bg-red-700',
                cancelButton: 'px-6 py-2 rounded-xl font-semibold bg-zinc-200 text-zinc-800 hover:bg-zinc-300',
            },
            buttonsStyling: false,
        });

        if (result.isConfirmed) {
            const res = await signOut();
            if (res.blocked) return;
            setCreditInfo(null);
            setAiCreditInfo(null);
            navigate('/');
            Swal.fire({
                icon: 'success',
                title: 'Berhasil Keluar',
                timer: 1500,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' },
            });
        }
    };

    if (shouldHideNavbar) {
        return null;
    }

    const displayName =
        user?.user_metadata?.username ||
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'Akun';

    return (
        <header className="sticky top-0 z-50 h-16 w-full pointer-events-none print:hidden">
            <div
                className={`w-full flex flex-col items-center transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    isScrolled ? 'pt-2.5 px-3 sm:px-6' : 'pt-0 px-0'
                }`}
            >
                <nav
                    aria-label="Navigasi utama"
                    onMouseLeave={clearNavHover}
                    className={`pointer-events-auto relative w-full border backdrop-blur-xl transition-[max-width,height,border-radius,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        isScrolled
                            ? 'max-w-[64rem] h-[54px] rounded-[28px] bg-white/88 border-zinc-200/90 shadow-[0_14px_38px_-14px_rgba(15,23,42,0.16)]'
                            : 'max-w-[100%] h-16 rounded-[0px] border-x-transparent border-t-transparent border-b-zinc-200/80 bg-white/95 shadow-none'
                    }`}
                >
                    <div
                        className={`h-full w-full mx-auto flex items-center justify-between gap-3 transition-[padding,max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            isScrolled
                                ? 'max-w-[64rem] px-3.5 sm:px-5'
                                : 'max-w-[80rem] px-4 sm:px-6 lg:px-8'
                        }`}
                    >
                        {/* Brand Mark */}
                        <Link
                            to="/"
                            className="flex items-center gap-2.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-full pr-1"
                        >
                            <img
                                src="/favicon.png"
                                alt="FreeBuild CV"
                                className={`object-contain shrink-0 transition-[width,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isScrolled ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9'
                                }`}
                            />
                            <div className="flex flex-col leading-none">
                                <span
                                    className={`font-home-display font-bold tracking-tight text-zinc-950 transition-[font-size] duration-200 whitespace-nowrap ${
                                        isScrolled ? 'text-base' : 'text-lg sm:text-[19px]'
                                    }`}
                                >
                                    FreeBuild CV
                                </span>
                                <span
                                    className={`hidden lg:block text-[11px] font-medium text-zinc-500 tracking-wide whitespace-nowrap overflow-hidden transition-all duration-200 ${
                                        isScrolled ? 'max-h-0 opacity-0 mt-0' : 'max-h-4 opacity-100 mt-0.5'
                                    }`}
                                >
                                    ATS-Friendly Builder
                                </span>
                            </div>
                        </Link>

                        {/* Desktop Links */}
                        <LayoutGroup id="navbar-desktop-hover">
                            <div
                                onMouseLeave={clearNavHover}
                                className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0"
                            >
                                {navLinks.map((link, index) => {
                                    const isHovered = hoveredIndex === index;
                                    const sharedClassName = `relative px-2 lg:px-3 py-1.5 rounded-full text-[12.5px] lg:text-[13.5px] transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 ${
                                        isHovered
                                            ? 'text-[#4318FF] font-medium'
                                            : 'text-[#707EAE] font-medium'
                                    }`;

                                    return (
                                        <button
                                            key={link.id}
                                            type="button"
                                            onMouseEnter={() => handleNavHover(index)}
                                            onClick={() => scrollToSection(link.id)}
                                            className={sharedClassName}
                                        >
                                            <AnimatePresence>
                                                {isHovered && (
                                                    <motion.span
                                                        layoutId="navLiquidHoverPill"
                                                        initial={NAV_HOVER_INITIAL}
                                                        animate={
                                                            !prefersReducedMotion && hoverState.switching
                                                                ? NAV_HOVER_SWITCH_ANIMATE
                                                                : NAV_HOVER_ENTER_ANIMATE
                                                        }
                                                        exit={NAV_HOVER_EXIT}
                                                        transition={
                                                            prefersReducedMotion
                                                                ? NAV_HOVER_REDUCED_TRANSITION
                                                                : NAV_HOVER_TRANSITION
                                                        }
                                                        style={{ borderRadius: 9999 }}
                                                        className="absolute inset-0 z-0 rounded-full bg-[#4318FF]/10 pointer-events-none"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </AnimatePresence>
                                            <span className="relative z-10">{link.label}</span>
                                        </button>
                                    );
                                })}

                                {/* Dropdown Layanan */}
                                <div
                                    ref={servicesDropdownRef}
                                    className="relative"
                                    onMouseEnter={() => {
                                        handleNavHover(navLinks.length);
                                        openServicesHover();
                                    }}
                                    onMouseLeave={scheduleServicesClose}
                                    onBlur={(e) => {
                                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                            cancelServicesCloseTimer();
                                            setIsServicesOpen(false);
                                        }
                                    }}
                                >
                                    <button
                                        type="button"
                                        aria-expanded={isServicesOpen}
                                        aria-haspopup="menu"
                                        onClick={() => setIsServicesOpen((prev) => !prev)}
                                        className={`relative inline-flex items-center gap-1 px-2 lg:px-3 py-1.5 rounded-full text-[12.5px] lg:text-[13.5px] transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 ${
                                            isToolRouteActive
                                                ? 'text-[#4318FF] font-semibold'
                                                : hoveredIndex === navLinks.length || isServicesOpen
                                                    ? 'text-[#4318FF] font-medium'
                                                    : 'text-[#707EAE] font-medium'
                                        }`}
                                    >
                                        <AnimatePresence>
                                            {hoveredIndex === navLinks.length && (
                                                <motion.span
                                                    layoutId="navLiquidHoverPill"
                                                    initial={NAV_HOVER_INITIAL}
                                                    animate={
                                                        !prefersReducedMotion && hoverState.switching
                                                            ? NAV_HOVER_SWITCH_ANIMATE
                                                            : NAV_HOVER_ENTER_ANIMATE
                                                    }
                                                    exit={NAV_HOVER_EXIT}
                                                    transition={
                                                        prefersReducedMotion
                                                            ? NAV_HOVER_REDUCED_TRANSITION
                                                            : NAV_HOVER_TRANSITION
                                                    }
                                                    style={{ borderRadius: 9999 }}
                                                    className="absolute inset-0 z-0 rounded-full bg-[#4318FF]/10 pointer-events-none"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </AnimatePresence>
                                        <span className="relative z-10">Layanan</span>
                                        <ChevronDown
                                            className={`relative z-10 w-3.5 h-3.5 transition-transform duration-200 ${
                                                isServicesOpen ? 'rotate-180' : ''
                                            }`}
                                        />
                                    </button>

                                    <AnimatePresence>
                                        {isServicesOpen && (
                                            <motion.div
                                                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                                                transition={{ duration: 0.16 }}
                                                role="menu"
                                                aria-label="Menu Layanan FreeBuild CV"
                                                className="absolute left-0 top-full pt-2 z-50"
                                            >
                                                <div className="w-[330px] rounded-2xl border border-zinc-200/90 bg-white/98 backdrop-blur-xl shadow-[0_20px_48px_-14px_rgba(15,23,42,0.2)] p-2">
                                                    <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                                                        Tools &amp; Layanan Karier
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        {serviceLinks.map((service) => {
                                                            const SvcIcon = service.icon;
                                                            const activeItem = isServiceItemActive(service.to);
                                                            return (
                                                                <Link
                                                                    key={service.to}
                                                                    to={service.to}
                                                                    role="menuitem"
                                                                    onClick={() => {
                                                                        cancelServicesCloseTimer();
                                                                        setOpenPanel({ kind: null, path: service.to });
                                                                        clearNavHover();
                                                                    }}
                                                                    className={`flex items-start gap-3 px-2.5 py-2 rounded-xl transition-colors ${
                                                                        activeItem
                                                                            ? 'bg-[#4318FF]/8 text-[#4318FF]'
                                                                            : 'text-zinc-800 hover:bg-zinc-100/80'
                                                                    }`}
                                                                >
                                                                    <div
                                                                        className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                                                                            activeItem
                                                                                ? 'bg-white border-[#4318FF]/25 text-[#4318FF]'
                                                                                : 'bg-zinc-50 border-zinc-200/80 text-zinc-600'
                                                                        }`}
                                                                    >
                                                                        <SvcIcon className="w-4 h-4" />
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <div
                                                                            className={`text-[13px] font-semibold leading-tight ${
                                                                                activeItem ? 'text-[#4318FF]' : 'text-zinc-900'
                                                                            }`}
                                                                        >
                                                                            {service.label}
                                                                        </div>
                                                                        <div className="text-[11.5px] text-zinc-500 leading-snug mt-0.5 line-clamp-2">
                                                                            {service.desc}
                                                                        </div>
                                                                    </div>
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                {routeLinks.map((link, routeIdx) => {
                                    const index = navLinks.length + 1 + routeIdx;
                                    const isHovered = hoveredIndex === index;
                                    const isActive =
                                        location.pathname === link.to ||
                                        location.pathname.startsWith(`${link.to}/`);

                                    const sharedClassName = `relative px-2 lg:px-3 py-1.5 rounded-full text-[12.5px] lg:text-[13.5px] transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 ${
                                        isActive
                                            ? 'text-[#4318FF] font-semibold'
                                            : isHovered
                                                ? 'text-[#4318FF] font-medium'
                                                : 'text-[#707EAE] font-medium'
                                    }`;

                                    return (
                                        <Link
                                            key={link.to}
                                            to={link.to}
                                            aria-current={isActive ? 'page' : undefined}
                                            onMouseEnter={() => handleNavHover(index)}
                                            onClick={clearNavHover}
                                            className={sharedClassName}
                                        >
                                            <AnimatePresence>
                                                {isHovered && (
                                                    <motion.span
                                                        layoutId="navLiquidHoverPill"
                                                        initial={NAV_HOVER_INITIAL}
                                                        animate={
                                                            !prefersReducedMotion && hoverState.switching
                                                                ? NAV_HOVER_SWITCH_ANIMATE
                                                                : NAV_HOVER_ENTER_ANIMATE
                                                        }
                                                        exit={NAV_HOVER_EXIT}
                                                        transition={
                                                            prefersReducedMotion
                                                                ? NAV_HOVER_REDUCED_TRANSITION
                                                                : NAV_HOVER_TRANSITION
                                                        }
                                                        style={{ borderRadius: 9999 }}
                                                        className="absolute inset-0 z-0 rounded-full bg-[#4318FF]/10 pointer-events-none"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                            </AnimatePresence>
                                            <span className="relative z-10">{link.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </LayoutGroup>

                        {/* Desktop Auth / Profile */}
                        <div className="hidden md:flex items-center gap-2 shrink-0">
                            {user ? (
                                <div className="relative">
                                    <button
                                        type="button"
                                        aria-expanded={isProfileOpen}
                                        aria-haspopup="menu"
                                        onClick={() => setIsProfileOpen((prev) => !prev)}
                                        className={`flex items-center gap-2 rounded-full border transition-colors duration-200 cursor-pointer ${
                                            isProfileOpen
                                                ? 'bg-zinc-100 border-zinc-300 text-zinc-950'
                                                : 'bg-white/80 hover:bg-zinc-100/80 border-zinc-200/80 text-zinc-700'
                                        } ${isScrolled ? 'pl-1.5 pr-2.5 py-1' : 'pl-2 pr-3 py-1.5'}`}
                                    >
                                        <span className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200/80 flex items-center justify-center shrink-0">
                                            <User className="w-3.5 h-3.5 text-zinc-700" />
                                        </span>
                                        <span className="max-w-[112px] truncate hidden lg:block text-[13px] font-semibold text-zinc-800">
                                            {displayName}
                                        </span>
                                        <ChevronDown
                                            className={`w-3.5 h-3.5 text-zinc-500 transition-transform duration-200 ${
                                                isProfileOpen ? 'rotate-180' : ''
                                            }`}
                                        />
                                    </button>

                                    {isProfileOpen && (
                                        <>
                                            <div
                                                className="fixed inset-0 z-40"
                                                onClick={() => setIsProfileOpen(false)}
                                            />
                                            <div
                                                role="menu"
                                                className="absolute right-0 mt-2.5 w-64 origin-top-right bg-white rounded-2xl shadow-[0_20px_48px_-14px_rgba(15,23,42,0.2)] border border-zinc-200/90 overflow-hidden z-50 animate-fadeIn"
                                            >
                                                <div className="px-4 py-3 border-b border-zinc-100 bg-zinc-50/70">
                                                    <p className="text-sm font-semibold text-zinc-900 truncate">
                                                        {user.user_metadata?.username
                                                            ? `@${user.user_metadata.username}`
                                                            : user.user_metadata?.full_name ||
                                                              user.user_metadata?.name ||
                                                              user.email?.split('@')[0] ||
                                                              'Pengguna'}
                                                    </p>
                                                    <p className="text-xs text-zinc-500 truncate mt-0.5">
                                                        {user.email}
                                                    </p>
                                                </div>

                                                {(creditInfo || aiCreditInfo) && (
                                                    <div className="border-b border-zinc-100">
                                                        <QuotaCreditCards
                                                            creditInfo={creditInfo}
                                                            aiCreditInfo={aiCreditInfo}
                                                            onOpenDownloadHistory={() => {
                                                                setIsProfileOpen(false);
                                                                navigate('/download-history');
                                                            }}
                                                        />
                                                    </div>
                                                )}

                                                <div className="p-1.5 space-y-0.5">
                                                    {isAdminUser(user) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setIsProfileOpen(false);
                                                                navigate('/admin');
                                                            }}
                                                            className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                                                        >
                                                            <ShieldAlert className="w-4 h-4 text-red-500" />
                                                            <span className="font-medium">Admin Dashboard</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setIsProfileOpen(false);
                                                            navigate('/my-resumes');
                                                        }}
                                                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950 rounded-xl transition-colors cursor-pointer"
                                                    >
                                                        <FolderKanban className="w-4 h-4 text-zinc-500" />
                                                        <span className="font-medium">Riwayat CV &amp; QR</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setIsProfileOpen(false);
                                                            navigate('/settings');
                                                        }}
                                                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950 rounded-xl transition-colors cursor-pointer"
                                                    >
                                                        <Settings className="w-4 h-4 text-zinc-500" />
                                                        <span className="font-medium">Pengaturan Akun</span>
                                                    </button>
                                                </div>

                                                <div className="p-1.5 border-t border-zinc-100">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setIsProfileOpen(false);
                                                            handleSignOut();
                                                        }}
                                                        className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
                                                    >
                                                        <LogOut className="w-4 h-4" />
                                                        <span className="font-medium">Keluar</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-center gap-1.5">
                                    <Link
                                        to="/login"
                                        className="px-3.5 py-1.5 text-[13.5px] font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100/80 rounded-full transition-colors duration-200 whitespace-nowrap"
                                    >
                                        Masuk
                                    </Link>
                                    <Link
                                        to="/register"
                                        className="px-4 py-1.5 text-[13.5px] font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.98] rounded-full transition-all duration-200 shadow-2xs whitespace-nowrap"
                                    >
                                        Daftar
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* Mobile Menu Toggle */}
                        <button
                            type="button"
                            onClick={() => setIsMenuOpen((prev) => !prev)}
                            className="md:hidden p-2 rounded-full text-zinc-800 hover:bg-zinc-100/90 transition-colors cursor-pointer"
                            aria-label={isMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                            aria-expanded={isMenuOpen}
                        >
                            {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </nav>

                {/* Mobile Drawer Panel */}
                {isMenuOpen && (
                    <div
                        className={`md:hidden pointer-events-auto w-full border border-zinc-200/90 bg-white/95 backdrop-blur-xl shadow-[0_20px_48px_-14px_rgba(15,23,42,0.18)] overflow-hidden animate-fadeIn ${
                            isScrolled
                                ? 'mt-2 max-w-[64rem] rounded-2xl'
                                : 'max-w-[100%] border-x-0 border-t-0 rounded-b-2xl'
                        }`}
                    >
                        <div className="p-3 sm:p-4 flex flex-col gap-1 max-h-[calc(100dvh-5.5rem)] overflow-y-auto">
                            {navLinks.map((link) => {
                                const Icon = link.icon;
                                return (
                                    <button
                                        key={link.id}
                                        type="button"
                                        onClick={() => scrollToSection(link.id)}
                                        className="shrink-0 flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950 transition-colors text-left w-full cursor-pointer"
                                    >
                                        <Icon className="w-4 h-4 text-zinc-500 shrink-0" />
                                        <span>{link.label}</span>
                                    </button>
                                );
                            })}

                            {/* Group Accordion Layanan pada Mobile Drawer */}
                            <div className="shrink-0 rounded-xl border border-zinc-200/70 bg-zinc-50/70 overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setMobileServicesToggled(!isMobileServicesOpen)}
                                    aria-expanded={isMobileServicesOpen}
                                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-semibold w-full text-left cursor-pointer transition-colors ${
                                        isToolRouteActive ? 'text-blue-700' : 'text-zinc-800'
                                    }`}
                                >
                                    <span className="flex items-center gap-3">
                                        <Briefcase
                                            className={`w-4 h-4 shrink-0 ${
                                                isToolRouteActive ? 'text-blue-600' : 'text-zinc-500'
                                            }`}
                                        />
                                        <span>Layanan</span>
                                    </span>
                                    <ChevronDown
                                        className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${
                                            isMobileServicesOpen ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>
                                {isMobileServicesOpen && (
                                    <div className="px-2 pb-2 space-y-1">
                                        {serviceLinks.map((service) => {
                                            const SvcIcon = service.icon;
                                            const activeItem = isServiceItemActive(service.to);
                                            return (
                                                <Link
                                                    key={service.to}
                                                    to={service.to}
                                                    onClick={() => setIsMenuOpen(false)}
                                                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                                                        activeItem
                                                            ? 'bg-blue-50 text-blue-700 font-semibold'
                                                            : 'text-zinc-700 hover:bg-white hover:text-zinc-950 font-medium'
                                                    }`}
                                                >
                                                    <SvcIcon
                                                        className={`w-4 h-4 shrink-0 ${
                                                            activeItem ? 'text-blue-600' : 'text-zinc-500'
                                                        }`}
                                                    />
                                                    <span className="truncate">{service.label}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {routeLinks.map((link) => {
                                const Icon = link.icon;
                                const isActive =
                                    location.pathname === link.to ||
                                    location.pathname.startsWith(`${link.to}/`);
                                return (
                                    <Link
                                        key={link.to}
                                        to={link.to}
                                        onClick={() => setIsMenuOpen(false)}
                                        className={`shrink-0 flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left w-full ${
                                            isActive
                                                ? 'bg-blue-50 text-blue-700 font-semibold'
                                                : 'text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950'
                                        }`}
                                    >
                                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600' : 'text-zinc-500'}`} />
                                        <span>{link.label}</span>
                                    </Link>
                                );
                            })}

                            <hr className="my-2 border-zinc-100 shrink-0" />

                            {user ? (
                                <>
                                    <div className="shrink-0 px-3.5 py-3 flex items-center gap-3 bg-zinc-50/90 rounded-xl border border-zinc-200/80">
                                        <div className="w-9 h-9 rounded-full bg-white border border-zinc-200 flex items-center justify-center shrink-0">
                                            <User className="w-4 h-4 text-zinc-700" />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className="text-sm font-semibold text-zinc-900 truncate">
                                                @{user.user_metadata?.username || user.email?.split('@')[0]}
                                            </span>
                                            <span className="text-xs text-zinc-500 truncate">{user.email}</span>
                                        </div>
                                    </div>

                                    {(creditInfo || aiCreditInfo) && (
                                        <div className="shrink-0 mt-1.5 rounded-xl border border-zinc-200/80 bg-white overflow-hidden">
                                            <QuotaCreditCards
                                                creditInfo={creditInfo}
                                                aiCreditInfo={aiCreditInfo}
                                                compact
                                                onOpenDownloadHistory={() => {
                                                    setIsMenuOpen(false);
                                                    navigate('/download-history');
                                                }}
                                            />
                                        </div>
                                    )}

                                    <div className="shrink-0 flex flex-col gap-1 mt-1.5">
                                        {isAdminUser(user) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setIsMenuOpen(false);
                                                    navigate('/admin');
                                                }}
                                                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 text-left w-full cursor-pointer"
                                            >
                                                <ShieldAlert className="w-4 h-4 text-red-500" />
                                                <span>Admin Dashboard</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsMenuOpen(false);
                                                navigate('/my-resumes');
                                            }}
                                            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950 text-left w-full cursor-pointer"
                                        >
                                            <FolderKanban className="w-4 h-4 text-zinc-500" />
                                            <span>Riwayat CV &amp; QR</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsMenuOpen(false);
                                                navigate('/settings');
                                            }}
                                            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-zinc-700 hover:bg-zinc-100/80 hover:text-zinc-950 text-left w-full cursor-pointer"
                                        >
                                            <Settings className="w-4 h-4 text-zinc-500" />
                                            <span>Pengaturan Akun</span>
                                        </button>
                                        <hr className="my-1.5 border-zinc-100" />
                                        <button
                                            type="button"
                                            onClick={handleSignOut}
                                            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 text-left w-full cursor-pointer"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            <span>Keluar</span>
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="grid grid-cols-2 gap-2.5 pt-1">
                                    <Link
                                        to="/login"
                                        onClick={() => setIsMenuOpen(false)}
                                        className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-800 bg-zinc-100/80 hover:bg-zinc-200/80 rounded-xl transition-colors"
                                    >
                                        <LogIn className="w-4 h-4" />
                                        <span>Masuk</span>
                                    </Link>
                                    <Link
                                        to="/register"
                                        onClick={() => setIsMenuOpen(false)}
                                        className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-2xs"
                                    >
                                        Daftar
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}
