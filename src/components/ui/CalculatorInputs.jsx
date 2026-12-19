import { useId, useState } from 'react';
import { ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { fieldMax } from '../../utils/calculators.js';
import { formatNumber } from '../../utils/formatters.js';

function NumericField({ field, value, max, onChange }) {
  const id = useId();
  const [draft, setDraft] = useState(null);
  const { label, min, step, unit } = field;
  const progress = max > min ? 100 * (value - min) / (max - min) : 0;
  const boundLabel = (amount) => unit === '$' ? `$${formatNumber(amount)}` : `${formatNumber(amount)}${unit === '%' ? '%' : ''}`;

  function applyDraft(text, finalize = false) {
    setDraft(finalize ? null : text);
    const cleaned = text.trim().replaceAll(',', '').replace(/^\$/, '');
    const number = Number(cleaned);
    if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(cleaned) || !Number.isFinite(number)) return;
    if (finalize || (number >= min && number <= max)) onChange(number);
  }

  return (
    <div className="number-field">
      <div className="field-top">
        <label htmlFor={id}>{label}</label>
        <span className="numeric-box">
          {unit === '$' && <span aria-hidden="true">$</span>}
          <input
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : unit === '%' || unit === '$' ? 'decimal' : 'numeric'}
            value={draft ?? formatNumber(value)}
            onChange={(event) => applyDraft(event.target.value)}
            onBlur={() => { if (draft !== null) applyDraft(draft, true); }}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
          />
          {unit && unit !== '$' && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
      <input
        className="range"
        aria-label={`Adjust ${label.toLowerCase()}`}
        aria-valuetext={boundLabel(value)}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={max <= min}
        style={{ '--progress': `${progress}%` }}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
      <div className="range-bounds" aria-hidden="true">
        <span>{boundLabel(min)}</span><span>{boundLabel(max)}</span>
      </div>
    </div>
  );
}

export default function CalculatorInputs({ config, inputs, update, reset }) {
  const field = (definition) => (
    <NumericField
      key={definition.key}
      field={definition}
      value={inputs[definition.key]}
      max={fieldMax(definition, inputs)}
      onChange={(value) => update(definition.key, value)}
    />
  );

  return (
    <section className="card inputs" aria-labelledby="input-title">
      <div className="input-heading">
        <div>
          <h2 id="input-title">{config.inputTitle}</h2>
          <p>{config.inputDescription}</p>
        </div>
        <button type="button" onClick={reset} className="text-button reset-button"><RotateCcw size={14} /> Reset</button>
      </div>
      <div className="fields">{config.fields.map(field)}</div>
      {config.extraFields && (
        <>
          <fieldset className="frequency">
            <legend>Payment frequency</legend>
            <div className="segmented">
              {[
                ['monthly', 'Monthly'],
                ['biweekly', 'Biweekly'],
              ].map(([value, label]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="frequency"
                    value={value}
                    checked={inputs.paymentFrequency === value}
                    onChange={() => update('paymentFrequency', value)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <details className="advanced">
            <summary><SlidersHorizontal size={16} /> Extra payment options <ChevronDown size={16} className="disclosure-icon" /></summary>
            <div className="advanced-fields">
              {config.extraFields.filter(({ key }) => key !== 'oneTimePaymentYear' || inputs.oneTimePayment > 0).map(field)}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
