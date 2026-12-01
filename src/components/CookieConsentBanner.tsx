import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Cookie, X } from 'lucide-react';
import { extractQRSubdomainFromHostname } from '../lib/qrHelpers';

const COOKIE_CONSENT_KEY = 'freebuildcv_cookie_consent_v1';

export default function CookieConsentBanner() {
  const location = useLocation();
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch {
      return false;
    }
  });

  const isQRSubdomain =
    typeof window !== 'undefined' &&
    Boolean(extractQRSubdomainFromHostname(window.location.hostname));

  const isHiddenRoute =
    location.pathname.startsWith('/q/') ||
    location.pathname === '/partner-logout' ||
    isQRSubdomain;

  useEffect(() => {
    const handleOpen = () => setVisible(true);
    window.addEventListener('freebuild:open-cookie-banner', handleOpen);
    return () => window.removeEventListener('freebuild:open-cookie-banner', handleOpen);
  }, []);

  const saveChoice = (choice: 'all' | 'essential') => {
    try {
      localStorage.setItem(
        COOKIE_CONSENT_KEY,
        JSON.stringify({ choice, updatedAt: new Date().toISOString() })
      );
    } catch {
      // Abaikan bila localStorage tidak tersedia
    }
    setVisible(false);
  };

  if (!visible || isHiddenRoute) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-label="Preferensi Cookie"
      className="fixed bottom-3 left-3 right-3 sm:left-6 sm:right-auto sm:max-w-md z-[55] print:hidden"
    >
      <div className="bg-white/95 backdrop-blur-md border border-zinc-200/90 rounded-2xl shadow-[0_18px_46px_-14px_rgba(15,23,42,0.22)] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-zinc-900 font-home-display font-bold text-sm">
            <span className="w-7 h-7 rounded-lg bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Cookie className="w-4 h-4" />
            </span>
            <span>Penggunaan Cookie &amp; Privasi</span>
          </div>
          <button
            type="button"
            onClick={() => saveChoice('essential')}
            aria-label="Tutup banner cookie"
            className="text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs text-zinc-600 leading-relaxed">
          Kami memakai penyimpanan esensial untuk draf CV &amp; kuota harian, serta cookie pihak ketiga (termasuk Google AdSense) untuk mendukung layanan gratis. Pelajari di{' '}
          <Link to="/cookies" className="text-blue-600 hover:underline font-medium">
            Kebijakan Cookie
          </Link>{' '}
          &amp;{' '}
          <Link to="/privacy" className="text-blue-600 hover:underline font-medium">
            Privasi
          </Link>
          .
        </p>

        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => saveChoice('essential')}
            className="flex-1 py-2 px-3 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Hanya Esensial
          </button>
          <button
            type="button"
            onClick={() => saveChoice('all')}
            className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Terima Semua
          </button>
        </div>
      </div>
    </div>
  );
}
