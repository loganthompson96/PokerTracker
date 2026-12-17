import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api.js';
import { plural } from '../format.js';
import { AddPlayer } from './AddPlayer.jsx';
import { Balance } from './Balance.jsx';
import styles from './NightEditor.module.css';
import { Suit } from './Suit.jsx';
import { ResultInput, resultCents, toResult } from './ResultInput.jsx';
import { Actions, Button, MutationError, Notice } from './ui.jsx';

const toDraft = (entry) => ({ ...toResult(entry?.amountCents), rebuys: String(entry?.rebuyCount ?? 0) });

/**
 * Compares the rows an admin touched with what is saved. Blank means "did not
 * play", so clearing a saved result removes it.
 */
export function planChanges(saved, drafts) {
  const plan = { entries: [], removeUserIds: [], invalid: false, amounts: [] };
  const savedById = new Map(saved.map((entry) => [entry.userId, entry]));
  for (const entry of saved) {
    if (!drafts[entry.userId]) plan.amounts.push(entry.amountCents);
  }
  for (const [key, draft] of Object.entries(drafts)) {
    const userId = Number(key);
    const before = savedById.get(userId);
    if (draft.dollars.trim() === '') {
      if (before) plan.removeUserIds.push(userId);
      continue;
    }
    const amountCents = resultCents(draft);
    const rebuyCount = Number(draft.rebuys || 0);
    if (amountCents === null || !Number.isInteger(rebuyCount) || rebuyCount < 0) {
      plan.invalid = true;
      continue;
    }
    plan.amounts.push(amountCents);
    if (before?.amountCents !== amountCents || before?.rebuyCount !== rebuyCount) {
      plan.entries.push({ userId, amountCents, rebuyCount });
    }
  }
  return plan;
}

export function NightEditor({ night, players, onDone }) {
  // Only rows that were touched. The others keep following the server, so
  // results that players submit in the meantime still show up.
  const [drafts, setDrafts] = useState({});
  const savedById = new Map(night.entries.map((entry) => [entry.userId, entry]));
  const plan = planChanges(night.entries, drafts);
  const changeCount = plan.entries.length + plan.removeUserIds.length;

  const save = useMutation({
    mutationFn: () =>
      api(`/sessions/${night.id}/entries`, {
        method: 'PUT',
        body: { entries: plan.entries, removeUserIds: plan.removeUserIds },
      }),
    onSuccess: onDone,
  });

  const draftFor = (userId) => drafts[userId] ?? toDraft(savedById.get(userId));
  const change = (userId, fields) =>
    setDrafts((current) => ({
      ...current,
      [userId]: { ...(current[userId] ?? toDraft(savedById.get(userId))), ...fields },
    }));

  return (
    <>
      <p>Leave the amount blank for anyone who did not play.</p>
      <AddPlayer />
      <div className={styles.rows}>
        {players.map(({ id, username, suit }) => {
          const draft = draftFor(id);
          return (
            <div key={id} className={styles.row}>
              <span className={styles.name}><Suit suit={suit} /> {username}</span>
              <ResultInput label={username} value={draft} onChange={(result) => change(id, result)} />
              <label className={styles.rebuyLabel}>
                <span aria-hidden="true">Rebuys</span>
                <input
                  className={styles.rebuys}
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="100"
                  aria-label={`${username}: rebuys`}
                  value={draft.rebuys}
                  onChange={(event) => change(id, { rebuys: event.target.value })}
                />
              </label>
            </div>
          );
        })}
      </div>
      <div className={styles.footer}>
        {plan.invalid ? (
          <Notice tone="error">Some amounts are not valid. Use numbers like 20 or 12.50.</Notice>
        ) : (
          <Balance amounts={plan.amounts} />
        )}
        <MutationError mutation={save} />
        <Actions>
          <Button onClick={() => save.mutate()} disabled={plan.invalid || changeCount === 0 || save.isPending}>
            {changeCount ? `Save ${plural(changeCount, 'change')}` : 'No changes'}
          </Button>
          <Button variant="secondary" onClick={onDone}>Cancel</Button>
        </Actions>
      </div>
    </>
  );
}
