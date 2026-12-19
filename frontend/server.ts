import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

interface StoredUser {
  id: number;
  username: string;
  email: string;
  passwordHash: string;
  active: boolean;
  roles: string[];
}

interface StoredRole {
  id: number;
  name: string;
  description: string | null;
  permissions: string[];
}

interface StoredPermission {
  id: number;
  name: string;
  description: string | null;
}

interface AuditLogEntry {
  id: number;
  createdAt: string;
  username: string;
  action: string;
  details: string | null;
}

interface PublicUser {
  id: number;
  username: string;
  email: string;
  active: boolean;
  roles: string[];
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authPermissions?: string[];
}

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 3600;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function signJwt(user: StoredUser): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: String(user.id),
      username: user.username,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(signingInput).digest();
  return `${signingInput}.${base64UrlEncode(sig)}`;
}

function verifyJwt(token: string): { sub: string; username: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [headerPart, payloadPart, sigPart] = parts;
  const signingInput = `${headerPart}.${payloadPart}`;
  const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(signingInput).digest();
  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecode(sigPart);
  } catch {
    return null;
  }
  if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(payloadPart).toString('utf8')) as {
      sub?: unknown;
      username?: unknown;
      exp?: unknown;
    };
    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now
    ) {
      return null;
    }
    return { sub: payload.sub, username: payload.username, exp: payload.exp };
  } catch {
    return null;
  }
}

const permissionsStore: StoredPermission[] = [
  { id: 1, name: 'VIEW_OWN_PROFILE', description: 'View own profile and effective permissions' },
  { id: 2, name: 'VIEW_USERS', description: 'List user accounts' },
  { id: 3, name: 'CREATE_USER', description: 'Create new user accounts' },
  { id: 4, name: 'ASSIGN_ROLES', description: 'Assign roles to users' },
  { id: 5, name: 'DEACTIVATE_USER', description: 'Activate or deactivate user accounts' },
  { id: 6, name: 'VIEW_ROLES', description: 'View role definitions' },
  { id: 7, name: 'MANAGE_ROLES', description: 'Create new roles' },
  { id: 8, name: 'ASSIGN_PERMISSIONS', description: 'Assign permissions to roles' },
  { id: 9, name: 'VIEW_PERMISSIONS', description: 'View permission definitions' },
  { id: 10, name: 'MANAGE_PERMISSIONS', description: 'Create new permissions' },
  { id: 11, name: 'VIEW_AUDIT_LOGS', description: 'View security audit logs' },
];

const rolesStore: StoredRole[] = [
  {
    id: 1,
    name: 'ADMIN',
    description: 'Full administrative access across users, roles, permissions, and audit logs',
    permissions: permissionsStore.map((p) => p.name),
  },
  {
    id: 2,
    name: 'EMPLOYEE',
    description: 'Standard employee role with self-profile access',
    permissions: ['VIEW_OWN_PROFILE'],
  },
];

const usersStore: StoredUser[] = [
  {
    id: 1,
    username: 'admin',
    email: 'admin@example.com',
    passwordHash: hashPassword('admin1234'),
    active: true,
    roles: ['ADMIN'],
  },
  {
    id: 2,
    username: 'employee',
    email: 'employee@example.com',
    passwordHash: hashPassword('employee1234'),
    active: true,
    roles: ['EMPLOYEE'],
  },
  {
    id: 3,
    username: 'inactive_user',
    email: 'inactive_user@example.com',
    passwordHash: hashPassword('user1234'),
    active: false,
    roles: ['EMPLOYEE'],
  },
];

const auditLogsStore: AuditLogEntry[] = [
  {
    id: 1,
    createdAt: new Date().toISOString(),
    username: 'system',
    action: 'SEED_RBAC',
    details: 'Initialized default roles, permissions, and demo accounts',
  },
];

let nextUserId = 4;
let nextRoleId = 3;
let nextPermissionId = 12;
let nextAuditLogId = 2;

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    active: user.active,
    roles: [...user.roles],
  };
}

function getEffectivePermissions(user: StoredUser): string[] {
  const permSet = new Set<string>();
  for (const roleName of user.roles) {
    const role = rolesStore.find((r) => r.name === roleName);
    if (role) {
      for (const perm of role.permissions) {
        permSet.add(perm);
      }
    }
  }
  return Array.from(permSet);
}

function recordAudit(username: string, action: string, details: string | null = null): void {
  auditLogsStore.unshift({
    id: nextAuditLogId++,
    createdAt: new Date().toISOString(),
    username,
    action,
    details,
  });
  if (auditLogsStore.length > 200) {
    auditLogsStore.length = 200;
  }
}

function sendError(res: Response, status: number, message: string): void {
  res.status(status).json({ status, message });
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).end();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).end();
    return;
  }
  const userId = Number(payload.sub);
  const user = usersStore.find((u) => u.id === userId && u.username === payload.username);
  if (!user || !user.active) {
    res.status(401).end();
    return;
  }
  req.authUser = user;
  req.authPermissions = getEffectivePermissions(user);
  next();
}

function requirePermission(permission: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authPermissions?.includes(permission)) {
      sendError(res, 403, 'Access denied');
      return;
    }
    next();
  };
}

function validateUserRegistrationPayload(body: unknown): {
  error?: string;
  username?: string;
  email?: string;
  password?: string;
} {
  if (!body || typeof body !== 'object') {
    return { error: 'Request body must be a JSON object' };
  }
  const { username, email, password } = body as Record<string, unknown>;
  if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 50) {
    return { error: 'username: size must be between 3 and 50' };
  }
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return { error: 'email: must be a well-formed email address' };
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
    return { error: 'password: size must be between 8 and 100' };
  }
  return {
    username: username.trim(),
    email: email.trim(),
    password,
  };
}

export function createApiRouter() {
  const api = express.Router();
  api.use(express.json());

  api.post('/auth/register', (req: Request, res: Response) => {
    const parsed = validateUserRegistrationPayload(req.body);
    if (parsed.error || !parsed.username || !parsed.email || !parsed.password) {
      sendError(res, 400, parsed.error || 'Invalid registration payload');
      return;
    }

    const usernameLower = parsed.username.toLowerCase();
    const emailLower = parsed.email.toLowerCase();

    if (usersStore.some((u) => u.username.toLowerCase() === usernameLower)) {
      sendError(res, 409, 'Username already taken');
      return;
    }
    if (usersStore.some((u) => u.email.toLowerCase() === emailLower)) {
      sendError(res, 409, 'Email already taken');
      return;
    }

    const created: StoredUser = {
      id: nextUserId++,
      username: parsed.username,
      email: parsed.email,
      passwordHash: hashPassword(parsed.password),
      active: true,
      roles: ['EMPLOYEE'],
    };
    usersStore.push(created);
    recordAudit(created.username, 'REGISTER', `Registered user ${created.username}`);
    res.status(201).json(toPublicUser(created));
  });

  api.post('/auth/login', (req: Request, res: Response) => {
    if (!req.body || typeof req.body !== 'object') {
      sendError(res, 400, 'Request body must be a JSON object');
      return;
    }
    const { username, password } = req.body as Record<string, unknown>;
    if (typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 50) {
      sendError(res, 400, 'username: size must be between 3 and 50');
      return;
    }
    if (typeof password !== 'string' || password.length < 1 || password.length > 100) {
      sendError(res, 400, 'password: must not be blank');
      return;
    }

    const trimmedUsername = username.trim();
    const user = usersStore.find((u) => u.username === trimmedUsername);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      sendError(res, 401, 'Invalid username or password');
      return;
    }
    if (!user.active) {
      sendError(res, 401, 'Account is deactivated');
      return;
    }

    const token = signJwt(user);
    recordAudit(user.username, 'LOGIN', 'User signed in');
    res.status(200).json({
      token,
      tokenType: 'Bearer',
      user: toPublicUser(user),
    });
  });

  api.get('/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    res.status(200).json({
      ...toPublicUser(user),
      permissions: req.authPermissions ?? [],
    });
  });

  api.get('/users', requireAuth, requirePermission('VIEW_USERS'), (_req, res: Response) => {
    res.status(200).json(usersStore.map(toPublicUser));
  });

  api.post(
    '/users',
    requireAuth,
    requirePermission('CREATE_USER'),
    (req: AuthenticatedRequest, res: Response) => {
      const parsed = validateUserRegistrationPayload(req.body);
      if (parsed.error || !parsed.username || !parsed.email || !parsed.password) {
        sendError(res, 400, parsed.error || 'Invalid user payload');
        return;
      }

      const usernameLower = parsed.username.toLowerCase();
      const emailLower = parsed.email.toLowerCase();

      if (usersStore.some((u) => u.username.toLowerCase() === usernameLower)) {
        sendError(res, 409, 'Username already taken');
        return;
      }
      if (usersStore.some((u) => u.email.toLowerCase() === emailLower)) {
        sendError(res, 409, 'Email already taken');
        return;
      }

      const created: StoredUser = {
        id: nextUserId++,
        username: parsed.username,
        email: parsed.email,
        passwordHash: hashPassword(parsed.password),
        active: true,
        roles: ['EMPLOYEE'],
      };
      usersStore.push(created);
      recordAudit(req.authUser!.username, 'CREATE_USER', `Created user ${created.username}`);
      res.status(201).json(toPublicUser(created));
    }
  );

  api.put(
    '/users/:id/roles',
    requireAuth,
    requirePermission('ASSIGN_ROLES'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const user = Number.isInteger(id) ? usersStore.find((u) => u.id === id) : undefined;
      if (!user) {
        sendError(res, 404, 'User not found');
        return;
      }

      const roles = (req.body as { roles?: unknown } | undefined)?.roles;
      if (!Array.isArray(roles) || !roles.every((r) => typeof r === 'string')) {
        sendError(res, 400, 'roles: must be an array of role names');
        return;
      }

      const normalizedRoles: string[] = [];
      for (const rawRole of roles) {
        const upper = rawRole.trim().toUpperCase();
        const found = rolesStore.find((r) => r.name === upper);
        if (!found) {
          sendError(res, 404, 'Role not found');
          return;
        }
        if (!normalizedRoles.includes(found.name)) {
          normalizedRoles.push(found.name);
        }
      }

      user.roles = normalizedRoles;
      recordAudit(
        req.authUser!.username,
        'ASSIGN_ROLES',
        `Assigned [${normalizedRoles.join(', ')}] to ${user.username}`
      );
      res.status(200).json(toPublicUser(user));
    }
  );

  api.patch(
    '/users/:id/active',
    requireAuth,
    requirePermission('DEACTIVATE_USER'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const user = Number.isInteger(id) ? usersStore.find((u) => u.id === id) : undefined;
      if (!user) {
        sendError(res, 404, 'User not found');
        return;
      }

      const active = (req.body as { active?: unknown } | undefined)?.active;
      if (typeof active !== 'boolean') {
        sendError(res, 400, 'active: must be a boolean');
        return;
      }

      if (user.id === req.authUser!.id && active === false) {
        sendError(res, 400, 'Cannot deactivate your own account');
        return;
      }

      user.active = active;
      recordAudit(
        req.authUser!.username,
        active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
        `${active ? 'Activated' : 'Deactivated'} user ${user.username}`
      );
      res.status(200).json(toPublicUser(user));
    }
  );

  api.get('/roles', requireAuth, requirePermission('VIEW_ROLES'), (_req, res: Response) => {
    res.status(200).json(
      rolesStore.map((r) => ({
        ...r,
        permissions: [...r.permissions],
      }))
    );
  });

  api.post(
    '/roles',
    requireAuth,
    requirePermission('MANAGE_ROLES'),
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.body || typeof req.body !== 'object') {
        sendError(res, 400, 'Request body must be a JSON object');
        return;
      }
      const { name, description } = req.body as Record<string, unknown>;
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
        sendError(res, 400, 'name: must be between 1 and 100 characters');
        return;
      }
      if (description !== undefined && description !== null) {
        if (typeof description !== 'string' || description.trim().length > 255) {
          sendError(res, 400, 'description: size must be at most 255');
          return;
        }
      }

      const normalizedName = name.trim().toUpperCase();
      if (rolesStore.some((r) => r.name === normalizedName)) {
        sendError(res, 409, 'Role already exists');
        return;
      }

      const trimmedDesc = typeof description === 'string' && description.trim() ? description.trim() : null;
      const created: StoredRole = {
        id: nextRoleId++,
        name: normalizedName,
        description: trimmedDesc,
        permissions: [],
      };
      rolesStore.push(created);
      recordAudit(req.authUser!.username, 'CREATE_ROLE', `Created role ${created.name}`);
      res.status(201).json({ ...created, permissions: [] });
    }
  );

  api.put(
    '/roles/:id/permissions',
    requireAuth,
    requirePermission('ASSIGN_PERMISSIONS'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = Number(req.params.id);
      const role = Number.isInteger(id) ? rolesStore.find((r) => r.id === id) : undefined;
      if (!role) {
        sendError(res, 404, 'Role not found');
        return;
      }

      const permissions = (req.body as { permissions?: unknown } | undefined)?.permissions;
      if (!Array.isArray(permissions) || !permissions.every((p) => typeof p === 'string')) {
        sendError(res, 400, 'permissions: must be an array of permission names');
        return;
      }

      const normalizedPerms: string[] = [];
      for (const rawPerm of permissions) {
        const upper = rawPerm.trim().toUpperCase();
        const found = permissionsStore.find((p) => p.name === upper);
        if (!found) {
          sendError(res, 404, 'Permission not found');
          return;
        }
        if (!normalizedPerms.includes(found.name)) {
          normalizedPerms.push(found.name);
        }
      }

      role.permissions = normalizedPerms;
      recordAudit(
        req.authUser!.username,
        'ASSIGN_PERMISSIONS',
        `Updated permissions on ${role.name} (${normalizedPerms.length})`
      );
      res.status(200).json({ ...role, permissions: [...role.permissions] });
    }
  );

  api.get(
    '/permissions',
    requireAuth,
    requirePermission('VIEW_PERMISSIONS'),
    (_req, res: Response) => {
      res.status(200).json(permissionsStore.map((p) => ({ ...p })));
    }
  );

  api.post(
    '/permissions',
    requireAuth,
    requirePermission('MANAGE_PERMISSIONS'),
    (req: AuthenticatedRequest, res: Response) => {
      if (!req.body || typeof req.body !== 'object') {
        sendError(res, 400, 'Request body must be a JSON object');
        return;
      }
      const { name, description } = req.body as Record<string, unknown>;
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
        sendError(res, 400, 'name: must be between 1 and 100 characters');
        return;
      }
      if (description !== undefined && description !== null) {
        if (typeof description !== 'string' || description.trim().length > 255) {
          sendError(res, 400, 'description: size must be at most 255');
          return;
        }
      }

      const normalizedName = name.trim().toUpperCase();
      if (permissionsStore.some((p) => p.name === normalizedName)) {
        sendError(res, 409, 'Permission already exists');
        return;
      }

      const trimmedDesc = typeof description === 'string' && description.trim() ? description.trim() : null;
      const created: StoredPermission = {
        id: nextPermissionId++,
        name: normalizedName,
        description: trimmedDesc,
      };
      permissionsStore.push(created);
      recordAudit(
        req.authUser!.username,
        'CREATE_PERMISSION',
        `Created permission ${created.name}`
      );
      res.status(201).json({ ...created });
    }
  );

  api.get(
    '/audit-logs',
    requireAuth,
    requirePermission('VIEW_AUDIT_LOGS'),
    (_req, res: Response) => {
      res.status(200).json(auditLogsStore.slice(0, 200));
    }
  );

  api.use((_req, res: Response) => {
    sendError(res, 404, 'Not found');
  });

  api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError) {
      sendError(res, 400, 'Invalid JSON request body');
      return;
    }
    sendError(res, 500, 'Internal server error');
  });

  return api;
}

async function startServer() {
  const app = express();
  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isEntrypoint) {
  void startServer();
}
