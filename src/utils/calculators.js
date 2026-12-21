import {
  calculateInvestment, calculateLoan, calculateMortgage, calculateSavings,
  defaultSavingsProjectionYears, investmentHorizonMax, maxInvestmentYears,
} from './calculations.js';

const money = (key, label, min, max, step) => ({ key, label, min, max, step, unit: '$' });
const years = (key, label, max) => ({ key, label, min: 1, max, step: 1, unit: 'yrs' });
const rate = (key, label, min, max, sliderMax, step = 0.1) => ({ key, label, min, max, step, sliderMax, unit: '%' });

const maxCurrencyAmount = 5_000_000_000_000;
const defaultMortgageSliderMax = 50;
const maxMortgageYears = 100;

function mortgageTermMax({ homePrice, downPayment, interestRate }) {
  const principal = Math.max(1, homePrice - downPayment);
  // Keep lifetime payments within the existing cent-precision range for very large mortgages.
  const rateAdjustment = Math.max(1, interestRate / 25);
  return Math.min(maxMortgageYears, Math.floor(maxCurrencyAmount * defaultMortgageSliderMax / (principal * rateAdjustment)));
}

export const mortgageFrequencies = [
  ['monthly', 'Monthly'],
  ['standardBiweekly', 'Biweekly'],
  ['biweekly', 'Accelerated biweekly'],
];

export const calculators = {
  mortgage: {
    label: 'Mortgage',
    description: 'Estimate your mortgage payment and see how much your home loan could cost over time.',
    inputTitle: 'Loan details',
    inputDescription: 'Enter the price and terms of your home loan.',
    defaults: {
      homePrice: 300000, downPayment: 60000, loanTerm: 30, interestRate: 6.5,
      paymentFrequency: 'monthly', compounding: 'monthly', extraPayment: 0, oneTimePayment: 0, oneTimePaymentYear: 1,
    },
    fields: [
      money('homePrice', 'Home price', 0.01, maxCurrencyAmount),
      money('downPayment', 'Down payment', 0, 'homePrice'),
      { ...years('loanTerm', 'Amortization period', mortgageTermMax), sliderMax: defaultMortgageSliderMax },
      rate('interestRate', 'Interest rate', 0, 100, 12, 0.125),
    ],
    choice: {
      key: 'compounding', label: 'Interest compounding',
      options: [['monthly', 'Monthly'], ['semiannual', 'Twice a year']],
    },
    extraFields: [
      { ...money('extraPayment', 'Extra per payment', 0, 100_000_000, 50), sliderMax: 15_000 },
      { ...money('oneTimePayment', 'One-time payment', 0, 100_000_000, 1_000), sliderMax: 100_000 },
      { ...years('oneTimePaymentYear', 'Apply at end of year', 'loanTerm'), unit: '' },
    ],
    calculate: calculateMortgage,
    assumptions: 'The rate stays fixed over the full amortization period. The payment covers principal and interest. Taxes, insurance, HOA dues, and fees are excluded. Both biweekly options use 26 payments per year. Standard biweekly spreads 12 monthly payments across the year. Accelerated biweekly pays half the monthly amount each time.',
  },
  loan: {
    label: 'Loan',
    description: 'Estimate your monthly payment and track the remaining balance over the life of your loan.',
    inputTitle: 'Loan details',
    inputDescription: 'Enter the amount, term in months, and annual interest rate.',
    defaults: { loanAmount: 25000, loanMonths: 60, interestRate: 5.5 },
    fields: [
      { ...money('loanAmount', 'Loan amount', 1_000, 100_000_000, 500), sliderMax: 100_000 },
      { key: 'loanMonths', label: 'Loan term', min: 1, max: 720, sliderMax: 360, step: 1, unit: 'mo' },
      rate('interestRate', 'Interest rate', 0, 100, 25),
    ],
    calculate: calculateLoan,
    assumptions: 'Fixed-rate monthly payments use one-twelfth of the annual interest rate each month. Totals include principal and interest and exclude fees.',
  },
  investment: {
    label: 'Investment',
    description: 'Explore how contributions and a hypothetical annual return could change your portfolio over time.',
    inputTitle: 'Investment details',
    inputDescription: 'Set your starting amount, contribution, and time horizon.',
    defaults: { initialAmount: 10000, monthlyContribution: 500, years: 10, returnRate: 7, rateBasis: 'nominal' },
    fields: [
      { ...money('initialAmount', 'Initial investment', 0, 100_000_000, 500), sliderMax: 100_000 },
      { ...money('monthlyContribution', 'Monthly contribution', 0, 100_000, 50), sliderMax: 5_000 },
      { ...years('years', 'Time horizon', investmentHorizonMax), sliderMax: 40 },
      rate('returnRate', 'Annual return', 0, 100, 25),
    ],
    choice: {
      key: 'rateBasis', label: 'Return type',
      options: [['nominal', 'Nominal annual rate'], ['effective', 'Effective annual return']],
    },
    calculate: calculateInvestment,
    assumptions: 'The nominal annual rate is divided by 12. The effective annual return is spread across 12 compounding periods. Contributions are added at month end. Excludes taxes, fees, and inflation.',
  },
  savings: {
    label: 'Savings',
    description: 'See when you could reach a savings goal with a starting balance and regular deposits.',
    inputTitle: 'Savings goal',
    inputDescription: 'Set your target and how much you plan to save.',
    defaults: {
      targetAmount: 50000, startingBalance: 0, monthlySavings: 500, interestRate: 3,
      rateBasis: 'nominal', projectionYears: defaultSavingsProjectionYears,
    },
    fields: [
      { ...money('targetAmount', 'Target amount', 1_000, 100_000_000, 1_000), sliderMax: 200_000 },
      { ...money('startingBalance', 'Starting balance', 0, 100_000_000, 1_000), sliderMax: 200_000 },
      { ...money('monthlySavings', 'Monthly deposit', 0, 100_000, 50), sliderMax: 5_000 },
      rate('interestRate', 'Annual interest rate', 0, 100, 8),
      { ...years('projectionYears', 'Projection horizon', 100), sliderMax: defaultSavingsProjectionYears },
    ],
    choice: {
      key: 'rateBasis', label: 'Rate type',
      options: [['nominal', 'Nominal annual rate'], ['effective', 'Annual percentage yield (APY)']],
    },
    calculate: calculateSavings,
    assumptions: 'Deposits are added at the start of each month. The projection checks the balance at month end through the selected horizon. Choose APY if your quoted rate already includes annual compounding.',
  },
};

export function isCalculator(value) {
  return Object.hasOwn(calculators, value);
}

export function fieldMax(field, inputs) {
  if (typeof field.max === 'function') return field.max(inputs);
  return typeof field.max === 'string' ? inputs[field.max] : field.max;
}

function restoreTermWhenItFits(inputs, raw, term, preference, limit, maximum) {
  const entered = Number.isFinite(raw?.[term]) ? Math.round(raw[term]) : inputs[term];
  const remembered = Number.isFinite(raw?.[preference]) ? Math.round(raw[preference]) : 0;
  const requested = Math.min(maximum, Math.max(1, entered, remembered));

  if (requested <= limit) inputs[term] = requested;
  else {
    inputs[preference] = requested;
    inputs[term] = Math.min(inputs[term], limit);
  }
}

export function normalizeInputs(type, raw) {
  const { defaults, fields, extraFields = [], choice } = calculators[type];
  const inputs = { ...defaults };
  for (const field of [...fields, ...extraFields]) {
    const legacyMonths = field.key === 'loanMonths' && Number.isFinite(raw?.loanTerm)
      ? Math.min(field.max / 12, Math.max(1, Math.round(raw.loanTerm))) * 12 : undefined;
    const value = raw?.[field.key] ?? legacyMonths;
    const max = fieldMax(field, inputs);
    if (typeof value === 'number' && Number.isFinite(value)) {
      const precision = field.unit === '%' ? 4 : field.unit === '$' ? 2 : 0;
      const rounded = Number(value.toFixed(precision));
      inputs[field.key] = Math.min(max, Math.max(field.min, rounded));
    } else {
      inputs[field.key] = Math.min(max, inputs[field.key]);
    }
  }
  if (type === 'mortgage') {
    restoreTermWhenItFits(inputs, raw, 'loanTerm', 'requestedLoanTerm', mortgageTermMax(inputs), maxMortgageYears);
    restoreTermWhenItFits(inputs, raw, 'oneTimePaymentYear', 'requestedOneTimePaymentYear', inputs.loanTerm, maxMortgageYears);
    if (mortgageFrequencies.some(([frequency]) => frequency === raw?.paymentFrequency)) {
      inputs.paymentFrequency = raw.paymentFrequency;
    }
  }
  if (choice?.options.some(([value]) => value === raw?.[choice.key])) inputs[choice.key] = raw[choice.key];
  if (type === 'investment') {
    restoreTermWhenItFits(inputs, raw, 'years', 'requestedYears', investmentHorizonMax(inputs), maxInvestmentYears);
  }
  return inputs;
}

export function parseScenario(location) {
  const params = new URLSearchParams(location.hash.slice(1));
  const fragment = params.get('scenario');
  const legacy = params.has('tool') ? null : new URLSearchParams(location.search).get('calc');
  try {
    const scenario = fragment ? JSON.parse(fragment) : legacy ? JSON.parse(atob(legacy)) : null;
    if (scenario && isCalculator(scenario.type)) {
      // Links from the previous picker may still carry a dollar currency code.
      if (scenario.currency != null && !['USD', 'CAD'].includes(scenario.currency)) return null;

      return {
        type: scenario.type,
        data: normalizeInputs(scenario.type, scenario.data),
      };
    }
  } catch {
    // An invalid shared scenario can still open the selected calculator.
  }
  return null;
}

export function scenarioUrl(location, type, data) {
  const url = new URL(location.origin);
  url.pathname = location.pathname;
  url.hash = new URLSearchParams({ tool: type, scenario: JSON.stringify({ type, data }) });
  return url.href;
}
