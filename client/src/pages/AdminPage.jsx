import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api.js';
import { AddPlayer } from '../components/AddPlayer.jsx';
import { Actions, Button, ButtonLink, Card, ConfirmDialog, Dialog, Field, List, LoadError, Loading, MutationError, Page, Tag } from '../components/ui.jsx';
import styles from './AdminPage.module.css';

const ROLE_NAMES = { owner: 'Owner', admin: 'Admin' };

function InviteDialog({ player, onClose }) {
  const [copied, setCopied] = useState(false);
  const create = useMutation({
    mutationFn: () => api(`/admin/players/${player.id}/invite`, { method: 'POST' }),
  });
  const link = create.data && `${window.location.origin}/invite/${create.data.token}`;
  return (
    <Dialog title={`Login link for ${player.username}`} onClose={onClose}>
      {link ? (
        <>
          <p>Send this to {player.username}. It works once, within 7 days, and is not shown again.</p>
          <Field label="Link" readOnly value={link} onFocus={(event) => event.target.select()} />
          <Actions>
            {/* Browsers only allow copying on HTTPS or localhost. */}
            {navigator.clipboard && (
              <Button onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>
                {copied ? 'Copied' : 'Copy link'}
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>Done</Button>
          </Actions>
        </>
      ) : (
        <>
          <p>
            {player.claimed
              ? `${player.username} can use it to choose a new password, which logs them out everywhere else.`
              : `${player.username} can use it to choose a password and log in.`}{' '}
            Any earlier unused link stops working.
          </p>
          <MutationError mutation={create} />
          <Actions>
            <Button onClick={() => create.mutate()} disabled={create.isPending}>Create link</Button>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
          </Actions>
        </>
      )}
    </Dialog>
  );
}

function EditDialog({ player, onClose }) {
  const [username, setUsername] = useState(player.username);
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const save = useMutation({
    mutationFn: (body) => api(`/admin/players/${player.id}`, { method: 'PATCH', body }),
    onSuccess: onClose,
  });
  const remove = useMutation({
    mutationFn: () => api(`/admin/players/${player.id}`, { method: 'DELETE' }),
    onSuccess: onClose,
  });
  if (confirmingRemoval) {
    return (
      <ConfirmDialog title={`Remove ${player.username}?`} confirmLabel="Remove player" mutation={remove} onConfirm={() => remove.mutate()} onClose={onClose}>
        <p>They have no results, so no totals change.</p>
      </ConfirmDialog>
    );
  }
  const otherRole = player.role === 'admin' ? 'player' : 'admin';
  return (
    <Dialog title={`Edit ${player.username}`} onClose={onClose}>
      <form
        style={{ display: 'grid', gap: '1rem' }}
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate({ username });
        }}
      >
        <Field label="Name" hint="Also the name they log in with" required maxLength={30} value={username} onChange={(event) => setUsername(event.target.value)} />
        <MutationError mutation={save} />
        <Actions>
          <Button type="submit" disabled={save.isPending}>Save name</Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </Actions>
      </form>
      {player.role !== 'owner' && (
        <Actions>
          <Button variant="secondary" onClick={() => save.mutate({ role: otherRole })} disabled={save.isPending}>
            {otherRole === 'admin' ? 'Make admin' : 'Remove admin'}
          </Button>
          {player.entryCount === 0 && (
            <Button variant="danger" onClick={() => setConfirmingRemoval(true)}>Remove player</Button>
          )}
        </Actions>
      )}
    </Dialog>
  );
}

export function AdminPage() {
  const accounts = useQuery({ queryKey: ['accounts'], queryFn: () => api('/admin/players') });
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  if (accounts.isPending) return <Loading />;
  if (accounts.isError) return <LoadError query={accounts} />;
  return (
    <Page title="Players">
      <Card><AddPlayer /></Card>
      <Card>
        <List>
          {accounts.data.map((player) => (
            <li key={player.id} className={styles.item}>
              <span className={styles.who}>
                {player.username}
                {ROLE_NAMES[player.role] && <Tag>{ROLE_NAMES[player.role]}</Tag>}
                {!player.claimed && <Tag>No login yet</Tag>}
              </span>
              <Actions>
                <Button variant="secondary" aria-label={`Login link for ${player.username}`} onClick={() => setDialog({ type: 'invite', player })}>Login link</Button>
                <Button variant="secondary" aria-label={`Edit ${player.username}`} onClick={() => setDialog({ type: 'edit', player })}>Edit</Button>
              </Actions>
            </li>
          ))}
        </List>
      </Card>
      <Card title="Backup">
        <p>Download every player, night and result. Passwords are not included.</p>
        <Actions><ButtonLink href="/api/admin/export" download>Download backup</ButtonLink></Actions>
      </Card>
      {dialog?.type === 'invite' && <InviteDialog player={dialog.player} onClose={close} />}
      {dialog?.type === 'edit' && <EditDialog player={dialog.player} onClose={close} />}
    </Page>
  );
}
