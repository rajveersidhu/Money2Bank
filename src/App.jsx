import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { CalculatorProvider } from './context/CalculatorContext';
import Tabs from './components/ui/Tabs';
import DarkModeToggle from './components/ui/DarkModeToggle';
import MortgageCalculator from './components/calculators/MortgageCalculator';
import InvestmentCalculator from './components/calculators/InvestmentCalculator';
import LoanCalculator from './components/calculators/LoanCalculator';
import SavingsCalculator from './components/calculators/SavingsCalculator';
import { Calculator } from 'lucide-react';

function AppContent() {
  const [activeTab, setActiveTab] = useState('mortgage');

  const tabs = [
    { id: 'mortgage', label: 'Mortgage' },
    { id: 'investment', label: 'Investment' },
    { id: 'loan', label: 'Loan' },
    { id: 'savings', label: 'Savings' }
  ];

  const renderCalculator = () => {
    switch (activeTab) {
      case 'mortgage':
        return <MortgageCalculator />;
      case 'investment':
        return <InvestmentCalculator />;
      case 'loan':
        return <LoanCalculator />;
      case 'savings':
        return <SavingsCalculator />;
      default:
        return <MortgageCalculator />;
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-secondary)' }}>
      {/* Header */}
      <header style={{
        background: 'var(--bg-primary)',
        borderBottom: '1px solid var(--border-color)',
        padding: '1rem 0',
        marginBottom: 'var(--spacing-lg)'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 var(--spacing-md)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem'
          }}>
            <div style={{
              background: 'var(--accent-primary)',
              padding: '0.5rem',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Calculator size={24} color="white" />
            </div>
            <h1 style={{
              fontSize: '1.5rem',
              fontWeight: '700',
              color: 'var(--text-primary)'
            }}>
              Money2Bank Financial Calculators
            </h1>
          </div>

          <DarkModeToggle />
        </div>
      </header>

      {/* Main Content */}
      <main style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: '0 var(--spacing-md) var(--spacing-lg)'
      }}>
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
        {renderCalculator()}
      </main>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <CalculatorProvider>
        <AppContent />
      </CalculatorProvider>
    </ThemeProvider>
  );
}

export default App;
