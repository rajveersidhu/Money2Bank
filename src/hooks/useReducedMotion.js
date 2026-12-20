import { useSyncExternalStore } from 'react';

const query = '(prefers-reduced-motion: reduce), print';

function subscribe(onChange) {
  const preference = window.matchMedia(query);
  preference.addEventListener('change', onChange);
  return () => preference.removeEventListener('change', onChange);
}

function getPreference() {
  return window.matchMedia(query).matches;
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, getPreference, () => true);
}
