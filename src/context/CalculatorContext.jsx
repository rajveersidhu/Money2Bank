import React, { createContext, useContext } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';

const CalculatorContext = createContext();

export const CalculatorProvider = ({ children }) => {
    const [savedCalculations, setSavedCalculations] = useLocalStorage('savedCalculations', []);
    const [calculationHistory, setCalculationHistory] = useLocalStorage('calculationHistory', []);
    const [comparisonScenarios, setComparisonScenarios] = useLocalStorage('comparisonScenarios', []);

    const saveCalculation = (calculatorType, data, name) => {
        const calculation = {
            id: Date.now(),
            type: calculatorType,
            name: name || `${calculatorType} - ${new Date().toLocaleDateString()}`,
            data,
            timestamp: new Date().toISOString()
        };
        setSavedCalculations([...savedCalculations, calculation]);
        addToHistory(calculation);
    };

    const deleteCalculation = (id) => {
        setSavedCalculations(savedCalculations.filter(calc => calc.id !== id));
    };

    const addToHistory = (calculation) => {
        const newHistory = [calculation, ...calculationHistory].slice(0, 50); // Keep last 50
        setCalculationHistory(newHistory);
    };

    const addToComparison = (calculation) => {
        if (comparisonScenarios.length < 3) {
            setComparisonScenarios([...comparisonScenarios, calculation]);
        }
    };

    const removeFromComparison = (id) => {
        setComparisonScenarios(comparisonScenarios.filter(calc => calc.id !== id));
    };

    const clearComparison = () => {
        setComparisonScenarios([]);
    };

    return (
        <CalculatorContext.Provider value={{
            savedCalculations,
            calculationHistory,
            comparisonScenarios,
            saveCalculation,
            deleteCalculation,
            addToComparison,
            removeFromComparison,
            clearComparison
        }}>
            {children}
        </CalculatorContext.Provider>
    );
};

export const useCalculator = () => {
    const context = useContext(CalculatorContext);
    if (!context) {
        throw new Error('useCalculator must be used within CalculatorProvider');
    }
    return context;
};
