const production = "https://money2bank.vercel.app/";

const fields = {
  mortgage: {
    homePrice: "number", downPayment: "number", loanTerm: "number",
    interestRate: "number", extraPayment: "number", oneTimePayment: "number",
    oneTimePaymentYear: "number", paymentFrequency: "string", compounding: "string",
  },
  loan: { loanAmount: "number", loanMonths: "number", loanTerm: "number", interestRate: "number" },
  investment: {
    initialAmount: "number", monthlyContribution: "number", years: "number",
    returnRate: "number", rateBasis: "string",
  },
  savings: {
    targetAmount: "number", startingBalance: "number", monthlySavings: "number",
    interestRate: "number", rateBasis: "string",
  },
};

export function productionUrl({ search = "", hash = "" } = {}) {
  const url = new URL(production);
  url.search = search;
  url.hash = hash;
  return url.href;
}

function readInputs(storage, key) {
  try {
    return JSON.parse(storage.getItem(key));
  } catch {
    return null;
  }
}

function savedFields(type, input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return [];
  return Object.entries(fields[type]).flatMap(([key, expectedType]) => {
    const value = input[key];
    const valid = expectedType === "number"
      ? Number.isFinite(value)
      : typeof value === "string" && /^[a-z]{1,24}$/i.test(value);
    return valid ? [[key, value]] : [];
  });
}

export function savedScenarioLinks(storage) {
  const legacy = readInputs(storage, "money2bank.scenarios.v1");
  return Object.keys(fields).flatMap((type) => {
    const current = readInputs(storage, `money2bank.scenario.v2.${type}`);
    const entries = savedFields(type, current ?? legacy?.[type]);
    if (!entries.length) return [];
    const hash = new URLSearchParams({ tool: type, scenario: JSON.stringify({ type, data: Object.fromEntries(entries) }) });
    return [{ type, href: productionUrl({ hash: hash.toString() }) }];
  });
}
