export const currencies = {
  USD: { name: 'US dollar', symbol: '$' },
  CAD: { name: 'Canadian dollar', symbol: 'CA$' },
};

export function isSupportedCurrency(value) {
  return typeof value === 'string' && Object.hasOwn(currencies, value);
}

export function normalizeCurrency(value) {
  return isSupportedCurrency(value) ? value : 'USD';
}

export function stripCurrencyPrefix(text, currency) {
  const value = text.trim();
  const prefix = [currency, currencies[currency].symbol, '$'].find((candidate) => value.toUpperCase().startsWith(candidate));
  return prefix ? value.slice(prefix.length).trimStart() : value;
}
