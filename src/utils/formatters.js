import { currencies } from './currencies.js';

const numeric = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function createMoneyFormatters(currency) {
  const options = { style: 'currency', currency };
  const whole = new Intl.NumberFormat('en-US', { ...options, maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat('en-US', { ...options, minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat('en-US', { ...options, notation: 'compact', maximumFractionDigits: 1 });

  return {
    money: (amount, cents = false) => (cents ? decimal : whole).format(amount),
    compact: compact.format,
  };
}

export const currencyFormatters = Object.fromEntries(
  Object.keys(currencies).map((currency) => [currency, createMoneyFormatters(currency)]),
);
export const formatNumber = numeric.format;

export function formatDuration(months) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remainder) parts.push(`${remainder} ${remainder === 1 ? 'month' : 'months'}`);
  return parts.join(', ') || '0 months';
}
