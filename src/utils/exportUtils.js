export function scheduleCsv(columns, rows) {
  return [
    columns.map(({ label }) => label).join(','),
    ...rows.map((row) => columns.map(({ key }) => (key === 'year' || key === 'periodCount') ? row[key] : row[key].toFixed(2)).join(',')),
  ].join('\r\n');
}

export function downloadSchedule(type, columns, rows) {
  const objectUrl = URL.createObjectURL(new Blob([scheduleCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `money2bank-${type}-schedule.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
