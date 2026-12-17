import { useMutation } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import { api, setCurrentUser, useMe } from '../api.js';
import { AuthCard } from '../components/AuthCard.jsx';
import { Button, Field, MutationError } from '../components/ui.jsx';

export function LoginPage() {
  const me = useMe();
  const location = useLocation();
  const login = useMutation({
    meta: { changesUser: true },
    mutationFn: (form) => api('/auth/login', { method: 'POST', body: Object.fromEntries(form) }),
    onSuccess: ({ user }) => setCurrentUser(user),
  });
  if (me.data) return <Navigate to={location.state?.from ?? '/'} replace />;
  return (
    <AuthCard title="Log in">
      <form
        style={{ display: 'grid', gap: '1rem' }}
        onSubmit={(event) => {
          event.preventDefault();
          login.mutate(new FormData(event.currentTarget));
        }}
      >
        <Field label="Name" name="username" autoComplete="username" autoCapitalize="words" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <MutationError mutation={login} />
        <Button type="submit" disabled={login.isPending}>Log in</Button>
      </form>
      <p>New here, or forgot your password? Ask the owner of your game for a link.</p>
    </AuthCard>
  );
}
