# Money2Bank

[Open Money2Bank](https://money2bank.vercel.app/). This branch publishes the GitHub Pages forwarding page from `docs/`. The forwarding page preserves calculator routes and shared scenario links. Use the [saved-scenario recovery page](https://rajveersidhu.github.io/Money2Bank/saved-scenarios.html) to open inputs saved by the former GitHub Pages version.

Money2Bank is a browser-based suite for exploring mortgage payments, fixed-rate loans, investment growth, and savings goals.

- **Mortgage** estimates principal and interest with monthly, standard biweekly, or accelerated biweekly payments. Type or paste the home price, then enter a down payment or choose 5%, 10%, or 20%. Compare payment amounts, total interest, payoff times, and remaining balances across all three frequencies. Add recurring or one-time extra payments to see how the comparison changes.
- **Investment** projects a portfolio from an initial balance and monthly contributions. The annual return can be positive, zero, or negative.
- **Loan** accepts terms in months and shows the estimated monthly payment, remaining balance, and yearly amortization schedule.
- **Savings** estimates when a starting balance and regular deposits could reach a goal, up to a 50-year horizon.

Use the schedule to inspect or export the year-by-year figures as CSV, or print a calculation. Each calculator remembers its inputs in the current browser. Share creates a link with the current inputs, and opening that link leaves the recipient's saved inputs intact.

## Run the archived calculator locally

Use Node.js 20.19 or later in the 20.x line, or Node.js 22.12 or later.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
```

Vite serves the standalone app from `release/` and writes the production build to `dist/`. Use `npm run preview` to preview that build. The calculators run in the browser and use no backend. The existing React entry point and supporting source are retained for reference.

## Calculation assumptions

- Mortgages use a fixed interest rate and support nominal rates compounded monthly or twice a year. The rate is converted to an equivalent rate for the chosen payment interval. Both biweekly schedules use 26 periods per year. Standard biweekly divides 12 monthly payments across 26 periods. Accelerated biweekly uses half the regular monthly payment. One-time mortgage payments apply at the end of the selected payment year. The loan calculator uses monthly payments and divides the annual rate by 12. Both estimates cover principal and interest and exclude fees, taxes, and insurance.
- Investment and savings projections support nominal annual rates and effective annual rates. A nominal rate is divided by 12. An effective rate (including savings APY) is converted so that 12 periods produce the entered annual growth. Investment contributions post at month end. Savings deposits post at month start, and progress is measured at month end. Investment projections exclude fees, taxes, and inflation.
- Calculations retain precision between payments. Yearly schedules and CSVs use cents derived from cumulative rounded balances and interest so rows and totals reconcile. Partial years are labeled in the schedule, and each CSV row includes the number of payments or months it covers. Lender statements can differ due to payment dates, fees, daily accrual, or per-payment rounding.

[Fixed-rate payment methodology](https://www.consumerfinance.gov/ask-cfpb/how-do-mortgage-lenders-calculate-monthly-payments-en-1965/) · [Mortgage payment frequencies](https://www.canada.ca/en/financial-consumer-agency/services/mortgages/choose-mortgage.html) · [Mortgage compounding example](https://itools-ioutils.fcac-acfc.gc.ca/MC-CH/MCReport-CHSommaire-eng.aspx) · [Compound interest reference](https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator) · [Annual percentage yield](https://www.consumerfinance.gov/rules-policy/regulations/1030/2023-04-19/a/)
