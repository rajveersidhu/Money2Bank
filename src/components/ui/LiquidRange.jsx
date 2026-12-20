import RangeSlider from '../../vendor/liquid-glass/controls/RangeSlider';

export default function LiquidRange({ dark, ...props }) {
  return (
    <div className="glass-range">
      <RangeSlider
        {...props}
        showValue={false}
        size="sm"
        theme={dark ? 'dark' : 'light'}
        color={dark ? '#ededed' : '#292929'}
        dispersion={0}
        restFrost={0.05}
        rimIntensity={0.72}
        lensScale={0.85}
      />
    </div>
  );
}
