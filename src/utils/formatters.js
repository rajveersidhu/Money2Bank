const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});
const usdWithCents = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const numeric = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1,
});

export const formatCurrency = (amount, cents = false) => (cents ? usdWithCents : usd).format(amount);
export const formatNumber = (amount) => numeric.format(amount);
export const compactCurrency = (amount) => compact.format(amount);

export function formatDuration(months) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remainder) parts.push(`${remainder} ${remainder === 1 ? 'month' : 'months'}`);
  return parts.join(', ') || '0 months';
}
