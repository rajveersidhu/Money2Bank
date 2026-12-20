import {
  Chart as ChartJS, LinearScale, PointElement, LineElement, Tooltip, Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { startTransition, useEffect, useState } from 'react';
import { usePrintMode } from '../../hooks/usePrintMode.js';
import { balanceAt } from '../../utils/calculations.js';
import { compactMoney, formatMoney } from '../../utils/formatters.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Filler);

const lineStyles = [
  { pattern: 'solid', dash: [], light: '#202020', dark: '#eeeeee' },
  { pattern: 'dashed', dash: [8, 5], light: '#606060', dark: '#b8b8b8' },
  { pattern: 'dotted', dash: [2, 4], light: '#383838', dark: '#d6d6d6' },
];

const timeGuide = {
  id: 'time-guide',
  beforeDatasetsDraw(chart) {
    const [point] = chart.getActiveElements();
    if (!point) return;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = chart.options.scales.x.ticks.color;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(point.element.x, chartArea.top);
    ctx.lineTo(point.element.x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

function ChartPlot({ series, dark, label, fill = true, stepped = false }) {
  const axisInk = dark ? '#cccccc' : '#525252';
  const grid = dark ? '#ffffff26' : '#00000019';
  const datasets = series.map(({ name, points, pattern, selected }, index) => {
    const style = pattern ? lineStyles.find((line) => line.pattern === pattern) : lineStyles[index];
    const line = dark ? style.dark : style.light;
    return {
      label: name,
      data: points,
      borderColor: line,
      borderDash: style.dash,
      borderCapStyle: 'round',
      borderWidth: selected ? 3.25 : 2.25,
      backgroundColor: line,
      pointRadius: 0,
      pointHoverRadius: 4,
      stepped,
      fill: index === 0 && fill ? { target: 'origin', above: dark ? '#ffffff15' : '#0000000b' } : false,
      // Draw patterned lines over the solid one when their balances are close.
      order: series.length - index,
    };
  });
  const scale = {
    grid: { color: grid, drawTicks: false },
    border: { display: false },
    ticks: { color: axisInk, maxTicksLimit: 6, padding: 7, font: { size: 11 } },
  };

  return (
    <Line
      aria-label={label}
      role="img"
      data={{ datasets }}
      plugins={[timeGuide]}
      options={{
        responsive: true,
        // A delayed resize can run after navigation has destroyed the chart.
        resizeDelay: 0,
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        animation: false,
        parsing: false,
        events: ['mousemove', 'mouseout', 'click'],
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', axis: 'x', intersect: false },
        scales: {
          x: {
            ...scale,
            type: 'linear',
            min: 0,
            grid: { display: false },
            title: { display: true, text: 'Years', color: axisInk },
            ticks: { ...scale.ticks, minRotation: 0, maxRotation: 0, maxTicksLimit: 5 },
          },
          y: { ...scale, beginAtZero: true, ticks: { ...scale.ticks, callback: compactMoney } },
        },
        plugins: {
          tooltip: {
            backgroundColor: dark ? '#f5f5f5' : '#252525',
            titleColor: dark ? '#181818' : '#ffffff',
            bodyColor: dark ? '#181818' : '#ffffff',
            animations: { opacity: { duration: 0 } },
            displayColors: false,
            padding: 10,
            bodySpacing: 5,
            bodyFont: { size: 11 },
            filter: (_point, index) => index === 0,
            callbacks: {
              title: ([point]) => point.parsed.x === 0 ? 'Start' : `Year ${Number(point.parsed.x.toFixed(2))}`,
              label: ({ parsed }) => series.map(({ name, points }) => `${name}: ${formatMoney(balanceAt(points, parsed.x), true)}`),
            },
          },
        },
      }}
    />
  );
}

export default function ChartWrapper({ viewportTarget, series, label, ...plot }) {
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
        {showPlot && <ChartPlot series={series} label={label} {...plot} />}
      </div>
    </>
  );
}
