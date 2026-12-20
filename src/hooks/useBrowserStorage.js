import { useEffectEvent, useLayoutEffect, useState } from 'react';

export function useBrowserStorage(storageName, key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const existing = window[storageName].getItem(key);
      return existing === null ? initialValue : JSON.parse(existing);
    } catch {
      return initialValue;
    }
  });

  const persist = useEffectEvent(() => {
    try {
      window[storageName].setItem(key, JSON.stringify(value));
    } catch {
      // The workspace remains usable when browser storage is unavailable.
    }
  });

  useLayoutEffect(() => {
    const timer = window.setTimeout(() => persist(), 180);
    return () => window.clearTimeout(timer);
  }, [storageName, key, value]);

  useLayoutEffect(() => {
    const flush = () => persist();
    const flushIfHidden = () => { if (document.hidden) flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushIfHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushIfHidden);
    };
  }, []);

  return [value, setValue];
}
