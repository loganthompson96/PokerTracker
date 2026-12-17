import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useIsAdmin, useNights } from '../api.js';
import { NightForm } from '../components/NightForm.jsx';
import { Button, Card, Dialog, Empty, List, LoadError, Loading, Page, Tag } from '../components/ui.jsx';
import { formatAmount, formatDate, plural } from '../format.js';

export function NightsPage() {
  const nights = useNights();
  const isAdmin = useIsAdmin();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  if (nights.isPending) return <Loading />;
  if (nights.isError) return <LoadError query={nights} />;
  return (
    <Page
      title="Nights"
      actions={isAdmin && <Button variant="secondary" onClick={() => setAdding(true)}>Log a past night</Button>}
    >
      {adding && (
        <Dialog title="Log a past night" onClose={() => setAdding(false)}>
          <NightForm
            closed
            submitLabel="Continue to results"
            onSaved={(night) => navigate(`/nights/${night.id}?edit`)}
            onCancel={() => setAdding(false)}
          />
        </Dialog>
      )}
      {nights.data.length === 0 ? (
        <Empty title="No nights yet">Nights appear here once the first one is started.</Empty>
      ) : (
        <Card>
          <List>
            {nights.data.map((night) => (
              <li key={night.id}>
                <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.25rem 0.625rem' }}>
                  <Link to={`/nights/${night.id}`}>{formatDate(night.playedOn)}</Link>
                  {!night.closedAt && <Tag>Open</Tag>}
                  {night.isTournament && <Tag>Tournament</Tag>}
                  {night.balanceCents !== 0 && <Tag>Off by {formatAmount(night.balanceCents)}</Tag>}
                </span>
                <span style={{ whiteSpace: 'nowrap' }}>{plural(night.entryCount, 'player')}</span>
              </li>
            ))}
          </List>
        </Card>
      )}
    </Page>
  );
}
