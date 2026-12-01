import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import Lottie from 'lottie-react';
import { X } from 'lucide-react';
import loginAnimation from '../assets/animations/login.json';
import { useAuth } from '../contexts/AuthContext';
import HeroSection from '../components/home/HeroSection';
import CapabilityTicker from '../components/home/CapabilityTicker';
import FeaturesBentoSection from '../components/home/FeaturesBentoSection';
import WorkflowParallaxSection from '../components/home/WorkflowParallaxSection';
import TemplatesShowcaseSection from '../components/home/TemplatesShowcaseSection';
import GuidesPreviewSection from '../components/home/GuidesPreviewSection';
import FaqSection from '../components/home/FaqSection';
import DonateSection from '../components/home/DonateSection';
import ChangelogSection from '../components/home/ChangelogSection';
import FooterSection from '../components/home/FooterSection';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Halaman utama FreeBuild CV dengan orkestrasi animasi GSAP dan scroll parallax di setiap section.
 */
export default function MainPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showSplashNotif, setShowSplashNotif] = useState(true);
  const pageRef = useRef<HTMLDivElement>(null);
  const templatesSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = 'FreeBuild CV - Buat CV ATS-Friendly Gratis | CV Builder Indonesia';
  }, []);

  const handleRefreshScrollTriggers = () => {
    ScrollTrigger.refresh();
  };

  const scrollToSection = (sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    const navbarOffset = 72;
    const targetTop = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: Math.max(0, targetTop - navbarOffset),
      behavior: 'smooth',
    });
  };

  useGSAP(
    () => {
      if (!pageRef.current) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 1024px)',
          allowMotion: '(prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const { isDesktop, allowMotion } = context.conditions ?? {};
          if (!allowMotion) return;

          // 1. Bilah progres baca mengikuti panjang gulir halaman
          gsap.to('[data-scroll-progress]', {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: pageRef.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.2,
            },
          });

          // 2. Hero: Animasi masuk terkoordinasi + penghitung metrik
          const heroTl = gsap.timeline({
            defaults: { ease: 'power3.out', duration: 0.7 },
          });

          heroTl
            .from('[data-hero-enter]', {
              y: 26,
              autoAlpha: 0,
              stagger: 0.08,
              clearProps: 'transform,opacity,visibility',
            })
            .from(
              '[data-hero-underline]',
              {
                scaleX: 0,
                duration: 0.55,
                ease: 'power2.out',
                clearProps: 'transform',
              },
              '-=0.4'
            )
            .from(
              '[data-hero-stage]',
              {
                scale: 0.96,
                autoAlpha: 0,
                duration: 0.75,
                clearProps: 'transform,opacity,visibility',
              },
              '<'
            );

          gsap.utils.toArray<HTMLElement>('[data-hero-counter]').forEach((el) => {
            const target = Number(el.dataset.heroCounter ?? '0');
            if (!Number.isFinite(target) || target === 0) return;
            const state = { value: 0 };
            gsap.to(state, {
              value: target,
              duration: 1.1,
              delay: 0.25,
              ease: 'power2.out',
              onUpdate: () => {
                el.textContent = String(Math.round(state.value));
              },
            });
          });

          // 3. Hero: Parallax scroll multi-lapisan
          const heroTrigger = {
            trigger: '[data-gsap-section="hero"]',
            start: 'top top',
            end: 'bottom top',
            scrub: 1,
          };

          gsap.fromTo(
            '[data-hero-parallax="bg"]',
            { y: 0 },
            { y: isDesktop ? 76 : 36, ease: 'none', scrollTrigger: heroTrigger }
          );
          gsap.fromTo(
            '[data-hero-parallax="back"]',
            { y: 0, rotation: isDesktop ? -2 : 0 },
            {
              y: isDesktop ? -30 : -14,
              rotation: isDesktop ? -5 : -2,
              ease: 'none',
              scrollTrigger: heroTrigger,
            }
          );
          gsap.fromTo(
            '[data-hero-parallax="card"]',
            { y: 0 },
            { y: isDesktop ? -52 : -22, ease: 'none', scrollTrigger: heroTrigger }
          );
          gsap.fromTo(
            '[data-hero-parallax="qr"]',
            { y: 0 },
            { y: isDesktop ? -88 : -32, ease: 'none', scrollTrigger: heroTrigger }
          );
          gsap.fromTo(
            '[data-hero-parallax="badge"]',
            { y: 0 },
            { y: isDesktop ? -36 : -16, ease: 'none', scrollTrigger: heroTrigger }
          );

          // Interaksi kursor halus khusus desktop memakai quickTo
          let cleanupPointer: (() => void) | undefined;
          const stageEl = pageRef.current?.querySelector<HTMLElement>('[data-hero-stage]');
          const cardLayer = stageEl?.querySelector<HTMLElement>('[data-hero-parallax="card"]');
          const qrLayer = stageEl?.querySelector<HTMLElement>('[data-hero-parallax="qr"]');

          if (isDesktop && stageEl && cardLayer && qrLayer) {
            const cardX = gsap.quickTo(cardLayer, 'x', { duration: 0.45, ease: 'power3.out' });
            const cardRotate = gsap.quickTo(cardLayer, 'rotation', {
              duration: 0.55,
              ease: 'power3.out',
            });
            const qrX = gsap.quickTo(qrLayer, 'x', { duration: 0.5, ease: 'power3.out' });

            const onPointerMove = (e: PointerEvent) => {
              const rect = stageEl.getBoundingClientRect();
              const normX = (e.clientX - rect.left) / rect.width - 0.5;
              cardX(normX * 14);
              cardRotate(normX * 1.6);
              qrX(normX * -20);
            };

            const onPointerLeave = () => {
              cardX(0);
              cardRotate(0);
              qrX(0);
            };

            stageEl.addEventListener('pointermove', onPointerMove);
            stageEl.addEventListener('pointerleave', onPointerLeave);
            cleanupPointer = () => {
              stageEl.removeEventListener('pointermove', onPointerMove);
              stageEl.removeEventListener('pointerleave', onPointerLeave);
            };
          }

          // 4. Ticker Kapabilitas: Marquee tak terbatas + offset scroll parallax
          gsap.to('[data-ticker-track]', {
            xPercent: -50,
            duration: 28,
            ease: 'none',
            repeat: -1,
          });

          gsap.fromTo(
            '[data-ticker-parallax]',
            { x: 24 },
            {
              x: isDesktop ? -72 : -36,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="ticker"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1,
              },
            }
          );

          // 5. Features Bento: Parallax latar + perbedaan kedalaman kolom kiri/kanan
          gsap.fromTo(
            '[data-bento-parallax="bg"]',
            { y: 36 },
            {
              y: -52,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="features"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1,
              },
            }
          );

          gsap.from('[data-bento-header]', {
            y: 26,
            autoAlpha: 0,
            duration: 0.65,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '[data-gsap-section="features"]',
              start: 'top 84%',
              once: true,
            },
          });

          gsap.from('[data-bento-card]', {
            scale: 0.96,
            autoAlpha: 0,
            duration: 0.7,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: '[data-gsap-section="features"]',
              start: 'top 78%',
              once: true,
            },
          });

          if (isDesktop) {
            gsap.fromTo(
              '[data-bento-parallax="left"]',
              { y: 18 },
              {
                y: -22,
                ease: 'none',
                scrollTrigger: {
                  trigger: '[data-gsap-section="features"]',
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1.1,
                },
              }
            );
            gsap.fromTo(
              '[data-bento-parallax="right"]',
              { y: -16 },
              {
                y: 24,
                ease: 'none',
                scrollTrigger: {
                  trigger: '[data-gsap-section="features"]',
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1.1,
                },
              }
            );
          }

          // 6. Workflow Showcase: Garis progres ditarik scroll + parallax kedalaman
          if (isDesktop) {
            gsap.fromTo(
              '[data-workflow-parallax="left"]',
              { y: 18 },
              {
                y: -22,
                ease: 'none',
                scrollTrigger: {
                  trigger: '[data-gsap-section="workflow"]',
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1,
                },
              }
            );
          }

          gsap.fromTo(
            '[data-workflow-line]',
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="workflow"]',
                start: 'top 70%',
                end: 'bottom 68%',
                scrub: 0.65,
              },
            }
          );

          gsap.utils.toArray<HTMLElement>('[data-workflow-parallax-card]').forEach((wrap) => {
            const innerCard = wrap.querySelector('[data-workflow-card]');
            if (innerCard) {
              gsap.from(innerCard, {
                autoAlpha: 0,
                scale: 0.97,
                duration: 0.65,
                ease: 'power3.out',
                clearProps: 'transform,opacity,visibility',
                scrollTrigger: {
                  trigger: wrap,
                  start: 'top 86%',
                  once: true,
                },
              });
            }

            gsap.fromTo(
              wrap,
              { y: isDesktop ? 24 : 12 },
              {
                y: isDesktop ? -18 : -8,
                ease: 'none',
                scrollTrigger: {
                  trigger: wrap,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1,
                },
              }
            );
          });

          // 7. Templates Showcase: Entrance stagger + parallax kolom berbeda kedalaman
          gsap.from('[data-templates-header]', {
            y: 26,
            autoAlpha: 0,
            duration: 0.65,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '[data-gsap-section="templates"]',
              start: 'top 84%',
              once: true,
            },
          });

          gsap.from('[data-template-card]', {
            scale: 0.95,
            autoAlpha: 0,
            duration: 0.7,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'opacity,visibility,transform',
            scrollTrigger: {
              trigger: '[data-gsap-section="templates"]',
              start: 'top 78%',
              once: true,
            },
          });

          const templateOffsets = isDesktop ? [-18, 22, -14, 26] : [-8, 8, -8, 8];
          gsap.utils.toArray<HTMLElement>('[data-template-col]').forEach((col, idx) => {
            const offset = templateOffsets[idx % templateOffsets.length];
            gsap.fromTo(
              col,
              { y: -offset },
              {
                y: offset,
                ease: 'none',
                scrollTrigger: {
                  trigger: '[data-gsap-section="templates"]',
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1.1,
                },
              }
            );
          });

          // 8. FAQ Section: Parallax kiri + stagger akordeon kanan
          gsap.fromTo(
            '[data-faq-parallax="left"]',
            { y: isDesktop ? 22 : 12 },
            {
              y: isDesktop ? -24 : -10,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="faq"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1.1,
              },
            }
          );

          gsap.from('[data-faq-item]', {
            y: 24,
            autoAlpha: 0,
            duration: 0.6,
            stagger: 0.07,
            ease: 'power3.out',
            clearProps: 'opacity,visibility,transform',
            scrollTrigger: {
              trigger: '[data-gsap-section="faq"]',
              start: 'top 80%',
              once: true,
            },
          });

          // 9. Donate Section: Parallax latar titik + kartu dukungan
          gsap.fromTo(
            '[data-donate-parallax="bg"]',
            { y: 40 },
            {
              y: -58,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="donate"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1,
              },
            }
          );

          gsap.from('[data-donate-card]', {
            scale: 0.96,
            autoAlpha: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity,visibility',
            scrollTrigger: {
              trigger: '[data-gsap-section="donate"]',
              start: 'top 82%',
              once: true,
            },
          });

          gsap.fromTo(
            '[data-donate-parallax="card"]',
            { y: 24 },
            {
              y: -22,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="donate"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1.1,
              },
            }
          );

          // 10. Changelog Section: Linimasa scroll scrub + stagger
          gsap.from('[data-changelog-header]', {
            y: 22,
            autoAlpha: 0,
            duration: 0.6,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '[data-gsap-section="changelog"]',
              start: 'top 84%',
              once: true,
            },
          });

          gsap.fromTo(
            '[data-changelog-line]',
            { scaleY: 0 },
            {
              scaleY: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="changelog"]',
                start: 'top 74%',
                end: 'bottom bottom',
                scrub: 0.65,
              },
            }
          );

          gsap.fromTo(
            '[data-changelog-parallax]',
            { y: 22 },
            {
              y: -18,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="changelog"]',
                start: 'top bottom',
                end: 'bottom top',
                scrub: 1.1,
              },
            }
          );

          gsap.from('[data-changelog-item]', {
            x: -20,
            autoAlpha: 0,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'opacity,visibility,transform',
            scrollTrigger: {
              trigger: '[data-gsap-section="changelog"]',
              start: 'top 78%',
              once: true,
            },
          });

          // 8. Footer Parallax: kedalaman latar dan kemunculan kolom bertahap
          gsap.fromTo(
            '[data-footer-parallax]',
            { y: -16 },
            {
              y: 16,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-gsap-section="footer"]',
                start: 'top bottom',
                end: 'bottom bottom',
                scrub: 1.0,
              },
            }
          );

          gsap.from('[data-footer-col]', {
            y: 16,
            autoAlpha: 0,
            duration: 0.55,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'opacity,visibility,transform',
            scrollTrigger: {
              trigger: '[data-gsap-section="footer"]',
              start: 'top 92%',
              once: true,
            },
          });

          // Refresh setelah font selesai dimuat
          if (document.fonts?.ready) {
            void document.fonts.ready.then(() => {
              ScrollTrigger.refresh();
            });
          }

          return () => {
            cleanupPointer?.();
          };
        }
      );

      return () => {
        mm.revert();
      };
    },
    { scope: pageRef }
  );

  // Animasi halus kartu ajakan akun tamu
  useGSAP(
    () => {
      if (user || !showSplashNotif) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-promo-toast]', {
          y: 24,
          autoAlpha: 0,
          duration: 0.55,
          delay: 0.45,
          ease: 'power3.out',
          clearProps: 'transform,opacity,visibility',
        });
      });
      return () => mm.revert();
    },
    { scope: pageRef, dependencies: [user, showSplashNotif] }
  );

  return (
    <div ref={pageRef} className="min-h-screen bg-[#f8fafc] text-zinc-900 overflow-x-clip">
      {/* Bilah Progres Scroll Halus di Tepi Atas Viewport */}
      <div
        data-scroll-progress
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] bg-blue-600 origin-left scale-x-0 z-[60] pointer-events-none will-change-transform"
      />

      {/* Kartu Ajakan Masuk Akun Tamu */}
      {!user && showSplashNotif && (
        <div
          data-promo-toast
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-6 z-50 sm:max-w-[330px] bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_18px_46px_-14px_rgba(15,23,42,0.22)] border border-zinc-200/80 p-3.5 sm:p-4"
        >
          <button
            type="button"
            onClick={() => setShowSplashNotif(false)}
            aria-label="Tutup pemberitahuan"
            className="absolute top-3 right-3 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-start gap-3">
            <div className="bg-blue-50 border border-blue-100 p-1.5 rounded-xl shrink-0">
              <Lottie animationData={loginAnimation} loop={true} className="w-9 h-9" />
            </div>
            <div className="min-w-0 pr-4">
              <h3 className="font-home-display font-bold text-xs sm:text-sm text-zinc-900 mb-0.5">
                Simpan Riwayat &amp; Kredit Ekstra
              </h3>
              <p className="text-xs text-zinc-600 leading-snug mb-2.5">
                Masuk gratis untuk menyimpan progres CV &amp; QR di cloud serta mendapat kredit ekstra.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors text-center cursor-pointer whitespace-nowrap"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="flex-1 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 border border-zinc-200 text-xs font-semibold rounded-lg transition-colors text-center cursor-pointer whitespace-nowrap"
                >
                  Daftar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <HeroSection
        onStartBuilder={() => navigate('/builder')}
        onExploreTemplates={() =>
          templatesSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
        }
        onOpenQRGenerator={() => navigate('/qr-generator')}
      />

      <CapabilityTicker />

      <FeaturesBentoSection
        onStartBuilder={() => navigate('/builder')}
        onOpenAccount={() => navigate(user ? '/my-resumes' : '/register')}
      />

      <WorkflowParallaxSection />

      <TemplatesShowcaseSection
        sectionRef={templatesSectionRef}
        onNavigate={(path) => navigate(path)}
      />

      <GuidesPreviewSection />

      <FaqSection onLayoutChange={handleRefreshScrollTriggers} />

      <DonateSection onLayoutChange={handleRefreshScrollTriggers} />

      <ChangelogSection onLayoutChange={handleRefreshScrollTriggers} />

      <FooterSection onScrollToSection={scrollToSection} />
    </div>
  );
}
