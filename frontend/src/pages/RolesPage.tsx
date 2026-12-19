import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import {
  ApiRequestError,
  assignRolePermissions,
  createRole,
  getPermissions,
  getRoles,
  type CurrentUser,
  type Role,
  updateRoleDescription,
} from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { Modal } from '../components/Modal';
import {
  hasPermission,
  sortRoles,
  sortStrings,
  validateDescription,
  validateResourceName,
} from '../utils/rbac';

interface RolesPageProps {
  currentUser: CurrentUser;
  onRefreshMe: () => Promise<void>;
}

export function RolesPage({ currentUser, onRefreshMe }: RolesPageProps) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [availablePermissions, setAvailablePermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Role modal
  const [createOpen, setCreateOpen] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [createFieldErrors, setCreateFieldErrors] = useState<{
    name?: string;
    description?: string;
  }>({});
  const [createApiError, setCreateApiError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit Permissions modal
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [permApiError, setPermApiError] = useState<string | null>(null);
  const [savingPerms, setSavingPerms] = useState(false);

  // Edit Description modal
  const [descRole, setDescRole] = useState<Role | null>(null);
  const [descValue, setDescValue] = useState('');
  const [descFieldError, setDescFieldError] = useState<string | null>(null);
  const [descApiError, setDescApiError] = useState<string | null>(null);
  const [savingDesc, setSavingDesc] = useState(false);

  const canManageRoles = hasPermission(currentUser.permissions, 'MANAGE_ROLES');
  const canAssignPermissions = hasPermission(currentUser.permissions, 'ASSIGN_PERMISSIONS');
  const canViewPermissions = hasPermission(currentUser.permissions, 'VIEW_PERMISSIONS');

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const roleList = await getRoles();
      const sorted = sortRoles(roleList);
      setRoles(sorted);

      if (canAssignPermissions && canViewPermissions) {
        try {
          const permList = await getPermissions();
          setAvailablePermissions(sortStrings(permList.map((p) => p.name)));
        } catch (permErr) {
          if (permErr instanceof ApiRequestError && permErr.status === 401) {
            throw permErr;
          }
          const inferred = new Set<string>();
          sorted.forEach((r) => r.permissions.forEach((p) => inferred.add(p)));
          setAvailablePermissions(sortStrings(Array.from(inferred)));
        }
      } else {
        const inferred = new Set<string>();
        sorted.forEach((r) => r.permissions.forEach((p) => inferred.add(p)));
        setAvailablePermissions(sortStrings(Array.from(inferred)));
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Failed to load roles.');
      }
    } finally {
      setLoading(false);
    }
  }, [canAssignPermissions, canViewPermissions]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const openCreateModal = () => {
    setRoleName('');
    setRoleDescription('');
    setCreateFieldErrors({});
    setCreateApiError(null);
    setCreateOpen(true);
  };

  const handleCreateRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateApiError(null);

    const nameErr = validateResourceName(roleName, 'Role name');
    const descErr = validateDescription(roleDescription);

    if (nameErr || descErr) {
      setCreateFieldErrors({
        name: nameErr ?? undefined,
        description: descErr ?? undefined,
      });
      return;
    }

    setCreateFieldErrors({});
    setCreating(true);

    try {
      const trimmedDesc = roleDescription.trim();
      const created = await createRole({
        name: roleName.trim(),
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      setRoles((prev) => sortRoles([...prev, created]));
      setCreateOpen(false);
      setNotice(`Created role "${created.name}".`);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setCreateApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setCreateApiError('Unable to create role.');
      }
    } finally {
      setCreating(false);
    }
  };

  const openEditPermissionsModal = (role: Role) => {
    setEditingRole(role);
    setSelectedPermissions(sortStrings(role.permissions));
    setPermApiError(null);
  };

  const togglePermissionCheckbox = (permName: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permName)
        ? prev.filter((p) => p !== permName)
        : sortStrings([...prev, permName])
    );
  };

  const handleSavePermissions = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingRole) return;

    setPermApiError(null);
    setSavingPerms(true);

    try {
      const updated = await assignRolePermissions(editingRole.id, selectedPermissions);
      const normalized: Role = {
        ...updated,
        permissions: sortStrings(updated.permissions),
      };
      setRoles((prev) => sortRoles(prev.map((r) => (r.id === normalized.id ? normalized : r))));
      setNotice(`Updated permissions for role "${normalized.name}".`);
      if (currentUser.roles.includes(normalized.name)) {
        await onRefreshMe();
      }
      setEditingRole(null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPermApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPermApiError('Unable to update role permissions.');
      }
    } finally {
      setSavingPerms(false);
    }
  };

  const openEditDescriptionModal = (role: Role) => {
  setDescRole(role);
  setDescValue(role.description ?? '');
  setDescFieldError(null);
  setDescApiError(null);
};

const handleSaveDescription = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  if (!descRole) return;

  setDescApiError(null);
  const descErr = validateDescription(descValue);
  if (descErr) {
    setDescFieldError(descErr);
    return;
  }

  setDescFieldError(null);
  setSavingDesc(true);

  try {
    const updated = await updateRoleDescription(descRole.id, descValue.trim());
    const normalized: Role = {
      ...updated,
      permissions: sortStrings(updated.permissions),
    };
    setRoles((prev) => sortRoles(prev.map((r) => (r.id === normalized.id ? normalized : r))));
    setNotice(`Updated description for role "${normalized.name}".`);
    setDescRole(null);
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

  const modalPermissionOptions = useMemo(() => {
    const combined = new Set(availablePermissions);
    editingRole?.permissions.forEach((p) => combined.add(p));
    return sortStrings(Array.from(combined));
  }, [availablePermissions, editingRole]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Roles</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure role definitions and their assigned permissions.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          <button
            type="button"
            onClick={() => void loadRoles()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {canManageRoles ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create role</span>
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
        {loading ? (
          <div className="divide-y divide-slate-100 px-6 py-2">
            {[1, 2, 3].map((row) => (
              <div key={row} className="flex items-center justify-between py-5">
                <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-56 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : pageError === 'Access denied' && roles.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            You do not have permission to view roles.
          </div>
        ) : roles.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-slate-600">No roles have been created yet.</p>
            {canManageRoles ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create role</span>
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
                  <th className="px-4 py-3 whitespace-nowrap">Permissions</th>
                  {canAssignPermissions || canManageRoles ? (
                    <th className="py-3 pr-6 pl-4 text-right whitespace-nowrap">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {roles.map((role) => (
                  <tr key={role.id} className="align-top transition-colors hover:bg-slate-50/80">
                    <td className="py-3.5 pr-4 pl-6 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {role.id}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      {role.name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {role.description || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs leading-relaxed text-slate-700">
                      {role.permissions.length > 0 ? role.permissions.join(', ') : '—'}
                    </td>
                    {canAssignPermissions || canManageRoles ? (
                      <td className="py-3.5 pr-6 pl-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canManageRoles ? (
                            <button
                              type="button"
                              onClick={() => openEditDescriptionModal(role)}
                              aria-label={`Edit description for ${role.name}`}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                            >
                              Edit description
                            </button>
                          ) : null}
                          {canAssignPermissions ? (
                            <button
                              type="button"
                              onClick={() => openEditPermissionsModal(role)}
                              aria-label={`Edit permissions for ${role.name}`}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                            >
                              Edit permissions
                            </button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create Role Modal */}
      <Modal
        isOpen={createOpen}
        title="Create role"
        description="Role names are normalized to UPPER_CASE by the server."
        onClose={() => setCreateOpen(false)}
      >
        <form noValidate onSubmit={handleCreateRole} className="space-y-4">
          {createApiError ? (
            <AlertBanner
              variant="error"
              message={createApiError}
              onDismiss={() => setCreateApiError(null)}
            />
          ) : null}

          <div>
            <label htmlFor="create-role-name" className="block text-sm font-medium text-slate-900">
              Role name
            </label>
            <input
              id="create-role-name"
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. AUDITOR"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {createFieldErrors.name ? (
              <p className="mt-1 text-xs font-medium text-red-700">{createFieldErrors.name}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="create-role-description"
              className="block text-sm font-medium text-slate-900"
            >
              Description (optional)
            </label>
            <textarea
              id="create-role-description"
              rows={3}
              value={roleDescription}
              onChange={(e) => setRoleDescription(e.target.value)}
              placeholder="Up to 255 characters"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {createFieldErrors.description ? (
              <p className="mt-1 text-xs font-medium text-red-700">
                {createFieldErrors.description}
              </p>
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
              {creating ? 'Creating...' : 'Create role'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Role Permissions Modal */}
      <Modal
        isOpen={editingRole !== null}
        title={editingRole ? `Edit permissions: ${editingRole.name}` : 'Edit permissions'}
        description="Select all permissions granted to this role."
        onClose={() => setEditingRole(null)}
      >
        <form onSubmit={handleSavePermissions} className="space-y-4">
          {permApiError ? (
            <AlertBanner
              variant="error"
              message={permApiError}
              onDismiss={() => setPermApiError(null)}
            />
          ) : null}

          {modalPermissionOptions.length === 0 ? (
            <p className="text-sm text-slate-500">No permissions available.</p>
          ) : (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {modalPermissionOptions.map((permName) => {
                const checked = selectedPermissions.includes(permName);
                return (
                  <label
                    key={permName}
                    className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePermissionCheckbox(permName)}
                      className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-blue-700"
                    />
                    <span className="font-mono text-xs font-medium text-slate-900">{permName}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setEditingRole(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPerms}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPerms ? 'Saving...' : 'Save permissions'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Edit Description Modal */}
<Modal
  isOpen={descRole !== null}
  title={descRole ? `Edit description: ${descRole.name}` : 'Edit description'}
  description="The role name cannot be changed."
  onClose={() => setDescRole(null)}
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
      <label htmlFor="edit-role-description" className="block text-sm font-medium text-slate-900">
        Description
      </label>
      <textarea
        id="edit-role-description"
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
        onClick={() => setDescRole(null)}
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
