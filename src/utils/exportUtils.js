export function scheduleCsv(columns, rows, currency) {
  return [
    columns.map(({ key, label }) => key === 'year' ? label : `${label} (${currency})`).join(','),
    ...rows.map((row) => columns.map(({ key }) => key === 'year' ? row[key] : row[key].toFixed(2)).join(',')),
  ].join('\r\n');
}

export function downloadSchedule(type, columns, rows, currency) {
  const objectUrl = URL.createObjectURL(new Blob([scheduleCsv(columns, rows, currency)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `money2bank-${type}-schedule-${currency.toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
