import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, Redo2, RotateCcw, SlidersHorizontal, Undo2 } from 'lucide-react';
import { fieldMax } from '../../utils/calculators.js';
import { GlassButton, GlassFinish, GlassSurface } from './GlassSurface.jsx';
import CalculatorSlider from './CalculatorSlider.jsx';
import PaymentFrequency from './PaymentFrequency.jsx';
import { formatDollarInput, formatDuration, formatMoney, formatNumber, formatRate, stripDollarPrefix } from '../../utils/formatters.js';

const moneyAmountPattern = /^(?:\d+(?:,\d+)*(?:\.\d{0,2})?|\.\d{1,2})$/;
const moneyDraftPattern = /^(\d+(?:,\d+)*)(\.\d*)?$/;
const unfinishedGrouping = /^([\d,]+)(\.\d*)?$/;
const emptyHistory = { undo: [], redo: [] };

function readDollarAmount(text) {
  const trimmed = stripDollarPrefix(text);
  const amount = Number(trimmed.replaceAll(',', ''));
  return moneyAmountPattern.test(trimmed) && Number.isFinite(amount) ? amount : null;
}

function paddingToRemove(input, inputType, previousText) {
  const text = input.value;
  const padding = previousText.length - 1;
  if (inputType?.startsWith('insert') && text.length === previousText.length + 1) {
    // A second cent digit can be typed on either side of the automatic zero.
    if (input.selectionStart === padding + 1 && text.slice(0, padding) === previousText.slice(0, padding) &&
        /^\d0$/.test(text.slice(padding))) return text.length - 1;
    if (input.selectionStart === text.length && text.startsWith(previousText) && /\d$/.test(text)) return padding;
  }
  if (inputType?.startsWith('delete') && text === previousText.slice(0, -2) + '0' &&
      input.selectionStart === text.length - 1) return text.length - 1;
  return -1;
}

function formatMoneyEdit(input, inputType, previousText, wasPadded) {
  const deleting = inputType?.startsWith('delete');
  const removed = wasPadded ? paddingToRemove(input, inputType, previousText) : -1;
  const text = removed < 0 ? input.value : input.value.slice(0, removed) + input.value.slice(removed + 1);
  const amountText = stripDollarPrefix(text);
  const leadingZero = /^\.\d/.test(amountText) ? 1 : 0;
  const pattern = deleting ? unfinishedGrouping : moneyDraftPattern;
  const parts = (leadingZero ? `0${amountText}` : amountText).match(pattern);
  if (!parts) return { text };

  const [, whole, fraction = ''] = parts;
  const previousFraction = previousText.match(/\.\d*$/)?.[0] ?? '';
  const deletedCents = deleting && fraction !== previousFraction;
  // Deleting a synthetic zero also clears the cent digit it belongs to.
  const deletedPadding = wasPadded && (inputType === 'deleteContentBackward' || inputType === 'deleteContentForward') &&
    text === previousText.slice(0, -1);
  const dropDecimals = deletedPadding || fraction === '.00' || (deletedCents && /^\.0*$/.test(fraction));
  const paddedFraction = !deleting && /^\.[1-9]$/.test(fraction);
  const padded = paddedFraction || (wasPadded && removed < 0 && fraction === previousFraction);
  const decimals = dropDecimals ? '' : paddedFraction ? fraction + '0' : fraction;
  const grouped = whole.replaceAll(',', '').replace(/\B(?=(\d{3})+(?!\d))/g, ',') + decimals;
  if (grouped === input.value) return { text: grouped, padded };

  const offset = text.trimEnd().length - amountText.length;
  function moveCaret(position) {
    const adjusted = removed >= 0 && position > removed ? position - 1 : position;
    const localPosition = Math.max(adjusted - offset, 0);
    let remaining = amountText.slice(0, localPosition).replaceAll(',', '').length + leadingZero;
    let index = 0;
    while (remaining > 0 && index < grouped.length) {
      if (grouped[index] !== ',') remaining--;
      index++;
    }
    // Delete can move past a separator that formatting just put back.
    const skipComma = inputType === 'deleteContentForward' && grouped === previousText;
    if (grouped[index] === ',' && (amountText[localPosition - 1] === ',' || skipComma)) index++;
    return index;
  }

  return {
    text: grouped,
    padded,
    selection: [moveCaret(input.selectionStart), moveCaret(input.selectionEnd), input.selectionDirection],
  };
}

function moneySnapshot(input, padded, value, downPayment) {
  return {
    text: input.value,
    padded,
    value,
    downPayment,
    selection: [input.selectionStart, input.selectionEnd, input.selectionDirection],
  };
}

function rebaseMoneySnapshot(snapshot, value, downPayment) {
  if (snapshot.value === value && snapshot.downPayment === downPayment) return snapshot;
  return { ...snapshot, text: formatDollarInput(value), padded: false, value, downPayment };
}

function useFieldDraft(formattedValue, groupMoney, value, onChange, history, setHistory, downPayment, deferCommit = false) {
  const inputRef = useRef(null);
  const [localDraft, setLocalDraft] = useState(null);
  const [draftHistory, setDraftHistory] = useState(emptyHistory);
  const beforeEdit = useRef(null);
  const focusStart = useRef(null);
  const { undo, redo } = history;
  const hasDraftHistory = draftHistory.undo.length > 0 || draftHistory.redo.length > 0;
  const keepPendingPrice = deferCommit && hasDraftHistory && readDollarAmount(localDraft?.text ?? '') > 0;
  const staleDraft = groupMoney && localDraft !== null && localDraft.expectedValue !== value && !keepPendingPrice;
  if (staleDraft) {
    setLocalDraft(null);
    if (hasDraftHistory) setDraftHistory(emptyHistory);
  }
  const draft = staleDraft ? null : localDraft;
  const displayedValue = draft?.text ?? formattedValue;
  const padded = draft?.padded;

  function setDraft(next, expectedValue = value) {
    setLocalDraft(next && { ...next, expectedValue });
  }

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (draft?.selection && document.activeElement === input) input.setSelectionRange(...draft.selection);
  }, [draft]);

  useLayoutEffect(() => {
    if (!groupMoney) return;
    const input = inputRef.current;
    // Capture the original selection before the browser inserts or deletes text.
    function recordBeforeEdit(event) {
      if (event.isComposing || event.inputType?.startsWith('history')) {
        beforeEdit.current = null;
        return;
      }
      beforeEdit.current = moneySnapshot(input, padded, value, downPayment);
      if (draft === null && focusStart.current?.value !== value) {
        focusStart.current = { value, history, selection: beforeEdit.current.selection };
      }
    }
    input.addEventListener('beforeinput', recordBeforeEdit);
    return () => input.removeEventListener('beforeinput', recordBeforeEdit);
  }, [groupMoney, padded, value, downPayment, draft, history]);

  function readEdit(event) {
    const input = event.currentTarget;
    const previous = beforeEdit.current;
    beforeEdit.current = null;
    if (!groupMoney || event.nativeEvent.isComposing) return { draft: { text: input.value } };

    const next = formatMoneyEdit(input, event.nativeEvent.inputType, displayedValue, padded);
    if (displayedValue === next.text && Boolean(padded) === Boolean(next.padded)) return { draft: next };
    if (deferCommit) {
      setDraftHistory((current) => ({
        undo: previous ? [...current.undo.slice(-99), previous] : current.undo,
        redo: [],
      }));
      return { draft: next };
    }
    return {
      draft: next,
      editHistory: (current, amount, payment) => {
        if (!previous) return current.redo.length ? { undo: current.undo, redo: [] } : current;
        return { undo: [...current.undo.slice(-99), rebaseMoneySnapshot(previous, amount, payment)], redo: [] };
      },
    };
  }

  function commitDraftHistory(amount) {
    if (!hasDraftHistory) return undefined;
    setDraftHistory(emptyHistory);
    return (current, savedAmount, payment) => {
      const first = draftHistory.undo[0];
      if (first && (first.value !== savedAmount || first.downPayment !== payment)) {
        // Another tab committed first. Undo should return to that price before older edits.
        if (amount === savedAmount) return current;
        return { undo: [...current.undo.slice(-99), rebaseMoneySnapshot(first, savedAmount, payment)], redo: [] };
      }
      if (!first && draftHistory.redo.at(-1)?.value !== savedAmount) return current;
      return { undo: [...current.undo, ...draftHistory.undo].slice(-100), redo: draftHistory.redo };
    };
  }

  function restoreHistory(isRedo) {
    beforeEdit.current = null;
    const local = (isRedo ? draftHistory.redo : draftHistory.undo).at(-1);
    const snapshot = local ?? (isRedo && hasDraftHistory ? undefined : (isRedo ? redo : undo).at(-1));
    if (!snapshot) return;

    const input = inputRef.current;
    const current = moneySnapshot(input, padded, value, downPayment);
    if (local) {
      setDraftHistory(isRedo
        ? { undo: [...draftHistory.undo, current], redo: draftHistory.redo.slice(0, -1) }
        : { undo: draftHistory.undo.slice(0, -1), redo: [...draftHistory.redo, current] });
      setDraft(snapshot);
      input.focus({ preventScroll: true });
      return;
    }
    if (hasDraftHistory) setDraftHistory(emptyHistory);
    const serializedSnapshot = JSON.stringify(snapshot);
    onChange(snapshot.value, snapshot.downPayment, (latest) => {
      const active = (isRedo ? latest.redo : latest.undo).at(-1);
      if (JSON.stringify(active) !== serializedSnapshot) return undefined;
      return isRedo
        ? { undo: [...latest.undo, current], redo: latest.redo.slice(0, -1) }
        : { undo: latest.undo.slice(0, -1), redo: [...latest.redo, current] };
    }, true);
    setDraft(snapshot, snapshot.value);
    input.focus({ preventScroll: true });
  }

  function restoreEdit(event) {
    if (!groupMoney || (!event.metaKey && !event.ctrlKey) || event.altKey || event.nativeEvent.isComposing) return;
    const key = event.key.toLowerCase();
    const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey);
    if (key !== 'z' && !isRedo) return;

    event.preventDefault();
    restoreHistory(isRedo);
  }

  function clearHistory() {
    beforeEdit.current = null;
    if (!groupMoney) return undefined;
    return (current) => current.undo.length || current.redo.length ? emptyHistory : current;
  }

  function startEditing(event) {
    focusStart.current = { value, history, selection: moneySnapshot(event.currentTarget, false, value).selection };
  }

  function cancelEditing() {
    const start = focusStart.current;
    beforeEdit.current = null;
    setDraft(null);
    if (hasDraftHistory) {
      setDraftHistory(emptyHistory);
      return;
    }
    if (!start || (groupMoney && !draft)) return;
    if (groupMoney && start.history !== history) {
      const expected = JSON.stringify(history);
      onChange(start.value, undefined, (current) => JSON.stringify(current) === expected ? start.history : undefined);
    } else if (start.value !== value) onChange(start.value);
    // The next render restores the position after the controlled value updates.
    if (groupMoney) setDraft({ text: start.value === value ? formattedValue : formatDollarInput(start.value), selection: start.selection }, start.value);
  }

  return {
    inputRef, draft, setDraft, displayedValue, readEdit, commitDraftHistory, restoreEdit, clearHistory, startEditing, cancelEditing,
    historyActions: {
      canUndo: draftHistory.undo.length > 0 || undo.length > 0,
      canRedo: draftHistory.redo.length > 0 || (!hasDraftHistory && redo.length > 0),
      undoEdit: () => restoreHistory(false), redoEdit: () => restoreHistory(true),
    },
  };
}

function MoneyHistoryButtons({ id, label, actions }) {
  const touchStart = useRef(null);
  const buttons = [
    ['Undo', <Undo2 size={20} aria-hidden="true" />, actions.canUndo, actions.undoEdit],
    ['Redo', <Redo2 size={20} aria-hidden="true" />, actions.canRedo, actions.redoEdit],
  ];

  function startTouch(event) {
    touchStart.current = event.touches.length === 1 ? event.changedTouches[0] : null;
  }

  function finishTouch(event, action) {
    const start = touchStart.current;
    touchStart.current = null;
    const end = event.changedTouches[0];
    if (!start || !end || start.identifier !== end.identifier || event.touches.length ||
        event.currentTarget.disabled || !event.cancelable ||
        Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 10) return;

    // On iOS Safari the later click can blur the input and hide the button.
    event.preventDefault();
    action();
  }

  return (
    <span className="money-history">
      {buttons.map(([name, icon, available, action]) => (
        <button
          key={name}
          type="button"
          className="money-history-button"
          aria-label={`${name} edit to ${label.toLowerCase()}`}
          aria-controls={id}
          disabled={!available}
          onPointerDown={(event) => event.preventDefault()}
          onTouchStart={startTouch}
          onTouchCancel={() => { touchStart.current = null; }}
          onTouchEnd={(event) => finishTouch(event, action)}
          onClick={action}
        >
          {icon}
        </button>
      ))}
    </span>
  );
}

function MoneyEntry({ field, value, max, onChange, history, setHistory, downPayment }) {
  const id = useId();
  const isDownPayment = field.key === 'downPayment';
  const { inputRef, draft, setDraft, displayedValue, readEdit, commitDraftHistory, restoreEdit, clearHistory, historyActions, startEditing, cancelEditing } =
    useFieldDraft(formatDollarInput(value), true, value, onChange, history, setHistory, downPayment, !isDownPayment);
  const [showError, setShowError] = useState(false);
  const [adjustedPrice, setAdjustedPrice] = useState(null);
  const percent = isDownPayment ? 100 * value / max : null;

  function applyAmount(amount, editHistory, immediate = false) {
    setDraft(null);
    setShowError(false);
    if (amount !== value) {
      setAdjustedPrice(downPayment > amount ? amount : null);
      onChange(amount, undefined, editHistory, immediate);
    } else if (editHistory) {
      setHistory(editHistory);
    }
  }

  function readAmount(text) {
    const amount = readDollarAmount(text);
    if (amount === null) {
      return { error: 'Enter a dollar amount with up to two decimal places.' };
    }
    if (amount < field.min) return { error: 'Enter a home price greater than zero.' };
    if (amount > max) {
      return { error: isDownPayment ? 'Down payment must be at or below the home price.' : `Enter ${formatMoney(max, true)} or less.` };
    }
    return { amount };
  }

  const entry = draft === null ? null : readAmount(draft.text);
  const error = entry && (showError || !/^\.?$/.test(stripDollarPrefix(draft.text))) && entry.error;

  function editAmount(event) {
    const { draft: next, editHistory } = readEdit(event);
    setAdjustedPrice(null);
    const { amount } = isDownPayment ? readAmount(next.text) : {};
    setDraft(next, amount ?? value);
    if (amount !== undefined) onChange(amount, undefined, editHistory, Boolean(editHistory));
    else if (editHistory) setHistory(editHistory);
  }

  return (
    <div className="money-entry">
      <div className="field-top">
        <label htmlFor={id}>{field.label}</label>
        {isDownPayment && <span className="down-payment-percent">{formatNumber(percent)}% of home price</span>}
      </div>
      <span className="numeric-box glass-control"><GlassFinish />
        <span aria-hidden="true">$</span>
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          value={displayedValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || !isDownPayment ? `${id}-hint` : undefined}
          onFocus={startEditing}
          onChange={editAmount}
          onBlur={() => {
            if (!entry) return;
            if (entry.error) setShowError(true);
            else applyAmount(entry.amount, commitDraftHistory(entry.amount), !isDownPayment);
          }}
          onKeyDown={(event) => {
            restoreEdit(event);
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') {
              cancelEditing();
              setShowError(false);
            }
          }}
        />
        <MoneyHistoryButtons id={id} label={field.label} actions={historyActions} />
      </span>
      {error
        ? <p id={`${id}-hint`} className="money-error" role="alert">{error} The estimate uses the last valid amount.</p>
        : !isDownPayment && <p id={`${id}-hint`} className="money-hint" role={adjustedPrice === value && downPayment === value ? 'status' : undefined}>
          {adjustedPrice === value && downPayment === value
            ? `Down payment adjusted to ${formatMoney(downPayment, !Number.isInteger(downPayment))} to match the home price.`
            : 'Type or paste the price, then press Enter or leave the field to update.'}
        </p>}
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
                onClick={() => {
                  applyAmount(amount, clearHistory());
                }}
              >{preset}%</GlassButton>
            );
          })}
        </div>
      )}
    </div>
  );
}

function NumericField({ field, value, max, onChange, history, setHistory, termAdjustment, setNoticeDismissed }) {
  const id = useId();
  const { label, min, step, unit, sliderMax } = field;
  const displayValue = unit === '$' ? formatDollarInput : unit === '%' ? formatRate : formatNumber;
  const { inputRef, draft, setDraft, displayedValue, readEdit, restoreEdit, clearHistory, historyActions, startEditing, cancelEditing } =
    useFieldDraft(displayValue(value), unit === '$', value, onChange, history, setHistory);
  const [showError, setShowError] = useState(false);
  const rangeLimit = (amount) => {
    const upper = unit === '$' ? Math.ceil(amount / step) * step : Math.ceil(amount);
    return Math.min(max, Math.max(sliderMax, upper));
  };
  // Keep an expanded range steady while the slider is being adjusted.
  const [expandedMax, setExpandedMax] = useState(() => sliderMax === undefined ? null : rangeLimit(value));
  const upper = expandedMax === null ? max : Math.min(max, Math.max(expandedMax, rangeLimit(value)));
  const boundLabel = (amount) => unit === '$' ? formatMoney(amount, !Number.isInteger(amount)) : `${displayValue(amount)}${unit === '%' ? '%' : ''}`;
  const sliderValueLabel = (amount) => unit === 'mo' ? `${amount} ${amount === 1 ? 'month' : 'months'}` : boundLabel(amount);

  function readNumber(text) {
    const cleaned = text.trim().replaceAll(',', '');
    const number = unit === '$' ? readDollarAmount(text) : Number(cleaned);
    if (unit === '$' && number === null) return { error: 'Enter a dollar amount with up to two decimal places.' };
    if (unit === '%' && (!/^-?(?:\d+\.?\d{0,4}|\.\d{1,4})$/.test(cleaned) || !Number.isFinite(number))) {
      return { error: 'Enter a rate with up to four decimal places.' };
    }
    if (unit !== '$' && unit !== '%' && (!/^\d+$/.test(cleaned) || !Number.isFinite(number))) {
      return { error: 'Enter a whole number.' };
    }
    if (number < min) return { error: `Enter ${boundLabel(min)} or more.` };
    if (number > max) return { error: `Enter ${boundLabel(max)} or less.` };
    return { number };
  }

  const incomplete = draft !== null && /^-?\.?$/.test(draft.text.trim());
  const error = draft !== null && (showError || !incomplete) && readNumber(draft.text).error;
  let hint;
  if (sliderMax !== undefined) {
    if (unit === '$') hint = `Type an amount up to ${formatMoney(max)}.`;
    if (unit === 'yrs' && max > sliderMax) hint = `Type a term up to ${max} years.`;
    if (unit === 'mo' && max > sliderMax) hint = `Type a term up to ${max} months.`;
  }
  const investmentReturn = field.key === 'returnRate';
  const { shortenedTerm, movedPaymentYear, restoredTerm, restoredPaymentYear, dismissed } = termAdjustment ?? {};
  const notices = [
    { kind: 'shortenedTerm', visible: shortenedTerm, name: 'shortened-term notice', shortName: 'term' },
    { kind: 'movedPaymentYear', visible: movedPaymentYear, name: 'moved payment year notice', shortName: 'payment year' },
    {
      kind: 'restoredTerm', visible: restoredTerm !== undefined,
      name: investmentReturn ? 'restoration message' : 'amortization restoration',
      shortName: investmentReturn ? 'restoration' : 'amortization restoration',
    },
    {
      kind: 'restoredPaymentYear', visible: restoredPaymentYear !== undefined,
      name: 'payment year restoration', shortName: 'payment year restoration',
    },
  ].filter(({ kind, visible }) => visible || dismissed?.[kind]);
  const hasVisibleNotice = notices.some(({ visible }) => visible);
  const describedBy = [error || hint ? `${id}-hint` : null, hasVisibleNotice ? `${id}-adjustment` : null]
    .filter(Boolean).join(' ') || undefined;

  function applyDraft(next, finalize = false, editHistory) {
    const { error: message, number } = readNumber(next.text);
    setDraft(finalize && !message ? null : next, number ?? value);
    if (finalize) setShowError(Boolean(message));
    if (message) {
      if (editHistory) setHistory(editHistory);
      return;
    }
    if (finalize && sliderMax !== undefined) setExpandedMax(rangeLimit(number));
    onChange(number, undefined, editHistory, Boolean(editHistory));
  }

  return (
    <div className="number-field">
      <div className={unit === '$' ? 'field-top money-field-top' : 'field-top'} data-large-amount={hint && unit === '$' ? '' : undefined}>
        <label htmlFor={id}>{label}</label>
        <span className="numeric-box glass-control"><GlassFinish />
          {unit === '$' && <span aria-hidden="true">$</span>}
          <input
            ref={inputRef}
            id={id}
            type="text"
            inputMode={min < 0 ? 'text' : unit === '%' || unit === '$' ? 'decimal' : 'numeric'}
            value={displayedValue}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            onFocus={startEditing}
            onChange={(event) => {
              const { draft: next, editHistory } = readEdit(event);
              applyDraft(next, false, editHistory);
            }}
            onBlur={() => { if (draft !== null) applyDraft(draft, true); }}
            onKeyDown={(event) => {
              restoreEdit(event);
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                cancelEditing();
                setShowError(false);
              }
            }}
          />
          {unit === '$' && <MoneyHistoryButtons id={id} label={label} actions={historyActions} />}
          {unit && unit !== '$' && <span aria-hidden="true">{unit}</span>}
        </span>
      </div>
      {error
        ? <p id={`${id}-hint`} className="money-error" role="alert">{error} The estimate uses the last valid value.</p>
        : hint && <p id={`${id}-hint`} className="money-hint">{hint}</p>}
      <CalculatorSlider
        label={`Adjust ${label.toLowerCase()}`}
        formatValue={sliderValueLabel}
        min={min}
        max={upper}
        step={step}
        value={value}
        onChange={(amount) => {
          const editHistory = clearHistory();
          setDraft(null);
          setShowError(false);
          onChange(amount, undefined, editHistory);
        }}
      />
      <div className="range-bounds" aria-hidden="true">
        <span>{boundLabel(min)}</span><span>{boundLabel(upper)}</span>
      </div>
      {termAdjustment !== undefined && (
        <div className="field-notice-row">
          <p id={`${id}-adjustment`} className="field-notice" role="status">
            {restoredTerm !== undefined && <>
              <strong>Original {investmentReturn ? 'time horizon' : 'amortization period'} restored to {formatDuration(restoredTerm * 12)}.</strong>
              {' '}It fits within the {investmentReturn ? 'projection' : 'estimate'} limit again.
            </>}
            {shortenedTerm && <>
              <strong>{investmentReturn ? 'Time horizon' : 'Amortization'} shortened from {formatDuration(shortenedTerm.from * 12)} to {formatDuration(shortenedTerm.to * 12)}.</strong>
              {' '}{investmentReturn
                ? 'At this return and these investment amounts, the shorter horizon keeps the projection accurate to the cent. Your original horizon will return when it fits again.'
                : 'At this interest rate and loan amount, the shorter term keeps the estimate accurate to the cent. Your original amortization period will return when it fits again.'}
            </>}
            {restoredPaymentYear !== undefined && <>
              {(restoredTerm !== undefined || shortenedTerm) && ' '}
              <strong>Original one-time payment restored to the end of year {restoredPaymentYear}.</strong>
            </>}
            {movedPaymentYear && <>
              {(restoredTerm !== undefined || shortenedTerm || restoredPaymentYear !== undefined) && ' '}
              <strong>One-time payment moved from year {movedPaymentYear.from} to year {movedPaymentYear.to}.</strong>
              {' '}The original year falls after the end of the shorter amortization period.
            </>}
          </p>
          {notices.length > 0 && (
            <div className="field-notice-actions">
              {notices.map(({ kind, visible, name, shortName }) => {
                const label = visible ? `Dismiss ${name}` : `Show ${name}`;
                return (
                  <GlassButton
                    key={kind}
                    className="text-button field-notice-action"
                    aria-label={label}
                    onClick={(event) => {
                      setNoticeDismissed(kind, Boolean(visible));
                      if (event.detail === 0) inputRef.current?.focus({ preventScroll: true });
                    }}
                  >{visible ? (notices.length === 1 ? 'Dismiss' : `Dismiss ${shortName}`) : label}</GlassButton>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CalculatorInputs({ config, inputs, update, reset, histories, rateField, termAdjustment, setNoticeDismissed }) {
  function field(definition) {
    const Field = definition.step === undefined ? MoneyEntry : NumericField;
    return (
      <Field
        key={definition.key}
        field={definition}
        value={inputs[definition.key]}
        max={fieldMax(definition, inputs)}
        onChange={(value, downPayment, editHistory, immediate) => update(definition.key, value, downPayment, editHistory, immediate)}
        downPayment={definition.key === 'homePrice' ? inputs.downPayment : undefined}
        history={histories?.[definition.key] ?? emptyHistory}
        setHistory={(editHistory) => update(definition.key, undefined, undefined, editHistory)}
        termAdjustment={definition.key === rateField ? termAdjustment : undefined}
        setNoticeDismissed={definition.key === rateField ? setNoticeDismissed : undefined}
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
          <span className="glass-control rate-select">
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
            <summary className="glass-control"><GlassFinish interactive /><SlidersHorizontal size={16} /> Extra payment options <ChevronDown size={16} className="disclosure-icon" /></summary>
            <div className="advanced-fields">
              {config.extraFields.filter(({ key }) => key !== 'oneTimePaymentYear' || inputs.oneTimePayment > 0).map(field)}
            </div>
          </details>
        </>
      )}
    </GlassSurface>
  );
}
