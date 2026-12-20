import { useCallback, useEffect, useRef, useState } from 'react';
import { calculators, isCalculator } from '../utils/calculators.js';

const legacyKey = 'money2bank.scenarios.v1';
const keyPrefix = 'money2bank.scenario.v2.';

function read(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

export function useSavedScenarios() {
  const [saved, setSaved] = useState(() => {
    const legacy = read(legacyKey);
    return Object.fromEntries(Object.keys(calculators).map((type) => [
      type, read(`${keyPrefix}${type}`) ?? legacy?.[type],
    ]));
  });
  const pending = useRef(new Map());
  const timer = useRef();

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    for (const [type, inputs] of pending.current) {
      try {
        window.localStorage.setItem(`${keyPrefix}${type}`, JSON.stringify(inputs));
      } catch {
        // Continue to use the in-memory scenario when storage is unavailable.
      }
    }
    pending.current.clear();
  }, []);

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== window.localStorage || !event.key?.startsWith(keyPrefix)) return;
      const type = event.key.slice(keyPrefix.length);
      if (!isCalculator(type) || pending.current.has(type)) return;
      // Read the current value in case another write was queued after this event.
      const inputs = read(event.key);
      setSaved((previous) => ({ ...previous, [type]: inputs }));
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

  function save(type, inputs) {
    pending.current.set(type, inputs);
    setSaved((previous) => ({ ...previous, [type]: inputs }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 180);
  }

  return [saved, save];
}
