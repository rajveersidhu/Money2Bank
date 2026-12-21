const monthsPerYear = 12;
const toCents = (amount) => Math.round(amount * 100);
const toDollars = (cents) => cents / 100;

function periodicRate(annualRate, compoundsPerYear, periodsPerYear) {
  const compoundRate = annualRate / 100 / compoundsPerYear;
  if (compoundsPerYear === periodsPerYear) return compoundRate;
  return Math.expm1(compoundsPerYear / periodsPerYear * Math.log1p(compoundRate));
}

function fixedPayment(principal, rate, periods) {
  if (rate === 0) return principal / periods;
  return principal * rate / -Math.expm1(-periods * Math.log1p(rate));
}

export function amortize({
  principal, annualRate, years, months = years * monthsPerYear,
  frequency = 'monthly', compounding = 'monthly',
  extra = 0, lumpSum = 0, lumpYear = 1, trackBalances = false,
}) {
  const periodsPerYear = frequency === 'monthly' ? monthsPerYear : 26;
  const compoundsPerYear = compounding === 'semiannual' ? 2 : monthsPerYear;
  const monthlyRate = periodicRate(annualRate, compoundsPerYear, monthsPerYear);
  const monthly = fixedPayment(principal, monthlyRate, months);
  const regularPayment = frequency === 'biweekly' ? monthly / 2 : monthly * monthsPerYear / periodsPerYear;
  const payment = principal > 0 ? Math.max(0.01, regularPayment) : 0;
  const periodRate = periodicRate(annualRate, compoundsPerYear, periodsPerYear);
  const maxPeriods = Math.round(months * periodsPerYear / monthsPerYear);
  const discountMonthlyPayments = frequency === 'monthly' && regularPayment >= 0.01;
  const logGrowth = discountMonthlyPayments ? Math.log1p(periodRate) : 0;
  const discountedTerm = logGrowth === 0 ? maxPeriods : -Math.expm1(-maxPeriods * logGrowth);
  const schedule = [];
  const paymentBalances = trackBalances ? [principal] : undefined;
  let balance = principal;
  let periods = 0;
  let totalInterest = 0;
  let extraBalanceReduction = 0;
  let lastBalanceCents = toCents(principal);
  let lastInterestCents = 0;

  while (balance > 0 && periods < maxPeriods) {
    periods++;
    const lumpPeriod = lumpYear * periodsPerYear;
    const lump = periods === lumpPeriod ? lumpSum : 0;
    if (discountMonthlyPayments) {
      // Track extra principal separately from the scheduled balance to avoid rounding drift.
      const left = maxPeriods - periods;
      const discountedRemaining = logGrowth === 0 ? left : -Math.expm1(-left * logGrowth);
      const scheduledBalance = principal * (discountedRemaining / discountedTerm);
      extraBalanceReduction += extraBalanceReduction * periodRate + extra + lump;
      const remaining = scheduledBalance - extraBalanceReduction;
      balance = toCents(remaining) <= 0 ? 0 : remaining;
      const totalPayments = (payment + extra) * periods + (periods >= lumpPeriod ? lumpSum : 0) + Math.min(0, remaining);
      totalInterest = periodRate === 0 ? 0 : totalPayments - (principal - balance);
    } else {
      const interest = balance * periodRate;
      const payable = payment + extra + lump - interest;
      const remaining = balance - payable;
      balance = periods === maxPeriods || toCents(remaining) <= 0 ? 0 : remaining;
      totalInterest += interest;
    }
    paymentBalances?.push(toDollars(toCents(balance)));

    if (periods % periodsPerYear === 0 || balance === 0) {
      // Derive displayed cash flows from rounded cumulative amounts so each year reconciles.
      const balanceCents = toCents(balance);
      const interestCents = toCents(totalInterest);
      const yearPrincipal = lastBalanceCents - balanceCents;
      const yearInterest = interestCents - lastInterestCents;
      schedule.push({
        year: Math.ceil(periods / periodsPerYear),
        period: periods,
        periodCount: periods - (schedule.at(-1)?.period ?? 0),
        payment: toDollars(yearPrincipal + yearInterest),
        principal: toDollars(yearPrincipal),
        interest: toDollars(yearInterest),
        balance: toDollars(balanceCents),
      });
      lastBalanceCents = balanceCents;
      lastInterestCents = interestCents;
    }
  }

  return {
    principal, payment, totalInterest: toDollars(lastInterestCents),
    totalPaid: toDollars(toCents(principal) + lastInterestCents),
    periods, periodsPerYear, schedule, paymentBalances,
    recurringPayment: principal > 0 ? Math.min(payment + extra, principal * (1 + periodRate)) : 0,
  };
}

export function calculateMortgage(inputs) {
  const terms = {
    principal: toDollars(toCents(inputs.homePrice) - toCents(inputs.downPayment)),
    annualRate: inputs.interestRate,
    years: inputs.loanTerm,
    frequency: inputs.paymentFrequency,
    compounding: inputs.compounding,
  };
  const result = amortize({
    ...terms, extra: inputs.extraPayment, lumpSum: inputs.oneTimePayment,
    lumpYear: inputs.oneTimePaymentYear, trackBalances: true,
  });
  const baseline = inputs.extraPayment || inputs.oneTimePayment ? amortize(terms) : result;
  return {
    ...result,
    interestSaved: toDollars(Math.max(0, toCents(baseline.totalInterest) - toCents(result.totalInterest))),
    periodsSaved: baseline.periods - result.periods,
  };
}

export function balanceAt(points, year) {
  let first = 0;
  let last = points.length - 1;
  while (first < last) {
    const middle = Math.ceil((first + last) / 2);
    if (points[middle].x <= year) first = middle;
    else last = middle - 1;
  }
  return points[first].y;
}

export function calculateLoan(inputs) {
  return amortize({
    principal: inputs.loanAmount, annualRate: inputs.interestRate,
    months: inputs.loanMonths ?? inputs.loanTerm * monthsPerYear,
  });
}

function projectGrowth({ initial, monthly, rate, maxMonths, goal, atStart = false }) {
  const initialCents = toCents(initial);
  const depositCents = toCents(monthly);
  const goalCents = goal === undefined ? Infinity : toCents(goal);
  const schedule = [];
  let balance = initial;
  let month = 0;
  let lastBalanceCents = initialCents;
  let lastContributedCents = initialCents;

  while (month < maxMonths && toCents(balance) < goalCents) {
    month++;
    const interest = (balance + (atStart ? monthly : 0)) * rate;
    balance += monthly + interest;

    const balanceCents = toCents(balance);
    if (month % monthsPerYear === 0 || month === maxMonths || balanceCents >= goalCents) {
      const contributedCents = initialCents + depositCents * month;
      const yearContribution = contributedCents - lastContributedCents;
      schedule.push({
        year: Math.ceil(month / monthsPerYear),
        month,
        periodCount: month - (schedule.at(-1)?.month ?? 0),
        contribution: toDollars(yearContribution),
        interest: toDollars(balanceCents - lastBalanceCents - yearContribution),
        contributed: toDollars(contributedCents),
        balance: toDollars(balanceCents),
      });
      lastBalanceCents = balanceCents;
      lastContributedCents = contributedCents;
    }
  }

  return {
    balance: toDollars(lastBalanceCents), month, schedule,
    contributed: toDollars(lastContributedCents),
    earned: toDollars(lastBalanceCents - lastContributedCents),
  };
}

function investmentMonthlyRate({ returnRate, rateBasis }) {
  return periodicRate(returnRate, rateBasis === 'effective' ? 1 : monthsPerYear, monthsPerYear);
}

export const maxInvestmentYears = 100;

export function investmentHorizonMax(inputs) {
  // Leave headroom for cent rounding when projections grow very large.
  const maxBalance = 10_000_000_000_000;
  const rate = investmentMonthlyRate(inputs);
  if (rate <= 0) return maxInvestmentYears;

  // Invert the future value of a starting balance plus end-of-month deposits.
  const { initialAmount, monthlyContribution } = inputs;
  const growthBase = initialAmount + monthlyContribution / rate;
  if (growthBase === 0) return maxInvestmentYears;
  const months = Math.log1p((maxBalance - initialAmount) / growthBase) / Math.log1p(rate);
  return Math.min(maxInvestmentYears, Math.floor(months / monthsPerYear));
}

export function calculateInvestment(inputs) {
  return projectGrowth({
    initial: inputs.initialAmount, monthly: inputs.monthlyContribution,
    rate: investmentMonthlyRate(inputs),
    maxMonths: inputs.years * monthsPerYear,
  });
}

export const defaultSavingsProjectionYears = 50;

export function calculateSavings(inputs) {
  const result = projectGrowth({
    initial: inputs.startingBalance, monthly: inputs.monthlySavings,
    rate: periodicRate(inputs.interestRate, inputs.rateBasis === 'effective' ? 1 : 12, monthsPerYear),
    maxMonths: (inputs.projectionYears ?? defaultSavingsProjectionYears) * monthsPerYear,
    goal: inputs.targetAmount, atStart: true,
  });
  return { ...result, reached: result.balance >= inputs.targetAmount };
}
