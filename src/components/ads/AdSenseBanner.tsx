import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ADSENSE_CLIENT_ID,
  AD_PLACEMENT_SPECS,
  type AdSensePlacement,
  isAdAllowedOnPathname,
  resolveAdSenseSlotId,
} from '../../lib/adsenseConfig.ts';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSenseBannerProps {
  placement: AdSensePlacement;
  className?: string;
  compact?: boolean;
  onLayoutChange?: () => void;
}

/**
 * Komponen unit iklan Google AdSense responsif.
 * Hanya merender slot manual jika ID unit (`VITE_ADSENSE_SLOT_*` atau `VITE_ADSENSE_SLOT_DEFAULT`) sudah diisi
 * agar tidak menampilkan kotak kosong atau memicu pelanggaran kebijakan AdSense.
 */
export default function AdSenseBanner({
  placement,
  className = '',
  compact = false,
  onLayoutChange,
}: AdSenseBannerProps) {
  const { pathname } = useLocation();
  const slotId = resolveAdSenseSlotId(
    placement,
    import.meta.env as unknown as Record<string, unknown>
  );
  const allowedRoute = isAdAllowedOnPathname(pathname);
  const spec = AD_PLACEMENT_SPECS[placement];

  const insRef = useRef<HTMLModElement | null>(null);
  const pushedKeyRef = useRef<string | null>(null);
  const [unfilledKey, setUnfilledKey] = useState<string | null>(null);

  const renderKey = `${placement}:${slotId ?? ''}:${pathname}`;
  const isUnfilled = unfilledKey === renderKey;

  useEffect(() => {
    if (!slotId || !allowedRoute) return;
    const insEl = insRef.current;
    if (!insEl) return;

    const alreadyInitialized = insEl.getAttribute('data-adsbygoogle-status') === 'done';
    if (!alreadyInitialized && pushedKeyRef.current !== renderKey) {
      pushedKeyRef.current = renderKey;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Abaikan error skrip pihak ketiga bila terblokir ad-blocker klien
      }
    }

    const observer = new MutationObserver(() => {
      const adStatus = insEl.getAttribute('data-ad-status');
      if (adStatus === 'unfilled') {
        setUnfilledKey(renderKey);
        onLayoutChange?.();
      } else if (adStatus === 'filled') {
        setUnfilledKey((prev) => (prev === renderKey ? null : prev));
        onLayoutChange?.();
      }
    });

    observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });
    return () => observer.disconnect();
  }, [slotId, allowedRoute, renderKey, onLayoutChange]);

  if (!slotId || !allowedRoute || isUnfilled) {
    return null;
  }

  return (
    <aside
      aria-label={spec.label}
      data-ad-placement={placement}
      className={`print:hidden w-full rounded-[20px] border border-[#E9EDF7] bg-white/95 shadow-[0px_14px_32px_rgba(112,144,176,0.08)] overflow-hidden ${
        compact ? 'p-2.5' : 'p-3 sm:p-4'
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#A3AED0]">
          Iklan
        </span>
      </div>
      <div className={`w-full overflow-hidden rounded-xl bg-[#F8FAFC] ${spec.minHeightClass}`}>
        <ins
          ref={insRef}
          key={renderKey}
          className="adsbygoogle"
          style={{ display: 'block', width: '100%' }}
          data-ad-client={ADSENSE_CLIENT_ID}
          data-ad-slot={slotId}
          data-ad-format={spec.format}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
