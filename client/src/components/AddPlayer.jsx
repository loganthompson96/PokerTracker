import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api.js';
import styles from './AddPlayer.module.css';
import { Button, Field, MutationError } from './ui.jsx';

export function AddPlayer() {
  const [username, setUsername] = useState('');
  const add = useMutation({
    mutationFn: () => api('/players', { method: 'POST', body: { username } }),
    onSuccess: () => setUsername(''),
  });
  return (
    <form
      style={{ display: 'grid', gap: '0.75rem' }}
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate();
      }}
    >
      <div className={styles.add}>
        <Field label="Add a new player" placeholder="Name" maxLength={30} required autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} />
        <Button type="submit" variant="secondary" disabled={add.isPending}>Add</Button>
      </div>
      <MutationError mutation={add} />
    </form>
  );
}
