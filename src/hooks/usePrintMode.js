import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export function usePrintMode() {
  const [printing, setPrinting] = useState(() => window.matchMedia('print').matches);

  useEffect(() => {
    const media = window.matchMedia('print');
    let nativePrint = false;
    const update = () => setPrinting(nativePrint || media.matches);
    // Native print captures the document immediately after beforeprint returns.
    const beforePrint = () => {
      nativePrint = true;
      flushSync(update);
    };
    const afterPrint = () => {
      nativePrint = false;
      update();
    };
    media.addEventListener('change', update);
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, []);

  return printing;
}
