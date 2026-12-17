import styles from './AuthCard.module.css';

export const AuthCard = ({ title, children }) => (
  <main className={styles.wrap}>
    <title>{`${title} · Poker Tracker`}</title>
    <div className={styles.inner}>
      <h1 className={styles.brand}>Poker Tracker</h1>
      <section className={`onCard ${styles.card}`}>
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  </main>
);
