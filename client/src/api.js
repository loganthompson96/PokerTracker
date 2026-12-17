import { MutationCache, QueryCache, QueryClient, useQuery } from '@tanstack/react-query';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection.');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? 'Something went wrong. Please try again.');
  }
  return data;
}

// Any 401 means the login expired, so drop the user and App shows the login page.
const onError = (error) => {
  if (error.status === 401) queryClient.setQueryData(['me'], null);
};

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({
    onError,
    // Every change can affect nights, standings and players, and all of them are small.
    // Returning the promise keeps forms open until the new data has arrived.
    onSuccess: (data, variables, result, mutation) => {
      if (!mutation.meta?.changesUser) return queryClient.invalidateQueries();
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: (failures, error) => failures < 2 && !(error.status >= 400 && error.status < 500),
    },
  },
});

/** Signs a user in or out on this device, dropping anything the last user loaded. */
export function setCurrentUser(user) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
  queryClient.setQueryData(['me'], user);
}

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    staleTime: 60_000,
    queryFn: () =>
      api('/auth/me').then(
        ({ user }) => user,
        (error) => {
          if (error.status === 401) return null;
          throw error;
        },
      ),
  });

export const useIsAdmin = () => ['admin', 'owner'].includes(useMe().data?.role);

export const useNights = () => useQuery({ queryKey: ['nights'], queryFn: () => api('/sessions') });

export const useNight = (id) =>
  useQuery({
    queryKey: ['nights', id],
    queryFn: () => api(`/sessions/${id}`),
    // While a night is open, other players' results keep coming in.
    refetchInterval: ({ state }) => (state.data && !state.data.closedAt ? 10_000 : false),
  });

export const usePlayers = () => useQuery({ queryKey: ['players'], queryFn: () => api('/players') });
