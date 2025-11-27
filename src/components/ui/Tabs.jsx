import React from 'react';

const Tabs = ({ tabs, activeTab, onTabChange }) => {
    return (
        <div style={{
            display: 'flex',
            gap: '0.5rem',
            borderBottom: '2px solid var(--border-color)',
            marginBottom: 'var(--spacing-lg)'
        }}>
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    onClick={() => onTabChange(tab.id)}
                    style={{
                        padding: '0.75rem 1.5rem',
                        background: activeTab === tab.id ? 'var(--bg-primary)' : 'transparent',
                        color: activeTab === tab.id ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        border: 'none',
                        borderBottom: activeTab === tab.id ? '2px solid var(--accent-primary)' : '2px solid transparent',
                        marginBottom: '-2px',
                        fontWeight: activeTab === tab.id ? '600' : '400',
                        fontSize: '0.95rem',
                        transition: 'all 0.2s',
                        whiteSpace: 'nowrap'
                    }}
                    onMouseEnter={(e) => {
                        if (activeTab !== tab.id) {
                            e.target.style.color = 'var(--text-primary)';
                        }
                    }}
                    onMouseLeave={(e) => {
                        if (activeTab !== tab.id) {
                            e.target.style.color = 'var(--text-secondary)';
                        }
                    }}
                >
                    {tab.label}
                </button>
            ))}
        </div>
    );
};

export default Tabs;
