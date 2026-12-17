import { Suspense, lazy } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { useMe } from './api.js';
import { Layout } from './components/Layout.jsx';
import { Empty, Loading, LoadError } from './components/ui.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { CardPage } from './pages/CardPage.jsx';
import { InvitePage } from './pages/InvitePage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { NightPage } from './pages/NightPage.jsx';
import { NightsPage } from './pages/NightsPage.jsx';
import { TonightPage } from './pages/TonightPage.jsx';

// The only page that needs Chart.js, so it loads separately.
const PlayerPage = lazy(() => import('./pages/PlayerPage.jsx'));

function RequireLogin() {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <Loading />;
  if (me.isError) return <LoadError query={me} />;
  if (!me.data) return <Navigate to="/login" replace state={{ from: location }} />;
  return (
    <Layout user={me.data}>
      <Suspense fallback={<Loading />}>
        <Outlet />
      </Suspense>
    </Layout>
  );
}

export function App() {
  const isOwner = useMe().data?.role === 'owner';
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/invite/:token" element={<InvitePage />} />
      <Route element={<RequireLogin />}>
        <Route index element={<TonightPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/players/:id" element={<PlayerPage />} />
        <Route path="/nights" element={<NightsPage />} />
        <Route path="/nights/:id" element={<NightPage />} />
        <Route path="/card" element={<CardPage />} />
        {isOwner && <Route path="/admin" element={<AdminPage />} />}
        <Route path="*" element={<Empty title="Page not found">That page does not exist.</Empty>} />
      </Route>
    </Routes>
  );
}
