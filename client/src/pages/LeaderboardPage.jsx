import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { api, useNights } from '../api.js';
import { Balance } from '../components/Balance.jsx';
import { Suit } from '../components/Suit.jsx';
import { Card, Empty, LoadError, Loading, Money, Page, Select } from '../components/ui.jsx';
import { formatDate } from '../format.js';
import styles from './LeaderboardPage.module.css';

export function LeaderboardPage() {
  // The filter lives in the URL, so the back button and shared links work.
  const [params, setParams] = useSearchParams();
  const filter = params.toString();
  const nights = useNights();
  const board = useQuery({
    queryKey: ['leaderboard', filter],
    queryFn: () => api(`/leaderboard?${filter}`),
  });
  const years = [...new Set(nights.data?.map((night) => night.playedOn.slice(0, 4)))];
  const night = nights.data?.find(({ id }) => String(id) === params.get('sessionId'));

  return (
    <Page
      title="Standings"
      actions={
        <Select className={styles.filter} aria-label="Show" value={filter} onChange={(event) => setParams(event.target.value)}>
          <option value="">All time</option>
          <optgroup label="By year">
            {years.map((year) => <option key={year} value={`year=${year}`}>{year}</option>)}
          </optgroup>
          <optgroup label="By night">
            {nights.data?.map(({ id, playedOn, isTournament }) => (
              <option key={id} value={`sessionId=${id}`}>
                {formatDate(playedOn)}{isTournament ? ' (tournament)' : ''}
              </option>
            ))}
          </optgroup>
        </Select>
      }
    >
      {board.isPending ? (
        <Loading />
      ) : board.isError ? (
        <LoadError query={board} />
      ) : board.data.length === 0 ? (
        <Empty title="No results yet">Standings appear after the first result.</Empty>
      ) : (
        <Card>
          <div className={`onCard ${styles.panel}`}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col" className={styles.rank}>#</th>
                <th scope="col" className={styles.player}>Player</th>
                {!night && <th scope="col" className={styles.wide}>Nights</th>}
                {!night && <th scope="col">Average</th>}
                <th scope="col" className={styles.total}>{night ? 'Result' : 'Total'}</th>
              </tr>
            </thead>
            <tbody>
              {board.data.map((row) => (
                <tr key={row.userId}>
                  <td className={styles.rank}>{row.rank}</td>
                  <td className={styles.player}><Suit suit={row.suit} /> <Link to={`/players/${row.userId}`}>{row.username}</Link></td>
                  {!night && <td className={styles.wide}>{row.sessionCount}</td>}
                  {!night && <td><Money cents={Math.round(row.totalCents / row.sessionCount)} /></td>}
                  <td className={styles.total}><Money cents={row.totalCents} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {night && <Balance amounts={board.data.map((row) => row.totalCents)} />}
        </Card>
      )}
    </Page>
  );
}
