import React from 'react';
import { Lightbulb, AlertCircle, CheckCircle, Info } from 'lucide-react';

const InsightsPanel = ({ insights }) => {
    if (!insights || insights.length === 0) return null;

    const getIcon = (type) => {
        switch (type) {
            case 'success':
                return <CheckCircle size={18} />;
            case 'warning':
                return <AlertCircle size={18} />;
            case 'info':
                return <Info size={18} />;
            default:
                return <Lightbulb size={18} />;
        }
    };

    const getColor = (type) => {
        switch (type) {
            case 'success':
                return { bg: '#d1fae5', border: '#059669', text: '#065f46' };
            case 'warning':
                return { bg: '#fef3c7', border: '#f59e0b', text: '#92400e' };
            case 'info':
                return { bg: '#dbeafe', border: '#3b82f6', text: '#1e40af' };
            default:
                return { bg: '#f3f4f6', border: '#6b7280', text: '#374151' };
        }
    };

    return (
        <div style={{ marginTop: 'var(--spacing-lg)' }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: 'var(--spacing-sm)',
                color: 'var(--text-primary)'
            }}>
                <Lightbulb size={20} />
                <h3 style={{ fontSize: '1rem', fontWeight: '600', margin: 0 }}>Smart Insights</h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)' }}>
                {insights.map((insight, index) => {
                    const colors = getColor(insight.type);
                    return (
                        <div
                            key={index}
                            style={{
                                background: colors.bg,
                                border: `1px solid ${colors.border}`,
                                borderRadius: 'var(--radius-md)',
                                padding: 'var(--spacing-sm)',
                                display: 'flex',
                                gap: '0.75rem'
                            }}
                        >
                            <div style={{ color: colors.text, flexShrink: 0, marginTop: '2px' }}>
                                {getIcon(insight.type)}
                            </div>
                            <div style={{ flex: 1 }}>
                                <div style={{
                                    fontWeight: '600',
                                    fontSize: '0.875rem',
                                    color: colors.text,
                                    marginBottom: '0.25rem'
                                }}>
                                    {insight.title}
                                </div>
                                <div style={{
                                    fontSize: '0.8125rem',
                                    color: colors.text,
                                    opacity: 0.9,
                                    lineHeight: 1.5
                                }}>
                                    {insight.message}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default InsightsPanel;
