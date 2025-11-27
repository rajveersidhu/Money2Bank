import React, { useState } from 'react';
import { Download, FileText, Share2, Copy } from 'lucide-react';
import { exportToCSV, copyToClipboard, generateShareableLink } from '../../utils/exportUtils';

const ExportButton = ({ schedule, formatCurrency, calculatorType, calculatorData }) => {
    const [showMenu, setShowMenu] = useState(false);
    const [copied, setCopied] = useState(false);

    const handleExportCSV = () => {
        if (schedule && schedule.length > 0) {
            const formattedData = schedule.map(row => ({
                Period: row.period,
                Payment: formatCurrency(row.payment),
                Principal: formatCurrency(row.principal),
                Interest: formatCurrency(row.interest),
                Balance: formatCurrency(row.balance)
            }));
            exportToCSV(formattedData, `${calculatorType}-schedule`);
        }
        setShowMenu(false);
    };

    const handleShare = async () => {
        const link = generateShareableLink(calculatorType, calculatorData);
        const success = await copyToClipboard(link);
        if (success) {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
        setShowMenu(false);
    };

    const handlePrint = () => {
        window.print();
        setShowMenu(false);
    };

    return (
        <div style={{ position: 'relative' }}>
            <button
                onClick={() => setShowMenu(!showMenu)}
                style={{
                    padding: '0.625rem 1rem',
                    background: 'var(--accent-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                }}
            >
                <Download size={16} />
                Export
            </button>

            {showMenu && (
                <>
                    <div
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            zIndex: 10
                        }}
                        onClick={() => setShowMenu(false)}
                    />
                    <div
                        style={{
                            position: 'absolute',
                            top: '100%',
                            right: 0,
                            marginTop: '0.5rem',
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border-color)',
                            borderRadius: 'var(--radius-md)',
                            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                            minWidth: '200px',
                            zIndex: 20
                        }}
                    >
                        <button
                            onClick={handleExportCSV}
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: '1px solid var(--border-color)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                fontSize: '0.875rem',
                                color: 'var(--text-primary)'
                            }}
                            onMouseEnter={(e) => e.target.style.background = 'var(--bg-secondary)'}
                            onMouseLeave={(e) => e.target.style.background = 'transparent'}
                        >
                            <FileText size={16} />
                            Export to CSV
                        </button>

                        <button
                            onClick={handleShare}
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                background: 'transparent',
                                border: 'none',
                                borderBottom: '1px solid var(--border-color)',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                fontSize: '0.875rem',
                                color: 'var(--text-primary)'
                            }}
                            onMouseEnter={(e) => e.target.style.background = 'var(--bg-secondary)'}
                            onMouseLeave={(e) => e.target.style.background = 'transparent'}
                        >
                            {copied ? <Copy size={16} /> : <Share2 size={16} />}
                            {copied ? 'Link Copied!' : 'Share Link'}
                        </button>

                        <button
                            onClick={handlePrint}
                            style={{
                                width: '100%',
                                padding: '0.75rem 1rem',
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                                fontSize: '0.875rem',
                                color: 'var(--text-primary)'
                            }}
                            onMouseEnter={(e) => e.target.style.background = 'var(--bg-secondary)'}
                            onMouseLeave={(e) => e.target.style.background = 'transparent'}
                        >
                            <FileText size={16} />
                            Print
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};

export default ExportButton;
