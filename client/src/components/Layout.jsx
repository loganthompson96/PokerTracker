import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, NavLink } from 'react-router';
import { api, setCurrentUser } from '../api.js';
import { applyFelt } from '../felts.js';
import { Suit } from './Suit.jsx';
import styles from './Layout.module.css';

export function Layout({ user, children }) {
  const logout = useMutation({
    meta: { changesUser: true },
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => setCurrentUser(null),
  });
  useEffect(() => {
    applyFelt(user.felt);
    return () => applyFelt(null);
  }, [user.felt]);
  return (
    <>
      <div className={styles.bar}>
        <header className={styles.header}>
          <Link to="/" className={styles.brand}>Poker Tracker</Link>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/" end>Tonight</NavLink>
            <NavLink to="/leaderboard">Standings</NavLink>
            <NavLink to="/nights">Nights</NavLink>
            {user.role === 'owner' && <NavLink to="/admin">Players</NavLink>}
          </nav>
          <div className={styles.user}>
            <NavLink to="/card" className={styles.me} aria-label={`Your card: ${user.username}`}>
              <span className={styles.chip}><Suit suit={user.suit} /></span>
              <span className={styles.name}>{user.username}</span>
            </NavLink>
            <button type="button" className={styles.logout} onClick={() => logout.mutate()} disabled={logout.isPending}>
              Log out
            </button>
          </div>
        </header>
      </div>
      <main className={styles.main}>{children}</main>
    </>
  );
}
