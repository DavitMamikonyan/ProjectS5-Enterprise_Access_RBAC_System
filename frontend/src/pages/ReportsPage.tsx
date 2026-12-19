import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ApiRequestError, getReportSummary, type ReportSummary } from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { sortStrings } from '../utils/rbac';

export function ReportsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const data = await getReportSummary();
      setSummary(data);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Failed to load the report.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const roleRows = useMemo(() => {
    if (!summary) return [];
    return sortStrings(Object.keys(summary.usersPerRole)).map((name) => ({
      name,
      count: summary.usersPerRole[name],
    }));
  }, [summary]);

  const maxCount = Math.max(1, ...roleRows.map((row) => row.count));

  const cards = summary
    ? [
        { label: 'Total users', value: summary.totalUsers },
        { label: 'Active users', value: summary.activeUsers },
        { label: 'Inactive users', value: summary.inactiveUsers },
        { label: 'Roles', value: summary.totalRoles },
        { label: 'Permissions', value: summary.totalPermissions },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports</h1>
          <p className="mt-1 text-sm text-slate-600">
            Summary of users, roles and permissions in the system.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          <button
            type="button"
            onClick={() => void loadSummary()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {pageError ? (
        <AlertBanner variant="error" message={pageError} onDismiss={() => setPageError(null)} />
      ) : null}

      {loading && !summary ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
          ))}
        </div>
      ) : pageError === 'Access denied' && !summary ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
          You do not have permission to view reports.
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-200 bg-white px-5 py-4">
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{card.value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Users per role</h2>
            </div>
            {roleRows.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-500">No roles found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 pr-4 pl-6 whitespace-nowrap">Role</th>
                      <th className="px-4 py-3 whitespace-nowrap">Users</th>
                      <th className="py-3 pr-6 pl-4 w-1/2">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roleRows.map((row) => (
                      <tr key={row.name} className="transition-colors hover:bg-slate-50/80">
                        <td className="py-3 pr-4 pl-6 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{row.count}</td>
                        <td className="py-3 pr-6 pl-4">
                          <div className="h-2 w-full rounded bg-slate-100" aria-hidden="true">
                            <div
                              className="h-2 rounded bg-slate-900"
                              style={{ width: `${(row.count / maxCount) * 100}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}