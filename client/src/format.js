const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1050 -> "$10.50", -1050 -> "$10.50" */
export const formatAmount = (cents) => currency.format(Math.abs(cents) / 100);

/** 1050 -> "+$10.50", -1050 -> "−$10.50", 0 -> "$0.00" */
export function formatMoney(cents) {
  const sign = cents > 0 ? '+' : cents < 0 ? '−' : '';
  return sign + currency.format(Math.abs(cents) / 100);
}

/**
 * About how wide formatMoney's text is, in ems of the card font, so a card can
 * shrink a long amount to fit. Measured in the browser at up to 0.61em a
 * character, since the font draws wider at small sizes; this leaves a margin.
 */
export const moneyEms = (cents) => formatMoney(cents).length * 0.62 + 0.2;

/** "10.50" -> 1050. Returns null unless it is a plain positive dollar amount. */
export function parseDollars(text) {
  const match = /^\$?(\d*)(?:\.(\d{0,2}))?$/.exec(text.trim().replaceAll(',', ''));
  if (!match || !(match[1] || match[2])) return null;
  return Number(match[1] || 0) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** 1050 -> "10.50", 1000 -> "10", for filling in an input. */
export function toDollars(cents) {
  const value = Math.abs(cents) / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

// new Date('2026-03-06') means midnight UTC, which is the day before in the US.
const parseDate = (isoDate) => {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export const formatDate = (isoDate) =>
  parseDate(isoDate).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });

export const formatShortDate = (isoDate) =>
  parseDate(isoDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Today in the user's own time zone, as YYYY-MM-DD. */
export function today(now = new Date()) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
