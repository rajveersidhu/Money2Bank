import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const legacyKey = 'money2bank.scenarios.v1';
const keyPrefix = 'money2bank.scenario.v2.';
const sharedKeyPrefix = 'money2bank.sharedScenario.v1.';

function read(key) {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? undefined : JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function useSavedScenarios(type, sharedLink) {
  const key = sharedLink ? `${sharedKeyPrefix}${sharedLink}` : `${keyPrefix}${type}`;
  const initial = useMemo(() => {
    const stored = read(key);
    return sharedLink ? stored : stored ?? read(legacyKey)?.[type];
  }, [key, sharedLink, type]);
  const [saved, setSaved] = useState({});
  const pending = useRef(new Map());
  const timer = useRef();

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    for (const [storageKey, inputs] of pending.current) {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(inputs));
      } catch {
        // Continue to use the in-memory scenario when storage is unavailable.
      }
    }
    pending.current.clear();
  }, []);

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== window.localStorage ||
          (!event.key?.startsWith(keyPrefix) && !event.key?.startsWith(sharedKeyPrefix)) ||
          pending.current.has(event.key)) return;
      // Read the current value in case another write was queued after this event.
      const inputs = read(event.key);
      setSaved((previous) => ({ ...previous, [event.key]: inputs }));
    }
    const flushIfHidden = () => { if (document.hidden) flush(); };
    window.addEventListener('storage', sync);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushIfHidden);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushIfHidden);
    };
  }, [flush]);

  const save = useCallback((inputs) => {
    pending.current.set(key, inputs);
    setSaved((previous) => ({ ...previous, [key]: inputs }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 180);
  }, [key, flush]);

  return [Object.hasOwn(saved, key) ? saved[key] : initial, save];
}
