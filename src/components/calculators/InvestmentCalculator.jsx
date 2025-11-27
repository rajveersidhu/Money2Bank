import React, { useState, useEffect, useMemo } from 'react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Slider from '../ui/Slider';
import SliderWithInput from '../ui/SliderWithInput';
import ScheduleTable from '../ui/ScheduleTable';
import InsightsPanel from '../ui/InsightsPanel';
import ExportButton from '../ui/ExportButton';
import { ChartWrapper } from '../charts/ChartWrapper';
import { getOrdinal, formatCurrency } from '../../utils/formatters';
import { generateInvestmentInsights } from '../../utils/insightsEngine';

const InvestmentCalculator = () => {
    const [initialAmount, setInitialAmount] = useState(10000);
    const [monthlyContribution, setMonthlyContribution] = useState(500);
    const [years, setYears] = useState(10);
    const [returnRate, setReturnRate] = useState(7);
    const [futureValue, setFutureValue] = useState(0);
    const [chartData, setChartData] = useState(null);
    const [schedule, setSchedule] = useState([]);

    useEffect(() => {
        const r = returnRate / 100 / 12;
        const n = years * 12;

        const fv = initialAmount * Math.pow(1 + r, n) + monthlyContribution * ((Math.pow(1 + r, n) - 1) / r);
        setFutureValue(fv);

        const labels = [];
        const values = [];
        const scheduleData = [];
        let balance = initialAmount;
        let totalContributed = initialAmount;

        for (let year = 0; year <= years; year++) {
            labels.push(`Year ${year}`);
            values.push(balance);

            if (year > 0) {
                const yearlyGain = balance - (totalContributed - (monthlyContribution * 12));
                scheduleData.push({
                    period: `${getOrdinal(year)} Year`,
                    payment: monthlyContribution * 12,
                    principal: totalContributed,
                    interest: yearlyGain,
                    balance: balance
                });
            }

            if (year < years) {
                for (let month = 0; month < 12; month++) {
                    balance = (balance + monthlyContribution) * (1 + r);
                    totalContributed += monthlyContribution;
                }
            }
        }

        setSchedule(scheduleData);

        setChartData({
            labels,
            datasets: [{
                label: 'Portfolio Value',
                data: values,
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                fill: true,
                tension: 0.4,
                pointRadius: 2
            }]
        });
    }, [initialAmount, monthlyContribution, years, returnRate]);

    const insights = useMemo(() => {
        return generateInvestmentInsights({
            initialAmount,
            monthlyContribution,
            years,
            returnRate,
            futureValue
        });
    }, [initialAmount, monthlyContribution, years, returnRate, futureValue]);

    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)' }}>
                <Card title="Investment Details">
                    <SliderWithInput
                        label="Initial Investment"
                        value={initialAmount}
                        min={0}
                        max={100000}
                        step={500}
                        formatValue={formatCurrency}
                        onChange={(e) => setInitialAmount(Number(e.target.value))}
                    />
                    <SliderWithInput
                        label="Monthly Contribution"
                        value={monthlyContribution}
                        min={0}
                        max={5000}
                        step={50}
                        formatValue={formatCurrency}
                        onChange={(e) => setMonthlyContribution(Number(e.target.value))}
                    />
                    <Slider
                        label="Time Period (Years)"
                        value={years}
                        min={1}
                        max={40}
                        step={1}
                        onChange={(e) => setYears(Number(e.target.value))}
                    />
                    <Input
                        label="Expected Return (%)"
                        value={returnRate}
                        step="0.1"
                        onChange={(e) => setReturnRate(Number(e.target.value))}
                    />
                </Card>

                <Card title="Projected Growth">
                    <div style={{
                        background: 'var(--accent-light)',
                        padding: 'var(--spacing-md)',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: 'var(--spacing-md)',
                        textAlign: 'center'
                    }}>
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Future Value
                        </div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: 'var(--accent-primary)' }}>
                            {formatCurrency(futureValue)}
                        </div>
                    </div>
                    {chartData && <ChartWrapper type="line" data={chartData} height="250px" />}
                </Card>
            </div>

            <div style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
                    <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                        Investment Growth Schedule
                    </h3>
                    <ExportButton
                        schedule={schedule}
                        formatCurrency={formatCurrency}
                        calculatorType="investment"
                        calculatorData={{ initialAmount, monthlyContribution, years, returnRate }}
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

export default InvestmentCalculator;
