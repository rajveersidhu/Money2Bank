import { Columns3 } from 'lucide-react';
import { calculateMortgage } from '../utils/calculations.js';
import { mortgageFrequencies } from '../utils/calculators.js';
import { formatMoney, formatPayoffTime } from '../utils/formatters.js';

export default function MortgageComparison({ inputs, currentResult }) {
  const scenarios = mortgageFrequencies.map(([frequency, label]) => ({
    frequency, label,
    result: frequency === inputs.paymentFrequency
      ? currentResult
      : calculateMortgage({ ...inputs, paymentFrequency: frequency }),
  }));
  const monthlyInterest = scenarios[0].result.totalInterest;

  return (
    <section className="card comparison" aria-labelledby="comparison-title">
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
                <td key={frequency} data-selected={frequency === inputs.paymentFrequency}><span className="comparison-amount">{formatMoney(result.payment, true)}</span></td>
              ))}
            </tr>
            <tr>
              <th scope="row">Total interest</th>
              {scenarios.map(({ frequency, result }) => {
                const difference = Math.round((result.totalInterest - monthlyInterest) * 100) / 100;
                return (
                  <td key={frequency} data-selected={frequency === inputs.paymentFrequency}>
                    <span className="comparison-amount">{formatMoney(result.totalInterest, true)}</span>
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
    </section>
  );
}
