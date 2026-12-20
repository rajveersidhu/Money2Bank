import { GlassButton, GlassSurface } from './ui/GlassSurface.jsx';
import { memo, useState } from 'react';
import { CalendarDays, ChevronDown, Download, Printer } from 'lucide-react';
import { downloadSchedule } from '../utils/exportUtils.js';
import { formatMoney } from '../utils/formatters.js';
import { usePrintMode } from '../hooks/usePrintMode.js';

const debtColumns = [
  { key: 'year', label: 'Year' },
  { key: 'payment', label: 'Payment' },
  { key: 'principal', label: 'Principal' },
  { key: 'interest', label: 'Interest' },
  { key: 'balance', label: 'Remaining balance' },
];

export default memo(function CalculatorSchedule({ type, rows, periodsPerYear = 12 }) {
  const [expanded, setExpanded] = useState(false);
  const printing = usePrintMode();
  const visibleRows = expanded || printing ? rows : rows.slice(0, 5);
  const isDebt = type === 'mortgage' || type === 'loan';
  const periodUnit = isDebt ? 'payment' : 'month';
  const columns = isDebt ? debtColumns : [
    { key: 'year', label: 'Year' },
    { key: 'contribution', label: 'Contributions' },
    { key: 'interest', label: type === 'investment' ? 'Growth / loss' : 'Interest' },
    { key: 'contributed', label: 'Total contributed' },
    { key: 'balance', label: 'Ending balance' },
  ];

  const exportColumns = [...columns, { key: 'periodCount', label: isDebt ? 'Payments in year' : 'Months in year' }];

  return (
    <GlassSurface className="card schedule" aria-labelledby="schedule-title">
      <div className="schedule-heading">
        <div className="schedule-title">
          <span className="section-icon"><CalendarDays size={18} /></span>
          <div>
            <h2 id="schedule-title">{isDebt ? 'Amortization schedule' : 'Yearly projection'}</h2>
            <p>{isDebt ? 'See how each year’s payments reduce your loan balance.' : 'Track contributions and balance changes year by year.'}</p>
          </div>
        </div>
        <div className="schedule-actions">
          <GlassButton className="outlined-button print-button" aria-label="Print calculation" onClick={() => window.print()}><Printer size={16} /></GlassButton>
          <GlassButton className="outlined-button" disabled={!rows.length} onClick={() => downloadSchedule(type, exportColumns, rows)}><Download size={15} /> Export CSV</GlassButton>
        </div>
      </div>
      {rows.length ? (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="schedule-title">
          <table>
            <thead><tr>{columns.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.year}>
                  <th scope="row">
                    Year {row.year}
                    {row.periodCount < periodsPerYear && (
                      <small className="partial-year">{row.periodCount} {periodUnit}{row.periodCount === 1 ? '' : 's'}</small>
                    )}
                  </th>
                  {columns.slice(1).map(({ key }) => <td key={key}>{formatMoney(row[key], true)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="empty-schedule">{isDebt ? 'No loan payments for this scenario.' : 'Your starting balance already meets the goal.'}</p>}
      {rows.length > 5 && (
        <GlassButton className="schedule-expand text-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show first 5 years' : `Show all ${rows.length} years`}
          <ChevronDown size={16} className="disclosure-icon" />
        </GlassButton>
      )}
    </GlassSurface>
  );
});
