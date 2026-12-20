import { useLayoutEffect, useRef, useState } from 'react';
import { balanceAt } from '../../utils/calculations.js';
import { compactMoney, formatMoney } from '../../utils/formatters.js';
import { lineStyles } from './chartStyles.js';

function tickStep(max) {
  const target = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 2.5, 5, 10].find((step) => step * magnitude >= target) * magnitude;
}

function closestYear(years, target) {
  let first = 0;
  let last = years.length - 1;
  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (years[middle] < target) first = middle + 1;
    else last = middle;
  }
  return first > 0 && target - years[first - 1] < years[first] - target ? years[first - 1] : years[first];
}

function drawChart(canvas, width, height, series, endYear, dark) {
  const context = canvas.getContext('2d');
  if (!context || width < 1 || height < 1) return null;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.font = '11px "DM Sans", system-ui, sans-serif';
  context.fillStyle = dark ? '#cccccc' : '#525252';

  const principal = Math.max(...series.map(({ points }) => points[0].y));
  const step = tickStep(principal);
  const maxBalance = Math.ceil(principal / step) * step;
  const left = Math.ceil(context.measureText(compactMoney(maxBalance)).width) + 10;
  const right = Math.max(left + 1, width - 10);
  const top = 10;
  const bottom = height - 38;
  const x = (year) => left + year / endYear * (right - left);
  const y = (balance) => bottom - balance / maxBalance * (bottom - top);

  context.textAlign = 'right';
  context.textBaseline = 'middle';
  context.strokeStyle = dark ? '#ffffff26' : '#00000019';
  context.beginPath();
  const intervals = Math.round(maxBalance / step);
  for (let tick = 0; tick <= intervals; tick++) {
    const balance = tick * step;
    const row = y(balance);
    context.fillText(compactMoney(balance), left - 7, row);
    context.moveTo(left, row);
    context.lineTo(right, row);
  }
  context.stroke();

  context.textAlign = 'center';
  const yearStep = tickStep(endYear);
  for (let tick = 0; tick <= Math.floor(endYear / yearStep); tick++) {
    const year = tick * yearStep;
    context.fillText(String(Number(year.toFixed(2))), x(year), bottom + 12);
  }
  context.fillText('Years', (left + right) / 2, height - 9);

  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [index, { points, selected }] of series.entries()) {
    const style = lineStyles[index];
    context.setLineDash(style.dash);
    context.strokeStyle = dark ? style.dark : style.light;
    context.lineWidth = selected ? 3.25 : 2.25;
    context.beginPath();
    context.moveTo(x(points[0].x), y(points[0].y));
    let previousBalance = points[0].y;
    // One path per frequency. Every step still reflects the actual payment balance.
    for (let period = 1; period < points.length; period++) {
      const point = points[period];
      const column = x(point.x);
      context.lineTo(column, y(previousBalance));
      context.lineTo(column, y(point.y));
      previousBalance = point.y;
    }
    context.stroke();
  }

  return { left, right, top, bottom, width, x };
}

export default function MortgageChartPlot({ series, years, dark, label, printing }) {
  const canvas = useRef(null);
  const geometry = useRef(null);
  const [selection, setSelection] = useState(null);
  const endYear = years.at(-1);

  useLayoutEffect(() => {
    const element = canvas.current;
    const draw = (width, height) => { geometry.current = drawChart(element, width, height, series, endYear, dark); };

    if (printing || !('ResizeObserver' in window)) draw(element.clientWidth, element.clientHeight);
    if (!('ResizeObserver' in window)) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      draw(contentRect.width, contentRect.height);
      setSelection(null);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [series, endYear, dark, printing]);

  function select(event) {
    const plot = geometry.current;
    if (!plot) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const target = (x - plot.left) / (plot.right - plot.left) * endYear;
    const year = closestYear(years, target);
    const tipWidth = Math.min(232, plot.width - 12);
    const column = plot.x(year);
    setSelection((previous) => previous?.year === year ? previous : {
      year, column, top: plot.top, height: plot.bottom - plot.top,
      left: Math.max(6, Math.min(column + 9, plot.width - tipWidth - 6)),
    });
  }

  return (
    <>
      <canvas
        ref={canvas}
        className="mortgage-chart-plot"
        role="img"
        aria-label={label}
        onPointerMove={(event) => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') select(event); }}
        onPointerLeave={(event) => { if (event.pointerType !== 'touch') setSelection(null); }}
        onClick={select}
      />
      {selection && (
        <div className="mortgage-chart-hover" aria-hidden="true">
          <span className="mortgage-chart-guide" style={{ left: selection.column, top: selection.top, height: selection.height }} />
          <div className="mortgage-chart-tooltip" style={{ left: selection.left }}>
            <strong>{selection.year === 0 ? 'Start' : `Year ${Number(selection.year.toFixed(2))}`}</strong>
            {series.map(({ name, points }) => (
              <div key={name}>{name}: {formatMoney(balanceAt(points, selection.year), true)}</div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
