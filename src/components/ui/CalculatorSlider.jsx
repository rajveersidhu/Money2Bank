import { useRef } from 'react';

export default function CalculatorSlider({ label, formatValue, min, max, step, value, onChange }) {
  const touch = useRef(null);
  const progress = max > min ? 100 * (value - min) / (max - min) : 0;
  const ticks = (value - min) / step;
  const offStep = Math.abs(ticks - Math.round(ticks)) > 1e-7;

  function moveToTick(tick) {
    const snapped = Number((min + tick * step).toFixed(4));
    const next = Math.min(max, Math.max(min, snapped));
    if (next !== value) onChange(next);
  }

  function alignKeyboard(event) {
    if (!offStep || event.altKey || event.ctrlKey || event.metaKey) return;
    const offset = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key];
    if (!offset) return;
    event.preventDefault();
    moveToTick(offset > 0 ? Math.floor(ticks) + offset : Math.ceil(ticks) + offset);
  }

  function beginTouch(event) {
    if (event.pointerType === 'mouse' || event.pointerType === 'pen' || !event.isPrimary || max <= min) return;
    const input = event.currentTarget;
    const { left, width } = input.getBoundingClientRect();
    const thumbWidth = parseFloat(getComputedStyle(input).getPropertyValue('--thumb-width'));
    const trackStart = left + thumbWidth / 2;
    const trackWidth = Math.max(1, width - thumbWidth);
    const thumbX = trackStart + progress / 100 * trackWidth;
    touch.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY, value, trackStart, trackWidth,
      fromThumb: Math.abs(event.clientX - thumbX) <= 22, moved: false,
    };
    input.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function updateTouch(x, gesture) {
    const position = gesture.fromThumb ? x - gesture.x : x - gesture.trackStart;
    const start = gesture.fromThumb ? gesture.value : min;
    const raw = start + position / gesture.trackWidth * (max - min);
    moveToTick(Math.round((raw - min) / step));
  }

  function moveTouch(event) {
    const gesture = touch.current;
    if (gesture?.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - gesture.x);
    if (!gesture.moved && dx < Math.max(6, Math.abs(event.clientY - gesture.y))) return;
    if (!gesture.moved) {
      gesture.moved = true;
      event.currentTarget.setAttribute('data-dragging', '');
    }
    updateTouch(event.clientX, gesture);
  }

  function finishTouch(event) {
    const gesture = touch.current;
    if (gesture?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && !gesture.moved && !gesture.fromThumb &&
        Math.abs(event.clientY - gesture.y) < 6) updateTouch(event.clientX, gesture);
    event.currentTarget.removeAttribute('data-dragging');
    touch.current = null;
  }

  return (
    <input
      className="range"
      aria-label={label}
      aria-valuetext={formatValue(value)}
      type="range"
      min={min}
      max={max}
      step={offStep ? 'any' : step}
      value={value}
      disabled={max <= min}
      style={{ '--progress': `${progress}%` }}
      onPointerDown={beginTouch}
      onPointerMove={moveTouch}
      onPointerUp={finishTouch}
      onPointerCancel={finishTouch}
      onLostPointerCapture={finishTouch}
      onKeyDown={alignKeyboard}
      onChange={(event) => { if (!touch.current) moveToTick(Math.round((event.currentTarget.valueAsNumber - min) / step)); }}
    />
  );
}
