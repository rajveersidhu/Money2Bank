# Money2Bank

Money2Bank is a browser-based suite for exploring mortgage payments, fixed-rate loans, investment growth, and savings goals.

- **Mortgage** estimates principal and interest with monthly or accelerated biweekly payments. Type or paste the home price, then enter a down payment or choose 5%, 10%, or 20%. Add recurring or one-time extra payments to see the effect on payoff and interest.
- **Investment** projects a portfolio from an initial balance and monthly contributions. The annual return can be positive, zero, or negative.
- **Loan** shows the estimated monthly payment, remaining balance, and yearly amortization schedule.
- **Savings** estimates when a starting balance and regular deposits could reach a goal, up to a 50-year horizon.

Choose USD, CAD, or MXN for any calculator. Changing the currency keeps the amounts you entered and updates their denomination. Shared scenarios and CSV exports include the selected currency.

Use the schedule to inspect or export the year-by-year figures as CSV, or print a calculation. Each calculator remembers its inputs in the current browser. Share creates a link with the current inputs, and opening that link leaves the recipient's saved inputs intact.

## Run locally

Use Node.js 20.19 or later in the 20.x line, or Node.js 22.12 or later.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
```

The production build is written to `dist/`. Use `npm run preview` to preview it locally. The app uses React, Vite, Lucide, Chart.js, and plain CSS.

## Calculation assumptions

- Mortgage and loan estimates assume fixed-rate principal and interest, calculated by dividing the annual rate by the number of payment periods per year. Taxes, insurance, HOA dues, and loan fees are excluded. Accelerated biweekly mortgages use half the scheduled monthly payment across 26 periods per year. One-time mortgage payments apply at the end of the selected payment year.
- Investment and savings projections divide the entered annual rate into 12 monthly periods. Investment contributions post at the end of the month. Savings deposits post at the start of the month. Investment projections exclude fees, taxes, and inflation.
- Schedules aggregate the underlying payment or contribution periods by year, including a final partial year when applicable. Display and CSV amounts are rounded independently to two decimals where cents are shown.

[Fixed-rate payment methodology](https://www.consumerfinance.gov/ask-cfpb/how-do-mortgage-lenders-calculate-monthly-payments-en-1965/) · [Compound interest reference](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator)
