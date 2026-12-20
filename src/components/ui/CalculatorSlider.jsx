import { lazy, Suspense } from 'react';

function NativeSlider({ label, formatValue, min, max, step, value, onChange }) {
  const progress = max > min ? 100 * (value - min) / (max - min) : 0;

  return (
    <input
      className="range"
      aria-label={label}
      aria-valuetext={formatValue(value)}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={max <= min}
      style={{ '--progress': `${progress}%` }}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
    />
  );
}

const LiquidRange = lazy(async () => {
  try {
    const { getGlassRuntime } = await import('../../vendor/liquid-glass/controls/glass/runtime');
    await getGlassRuntime();
    return await import('./LiquidRange.jsx');
  } catch {
    return { default: NativeSlider };
  }
});

export default function CalculatorSlider(props) {
  if (props.max <= props.min) return <NativeSlider {...props} />;

  return (
    <Suspense fallback={<NativeSlider {...props} />}>
      <LiquidRange {...props} />
    </Suspense>
  );
}
