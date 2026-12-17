import { useEffect, useId, useRef } from 'react';
import { formatMoney } from '../format.js';
import styles from './ui.module.css';

export function Page({ title, documentTitle = title, subtitle, actions, children }) {
  return (
    <div className={styles.page}>
      <title>{`${documentTitle} · Poker Tracker`}</title>
      <div className={styles.pageHeader}>
        <div>
          <h1>{title}</h1>
          {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
        </div>
        {actions && <Actions>{actions}</Actions>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children }) {
  return (
    <section className={styles.section}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export const Actions = ({ children }) => <div className={styles.actions}>{children}</div>;

export const Button = ({ variant = 'primary', type = 'button', ...props }) => (
  <button type={type} className={`${styles.button} ${styles[variant]}`} {...props} />
);

export const ButtonLink = ({ as: Component = 'a', variant = 'secondary', ...props }) => (
  <Component className={`${styles.button} ${styles[variant]}`} {...props} />
);

export function Field({ label, hint, ...inputProps }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input id={id} className={styles.input} aria-describedby={hint ? `${id}-hint` : undefined} {...inputProps} />
      {hint && <span id={`${id}-hint`} className={styles.hint}>{hint}</span>}
    </div>
  );
}

export const Select = ({ className = '', ...props }) => (
  <select className={`${styles.input} ${className}`} {...props} />
);

export const Checkbox = ({ label, ...props }) => (
  <label className={styles.check}>
    <input type="checkbox" {...props} />
    {label}
  </label>
);

export const Notice = ({ tone, children }) => (
  <p className={styles.notice} data-tone={tone} role={tone === 'error' ? 'alert' : 'status'}>
    {children}
  </p>
);

export const MutationError = ({ mutation }) =>
  mutation.isError ? <Notice tone="error">{mutation.error.message}</Notice> : null;

export const Loading = () => <p className={styles.loading} role="status">Loading…</p>;

export function LoadError({ query }) {
  return (
    <Empty title="Could not load this">
      <p>{query.error.message}</p>
      <Button variant="secondary" onClick={() => query.refetch()}>Try again</Button>
    </Empty>
  );
}

export const Empty = ({ title, children }) => (
  <div className={styles.empty}>
    <h2>{title}</h2>
    {children}
  </div>
);

export const Money = ({ cents, className = '', style }) => (
  <span className={`${styles.money} ${cents > 0 ? styles.gain : cents < 0 ? styles.loss : ''} ${className}`} style={style}>
    {formatMoney(cents)}
  </span>
);

export const Tag = ({ children }) => <span className={styles.tag}>{children}</span>;

export const List = ({ children }) => <ul className={styles.list}>{children}</ul>;

/** Render it to open it. The browser handles focus trapping and the Escape key. */
export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`onCard ${styles.dialog}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.dialogBody}>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({ title, confirmLabel, variant = 'danger', mutation, onConfirm, onClose, children }) {
  return (
    <Dialog title={title} onClose={onClose}>
      {children}
      <MutationError mutation={mutation} />
      <Actions>
        <Button variant={variant} onClick={onConfirm} disabled={mutation.isPending}>{confirmLabel}</Button>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
      </Actions>
    </Dialog>
  );
}
