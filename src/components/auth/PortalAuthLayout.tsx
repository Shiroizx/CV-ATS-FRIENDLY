import React, { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import "./PortalAuthLayout.css";

const RING_SIZES = [300, 372, 452, 542, 644, 758, 884, 1000];

interface PortalAuthLayoutProps {
  children: React.ReactNode;
  hoveringCta?: boolean;
  topPromptText: string;
  topCtaLabel: string;
  topCtaTo: string;
  topCtaState?: unknown;
}

/**
 * Tata letak halaman autentikasi dengan latar portal cincin konsentris animatif
 * dan efek paralaks pointer halus (menghormati prefers-reduced-motion).
 */
export default function PortalAuthLayout({
  children,
  hoveringCta = false,
  topPromptText,
  topCtaLabel,
  topCtaTo,
  topCtaState,
}: PortalAuthLayoutProps) {
  const portalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const portal = portalRef.current;
    if (!portal) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    let frame = 0;
    let px = 0;
    let py = 0;
    let targetX = 0;
    let targetY = 0;

    const handlePointerMove = (event: PointerEvent) => {
      targetX = (event.clientX / window.innerWidth) * 2 - 1;
      targetY = (event.clientY / window.innerHeight) * 2 - 1;
    };

    const animate = () => {
      px += (targetX - px) * 0.05;
      py += (targetY - py) * 0.05;
      portal.style.setProperty("--tx", `${px * -14}px`);
      portal.style.setProperty("--ty", `${py * -10}px`);
      frame = requestAnimationFrame(animate);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    frame = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={portalRef} className={`portal-auth ${hoveringCta ? "is-hovering" : ""}`}>
      <div className="portal-glow" aria-hidden="true" />

      <svg className="portal-rings" viewBox="0 0 2000 2000" aria-hidden="true">
        <defs>
          <linearGradient
            id="portal-arc-gradient"
            gradientUnits="userSpaceOnUse"
            x1="300"
            y1="300"
            x2="1700"
            y2="1700"
          >
            <stop stopColor="#02EEFF" />
            <stop offset="0.55" stopColor="#7FA0FF" />
            <stop offset="1" stopColor="#4B64BF" />
          </linearGradient>
        </defs>

        <circle className="wave" cx="1000" cy="1000" r="300" />
        <circle className="wave wave-b" cx="1000" cy="1000" r="300" />

        {RING_SIZES.map((radius, index) => {
          const length = 9 + (index % 3) * 5;
          return (
            <React.Fragment key={radius}>
              <circle className="base" cx="1000" cy="1000" r={radius} />
              <circle
                className={`arc ${index % 2 ? "reverse" : ""}`}
                cx="1000"
                cy="1000"
                r={radius}
                pathLength={100}
                strokeDasharray={`${length} ${100 - length}`}
                style={
                  {
                    "--duration": `${38 + index * 12}s`,
                    animationDelay: `${-index * 7.3}s`,
                  } as React.CSSProperties
                }
              />
            </React.Fragment>
          );
        })}
      </svg>

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-zinc-950 hover:opacity-85 transition-opacity"
        >
          <span className="w-8 h-8 rounded-lg bg-white border border-zinc-200/80 shadow-2xs flex items-center justify-center p-1">
            <img src="/favicon.png" alt="FreeBuild CV" className="w-full h-full object-contain" />
          </span>
          <span className="font-bold text-base sm:text-lg tracking-tight">FreeBuild CV</span>
        </Link>

        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-500">
          <span className="hidden sm:inline">{topPromptText}</span>
          <Link
            to={topCtaTo}
            state={topCtaState}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-zinc-200/90 text-zinc-900 font-semibold shadow-2xs transition-all"
          >
            <span>{topCtaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Centered Auth Column */}
      <main className="relative z-10 w-full max-w-[400px] mx-auto px-5 py-6 sm:py-8 my-auto">
        {children}
      </main>

      {/* Bottom Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
        <span>© {new Date().getFullYear()} FreeBuild CV — Langkah karier Anda dimulai di sini.</span>
        <nav className="flex items-center gap-5">
          <Link to="/terms" className="hover:text-zinc-900 transition-colors">
            Syarat &amp; Ketentuan
          </Link>
          <Link to="/privacy" className="hover:text-zinc-900 transition-colors">
            Kebijakan Privasi
          </Link>
        </nav>
      </footer>
    </div>
  );
}
