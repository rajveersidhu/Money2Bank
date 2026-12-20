import { GlassSurface } from './ui/GlassSurface.jsx';
import MotionValue from './ui/MotionValue.jsx';
import { lazy, memo, Suspense, useMemo, useRef, useState } from 'react';
import { ChartNoAxesCombined, Columns3 } from 'lucide-react';
import { balanceAt, calculateMortgage } from '../utils/calculations.js';
import { mortgageFrequencies } from '../utils/calculators.js';
import { formatMoney, formatPayoffDifference, formatPayoffTime } from '../utils/formatters.js';
import CalculatorSlider from './ui/CalculatorSlider.jsx';

const Chart = lazy(() => import('./charts/ChartWrapper.jsx'));
const patterns = ['solid', 'dashed', 'dotted'];

function BalanceAtTime({ series }) {
  const years = useMemo(() => [...new Set(series.flatMap(({ points }) => points.map(({ x }) => x)))].sort((a, b) => a - b), [series]);
  const [position, setPosition] = useState(0);
  const index = Math.min(position, years.length - 1);
  const label = (at) => at === 0 ? 'Start' : `Year ${Number(years[at].toFixed(2))}`;

  return (
    <div className="balance-time">
      <div className="field-top">
        <span>Compare balances at</span><strong>{label(index)}</strong>
      </div>
      <CalculatorSlider label="Compare balances at" formatValue={label} value={index} min={0} max={years.length - 1} step={1} onChange={setPosition} />
      <dl className="balance-readout" aria-live="polite" aria-atomic="true">
        {series.map(({ name, points }) => (
          <div key={name}><dt>{name}</dt><dd>{formatMoney(balanceAt(points, years[index]), true)}</dd></div>
        ))}
      </dl>
    </div>
  );
}

function MortgageBalanceChart({ scenarios, selectedFrequency, dark }) {
  const card = useRef(null);
  const endYear = Math.max(...scenarios.map(({ result }) => result.periods / result.periodsPerYear));
  const series = scenarios.map(({ label, frequency, pattern, result }) => {
    const points = result.paymentBalances.map((y, period) => ({ x: period / result.periodsPerYear, y }));
    const payoffYear = points.at(-1).x;
    if (payoffYear < endYear) points.push({ x: endYear, y: 0 });
    return { name: label, points, pattern, selected: frequency === selectedFrequency };
  });

  return (
    <GlassSurface ref={card} className="card visualization mortgage-balance" aria-labelledby="mortgage-balance-title">
      <div className="chart-heading">
        <span className="section-icon"><ChartNoAxesCombined size={18} aria-hidden="true" /></span>
        <div>
          <h2 id="mortgage-balance-title">Remaining mortgage balance</h2>
          {endYear > 0 && <p>Use the chart or time slider to compare balances after the latest payment at the same date.</p>}
        </div>
      </div>
      {endYear > 0 ? (
        <>
          <Suspense fallback={<p className="chart-canvas">Loading chart…</p>}>
            <Chart
              viewportTarget={card}
              series={series}
              dark={dark}
              fill={false}
              stepped="before"
              label="Remaining mortgage balance over time for monthly, biweekly, and accelerated biweekly payments. Exact balances are available with the time slider."
            />
          </Suspense>
          <BalanceAtTime series={series} />
        </>
      ) : <p className="mortgage-balance-empty">There’s no remaining balance for this mortgage.</p>}
    </GlassSurface>
  );
}

export default memo(function MortgageComparison({ inputs, currentResult, dark }) {
  const scenarios = mortgageFrequencies.map(([frequency, label], index) => ({
    frequency, label,
    pattern: patterns[index],
    result: frequency === inputs.paymentFrequency
      ? currentResult
      : calculateMortgage({ ...inputs, paymentFrequency: frequency }),
  }));
  const monthly = scenarios[0].result;
  const hasBalance = monthly.periods > 0;
  const withExtra = hasBalance && inputs.extraPayment > 0;
  // Equal displayed interest amounts share the highlight. Payoff uses elapsed time before rounding.
  const lowestInterest = formatMoney(Math.min(...scenarios.map(({ result }) => result.totalInterest)), true);
  const fastestPayoff = Math.min(...scenarios.map(({ result }) => result.periods / result.periodsPerYear));
  const interestLeaders = scenarios.filter(({ result }) => formatMoney(result.totalInterest, true) === lowestInterest).length;
  const payoffLeaders = scenarios.filter(({ result }) => result.periods / result.periodsPerYear === fastestPayoff).length;
  const sameInterest = interestLeaders === scenarios.length;
  const samePayoff = payoffLeaders === scenarios.length;

  return (
    <>
      <GlassSurface className="card comparison" aria-labelledby="comparison-title">
        <div className="comparison-heading">
          <span className="section-icon"><Columns3 size={18} aria-hidden="true" /></span>
          <div>
            <h2 id="comparison-title">Compare mortgage payments</h2>
            <p>See how payment frequency changes interest costs and payoff time.</p>
          </div>
        </div>
        <p className="comparison-scroll-hint">Scroll sideways if a column is cut off.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Mortgage comparison results">
          <table aria-labelledby="comparison-title">
            <thead>
              <tr>
                <th scope="col">Frequency</th>
                <th scope="col">{withExtra ? 'Payment with extras' : 'Payment'}</th>
                <th scope="col">Total interest</th>
                <th scope="col">Payoff time</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map(({ frequency, label, pattern, result }) => {
                const difference = Math.round((result.totalInterest - monthly.totalInterest) * 100) / 100;
                const selected = frequency === inputs.paymentFrequency;
                const interest = formatMoney(result.totalInterest, true);
                const leadsInterest = hasBalance && !sameInterest && interest === lowestInterest;
                const leadsPayoff = hasBalance && !samePayoff && result.periods / result.periodsPerYear === fastestPayoff;
                return (
                  <tr key={frequency} data-selected={selected}>
                    <th scope="row">
                      <i className="series-key" data-pattern={pattern} aria-hidden="true" />
                      {label}
                      {selected && <small>Selected</small>}
                    </th>
                    <td>
                      <span className="comparison-amount"><MotionValue value={formatMoney(result.recurringPayment, true)} motionOrder={result.recurringPayment} /></span>
                      {withExtra && <>
                        <small>{formatMoney(result.payment, true)} base</small>
                        <small>{formatMoney(inputs.extraPayment * result.periodsPerYear, true)} extra per full year</small>
                      </>}
                    </td>
                    <td>
                      <span className="comparison-amount"><MotionValue value={interest} motionOrder={result.totalInterest} /></span>
                      {leadsInterest && (
                        <div><span className="comparison-highlight">Lowest interest{interestLeaders > 1 && ' (tie)'}</span></div>
                      )}
                      {difference !== 0 && (
                        <small><span className="comparison-amount">{formatMoney(Math.abs(difference), true)}</span> {difference < 0 ? 'less' : 'more'} vs. monthly</small>
                      )}
                    </td>
                    <td>
                      {formatPayoffTime(result.periods, result.periodsPerYear)}
                      {leadsPayoff && (
                        <div><span className="comparison-highlight">Fastest payoff{payoffLeaders > 1 && ' (tie)'}</span></div>
                      )}
                      {frequency !== 'monthly' && monthly.periods > 0 && (
                        <small>{formatPayoffDifference(result, monthly)}</small>
                      )}
                      <small>{result.periods} {result.periods === 1 ? 'payment' : 'payments'}</small>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {hasBalance && (sameInterest || samePayoff) && (
          <p className="comparison-note">
            {sameInterest && 'All three options have the same total interest.'}
            {sameInterest && samePayoff && ' '}
            {samePayoff && 'All three options have the same payoff time.'}
          </p>
        )}
        {withExtra && (
          <p className="comparison-note">
            Each option adds up to {formatMoney(inputs.extraPayment, true)} per payment. The final payment may be smaller.
          </p>
        )}
        {hasBalance && inputs.oneTimePayment > 0 && (
          <p className="comparison-note">The {formatMoney(inputs.oneTimePayment, true)} one-time payment applies at the end of year {inputs.oneTimePaymentYear} if a balance remains.</p>
        )}
      </GlassSurface>
      <MortgageBalanceChart scenarios={scenarios} selectedFrequency={inputs.paymentFrequency} dark={dark} />
    </>
  );
});
