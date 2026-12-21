import { GlassSurface } from './ui/GlassSurface.jsx';
import MotionValue from './ui/MotionValue.jsx';
import { createElement, lazy, memo, Suspense, useRef } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleDollarSign, Info, Target } from 'lucide-react';
import { compactMoney, formatMoney, formatDuration, formatPayoffTime } from '../utils/formatters.js';

const Chart = lazy(() => import('./charts/ChartWrapper.jsx'));

function ResultBanner({ label, value, motionOrder, detail, metrics, icon }) {
  return (
    <GlassSurface className="result-banner" aria-labelledby="result-label" aria-live="polite" aria-atomic="true">
      <div className="result-top">
        <span id="result-label" className="result-label">{label}</span>
        {createElement(icon, { className: 'result-icon', size: 20, 'aria-hidden': true })}
      </div>
      <div className="result-value"><MotionValue value={value} motionOrder={motionOrder} /></div>
      <p className="result-detail">{detail}</p>
      <dl className="result-metrics">
        {metrics.map(([name, amount]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {typeof amount === 'number'
                ? <MotionValue value={formatMoney(amount, true)} motionOrder={amount} />
                : amount}
            </dd>
          </div>
        ))}
      </dl>
    </GlassSurface>
  );
}

function MortgageBreakdown({ result, biweekly }) {
  const principalShare = result.totalPaid ? (100 * result.principal / result.totalPaid) : 0;
  const percent = Math.round(principalShare);
  return (
    <GlassSurface className="card visualization" aria-labelledby="breakdown-title">
      <h2 id="breakdown-title">Payment breakdown</h2>
      <p>Where your money goes over the life of the loan.</p>
      <div className="breakdown-body">
        <div className="donut" style={{ '--principal': `${principalShare}%` }} aria-hidden="true">
          <div><span>Total repaid</span><strong>{result.totalPaid >= 1_000_000 ? compactMoney(result.totalPaid) : formatMoney(result.totalPaid, true)}</strong></div>
        </div>
        <dl className="breakdown-legend">
          <div><dt><i /> Principal <small>{result.totalPaid ? percent : 0}%</small></dt><dd>{formatMoney(result.principal, true)}</dd></div>
          <div><dt><i /> Interest <small>{result.totalPaid ? 100 - percent : 0}%</small></dt><dd>{formatMoney(result.totalInterest, true)}</dd></div>
        </dl>
      </div>
      {(result.interestSaved >= 0.005 || result.periodsSaved > 0) && (
        <p className="result-note">
          <ArrowDownRight size={17} />
          <span>
            Extra payments save {formatMoney(result.interestSaved, true)} in interest
            {result.periodsSaved > 0 && ` and shorten repayment by ${result.periodsSaved} ${biweekly ? 'biweekly' : 'monthly'} ${result.periodsSaved === 1 ? 'payment' : 'payments'}`}.
          </span>
        </p>
      )}
    </GlassSurface>
  );
}

const BalanceChart = memo(function BalanceChart({ type, result, inputs, dark }) {
  const card = useRef(null);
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
    <GlassSurface ref={card} className="card visualization">
      <h2>{title}</h2>
      <p>{isLoan ? 'Your estimated balance at the end of each year.' : 'See how your balance changes across the projection.'}</p>
      <Suspense fallback={<p className="chart-canvas">Loading chart…</p>}>
        <Chart viewportTarget={card} series={series} dark={dark} label={`${title}. Exact values are in the schedule below.`} />
      </Suspense>
    </GlassSurface>
  );
});

export default function CalculatorResults({ type, inputs, result, details, dark, assumptions, children }) {
  const isDebt = type === 'mortgage' || type === 'loan';
  const biweekly = result.periodsPerYear === 26;
  let banner;

  if (isDebt) {
    const payoff = formatPayoffTime(result.periods, result.periodsPerYear);
    const interval = inputs.paymentFrequency === 'biweekly' ? 'accelerated biweekly' : biweekly ? 'biweekly' : 'monthly';
    const withExtra = inputs.extraPayment > 0 && result.periods > 0;
    const payment = withExtra ? result.recurringPayment : result.payment;
    banner = {
      label: `Estimated ${interval} payment`,
      value: formatMoney(payment, true),
      motionOrder: payment,
      detail: withExtra
        ? `Base payment ${formatMoney(result.payment, true)} · Up to ${formatMoney(inputs.extraPayment, true)} extra per payment`
        : 'Principal and interest',
      icon: CircleDollarSign,
      metrics: [['Total interest', result.totalInterest], ['Total repaid', result.totalPaid], ['Payoff time', payoff]],
    };
  } else if (type === 'investment') {
    banner = {
      label: 'Projected portfolio value',
      value: formatMoney(result.balance, true),
      motionOrder: result.balance,
      detail: `After ${formatDuration(result.month)}`,
      icon: ArrowUpRight,
      metrics: [['Total contributed', result.contributed], ['Investment gain / loss', result.earned]],
    };
  } else {
    const horizon = formatDuration(inputs.projectionYears * 12);
    banner = {
      label: 'Estimated time to goal',
      value: result.reached ? (result.month === 0 ? 'Goal reached' : formatDuration(result.month)) : `Beyond ${horizon}`,
      motionOrder: result.month,
      detail: result.reached ? `Savings goal of ${formatMoney(inputs.targetAmount, true)}` : `Projected shortfall of ${formatMoney(inputs.targetAmount - result.balance, true)} after ${horizon}`,
      icon: Target,
      metrics: [['Ending balance', result.balance], ['Total saved', result.contributed], ['Interest earned', result.earned]],
    };
  }

  return (
    <div className="calculator-grid">
      <ResultBanner key={type} {...banner} />
      {children}
      <div className="result-details">
        {type === 'mortgage'
          ? <MortgageBreakdown result={result} biweekly={biweekly} />
          : <BalanceChart type={type} inputs={details.inputs} result={details.result} dark={dark} />}
        <div className="assumptions"><Info size={16} /><p>{assumptions}</p></div>
      </div>
    </div>
  );
}
