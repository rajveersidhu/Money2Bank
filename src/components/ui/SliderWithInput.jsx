import React from 'react';

const SliderWithInput = ({ label, value, min, max, step = 1, onChange, formatValue, prefix = '$' }) => {
    const percentage = ((value - min) / (max - min)) * 100;

    const handleInputChange = (e) => {
        const newValue = e.target.value.replace(/[^0-9]/g, '');
        if (newValue === '') {
            onChange({ target: { value: 0 } });
        } else {
            const numValue = Number(newValue);
            if (numValue >= min && numValue <= max) {
                onChange({ target: { value: numValue } });
            }
        }
    };

    return (
        <div style={{ marginBottom: 'var(--spacing-md)' }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '0.5rem',
                alignItems: 'center',
                gap: '1rem'
            }}>
                <label style={{
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    color: 'var(--text-secondary)',
                    flex: '1'
                }}>
                    {label}
                </label>
                <input
                    type="text"
                    value={formatValue ? formatValue(value).replace('$', '') : value}
                    onChange={handleInputChange}
                    style={{
                        width: '140px',
                        padding: '0.5rem 0.75rem',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.9375rem',
                        fontWeight: '600',
                        color: 'var(--text-primary)',
                        textAlign: 'right',
                        outline: 'none'
                    }}
                    onFocus={(e) => e.target.style.borderColor = 'var(--accent-primary)'}
                    onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
                />
            </div>
            <div style={{
                position: 'relative',
                height: '6px',
                background: 'var(--bg-tertiary)',
                borderRadius: '3px'
            }}>
                <div style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    height: '100%',
                    width: `${percentage}%`,
                    background: 'var(--accent-primary)',
                    borderRadius: '3px'
                }} />
                <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={onChange}
                    style={{
                        position: 'absolute',
                        top: '-7px',
                        left: 0,
                        width: '100%',
                        height: '20px',
                        opacity: 0,
                        cursor: 'pointer',
                        margin: 0
                    }}
                />
                <div style={{
                    position: 'absolute',
                    left: `calc(${percentage}% - 8px)`,
                    top: '-5px',
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: 'var(--accent-primary)',
                    border: '3px solid white',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                    pointerEvents: 'none'
                }} />
            </div>
        </div>
    );
};

export default SliderWithInput;
