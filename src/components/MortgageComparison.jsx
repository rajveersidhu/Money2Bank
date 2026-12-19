import { GlassSurface } from './ui/GlassSurface.jsx';
import MotionValue from './ui/MotionValue.jsx';
import { lazy, Suspense } from 'react';
import { ChartNoAxesCombined, Columns3 } from 'lucide-react';
import { calculateMortgage } from '../utils/calculations.js';
import { mortgageFrequencies } from '../utils/calculators.js';
import { formatMoney, formatPayoffTime } from '../utils/formatters.js';

const Chart = lazy(() => import('./charts/ChartWrapper.jsx'));

function MortgageBalanceChart({ scenarios, dark }) {
  const endYear = Math.max(...scenarios.map(({ result }) => result.periods / result.periodsPerYear));
  const series = scenarios.map(({ label, result }) => {
    const points = [
      { x: 0, y: result.principal },
      ...result.schedule.map(({ period, balance }) => ({ x: period / result.periodsPerYear, y: balance })),
    ];
    const payoffYear = points.at(-1).x;
    for (let year = Math.floor(payoffYear) + 1; year < endYear; year++) {
      points.push({ x: year, y: 0 });
    }
    if (payoffYear < endYear) points.push({ x: endYear, y: 0 });
    return { name: label, points };
  });

  return (
    <GlassSurface className="card visualization mortgage-balance" aria-labelledby="mortgage-balance-title">
      <div className="chart-heading">
        <span className="section-icon"><ChartNoAxesCombined size={18} aria-hidden="true" /></span>
        <div>
          <h2 id="mortgage-balance-title">Remaining mortgage balance</h2>
          <p>Compare how quickly each payment schedule reduces the loan balance.</p>
        </div>
      </div>
      {endYear > 0 ? (
        <Suspense fallback={<p className="chart-canvas">Loading chart…</p>}>
          <Chart
            series={series}
            dark={dark}
            fill={false}
            label="Remaining mortgage balance over time for monthly, biweekly, and accelerated biweekly payments."
          />
        </Suspense>
      ) : <p className="mortgage-balance-empty">There’s no remaining balance for this mortgage.</p>}
    </GlassSurface>
  );
}

export default function MortgageComparison({ inputs, currentResult, dark }) {
  const scenarios = mortgageFrequencies.map(([frequency, label]) => ({
    frequency, label,
    result: frequency === inputs.paymentFrequency
      ? currentResult
      : calculateMortgage({ ...inputs, paymentFrequency: frequency }),
  }));
  const monthlyInterest = scenarios[0].result.totalInterest;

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
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Mortgage comparison results">
          <table aria-labelledby="comparison-title">
            <thead>
              <tr>
                <td />
                {scenarios.map(({ frequency, label }) => (
                  <th key={frequency} scope="col" data-selected={frequency === inputs.paymentFrequency}>
                    {label}
                    {frequency === inputs.paymentFrequency && <small>Selected</small>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Regular payment</th>
                {scenarios.map(({ frequency, result }) => (
                  <td key={frequency} data-selected={frequency === inputs.paymentFrequency}><span className="comparison-amount"><MotionValue value={formatMoney(result.payment, true)} motionOrder={result.payment} /></span></td>
                ))}
              </tr>
              <tr>
                <th scope="row">Total interest</th>
                {scenarios.map(({ frequency, result }) => {
                  const difference = Math.round((result.totalInterest - monthlyInterest) * 100) / 100;
                  return (
                    <td key={frequency} data-selected={frequency === inputs.paymentFrequency}>
                      <span className="comparison-amount"><MotionValue value={formatMoney(result.totalInterest, true)} motionOrder={result.totalInterest} /></span>
                      {difference !== 0 && (
                        <small><span className="comparison-amount">{formatMoney(Math.abs(difference), true)}</span> {difference < 0 ? 'less' : 'more'} than monthly</small>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th scope="row">Payoff time</th>
                {scenarios.map(({ frequency, result }) => (
                  <td key={frequency} data-selected={frequency === inputs.paymentFrequency}>
                    {formatPayoffTime(result.periods, result.periodsPerYear)}
                    <small>{result.periods} {result.periods === 1 ? 'payment' : 'payments'}</small>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {inputs.extraPayment > 0 && (
          <p className="comparison-note">
            Each option includes {formatMoney(inputs.extraPayment, true)} extra per payment. The total extra paid each year depends on the payment frequency.
          </p>
        )}
      </GlassSurface>
      <MortgageBalanceChart scenarios={scenarios} dark={dark} />
    </>
  );
}
