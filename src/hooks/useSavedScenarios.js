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

function wasReset(entry, stored) {
  return entry && !entry.reset && entry.resetId !== stored?.resetId;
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

  const flushScenario = useCallback((storageKey) => {
    const entry = pending.current.get(storageKey);
    if (!entry) return;
    const stored = read(storageKey);
    const resetElsewhere = wasReset(entry, stored);
    let inputs = stored;
    // Reapply pending edits if another tab saved this scenario in the meantime.
    if (!resetElsewhere) {
      inputs = JSON.stringify(stored) === entry.baseline
        ? entry.inputs : entry.updates.reduce((current, update) => update(current), stored);
    }
    try {
      if (!resetElsewhere && inputs !== undefined) window.localStorage.setItem(storageKey, JSON.stringify(inputs));
    } catch {
      // Continue to use the in-memory scenario when storage is unavailable.
    }
    pending.current.delete(storageKey);
    setSaved((previous) => ({ ...previous, [storageKey]: inputs }));
  }, []);

  const flush = useCallback((useLocks) => {
    window.clearTimeout(timer.current);
    for (const storageKey of pending.current.keys()) {
      if (useLocks && window.navigator.locks) {
        const write = () => flushScenario(storageKey);
        window.navigator.locks.request(storageKey, write).catch(write);
      } else {
        flushScenario(storageKey);
      }
    }
  }, [flushScenario]);

  useEffect(() => {
    function sync(event) {
      if (event.storageArea !== window.localStorage ||
          (!event.key?.startsWith(keyPrefix) && !event.key?.startsWith(sharedKeyPrefix))) return;
      // Read the current value in case another write was queued after this event.
      const inputs = read(event.key);
      const entry = pending.current.get(event.key);
      if (entry && !wasReset(entry, inputs)) return;
      pending.current.delete(event.key);
      setSaved((previous) => ({ ...previous, [event.key]: inputs }));
    }
    const flushOnClose = () => flush(false);
    const flushIfHidden = () => { if (document.hidden) flush(true); };
    window.addEventListener('storage', sync);
    window.addEventListener('pagehide', flushOnClose);
    document.addEventListener('visibilitychange', flushIfHidden);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pagehide', flushOnClose);
      document.removeEventListener('visibilitychange', flushIfHidden);
    };
  }, [flush]);

  const savedInputs = Object.hasOwn(saved, key) ? saved[key] : initial;
  const queueSave = useCallback((update, reset = false, immediate = false) => {
    let entry = reset ? undefined : pending.current.get(key);
    if (!entry) {
      const stored = read(key);
      // The action may have come from a form that has yet to receive a remote reset.
      if (!reset && stored !== undefined && stored?.resetId !== savedInputs?.resetId) {
        setSaved((previous) => ({ ...previous, [key]: stored }));
        return;
      }
      entry = {
        baseline: JSON.stringify(stored),
        inputs: stored === undefined ? savedInputs : stored,
        resetId: stored?.resetId,
        reset,
        updates: [],
      };
    }
    const inputs = update(entry.inputs);
    if (inputs === entry.inputs) return;
    entry.inputs = inputs;
    entry.updates.push(update);
    pending.current.set(key, entry);
    setSaved((previous) => ({ ...previous, [key]: inputs }));
    window.clearTimeout(timer.current);
    if (reset || immediate) flush(true);
    else timer.current = window.setTimeout(() => flush(true), 180);
  }, [key, savedInputs, flush]);

  const save = useCallback((edit, immediate) => {
    queueSave((current) => {
      const next = edit(current);
      return next !== current && current?.resetId !== undefined ? { ...next, resetId: current.resetId } : next;
    }, false, immediate);
  }, [queueSave]);

  const reset = useCallback((defaults) => {
    const inputs = { ...defaults, resetId: window.crypto.randomUUID() };
    queueSave(() => inputs, true);
  }, [queueSave]);

  return [savedInputs, save, reset];
}
