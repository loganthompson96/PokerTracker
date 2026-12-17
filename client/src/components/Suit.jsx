import { moneyEms } from '../format.js';
import { Money } from './ui.jsx';
import styles from './Suit.module.css';

export const SUITS = {
  spade: { symbol: '♠', name: 'Spades', red: false },
  heart: { symbol: '♥', name: 'Hearts', red: true },
  diamond: { symbol: '♦', name: 'Diamonds', red: true },
  club: { symbol: '♣', name: 'Clubs', red: false },
};

const suitOf = (suit) => SUITS[suit] ?? SUITS.spade;

/** A suit symbol. On card stock, hearts and diamonds are red. */
export const Suit = ({ suit, label = false }) => (
  <span className={styles.suit} data-red={suitOf(suit).red} role={label ? 'img' : undefined} aria-label={label ? suitOf(suit).name : undefined} aria-hidden={label ? undefined : 'true'}>
    {/* U+FE0E keeps phones from drawing an emoji. */}
    {suitOf(suit).symbol}{'︎'}
  </span>
);

/** A playing card with the suit in two corners, the way a real one has them. */
/** An amount on a card, as big as it can be up to max while still fitting. */
export const CardMoney = ({ cents, max, className = '' }) => (
  <Money cents={cents} className={`${styles.fit} ${className}`} style={{ '--ems': moneyEms(cents), '--max': max }} />
);

export function PlayingCard({ suit, size = 'small', className = '', children, ...props }) {
  return (
    <div className={`onCard ${styles.card} ${styles[size]} ${className}`} {...props}>
      <span className={styles.corner}><Suit suit={suit} /></span>
      <div className={styles.face}>{children}</div>
      <span className={`${styles.corner} ${styles.flipped}`}><Suit suit={suit} /></span>
    </div>
  );
}
