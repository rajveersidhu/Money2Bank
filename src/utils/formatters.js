const numeric = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const numericWithCents = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
export const formatDollarInput = (amount) => (Number.isInteger(amount) ? numeric : numericWithCents).format(amount);
export const formatRate = rate.format;

export function stripDollarPrefix(text) {
  return text.trim().replace(/^(?:(?:US|CA)?\$|USD|CAD)\s*/i, '');
}

function formatElapsed(periods, periodsPerYear, unit) {
  const years = Math.floor(periods / periodsPerYear);
  const remaining = periods % periodsPerYear;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remaining) parts.push(`${remaining} ${unit}${remaining === 1 ? '' : 's'}`);
  return parts.join(', ') || `0 ${unit}s`;
}

export function formatDuration(months) {
  return formatElapsed(months, 12, 'month');
}

function formatWeeks(weeks) {
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
}

function formatRoundedDuration(amount, format) {
  const duration = format(Math.round(amount));
  return Number.isInteger(amount) ? duration : `About ${duration}`;
}

export function formatPayoffTime(periods, periodsPerYear) {
  if (periods === 0) return 'Paid off';
  if (periodsPerYear !== 26) return formatDuration(periods);
  if (periods < periodsPerYear) return formatWeeks(periods * 2);
  return formatRoundedDuration(periods * 12 / periodsPerYear, formatDuration);
}

export function formatPayoffDifference({ periods, periodsPerYear }, monthly) {
  const difference = monthly.periods * periodsPerYear - periods * monthly.periodsPerYear;
  if (difference === 0) return 'Same payoff time as monthly';

  const absoluteDifference = Math.abs(difference);
  const unitsPerYear = periodsPerYear * monthly.periodsPerYear;
  const useMonths = absoluteDifference >= unitsPerYear;
  const amount = absoluteDifference * (useMonths ? 12 : 52) / unitsPerYear;
  const duration = amount < 1
    ? 'Less than 1 week'
    : formatRoundedDuration(amount, useMonths ? formatDuration : formatWeeks);
  return `${duration} ${difference > 0 ? 'sooner' : 'later'} vs. monthly`;
}
