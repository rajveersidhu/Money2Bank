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
import { generateLoanInsights } from '../../utils/insightsEngine';

const LoanCalculator = () => {
    const [loanAmount, setLoanAmount] = useState(25000);
    const [interestRate, setInterestRate] = useState(5.5);
    const [loanTerm, setLoanTerm] = useState(5);
    const [monthlyPayment, setMonthlyPayment] = useState(0);
    const [chartData, setChartData] = useState(null);
    const [schedule, setSchedule] = useState([]);

    useEffect(() => {
        const monthlyRate = interestRate / 100 / 12;
        const numberOfPayments = loanTerm * 12;

        const payment = monthlyRate === 0
            ? loanAmount / numberOfPayments
            : (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, numberOfPayments)) / (Math.pow(1 + monthlyRate, numberOfPayments) - 1);

        setMonthlyPayment(payment);

        const labels = [];
        const principalData = [];
        const interestData = [];
        const scheduleData = [];
        let balance = loanAmount;
        let currentYear = 1;
        let yearData = { principal: 0, interest: 0, payments: 0 };

        for (let month = 1; month <= numberOfPayments; month++) {
            const interestPayment = balance * monthlyRate;
            const principalPayment = payment - interestPayment;
            balance -= principalPayment;

            if (balance < 0) balance = 0;

            yearData.principal += principalPayment;
            yearData.interest += interestPayment;
            yearData.payments += payment;

            if (month % 12 === 0 || balance === 0) {
                scheduleData.push({
                    period: `${getOrdinal(currentYear)} Year`,
                    payment: yearData.payments,
                    principal: yearData.principal,
                    interest: yearData.interest,
                    balance: balance
                });

                currentYear++;
                yearData = { principal: 0, interest: 0, payments: 0 };

                if (balance === 0) break;
            }

            if (month <= 60) {
                labels.push(`Month ${month}`);
                principalData.push(principalPayment);
                interestData.push(interestPayment);
            }
        }

        setSchedule(scheduleData);

        setChartData({
            labels,
            datasets: [
                {
                    label: 'Principal',
                    data: principalData,
                    backgroundColor: '#3b82f6'
                },
                {
                    label: 'Interest',
                    data: interestData,
                    backgroundColor: '#93c5fd'
                }
            ]
        });
    }, [loanAmount, interestRate, loanTerm]);

    const insights = useMemo(() => {
        return generateLoanInsights({
            loanAmount,
            interestRate,
            loanTerm,
            monthlyPayment
        });
    }, [loanAmount, interestRate, loanTerm, monthlyPayment]);

    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)' }}>
                <Card title="Loan Details">
                    <SliderWithInput
                        label="Loan Amount"
                        value={loanAmount}
                        min={1000}
                        max={100000}
                        step={500}
                        formatValue={formatCurrency}
                        onChange={(e) => setLoanAmount(Number(e.target.value))}
                    />
                    <Slider
                        label="Loan Term (Years)"
                        value={loanTerm}
                        min={1}
                        max={30}
                        step={1}
                        onChange={(e) => setLoanTerm(Number(e.target.value))}
                    />
                    <Input
                        label="Interest Rate (%)"
                        value={interestRate}
                        step="0.1"
                        onChange={(e) => setInterestRate(Number(e.target.value))}
                    />
                </Card>

                <Card title="Payment Breakdown">
                    <div style={{
                        background: 'var(--accent-light)',
                        padding: 'var(--spacing-md)',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: 'var(--spacing-md)',
                        textAlign: 'center'
                    }}>
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            Monthly Payment
                        </div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: 'var(--accent-primary)' }}>
                            {formatCurrency(monthlyPayment)}
                        </div>
                    </div>
                    {chartData && <ChartWrapper type="bar" data={chartData} height="250px" options={{ scales: { x: { stacked: true }, y: { stacked: true } } }} />}
                </Card>
            </div>

            <div style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
                    <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                        Loan Payment Schedule
                    </h3>
                    <ExportButton
                        schedule={schedule}
                        formatCurrency={formatCurrency}
                        calculatorType="loan"
                        calculatorData={{ loanAmount, interestRate, loanTerm }}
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

export default LoanCalculator;
