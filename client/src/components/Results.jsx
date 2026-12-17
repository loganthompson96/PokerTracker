import { Link } from 'react-router';
import { CardMoney, PlayingCard } from './Suit.jsx';
import styles from './Results.module.css';

/** A night's results, dealt as a hand of cards, one per player. */
export const Results = ({ entries }) => (
  <ul className={styles.hand}>
    {entries.map((entry) => (
      <li key={entry.userId}>
        <PlayingCard suit={entry.suit} className={styles.card}>
          <Link to={`/players/${entry.userId}`} className={styles.name}>{entry.username}</Link>
          <CardMoney cents={entry.amountCents} max="1.375rem" className={styles.amount} />
        </PlayingCard>
      </li>
    ))}
  </ul>
);
