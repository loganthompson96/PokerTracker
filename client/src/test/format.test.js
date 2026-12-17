import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, moneyEms, parseDollars, toDollars, today } from '../format.js';

describe('money', () => {
  it.each([[1050, '+$10.50'], [-1050, '−$10.50'], [0, '$0.00'], [123456789, '+$1,234,567.89']])(
    'formats %i as %s',
    (cents, text) => expect(formatMoney(cents)).toBe(text),
  );
  it.each([['10', 1000], ['10.5', 1050], ['10.05', 1005], ['.5', 50], ['5.', 500], ['$1,200', 120000], ['0', 0], ['1.15', 115], ['8.29', 829]])(
    'reads %s as %i cents',
    (text, cents) => expect(parseDollars(text)).toBe(cents),
  );
  it.each(['', '.', '-5', '1.234', 'abc', '1e3', '1 2'])('rejects "%s"', (text) => expect(parseDollars(text)).toBeNull());
  it('fills inputs with the absolute amount', () => {
    expect(toDollars(-1050)).toBe('10.50');
    expect(toDollars(2000)).toBe('20');
  });
});

it('keeps dates on the day they were played', () => {
  expect(formatDate('2026-03-06')).toBe('Fri, Mar 6, 2026');
  expect(today(new Date(2026, 2, 6, 23, 59))).toBe('2026-03-06');
});

describe('moneyEms', () => {
  it('grows with the length of the amount', () => {
    expect(moneyEms(1000)).toBeCloseTo(7 * 0.62 + 0.2);
    expect(moneyEms(-123450)).toBeGreaterThan(moneyEms(1000));
  });
});
