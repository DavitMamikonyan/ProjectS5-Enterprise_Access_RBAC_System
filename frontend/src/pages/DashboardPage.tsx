import { useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import type { CurrentUser } from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { sortStrings } from '../utils/rbac';

interface DashboardPageProps {
  currentUser: CurrentUser;
  onRefreshMe: () => Promise<void>;
  refreshError: string | null;
}

export function DashboardPage({ currentUser, onRefreshMe, refreshError }: DashboardPageProps) {
  const [permQuery, setPermQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const sortedRoles = useMemo(() => sortStrings(currentUser.roles), [currentUser.roles]);
  const sortedPermissions = useMemo(
    () => sortStrings(currentUser.permissions),
    [currentUser.permissions]
  );

  const filteredPermissions = useMemo(() => {
    const q = permQuery.trim().toLowerCase();
    if (!q) {
      return sortedPermissions;
    }
    return sortedPermissions.filter((perm) => perm.toLowerCase().includes(q));
  }, [permQuery, sortedPermissions]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshMe();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Active session profile, assigned roles, and effective permissions.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh session</span>
        </button>
      </div>

      {refreshError ? <AlertBanner variant="error" message={refreshError} /> : null}

      {/* Account Overview */}
      <section aria-labelledby="profile-heading" className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 id="profile-heading" className="text-base font-semibold text-slate-900">
            Current User
          </h2>
        </div>
        <dl className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-6 py-5">
            <dt className="text-xs font-medium text-slate-500">Username</dt>
            <dd className="mt-1.5 text-sm font-semibold text-slate-900">{currentUser.username}</dd>
          </div>
          <div className="px-6 py-5">
            <dt className="text-xs font-medium text-slate-500">Email</dt>
            <dd className="mt-1.5 text-sm text-slate-900 break-all">{currentUser.email}</dd>
          </div>
          <div className="px-6 py-5">
            <dt className="text-xs font-medium text-slate-500">User ID</dt>
            <dd className="mt-1.5 font-mono text-sm text-slate-900 tabular-nums">
              #{currentUser.id}
            </dd>
          </div>
          <div className="px-6 py-5">
            <dt className="text-xs font-medium text-slate-500">Account status</dt>
            <dd
              className={`mt-1.5 text-sm font-semibold ${
                currentUser.active ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {currentUser.active ? 'Active' : 'Inactive'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Assigned Roles & Effective Permissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="roles-heading"
          className="rounded-xl border border-slate-200 bg-white lg:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 id="roles-heading" className="text-base font-semibold text-slate-900">
              Assigned Roles
            </h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {sortedRoles.length}
            </span>
          </div>
          {sortedRoles.length === 0 ? (
            <div className="px-6 py-8 text-sm text-slate-500">
              No roles assigned to this account.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedRoles.map((role) => (
                <li
                  key={role}
                  className="px-6 py-3.5 font-mono text-sm font-medium text-slate-800"
                >
                  {role}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="permissions-heading"
          className="rounded-xl border border-slate-200 bg-white lg:col-span-8"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 id="permissions-heading" className="text-base font-semibold text-slate-900">
                Effective Permissions
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {sortedPermissions.length}
              </span>
            </div>
            {sortedPermissions.length > 0 ? (
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Filter effective permissions"
                  value={permQuery}
                  onChange={(e) => setPermQuery(e.target.value)}
                  placeholder="Filter permissions..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
                />
              </div>
            ) : null}
          </div>

          {sortedPermissions.length === 0 ? (
            <div className="px-6 py-8 text-sm text-slate-500">
              No permissions granted to this account.
            </div>
          ) : filteredPermissions.length === 0 ? (
            <div className="px-6 py-8 text-sm text-slate-500">
              No permissions match &ldquo;{permQuery}&rdquo;.
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2">
              {filteredPermissions.map((permission) => (
                <li
                  key={permission}
                  className="border-t border-slate-100 px-6 py-3 font-mono text-xs font-medium text-slate-800 first:border-t-0 sm:odd:border-r sm:odd:border-slate-100 sm:[&:nth-child(-n+2)]:border-t-0"
                >
                  {permission}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
