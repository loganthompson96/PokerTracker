import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { api, setCurrentUser } from '../api.js';
import { AuthCard } from '../components/AuthCard.jsx';
import { Button, Field, Loading, MutationError, Notice } from '../components/ui.jsx';

export function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const path = `/invites/${encodeURIComponent(token)}`;
  const accept = useMutation({
    meta: { changesUser: true },
    mutationFn: (password) => api(path, { method: 'POST', body: { password } }),
    onSuccess: ({ user }) => {
      setCurrentUser(user);
      navigate('/', { replace: true });
    },
  });

  // The link stops working once used, so do not check it again after that.
  const invite = useQuery({
    queryKey: ['invite', token],
    queryFn: () => api(path),
    staleTime: Infinity,
    enabled: accept.isIdle || accept.isError,
  });

  if (invite.isPending) return <AuthCard title="Checking your link"><Loading /></AuthCard>;
  if (invite.isError) {
    return (
      <AuthCard title="This link does not work">
        <Notice tone="error">{invite.error.message}</Notice>
        <Link to="/login">Go to log in</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={`Welcome, ${invite.data.username}`}>
      <form
        style={{ display: 'grid', gap: '1rem' }}
        onSubmit={(event) => {
          event.preventDefault();
          accept.mutate(new FormData(event.currentTarget).get('password'));
        }}
      >
        <input type="text" name="username" autoComplete="username" value={invite.data.username} readOnly hidden />
        <Field label="Choose a password" hint="At least 8 characters" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <MutationError mutation={accept} />
        <Button type="submit" disabled={accept.isPending}>Save and continue</Button>
      </form>
    </AuthCard>
  );
}
