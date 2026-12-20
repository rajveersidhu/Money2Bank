import { startTransition, useEffect, useState } from 'react';
import { usePrintMode } from '../../hooks/usePrintMode.js';
import { lineStyles } from './chartStyles.js';

export default function ChartFrame({ viewportTarget, series, label, children }) {
  const [nearViewport, setNearViewport] = useState(() => !('IntersectionObserver' in window));
  const printing = usePrintMode();

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      startTransition(() => setNearViewport(entry.isIntersecting));
    }, { rootMargin: '220px 0px' });
    // Observe the card itself so skipped chart contents don't need to be measured.
    observer.observe(viewportTarget.current);
    return () => observer.disconnect();
  }, [viewportTarget]);

  const showPlot = nearViewport || printing;
  return (
    <>
      <ul className="chart-legend" aria-label="Chart legend">
        {series.map(({ name, selected, pattern }, index) => (
          <li key={name} data-selected={selected}>
            <i className="series-key" data-pattern={pattern ?? lineStyles[index].pattern} aria-hidden="true" />
            {name}
            {selected && <span className="sr-only"> (selected)</span>}
          </li>
        ))}
      </ul>
      <div className="chart-canvas" role={showPlot ? undefined : 'img'} aria-label={showPlot ? undefined : label}>
        {showPlot && children(printing)}
      </div>
    </>
  );
}
