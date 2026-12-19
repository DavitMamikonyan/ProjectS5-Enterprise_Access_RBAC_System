import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { ApiRequestError, getAuditLogs, type AuditLog } from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { formatLocalDateTime, sortAuditLogsNewestFirst } from '../utils/rbac';

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const items = await getAuditLogs();
      setLogs(sortAuditLogsNewestFirst(items));
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Failed to load audit logs.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (entry) =>
        entry.username.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        (entry.details && entry.details.toLowerCase().includes(q))
    );
  }, [logs, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit Log</h1>
          <p className="mt-1 text-sm text-slate-600">
            Recent security and administration events ordered newest first (local time).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          disabled={loading}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {pageError ? (
        <AlertBanner variant="error" message={pageError} onDismiss={() => setPageError(null)} />
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search audit logs"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by user, action, or details..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
            />
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {filteredLogs.length} entries
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100 px-4 py-2 sm:px-6">
            {[1, 2, 3, 4, 5].map((row) => (
              <div key={row} className="flex items-center justify-between py-4">
                <div className="h-4 w-36 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-60 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : pageError === 'Access denied' && logs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            You do not have permission to view audit logs.
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-600">
            {logs.length === 0
              ? 'No audit events have been recorded yet.'
              : 'No audit events match your filter.'}
          </div>
        ) : (
          <>
            {/* Mobile stacked rows to prevent horizontal clipping */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {filteredLogs.map((entry) => (
                <li key={entry.id} className="space-y-1.5 px-4 py-3.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {entry.action}
                    </span>
                    <span className="text-xs font-medium text-slate-700">{entry.username}</span>
                  </div>
                  <p className="text-sm text-slate-600">{entry.details || '—'}</p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    {formatLocalDateTime(entry.createdAt)}
                  </p>
                </li>
              ))}
            </ul>

            {/* Desktop & tablet table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 pr-4 pl-6 whitespace-nowrap">Timestamp</th>
                    <th className="px-4 py-3 whitespace-nowrap">Username</th>
                    <th className="px-4 py-3 whitespace-nowrap">Action</th>
                    <th className="py-3 pr-6 pl-4 whitespace-nowrap">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((entry) => (
                    <tr key={entry.id} className="align-top transition-colors hover:bg-slate-50/80">
                      <td className="py-3 pr-4 pl-6 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatLocalDateTime(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {entry.username}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="py-3 pr-6 pl-4 text-slate-600">
                        {entry.details || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
