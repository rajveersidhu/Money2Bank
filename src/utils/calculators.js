import { calculateInvestment, calculateLoan, calculateMortgage, calculateSavings } from './calculations.js';
import { isSupportedCurrency, normalizeCurrency } from './currencies.js';

const money = (key, label, min, max, step) => ({ key, label, min, max, step, unit: '$' });
const years = (key, label, max) => ({ key, label, min: 1, max, step: 1, unit: 'yrs' });
const rate = (key, label, min, max) => ({ key, label, min, max, step: 0.1, unit: '%' });

// Keep amount inputs within JavaScript's safe integer range when expressed in cents.
const maxCurrencyAmount = Number.MAX_SAFE_INTEGER / 100;

export const calculators = {
  mortgage: {
    label: 'Mortgage',
    description: 'Estimate your mortgage payment and see how much your home loan could cost over time.',
    inputTitle: 'Loan details',
    inputDescription: 'Enter the price and terms of your home loan.',
    defaults: {
      homePrice: 300000, downPayment: 60000, loanTerm: 30, interestRate: 6.5,
      paymentFrequency: 'monthly', extraPayment: 0, oneTimePayment: 0, oneTimePaymentYear: 1,
    },
    fields: [
      money('homePrice', 'Home price', 0.01, maxCurrencyAmount),
      money('downPayment', 'Down payment', 0, 'homePrice'),
      years('loanTerm', 'Loan term', 50),
      rate('interestRate', 'Interest rate', 0, 25),
    ],
    extraFields: [
      money('extraPayment', 'Extra per payment', 0, 15000, 50),
      money('oneTimePayment', 'One-time payment', 0, 100000, 1000),
      { ...years('oneTimePaymentYear', 'Apply at end of year', 'loanTerm'), unit: '' },
    ],
    calculate: calculateMortgage,
    assumptions: 'Estimates fixed-rate principal and interest using the annual rate divided by payment frequency. Excludes taxes, insurance, HOA dues, and fees. Accelerated biweekly payments are half the monthly amount, paid 26 times a year.',
  },
  loan: {
    label: 'Loan',
    description: 'Estimate your monthly payment and track the remaining balance over the life of your loan.',
    inputTitle: 'Loan details',
    inputDescription: 'Adjust the amount, term, and annual interest rate.',
    defaults: { loanAmount: 25000, loanTerm: 5, interestRate: 5.5 },
    fields: [
      money('loanAmount', 'Loan amount', 1000, 100000, 500),
      years('loanTerm', 'Loan term', 30),
      rate('interestRate', 'Interest rate', 0, 50),
    ],
    calculate: calculateLoan,
    assumptions: 'Fixed-rate monthly payments. Totals include principal and interest and exclude origination fees and other charges.',
  },
  investment: {
    label: 'Investment',
    description: 'Explore how contributions and a hypothetical annual return could change your portfolio over time.',
    inputTitle: 'Investment details',
    inputDescription: 'Set your starting amount, contribution, and time horizon.',
    defaults: { initialAmount: 10000, monthlyContribution: 500, years: 10, returnRate: 7 },
    fields: [
      money('initialAmount', 'Initial investment', 0, 100000, 500),
      money('monthlyContribution', 'Monthly contribution', 0, 5000, 50),
      years('years', 'Time horizon', 40),
      rate('returnRate', 'Annual return', -25, 25),
    ],
    calculate: calculateInvestment,
    assumptions: 'Assumes a constant annual rate compounded monthly and contributions at the end of each month. Excludes taxes, fees, and inflation. Actual returns fluctuate.',
  },
  savings: {
    label: 'Savings',
    description: 'See when you could reach a savings goal with a starting balance and regular deposits.',
    inputTitle: 'Savings goal',
    inputDescription: 'Set your target and how much you plan to save.',
    defaults: { targetAmount: 50000, startingBalance: 0, monthlySavings: 500, interestRate: 3 },
    fields: [
      money('targetAmount', 'Target amount', 1000, 200000, 1000),
      money('startingBalance', 'Starting balance', 0, 200000, 1000),
      money('monthlySavings', 'Monthly deposit', 0, 5000, 50),
      rate('interestRate', 'Annual interest rate', 0, 25),
    ],
    calculate: calculateSavings,
    assumptions: 'Assumes a constant annual rate compounded monthly, with deposits at the start of each month. The projection ends at your goal or after 50 years.',
  },
};

export function isCalculator(value) {
  return Object.hasOwn(calculators, value);
}

export function fieldMax(field, inputs) {
  return typeof field.max === 'string' ? inputs[field.max] : field.max;
}

export function normalizeInputs(type, raw) {
  const { defaults, fields, extraFields = [] } = calculators[type];
  const inputs = { ...defaults };
  for (const field of [...fields, ...extraFields]) {
    const value = raw?.[field.key];
    const max = fieldMax(field, inputs);
    if (typeof value === 'number' && Number.isFinite(value)) {
      const precision = field.unit === 'yrs' || field.unit === '' ? 0 : 2;
      const rounded = Number(value.toFixed(precision));
      inputs[field.key] = Math.min(max, Math.max(field.min, rounded));
    } else {
      inputs[field.key] = Math.min(max, inputs[field.key]);
    }
  }
  if (type === 'mortgage' && raw?.paymentFrequency === 'biweekly') inputs.paymentFrequency = 'biweekly';
  return inputs;
}

export function parseScenario(location) {
  const params = new URLSearchParams(location.hash.slice(1));
  const fragment = params.get('scenario');
  const legacy = params.has('tool') ? null : new URLSearchParams(location.search).get('calc');
  try {
    const scenario = fragment ? JSON.parse(fragment) : legacy ? JSON.parse(atob(legacy)) : null;
    if (scenario && isCalculator(scenario.type)) {
      if (scenario.currency != null && !isSupportedCurrency(scenario.currency)) return null;

      return {
        type: scenario.type,
        data: normalizeInputs(scenario.type, scenario.data),
        currency: normalizeCurrency(scenario.currency),
      };
    }
  } catch {
    // An invalid shared scenario can still open the selected calculator.
  }
  return null;
}

export function scenarioUrl(location, type, data, currency = 'USD') {
  const url = new URL(location.origin);
  url.pathname = location.pathname;
  url.hash = new URLSearchParams({ tool: type, scenario: JSON.stringify({ type, data, currency }) });
  return url.href;
}
