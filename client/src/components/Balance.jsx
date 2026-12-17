import { formatAmount } from '../format.js';
import styles from './Balance.module.css';

/** The zero line: what was won against what was lost, which should match. */
export function Balance({ amounts }) {
  const won = amounts.filter((cents) => cents > 0).reduce((sum, cents) => sum + cents, 0);
  const lost = -amounts.filter((cents) => cents < 0).reduce((sum, cents) => sum + cents, 0);
  const scale = Math.max(won, lost) || 1;
  const off = won - lost;
  return (
    <div className={styles.zero}>
      <div className={styles.totals}>
        <span className={styles.won}>Won<strong>{formatAmount(won)}</strong></span>
        <span className={styles.lost}>Lost<strong>{formatAmount(lost)}</strong></span>
      </div>
      <div className={styles.track} aria-hidden="true">
        <span className={styles.half}><span className={styles.bar} style={{ width: `${(won / scale) * 100}%` }} /></span>
        <span className={styles.mark} />
        <span className={styles.half}><span className={styles.bar} style={{ width: `${(lost / scale) * 100}%` }} /></span>
      </div>
      <p className={styles.verdict} data-off={off !== 0} role="status">
        {off === 0
          ? 'Adds up to $0.'
          : `Off by ${formatAmount(off)}: more ${off > 0 ? 'won than lost' : 'lost than won'}.`}
      </p>
    </div>
  );
}
