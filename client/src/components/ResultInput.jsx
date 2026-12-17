import { useId } from 'react';
import { parseDollars, toDollars } from '../format.js';
import styles from './ResultInput.module.css';

/** A result being typed: { lost, dollars }. Phone number pads have no minus key. */
export const toResult = (cents) =>
  cents == null ? { lost: false, dollars: '' } : { lost: cents < 0, dollars: toDollars(cents) };

/** Signed cents, or null when blank or not a valid amount. */
export function resultCents({ lost, dollars }) {
  const cents = parseDollars(dollars);
  return cents && lost ? -cents : cents;
}

export function ResultInput({ label, value, onChange, required }) {
  const name = useId();
  const invalid = value.dollars.trim() !== '' && resultCents(value) === null;
  const side = (text, lost) => (
    <label>
      <input type="radio" name={name} checked={value.lost === lost} onChange={() => onChange({ ...value, lost })} />
      {text}
    </label>
  );
  return (
    <div className={styles.row} role="group" aria-label={label}>
      <div className={styles.toggle} data-blank={value.dollars.trim() === ''}>
        {side('Won', false)}
        {side('Lost', true)}
      </div>
      <div className={styles.amount}>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label={`${label}: amount in dollars`}
          aria-invalid={invalid}
          placeholder="0"
          required={required}
          value={value.dollars}
          onChange={(event) => onChange({ ...value, dollars: event.target.value })}
        />
      </div>
    </div>
  );
}
