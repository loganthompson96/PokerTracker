import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import { Suit } from '../components/Suit.jsx';
import { WinningsChart } from '../components/WinningsChart.jsx';
import { Card, Empty, List, LoadError, Loading, Money, Page, Tag } from '../components/ui.jsx';
import { formatDate, formatMoney, plural } from '../format.js';
import styles from './PlayerPage.module.css';

const Stat = ({ label, children }) => (
  <div className={styles.stat}>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
);

export default function PlayerPage() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ['players', id, 'stats'], queryFn: () => api(`/players/${id}/stats`) });
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError query={query} />;

  const { username, suit, totalCents, history } = query.data;
  const title = <><Suit suit={suit} /> {username}</>;
  if (history.length === 0) {
    return <Page title={title} documentTitle={username}><Empty title="No results yet">{username} has not played a night.</Empty></Page>;
  }
  return (
    <Page title={title} documentTitle={username}>
      <dl className={styles.stats} style={{ margin: 0 }}>
        <Stat label="Total"><Money cents={totalCents} /></Stat>
        <Stat label="Average a night"><Money cents={Math.round(totalCents / history.length)} /></Stat>
        <Stat label="Best night"><Money cents={Math.max(...history.map((night) => night.amountCents))} /></Stat>
        <Stat label="Nights played">{history.length}</Stat>
      </dl>
      {history.length > 1 && (
        <Card title="Running total">
          <div className={styles.chart}>
            <WinningsChart history={history} label={`Running total over ${plural(history.length, 'night')}, ending at ${formatMoney(totalCents)}`} />
          </div>
        </Card>
      )}
      <Card title="History">
        <List>
          {history.toReversed().map((night) => (
            <li key={night.sessionId}>
              <span className={styles.date}>
                <Link to={`/nights/${night.sessionId}`}>{formatDate(night.playedOn)}</Link>
                {night.isTournament && <Tag>Tournament</Tag>}
              </span>
              <Money cents={night.amountCents} />
            </li>
          ))}
        </List>
      </Card>
    </Page>
  );
}
