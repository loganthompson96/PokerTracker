import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api, useIsAdmin, useMe, useNight, useNights } from '../api.js';
import { Balance } from '../components/Balance.jsx';
import { CloseNight } from '../components/CloseNight.jsx';
import { NightForm } from '../components/NightForm.jsx';
import { ResultInput, resultCents, toResult } from '../components/ResultInput.jsx';
import { Results } from '../components/Results.jsx';
import { CardMoney, PlayingCard } from '../components/Suit.jsx';
import { Actions, Button, ButtonLink, Card, Empty, Field, LoadError, Loading, MutationError, Page, Tag } from '../components/ui.jsx';
import { formatDate, plural } from '../format.js';
import styles from './TonightPage.module.css';

export function MyResultForm({ nightId, entry, onDone }) {
  const [result, setResult] = useState(() => toResult(entry?.amountCents));
  const [rebuys, setRebuys] = useState(String(entry?.rebuyCount ?? 0));
  const amountCents = resultCents(result);
  const save = useMutation({
    mutationFn: () =>
      api(`/sessions/${nightId}/my-entry`, {
        method: 'PUT',
        body: { amountCents, rebuyCount: Number(rebuys || 0) },
      }),
    onSuccess: onDone,
  });
  return (
    <form
      style={{ display: 'grid', gap: '1rem' }}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <ResultInput label="Your result" value={result} onChange={setResult} required />
      <Field label="Rebuys" type="number" inputMode="numeric" min="0" max="100" value={rebuys} onChange={(event) => setRebuys(event.target.value)} />
      <MutationError mutation={save} />
      <Actions>
        <Button type="submit" disabled={amountCents === null || save.isPending}>
          {entry ? 'Update result' : 'Submit result'}
        </Button>
        {entry && <Button variant="secondary" onClick={onDone}>Cancel</Button>}
      </Actions>
    </form>
  );
}

function MyResult({ night, user }) {
  const [editing, setEditing] = useState(false);
  const entry = night.entries.find((candidate) => candidate.userId === user.id);
  return (
    <Card title="Your result">
      {entry && !editing ? (
        <>
          <div className={styles.dealt}>
            <PlayingCard suit={user.suit} size="large" className={styles.mine}>
              <span className={styles.label}>{user.username}</span>
              <CardMoney cents={entry.amountCents} max="3.75rem" className={styles.amount} />
              <span className={styles.label}>{plural(entry.rebuyCount, 'rebuy')}</span>
            </PlayingCard>
            <Button variant="secondary" onClick={() => setEditing(true)}>Change my result</Button>
          </div>
        </>
      ) : (
        <MyResultForm nightId={night.id} entry={entry} onDone={() => setEditing(false)} />
      )}
    </Card>
  );
}

function OpenNight({ id }) {
  const query = useNight(id);
  const me = useMe();
  const isAdmin = useIsAdmin();
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError query={query} />;
  const night = query.data;
  return (
    <Page
      title="Tonight"
      subtitle={<>{formatDate(night.playedOn)} {night.isTournament && <Tag>Tournament</Tag>}</>}
      actions={isAdmin && (
        <>
          <ButtonLink as={Link} to={`/nights/${night.id}?edit`}>Enter everyone</ButtonLink>
          <CloseNight night={night} />
        </>
      )}
    >
      <MyResult night={night} user={me.data} />
      {night.entries.length > 0 && (
        <Card title={`The hand so far: ${plural(night.entries.length, 'player')}`}>
          <Results entries={night.entries} />
          <Balance amounts={night.entries.map((entry) => entry.amountCents)} />
        </Card>
      )}
    </Page>
  );
}

export function TonightPage() {
  const nights = useNights();
  const isAdmin = useIsAdmin();
  if (nights.isPending) return <Loading />;
  if (nights.isError) return <LoadError query={nights} />;

  const open = nights.data.find((night) => !night.closedAt);
  if (open) return <OpenNight key={open.id} id={open.id} />;
  return (
    <Page title="Tonight">
      {isAdmin ? (
        <Card title="Start a night">
          <p>Players can submit their results until you close it.</p>
          <NightForm submitLabel="Start night" />
        </Card>
      ) : (
        <Empty title="No game right now">
          <p>When an admin starts a night, you can enter your result here.</p>
          <Link to="/leaderboard">See the standings</Link>
        </Empty>
      )}
    </Page>
  );
}
