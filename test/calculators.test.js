import assert from 'node:assert/strict';
import test from 'node:test';
import { amortize, balanceAt, calculateInvestment, calculateLoan, calculateMortgage, calculateSavings } from '../src/utils/calculations.js';
import { calculators, normalizeInputs, parseScenario, scenarioUrl } from '../src/utils/calculators.js';
import { scheduleCsv } from '../src/utils/exportUtils.js';
import { compactMoney, formatDollarInput, formatMoney, formatPayoffDifference, formatPayoffTime, stripDollarPrefix } from '../src/utils/formatters.js';

function closeTo(actual, expected, difference = 0.005) {
  assert.ok(Math.abs(actual - expected) < difference, `Expected ${actual} to be within ${difference} of ${expected}`);
}

const cents = (value) => Math.round(value * 100);

function checkLoanTotals(result) {
  const sum = (key) => result.schedule.reduce((total, row) => total + cents(row[key]), 0);
  assert.equal(sum('principal'), cents(result.principal));
  assert.equal(sum('interest'), cents(result.totalInterest));
  assert.equal(sum('payment'), cents(result.totalPaid));

  let previousBalance = cents(result.principal);
  for (const row of result.schedule) {
    assert.equal(cents(row.payment), cents(row.principal) + cents(row.interest));
    assert.equal(previousBalance - cents(row.principal), cents(row.balance));
    previousBalance = cents(row.balance);
  }
  assert.equal(previousBalance, 0);
}

function checkGrowthTotals(result, initial) {
  let previousBalance = cents(initial);
  let totalContributed = cents(initial);
  let totalEarned = 0;
  for (const row of result.schedule) {
    totalContributed += cents(row.contribution);
    totalEarned += cents(row.interest);
    assert.equal(cents(row.contributed), totalContributed);
    assert.equal(cents(row.balance), previousBalance + cents(row.contribution) + cents(row.interest));
    previousBalance = cents(row.balance);
  }
  assert.equal(previousBalance, cents(result.balance));
  assert.equal(totalContributed, cents(result.contributed));
  assert.equal(totalEarned, cents(result.earned));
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
  assert.equal(result.recurringPayment, 1212);
  checkLoanTotals(result);
});

test('large mortgage extras survive shared links and cannot overpay the balance', () => {
  const data = normalizeInputs('mortgage', { extraPayment: 20_000.25, interestRate: 0 });
  const link = scenarioUrl(new URL('https://example.test/'), 'mortgage', data);
  assert.equal(parseScenario(new URL(link)).data.extraPayment, 20_000.25);

  const largest = normalizeInputs('mortgage', { ...data, extraPayment: 100_000_000 });
  assert.equal(largest.extraPayment, 100_000_000);
  const result = calculateMortgage(largest);
  assert.equal(result.periods, 1);
  assert.equal(result.recurringPayment, 240_000);
  assert.equal(result.totalPaid, 240_000);
  checkLoanTotals(result);
});

test('large one-time payments apply in the selected year and cannot overpay the balance', () => {
  const data = normalizeInputs('mortgage', { oneTimePayment: 120_000.25, oneTimePaymentYear: 2, interestRate: 0 });
  const link = scenarioUrl(new URL('https://example.test/'), 'mortgage', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'mortgage', data });
  const result = calculateMortgage(data);
  assert.equal(result.schedule[0].balance, 232_000);
  assert.equal(result.schedule[1].balance, 103_999.75);
  checkLoanTotals(result);

  const largest = normalizeInputs('mortgage', { ...data, oneTimePayment: 100_000_000 });
  assert.equal(largest.oneTimePayment, 100_000_000);
  const paid = calculateMortgage(largest);
  assert.equal(paid.periods, 24);
  assert.equal(paid.totalPaid, 240_000);
  checkLoanTotals(paid);
});

test('extended mortgage terms survive sharing and set the available prepayment years', () => {
  const data = normalizeInputs('mortgage', { loanTerm: 75, oneTimePaymentYear: 70, interestRate: 0 });
  assert.equal(data.loanTerm, 75);
  assert.equal(data.oneTimePaymentYear, 70);
  const result = calculateMortgage(data);
  assert.equal(result.periods, 900);
  checkLoanTotals(result);
  const link = scenarioUrl(new URL('https://example.test/'), 'mortgage', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'mortgage', data });
  assert.equal(normalizeInputs('mortgage', { loanTerm: 101 }).loanTerm, 100);
});

test('extended terms preserve the supported range for the highest mortgage principals', () => {
  const data = normalizeInputs('mortgage', { homePrice: 5_000_000_000_000, downPayment: 0, loanTerm: 100, interestRate: 25 });
  assert.equal(data.loanTerm, 50);
  const result = calculateMortgage(data);
  assert.ok(Number.isSafeInteger(cents(result.totalPaid)));
  checkLoanTotals(result);
  assert.equal(normalizeInputs('mortgage', { ...data, downPayment: 2_500_000_000_000, loanTerm: 100 }).loanTerm, 100);
});

test('high mortgage rates round-trip and keep long-term extra payments accurate', () => {
  const data = normalizeInputs('mortgage', {
    homePrice: 100_000_000, downPayment: 0, loanTerm: 100, interestRate: 100, extraPayment: 0.01,
  });
  assert.equal(data.interestRate, 100);
  const link = scenarioUrl(new URL('https://example.test/'), 'mortgage', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'mortgage', data });
  const result = calculateMortgage(data);
  assert.equal(result.periods, 257);
  assert.equal(result.totalPaid, 2_138_617_960.50);
  checkLoanTotals(result);

  const largest = normalizeInputs('mortgage', { ...data, homePrice: 5_000_000_000_000, oneTimePaymentYear: 15, interestRate: 101 });
  assert.equal(largest.interestRate, 100);
  assert.equal(largest.loanTerm, 12);
  assert.equal(largest.oneTimePaymentYear, 12);
  const largestResult = calculateMortgage(largest);
  assert.ok(Number.isSafeInteger(cents(largestResult.totalPaid)));
  checkLoanTotals(largestResult);
});

test('mortgage scenarios restore the requested amortization and one-time payment year once they fit again', () => {
  const shortened = normalizeInputs('mortgage', {
    homePrice: 5_000_000_000_000, downPayment: 0, loanTerm: 50, interestRate: 100,
    oneTimePayment: 1_000, oneTimePaymentYear: 45,
  });
  assert.equal(shortened.loanTerm, 12);
  assert.equal(shortened.requestedLoanTerm, 50);
  assert.equal(shortened.oneTimePaymentYear, 12);
  assert.equal(shortened.requestedOneTimePaymentYear, 45);
  const link = scenarioUrl(new URL('https://example.test/'), 'mortgage', shortened);
  const shared = parseScenario(new URL(link)).data;
  assert.deepEqual(shared, shortened);

  const stillShortened = normalizeInputs('mortgage', { ...shared, interestRate: 50 });
  assert.equal(stillShortened.loanTerm, 12);
  assert.equal(stillShortened.requestedLoanTerm, 50);
  assert.equal(stillShortened.oneTimePaymentYear, 12);
  assert.equal(stillShortened.requestedOneTimePaymentYear, 45);
  const restored = normalizeInputs('mortgage', { ...stillShortened, interestRate: 25 });
  assert.equal(restored.loanTerm, 50);
  assert.equal(restored.requestedLoanTerm, undefined);
  assert.equal(restored.oneTimePaymentYear, 45);
  assert.equal(restored.requestedOneTimePaymentYear, undefined);
  const result = calculateMortgage(restored);
  const baseline = calculateMortgage({ ...restored, oneTimePayment: 0 });
  assert.equal(result.periods, 600);
  assert.equal(result.schedule[43].balance, baseline.schedule[43].balance);
  closeTo(baseline.schedule[44].balance - result.schedule[44].balance, 1_000, 0.02);
});

test('mortgage balances compare all frequencies at the same payoff date', () => {
  const inputs = { ...calculators.mortgage.defaults, extraPayment: 1000 };
  const accelerated = calculateMortgage({ ...inputs, paymentFrequency: 'biweekly' });
  const at = accelerated.periods / accelerated.periodsPerYear;

  for (const [paymentFrequency, expected] of [['monthly', 124110.22], ['standardBiweekly', 10551.74], ['biweekly', 0]]) {
    const result = calculateMortgage({ ...inputs, paymentFrequency });
    const points = result.paymentBalances.map((y, period) => ({ x: period / result.periodsPerYear, y }));
    assert.equal(balanceAt(points, at), expected);
    assert.equal(result.paymentBalances.at(-1), 0);
    assert.equal(result.recurringPayment, result.payment + 1000);
    for (const row of result.schedule) assert.equal(result.paymentBalances[row.period], row.balance);
  }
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
  checkGrowthTotals(result, 10000);
});

test('investment supports zero and negative returns', () => {
  const inputs = calculators.investment.defaults;
  const flat = calculateInvestment({ ...inputs, returnRate: 0 });
  assert.equal(flat.balance, 70000);
  assert.equal(flat.earned, 0);
  const loss = calculateInvestment({ ...inputs, returnRate: -5 });
  assert.ok(loss.earned < 0);
});

test('large initial investments and contributions keep their full value in projections and shared links', () => {
  const data = normalizeInputs('investment', { initialAmount: 1_250_000.45, monthlyContribution: 12_500.25, returnRate: 0 });
  assert.equal(calculateInvestment(data).balance, 2_750_030.45);
  const link = scenarioUrl(new URL('https://example.test/'), 'investment', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'investment', data });

  const largest = normalizeInputs('investment', { initialAmount: 100_000_000, monthlyContribution: 100_000, years: 40, returnRate: 25 });
  assert.equal(largest.initialAmount, 100_000_000);
  assert.equal(largest.monthlyContribution, 100_000);
  const projection = calculateInvestment(largest);
  assert.ok(Number.isSafeInteger(cents(projection.balance)));
  checkGrowthTotals(projection, largest.initialAmount);
});

test('extended investment horizons round-trip and keep projected balances within cent precision', () => {
  const data = normalizeInputs('investment', { years: 75, returnRate: 0 });
  assert.equal(data.years, 75);
  assert.equal(calculateInvestment(data).balance, 460_000);
  const link = scenarioUrl(new URL('https://example.test/'), 'investment', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'investment', data });
  assert.equal(normalizeInputs('investment', { years: 101, returnRate: 0 }).years, 100);

  const large = { initialAmount: 100_000_000, monthlyContribution: 100_000, returnRate: 25, years: 100 };
  const nominal = normalizeInputs('investment', large);
  const effective = normalizeInputs('investment', { ...large, rateBasis: 'effective' });
  assert.ok(nominal.years > 40 && nominal.years < effective.years);
  for (const inputs of [nominal, effective]) {
    const result = calculateInvestment(inputs);
    assert.ok(result.balance <= 10_000_000_000_000);
    assert.ok(calculateInvestment({ ...inputs, years: inputs.years + 1 }).balance > 10_000_000_000_000);
    checkGrowthTotals(result, inputs.initialAmount);
  }
});

test('investment scenarios restore the requested horizon once it fits again', () => {
  const requested = { years: 100, initialAmount: 100_000_000, monthlyContribution: 100_000 };
  const shortened = normalizeInputs('investment', { ...requested, returnRate: 100 });
  assert.equal(shortened.years, 11);
  assert.equal(shortened.requestedYears, 100);
  const link = scenarioUrl(new URL('https://example.test/'), 'investment', shortened);
  const shared = parseScenario(new URL(link)).data;
  assert.deepEqual(shared, shortened);

  const stillShortened = normalizeInputs('investment', { ...shared, returnRate: 25 });
  assert.equal(stillShortened.years, 11);
  assert.equal(stillShortened.requestedYears, 100);
  const restored = normalizeInputs('investment', { ...stillShortened, returnRate: 0 });
  assert.equal(restored.years, 100);
  assert.equal(restored.requestedYears, undefined);
  assert.equal(calculateInvestment(restored).month, 1200);
});

test('investment returns above 25% keep their precision and safe projection horizon', () => {
  const data = normalizeInputs('investment', { years: 1, returnRate: 42.125, rateBasis: 'effective', monthlyContribution: 0 });
  assert.equal(data.returnRate, 42.125);
  assert.equal(calculateInvestment(data).balance, 14_212.50);
  const link = scenarioUrl(new URL('https://example.test/'), 'investment', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'investment', data });

  const largest = normalizeInputs('investment', { initialAmount: 100_000_000, monthlyContribution: 100_000, years: 100, returnRate: 101 });
  assert.equal(largest.returnRate, 100);
  assert.ok(largest.years < 40);
  const projection = calculateInvestment(largest);
  assert.ok(Number.isSafeInteger(cents(projection.balance)));
  checkGrowthTotals(projection, largest.initialAmount);
});

test('savings includes the final partial year and credits beginning-of-month deposits', () => {
  const result = calculateSavings({ targetAmount: 2100, startingBalance: 0, monthlySavings: 500, interestRate: 12 });
  assert.equal(result.month, 5);
  assert.equal(result.reached, true);
  closeTo(result.balance, 500 * 1.01 * (1.01 ** 5 - 1) / 0.01);
  assert.equal(result.schedule.at(-1).month, 5);
  assert.equal(result.schedule.at(-1).contribution, 2500);
  assert.equal(result.schedule.at(-1).periodCount, 5);
  checkGrowthTotals(result, 0);
});

test('large savings amounts keep their full value in projections and shared links', () => {
  const data = normalizeInputs('savings', {
    targetAmount: 500_005.45, startingBalance: 250_000.45, monthlySavings: 12_500.25, interestRate: 0,
  });
  assert.equal(data.targetAmount, 500_005.45);
  assert.equal(data.startingBalance, 250_000.45);
  const result = calculateSavings(data);
  assert.equal(result.month, 20);
  assert.equal(result.balance, 500_005.45);
  const link = scenarioUrl(new URL('https://example.test/'), 'savings', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'savings', data });
  assert.equal(normalizeInputs('savings', { monthlySavings: 100_000 }).monthlySavings, 100_000);
  assert.equal(normalizeInputs('savings', { targetAmount: 100_000_000 }).targetAmount, 100_000_000);
  assert.equal(normalizeInputs('savings', { startingBalance: 100_000_000 }).startingBalance, 100_000_000);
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

test('savings horizons default to 50 years and can reach goals beyond that limit', () => {
  const inputs = normalizeInputs('savings', { targetAmount: 72_000, monthlySavings: 100, interestRate: 0 });
  assert.equal(inputs.projectionYears, 50);
  assert.equal(calculateSavings(inputs).reached, false);

  const extended = normalizeInputs('savings', { ...inputs, projectionYears: 75 });
  const result = calculateSavings(extended);
  assert.equal(result.reached, true);
  assert.equal(result.month, 720);
  assert.equal(result.balance, 72_000);
  const link = scenarioUrl(new URL('https://example.test/'), 'savings', extended);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'savings', data: extended });
  assert.equal(normalizeInputs('savings', { projectionYears: 101 }).projectionYears, 100);
});

test('shared scenarios round-trip, legacy links open, and invalid input is bounded', () => {
  const base = new URL('https://example.test/calculators');
  const input = { ...calculators.mortgage.defaults, oneTimePayment: 6789.12, oneTimePaymentYear: 7 };
  const url = new URL(scenarioUrl(base, 'mortgage', input));
  assert.equal(url.search, '');
  assert.deepEqual(parseScenario(url), { type: 'mortgage', data: input });
  const legacy = btoa(JSON.stringify({ type: 'loan', data: { loanAmount: 9000000 } }));
  const legacyScenario = parseScenario(new URL(`?calc=${legacy}`, base));
  assert.equal(legacyScenario.data.loanAmount, 9_000_000);
  assert.equal(normalizeInputs('loan', { loanAmount: 100_000_000.01 }).loanAmount, 100_000_000);
  const oldFragment = new URLSearchParams({ scenario: JSON.stringify({ type: 'loan', data: {} }) });
  assert.deepEqual(parseScenario(new URL(`#${oldFragment}`, base)), { type: 'loan', data: calculators.loan.defaults });
  assert.equal(parseScenario(new URL(`?calc=${legacy}#tool=savings`, base)), null);
  assert.equal(parseScenario(new URL('#scenario=malformed', base)), null);
});

test('CSV schedule has numeric currency cells and fixed decimal precision', () => {
  const csv = scheduleCsv(
    [{ key: 'year', label: 'Year' }, { key: 'payment', label: 'Payment' }, { key: 'periodCount', label: 'Payments in year' }],
    [{ year: 1, payment: 1234.5, periodCount: 6 }],
  );
  assert.equal(csv, 'Year,Payment,Payments in year\r\n1,1234.50,6');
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

test('previous dollar scenario links still open without attaching a currency label', () => {
  const base = new URL('https://example.test/calculators');
  const data = calculators.savings.defaults;
  const oldLink = (currency) => new URL('#' + new URLSearchParams({
    scenario: JSON.stringify({ type: 'savings', data, currency }),
  }), base);

  for (const currency of ['USD', 'CAD']) {
    assert.deepEqual(parseScenario(oldLink(currency)), { type: 'savings', data });
  }
  assert.equal(parseScenario(oldLink('MXN')), null);
});

test('monetary values use a plain dollar sign and accept existing pasted formats', () => {
  assert.equal(formatMoney(1234.5, true), '$1,234.50');
  assert.equal(formatDollarInput(1234.5), '1,234.50');
  assert.equal(formatDollarInput(1234.05), '1,234.05');
  assert.equal(formatDollarInput(1234), '1,234');
  assert.equal(formatDollarInput(0), '0');
  assert.equal(compactMoney(1234000), '$1.2M');
  assert.equal(stripDollarPrefix(' $1,234.50 '), '1,234.50');
  assert.equal(stripDollarPrefix('CA$1,234.50'), '1,234.50');
});

test('twice-yearly mortgage matches the published 25-year fixed mortgage benchmark', () => {
  const result = calculateMortgage({
    ...calculators.mortgage.defaults, homePrice: 100000, downPayment: 0,
    interestRate: 5, loanTerm: 25, compounding: 'semiannual',
  });
  assert.equal(cents(result.payment), 58160);
  assert.equal(result.periods, 300);
  assert.equal(result.totalInterest, 74481.50);
  assert.equal(result.totalPaid, 174481.50);
  checkLoanTotals(result);
});

test('accelerated payments use the equivalent biweekly interest rate', () => {
  const result = amortize({ principal: 200000, annualRate: 5, years: 25, compounding: 'semiannual', frequency: 'biweekly' });
  const rate = 1.025 ** (2 / 26) - 1;
  const factor = (1 + rate) ** 26;
  const firstYearBalance = 200000 * factor - (581.604985037 / rate) * (factor - 1);
  closeTo(result.schedule[0].balance, firstYearBalance);
  assert.equal(result.periods, 559);
  checkLoanTotals(result);
});

test('ordinary fixed-rate loan matches the closed-form payment and payoff totals', () => {
  const result = calculateLoan({ loanAmount: 10000, interestRate: 6, loanTerm: 3 });
  assert.equal(cents(result.payment), 30422);
  assert.equal(result.totalPaid, 10951.90);
  assert.equal(result.totalInterest, 951.90);
  checkLoanTotals(result);
});

test('large loans retain their cents and higher rates through calculations and shared links', () => {
  const data = normalizeInputs('loan', { loanAmount: 1_250_000.45, loanMonths: 60, interestRate: 62.125 });
  assert.equal(data.interestRate, 62.125);
  const link = scenarioUrl(new URL('https://example.test/'), 'loan', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'loan', data });
  const result = calculateLoan(data);
  const rate = 0.62125 / 12;
  closeTo(result.payment, 1_250_000.45 * rate / (1 - (1 + rate) ** -60));
  checkLoanTotals(result);
});

test('an effective annual return produces exactly the entered annual growth', () => {
  const result = calculateInvestment({
    initialAmount: 10000, monthlyContribution: 0, returnRate: -12.5, years: 2, rateBasis: 'effective',
  });
  assert.equal(result.schedule[0].balance, 8750);
  assert.equal(result.balance, 7656.25);
  checkGrowthTotals(result, 10000);
});

test('savings APY reaches the modeled annual yield after twelve months', () => {
  const result = calculateSavings({
    startingBalance: 1000, targetAmount: 1050, monthlySavings: 0, interestRate: 5, rateBasis: 'effective',
  });
  assert.equal(result.month, 12);
  assert.equal(result.balance, 1050);
  assert.equal(result.reached, true);
  checkGrowthTotals(result, 1000);
});

test('savings rates above 25% preserve their precision and annual yield', () => {
  const data = normalizeInputs('savings', {
    startingBalance: 10_000, targetAmount: 14_212.50, monthlySavings: 0, interestRate: 42.125, rateBasis: 'effective',
  });
  const result = calculateSavings(data);
  assert.equal(data.interestRate, 42.125);
  assert.equal(result.month, 12);
  assert.equal(result.balance, 14_212.50);
  assert.equal(result.reached, true);
  const link = scenarioUrl(new URL('https://example.test/'), 'savings', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'savings', data });
  assert.equal(normalizeInputs('savings', { interestRate: 101 }).interestRate, 100);
});

test('rate precision and calculation options survive normalization and sharing', () => {
  const base = new URL('https://example.test/');
  for (const [type, settings] of Object.entries({
    mortgage: { interestRate: 4.125, compounding: 'semiannual' },
    loan: { interestRate: 0.0625 },
    investment: { returnRate: 3.125, rateBasis: 'effective' },
    savings: { interestRate: 4.125, rateBasis: 'effective' },
  })) {
    const data = normalizeInputs(type, settings);
    for (const [key, value] of Object.entries(settings)) assert.equal(data[key], value);
    assert.deepEqual(parseScenario(new URL(scenarioUrl(base, type, data))), { type, data });
  }
  assert.equal(normalizeInputs('mortgage', {}).compounding, 'monthly');
  assert.equal(normalizeInputs('savings', { rateBasis: 'invalid' }).rateBasis, 'nominal');
});

test('previous negative investment rates open at zero in saved and shared scenarios', () => {
  const settings = { returnRate: -3.125, rateBasis: 'effective', initialAmount: 24000 };
  const saved = normalizeInputs('investment', settings);
  assert.equal(saved.returnRate, 0);
  assert.equal(saved.rateBasis, settings.rateBasis);
  assert.equal(saved.initialAmount, settings.initialAmount);
  const link = scenarioUrl(new URL('https://example.test/'), 'investment', settings);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'investment', data: saved });
});

test('tiny balances still have a payable amount and retire cleanly', () => {
  const result = amortize({ principal: 0.01, annualRate: 0, years: 50 });
  assert.equal(result.payment, 0.01);
  assert.equal(result.periods, 1);
  checkLoanTotals(result);
});

test('standard biweekly divides twelve monthly payments into 26 smaller payments', () => {
  const inputs = { ...calculators.mortgage.defaults, homePrice: 100000, downPayment: 0, interestRate: 5, loanTerm: 25 };
  const monthly = calculateMortgage(inputs);
  const standard = calculateMortgage({ ...inputs, paymentFrequency: 'standardBiweekly' });
  const accelerated = calculateMortgage({ ...inputs, paymentFrequency: 'biweekly' });
  assert.equal(standard.periodsPerYear, 26);
  closeTo(standard.payment * 26, monthly.payment * 12);
  assert.ok(standard.payment < accelerated.payment);
  assert.ok(standard.totalInterest > accelerated.totalInterest);
  assert.equal(standard.schedule[0].periodCount, 26);
  checkLoanTotals(standard);
});

test('an 18-month loan closes after a six-payment final year', () => {
  const result = calculateLoan({ loanAmount: 18000, loanMonths: 18, interestRate: 6 });
  const monthlyRate = 0.06 / 12;
  closeTo(result.payment, 18000 * monthlyRate / (1 - (1 + monthlyRate) ** -18));
  assert.equal(result.periods, 18);
  assert.deepEqual(result.schedule.map(({ periodCount }) => periodCount), [12, 6]);
  checkLoanTotals(result);
});

test('saved loan terms in years migrate to months and updated scenarios round-trip', () => {
  const legacy = normalizeInputs('loan', { loanAmount: 10000, loanTerm: 3, interestRate: 4 });
  const updated = normalizeInputs('loan', { ...legacy, loanMonths: 18, loanTerm: 3 });
  const base = new URL('https://example.test/');
  assert.equal(legacy.loanMonths, 36);
  assert.equal(updated.loanMonths, 18);
  assert.deepEqual(parseScenario(new URL(scenarioUrl(base, 'loan', updated))), { type: 'loan', data: updated });
  assert.equal(normalizeInputs('mortgage', { paymentFrequency: 'standardBiweekly' }).paymentFrequency, 'standardBiweekly');
});

test('extended loan terms round-trip and reconcile at the highest supported amount and rate', () => {
  const data = normalizeInputs('loan', { loanAmount: 100_000_000, loanMonths: 720, interestRate: 101 });
  assert.equal(data.loanMonths, 720);
  assert.equal(data.interestRate, 100);
  const result = calculateLoan(data);
  assert.equal(result.periods, 720);
  assert.equal(cents(result.totalPaid), cents(720 * result.payment));
  assert.equal(result.totalInterest, 5_900_000_000);
  checkLoanTotals(result);
  const link = scenarioUrl(new URL('https://example.test/'), 'loan', data);
  assert.deepEqual(parseScenario(new URL(link)), { type: 'loan', data });
  assert.equal(normalizeInputs('loan', { loanTerm: 50 }).loanMonths, 600);
  assert.equal(normalizeInputs('loan', { loanMonths: 721 }).loanMonths, 720);
});

test('payoff time displays monthly and biweekly periods in elapsed time', () => {
  assert.equal(formatPayoffTime(18, 12), '1 year, 6 months');
  assert.equal(formatPayoffTime(6, 12), '6 months');
  assert.equal(formatPayoffTime(3, 26), '6 weeks');
  assert.equal(formatPayoffTime(25, 26), '50 weeks');
  assert.equal(formatPayoffTime(26, 26), '1 year');
  assert.equal(formatPayoffTime(28, 26), 'About 1 year, 1 month');
  assert.equal(formatPayoffTime(777, 26), 'About 29 years, 11 months');
  assert.equal(formatPayoffTime(626, 26), 'About 24 years, 1 month');
  assert.equal(formatPayoffTime(0, 26), 'Paid off');
});

test('payoff differences compare elapsed time across payment frequencies', () => {
  const monthly = { periods: 360, periodsPerYear: 12 };
  assert.equal(formatPayoffDifference({ periods: 777, periodsPerYear: 26 }, monthly), '6 weeks sooner vs. monthly');
  assert.equal(formatPayoffDifference({ periods: 626, periodsPerYear: 26 }, monthly), 'About 5 years, 11 months sooner vs. monthly');
  assert.equal(formatPayoffDifference({ periods: 754, periodsPerYear: 26 }, monthly), '1 year sooner vs. monthly');
  assert.equal(formatPayoffDifference({ periods: 755, periodsPerYear: 26 }, monthly), '50 weeks sooner vs. monthly');
  assert.equal(formatPayoffDifference({ periods: 780, periodsPerYear: 26 }, monthly), 'Same payoff time as monthly');
  assert.equal(formatPayoffDifference({ periods: 781, periodsPerYear: 26 }, monthly), '2 weeks later vs. monthly');
  assert.equal(
    formatPayoffDifference({ periods: 2, periodsPerYear: 26 }, { periods: 1, periodsPerYear: 12 }),
    'Less than 1 week sooner vs. monthly',
  );
  assert.equal(
    formatPayoffDifference({ periods: 1, periodsPerYear: 26 }, { periods: 1, periodsPerYear: 12 }),
    'About 2 weeks sooner vs. monthly',
  );
});
