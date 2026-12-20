import { memo, useEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';

export default memo(function MotionValue({ value, motionOrder }) {
  const display = useRef(null);
  const previous = useRef({ value, motionOrder });
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const before = previous.current;
    previous.current = { value, motionOrder };
    const element = display.current;
    if (reducedMotion || before.value === value || !element?.animate) return;

    // During rapid edits the text stays live. Animate the settled amount once.
    const direction = motionOrder < before.motionOrder ? -1 : 1;
    let animation;
    const timer = window.setTimeout(() => {
      animation = element.animate(
        [{ opacity: 0.75, transform: `translateY(${direction * 0.18}em)` }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 170, easing: 'ease-out' },
      );
    }, 90);

    return () => {
      window.clearTimeout(timer);
      animation?.cancel();
    };
  }, [value, motionOrder, reducedMotion]);

  return (
    <span className="motion-value">
      <span className="sr-only">{value}</span>
      <span className="motion-digits" aria-hidden="true" ref={display}>{value}</span>
    </span>
  );
});
