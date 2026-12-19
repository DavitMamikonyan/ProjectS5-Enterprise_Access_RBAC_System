import { useCallback, useEffect, useState } from 'react';
import {
  ApiRequestError,
  clearToken,
  getMe,
  getToken,
  onUnauthorized,
  type CurrentUser,
} from './api';
import { AlertBanner } from './components/AlertBanner';
import { Layout } from './components/Layout';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PermissionsPage } from './pages/PermissionsPage';
import { RegisterPage } from './pages/RegisterPage';
import { RolesPage } from './pages/RolesPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { buildHashRoute, parseHashRoute } from './utils/rbac';

export default function App() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [initializing, setInitializing] = useState<boolean>(() => Boolean(getToken()));
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [hash, setHash] = useState<string>(() => window.location.hash);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [meRefreshError, setMeRefreshError] = useState<string | null>(null);

  useEffect(() => {
    const handleHashChange = () => {
      setHash(window.location.hash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    return onUnauthorized(() => {
      setCurrentUser(null);
      setInitializing(false);
      setMeRefreshError(null);
    });
  }, []);

  const hydrateSession = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setCurrentUser(null);
      setInitializing(false);
      return;
    }

    setInitializing(true);
    setBootstrapError(null);
    try {
      const me = await getMe();
      setCurrentUser(me);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 401) {
        setCurrentUser(null);
      } else if (err instanceof ApiRequestError) {
        setBootstrapError(err.message);
      } else {
        setBootstrapError('Unable to verify your session.');
      }
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  const isAuthenticated = currentUser !== null;
  const route = parseHashRoute(hash, isAuthenticated);

  useEffect(() => {
    if (initializing) {
      return;
    }
    const targetHash = buildHashRoute(route);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, [initializing, route]);

  const handleLogout = () => {
    clearToken();
    setCurrentUser(null);
    setMeRefreshError(null);
    setBootstrapError(null);
    window.location.hash = buildHashRoute('/login');
  };

  const handleRefreshMe = async () => {
    setMeRefreshError(null);
    try {
      const me = await getMe();
      setCurrentUser(me);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setMeRefreshError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setMeRefreshError('Failed to refresh session.');
      }
    }
  };

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-sm font-medium text-slate-600">
          Loading session...
        </div>
      </div>
    );
  }

  if (!currentUser && bootstrapError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <AlertBanner variant="error" message={bootstrapError} />
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign in again
            </button>
            <button
              type="button"
              onClick={() => void hydrateSession()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    if (route === '/register') {
      return (
        <RegisterPage
          onRegistered={(username) => {
            setLoginNotice(`Account created for "${username}". You can now sign in.`);
          }}
        />
      );
    }
    return (
      <LoginPage
        noticeMessage={loginNotice}
        onClearNotice={() => setLoginNotice(null)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          setLoginNotice(null);
          setMeRefreshError(null);
        }}
      />
    );
  }

  return (
    <Layout currentUser={currentUser} currentRoute={route} onLogout={handleLogout}>
      {route === '/dashboard' ? (
        <DashboardPage
          currentUser={currentUser}
          onRefreshMe={handleRefreshMe}
          refreshError={meRefreshError}
        />
      ) : null}
      {route === '/users' ? (
        <UsersPage currentUser={currentUser} onRefreshMe={handleRefreshMe} />
      ) : null}
      {route === '/roles' ? (
        <RolesPage currentUser={currentUser} onRefreshMe={handleRefreshMe} />
      ) : null}
      {route === '/permissions' ? <PermissionsPage currentUser={currentUser} /> : null}
      {route === '/audit-logs' ? <AuditLogsPage /> : null}
      {route === '/reports' ? <ReportsPage /> : null}
    </Layout>
  );
}
