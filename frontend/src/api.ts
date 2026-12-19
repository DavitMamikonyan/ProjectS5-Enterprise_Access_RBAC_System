export interface User {
  id: number;
  username: string;
  email: string;
  active: boolean;
  roles: string[];
}

export interface CurrentUser {
  id: number;
  username: string;
  email: string;
  active: boolean;
  roles: string[];
  permissions: string[];
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  user: User;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface Permission {
  id: number;
  name: string;
  description: string | null;
}

export interface AuditLog {
  id: number;
  createdAt: string;
  username: string;
  action: string;
  details: string | null;
}

export interface ApiError {
  status: number;
  message: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
}

export interface CreateRoleRequest {
  name: string;
  description?: string;
}

export interface CreatePermissionRequest {
  name: string;
  description?: string;
}

export class ApiRequestError extends Error implements ApiError {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

const TOKEN_STORAGE_KEY = 'rbac_auth_token';

function readStoredToken(): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

let inMemoryToken: string | null = readStoredToken();

const unauthorizedListeners = new Set<() => void>();

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function getToken(): string | null {
  if (inMemoryToken) {
    return inMemoryToken;
  }
  const stored = readStoredToken();
  inMemoryToken = stored;
  return stored;
}

export function setToken(token: string): void {
  inMemoryToken = token;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage quota / private mode restrictions; in-memory token still works.
  }
}

export function clearToken(): void {
  inMemoryToken = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors.
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  isLogin?: boolean;
}

async function parseErrorBody(res: Response): Promise<Partial<ApiError> | null> {
  try {
    const raw = await res.text();
    if (!raw || !raw.trim()) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Partial<ApiError>;
    }
    return null;
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, isLogin = false } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errorBody = await parseErrorBody(res);

    if (res.status === 401 && !isLogin) {
      clearToken();
      unauthorizedListeners.forEach((listener) => listener());
      if (typeof window !== 'undefined' && window.location.hash !== '#/login') {
        window.location.hash = '#/login';
      }
      const message =
        typeof errorBody?.message === 'string' && errorBody.message.trim()
          ? errorBody.message
          : 'Unauthorized';
      throw new ApiRequestError(401, message);
    }

    if (res.status === 403) {
      throw new ApiRequestError(403, 'Access denied');
    }

    const message =
      typeof errorBody?.message === 'string' && errorBody.message.trim()
        ? errorBody.message
        : res.status === 401
          ? 'Invalid username or password'
          : res.statusText || `Request failed (${res.status})`;

    throw new ApiRequestError(
      typeof errorBody?.status === 'number' ? errorBody.status : res.status,
      message
    );
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export async function register(payload: RegisterRequest): Promise<User> {
  return request<User>('/api/auth/register', {
    method: 'POST',
    body: payload,
  });
}

export async function login(payload: LoginRequest): Promise<LoginResponse> {
  const data = await request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    isLogin: true,
  });
  setToken(data.token);
  return data;
}

export async function getMe(): Promise<CurrentUser> {
  return request<CurrentUser>('/api/me');
}

export async function getUsers(): Promise<User[]> {
  return request<User[]>('/api/users');
}

export async function createUser(payload: CreateUserRequest): Promise<User> {
  return request<User>('/api/users', {
    method: 'POST',
    body: payload,
  });
}

export async function assignUserRoles(id: number, roles: string[]): Promise<User> {
  return request<User>(`/api/users/${id}/roles`, {
    method: 'PUT',
    body: { roles },
  });
}

export async function setUserActive(id: number, active: boolean): Promise<User> {
  return request<User>(`/api/users/${id}/active`, {
    method: 'PATCH',
    body: { active },
  });
}

export async function getRoles(): Promise<Role[]> {
  return request<Role[]>('/api/roles');
}

export async function createRole(payload: CreateRoleRequest): Promise<Role> {
  return request<Role>('/api/roles', {
    method: 'POST',
    body: payload,
  });
}

export async function assignRolePermissions(id: number, permissions: string[]): Promise<Role> {
  return request<Role>(`/api/roles/${id}/permissions`, {
    method: 'PUT',
    body: { permissions },
  });
}

export async function getPermissions(): Promise<Permission[]> {
  return request<Permission[]>('/api/permissions');
}

export async function createPermission(payload: CreatePermissionRequest): Promise<Permission> {
  return request<Permission>('/api/permissions', {
    method: 'POST',
    body: payload,
  });
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  return request<AuditLog[]>('/api/audit-logs');
}

export async function updateUserEmail(id: number, email: string): Promise<User> {
  return request<User>(`/api/users/${id}`, {
    method: 'PUT',
    body: { email },
  });
}

export async function updateRoleDescription(id: number, description: string): Promise<Role> {
  return request<Role>(`/api/roles/${id}`, {
    method: 'PUT',
    body: { description },
  });
}

export async function updatePermissionDescription(id: number, description: string): Promise<Permission> {
  return request<Permission>(`/api/permissions/${id}`, {
    method: 'PUT',
    body: { description },
  });
}

export interface ReportSummary {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalRoles: number;
  totalPermissions: number;
  usersPerRole: Record<string, number>;
}

export async function getReportSummary(): Promise<ReportSummary> {
  return request<ReportSummary>('/api/reports/summary');
}