import { useId, useRef } from 'react';
import { mortgageFrequencies } from '../../utils/calculators.js';

const arrowSteps = new Map([
  ['ArrowLeft', -1],
  ['ArrowUp', -1],
  ['ArrowRight', 1],
  ['ArrowDown', 1],
]);

export default function PaymentFrequency({ value, onChange }) {
  const labelId = useId();
  const gesture = useRef(null);
  const selectedIndex = mortgageFrequencies.findIndex(([frequency]) => frequency === value);

  function choose(button, frequency) {
    button.focus({ preventScroll: true });
    if (frequency !== value) onChange(frequency);
  }

  function moveSelection(event) {
    const step = arrowSteps.get(event.key);
    if (!step && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();

    const options = [...event.currentTarget.querySelectorAll('[role="radio"]')];
    const index = options.indexOf(event.target);
    const next = step
      ? (index + step + options.length) % options.length
      : event.key === 'Home' ? 0 : options.length - 1;
    choose(options[next], mortgageFrequencies[next][0]);
  }

  function startDrag(event) {
    if (event.button !== 0 || gesture.current) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, index: null };
  }

  function moveDrag(event) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    const group = event.currentTarget;
    if (drag.index === null) {
      const dx = Math.abs(event.clientX - drag.x);
      if (dx < 8 || dx <= Math.abs(event.clientY - drag.y)) return;
      const { left, width } = group.getBoundingClientRect();
      drag.left = left;
      drag.width = width;
      group.setPointerCapture(event.pointerId);
      group.setAttribute('data-dragging', '');
    }
    const count = mortgageFrequencies.length;
    const index = Math.max(0, Math.min(count - 1, Math.floor((event.clientX - drag.left) / drag.width * count)));
    if (index === drag.index) return;
    drag.index = index;
    group.style.setProperty('--frequency-preview', index);
  }

  function finishDrag(event) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId) return;
    const group = event.currentTarget;
    gesture.current = null;
    group.removeAttribute('data-dragging');
    group.style.removeProperty('--frequency-preview');
    if (drag.index !== null && event.type === 'pointerup') {
      choose(group.querySelectorAll('[role="radio"]')[drag.index], mortgageFrequencies[drag.index][0]);
    }
  }

  return (
    <fieldset className="frequency">
      <legend id={labelId}>Payment frequency</legend>
      <div className="frequency-track">
        <div
          className="segmented"
          role="radiogroup"
          aria-labelledby={labelId}
          style={{ '--frequency-index': selectedIndex }}
          onKeyDown={moveSelection}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={(event) => { if (event.target === event.currentTarget) finishDrag(event); }}
          onPointerLeave={(event) => { if (gesture.current?.index === null) finishDrag(event); }}
        >
          <span className="frequency-highlight" aria-hidden="true" />
          {mortgageFrequencies.map(([frequency, label]) => {
            const selected = frequency === value;
            return (
              <button
                key={frequency}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={(event) => choose(event.currentTarget, frequency)}
              >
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
