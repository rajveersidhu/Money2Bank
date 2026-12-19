import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight, ChartNoAxesCombined, ChevronRight, CircleCheck, House,
  Landmark, Link2, Moon, PiggyBank, ShieldCheck, Sun, X,
} from 'lucide-react';
import CalculatorInputs from './components/ui/CalculatorInputs.jsx';
import CalculatorResults from './components/CalculatorResults.jsx';
import CalculatorSchedule from './components/CalculatorSchedule.jsx';
import { useLocalStorage } from './hooks/useLocalStorage.js';
import { calculators, isCalculator, normalizeInputs, parseScenario, scenarioUrl } from './utils/calculators.js';
import { currencies, normalizeCurrency } from './utils/currencies.js';

const icons = { mortgage: House, loan: Landmark, investment: ChartNoAxesCombined, savings: PiggyBank };
const order = ['mortgage', 'investment', 'loan', 'savings'];

function readLocation() {
  const tool = new URLSearchParams(window.location.hash.slice(1)).get('tool');
  const scenario = parseScenario(window.location);
  return { type: scenario?.type ?? (isCalculator(tool) ? tool : 'mortgage'), scenario };
}

function Sidebar({ active }) {
  return (
    <aside className="sidebar">
      <a className="brand" href="#tool=mortgage" aria-label="Money2Bank home">
        <span className="brand-icon"><Landmark size={21} strokeWidth={2} /></span>
        <span>Money<span className="brand-accent">2</span>Bank<small>Financial toolkit</small></span>
      </a>
      <nav className="navigation" aria-label="Calculators">
        <span className="navigation-label">Calculators</span>
        {order.map((type) => {
          const Icon = icons[type];
          return (
            <a key={type} href={`#tool=${type}`} aria-current={active === type ? 'page' : undefined}>
              <Icon size={18} aria-hidden="true" /><span>{calculators[type].label}</span><ChevronRight className="nav-chevron" size={15} aria-hidden="true" />
            </a>
          );
        })}
      </nav>
      <div className="sidebar-note"><ShieldCheck size={17} /><span>Calculations run in your browser.</span></div>
    </aside>
  );
}

function ShareButton({ type, inputs, currency }) {
  const [copiedLink, setCopiedLink] = useState('');
  const [manualLink, setManualLink] = useState('');
  const dialog = useRef(null);
  const link = scenarioUrl(window.location, type, inputs, currency);
  const copied = copiedLink === link;

  async function share() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(link);
    } catch {
      setManualLink(link);
      dialog.current.showModal();
    }
  }

  return (
    <>
      <button type="button" className="outlined-button share-button" onClick={share}>
        {copied ? <CircleCheck size={16} /> : <Link2 size={16} />}
        <span>{copied ? 'Link copied' : 'Share'}</span>
      </button>
      <span className="sr-only" role="status">{copied ? 'Scenario link copied to the clipboard.' : ''}</span>
      <dialog ref={dialog} className="share-dialog" aria-labelledby="share-title">
        <div>
          <h2 id="share-title">Share your scenario</h2>
          <form method="dialog"><button className="icon-button" aria-label="Close share dialog"><X size={18} /></button></form>
        </div>
        <label htmlFor="scenario-link">Copy this link to share the current inputs.</label>
        <input id="scenario-link" readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />
      </dialog>
    </>
  );
}

function App() {
  const [saved, setSaved] = useLocalStorage('money2bank.scenarios.v1', {});
  const [preferredCurrency, setPreferredCurrency] = useLocalStorage('money2bank.currency', 'USD');
  const [isDark, setDark] = useLocalStorage('darkMode', false);
  const [location, setLocation] = useState(readLocation);
  const [sharedDraft, setSharedDraft] = useState(null);
  const [resetCount, setResetCount] = useState(0);
  const { type, scenario } = location;
  const config = calculators[type];
  const Icon = icons[type];
  const dark = isDark === true;

  useEffect(() => {
    function onHashChange() {
      setLocation(readLocation());
      setSharedDraft(null);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const currency = normalizeCurrency(sharedDraft?.currency ?? scenario?.currency ?? preferredCurrency);
  const inputs = normalizeInputs(type, sharedDraft?.data ?? scenario?.data ?? saved?.[type]);
  const result = config.calculate(inputs);

  function saveInputs(next) {
    if (scenario) setSharedDraft((previous) => ({ ...previous, data: next }));
    else setSaved((previous) => ({ ...previous, [type]: next }));
  }

  function update(key, value) {
    saveInputs(normalizeInputs(type, { ...inputs, [key]: value }));
  }

  function changeCurrency(nextCurrency) {
    if (scenario) setSharedDraft((previous) => ({ ...previous, currency: nextCurrency }));
    else setPreferredCurrency(nextCurrency);
  }

  function reset() {
    saveInputs(config.defaults);
    setResetCount((count) => count + 1);
  }

  return (
    <div className="app-shell" data-theme={dark ? 'dark' : 'light'}>
      <a href="#main-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        const main = document.getElementById('main-content');
        main.focus();
        main.scrollIntoView();
      }}>Skip to calculator</a>
      <Sidebar active={type} />
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumbs"><span>Calculators</span><ChevronRight size={14} /><strong>{config.label}</strong></div>
          <div className="topbar-actions">
            <label className="currency-picker">
              <span>Currency</span>
              <select aria-label="Currency" value={currency} onChange={(event) => changeCurrency(event.target.value)}>
                {Object.entries(currencies).map(([code, { name }]) => (
                  <option key={code} value={code} aria-label={`${code} – ${name}`}>{code}</option>
                ))}
              </select>
            </label>
            <button type="button" className="icon-button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setDark(!dark)}>
              {dark ? <Sun size={18} /> : <Moon size={17} />}
            </button>
            <ShareButton key={type} type={type} inputs={inputs} currency={currency} />
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          <div className="page-heading">
            <span className="page-icon"><Icon size={26} strokeWidth={1.8} /></span>
            <div>
              <h1>{config.label} calculator</h1>
              <p>{config.description}</p>
            </div>
          </div>
          {scenario && <p className="shared-message">Shared scenario · Edits here stay separate from your saved inputs.</p>}
          <CalculatorResults type={type} inputs={inputs} result={result} dark={dark} currency={currency} assumptions={config.assumptions}>
            <CalculatorInputs key={`${type}-${resetCount}-${scenario?.type ?? ''}`} config={config} inputs={inputs} currency={currency} update={update} reset={reset} />
          </CalculatorResults>
          <CalculatorSchedule key={type} type={type} rows={result.schedule} currency={currency} />
          <footer className="footer">
            <span>Money2Bank</span>
            <a href={type === 'mortgage' || type === 'loan'
              ? 'https://www.consumerfinance.gov/ask-cfpb/how-do-mortgage-lenders-calculate-monthly-payments-en-1965/'
              : 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator'}
              target="_blank" rel="noreferrer">
              {type === 'mortgage' || type === 'loan' ? 'About fixed-rate payments' : 'About compound interest'} <ArrowUpRight size={14} />
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default App;
