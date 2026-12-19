import type { AuditLog, Permission, Role, User } from '../api';

export type AppRoute =
  | '/login'
  | '/register'
  | '/dashboard'
  | '/users'
  | '/roles'
  | '/permissions'
  | '/audit-logs'
  | '/reports';

const VALID_ROUTES = new Set<AppRoute>([
  '/login',
  '/register',
  '/dashboard',
  '/users',
  '/roles',
  '/permissions',
  '/audit-logs',
  '/reports',
]);

export function parseHashRoute(hash: string, isAuthenticated: boolean): AppRoute {
  const cleaned = hash.replace(/^#/, '').split('?')[0].trim();
  if (!cleaned || cleaned === '/') {
    return isAuthenticated ? '/dashboard' : '/login';
  }
  const normalized = (cleaned.startsWith('/') ? cleaned : `/${cleaned}`) as AppRoute;
  if (!VALID_ROUTES.has(normalized)) {
    return isAuthenticated ? '/dashboard' : '/login';
  }
  if (!isAuthenticated && normalized !== '/login' && normalized !== '/register') {
    return '/login';
  }
  if (isAuthenticated && (normalized === '/login' || normalized === '/register')) {
    return '/dashboard';
  }
  return normalized;
}

export function buildHashRoute(route: AppRoute): string {
  return `#${route}`;
}

export function hasPermission(permissions: readonly string[] | undefined, required: string): boolean {
  if (!permissions || permissions.length === 0) {
    return false;
  }
  return permissions.includes(required);
}

export function sortStrings(items: readonly string[]): string[] {
  return [...items].sort((a, b) => a.localeCompare(b));
}

export function sortUsers(users: readonly User[]): User[] {
  return [...users]
    .map((user) => ({
      ...user,
      roles: sortStrings(user.roles),
    }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export function sortRoles(roles: readonly Role[]): Role[] {
  return [...roles]
    .map((role) => ({
      ...role,
      permissions: sortStrings(role.permissions),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function sortPermissions(permissions: readonly Permission[]): Permission[] {
  return [...permissions].sort((a, b) => a.name.localeCompare(b.name));
}

export function sortAuditLogsNewestFirst(logs: readonly AuditLog[]): AuditLog[] {
  return [...logs].sort((a, b) => {
    const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return b.id - a.id;
  });
}

export function formatLocalDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function validateUsername(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length < 3 || trimmed.length > 50) {
    return 'Username must be between 3 and 50 characters.';
  }
  return null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function validatePassword(value: string, options: { requireMinLength?: boolean } = {}): string | null {
  const { requireMinLength = true } = options;
  if (!value) {
    return 'Password is required.';
  }
  if (requireMinLength && (value.length < 8 || value.length > 100)) {
    return 'Password must be between 8 and 100 characters.';
  }
  if (!requireMinLength && value.length > 100) {
    return 'Password must be at most 100 characters.';
  }
  return null;
}

export function validateResourceName(value: string, label: 'Role name' | 'Permission name'): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return `${label} is required.`;
  }
  if (trimmed.length > 100) {
    return `${label} must be at most 100 characters.`;
  }
  return null;
}

export function validateDescription(value: string): string | null {
  if (value.trim().length > 255) {
    return 'Description must be at most 255 characters.';
  }
  return null;
}
