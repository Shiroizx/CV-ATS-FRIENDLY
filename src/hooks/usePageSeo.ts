import { useEffect } from 'react';
import { applyDocumentSeo } from '../lib/seo';
import type { PageSeoMeta } from '../lib/seo';

export function usePageSeo(
  pathname: string,
  overrides?: Partial<PageSeoMeta>,
  depKey?: string
): void {
  useEffect(() => {
    applyDocumentSeo(pathname, overrides);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, depKey]);
}
