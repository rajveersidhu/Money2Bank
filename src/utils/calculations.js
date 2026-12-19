const monthsPerYear = 12;
const tolerance = 0.000001;

function fixedPayment(principal, rate, periods) {
  if (rate === 0) return principal / periods;
  return principal * rate / -Math.expm1(-periods * Math.log1p(rate));
}

export function amortize({
  principal, annualRate, years, frequency = 'monthly',
  extra = 0, lumpSum = 0, lumpYear = 1,
}) {
  const periodsPerYear = frequency === 'biweekly' ? 26 : monthsPerYear;
  const monthly = fixedPayment(principal, annualRate / 1200, years * monthsPerYear);
  const payment = frequency === 'biweekly' ? monthly / 2 : monthly;
  const periodRate = annualRate / 100 / periodsPerYear;
  const maxPeriods = years * periodsPerYear;
  const schedule = [];
  let balance = principal;
  let periods = 0;
  let totalInterest = 0;
  let yearPrincipal = 0;
  let yearInterest = 0;

  while (balance > 0 && periods < maxPeriods) {
    periods++;
    const interest = balance * periodRate;
    const lump = periods === lumpYear * periodsPerYear ? lumpSum : 0;
    const payable = payment + extra + lump - interest;
    // Settle any floating-point residue in the final scheduled payment.
    const principalPaid = periods === maxPeriods || balance - payable <= tolerance ? balance : payable;
    balance -= principalPaid;
    totalInterest += interest;
    yearInterest += interest;
    yearPrincipal += principalPaid;

    if (periods % periodsPerYear === 0 || balance === 0) {
      schedule.push({
        year: Math.ceil(periods / periodsPerYear),
        period: periods,
        payment: yearPrincipal + yearInterest,
        principal: yearPrincipal,
        interest: yearInterest,
        balance,
      });
      yearInterest = 0;
      yearPrincipal = 0;
    }
  }

  return {
    principal, payment, totalInterest, totalPaid: principal + totalInterest,
    periods, periodsPerYear, schedule,
  };
}

export function calculateMortgage(inputs) {
  const terms = {
    principal: inputs.homePrice - inputs.downPayment,
    annualRate: inputs.interestRate,
    years: inputs.loanTerm,
    frequency: inputs.paymentFrequency,
  };
  const result = amortize({
    ...terms, extra: inputs.extraPayment, lumpSum: inputs.oneTimePayment,
    lumpYear: inputs.oneTimePaymentYear,
  });
  const baseline = inputs.extraPayment || inputs.oneTimePayment ? amortize(terms) : result;
  return {
    ...result,
    interestSaved: Math.max(0, baseline.totalInterest - result.totalInterest),
    periodsSaved: baseline.periods - result.periods,
  };
}

export function calculateLoan(inputs) {
  return amortize({
    principal: inputs.loanAmount, annualRate: inputs.interestRate, years: inputs.loanTerm,
  });
}

function projectGrowth({ initial, monthly, annualRate, maxMonths, goal, atStart = false }) {
  const rate = annualRate / 1200;
  const schedule = [];
  let balance = initial;
  let month = 0;
  let yearInterest = 0;
  let yearContribution = 0;

  while (month < maxMonths && (goal === undefined || goal - balance > tolerance)) {
    month++;
    const interest = (balance + (atStart ? monthly : 0)) * rate;
    balance += monthly + interest;
    yearInterest += interest;
    yearContribution += monthly;

    const reachedGoal = goal !== undefined && goal - balance <= tolerance;
    if (month % monthsPerYear === 0 || month === maxMonths || reachedGoal) {
      schedule.push({
        year: Math.ceil(month / monthsPerYear),
        month,
        contribution: yearContribution,
        interest: yearInterest,
        contributed: initial + monthly * month,
        balance,
      });
      yearInterest = 0;
      yearContribution = 0;
    }
  }

  const contributed = initial + monthly * month;
  return { balance, month, contributed, earned: balance - contributed, schedule };
}

export function calculateInvestment(inputs) {
  return projectGrowth({
    initial: inputs.initialAmount, monthly: inputs.monthlyContribution,
    annualRate: inputs.returnRate, maxMonths: inputs.years * monthsPerYear,
  });
}

export function calculateSavings(inputs) {
  const result = projectGrowth({
    initial: inputs.startingBalance, monthly: inputs.monthlySavings,
    annualRate: inputs.interestRate, maxMonths: 50 * monthsPerYear,
    goal: inputs.targetAmount, atStart: true,
  });
  return { ...result, reached: inputs.targetAmount - result.balance <= tolerance };
}
