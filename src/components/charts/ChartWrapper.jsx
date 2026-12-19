import {
  Chart as ChartJS, LinearScale, PointElement, LineElement, Tooltip, Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { useReducedMotion } from '../../hooks/useReducedMotion.js';
import { compactMoney, formatMoney } from '../../utils/formatters.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Filler);

const lineStyles = [
  { pattern: 'solid', dash: [], light: '#202020', dark: '#eeeeee' },
  { pattern: 'dashed', dash: [8, 5], light: '#606060', dark: '#b8b8b8' },
  { pattern: 'dotted', dash: [2, 4], light: '#383838', dark: '#d6d6d6' },
];

export default function ChartWrapper({ series, dark, label, fill = true }) {
  const reducedMotion = useReducedMotion();
  const axisInk = dark ? '#cccccc' : '#525252';
  const grid = dark ? '#ffffff26' : '#00000019';
  const datasets = series.map(({ name, points }, index) => {
    const style = lineStyles[index];
    const line = dark ? style.dark : style.light;
    return {
      label: name,
      data: points,
      borderColor: line,
      borderDash: style.dash,
      borderCapStyle: 'round',
      borderWidth: index === 0 ? 2 : 2.5,
      backgroundColor: line,
      pointRadius: 0,
      pointHoverRadius: 4,
      fill: index === 0 && fill ? { target: 'origin', above: dark ? '#ffffff15' : '#0000000b' } : false,
      // Draw patterned lines over the solid one when their balances are close.
      order: series.length - index,
    };
  });
  const scale = {
    grid: { color: grid, drawTicks: false },
    border: { display: false },
    ticks: { color: axisInk, maxTicksLimit: 6, padding: 7 },
  };

  return (
    <>
      <div className="chart-canvas">
        <Line
          aria-label={label}
          role="img"
          data={{ datasets }}
          options={{
            responsive: true,
            animation: reducedMotion ? false : { duration: 260, easing: 'easeOutQuart' },
            maintainAspectRatio: false,
            interaction: { mode: 'nearest', axis: 'x', intersect: false },
            scales: {
              x: { ...scale, type: 'linear', min: 0, ticks: { ...scale.ticks, minRotation: 0, maxRotation: 0, callback: (value) => `Yr ${value}` } },
              y: { ...scale, beginAtZero: true, ticks: { ...scale.ticks, callback: compactMoney } },
            },
            plugins: {
              tooltip: {
                callbacks: {
                  title: ([point]) => point.parsed.x === 0 ? 'Start' : `Year ${Number(point.parsed.x.toFixed(2))}`,
                  label: ({ dataset, parsed }) => `${dataset.label}: ${formatMoney(parsed.y, true)}`,
                },
              },
            },
          }}
        />
      </div>
      <ul className="chart-legend" aria-label="Chart legend">
        {series.map(({ name }, index) => (
          <li key={name}><i data-pattern={lineStyles[index].pattern} aria-hidden="true" />{name}</li>
        ))}
      </ul>
    </>
  );
}
