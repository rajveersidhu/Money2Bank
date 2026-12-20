export const calculatorFields = {
  mortgage: {
    homePrice: [0, 5_000_000_000_000, 300_000],
    downPayment: [0, 5_000_000_000_000, 60_000],
    loanTerm: [1, 50, 30, true],
    interestRate: [0, 25, 6.5],
    compounding: ["monthly", "semiannual"],
    paymentFrequency: ["monthly", "standardBiweekly", "biweekly"],
    extraPayment: [0, 100_000, 0],
    oneTimePayment: [0, 100_000_000, 0],
    oneTimePaymentYear: [1, 50, 1, true],
  },
  loan: {
    loanAmount: [0, 100_000_000, 25_000],
    loanMonths: [1, 360, 60, true],
    interestRate: [0, 50, 5.5],
  },
  investment: {
    initialAmount: [0, 100_000_000, 10_000],
    monthlyContribution: [0, 100_000, 500],
    years: [1, 50, 10, true],
    returnRate: [-25, 25, 7],
    rateBasis: ["nominal", "effective"],
  },
  savings: {
    targetAmount: [0, 100_000_000, 50_000],
    startingBalance: [0, 100_000_000, 0],
    monthlySavings: [0, 100_000, 500],
    interestRate: [0, 25, 3],
    rateBasis: ["nominal", "effective"],
  },
};

export const frequencies = {
  monthly: "Monthly",
  standardBiweekly: "Biweekly",
  biweekly: "Accelerated biweekly",
};

const cents = (value) => Math.round(value * 100);

export function normalize(type, input = {}) {
  const fields = calculatorFields[type];
  const values = Object.fromEntries(
    Object.entries(fields).map(([key, choices]) => {
      if (typeof choices[0] === "string")
        return [key, choices.includes(input?.[key]) ? input[key] : choices[0]];
      const [min, max, fallback, integer] = choices;
      const legacyMonths =
        key === "loanMonths" && Number.isFinite(input?.loanTerm)
          ? Math.min(30, Math.max(1, Math.round(input.loanTerm))) * 12
          : undefined;
      let value = input?.[key] ?? legacyMonths;
      if (typeof value !== "number" || !Number.isFinite(value))
        value = fallback;
      const scale = integer ? 1 : key.endsWith("Rate") ? 10_000 : 100;
      return [
        key,
        Math.min(max, Math.max(min, Math.round(value * scale) / scale)),
      ];
    }),
  );
  if (type === "mortgage") {
    values.downPayment = Math.min(values.homePrice, values.downPayment);
    values.oneTimePaymentYear = Math.min(
      values.loanTerm,
      values.oneTimePaymentYear,
    );
  }
  return values;
}

export function periodicRate(annualPercent, compoundsPerYear, paymentsPerYear) {
  return Math.expm1(
    (compoundsPerYear / paymentsPerYear) *
      Math.log1p(annualPercent / (100 * compoundsPerYear)),
  );
}

export function fixedPayment(balance, rate, periods) {
  if (rate === 0) return balance / periods;
  return (balance * rate) / -Math.expm1(-periods * Math.log1p(rate));
}

function debtSchedule({
  principal,
  rate,
  scheduled,
  periodsPerYear,
  term,
  extra = 0,
  oneTime = 0,
  extraPeriod = 0,
}) {
  const regularPayment = principal > 0 ? Math.max(0.01, scheduled) : 0;
  let balance = principal;
  let totalInterest = 0;
  let lastBalance = cents(principal);
  let lastInterest = 0;
  let lastPeriod = 0;
  const rows = [];
  let periods = 0;
  const numbers = [{ year: 0, value: balance }];
  while (balance > 0 && periods < term) {
    periods += 1;
    const interest = balance * rate;
    const payment =
      regularPayment + extra + (periods === extraPeriod ? oneTime : 0);
    const remaining = balance - (payment - interest);
    balance = periods === term || cents(remaining) <= 0 ? 0 : remaining;
    totalInterest += interest;
    if (periods % periodsPerYear === 0 || balance === 0) {
      const year = Math.ceil(periods / periodsPerYear);
      const currentBalance = cents(balance);
      const currentInterest = cents(totalInterest);
      const growth = currentInterest - lastInterest;
      rows.push({
        year,
        count: periods - lastPeriod,
        cash: (lastBalance - currentBalance + growth) / 100,
        growth: growth / 100,
        balance: currentBalance / 100,
      });
      numbers.push({ year: periods / periodsPerYear, value: balance });
      lastBalance = currentBalance;
      lastInterest = currentInterest;
      lastPeriod = periods;
    }
  }
  return {
    payment: regularPayment,
    totalInterest: lastInterest / 100,
    paid: (cents(principal) + lastInterest) / 100,
    periods,
    periodsPerYear,
    rows,
    numbers,
  };
}

export function mortgage(input) {
  const parameters = normalize("mortgage", input);
  const principal =
    (cents(parameters.homePrice) - cents(parameters.downPayment)) / 100;
  const compounds = parameters.compounding === "monthly" ? 12 : 2;
  const monthlyRate = periodicRate(parameters.interestRate, compounds, 12);
  const monthlyPayment = fixedPayment(
    principal,
    monthlyRate,
    parameters.loanTerm * 12,
  );
  const compare = Object.keys(frequencies).map((id) => {
    const periodsPerYear = id === "monthly" ? 12 : 26;
    const rate = periodicRate(
      parameters.interestRate,
      compounds,
      periodsPerYear,
    );
    const scheduled =
      id === "monthly"
        ? monthlyPayment
        : id === "standardBiweekly"
          ? (monthlyPayment * 12) / 26
          : monthlyPayment / 2;
    return {
      id,
      ...debtSchedule({
        principal,
        rate,
        scheduled,
        periodsPerYear,
        term: parameters.loanTerm * periodsPerYear,
        extra: parameters.extraPayment,
        oneTime: parameters.oneTimePayment,
        extraPeriod: parameters.oneTimePaymentYear * periodsPerYear,
      }),
    };
  });
  return {
    selected: compare.find(
      (option) => option.id === parameters.paymentFrequency,
    ),
    compare,
  };
}

export function loan(input) {
  const { loanAmount, interestRate, loanMonths } = normalize("loan", input);
  const rate = interestRate / 1200;
  return debtSchedule({
    principal: loanAmount,
    rate,
    scheduled: fixedPayment(loanAmount, rate, loanMonths),
    periodsPerYear: 12,
    term: loanMonths,
  });
}

function projection({
  start,
  contribution,
  rate,
  months,
  beginning,
  goal = Infinity,
}) {
  let balance = start;
  let month = 0;
  let lastMonth = 0;
  let lastBalance = cents(start);
  const rows = [];
  const numbers = [{ year: 0, value: start }];
  const goalCents = cents(goal);
  while (month < months && cents(balance) < goalCents) {
    month += 1;
    const interest = (balance + (beginning ? contribution : 0)) * rate;
    balance += contribution + interest;
    const currentBalance = cents(balance);
    if (month % 12 === 0 || month === months || currentBalance >= goalCents) {
      const count = month - lastMonth;
      const cash = cents(contribution) * count;
      rows.push({
        year: Math.ceil(month / 12),
        count,
        cash: cash / 100,
        growth: (currentBalance - lastBalance - cash) / 100,
        balance: currentBalance / 100,
      });
      numbers.push({ year: month / 12, value: balance });
      lastMonth = month;
      lastBalance = currentBalance;
    }
  }
  const cash = cents(start) + cents(contribution) * month;
  return {
    balance: lastBalance / 100,
    cash: cash / 100,
    growth: (lastBalance - cash) / 100,
    month,
    reached: lastBalance >= goalCents,
    rows,
    numbers,
  };
}

export function invest(input) {
  const data = normalize("investment", input);
  const rate =
    data.rateBasis === "effective"
      ? periodicRate(data.returnRate, 1, 12)
      : data.returnRate / 1200;
  return projection({
    start: data.initialAmount,
    contribution: data.monthlyContribution,
    rate,
    months: data.years * 12,
    beginning: false,
  });
}

export function save(input) {
  const data = normalize("savings", input);
  const rate =
    data.rateBasis === "effective"
      ? periodicRate(data.interestRate, 1, 12)
      : data.interestRate / 1200;
  return projection({
    start: data.startingBalance,
    contribution: data.monthlySavings,
    rate,
    months: 600,
    beginning: true,
    goal: data.targetAmount,
  });
}

export function parseScenario(hash, search = "") {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const fragment = params.get("scenario");
  const legacy = params.has("tool")
    ? null
    : new URLSearchParams(search).get("calc");
  try {
    const scenario = fragment
      ? JSON.parse(fragment)
      : legacy
        ? JSON.parse(atob(legacy))
        : null;
    if (
      scenario &&
      Object.hasOwn(calculatorFields, scenario.type) &&
      (scenario.currency == null || ["USD", "CAD"].includes(scenario.currency))
    ) {
      return {
        type: scenario.type,
        data: normalize(scenario.type, scenario.data),
      };
    }
  } catch {
    // Invalid scenario data still lets the link open the selected calculator.
  }
  const tool = params.get("tool");
  return {
    type: Object.hasOwn(calculatorFields, tool) ? tool : "mortgage",
    data: null,
  };
}

export function scenarioHash(type, inputs) {
  return (
    "#" +
    new URLSearchParams({
      tool: type,
      scenario: JSON.stringify({ type, data: normalize(type, inputs) }),
    })
  );
}

export function scheduleCsv(rows, debt) {
  const heading = debt
    ? "Year,Payments,Interest,Ending balance,Payment count"
    : "Year,Contributions,Growth,Ending balance,Months";
  return (
    [
      heading,
      ...rows.map(({ year, count, cash, growth, balance }) =>
        [
          year,
          cash.toFixed(2),
          growth.toFixed(2),
          balance.toFixed(2),
          count,
        ].join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
