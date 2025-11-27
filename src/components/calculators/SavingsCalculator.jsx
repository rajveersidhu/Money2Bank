import React, { useState, useEffect, useMemo } from 'react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import SliderWithInput from '../ui/SliderWithInput';
import ScheduleTable from '../ui/ScheduleTable';
import InsightsPanel from '../ui/InsightsPanel';
import ExportButton from '../ui/ExportButton';
import { ChartWrapper } from '../charts/ChartWrapper';
import { getOrdinal, formatCurrency } from '../../utils/formatters';
import { generateSavingsInsights } from '../../utils/insightsEngine';

const SavingsCalculator = () => {
    const [targetAmount, setTargetAmount] = useState(50000);
    const [monthlySavings, setMonthlySavings] = useState(500);
    const [interestRate, setInterestRate] = useState(3);
    const [timeToGoal, setTimeToGoal] = useState(0);
    const [chartData, setChartData] = useState(null);
    const [schedule, setSchedule] = useState([]);

    useEffect(() => {
        const monthlyRate = interestRate / 100 / 12;

        // Calculate months to reach goal
        let months = 0;
        let balance = 0;
        const maxMonths = 600; // 50 years max
        const scheduleData = [];

        while (balance < targetAmount && months < maxMonths) {
            balance = (balance + monthlySavings) * (1 + monthlyRate);
            months++;

            // Add to schedule every 12 months (yearly)
            if (months % 12 === 0) {
                const year = months / 12;
                const yearlyContribution = monthlySavings * 12;
                const totalContributed = monthlySavings * months;
                const totalInterest = balance - totalContributed;

                scheduleData.push({
                    period: `${getOrdinal(year)} Year`,
                    payment: yearlyContribution,
                    principal: totalContributed,
                    interest: totalInterest,
                    balance: balance
                });
            }
        }

        setSchedule(scheduleData);
        setTimeToGoal(months / 12);

        // Generate chart data
        const labels = [];
        const values = [];
        balance = 0;

        for (let month = 0; month <= Math.min(months, 120); month += Math.ceil(months / 20)) {
            labels.push(`Month ${month}`);
            values.push(balance);

            for (let i = 0; i < Math.ceil(months / 20) && balance < targetAmount; i++) {
                balance = (balance + monthlySavings) * (1 + monthlyRate);
            }
        }

        setChartData({
            labels,
            datasets: [{
                label: 'Savings Progress',
                data: values,
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.4,
                pointRadius: 3
            }]
        });
    }, [targetAmount, monthlySavings, interestRate]);

    const insights = useMemo(() => {
        return generateSavingsInsights({
            targetAmount,
            monthlySavings,
            interestRate,
            timeToGoal
        });
    }, [targetAmount, monthlySavings, interestRate, timeToGoal]);

    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)' }}>
                <Card title="Savings Goal">
                    <SliderWithInput
                        label="Target Amount"
                        value={targetAmount}
                        min={1000}
                        max={200000}
                        step={1000}
                        formatValue={formatCurrency}
                        onChange={(e) => setTargetAmount(Number(e.target.value))}
                    />
                    <SliderWithInput
                        label="Monthly Savings"
                        value={monthlySavings}
                        min={50}
                        max={5000}
                        step={50}
                        formatValue={formatCurrency}
                        onChange={(e) => setMonthlySavings(Number(e.target.value))}
                    />
                    <Input
                        label="Interest Rate (%)"
                        value={interestRate}
                        step="0.1"
                        onChange={(e) => setInterestRate(Number(e.target.value))}
                    />
                </Card>

                <Card title="Timeline">
                    <div style={{
                        background: '#d1fae5',
                        padding: 'var(--spacing-md)',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: 'var(--spacing-md)',
                        textAlign: 'center'
                    }}>
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Time to Reach Goal
                        </div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: '#059669' }}>
                            {timeToGoal.toFixed(1)} years
                        </div>
                    </div>
                    {chartData && <ChartWrapper type="line" data={chartData} height="250px" />}
                </Card>
            </div>

            <div style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
                    <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                        Savings Progress Schedule
                    </h3>
                    <ExportButton
                        schedule={schedule}
                        formatCurrency={formatCurrency}
                        calculatorType="savings"
                        calculatorData={{ targetAmount, monthlySavings, interestRate }}
                    />
                </div>
                <Card>
                    <ScheduleTable schedule={schedule} formatCurrency={formatCurrency} />
                </Card>
            </div>

            <InsightsPanel insights={insights} />
        </div>
    );
};

export default SavingsCalculator;
