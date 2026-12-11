import { useEffect, useState } from 'react';
import { getCachedMediaUrl, isMediaRef, resolveMediaDisplayUrl } from './mediaStore';

/**
 * Resolves either a direct `data:image/...` URL or an IndexedDB `media:med-...`
 * reference into a renderable `blob:` / `data:` URL for the currently mounted block.
 */
export function useMediaUrl(src) {
  const [resolvedUrl, setResolvedUrl] = useState(() => getCachedMediaUrl(src));

  useEffect(() => {
    const syncUrl = getCachedMediaUrl(src);
    if (syncUrl || !src || !isMediaRef(src)) {
      setResolvedUrl(syncUrl);
      return undefined;
    }

    let cancelled = false;
    resolveMediaDisplayUrl(src)
      .then((url) => {
        if (!cancelled) setResolvedUrl(url);
      })
      .catch(() => {
        if (!cancelled) setResolvedUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return resolvedUrl;
}
