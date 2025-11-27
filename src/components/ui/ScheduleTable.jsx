import React from 'react';

const ScheduleTable = ({ schedule, formatCurrency }) => {
    if (!schedule || schedule.length === 0) return null;

    return (
        <div style={{
            marginTop: 'var(--spacing-lg)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden'
        }}>
            <div style={{
                maxHeight: '400px',
                overflowY: 'auto'
            }}>
                <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.875rem'
                }}>
                    <thead style={{
                        position: 'sticky',
                        top: 0,
                        background: 'var(--bg-tertiary)',
                        borderBottom: '2px solid var(--border-color)'
                    }}>
                        <tr>
                            <th style={{ padding: '0.75rem', textAlign: 'left', fontWeight: '600', color: 'var(--text-primary)' }}>Period</th>
                            <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>Payment</th>
                            <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>Principal</th>
                            <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>Interest</th>
                            <th style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '600', color: 'var(--text-primary)' }}>Balance</th>
                        </tr>
                    </thead>
                    <tbody>
                        {schedule.map((row, index) => (
                            <tr key={index} style={{
                                borderBottom: '1px solid var(--border-color)',
                                background: index % 2 === 0 ? 'var(--bg-primary)' : 'var(--bg-secondary)'
                            }}>
                                <td style={{ padding: '0.75rem', color: 'var(--text-secondary)', fontWeight: '500' }}>{row.period}</td>
                                <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--text-primary)' }}>{formatCurrency(row.payment)}</td>
                                <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-primary)' }}>{formatCurrency(row.principal)}</td>
                                <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--text-secondary)' }}>{formatCurrency(row.interest)}</td>
                                <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--text-primary)', fontWeight: '600' }}>{formatCurrency(row.balance)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default ScheduleTable;
