import { lazy, Suspense, useId } from 'react';
import { mortgageFrequencies } from '../../utils/calculators.js';

const GlassLens = lazy(() => import('../../vendor/liquid-glass/glass-lens.tsx'));

const arrowSteps = new Map([
  ['ArrowLeft', -1],
  ['ArrowUp', -1],
  ['ArrowRight', 1],
  ['ArrowDown', 1],
]);

export default function PaymentFrequency({ value, onChange }) {
  const labelId = useId();

  function moveSelection(event) {
    const step = arrowSteps.get(event.key);
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();

    const options = [...event.currentTarget.querySelectorAll('[role="radio"]')];
    const index = options.indexOf(event.target);
    const next = step
      ? (index + step + options.length) % options.length
      : event.key === 'Home' ? 0 : options.length - 1;
    options[next].click();
  }

  return (
    <fieldset className="frequency">
      <legend id={labelId}>Payment frequency</legend>
      <div className="frequency-track">
        <div className="segmented" data-glass-host="" role="radiogroup" aria-labelledby={labelId} onKeyDown={moveSelection}>
          <Suspense fallback={null}>
            <GlassLens value={value} orientation="horizontal" />
          </Suspense>
          {mortgageFrequencies.map(([frequency, label]) => {
            const selected = frequency === value;
            return (
              <button
                key={frequency}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={(event) => {
                  event.currentTarget.focus();
                  if (!selected) onChange(frequency);
                }}
              >
                {selected && <span className="frequency-highlight" data-glass-highlight="" aria-hidden="true" />}
                <span className="frequency-label">
                  {frequency === 'biweekly' ? <><span>Accelerated</span>{' '}<span>biweekly</span></> : label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </fieldset>
  );
}
