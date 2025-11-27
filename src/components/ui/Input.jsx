import React from 'react';

const Input = ({ label, value, onChange, type = 'number', prefix, suffix, ...props }) => {
    return (
        <div style={{ marginBottom: 'var(--spacing-sm)' }}>
            {label && (
                <label style={{
                    display: 'block',
                    marginBottom: '0.5rem',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    color: 'var(--text-secondary)'
                }}>
                    {label}
                </label>
            )}
            <div style={{ position: 'relative' }}>
                {prefix && (
                    <span style={{
                        position: 'absolute',
                        left: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-tertiary)',
                        fontSize: '0.875rem'
                    }}>
                        {prefix}
                    </span>
                )}
                <input
                    type={type}
                    value={value}
                    onChange={onChange}
                    style={{
                        width: '100%',
                        padding: '0.625rem 0.75rem',
                        paddingLeft: prefix ? '2rem' : '0.75rem',
                        paddingRight: suffix ? '3rem' : '0.75rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.9375rem',
                        outline: 'none',
                        transition: 'border-color 0.2s'
                    }}
                    onFocus={(e) => e.target.style.borderColor = 'var(--accent-primary)'}
                    onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
                    {...props}
                />
                {suffix && (
                    <span style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-tertiary)',
                        fontSize: '0.875rem'
                    }}>
                        {suffix}
                    </span>
                )}
            </div>
        </div>
    );
};

export default Input;
