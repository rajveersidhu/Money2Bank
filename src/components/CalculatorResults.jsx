import { createElement, lazy, Suspense } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleDollarSign, Info, Target } from 'lucide-react';
import { currencyFormatters, formatDuration } from '../utils/formatters.js';

const Chart = lazy(() => import('./charts/ChartWrapper.jsx'));

function ResultBanner({ label, value, detail, metrics, icon }) {
  return (
    <section className="result-banner" aria-labelledby="result-label" aria-live="polite" aria-atomic="true">
      <div className="result-top">
        <span id="result-label" className="result-label">{label}</span>
        {createElement(icon, { className: 'result-icon', size: 20, 'aria-hidden': true })}
      </div>
      <div className="result-value">{value}</div>
      <p className="result-detail">{detail}</p>
      <dl className="result-metrics">
        {metrics.map(([name, amount]) => (
          <div key={name}><dt>{name}</dt><dd>{amount}</dd></div>
        ))}
      </dl>
    </section>
  );
}

function MortgageBreakdown({ result, biweekly, currency }) {
  const { money } = currencyFormatters[currency];
  const principalShare = result.totalPaid ? (100 * result.principal / result.totalPaid) : 0;
  const percent = Math.round(principalShare);
  return (
    <section className="card visualization" aria-labelledby="breakdown-title">
      <h2 id="breakdown-title">Payment breakdown</h2>
      <p>Where your money goes over the life of the loan.</p>
      <div className="breakdown-body">
        <div className="donut" style={{ '--principal': `${principalShare}%` }} aria-hidden="true">
          <div><span>Total repaid</span><strong>{money(result.totalPaid)}</strong></div>
        </div>
        <dl className="breakdown-legend">
          <div><dt><i /> Principal <small>{result.totalPaid ? percent : 0}%</small></dt><dd>{money(result.principal, true)}</dd></div>
          <div><dt><i /> Interest <small>{result.totalPaid ? 100 - percent : 0}%</small></dt><dd>{money(result.totalInterest, true)}</dd></div>
        </dl>
      </div>
      {(result.interestSaved >= 0.005 || result.periodsSaved > 0) && (
        <p className="result-note">
          <ArrowDownRight size={17} />
          <span>
            Extra payments save {money(result.interestSaved, true)} in interest
            {result.periodsSaved > 0 && ` and shorten repayment by ${result.periodsSaved} ${biweekly ? 'biweekly' : 'monthly'} ${result.periodsSaved === 1 ? 'payment' : 'payments'}`}.
          </span>
        </p>
      )}
    </section>
  );
}

function BalanceChart({ type, result, inputs, dark, currency }) {
  const isLoan = type === 'loan';
  const starting = isLoan ? result.principal : type === 'investment' ? inputs.initialAmount : inputs.startingBalance;
  const x = (row) => (isLoan ? row.period : row.month) / 12;
  const title = isLoan ? 'Remaining balance' : type === 'investment' ? 'Portfolio growth' : 'Progress toward your goal';
  const name = isLoan ? 'Loan balance' : 'Projected balance';
  const series = [{
    name,
    points: [{ x: 0, y: starting }, ...result.schedule.map((row) => ({ x: x(row), y: row.balance }))],
  }];

  if (!isLoan) {
    series.push({
      name: type === 'savings' ? 'Savings goal' : 'Total contributed',
      points: [
        { x: 0, y: type === 'savings' ? inputs.targetAmount : starting },
        ...result.schedule.map((row) => ({ x: x(row), y: type === 'savings' ? inputs.targetAmount : row.contributed })),
      ],
    });
  }

  return (
    <section className="card visualization">
      <h2>{title}</h2>
      <p>{isLoan ? 'Your estimated balance at the end of each year.' : 'See how your balance changes across the projection.'}</p>
      <Suspense fallback={<p className="chart-canvas">Loading chart…</p>}>
        <Chart series={series} dark={dark} currency={currency} label={`${title}. Exact values are in the schedule below.`} />
      </Suspense>
      <ul className="chart-legend">
        {series.map(({ name }) => <li key={name}><i /> {name}</li>)}
      </ul>
    </section>
  );
}

export default function CalculatorResults({ type, inputs, result, dark, currency, assumptions, children }) {
  const { money } = currencyFormatters[currency];
  const isDebt = type === 'mortgage' || type === 'loan';
  const biweekly = inputs.paymentFrequency === 'biweekly';
  let banner;

  if (isDebt) {
    const payoff = biweekly ? `${result.periods} payments` : formatDuration(result.periods);
    banner = {
      label: `Estimated ${biweekly ? 'biweekly' : 'monthly'} payment`,
      value: money(result.payment, true),
      detail: inputs.extraPayment
        ? `Principal and interest · ${money(inputs.extraPayment, true)} extra per payment`
        : 'Principal and interest',
      icon: CircleDollarSign,
      metrics: [['Total interest', money(result.totalInterest)], ['Total repaid', money(result.totalPaid)], ['Payoff time', payoff]],
    };
  } else if (type === 'investment') {
    banner = {
      label: 'Projected portfolio value',
      value: money(result.balance, true),
      detail: `After ${formatDuration(result.month)}`,
      icon: ArrowUpRight,
      metrics: [['Total contributed', money(result.contributed)], ['Investment gain / loss', money(result.earned)]],
    };
  } else {
    banner = {
      label: 'Estimated time to goal',
      value: result.reached ? (result.month === 0 ? 'Goal reached' : formatDuration(result.month)) : 'Beyond 50 years',
      detail: result.reached ? `Savings goal of ${money(inputs.targetAmount)}` : `Projected shortfall of ${money(inputs.targetAmount - result.balance)} after 50 years`,
      icon: Target,
      metrics: [['Ending balance', money(result.balance)], ['Total saved', money(result.contributed)], ['Interest earned', money(result.earned)]],
    };
  }

  return (
    <div className="calculator-grid">
      <ResultBanner {...banner} />
      {children}
      <div className="result-details">
        {type === 'mortgage'
          ? <MortgageBreakdown result={result} biweekly={biweekly} currency={currency} />
          : <BalanceChart type={type} inputs={inputs} result={result} dark={dark} currency={currency} />}
        <div className="assumptions"><Info size={16} /><p>{assumptions}</p></div>
      </div>
    </div>
  );
}
