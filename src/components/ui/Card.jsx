import React from 'react';

const Card = ({ children, title, className = '' }) => {
    return (
        <div
            className={className}
            style={{
                background: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--spacing-md)',
            }}
        >
            {title && (
                <h3 style={{
                    fontSize: '1.125rem',
                    fontWeight: '600',
                    marginBottom: 'var(--spacing-md)',
                    color: 'var(--text-primary)'
                }}>
                    {title}
                </h3>
            )}
            {children}
        </div>
    );
};

export default Card;
