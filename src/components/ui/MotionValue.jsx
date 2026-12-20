import { useLayoutEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';

export default function MotionValue({ value, motionOrder }) {
  const display = useRef(null);
  const previous = useRef({ value, motionOrder });
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = { value, motionOrder };
    if (reducedMotion || before.value === value || !display.current?.animate) return;

    const direction = motionOrder < before.motionOrder ? -1 : 1;
    const digits = [...display.current.querySelectorAll('.motion-digit-ink')];
    const oldDigits = before.value.match(/\d/g) ?? [];
    const animations = [];

    if (!digits.length || !oldDigits.length) {
      animations.push(display.current.animate(
        [{ opacity: 0.5, transform: 'translateY(0.22em)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 220, easing: 'ease-out' },
      ));
    } else {
      digits.forEach((digit, index) => {
        const oldIndex = index + oldDigits.length - digits.length;
        if (digit.textContent === oldDigits[oldIndex]) return;
        animations.push(digit.animate(
          [
            { opacity: 0.3, transform: `translateY(${direction * 0.8}em)` },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 235, delay: Math.min(index * 14, 56), fill: 'backwards', easing: 'cubic-bezier(.19, 1, .35, 1)' },
        ));
      });
    }

    return () => animations.forEach((animation) => animation.cancel());
  }, [value, motionOrder, reducedMotion]);

  return (
    <span className="motion-value">
      <span className="sr-only">{value}</span>
      <span className="motion-digits" aria-hidden="true" ref={display}>
        {value.split(/(\d)/).filter(Boolean).map((part, index) => (
          /^\d$/.test(part)
            ? <span key={index} className="motion-digit"><span className="motion-digit-ink">{part}</span></span>
            : part
        ))}
      </span>
    </span>
  );
}
