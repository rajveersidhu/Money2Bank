import React from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Title,
    Tooltip,
    Legend,
    Filler
);

const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
        legend: {
            position: 'bottom',
            labels: {
                color: '#64748b',
                font: { size: 11 },
                padding: 10
            }
        },
        tooltip: {
            backgroundColor: '#ffffff',
            titleColor: '#0f172a',
            bodyColor: '#64748b',
            borderColor: '#e2e8f0',
            borderWidth: 1,
            padding: 10
        }
    },
    scales: {
        x: {
            grid: { color: '#f1f5f9' },
            ticks: { color: '#94a3b8', font: { size: 10 } }
        },
        y: {
            grid: { color: '#f1f5f9' },
            ticks: { color: '#94a3b8', font: { size: 10 } }
        }
    }
};

export const ChartWrapper = ({ type, data, options = {}, height = '300px' }) => {
    const mergedOptions = { ...chartOptions, ...options };

    const ChartComponent = type === 'line' ? Line : type === 'doughnut' ? Doughnut : Bar;

    return (
        <div style={{ height, width: '100%', position: 'relative', overflow: 'hidden' }}>
            <ChartComponent data={data} options={mergedOptions} />
        </div>
    );
};
