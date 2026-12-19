import assert from 'node:assert/strict';
import test from 'node:test';
import { amortize, calculateInvestment, calculateMortgage, calculateSavings } from '../src/utils/calculations.js';
import { calculators, normalizeInputs, parseScenario, scenarioUrl } from '../src/utils/calculators.js';
import { scheduleCsv } from '../src/utils/exportUtils.js';
import { currencyFormatters } from '../src/utils/formatters.js';
import { stripCurrencyPrefix } from '../src/utils/currencies.js';

function closeTo(actual, expected, difference = 0.005) {
  assert.ok(Math.abs(actual - expected) < difference, `Expected ${actual} to be within ${difference} of ${expected}`);
}

function checkLoanTotals(result) {
  const sum = (key) => result.schedule.reduce((total, row) => total + row[key], 0);
  closeTo(sum('principal'), result.principal);
  closeTo(sum('interest'), result.totalInterest);
  closeTo(sum('payment'), result.totalPaid);
  if (result.principal > 0) assert.equal(result.schedule.at(-1).balance, 0);
}

test('fixed mortgage matches the standard $100,000 at 4% for 30 years example', () => {
  const result = amortize({ principal: 100000, annualRate: 4, years: 30 });
  closeTo(result.payment, 477.4153);
  assert.equal(result.periods, 360);
  checkLoanTotals(result);
});

test('zero-interest loan has equal payments and no interest', () => {
  const result = amortize({ principal: 12000, annualRate: 0, years: 2 });
  assert.equal(result.payment, 500);
  assert.equal(result.totalInterest, 0);
  checkLoanTotals(result);
});

test('an extra payment is capped at the outstanding balance', () => {
  const result = amortize({ principal: 1200, annualRate: 12, years: 1, extra: 2000 });
  assert.equal(result.periods, 1);
  assert.equal(result.schedule[0].payment, 1212);
  checkLoanTotals(result);
});

test('biweekly schedule counts payments at 26 per year and applies a lump sum at year end', () => {
  const inputs = { ...calculators.mortgage.defaults, paymentFrequency: 'biweekly' };
  const baseline = calculateMortgage(inputs);
  const result = calculateMortgage({ ...inputs, oneTimePayment: 50000, oneTimePaymentYear: 2 });
  const monthly = calculateMortgage(calculators.mortgage.defaults);
  closeTo(result.payment, monthly.payment / 2);
  assert.equal(result.schedule[0].period, 26);
  closeTo(result.schedule[0].balance, baseline.schedule[0].balance);
  closeTo(baseline.schedule[1].balance - result.schedule[1].balance, 50000);
  assert.ok(result.interestSaved > 0);
  assert.ok(result.periodsSaved > 0);
  checkLoanTotals(result);
});

test('mortgage normalizes dependent fields and fully paid homes have no schedule', () => {
  const inputs = normalizeInputs('mortgage', {
    homePrice: 200000, downPayment: 500000, loanTerm: 3, oneTimePaymentYear: 15,
  });
  assert.equal(inputs.oneTimePaymentYear, 3);
  assert.equal(inputs.downPayment, inputs.homePrice);
  const result = calculateMortgage(inputs);
  assert.equal(result.payment, 0);
  assert.deepEqual(result.schedule, []);
});

test('investment summary and annual rows agree with end-of-month deposits', () => {
  const result = calculateInvestment(calculators.investment.defaults);
  const monthly = 0.07 / 12;
  const factor = (1 + monthly) ** 120;
  closeTo(result.balance, 10000 * factor + 500 * (factor - 1) / monthly);
  closeTo(result.schedule.at(-1).balance, result.balance);
  closeTo(result.schedule.reduce((total, row) => total + row.interest, 0), result.earned);
});

test('investment supports zero and negative returns', () => {
  const inputs = calculators.investment.defaults;
  const flat = calculateInvestment({ ...inputs, returnRate: 0 });
  assert.equal(flat.balance, 70000);
  assert.equal(flat.earned, 0);
  const loss = calculateInvestment({ ...inputs, returnRate: -5 });
  assert.ok(loss.earned < 0);
});

test('savings includes the final partial year and credits beginning-of-month deposits', () => {
  const result = calculateSavings({ targetAmount: 2100, startingBalance: 0, monthlySavings: 500, interestRate: 12 });
  assert.equal(result.month, 5);
  assert.equal(result.reached, true);
  closeTo(result.balance, 500 * 1.01 * (1.01 ** 5 - 1) / 0.01);
  assert.equal(result.schedule.at(-1).month, 5);
  assert.equal(result.schedule.at(-1).contribution, 2500);
});

test('savings distinguishes an unreachable goal from one already met', () => {
  const inputs = { targetAmount: 1000, startingBalance: 0, monthlySavings: 0, interestRate: 0 };
  const unreachable = calculateSavings(inputs);
  assert.equal(unreachable.reached, false);
  assert.equal(unreachable.month, 600);
  const immediate = calculateSavings({ ...inputs, startingBalance: 1000 });
  assert.equal(immediate.reached, true);
  assert.equal(immediate.month, 0);
  assert.deepEqual(immediate.schedule, []);
});

test('shared scenarios round-trip, legacy links open, and invalid input is bounded', () => {
  const base = new URL('https://example.test/calculators');
  const input = { ...calculators.mortgage.defaults, oneTimePayment: 6789.12, oneTimePaymentYear: 7 };
  const url = new URL(scenarioUrl(base, 'mortgage', input));
  assert.equal(url.search, '');
  assert.deepEqual(parseScenario(url), { type: 'mortgage', data: input, currency: 'USD' });
  const legacy = btoa(JSON.stringify({ type: 'loan', data: { loanAmount: 9000000 } }));
  const legacyScenario = parseScenario(new URL(`?calc=${legacy}`, base));
  assert.equal(legacyScenario.data.loanAmount, 100000);
  assert.equal(legacyScenario.currency, 'USD');
  const oldFragment = new URLSearchParams({ scenario: JSON.stringify({ type: 'loan', data: {} }) });
  assert.equal(parseScenario(new URL(`#${oldFragment}`, base)).currency, 'USD');
  assert.equal(parseScenario(new URL(`?calc=${legacy}#tool=savings`, base)), null);
  assert.equal(parseScenario(new URL('#scenario=malformed', base)), null);
});

test('CSV schedule has numeric currency cells and fixed decimal precision', () => {
  const csv = scheduleCsv(
    [{ key: 'year', label: 'Year' }, { key: 'payment', label: 'Payment' }],
    [{ year: 1, payment: 1234.5 }],
    'CAD',
  );
  assert.equal(csv, 'Year,Payment (CAD)\r\n1,1234.50');
});

test('home prices above $6 million persist through calculation and share links', () => {
  const inputs = normalizeInputs('mortgage', { ...calculators.mortgage.defaults, homePrice: 12500000.25, downPayment: 2500000.05 });
  assert.equal(inputs.homePrice, 12500000.25);
  assert.equal(inputs.downPayment, 2500000.05);
  const result = calculateMortgage(inputs);
  closeTo(result.principal, 10000000.20);
  checkLoanTotals(result);
  const url = new URL(scenarioUrl(new URL('https://example.test/'), 'mortgage', inputs));
  assert.deepEqual(parseScenario(url)?.data, inputs);
});

test('a large monthly mortgage closes the final row despite floating-point residue', () => {
  const result = amortize({ principal: 1000000000, annualRate: 6.5, years: 30 });
  assert.equal(result.periods, 360);
  checkLoanTotals(result);
});

test('scenarios preserve the selected currency and keep their input amounts', () => {
  const base = new URL('https://example.test/calculators');
  const data = calculators.savings.defaults;
  for (const currency of ['USD', 'CAD', 'MXN']) {
    const url = new URL(scenarioUrl(base, 'savings', data, currency));
    assert.deepEqual(parseScenario(url), { type: 'savings', data, currency });
  }
  const unknown = new URL(scenarioUrl(base, 'savings', data, 'XXX'));
  assert.equal(parseScenario(unknown).currency, 'USD');
});

test('currency formats distinguish dollars and pesos and support pasted amounts', () => {
  assert.equal(currencyFormatters.USD.money(1234.5, true), '$1,234.50');
  assert.equal(currencyFormatters.CAD.money(1234.5, true), 'CA$1,234.50');
  assert.equal(currencyFormatters.MXN.money(1234.5, true), 'MX$1,234.50');
  assert.equal(stripCurrencyPrefix(' CAD 1,234.50 ', 'CAD'), '1,234.50');
  assert.equal(stripCurrencyPrefix('MX$1,234.50', 'MXN'), '1,234.50');
  assert.equal(stripCurrencyPrefix('CA$1,234.50', 'MXN'), 'CA$1,234.50');
});
