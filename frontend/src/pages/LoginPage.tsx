import { useState, type FormEvent } from 'react';
import { ApiRequestError, getMe, login, type CurrentUser } from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { buildHashRoute, validatePassword, validateUsername } from '../utils/rbac';

interface LoginPageProps {
  noticeMessage: string | null;
  onClearNotice: () => void;
  onAuthenticated: (user: CurrentUser) => void;
}

export function LoginPage({ noticeMessage, onClearNotice, onAuthenticated }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);
    onClearNotice();

    const usernameErr = validateUsername(username);
    const passwordErr = validatePassword(password, { requireMinLength: false });
    if (usernameErr || passwordErr) {
      setFieldErrors({
        username: usernameErr ?? undefined,
        password: passwordErr ?? undefined,
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await login({ username: username.trim(), password });
      const currentUser = await getMe();
      onAuthenticated(currentUser);
      window.location.hash = buildHashRoute('/dashboard');
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setApiError(err.message);
      } else {
        setApiError('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8">
          <p className="text-sm font-semibold text-blue-700">
            Access Control Console
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Sign in to your account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter your credentials to access role and permission administration.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="space-y-4">
            {noticeMessage ? (
              <AlertBanner variant="success" message={noticeMessage} onDismiss={onClearNotice} />
            ) : null}

            {apiError ? (
              <AlertBanner variant="error" message={apiError} onDismiss={() => setApiError(null)} />
            ) : null}

            <form noValidate onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="login-username" className="block text-sm font-medium text-slate-900">
                  Username
                </label>
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700/20"
                  placeholder="Enter username"
                />
                {fieldErrors.username ? (
                  <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.username}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-900">
                  Password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700/20"
                  placeholder="Enter password"
                />
                {fieldErrors.password ? (
                  <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.password}</p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {submitting ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600">
            Need a new account?{' '}
            <a
              href={buildHashRoute('/register')}
              className="font-semibold text-blue-700 hover:text-blue-800 hover:underline"
            >
              Register here
            </a>
          </div>
        </div>

        <div className="mt-6 text-xs leading-5 text-slate-500">
          Demo usernames:{' '}
          <span className="font-mono text-slate-700">admin</span> (full access),{' '}
          <span className="font-mono text-slate-700">employee</span> (profile only),{' '}
          <span className="font-mono text-slate-700">inactive_user</span> (deactivated).
        </div>
      </div>
    </div>
  );
}
