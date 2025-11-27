import React, { useState, useEffect, useMemo } from 'react';
import Card from '../ui/Card';
import Input from '../ui/Input';
import SliderWithInput from '../ui/SliderWithInput';
import ScheduleTable from '../ui/ScheduleTable';
import InsightsPanel from '../ui/InsightsPanel';
import ExportButton from '../ui/ExportButton';
import { ChartWrapper } from '../charts/ChartWrapper';
import { getOrdinal, formatCurrency } from '../../utils/formatters';
import { generateMortgageInsights } from '../../utils/insightsEngine';

const MortgageCalculator = () => {
    const [homePrice, setHomePrice] = useState(300000);
    const [downPayment, setDownPayment] = useState(60000);
    const [loanTerm, setLoanTerm] = useState(30);
    const [interestRate, setInterestRate] = useState(6.5);
    const [paymentFrequency, setPaymentFrequency] = useState('monthly'); // 'monthly' or 'biweekly'
    const [extraPayment, setExtraPayment] = useState(0);
    const [oneTimePayment, setOneTimePayment] = useState(0);
    const [oneTimePaymentYear, setOneTimePaymentYear] = useState(1);
    const [monthlyPayment, setMonthlyPayment] = useState(0);
    const [chartData, setChartData] = useState(null);
    const [schedule, setSchedule] = useState([]);

    useEffect(() => {
        const principal = homePrice - downPayment;
        const annualRate = interestRate / 100;

        let payment, numberOfPayments, paymentRate, periodsPerYear;

        if (paymentFrequency === 'biweekly') {
            // Bi-weekly: Calculate as if monthly, then divide by 2
            // This creates the accelerated payoff effect
            const monthlyRate = annualRate / 12;
            const monthlyPayments = loanTerm * 12;
            const monthlyPayment = monthlyRate === 0
                ? principal / monthlyPayments
                : (principal * monthlyRate * Math.pow(1 + monthlyRate, monthlyPayments)) / (Math.pow(1 + monthlyRate, monthlyPayments) - 1);

            // Bi-weekly payment is half the monthly payment
            payment = monthlyPayment / 2;
            paymentRate = annualRate / 26;
            periodsPerYear = 26;
            // Don't set numberOfPayments yet - we'll calculate until paid off
            numberOfPayments = loanTerm * 26; // Maximum possible
        } else {
            paymentRate = annualRate / 12;
            periodsPerYear = 12;
            numberOfPayments = loanTerm * 12;
            payment = paymentRate === 0
                ? principal / numberOfPayments
                : (principal * paymentRate * Math.pow(1 + paymentRate, numberOfPayments)) / (Math.pow(1 + paymentRate, numberOfPayments) - 1);
        }

        setMonthlyPayment(payment);

        // Calculate total with extra payments
        let balance = principal;
        let totalInterestPaid = 0;

        for (let period = 1; period <= numberOfPayments; period++) {
            const interestPayment = balance * paymentRate;
            let principalPayment = payment - interestPayment;

            // Add recurring extra payment
            principalPayment += extraPayment;

            // Add one-time payment if applicable
            const currentYear = Math.ceil(period / periodsPerYear);
            if (oneTimePayment > 0 && currentYear === oneTimePaymentYear && period === oneTimePaymentYear * periodsPerYear) {
                principalPayment += oneTimePayment;
            }

            balance -= principalPayment;
            totalInterestPaid += interestPayment;

            if (balance <= 0) {
                balance = 0;
                break;
            }
        }

        const totalInterest = totalInterestPaid;

        setChartData({
            labels: ['Principal', 'Interest'],
            datasets: [{
                data: [principal, totalInterest],
                backgroundColor: ['#3b82f6', '#60a5fa'],
                borderWidth: 0
            }]
        });

        // Generate amortization schedule
        const scheduleData = [];
        balance = principal;
        let currentYear = 1;
        let yearData = { principal: 0, interest: 0, payments: 0, extraPayments: 0 };

        for (let period = 1; period <= numberOfPayments; period++) {
            const interestPayment = balance * paymentRate;
            let principalPayment = payment - interestPayment;
            let periodExtraPayment = extraPayment;

            // Add one-time payment if applicable
            const periodYear = Math.ceil(period / periodsPerYear);
            if (oneTimePayment > 0 && periodYear === oneTimePaymentYear && period === oneTimePaymentYear * periodsPerYear) {
                periodExtraPayment += oneTimePayment;
            }

            principalPayment += periodExtraPayment;
            balance -= principalPayment;

            if (balance < 0) balance = 0;

            yearData.principal += (principalPayment - periodExtraPayment);
            yearData.interest += interestPayment;
            yearData.payments += payment;
            yearData.extraPayments += periodExtraPayment;

            // Add yearly summary
            if (period % periodsPerYear === 0 || balance === 0) {
                scheduleData.push({
                    period: `${getOrdinal(currentYear)} Year`,
                    payment: yearData.payments + yearData.extraPayments,
                    principal: yearData.principal + yearData.extraPayments,
                    interest: yearData.interest,
                    balance: balance
                });

                currentYear++;
                yearData = { principal: 0, interest: 0, payments: 0, extraPayments: 0 };

                if (balance === 0) break;
            }
        }

        setSchedule(scheduleData);
    }, [homePrice, downPayment, loanTerm, interestRate, paymentFrequency, extraPayment, oneTimePayment, oneTimePaymentYear]);

    const insights = useMemo(() => {
        return generateMortgageInsights({
            homePrice,
            downPayment,
            loanTerm,
            interestRate,
            monthlyPayment,
            extraPayment,
            paymentFrequency
        });
    }, [homePrice, downPayment, loanTerm, interestRate, monthlyPayment, extraPayment, paymentFrequency]);

    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)' }}>
                <Card title="Loan Details">
                    <SliderWithInput
                        label="Home Price"
                        value={homePrice}
                        min={50000}
                        max={20000000}
                        step={1000}
                        formatValue={formatCurrency}
                        onChange={(e) => setHomePrice(Number(e.target.value))}
                    />
                    <SliderWithInput
                        label="Down Payment"
                        value={downPayment}
                        min={0}
                        max={homePrice}
                        step={1000}
                        formatValue={formatCurrency}
                        onChange={(e) => setDownPayment(Number(e.target.value))}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-sm)' }}>
                        <Input
                            label="Loan Term (Years)"
                            value={loanTerm}
                            onChange={(e) => setLoanTerm(Number(e.target.value))}
                        />
                        <Input
                            label="Interest Rate (%)"
                            value={interestRate}
                            step="0.1"
                            onChange={(e) => setInterestRate(Number(e.target.value))}
                        />
                    </div>
                    <div style={{ marginTop: 'var(--spacing-sm)' }}>
                        <label style={{
                            display: 'block',
                            marginBottom: '0.5rem',
                            fontSize: '0.875rem',
                            fontWeight: '500',
                            color: 'var(--text-secondary)'
                        }}>
                            Payment Frequency
                        </label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button
                                onClick={() => setPaymentFrequency('monthly')}
                                style={{
                                    flex: 1,
                                    padding: '0.625rem',
                                    background: paymentFrequency === 'monthly' ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                                    color: paymentFrequency === 'monthly' ? 'white' : 'var(--text-secondary)',
                                    border: 'none',
                                    borderRadius: 'var(--radius-md)',
                                    fontSize: '0.875rem',
                                    fontWeight: '500',
                                    cursor: 'pointer'
                                }}
                            >
                                Monthly
                            </button>
                            <button
                                onClick={() => setPaymentFrequency('biweekly')}
                                style={{
                                    flex: 1,
                                    padding: '0.625rem',
                                    background: paymentFrequency === 'biweekly' ? 'var(--accent-primary)' : 'var(--bg-tertiary)',
                                    color: paymentFrequency === 'biweekly' ? 'white' : 'var(--text-secondary)',
                                    border: 'none',
                                    borderRadius: 'var(--radius-md)',
                                    fontSize: '0.875rem',
                                    fontWeight: '500',
                                    cursor: 'pointer'
                                }}
                            >
                                Bi-Weekly
                            </button>
                        </div>
                    </div>
                    <SliderWithInput
                        label="Extra Payment (per period)"
                        value={extraPayment}
                        min={0}
                        max={15000}
                        step={50}
                        formatValue={formatCurrency}
                        onChange={(e) => setExtraPayment(Number(e.target.value))}
                    />
                    <SliderWithInput
                        label="One-Time Extra Payment"
                        value={oneTimePayment}
                        min={0}
                        max={100000}
                        step={1000}
                        formatValue={formatCurrency}
                        onChange={(e) => setOneTimePayment(Number(e.target.value))}
                    />
                    {oneTimePayment > 0 && (
                        <Input
                            label="Apply One-Time Payment in Year"
                            value={oneTimePaymentYear}
                            type="number"
                            min={1}
                            max={loanTerm}
                            onChange={(e) => setOneTimePaymentYear(Number(e.target.value))}
                        />
                    )}
                </Card>

                <Card title="Results">
                    <div style={{
                        background: 'var(--accent-light)',
                        padding: 'var(--spacing-md)',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: 'var(--spacing-md)',
                        textAlign: 'center'
                    }}>
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                            {paymentFrequency === 'biweekly' ? 'Bi-Weekly' : 'Monthly'} Payment
                        </div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: 'var(--accent-primary)' }}>
                            {formatCurrency(monthlyPayment + extraPayment)}
                        </div>
                        {extraPayment > 0 && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                Base: {formatCurrency(monthlyPayment)} + Extra: {formatCurrency(extraPayment)}
                            </div>
                        )}
                        {paymentFrequency === 'biweekly' && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                                Bi-weekly payments result in 26 payments/year (2 extra payments vs monthly)
                            </div>
                        )}
                    </div>
                    {chartData && <ChartWrapper type="doughnut" data={chartData} height="250px" />}
                </Card>
            </div>

            <div style={{ marginTop: 'var(--spacing-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
                    <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: '600', color: 'var(--text-primary)' }}>
                        Amortization Schedule
                    </h3>
                    <ExportButton
                        schedule={schedule}
                        formatCurrency={formatCurrency}
                        calculatorType="mortgage"
                        calculatorData={{ homePrice, downPayment, loanTerm, interestRate, paymentFrequency, extraPayment }}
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

export default MortgageCalculator;
