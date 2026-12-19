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
  principal, annualRate, years, frequency = 'monthly', compounding = 'monthly',
  extra = 0, lumpSum = 0, lumpYear = 1,
}) {
  const biweekly = frequency === 'biweekly';
  const periodsPerYear = biweekly ? 26 : monthsPerYear;
  const compoundsPerYear = compounding === 'semiannual' ? 2 : monthsPerYear;
  const monthlyRate = periodicRate(annualRate, compoundsPerYear, monthsPerYear);
  const monthly = fixedPayment(principal, monthlyRate, years * monthsPerYear);
  const payment = principal > 0 ? Math.max(0.01, biweekly ? monthly / 2 : monthly) : 0;
  const periodRate = periodicRate(annualRate, compoundsPerYear, periodsPerYear);
  const maxPeriods = years * periodsPerYear;
  const schedule = [];
  let balance = principal;
  let periods = 0;
  let totalInterest = 0;
  let lastBalanceCents = toCents(principal);
  let lastInterestCents = 0;

  while (balance > 0 && periods < maxPeriods) {
    periods++;
    const interest = balance * periodRate;
    const lump = periods === lumpYear * periodsPerYear ? lumpSum : 0;
    const payable = payment + extra + lump - interest;
    // The last scheduled payment settles any floating-point residue.
    const remaining = balance - payable;
    balance = periods === maxPeriods || toCents(remaining) <= 0 ? 0 : remaining;
    totalInterest += interest;

    if (periods % periodsPerYear === 0 || balance === 0) {
      // Derive displayed cash flows from rounded cumulative amounts so each year reconciles.
      const balanceCents = toCents(balance);
      const interestCents = toCents(totalInterest);
      const yearPrincipal = lastBalanceCents - balanceCents;
      const yearInterest = interestCents - lastInterestCents;
      schedule.push({
        year: Math.ceil(periods / periodsPerYear),
        period: periods,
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
    periods, periodsPerYear, schedule,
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
    lumpYear: inputs.oneTimePaymentYear,
  });
  const baseline = inputs.extraPayment || inputs.oneTimePayment ? amortize(terms) : result;
  return {
    ...result,
    interestSaved: toDollars(Math.max(0, toCents(baseline.totalInterest) - toCents(result.totalInterest))),
    periodsSaved: baseline.periods - result.periods,
  };
}

export function calculateLoan(inputs) {
  return amortize({
    principal: inputs.loanAmount, annualRate: inputs.interestRate, years: inputs.loanTerm,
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

export function calculateInvestment(inputs) {
  return projectGrowth({
    initial: inputs.initialAmount, monthly: inputs.monthlyContribution,
    rate: periodicRate(inputs.returnRate, inputs.rateBasis === 'effective' ? 1 : 12, monthsPerYear),
    maxMonths: inputs.years * monthsPerYear,
  });
}

export function calculateSavings(inputs) {
  const result = projectGrowth({
    initial: inputs.startingBalance, monthly: inputs.monthlySavings,
    rate: periodicRate(inputs.interestRate, inputs.rateBasis === 'effective' ? 1 : 12, monthsPerYear),
    maxMonths: 50 * monthsPerYear,
    goal: inputs.targetAmount, atStart: true,
  });
  return { ...result, reached: result.balance >= inputs.targetAmount };
}
