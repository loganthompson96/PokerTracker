import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api.js';
import { today } from '../format.js';
import { Actions, Button, Checkbox, Field, MutationError } from './ui.jsx';

/** Starts or logs a night, or edits the one passed in. */
export function NightForm({ night, closed, submitLabel, onSaved, onCancel }) {
  const [playedOn, setPlayedOn] = useState(night?.playedOn ?? today());
  const [isTournament, setIsTournament] = useState(night?.isTournament ?? false);
  const save = useMutation({
    mutationFn: () =>
      night
        ? api(`/sessions/${night.id}`, { method: 'PATCH', body: { playedOn, isTournament } })
        : api('/sessions', { method: 'POST', body: { playedOn, isTournament, closed } }),
    onSuccess: onSaved,
  });
  return (
    <form
      style={{ display: 'grid', gap: '1rem' }}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <Field label="Date played" type="date" required value={playedOn} onChange={(event) => setPlayedOn(event.target.value)} />
      <Checkbox label="Tournament" checked={isTournament} onChange={(event) => setIsTournament(event.target.checked)} />
      <MutationError mutation={save} />
      <Actions>
        <Button type="submit" disabled={save.isPending}>{submitLabel}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>Cancel</Button>}
      </Actions>
    </form>
  );
}
