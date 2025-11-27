import React from 'react';

const Slider = ({ label, value, min, max, step = 1, onChange, formatValue }) => {
    const percentage = ((value - min) / (max - min)) * 100;

    return (
        <div style={{ marginBottom: 'var(--spacing-md)' }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '0.5rem',
                alignItems: 'center'
            }}>
                <label style={{
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    color: 'var(--text-secondary)'
                }}>
                    {label}
                </label>
                <span style={{
                    fontSize: '0.9375rem',
                    fontWeight: '600',
                    color: 'var(--text-primary)'
                }}>
                    {formatValue ? formatValue(value) : value}
                </span>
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

export default Slider;
