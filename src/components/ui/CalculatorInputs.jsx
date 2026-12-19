import { useId, useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { fieldMax } from '../../utils/calculators.js';
import { GlassButton, GlassFinish, GlassSurface } from './GlassSurface.jsx';
import CalculatorSlider from './CalculatorSlider.jsx';
import PaymentFrequency from './PaymentFrequency.jsx';
import { formatMoney, formatNumber, formatRate, stripDollarPrefix } from '../../utils/formatters.js';

function MoneyEntry({ field, value, max, onChange }) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const [showError, setShowError] = useState(false);
  const isDownPayment = field.key === 'downPayment';
  const percent = isDownPayment ? 100 * value / max : null;

  function applyAmount(amount) {
    setDraft(null);
    setShowError(false);
    if (amount !== value) onChange(amount);
  }

  function readAmount(text) {
    const trimmed = stripDollarPrefix(text);
    const amount = Number(trimmed.replaceAll(',', ''));
    // Comma groups can shift while the user edits a formatted amount.
    if (!/^\d+(?:,\d+)*(?:\.\d{0,2})?$/.test(trimmed) || !Number.isFinite(amount)) {
      return { error: 'Enter a dollar amount with up to two decimal places.' };
    }
    if (amount < field.min) return { error: 'Enter a home price greater than zero.' };
    if (amount > max) {
      return { error: isDownPayment ? 'Down payment must be at or below the home price.' : `Enter ${formatMoney(max, true)} or less.` };
    }
    return { amount };
  }

  const entry = draft === null ? null : readAmount(draft);
  const error = showError && entry?.error;

  function editAmount(text) {
    setDraft(text);
    if (isDownPayment) {
      const { amount } = readAmount(text);
      if (amount !== undefined && amount !== value) onChange(amount);
    }
  }

  return (
    <div className="money-entry">
      <div className="field-top">
        <label htmlFor={id}>{field.label}</label>
        {isDownPayment && <span className="down-payment-percent">{formatNumber(percent)}% of home price</span>}
      </div>
      <span className="numeric-box glass-control" data-liquid-control=""><GlassFinish />
        <span aria-hidden="true">$</span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          value={draft ?? formatNumber(value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || !isDownPayment ? `${id}-hint` : undefined}
          onChange={(event) => editAmount(event.target.value)}
          onBlur={() => {
            if (!entry) return;
            if (entry.error) setShowError(true);
            else applyAmount(entry.amount);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              setDraft(null);
              setShowError(false);
            }
          }}
        />
      </span>
      {error
        ? <p id={`${id}-hint`} className="money-error" role="alert">{error} The estimate uses the last valid amount.</p>
        : !isDownPayment && <p id={`${id}-hint`} className="money-hint">Type or paste the price, then press Enter or leave the field to update.</p>}
      {isDownPayment && (
        <div className="down-payment-presets" role="group" aria-label="Set down payment as a percentage of the home price">
          {[5, 10, 20].map((preset) => {
            const amount = Number((max * preset / 100).toFixed(2));
            return (
              <GlassButton
                key={preset}
                type="button"
                className="outlined-button"
                aria-label={`${preset}% down payment`}
                aria-pressed={formatNumber(percent) === String(preset)}
                onClick={() => applyAmount(amount)}
              >{preset}%</GlassButton>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NumericField({ field, value, max, onChange, dark }) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const [showError, setShowError] = useState(false);
  const { label, min, step, unit, sliderMax } = field;
  const rangeLimit = (amount) => Math.min(max, Math.max(sliderMax, Math.ceil(amount)));
  // Keep an expanded range steady while the slider is being adjusted.
  const [expandedMax, setExpandedMax] = useState(() => sliderMax === undefined ? null : rangeLimit(value));
  const upper = expandedMax === null ? max : Math.max(expandedMax, rangeLimit(value));
  const displayValue = unit === '%' ? formatRate : formatNumber;
  const boundLabel = (amount) => unit === '$' ? formatMoney(amount, !Number.isInteger(amount)) : `${displayValue(amount)}${unit === '%' ? '%' : ''}`;
  const sliderValueLabel = (amount) => unit === 'mo' ? `${amount} ${amount === 1 ? 'month' : 'months'}` : boundLabel(amount);

  function readNumber(text) {
    const cleaned = (unit === '$' ? stripDollarPrefix(text) : text.trim()).replaceAll(',', '');
    const number = Number(cleaned);
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned) || !Number.isFinite(number)) {
      return { error: 'Enter a number.' };
    }
    if (number < min) return { error: `Enter ${boundLabel(min)} or more.` };
    if (number > max) return { error: `Enter ${boundLabel(max)} or less.` };
    return { number };
  }

  const error = showError && draft !== null && readNumber(draft).error;

  function applyDraft(text, finalize = false) {
    const { error: message, number } = readNumber(text);
    setDraft(finalize && !message ? null : text);
    if (finalize) setShowError(Boolean(message));
    if (message) return;
    if (finalize && sliderMax !== undefined) setExpandedMax(rangeLimit(number));
    onChange(number);
  }

  return (
    <div className="number-field">
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
        <span className="numeric-box glass-control" data-liquid-control=""><GlassFinish />
          {unit === '$' && <span aria-hidden="true">$</span>}
          <input
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : unit === '%' || unit === '$' ? 'decimal' : 'numeric'}
            value={draft ?? displayValue(value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-hint` : undefined}
            onChange={(event) => applyDraft(event.target.value)}
            onBlur={() => { if (draft !== null) applyDraft(draft, true); }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                setDraft(null);
                setShowError(false);
              }
            }}
          />
          {unit && unit !== '$' && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
      {error && <p id={`${id}-hint`} className="money-error" role="alert">{error} The estimate uses the last valid value.</p>}
      <CalculatorSlider
        label={`Adjust ${label.toLowerCase()}`}
        formatValue={sliderValueLabel}
        min={min}
        max={upper}
        step={step}
        value={value}
        dark={dark}
        onChange={(amount) => {
          setDraft(null);
          setShowError(false);
          onChange(amount);
        }}
      />
      <div className="range-bounds" aria-hidden="true">
        <span>{boundLabel(min)}</span><span>{boundLabel(upper)}</span>
      </div>
    </div>
  );
}

export default function CalculatorInputs({ config, inputs, update, reset, dark }) {
  function field(definition) {
    const Field = definition.step === undefined ? MoneyEntry : NumericField;
    return (
      <Field
        key={definition.key}
        field={definition}
        value={inputs[definition.key]}
        max={fieldMax(definition, inputs)}
        dark={dark}
        onChange={(value) => update(definition.key, value)}
      />
    );
  }

  return (
    <GlassSurface className="card inputs" aria-labelledby="input-title">
      <div className="input-heading">
        <div>
          <h2 id="input-title">{config.inputTitle}</h2>
          <p>{config.inputDescription}</p>
        </div>
        <GlassButton onClick={reset} className="text-button reset-button"><RotateCcw size={14} /> Reset</GlassButton>
      </div>
      <div className="fields">{config.fields.map(field)}</div>
      {config.choice && (
        <label className="rate-choice">
          <span>{config.choice.label}</span>
          <span className="glass-control rate-select" data-liquid-control="">
            <GlassFinish />
            <select value={inputs[config.choice.key]} onChange={(event) => update(config.choice.key, event.target.value)}>
              {config.choice.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </span>
        </label>
      )}
      {config.extraFields && (
        <>
          <PaymentFrequency value={inputs.paymentFrequency} onChange={(value) => update('paymentFrequency', value)} />
          <details className="advanced">
            <summary className="glass-control" data-liquid-control=""><GlassFinish interactive /><SlidersHorizontal size={16} /> Extra payment options <ChevronDown size={16} className="disclosure-icon" /></summary>
            <div className="advanced-fields">
              {config.extraFields.filter(({ key }) => key !== 'oneTimePaymentYear' || inputs.oneTimePayment > 0).map(field)}
            </div>
          </details>
        </>
      )}
    </GlassSurface>
  );
}
