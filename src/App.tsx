import { Component, lazy, Suspense, useCallback, useState } from "react";
import type { ComponentType, ErrorInfo, ReactNode } from "react";
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { AnimatePresence } from "motion/react";
import "animate.css";
import "sweetalert2/dist/sweetalert2.min.css";
import Navbar from "./components/Navbar";
import SplashScreen from "./components/SplashScreen";
import MainPage from "./pages/MainPage";
import CVBuilderPage from "./pages/CVBuilderPage";
import CreativeManagementBuilderPage from "./pages/CreativeManagementBuilderPage";
import PortfolioBuilderPage from "./pages/PortfolioBuilderPage";
import DonatePage from "./pages/DonatePage";
import ChangelogPage from "./pages/ChangelogPage";

import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import EmailConfirmedPage from "./pages/EmailConfirmedPage";
import SettingsPage from "./pages/SettingsPage";
import { AuthProvider } from "./contexts/AuthContext";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import MyResumesPage from "./pages/MyResumesPage";
import DownloadHistoryPage from "./pages/DownloadHistoryPage";
import TermsPage from "./pages/TermsPage";
import PrivacyPage from "./pages/PrivacyPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import CookiesPage from "./pages/CookiesPage";
import CareerGuidesIndexPage from "./pages/CareerGuidesIndexPage";
import CareerGuideDetailPage from "./pages/CareerGuideDetailPage";
import NotFoundPage from "./pages/NotFoundPage";
import CookieConsentBanner from "./components/CookieConsentBanner";
import VisitorTracker from "./components/VisitorTracker";
import AdminRoute from "./components/AdminRoute";
import ProtectedRoute from "./components/ProtectedRoute";
import { extractQRHostTargetFromHostname } from "./lib/qrHelpers";
import { usePageSeo } from "./hooks/usePageSeo";

function RouteSeoManager() {
  const { pathname } = useLocation();
  usePageSeo(pathname);
  return null;
}

function lazyWithRetry<P extends object>(
  importer: () => Promise<{ default: ComponentType<P> }>,
  cacheKey: string
) {
  return lazy(async () => {
    const storageKey = `lazy_retry_${cacheKey}`;
    try {
      const loaded = await importer();
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(storageKey);
      }
      return loaded;
    } catch (err) {
      if (typeof window !== "undefined") {
        const lastAttempt = Number(sessionStorage.getItem(storageKey) || "0");
        const now = Date.now();
        if (!lastAttempt || now - lastAttempt > 10_000) {
          sessionStorage.setItem(storageKey, String(now));
          window.location.reload();
          return new Promise<never>(() => {});
        }
      }
      throw err;
    }
  });
}

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Route render error:", error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="min-h-[calc(100dvh-4rem)] flex items-center justify-center bg-[#f8fafc] px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-2xl border border-zinc-200 p-7 shadow-sm text-center">
          <h2 className="text-lg font-bold text-zinc-900 mb-2">
            Halaman gagal dimuat
          </h2>
          <p className="text-sm text-zinc-600 mb-5 leading-relaxed">
            Modul halaman mengalami pembaruan cache atau koneksi terputus. Silakan muat ulang halaman.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Muat Ulang Halaman
            </button>
            <a
              href="/"
              className="px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-sm font-semibold transition-colors"
            >
              Kembali ke Beranda
            </a>
          </div>
        </div>
      </div>
    );
  }
}

const QRGeneratorPage = lazyWithRetry(() => import("./pages/QRGeneratorPage"), "qr-generator");
const PublicQRViewerPage = lazyWithRetry(() => import("./pages/PublicQRViewerPage"), "qr-public");
const MyQRCodesPage = lazyWithRetry(() => import("./pages/MyQRCodesPage"), "my-qr-codes");
const PartnerLogoutPage = lazyWithRetry(() => import("./pages/PartnerLogoutPage"), "partner-logout");
const CVReviewPage = lazyWithRetry(() => import("./pages/CVReviewPage"), "cv-review");

const SPLASH_STORAGE_KEY = "freebuildcv_splash_seen";

function shouldShowInitialSplash(): boolean {
  if (typeof window === "undefined") return false;
  if (window.location.pathname !== "/") return false;
  try {
    return window.sessionStorage.getItem(SPLASH_STORAGE_KEY) !== "1";
  } catch {
    return true;
  }
}

function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowInitialSplash());

  const handleSplashComplete = useCallback(() => {
    try {
      window.sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
    } catch {
      // Abaikan jika sessionStorage dibatasi
    }
    setShowSplash(false);
  }, []);

  const qrHostTarget =
    typeof window !== "undefined"
      ? extractQRHostTargetFromHostname(window.location.hostname)
      : null;

  if (qrHostTarget) {
    return (
      <AuthProvider>
        <Router>
          <VisitorTracker overridePath={`/q/${qrHostTarget.shortCode}`} />
          <RouteErrorBoundary>
            <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
              <PublicQRViewerPage
                overrideShortCode={qrHostTarget.shortCode}
                overrideDomain={qrHostTarget.domain}
              />
            </Suspense>
          </RouteErrorBoundary>
        </Router>
        <Analytics />
      </AuthProvider>
    );
  }

  return (
    <AuthProvider>
      <AnimatePresence mode="wait">
        {showSplash && (
          <SplashScreen key="splash" onComplete={handleSplashComplete} />
        )}
      </AnimatePresence>
      <Router>
        <RouteSeoManager />
        <VisitorTracker />
        <Navbar />
        <RouteErrorBoundary>
          <Routes>
          <Route path="/" element={<MainPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/email-confirmed" element={<EmailConfirmedPage />} />
          <Route path="/builder" element={<CVBuilderPage />} />
          <Route path="/cv-builder/:id?" element={<CVBuilderPage />} />
          <Route path="/builder/creative-management/:id?" element={<CreativeManagementBuilderPage />} />
          <Route path="/builder/portfolio/:id?" element={<PortfolioBuilderPage />} />
          <Route
            path="/cek-cv"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#F4F7FE]" />}>
                <CVReviewPage />
              </Suspense>
            }
          />
          <Route path="/my-resumes" element={<ProtectedRoute><MyResumesPage /></ProtectedRoute>} />
          <Route
            path="/qr-generator"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
                <QRGeneratorPage />
              </Suspense>
            }
          />
          <Route
            path="/qr-generator/:id"
            element={
              <ProtectedRoute>
                <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
                  <QRGeneratorPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-qr-codes"
            element={
              <ProtectedRoute>
                <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
                  <MyQRCodesPage />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/q/:shortCode"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
                <PublicQRViewerPage />
              </Suspense>
            }
          />
          <Route
            path="/partner-logout"
            element={
              <Suspense fallback={<div className="min-h-screen bg-[#f7f9fc]" />}>
                <PartnerLogoutPage />
              </Suspense>
            }
          />
          <Route path="/download-history" element={<ProtectedRoute><DownloadHistoryPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
          <Route path="/donate" element={<DonatePage />} />
          <Route path="/changelog" element={<ChangelogPage />} />
          <Route path="/panduan" element={<CareerGuidesIndexPage />} />
          <Route path="/panduan/:slug" element={<CareerGuideDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/about-us" element={<Navigate to="/about" replace />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/contact-us" element={<Navigate to="/contact" replace />} />
          <Route path="/cookies" element={<CookiesPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </RouteErrorBoundary>
        <CookieConsentBanner />
      </Router>
      <Analytics />
    </AuthProvider>
  );
}

export default App;
