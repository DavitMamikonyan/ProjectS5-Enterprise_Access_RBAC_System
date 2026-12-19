import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Search } from 'lucide-react';
import {
  ApiRequestError,
  assignUserRoles,
  createUser,
  getRoles,
  getUsers,
  type User,
  setUserActive,
  updateUserEmail,
  type CurrentUser,
} from '../api';
import { AlertBanner } from '../components/AlertBanner';
import { Modal } from '../components/Modal';
import {
  hasPermission,
  sortStrings,
  sortUsers,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../utils/rbac';

interface UsersPageProps {
  currentUser: CurrentUser;
  onRefreshMe: () => Promise<void>;
}

type StatusFilter = 'all' | 'active' | 'inactive';

export function UsersPage({ currentUser, onRefreshMe }: UsersPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);

  // Create User modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [createFieldErrors, setCreateFieldErrors] = useState<{
    username?: string;
    email?: string;
    password?: string;
  }>({});
  const [createApiError, setCreateApiError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Assign Roles modal state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [rolesApiError, setRolesApiError] = useState<string | null>(null);
  const [savingRoles, setSavingRoles] = useState(false);

  // Edit Email modal state
  const [emailUser, setEmailUser] = useState<User | null>(null);
  const [emailValue, setEmailValue] = useState('');
  const [emailFieldError, setEmailFieldError] = useState<string | null>(null);
  const [emailApiError, setEmailApiError] = useState<string | null>(null);
  const [savingEmail, setSavingEmail] = useState(false);
 
  const canCreateUser = hasPermission(currentUser.permissions, 'CREATE_USER');
  const canAssignRoles = hasPermission(currentUser.permissions, 'ASSIGN_ROLES');
  const canDeactivateUser = hasPermission(currentUser.permissions, 'DEACTIVATE_USER');
  const canViewRoles = hasPermission(currentUser.permissions, 'VIEW_ROLES');
  const canUpdateUser = hasPermission(currentUser.permissions, 'UPDATE_USER');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const userList = await getUsers();
      const sorted = sortUsers(userList);
      setUsers(sorted);

      if (canAssignRoles && canViewRoles) {
        try {
          const roleList = await getRoles();
          setAvailableRoles(sortStrings(roleList.map((r) => r.name)));
        } catch (roleErr) {
          if (roleErr instanceof ApiRequestError && roleErr.status === 401) {
            throw roleErr;
          }
          const inferred = new Set<string>();
          sorted.forEach((u) => u.roles.forEach((r) => inferred.add(r)));
          setAvailableRoles(sortStrings(Array.from(inferred)));
        }
      } else {
        const inferred = new Set<string>();
        sorted.forEach((u) => u.roles.forEach((r) => inferred.add(r)));
        setAvailableRoles(sortStrings(Array.from(inferred)));
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Failed to load users.');
      }
    } finally {
      setLoading(false);
    }
  }, [canAssignRoles, canViewRoles]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      if (statusFilter === 'active' && !user.active) return false;
      if (statusFilter === 'inactive' && user.active) return false;
      if (!query) return true;
      return (
        user.username.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.roles.some((r) => r.toLowerCase().includes(query))
      );
    });
  }, [users, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setNewUsername('');
    setNewEmail('');
    setNewPassword('');
    setCreateFieldErrors({});
    setCreateApiError(null);
    setCreateOpen(true);
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateApiError(null);

    const usernameErr = validateUsername(newUsername);
    const emailErr = validateEmail(newEmail);
    const passwordErr = validatePassword(newPassword, { requireMinLength: true });

    if (usernameErr || emailErr || passwordErr) {
      setCreateFieldErrors({
        username: usernameErr ?? undefined,
        email: emailErr ?? undefined,
        password: passwordErr ?? undefined,
      });
      return;
    }

    setCreateFieldErrors({});
    setCreating(true);

    try {
      const created = await createUser({
        username: newUsername.trim(),
        email: newEmail.trim(),
        password: newPassword,
      });
      setUsers((prev) => sortUsers([...prev, created]));
      setCreateOpen(false);
      setNotice(`Created user "${created.username}".`);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setCreateApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setCreateApiError('Unable to create user.');
      }
    } finally {
      setCreating(false);
    }
  };

  const openAssignRolesModal = (user: User) => {
    setEditingUser(user);
    setSelectedRoles(sortStrings(user.roles));
    setRolesApiError(null);
  };

  const toggleRoleCheckbox = (roleName: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleName) ? prev.filter((r) => r !== roleName) : sortStrings([...prev, roleName])
    );
  };

  const handleSaveRoles = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser) return;

    setRolesApiError(null);
    setSavingRoles(true);

    try {
      const updated = await assignUserRoles(editingUser.id, selectedRoles);
      const normalized: User = { ...updated, roles: sortStrings(updated.roles) };
      setUsers((prev) => sortUsers(prev.map((u) => (u.id === normalized.id ? normalized : u))));
      setNotice(`Updated roles for "${normalized.username}".`);
      if (normalized.id === currentUser.id) {
        await onRefreshMe();
      }
      setEditingUser(null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setRolesApiError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setRolesApiError('Unable to update user roles.');
      }
    } finally {
      setSavingRoles(false);
    }
  };

  const handleToggleActive = async (user: User) => {
    setPageError(null);
    setNotice(null);
    setTogglingUserId(user.id);
    try {
      const updated = await setUserActive(user.id, !user.active);
      const normalized: User = { ...updated, roles: sortStrings(updated.roles) };
      setUsers((prev) => sortUsers(prev.map((u) => (u.id === normalized.id ? normalized : u))));
      setNotice(
        normalized.active
          ? `Activated user "${normalized.username}".`
          : `Deactivated user "${normalized.username}".`
      );
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setPageError(err.status === 403 ? 'Access denied' : err.message);
      } else {
        setPageError('Unable to update user status.');
      }
    } finally {
      setTogglingUserId(null);
    }
  };

  const openEditEmailModal = (user: User) => {
  setEmailUser(user);
  setEmailValue(user.email);
  setEmailFieldError(null);
  setEmailApiError(null);
};

const handleSaveEmail = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  if (!emailUser) return;

  setEmailApiError(null);
  const emailErr = validateEmail(emailValue);
  if (emailErr) {
    setEmailFieldError(emailErr);
    return;
  }

  setEmailFieldError(null);
  setSavingEmail(true);

  try {
    const updated = await updateUserEmail(emailUser.id, emailValue.trim());
    const normalized: User = { ...updated, roles: sortStrings(updated.roles) };
    setUsers((prev) => sortUsers(prev.map((u) => (u.id === normalized.id ? normalized : u))));
    setNotice(`Updated email for "${normalized.username}".`);
    if (normalized.id === currentUser.id) {
      await onRefreshMe();
    }
    setEmailUser(null);
  } catch (err) {
    if (err instanceof ApiRequestError) {
      setEmailApiError(err.status === 403 ? 'Access denied' : err.message);
    } else {
      setEmailApiError('Unable to update email.');
    }
  } finally {
    setSavingEmail(false);
  }
};

  const modalRoleOptions = useMemo(() => {
    const combined = new Set(availableRoles);
    editingUser?.roles.forEach((r) => combined.add(r));
    return sortStrings(Array.from(combined));
  }, [availableRoles, editingUser]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage user accounts, role assignments, and activation status.
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {canCreateUser ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create user</span>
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
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search users"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search username, email, or role..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100 px-6 py-2">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center justify-between py-4">
                <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-32 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : pageError === 'Access denied' && users.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            You do not have permission to view users.
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-slate-600">
              {users.length === 0 ? 'No users found.' : 'No users match the current filter.'}
            </p>
            {users.length === 0 && canCreateUser ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create user</span>
              </button>
            ) : null}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 pr-4 pl-6 whitespace-nowrap">ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Username</th>
                  <th className="px-4 py-3 whitespace-nowrap">Email</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 whitespace-nowrap">Roles</th>
                  {canAssignRoles || canDeactivateUser || canUpdateUser ? (
                    <th className="py-3 pr-6 pl-4 text-right whitespace-nowrap">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="py-3 pr-4 pl-6 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {user.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {user.username}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{user.email}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          user.active ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {user.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {user.roles.length > 0 ? user.roles.join(', ') : '—'}
                    </td>
                    {canAssignRoles || canDeactivateUser || canUpdateUser ? (
                      <td className="py-3 pr-6 pl-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {canUpdateUser ? (
                            <button
                               type="button"
                               onClick={() => openEditEmailModal(user)}
                               aria-label={`Edit email for ${user.username}`}
                               className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                            >
                            Edit email
                            </button>
                                     ) : null}
                          {canAssignRoles ? (
                            <button
                              type="button"
                              onClick={() => openAssignRolesModal(user)}
                              aria-label={`Assign roles for ${user.username}`}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                            >
                              Assign roles
                            </button>
                          ) : null}
                          {canDeactivateUser ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(user)}
                              disabled={togglingUserId === user.id}
                              aria-label={`${user.active ? 'Deactivate' : 'Activate'} ${user.username}`}
                              className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                                user.active
                                  ? 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                                  : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {togglingUserId === user.id
                                ? 'Updating...'
                                : user.active
                                  ? 'Deactivate'
                                  : 'Activate'}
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

      {/* Create User Modal */}
      <Modal
        isOpen={createOpen}
        title="Create user"
        description="New users are created with the default EMPLOYEE role."
        onClose={() => setCreateOpen(false)}
      >
        <form noValidate onSubmit={handleCreateUser} className="space-y-4">
          {createApiError ? (
            <AlertBanner
              variant="error"
              message={createApiError}
              onDismiss={() => setCreateApiError(null)}
            />
          ) : null}

          <div>
            <label htmlFor="create-user-username" className="block text-sm font-medium text-slate-900">
              Username
            </label>
            <input
              id="create-user-username"
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              placeholder="3 to 50 characters"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {createFieldErrors.username ? (
              <p className="mt-1 text-xs font-medium text-red-700">{createFieldErrors.username}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="create-user-email" className="block text-sm font-medium text-slate-900">
              Email
            </label>
            <input
              id="create-user-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="user@company.com"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {createFieldErrors.email ? (
              <p className="mt-1 text-xs font-medium text-red-700">{createFieldErrors.email}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="create-user-password" className="block text-sm font-medium text-slate-900">
              Password
            </label>
            <input
              id="create-user-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8 to 100 characters"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
            />
            {createFieldErrors.password ? (
              <p className="mt-1 text-xs font-medium text-red-700">{createFieldErrors.password}</p>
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
              {creating ? 'Creating...' : 'Create user'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Roles Modal */}
      <Modal
        isOpen={editingUser !== null}
        title={editingUser ? `Assign roles: ${editingUser.username}` : 'Assign roles'}
        description="Select all roles that should be assigned to this user."
        onClose={() => setEditingUser(null)}
      >
        <form onSubmit={handleSaveRoles} className="space-y-4">
          {rolesApiError ? (
            <AlertBanner
              variant="error"
              message={rolesApiError}
              onDismiss={() => setRolesApiError(null)}
            />
          ) : null}

          {modalRoleOptions.length === 0 ? (
            <p className="text-sm text-slate-500">No roles available to assign.</p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {modalRoleOptions.map((roleName) => {
                const checked = selectedRoles.includes(roleName);
                return (
                  <label
                    key={roleName}
                    className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRoleCheckbox(roleName)}
                      className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-blue-700"
                    />
                    <span className="font-mono text-xs font-medium text-slate-900">{roleName}</span>
                  </label>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingRoles}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {savingRoles ? 'Saving...' : 'Save roles'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Edit Email Modal */}
<Modal
  isOpen={emailUser !== null}
  title={emailUser ? `Edit email: ${emailUser.username}` : 'Edit email'}
  description="The username cannot be changed."
  onClose={() => setEmailUser(null)}
>
  <form noValidate onSubmit={handleSaveEmail} className="space-y-4">
    {emailApiError ? (
      <AlertBanner
        variant="error"
        message={emailApiError}
        onDismiss={() => setEmailApiError(null)}
      />
    ) : null}

    <div>
      <label htmlFor="edit-user-email" className="block text-sm font-medium text-slate-900">
        Email
      </label>
      <input
        id="edit-user-email"
        type="email"
        value={emailValue}
        onChange={(e) => setEmailValue(e.target.value)}
        className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
      />
      {emailFieldError ? (
        <p className="mt-1 text-xs font-medium text-red-700">{emailFieldError}</p>
      ) : null}
    </div>

    <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
      <button
        type="button"
        onClick={() => setEmailUser(null)}
        className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={savingEmail}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
      >
        {savingEmail ? 'Saving...' : 'Save email'}
      </button>
    </div>
  </form>
</Modal>
    </div>
  );
}
