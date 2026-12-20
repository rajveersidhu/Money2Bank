import {
  calculatorFields,
  frequencies,
  invest,
  loan,
  mortgage,
  normalize,
  parseScenario,
  save,
  scenarioHash,
  scheduleCsv,
} from "./finance.mjs";
import {
  formatMoney,
  formatDuration,
  formatPayoffTime,
  stripDollarPrefix,
} from "../src/utils/formatters.js";

const $ = (selector) => document.querySelector(selector);
const legacyStorageKey = "money2bank.scenarios.v1";
const storagePrefix = "money2bank.scenario.v2.";
const format = (value) => formatMoney(value, true);
const tool = {
  mortgage: [
    "Mortgage calculator",
    "Compare three payment schedules, including the effect of recurring and one-time extra payments.",
    "Fixed interest is converted from the selected compounding frequency. Standard biweekly spreads 12 monthly payments across 26 periods. Accelerated biweekly pays half the monthly amount. Extra lump sums post at the end of the selected year. Payments cover principal and interest. Estimates exclude fees, taxes, and insurance.",
  ],
  loan: [
    "Loan calculator",
    "Estimate a fixed-rate monthly payment and see the remaining balance over time.",
    "The annual rate is divided by 12. Payments are monthly and cover principal and interest. Fees are excluded.",
  ],
  investment: [
    "Investment calculator",
    "Project the future balance from a starting amount, regular contributions, and a hypothetical return.",
    "Contributions post at month-end. Nominal rates are divided by 12. Effective rates are converted to equivalent monthly rates. Returns are assumptions. Fees, taxes, and inflation are excluded.",
  ],
  savings: [
    "Savings calculator",
    "Estimate how long regular deposits could take to reach your goal.",
    "Deposits post at the start of each month. The balance is checked at month-end over a 50-year horizon. Nominal rates are divided by 12. Effective rates are annual percentage yields.",
  ],
};
const labels = {
  homePrice: "Home price ($)",
  downPayment: "Down payment ($)",
  loanTerm: "Amortization (years)",
  interestRate: "Annual interest rate (%)",
  compounding: "Interest compounding",
  paymentFrequency: "Payment frequency",
  extraPayment: "Extra per payment ($)",
  oneTimePayment: "One-time payment ($)",
  oneTimePaymentYear: "At end of year",
  loanAmount: "Loan amount ($)",
  loanMonths: "Loan term (months)",
  initialAmount: "Initial investment ($)",
  monthlyContribution: "Monthly contribution ($)",
  years: "Time horizon (years)",
  returnRate: "Assumed annual return (%)",
  rateBasis: "Annual rate basis",
  targetAmount: "Savings goal ($)",
  startingBalance: "Starting balance ($)",
  monthlySavings: "Monthly deposit ($)",
};
const options = {
  ...frequencies,
  semiannual: "Twice a year",
  nominal: "Nominal",
  effective: "Effective (annual yield)",
};
const colors = ["#244d8e", "#8e4b32", "#46664a"];
const palettes = {
  monthly: colors[0],
  standardBiweekly: colors[1],
  biweekly: colors[2],
};
let type,
  values,
  shared,
  rows = [],
  chart = [];
const sharedSessions = new Map();
const unsaved = new Map();

function stored(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function persist() {
  if (shared) sharedSessions.set(location.href, values);
  else {
    try {
      localStorage.setItem(storagePrefix + type, JSON.stringify(values));
      unsaved.delete(type);
    } catch {
      unsaved.set(type, values);
    }
  }
}
function tableRow(parent, cells, header = false) {
  const row = document.createElement("tr");
  for (const data of cells) {
    const cell = document.createElement(header ? "th" : "td");
    if (header) cell.scope = "col";
    cell.textContent = data;
    row.append(cell);
  }
  parent.append(row);
  return row;
}
function field(key, spec) {
  const holder = document.createElement("div");
  holder.className = "field";
  const label = document.createElement("label");
  label.htmlFor = key;
  label.textContent = labels[key];
  const select = typeof spec[0] === "string";
  const input = document.createElement(select ? "select" : "input");
  input.id = key;
  if (select)
    input.append(...spec.map((choice) => new Option(options[choice], choice)));
  else {
    input.type = "number";
    input.min = spec[0];
    input.max = spec[1];
    input.step = spec[3] ? "1" : "any";
    input.inputMode = spec[3] ? "numeric" : "decimal";
    input.required = true;
    if (labels[key].endsWith("($)"))
      input.addEventListener("paste", (event) => {
        const text = stripDollarPrefix(event.clipboardData.getData("text"));
        if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(text)) return;
        event.preventDefault();
        input.value = text.replaceAll(",", "");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
  }
  input.value = values[key];
  input.addEventListener("input", () => {
    if (!input.validity.valid) return;
    values = normalize(type, {
      ...values,
      [key]: select ? input.value : input.valueAsNumber,
    });
    syncFields();
    persist();
    render();
  });
  input.addEventListener("blur", () => {
    input.value = values[key];
  });
  holder.append(label, input);
  return holder;
}
function syncFields({ force = false } = {}) {
  for (const [key, value] of Object.entries(values)) {
    const input = $(`#${key}`);
    if (force || document.activeElement !== input) input.value = value;
  }
  if (type === "mortgage") {
    $("#downPayment").max = values.homePrice;
    $("#oneTimePaymentYear").max = values.loanTerm;
  }
}
function buildFields() {
  const form = $("#inputs");
  form.replaceChildren();
  const advanced = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Extra payments";
  advanced.open = Boolean(values.extraPayment || values.oneTimePayment);
  const inside = document.createElement("div");
  advanced.append(summary, inside);
  for (const [key, definition] of Object.entries(calculatorFields[type])) {
    const node = field(key, definition);
    if (key === "downPayment") {
      const presets = document.createElement("div");
      presets.className = "presets";
      for (const percent of [5, 10, 20]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = `${percent}% down`;
        button.addEventListener("click", () => {
          values = normalize(type, {
            ...values,
            downPayment: Math.round(values.homePrice * percent) / 100,
          });
          syncFields();
          persist();
          render();
        });
        presets.append(button);
      }
      node.append(presets);
    }
    (["extraPayment", "oneTimePayment", "oneTimePaymentYear"].includes(key)
      ? inside
      : form
    ).append(node);
  }
  if (type === "mortgage") form.append(advanced);
  syncFields();
}
function summary(label, amount, detail, metrics) {
  $("#result-label").textContent = label;
  $("#result").textContent = amount;
  $("#detail").textContent = detail;
  $("#metrics").replaceChildren(
    ...metrics.map(([name, value]) => {
      const group = document.createElement("div");
      const term = document.createElement("dt");
      term.textContent = name;
      const result = document.createElement("dd");
      result.textContent = value;
      group.append(term, result);
      return group;
    }),
  );
}
function drawChart() {
  const canvas = $("#chart");
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx || !chart.length) return;
  ctx.scale(ratio, ratio);
  const maxValue = Math.max(
    1,
    ...chart.flatMap((series) => series.points.map((point) => point.value)),
  );
  const maxYear = Math.max(
    1,
    ...chart.flatMap((series) => series.points.map((point) => point.year)),
  );
  const margin = { left: 64, top: 15, right: 14, bottom: 29 };
  const px = (year) =>
    margin.left + ((width - margin.left - margin.right) * year) / maxYear;
  const py = (value) =>
    height -
    margin.bottom -
    ((height - margin.top - margin.bottom) * value) / maxValue;
  ctx.font = '11px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = "#46566c";
  ctx.strokeStyle = "#b7c4d7";
  const compact = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  for (let i = 0; i <= 4; i += 1) {
    const value = (maxValue * i) / 4;
    const y = py(value);
    ctx.fillText("$" + compact.format(value), 3, y + 3, 54);
    ctx.beginPath();
    ctx.moveTo(margin.left, y);
    ctx.lineTo(width - margin.right, y);
    ctx.stroke();
  }
  ctx.fillText("Start", margin.left, height - 5);
  ctx.textAlign = "right";
  ctx.fillText(
    `${Number(maxYear.toFixed(1))} years`,
    width - margin.right,
    height - 5,
  );
  for (const series of chart) {
    ctx.strokeStyle = series.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    series.points.forEach((point, index) =>
      index
        ? ctx.lineTo(px(point.year), py(point.value))
        : ctx.moveTo(px(point.year), py(point.value)),
    );
    ctx.stroke();
  }
}
function render() {
  const debt = type === "loan" || type === "mortgage";
  $("#comparison-panel").hidden = type !== "mortgage";
  let data;
  if (debt) {
    if (type === "mortgage") {
      const { selected, compare } = mortgage(values);
      data = selected;
      const body = $("#comparison");
      body.replaceChildren();
      for (const option of compare) {
        tableRow(body, [
          frequencies[option.id],
          format(option.payment),
          format(option.totalInterest),
          formatPayoffTime(option.periods, option.periodsPerYear),
        ]).dataset.selected = String(option.id === selected.id);
      }
      chart = compare.map((option) => ({
        name: frequencies[option.id],
        color: palettes[option.id],
        points: option.numbers,
      }));
    } else {
      data = loan(values);
      chart = [
        { name: "Loan balance", color: colors[0], points: data.numbers },
      ];
    }
    summary(
      type === "mortgage"
        ? frequencies[data.id] + " payment"
        : "Monthly payment",
      format(data.payment),
      type === "mortgage" && values.extraPayment
        ? `Regular payment, plus up to ${format(values.extraPayment)} per period`
        : "Principal and interest",
      [
        ["Total interest", format(data.totalInterest)],
        ["Total repaid", format(data.paid)],
        ["Payoff time", formatPayoffTime(data.periods, data.periodsPerYear)],
      ],
    );
  } else {
    data = type === "investment" ? invest(values) : save(values);
    if (type === "investment") {
      summary(
        "Projected portfolio value",
        format(data.balance),
        `After ${formatDuration(data.month)}`,
        [
          ["Contributions", format(data.cash)],
          ["Gain or loss", format(data.growth)],
          ["Annual return", `${values.returnRate}%`],
        ],
      );
    } else {
      summary(
        "Estimated time to goal",
        data.reached
          ? data.month
            ? formatDuration(data.month)
            : "Goal reached"
          : "Beyond 50 years",
        `Target of ${format(values.targetAmount)}`,
        [
          ["Ending balance", format(data.balance)],
          ["Total saved", format(data.cash)],
          ["Interest earned", format(data.growth)],
        ],
      );
    }
    chart = [
      { name: "Projected balance", color: colors[0], points: data.numbers },
    ];
  }
  rows = data.rows;
  const headings = $("#schedule-head");
  headings.replaceChildren();
  tableRow(
    headings,
    [
      "Year",
      debt ? "Payment count" : "Months",
      debt ? "Payments" : "Contributions",
      debt ? "Interest" : "Growth",
      "Ending balance",
    ],
    true,
  );
  const body = $("#schedule");
  body.replaceChildren();
  for (const row of rows)
    tableRow(body, [
      row.year,
      row.count,
      format(row.cash),
      format(row.growth),
      format(row.balance),
    ]);
  $("#empty").hidden = rows.length > 0;
  $("#export").disabled = !rows.length;
  $("#legend").replaceChildren(
    ...chart.map((series) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      icon.style.background = series.color;
      item.append(icon, series.name);
      return item;
    }),
  );
  drawChart();
}
function locate() {
  const incoming = parseScenario(location.hash, location.search);
  type = incoming.type;
  shared = incoming.data !== null;
  const inputs = shared
    ? (sharedSessions.get(location.href) ?? incoming.data)
    : (unsaved.get(type) ??
      stored(storagePrefix + type) ??
      stored(legacyStorageKey)?.[type]);
  values = normalize(type, inputs);
  for (const link of document.querySelectorAll("[data-tool]")) {
    if (link.dataset.tool === type) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const [title, description, assumptions] = tool[type];
  document.title = `${title} · Money2Bank`;
  $("#title").textContent = title;
  $("#description").textContent = description;
  $("#assumptions").textContent = assumptions;
  $("#shared").hidden = !shared;
  buildFields();
  render();
}
$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  $("#calculator").focus();
});
$("#inputs").addEventListener("submit", (event) => event.preventDefault());
$("#reset").addEventListener("click", () => {
  values = normalize(type);
  syncFields({ force: true });
  persist();
  render();
});
$("#share").addEventListener("click", () => {
  const link = new URL(location.pathname, location.origin);
  link.hash = scenarioHash(type, values);
  $("#link").value = link.href;
  $("#share-status").textContent = "";
  $("#share-dialog").showModal();
  $("#link").select();
});
$("#copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("#link").value);
    $("#share-status").textContent = "Scenario link copied.";
  } catch {
    $("#link").select();
    $("#share-status").textContent = "Copy the selected link.";
  }
});
$("#export").addEventListener("click", () => {
  const csv = scheduleCsv(rows, type === "mortgage" || type === "loan");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `money2bank-${type}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
window.addEventListener("hashchange", locate);
window.addEventListener("storage", (event) => {
  if (
    shared ||
    event.storageArea !== localStorage ||
    event.key !== storagePrefix + type
  )
    return;
  values = normalize(
    type,
    stored(event.key) ?? stored(legacyStorageKey)?.[type],
  );
  syncFields();
  render();
});
new ResizeObserver(drawChart).observe($("#chart"));
locate();
