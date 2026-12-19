import { useState, type FormEvent } from 'react';
import { ApiRequestError, register } from '../api';
import { AlertBanner } from '../components/AlertBanner';
import {
  buildHashRoute,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../utils/rbac';

interface RegisterPageProps {
  onRegistered: (username: string) => void;
}

export function RegisterPage({ onRegistered }: RegisterPageProps) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    email?: string;
    password?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const usernameErr = validateUsername(username);
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password, { requireMinLength: true });

    if (usernameErr || emailErr || passwordErr) {
      setFieldErrors({
        username: usernameErr ?? undefined,
        email: emailErr ?? undefined,
        password: passwordErr ?? undefined,
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const created = await register({
        username: username.trim(),
        email: email.trim(),
        password,
      });
      onRegistered(created.username);
      window.location.hash = buildHashRoute('/login');
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setApiError(err.message);
      } else {
        setApiError('Unable to create account. Please try again.');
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
            Create an account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Register a new user profile to sign in to the console.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="space-y-4">
            {apiError ? (
              <AlertBanner variant="error" message={apiError} onDismiss={() => setApiError(null)} />
            ) : null}

            <form noValidate onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="register-username" className="block text-sm font-medium text-slate-900">
                  Username
                </label>
                <input
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700/20"
                  placeholder="3 to 50 characters"
                />
                {fieldErrors.username ? (
                  <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.username}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="register-email" className="block text-sm font-medium text-slate-900">
                  Email address
                </label>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700/20"
                  placeholder="name@company.com"
                />
                {fieldErrors.email ? (
                  <p className="mt-1.5 text-xs font-medium text-red-700">{fieldErrors.email}</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="register-password" className="block text-sm font-medium text-slate-900">
                  Password
                </label>
                <input
                  id="register-password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-0 focus:outline-blue-700/20"
                  placeholder="8 to 100 characters"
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
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            </form>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-5 text-sm text-slate-600">
            Already have an account?{' '}
            <a
              href={buildHashRoute('/login')}
              className="font-semibold text-blue-700 hover:text-blue-800 hover:underline"
            >
              Sign in
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
