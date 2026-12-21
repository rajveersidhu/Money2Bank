import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight, ChartNoAxesCombined, ChevronRight, CircleCheck, House,
  Landmark, Link2, Moon, PiggyBank, ShieldCheck, Sun, X,
} from 'lucide-react';
import { GlassButton, GlassFinish, GlassSurface } from './components/ui/GlassSurface.jsx';
import CalculatorInputs from './components/ui/CalculatorInputs.jsx';
import CalculatorResults from './components/CalculatorResults.jsx';
import MortgageComparison from './components/MortgageComparison.jsx';
import CalculatorSchedule from './components/CalculatorSchedule.jsx';
import { useBrowserStorage } from './hooks/useBrowserStorage.js';
import { useSavedScenarios } from './hooks/useSavedScenarios.js';
import { calculators, isCalculator, normalizeInputs, parseScenario, scenarioUrl } from './utils/calculators.js';

const icons = { mortgage: House, loan: Landmark, investment: ChartNoAxesCombined, savings: PiggyBank };
const order = ['mortgage', 'investment', 'loan', 'savings'];
const termAdjustmentFields = {
  mortgage: { rate: 'interestRate', term: 'loanTerm', preference: 'requestedLoanTerm' },
  investment: { rate: 'returnRate', term: 'years', preference: 'requestedYears' },
};
const restorationDismissals = {
  restoredTerm: 'dismissedTerm',
  restoredPaymentYear: 'dismissedPaymentYear',
};

function getAdjustments(inputs, fields) {
  const requestedTerm = inputs[fields?.preference];
  const effectiveTerm = inputs[fields?.term];
  return {
    shortenedTerm: requestedTerm > effectiveTerm ? { from: requestedTerm, to: effectiveTerm } : undefined,
    movedPaymentYear: inputs.oneTimePayment > 0 && inputs.requestedOneTimePaymentYear > inputs.oneTimePaymentYear
      ? { from: inputs.requestedOneTimePaymentYear, to: inputs.oneTimePaymentYear }
      : undefined,
  };
}

function matchesAdjustment(adjustment, dismissal) {
  return adjustment && adjustment.from === dismissal?.from && adjustment.to === dismissal.to;
}

function getRestorations(inputs, fields, restoration) {
  const term = inputs[fields?.term];
  return {
    restoredTerm: term !== undefined && inputs[fields?.preference] === undefined && restoration?.term === term
      ? term : undefined,
    restoredPaymentYear: inputs.oneTimePayment > 0 && inputs.requestedOneTimePaymentYear === undefined &&
      restoration?.paymentYear === inputs.oneTimePaymentYear ? restoration.paymentYear : undefined,
  };
}

function updateMortgageRestoration(key, inputs, normalized, restoration) {
  const restoredTerm = normalized.loanTerm === inputs.requestedLoanTerm;
  const restoredPaymentYear = normalized.oneTimePayment > 0 &&
    normalized.oneTimePaymentYear > inputs.oneTimePaymentYear &&
    normalized.oneTimePaymentYear === inputs.requestedOneTimePaymentYear;
  const term = key === 'loanTerm' ? undefined : restoredTerm ? normalized.loanTerm : restoration?.term;
  const paymentYear = key === 'oneTimePaymentYear' ? undefined
    : restoredPaymentYear ? normalized.oneTimePaymentYear : restoration?.paymentYear;
  if (term === undefined && paymentYear === undefined) return undefined;
  return {
    term,
    paymentYear,
    dismissedTerm: term !== undefined && !restoredTerm ? restoration?.dismissedTerm ?? restoration?.dismissed : undefined,
    dismissedPaymentYear: paymentYear !== undefined && !restoredPaymentYear
      ? restoration?.dismissedPaymentYear ?? restoration?.dismissed : undefined,
  };
}

function readLocation() {
  const tool = new URLSearchParams(window.location.hash.slice(1)).get('tool');
  const scenario = parseScenario(window.location);
  const type = scenario?.type ?? (isCalculator(tool) ? tool : 'mortgage');
  const sessionKey = scenario ? window.location.href : type;
  const sharedLink = scenario ? scenarioUrl(window.location, type, scenario.data) : null;
  return { type, scenario, sessionKey, sharedLink };
}

const Sidebar = memo(function Sidebar({ active, navigate }) {
  return (
    <GlassSurface as="aside" className="sidebar">
      <a className="brand" href="#tool=mortgage" aria-label="Money2Bank home" onClick={navigate}>
        <span className="brand-icon glass-control"><GlassFinish interactive /><Landmark size={21} strokeWidth={2} /></span>
        <span>Money<span className="brand-accent">2</span>Bank<small>Financial toolkit</small></span>
      </a>
      <nav className="navigation" aria-label="Calculators">
        <span className="navigation-label">Calculators</span>
        {order.map((type) => {
          const Icon = icons[type];
          return (
            <a key={type} href={`#tool=${type}`} className="glass-control" onClick={navigate} aria-current={active === type ? 'page' : undefined}>
              <GlassFinish interactive />
              <Icon size={18} aria-hidden="true" /><span>{calculators[type].label}</span><ChevronRight className="nav-chevron" size={15} aria-hidden="true" />
            </a>
          );
        })}
      </nav>
      <div className="sidebar-note"><ShieldCheck size={17} /><span>Calculations run in your browser.</span></div>
    </GlassSurface>
  );
});

function ShareButton({ type, inputs }) {
  const [copiedLink, setCopiedLink] = useState('');
  const [manualLink, setManualLink] = useState('');
  const dialog = useRef(null);
  const link = scenarioUrl(window.location, type, inputs);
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
      <GlassButton className="outlined-button share-button" onClick={share}>
        {copied ? <CircleCheck size={16} /> : <Link2 size={16} />}
        <span>{copied ? 'Link copied' : 'Share'}</span>
      </GlassButton>
      <span className="sr-only" role="status">{copied ? 'Scenario link copied to the clipboard.' : ''}</span>
      <GlassSurface as="dialog" ref={dialog} className="share-dialog" aria-labelledby="share-title">
        <div>
          <h2 id="share-title">Share your scenario</h2>
          <form method="dialog"><GlassButton type="submit" className="icon-button" aria-label="Close share dialog"><X size={18} /></GlassButton></form>
        </div>
        <label htmlFor="scenario-link">Copy this link to share the current inputs.</label>
        <span className="glass-control share-link-field">
          <GlassFinish />
          <input id="scenario-link" readOnly value={manualLink} onFocus={(event) => event.currentTarget.select()} />
        </span>
      </GlassSurface>
    </>
  );
}

function App() {
  const [isDark, setDark] = useBrowserStorage('localStorage', 'darkMode', false);
  const [location, setLocation] = useState(readLocation);
  const [calculatorSessions, setCalculatorSessions] = useBrowserStorage('sessionStorage', 'money2bank.calculatorSessions.v1', {});
  const { type, scenario, sessionKey, sharedLink } = location;
  const [saved, saveScenario, resetScenario] = useSavedScenarios(type, sharedLink);
  const config = calculators[type];
  const adjustmentFields = termAdjustmentFields[type];
  const Icon = icons[type];
  const dark = isDark === true;
  const previousType = useRef(type);

  useEffect(() => {
    function onHashChange() {
      setLocation(readLocation());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hash = event.currentTarget.hash;
    if (window.location.hash === hash) return;
    window.history.pushState(null, '', hash);
    setLocation(readLocation());
  }, []);

  useLayoutEffect(() => {
    if (previousType.current !== type) window.scrollTo({ top: 0, behavior: 'instant' });
    previousType.current = type;
  }, [type]);

  const resetId = saved?.resetId;
  const session = calculatorSessions[sessionKey]?.resetId === resetId ? calculatorSessions[sessionKey] : undefined;
  const legacySharedInputs = scenario && saved?.histories === undefined && (!adjustmentFields || saved === undefined)
    ? session?.sharedInputs : undefined;
  const rawInputs = legacySharedInputs ?? saved ?? scenario?.data;
  const inputs = useMemo(() => normalizeInputs(type, rawInputs), [type, rawInputs]);
  const restoration = legacySharedInputs ? session?.restoration : rawInputs?.restoration;
  const dismissed = rawInputs?.dismissedAdjustments;

  useEffect(() => {
    if (saved?.histories === undefined && (legacySharedInputs || session?.histories)) {
      saveScenario((current) => {
        if (current?.histories !== undefined) return current;
        const legacy = legacySharedInputs && { ...legacySharedInputs, restoration: session?.restoration };
        return { ...rawInputs, ...current, ...legacy, histories: session?.histories ?? {} };
      });
    }
  }, [legacySharedInputs, rawInputs, saved, session, saveScenario]);

  const adjustments = getAdjustments(inputs, adjustmentFields);
  const restorations = getRestorations(inputs, adjustmentFields, restoration);
  const { restoredTerm, restoredPaymentYear } = restorations;
  const shortenedTermDismissed = matchesAdjustment(adjustments.shortenedTerm, dismissed?.shortenedTerm);
  const movedPaymentYearDismissed = matchesAdjustment(adjustments.movedPaymentYear, dismissed?.movedPaymentYear);
  // Use the previous combined dismissal as the default for each message.
  const restoredTermDismissed = restoredTerm !== undefined &&
    (restoration?.dismissedTerm ?? restoration?.dismissed) === true;
  const restoredPaymentYearDismissed = restoredPaymentYear !== undefined &&
    (restoration?.dismissedPaymentYear ?? restoration?.dismissed) === true;
  const termNotice = {
    shortenedTerm: shortenedTermDismissed ? undefined : adjustments.shortenedTerm,
    movedPaymentYear: movedPaymentYearDismissed ? undefined : adjustments.movedPaymentYear,
    restoredTerm: restoredTermDismissed ? undefined : restoredTerm,
    restoredPaymentYear: restoredPaymentYearDismissed ? undefined : restoredPaymentYear,
    dismissed: {
      shortenedTerm: shortenedTermDismissed,
      movedPaymentYear: movedPaymentYearDismissed,
      restoredTerm: restoredTermDismissed,
      restoredPaymentYear: restoredPaymentYearDismissed,
    },
  };
  const result = useMemo(() => config.calculate(inputs), [config, inputs]);
  const snapshot = useMemo(() => ({ sessionKey, inputs, result }), [sessionKey, inputs, result]);
  const deferred = useDeferredValue(snapshot);
  // Keep the main estimate current and never show another calculator's details.
  const details = deferred.sessionKey === sessionKey ? deferred : snapshot;

  function saveInputs(edit, immediate) {
    saveScenario((stored) => {
      const current = stored === undefined ? rawInputs : stored ?? scenario?.data;
      const next = edit(current);
      return next === current ? stored : next;
    }, immediate);
  }

  function setNoticeDismissed(kind, hide) {
    saveInputs((current) => {
      const currentInputs = normalizeInputs(type, current);
      const restorationKey = restorationDismissals[kind];
      if (restorationKey) {
        const currentRestoration = current?.restoration;
        const active = getRestorations(currentInputs, adjustmentFields, currentRestoration)[kind];
        if (active === undefined || active !== restorations[kind]) return current;
        return { ...current, restoration: { ...currentRestoration, [restorationKey]: hide } };
      }
      const active = getAdjustments(currentInputs, adjustmentFields)[kind];
      if (!matchesAdjustment(active, adjustments[kind])) return current;
      const nextDismissed = { ...current?.dismissedAdjustments };
      if (hide) nextDismissed[kind] = active;
      else delete nextDismissed[kind];
      return { ...current, dismissedAdjustments: nextDismissed };
    });
  }

  function update(key, value, previousDownPayment, editHistory, immediate) {
    saveInputs((current) => {
      const inputs = normalizeInputs(type, current);
      let histories = current?.histories;
      if (editHistory) {
        const history = histories?.[key] ?? { undo: [], redo: [] };
        const nextHistory = editHistory(history, inputs[key], key === 'homePrice' ? inputs.downPayment : undefined);
        if (nextHistory === undefined) return current;
        if (nextHistory !== history) histories = { ...histories, [key]: nextHistory };
      }
      if (value === undefined) return histories === current?.histories ? current : { ...current, ...inputs, histories };
      const next = { ...inputs, [key]: value };
      // Recover the down payment changed by a price edit without replacing a later independent edit.
      if (key === 'homePrice' && previousDownPayment !== undefined &&
          inputs.downPayment === Math.min(previousDownPayment, inputs.homePrice)) {
        next.downPayment = previousDownPayment;
      }
      if (inputs[key] === value && next.downPayment === inputs.downPayment) {
        return histories === current?.histories ? current : { ...current, ...inputs, histories };
      }
      if (key === adjustmentFields?.term) delete next[adjustmentFields.preference];
      if (key === 'oneTimePaymentYear') delete next.requestedOneTimePaymentYear;
      const normalized = normalizeInputs(type, next);
      const restoration = current?.restoration;
      const dismissed = current?.dismissedAdjustments;
      let nextRestoration = restoration;
      if (type === 'mortgage') {
        nextRestoration = updateMortgageRestoration(key, inputs, normalized, restoration);
      } else if (adjustmentFields) {
        const { term, preference } = adjustmentFields;
        const restored = key !== term && normalized[term] === inputs[preference];
        if (restored) {
          nextRestoration = { term: normalized[term] };
        } else if (key === term || normalized[preference] !== undefined || normalized[term] !== restoration?.term) {
          nextRestoration = undefined;
        }
      }
      const nextDismissed = dismissed && Object.fromEntries(
        Object.entries(getAdjustments(normalized, adjustmentFields))
          .filter(([kind, adjustment]) => matchesAdjustment(adjustment, dismissed[kind])),
      );
      return { ...normalized, restoration: nextRestoration, dismissedAdjustments: nextDismissed, histories: histories ?? {} };
    }, immediate);
  }

  function reset() {
    setCalculatorSessions((previous) => ({
      ...previous,
      [sessionKey]: {},
    }));
    resetScenario(scenario?.data ?? config.defaults);
  }

  return (
    <div className="app-shell" data-theme={dark ? 'dark' : 'light'}>
      <a href="#main-content" className="skip-link" onClick={(event) => {
        event.preventDefault();
        const main = document.getElementById('main-content');
        main.focus();
        main.scrollIntoView();
      }}>Skip to calculator</a>
      <Sidebar active={type} navigate={navigate} />
      <div className="workspace">
        <GlassSurface as="header" className="topbar">
          <div className="breadcrumbs"><span>Calculators</span><ChevronRight size={14} /><strong>{config.label}</strong></div>
          <div className="topbar-actions">
            <GlassButton className="icon-button" aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setDark(!dark)}>
              {dark ? <Sun size={18} /> : <Moon size={17} />}
            </GlassButton>
            <ShareButton key={type} type={type} inputs={inputs} />
          </div>
        </GlassSurface>
        <main id="main-content" className="main-content" tabIndex={-1}>
          <div className="page-heading" key={`heading-${type}`}>
            <span className="page-icon glass-control"><GlassFinish /><Icon size={26} strokeWidth={1.8} /></span>
            <div>
              <h1>{config.label} calculator</h1>
              <p>{config.description}</p>
            </div>
          </div>
          {scenario && <p className="shared-message">Shared scenario · Edits here stay separate from your saved inputs.</p>}
          <CalculatorResults type={type} inputs={inputs} result={result} details={details} dark={dark} assumptions={config.assumptions}>
            <CalculatorInputs
              key={`${sessionKey}-${resetId ?? ''}`}
              config={config}
              inputs={inputs}
              update={update}
              reset={reset}
              histories={saved?.histories ?? session?.histories}
              rateField={adjustmentFields?.rate}
              termAdjustment={termNotice}
              setNoticeDismissed={setNoticeDismissed}
            />
          </CalculatorResults>
          {type === 'mortgage' && <MortgageComparison inputs={details.inputs} currentResult={details.result} dark={dark} />}
          <CalculatorSchedule key={type} type={type} rows={result.schedule} periodsPerYear={result.periodsPerYear} />
          <GlassSurface as="footer" className="footer">
            <span>Money2Bank</span>
            <a href={type === 'mortgage' || type === 'loan'
              ? 'https://www.consumerfinance.gov/ask-cfpb/how-do-mortgage-lenders-calculate-monthly-payments-en-1965/'
              : 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator'}
              target="_blank" rel="noreferrer">
              {type === 'mortgage' || type === 'loan' ? 'About fixed-rate payments' : 'About compound interest'} <ArrowUpRight size={14} />
            </a>
          </GlassSurface>
        </main>
      </div>
    </div>
  );
}

export default App;
