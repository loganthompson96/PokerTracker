import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api, queryClient, useMe } from '../api.js';
import { PlayingCard, SUITS, Suit } from '../components/Suit.jsx';
import { MutationError, Page } from '../components/ui.jsx';
import { FELTS } from '../felts.js';
import styles from './CardPage.module.css';

/** Where players pick the suit everyone sees on their cards and the felt they play on. */
export function CardPage() {
  const me = useMe().data;
  const save = useMutation({
    mutationFn: ({ changes }) => api('/auth/me', { method: 'PATCH', body: changes }),
    onError: (error, { previous }) => {
      setLook({ suit: previous.suit, felt: previous.felt });
      queryClient.setQueryData(['me'], previous);
    },
  });
  // Show the choice at once, and put it back if saving fails.
  const [look, setLook] = useState({ suit: me.suit, felt: me.felt });
  const choose = (changes) => {
    setLook({ ...look, ...changes });
    queryClient.setQueryData(['me'], { ...me, ...changes });
    save.mutate({ changes, previous: me });
  };
  return (
    <Page title="Your card">
      <div className={styles.layout}>
        <PlayingCard suit={look.suit} size="large" className={styles.preview}>
          <span className={styles.big}><Suit suit={look.suit} /></span>
          <span className={styles.name}>{me.username}</span>
        </PlayingCard>
        <div className={styles.choices}>
          <fieldset className={styles.group}>
            <legend>Suit</legend>
            <p className={styles.hint}>Everyone sees it on your results.</p>
            <div className={styles.suits}>
              {Object.entries(SUITS).map(([id, { name }]) => (
                <label key={id} className={`onCard ${styles.suitOption}`}>
                  <input type="radio" name="suit" value={id} checked={look.suit === id} onChange={() => choose({ suit: id })} />
                  <span className={styles.symbol}><Suit suit={id} /></span>
                  <span>{name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className={styles.group}>
            <legend>Felt</legend>
            <p className={styles.hint}>The table colour you play on. Only you see it.</p>
            <div className={styles.felts}>
              {FELTS.map(({ id, name, color }) => (
                <label key={id} className={styles.feltOption}>
                  <input type="radio" name="felt" value={id} checked={look.felt === id} onChange={() => choose({ felt: id })} />
                  <span className={styles.swatch} style={{ backgroundColor: color }} />
                  <span>{name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <MutationError mutation={save} />
        </div>
      </div>
    </Page>
  );
}
