import { useEffect, useState } from 'react';

export function useBrowserStorage(storageName, key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const existing = window[storageName].getItem(key);
      return existing === null ? initialValue : JSON.parse(existing);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window[storageName].setItem(key, JSON.stringify(value));
    } catch {
      // The workspace remains usable when browser storage is unavailable.
    }
  }, [storageName, key, value]);

  return [value, setValue];
}
