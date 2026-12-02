export function getTurnstileSiteKey(): string {
  return (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
}

export function isTurnstileConfigured(): boolean {
  return getTurnstileSiteKey().length > 0;
}
