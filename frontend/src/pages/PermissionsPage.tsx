import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Search } from 'lucide-react';
import {
  ApiRequestError,
  createPermission,
  getPermissions,
  type CurrentUser,
  updatePermissionDescription,
  type Permission,
} from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { Modal } from '../components/Modal';
import {
  hasPermission,
  sortPermissions,
  validateDescription,
  validateResourceName,
} from '../utils/rbac';

interface PermissionsPageProps {
  currentUser: CurrentUser;
}

export function PermissionsPage({ currentUser }: PermissionsPageProps) {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Create Permission modal
  const [createOpen, setCreateOpen] = useState(false);
  const [permName, setPermName] = useState('');
  const [permDescription, setPermDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; description?: string }>({});
  const [createApiError, setCreateApiError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit Description modal
  const [descPerm, setDescPerm] = useState<Permission | null>(null);
  const [descValue, setDescValue] = useState('');
  const [descFieldError, setDescFieldError] = useState<string | null>(null);
  const [descApiError, setDescApiError] = useState<string | null>(null);
  const [savingDesc, setSavingDesc] = useState(false);

  const canManagePermissions = hasPermission(currentUser.permissions, 'MANAGE_PERMISSIONS');

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const list = await getPermissions();
      setPermissions(sortPermissions(list));
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Failed to load permissions.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPermissions();
  }, [loadPermissions]);

  const filteredPermissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return permissions;
    return permissions.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q))
    );
  }, [permissions, searchQuery]);

  const openCreateModal = () => {
    setPermName('');
    setPermDescription('');
    setFieldErrors({});
    setCreateApiError(null);
    setCreateOpen(true);
  };

  const handleCreatePermission = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateApiError(null);

    const nameErr = validateResourceName(permName, 'Permission name');
    const descErr = validateDescription(permDescription);

    if (nameErr || descErr) {
      setFieldErrors({
        name: nameErr ?? undefined,
        description: descErr ?? undefined,
      });
      return;
    }

    setFieldErrors({});
    setCreating(true);

    try {
      const trimmedDesc = permDescription.trim();
      const created = await createPermission({
        name: permName.trim(),
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      setPermissions((prev) => sortPermissions([...prev, created]));
      setCreateOpen(false);
      setNotice(`Created permission "${created.name}".`);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setCreateApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setCreateApiError('Unable to create permission.');
      }
    } finally {
      setCreating(false);
    }
  };
  
    const openEditDescriptionModal = (perm: Permission) => {
    setDescPerm(perm);
    setDescValue(perm.description ?? '');
    setDescFieldError(null);
    setDescApiError(null);
  };

  const handleSaveDescription = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!descPerm) return;

    setDescApiError(null);
    const descErr = validateDescription(descValue);
    if (descErr) {
      setDescFieldError(descErr);
      return;
    }

    setDescFieldError(null);
    setSavingDesc(true);

    try {
      const updated = await updatePermissionDescription(descPerm.id, descValue.trim());
      setPermissions((prev) =>
        sortPermissions(prev.map((p) => (p.id === updated.id ? updated : p)))
      );
      setNotice(`Updated description for permission "${updated.name}".`);
      setDescPerm(null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setDescApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setDescApiError('Unable to update description.');
      }
    } finally {
      setSavingDesc(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Permissions</h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse and define granular capability identifiers used across roles.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          <button
            type="button"
            onClick={() => void loadPermissions()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {canManagePermissions ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create permission</span>
            </button>
          ) : null}
        </div>
      </div>

      {pageError ? (
        <AlertBanner variant="error" message={pageError} onDismiss={() => setPageError(null)} />
      ) : null}
      {notice ? (
        <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search permissions"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search permissions..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
            />
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
            {filteredPermissions.length} total
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100 px-6 py-2">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center justify-between py-4">
                <div className="h-4 w-44 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-64 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : pageError === 'Access denied' && permissions.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            You do not have permission to view permissions.
          </div>
        ) : filteredPermissions.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-slate-600">
              {permissions.length === 0
                ? 'No permissions found.'
                : 'No permissions match the search query.'}
            </p>
            {permissions.length === 0 && canManagePermissions ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create permission</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 pr-4 pl-6 whitespace-nowrap">ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Name</th>
                  <th className="px-4 py-3 whitespace-nowrap">Description</th>
                  {canManagePermissions ? (
                    <th className="py-3 pr-6 pl-4 text-right whitespace-nowrap">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPermissions.map((perm) => (
                  <tr key={perm.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="py-3 pr-4 pl-6 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {perm.id}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {perm.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {perm.description || '—'}
                    </td>
                    {canManagePermissions ? (
                      <td className="py-3 pr-6 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditDescriptionModal(perm)}
                          aria-label={`Edit description for ${perm.name}`}
                          className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                        >
                          Edit description
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create Permission Modal */}
      <Modal
        isOpen={createOpen}
        title="Create permission"
        description="Permission names are normalized to UPPER_CASE by the server."
        onClose={() => setCreateOpen(false)}
      >
        <form noValidate onSubmit={handleCreatePermission} className="space-y-4">
          {createApiError ? (
            <AlertBanner
              variant="error"
              message={createApiError}
              onDismiss={() => setCreateApiError(null)}
            />
          ) : null}

          <div>
            <label htmlFor="create-perm-name" className="block text-sm font-medium text-slate-900">
              Permission name
            </label>
            <input
              id="create-perm-name"
              type="text"
              value={permName}
              onChange={(e) => setPermName(e.target.value)}
              placeholder="e.g. EXPORT_REPORTS"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {fieldErrors.name ? (
              <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="create-perm-description"
              className="block text-sm font-medium text-slate-900"
            >
              Description (optional)
            </label>
            <textarea
              id="create-perm-description"
              rows={3}
              value={permDescription}
              onChange={(e) => setPermDescription(e.target.value)}
              placeholder="Up to 255 characters"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors.description}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create permission'}
            </button>
          </div>
        </form>
      </Modal>
            {/* Edit Description Modal */}
      <Modal
        isOpen={descPerm !== null}
        title={descPerm ? `Edit description: ${descPerm.name}` : 'Edit description'}
        description="The permission name cannot be changed."
        onClose={() => setDescPerm(null)}
      >
        <form noValidate onSubmit={handleSaveDescription} className="space-y-4">
          {descApiError ? (
            <AlertBanner
              variant="error"
              message={descApiError}
              onDismiss={() => setDescApiError(null)}
            />
          ) : null}

          <div>
            <label
              htmlFor="edit-perm-description"
              className="block text-sm font-medium text-slate-900"
            >
              Description
            </label>
            <textarea
              id="edit-perm-description"
              rows={3}
              value={descValue}
              onChange={(e) => setDescValue(e.target.value)}
              placeholder="Up to 255 characters"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {descFieldError ? (
              <p className="mt-1 text-xs font-medium text-red-700">{descFieldError}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setDescPerm(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDesc}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingDesc ? 'Saving...' : 'Save description'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
