import {
  Chart as ChartJS, LinearScale, PointElement, LineElement, Tooltip, Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { currencyFormatters } from '../../utils/formatters.js';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Filler);

export default function ChartWrapper({ series, dark, currency, label }) {
  const { compact, money } = currencyFormatters[currency];
  const colors = {
    line: dark ? '#8bd6a9' : '#257a55',
    secondary: dark ? '#aebfb3' : '#677b70',
    fill: dark ? '#8bd6a926' : '#38815b19',
    grid: dark ? '#ffffff19' : '#e7eee8',
  };
  const datasets = series.map(({ name, points }, index) => ({
    label: name,
    data: points,
    borderColor: index === 0 ? colors.line : colors.secondary,
    backgroundColor: colors.fill,
    borderWidth: index === 0 ? 2.5 : 1.5,
    borderDash: index === 0 ? [] : [4, 4],
    tension: 0.22,
    pointRadius: 0,
    pointHoverRadius: 4,
    fill: index === 0,
  }));
  const scale = {
    grid: { color: colors.grid, drawTicks: false },
    border: { display: false },
    ticks: { color: colors.secondary, maxTicksLimit: 6, padding: 7 },
  };

  return (
    <div className="chart-canvas">
      <Line
        aria-label={label}
        role="img"
        data={{ datasets }}
        options={{
          responsive: true,
          animation: false,
          maintainAspectRatio: false,
          interaction: { mode: 'nearest', axis: 'x', intersect: false },
          scales: {
            x: { ...scale, type: 'linear', min: 0, ticks: { ...scale.ticks, callback: (value) => `Yr ${value}` } },
            y: { ...scale, beginAtZero: true, ticks: { ...scale.ticks, callback: compact } },
          },
          plugins: {
            tooltip: {
              callbacks: {
                title: ([point]) => point.label === '0' ? 'Start' : `Year ${Number(point.parsed.x.toFixed(2))}`,
                label: ({ dataset, parsed }) => `${dataset.label}: ${money(parsed.y, true)}`,
              },
            },
          },
        }}
      />
    </div>
  );
}
