import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { sendVisitorBeacon } from '../lib/visitorTracker';

interface VisitorTrackerProps {
  overridePath?: string;
}

/**
 * Komponen non-visual yang melacak kunjungan halaman user & guest serta mengumpulkan
 * bukti interaksi manusia (pointer/touch/scroll/keydown) untuk memisahkan traffic asli vs bot.
 */
export default function VisitorTracker({ overridePath }: VisitorTrackerProps) {
  const location = useLocation();
  const { user } = useAuth();
  const currentPath = overridePath || location.pathname || '/';

  const startTimeRef = useRef<number>(0);
  const interactionCountRef = useRef<number>(0);
  const verifiedSentRef = useRef<boolean>(false);
  const lastTrackedPathRef = useRef<string>('');
  const lastTrackedUserRef = useRef<string>('');

  const getElapsedSeconds = () => {
    if (!startTimeRef.current) return 0;
    return Math.max(0, Math.round((Date.now() - startTimeRef.current) / 1000));
  };

  useEffect(() => {
    if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }

    if (currentPath.startsWith('/admin')) return;

    const uid = user?.id || '';
    const pathChanged = lastTrackedPathRef.current !== currentPath;
    const authChanged = lastTrackedUserRef.current !== uid;

    if (!pathChanged && !authChanged) return;

    lastTrackedPathRef.current = currentPath;
    lastTrackedUserRef.current = uid;

    const timerId = window.setTimeout(() => {
      void sendVisitorBeacon({
        eventType: pathChanged ? 'pageview' : 'verify_human',
        path: currentPath,
        interactionEvents: interactionCountRef.current,
        activeSeconds: getElapsedSeconds(),
      });
    }, 250);

    return () => window.clearTimeout(timerId);
  }, [currentPath, user?.id]);

  useEffect(() => {
    if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }
    if (currentPath.startsWith('/admin')) return;

    const handleInteraction = () => {
      interactionCountRef.current = Math.min(200, interactionCountRef.current + 1);

      if (!verifiedSentRef.current) {
        verifiedSentRef.current = true;
        void sendVisitorBeacon({
          eventType: 'verify_human',
          path: lastTrackedPathRef.current || currentPath,
          interactionEvents: interactionCountRef.current,
          activeSeconds: Math.max(2, getElapsedSeconds()),
        });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && verifiedSentRef.current) {
        void sendVisitorBeacon({
          eventType: 'heartbeat',
          path: lastTrackedPathRef.current || currentPath,
          interactionEvents: interactionCountRef.current,
          activeSeconds: getElapsedSeconds(),
        });
      }
    };

    window.addEventListener('pointerdown', handleInteraction, { passive: true });
    window.addEventListener('touchstart', handleInteraction, { passive: true });
    window.addEventListener('keydown', handleInteraction, { passive: true });
    window.addEventListener('scroll', handleInteraction, { passive: true });
    window.addEventListener('mousemove', handleInteraction, { passive: true, once: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pointerdown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('scroll', handleInteraction);
      window.removeEventListener('mousemove', handleInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentPath]);

  return null;
}
