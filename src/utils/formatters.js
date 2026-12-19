const numeric = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const rate = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const dollarOptions = { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' };
const dollars = new Intl.NumberFormat('en-US', { ...dollarOptions, maximumFractionDigits: 0 });
const dollarsWithCents = new Intl.NumberFormat('en-US', {
  ...dollarOptions, minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const compact = new Intl.NumberFormat('en-US', {
  ...dollarOptions, notation: 'compact', maximumFractionDigits: 1,
});

export const formatMoney = (amount, cents = false) => (cents ? dollarsWithCents : dollars).format(amount);
export const compactMoney = compact.format;
export const formatNumber = numeric.format;
export const formatRate = rate.format;

export function stripDollarPrefix(text) {
  return text.trim().replace(/^(?:(?:US|CA)?\$|USD|CAD)\s*/i, '');
}

export function formatDuration(months) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remainder) parts.push(`${remainder} ${remainder === 1 ? 'month' : 'months'}`);
  return parts.join(', ') || '0 months';
}
