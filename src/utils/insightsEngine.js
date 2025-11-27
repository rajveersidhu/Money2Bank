import { formatCurrency } from './formatters';

export const generateMortgageInsights = (data) => {
    const insights = [];
    const { homePrice, downPayment, loanTerm, interestRate, monthlyPayment, extraPayment, paymentFrequency } = data;

    const principal = homePrice - downPayment;
    const downPaymentPercent = (downPayment / homePrice) * 100;

    // Down payment insight
    if (downPaymentPercent < 20) {
        const targetDownPayment = homePrice * 0.2;
        const additionalNeeded = targetDownPayment - downPayment;
        insights.push({
            type: 'warning',
            title: 'Consider 20% Down Payment',
            message: `Increasing your down payment to ${formatCurrency(targetDownPayment)} (${formatCurrency(additionalNeeded)} more) can help you avoid PMI and reduce your monthly payment.`
        });
    }

    // Extra payment insight
    if (extraPayment === 0) {
        const testExtraPayment = 200;
        const monthlyRate = interestRate / 100 / 12;
        const numberOfPayments = loanTerm * 12;

        // Calculate payoff time with extra payment
        let balance = principal;
        let months = 0;
        while (balance > 0 && months < numberOfPayments) {
            const interest = balance * monthlyRate;
            const principalPayment = monthlyPayment + testExtraPayment - interest;
            balance -= principalPayment;
            months++;
        }

        const yearsSaved = (numberOfPayments - months) / 12;
        const interestSaved = (monthlyPayment * numberOfPayments) - (monthlyPayment + testExtraPayment) * months;

        if (yearsSaved > 1) {
            insights.push({
                type: 'success',
                title: 'Extra Payment Opportunity',
                message: `Paying just ${formatCurrency(testExtraPayment)} extra per month could save you ${formatCurrency(interestSaved)} in interest and pay off your loan ${yearsSaved.toFixed(1)} years early!`
            });
        }
    }

    // Bi-weekly insight
    if (paymentFrequency === 'monthly') {
        insights.push({
            type: 'info',
            title: 'Consider Bi-Weekly Payments',
            message: `Switching to bi-weekly payments (paying half your monthly payment every 2 weeks) results in one extra payment per year, helping you pay off your loan faster.`
        });
    }

    // Interest rate insight
    if (interestRate > 6) {
        insights.push({
            type: 'warning',
            title: 'High Interest Rate',
            message: `Your interest rate is ${interestRate}%. Consider shopping around for better rates or improving your credit score to qualify for lower rates.`
        });
    }

    return insights;
};

export const generateInvestmentInsights = (data) => {
    const insights = [];
    const { initialAmount, monthlyContribution, years, returnRate, futureValue } = data;

    const totalContributed = initialAmount + (monthlyContribution * 12 * years);
    const totalGains = futureValue - totalContributed;
    const gainPercent = (totalGains / totalContributed) * 100;

    // Contribution insight
    if (monthlyContribution < 500) {
        const newContribution = monthlyContribution + 100;
        const newFV = initialAmount * Math.pow(1 + returnRate / 100 / 12, years * 12) +
            newContribution * ((Math.pow(1 + returnRate / 100 / 12, years * 12) - 1) / (returnRate / 100 / 12));
        const additionalGains = newFV - futureValue;

        insights.push({
            type: 'success',
            title: 'Increase Monthly Contributions',
            message: `Increasing your monthly contribution by ${formatCurrency(100)} could add ${formatCurrency(additionalGains)} to your portfolio!`
        });
    }

    // Time horizon insight
    if (years < 10) {
        insights.push({
            type: 'info',
            title: 'Extend Your Timeline',
            message: `Compound interest works best over longer periods. Consider extending your investment timeline to maximize growth potential.`
        });
    }

    // Returns insight
    insights.push({
        type: 'info',
        title: 'Portfolio Growth',
        message: `Your investment will grow by ${gainPercent.toFixed(1)}%, turning ${formatCurrency(totalContributed)} into ${formatCurrency(futureValue)}.`
    });

    return insights;
};

export const generateLoanInsights = (data) => {
    const insights = [];
    const { loanAmount, interestRate, loanTerm, monthlyPayment } = data;

    const totalPaid = monthlyPayment * loanTerm * 12;
    const totalInterest = totalPaid - loanAmount;
    const interestPercent = (totalInterest / loanAmount) * 100;

    // Interest cost insight
    insights.push({
        type: 'warning',
        title: 'Total Interest Cost',
        message: `You'll pay ${formatCurrency(totalInterest)} in interest (${interestPercent.toFixed(1)}% of the loan amount) over ${loanTerm} years.`
    });

    // Shorter term insight
    if (loanTerm > 3) {
        const shorterTerm = Math.max(loanTerm - 2, 1);
        const shorterRate = interestRate / 100 / 12;
        const shorterPayments = shorterTerm * 12;
        const shorterPayment = (loanAmount * shorterRate * Math.pow(1 + shorterRate, shorterPayments)) /
            (Math.pow(1 + shorterRate, shorterPayments) - 1);
        const shorterTotal = shorterPayment * shorterPayments;
        const savings = totalPaid - shorterTotal;

        insights.push({
            type: 'success',
            title: 'Shorter Loan Term',
            message: `Reducing your loan term to ${shorterTerm} years would save you ${formatCurrency(savings)} in interest, though your monthly payment would increase to ${formatCurrency(shorterPayment)}.`
        });
    }

    return insights;
};

export const generateSavingsInsights = (data) => {
    const insights = [];
    const { targetAmount, monthlySavings, interestRate, timeToGoal } = data;

    // Timeline insight
    if (timeToGoal > 10) {
        const increasedSavings = monthlySavings * 1.2;
        const monthlyRate = interestRate / 100 / 12;
        let balance = 0;
        let months = 0;

        while (balance < targetAmount && months < 600) {
            balance = (balance + increasedSavings) * (1 + monthlyRate);
            months++;
        }

        const newTimeToGoal = months / 12;
        const timeSaved = timeToGoal - newTimeToGoal;

        insights.push({
            type: 'success',
            title: 'Accelerate Your Goal',
            message: `Increasing your monthly savings by 20% to ${formatCurrency(increasedSavings)} would help you reach your goal ${timeSaved.toFixed(1)} years sooner!`
        });
    }

    // Interest rate insight
    if (interestRate < 3) {
        insights.push({
            type: 'info',
            title: 'Consider Higher-Yield Accounts',
            message: `Your current interest rate is ${interestRate}%. Look for high-yield savings accounts or investment options that could offer better returns.`
        });
    }

    return insights;
};
