import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { api, useIsAdmin, useNight, usePlayers } from '../api.js';
import { Balance } from '../components/Balance.jsx';
import { CloseNight } from '../components/CloseNight.jsx';
import { NightEditor } from '../components/NightEditor.jsx';
import { NightForm } from '../components/NightForm.jsx';
import { Results } from '../components/Results.jsx';
import { Actions, Button, Card, ConfirmDialog, Dialog, LoadError, Loading, MutationError, Page, Tag } from '../components/ui.jsx';
import { formatDate, plural } from '../format.js';

function ManageNight({ night }) {
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const reopen = useMutation({
    mutationFn: () => api(`/sessions/${night.id}`, { method: 'PATCH', body: { closed: false } }),
  });
  const remove = useMutation({
    mutationFn: () => api(`/sessions/${night.id}`, { method: 'DELETE' }),
    onSuccess: () => navigate('/nights', { replace: true }),
  });
  return (
    <Card title="Manage this night">
      <MutationError mutation={reopen} />
      <Actions>
        <Button variant="secondary" onClick={() => setDialog('details')}>Change date or type</Button>
        {night.closedAt ? (
          <Button variant="secondary" onClick={() => reopen.mutate()} disabled={reopen.isPending}>Reopen</Button>
        ) : (
          <CloseNight night={night} />
        )}
        <Button variant="danger" onClick={() => setDialog('delete')}>Delete</Button>
      </Actions>
      {dialog === 'details' && (
        <Dialog title="Change date or type" onClose={close}>
          <NightForm night={night} submitLabel="Save" onSaved={close} onCancel={close} />
        </Dialog>
      )}
      {dialog === 'delete' && (
        <ConfirmDialog title="Delete this night?" confirmLabel="Delete night" mutation={remove} onConfirm={() => remove.mutate()} onClose={close}>
          <p>
            This removes {formatDate(night.playedOn)} and its {plural(night.entries.length, 'result')} from
            everyone’s totals. It cannot be undone.
          </p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function Editor({ night, onDone }) {
  const players = usePlayers();
  if (players.isPending) return <Loading />;
  if (players.isError) return <LoadError query={players} />;
  return <NightEditor night={night} players={players.data} onDone={onDone} />;
}

export function NightPage() {
  const { id } = useParams();
  const query = useNight(Number(id));
  const isAdmin = useIsAdmin();
  const [params, setParams] = useSearchParams();
  const editing = isAdmin && params.has('edit');
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError query={query} />;

  const night = query.data;
  return (
    <Page
      title={formatDate(night.playedOn)}
      subtitle={<>{night.closedAt ? 'Closed' : 'Open'} {night.isTournament && <Tag>Tournament</Tag>}</>}
      actions={isAdmin && !editing && <Button onClick={() => setParams('edit', { replace: true })}>Edit results</Button>}
    >
      <Card title="Results">
        {editing ? (
          <Editor night={night} onDone={() => setParams('', { replace: true })} />
        ) : night.entries.length === 0 ? (
          <p>No results yet.</p>
        ) : (
          <>
            <Results entries={night.entries} />
            <Balance amounts={night.entries.map((entry) => entry.amountCents)} />
          </>
        )}
      </Card>
      {isAdmin && !editing && <ManageNight night={night} />}
    </Page>
  );
}
