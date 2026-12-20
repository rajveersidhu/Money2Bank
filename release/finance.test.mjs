import assert from "node:assert/strict";
import test from "node:test";
import {
  fixedPayment,
  mortgage,
  loan,
  invest,
  save,
  periodicRate,
  parseScenario,
  scenarioHash,
  scheduleCsv,
} from "./finance.mjs";

test("standard $100,000 mortgage at 4% for 30 years", () => {
  const rate = periodicRate(4, 12, 12);
  assert.equal(fixedPayment(100000, rate, 360).toFixed(2), "477.42");
  const result = mortgage({
    homePrice: 100000,
    downPayment: 0,
    loanTerm: 30,
    interestRate: 4,
    compounding: "monthly",
  });
  assert.equal(result.selected.payment.toFixed(2), "477.42");
  assert.equal(result.selected.periods, 360);
  assert.equal(result.selected.rows.at(-1).balance.toFixed(2), "0.00");
});

test("comparison uses the committed equivalent biweekly frequency and handles extra amounts", () => {
  const base = mortgage({
    homePrice: 525000,
    downPayment: 105000,
    loanTerm: 25,
    interestRate: 4.75,
  });
  const changed = mortgage({
    homePrice: 525000,
    downPayment: 105000,
    loanTerm: 25,
    interestRate: 4.75,
    extraPayment: 100,
    oneTimePayment: 5000,
  });
  assert.equal(base.compare[1].payment, (base.compare[0].payment * 12) / 26);
  assert.equal(base.compare[2].payment, base.compare[0].payment / 2);
  assert.ok(changed.selected.totalInterest < base.selected.totalInterest);
  assert.ok(changed.selected.periods < base.selected.periods);
  assert.ok(base.compare[2].totalInterest < base.compare[0].totalInterest);
});

test("loan, zero and negative investment returns, savings horizon and already-met goal", () => {
  assert.equal(
    loan({ loanAmount: 12000, loanMonths: 12, interestRate: 0 }).payment,
    1000,
  );
  assert.equal(
    invest({
      initialAmount: 10000,
      monthlyContribution: 500,
      years: 1,
      returnRate: 0,
    }).balance,
    16000,
  );
  assert.ok(
    invest({
      initialAmount: 10000,
      monthlyContribution: 0,
      years: 1,
      returnRate: -10,
    }).balance < 10000,
  );
  assert.equal(
    save({
      targetAmount: 12000,
      startingBalance: 0,
      monthlySavings: 1000,
      interestRate: 0,
    }).month,
    12,
  );
  assert.equal(save({ targetAmount: 1000, startingBalance: 1000 }).month, 0);
  assert.equal(
    save({
      targetAmount: 12000,
      startingBalance: 0,
      monthlySavings: 0,
      interestRate: 0,
    }).reached,
    false,
  );
});

test("shared scenario format round-trips and CSV has numeric data", () => {
  const values = parseScenario(
    scenarioHash("loan", {
      loanAmount: 12000,
      loanMonths: 12,
      interestRate: 0,
    }),
  );
  assert.equal(loan(values.data).payment, 1000);
  assert.match(
    scheduleCsv(loan(values.data).rows, true),
    /1,12000\.00,0\.00,0\.00/,
  );
});
