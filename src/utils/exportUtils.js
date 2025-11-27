// Export utilities for generating PDFs and CSVs

export const exportToCSV = (data, filename) => {
    if (!data || data.length === 0) return;

    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(header => {
            const value = row[header];
            // Handle values with commas by wrapping in quotes
            return typeof value === 'string' && value.includes(',')
                ? `"${value}"`
                : value;
        }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

export const copyToClipboard = async (text) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (err) {
        console.error('Failed to copy:', err);
        return false;
    }
};

export const formatScheduleForExport = (schedule, formatCurrency) => {
    return schedule.map(row => ({
        Period: row.period,
        Payment: formatCurrency(row.payment),
        Principal: formatCurrency(row.principal),
        Interest: formatCurrency(row.interest),
        Balance: formatCurrency(row.balance)
    }));
};

export const generateShareableLink = (calculatorType, data) => {
    const encoded = btoa(JSON.stringify({ type: calculatorType, data }));
    return `${window.location.origin}${window.location.pathname}?calc=${encoded}`;
};

export const parseShareableLink = () => {
    const params = new URLSearchParams(window.location.search);
    const calcData = params.get('calc');

    if (calcData) {
        try {
            return JSON.parse(atob(calcData));
        } catch (err) {
            console.error('Failed to parse shared calculation:', err);
            return null;
        }
    }
    return null;
};
