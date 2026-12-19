import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHashRoute,
  formatLocalDateTime,
  hasPermission,
  parseHashRoute,
  sortAuditLogsNewestFirst,
  sortPermissions,
  sortRoles,
  sortStrings,
  sortUsers,
  validateDescription,
  validateEmail,
  validatePassword,
  validateResourceName,
  validateUsername,
} from './rbac';

test('parseHashRoute handles authenticated and unauthenticated redirects', () => {
  assert.equal(parseHashRoute('', false), '/login');
  assert.equal(parseHashRoute('#/', false), '/login');
  assert.equal(parseHashRoute('#/users', false), '/login');
  assert.equal(parseHashRoute('#/register', false), '/register');
  assert.equal(parseHashRoute('#/unknown', false), '/login');

  assert.equal(parseHashRoute('', true), '/dashboard');
  assert.equal(parseHashRoute('#/login', true), '/dashboard');
  assert.equal(parseHashRoute('#/register', true), '/dashboard');
  assert.equal(parseHashRoute('#/users', true), '/users');
  assert.equal(parseHashRoute('#/audit-logs', true), '/audit-logs');
  assert.equal(parseHashRoute('#/nonexistent', true), '/dashboard');
  assert.equal(buildHashRoute('/roles'), '#/roles');
});

test('hasPermission checks exact permission presence', () => {
  const perms = ['VIEW_USERS', 'CREATE_USER'];
  assert.equal(hasPermission(perms, 'VIEW_USERS'), true);
  assert.equal(hasPermission(perms, 'MANAGE_ROLES'), false);
  assert.equal(hasPermission(undefined, 'VIEW_USERS'), false);
});

test('sorting helpers deterministically sort unordered server arrays', () => {
  assert.deepEqual(sortStrings(['EMPLOYEE', 'ADMIN', 'AUDITOR']), ['ADMIN', 'AUDITOR', 'EMPLOYEE']);

  const sortedUsers = sortUsers([
    { id: 2, username: 'zoe', email: 'z@ex.com', active: true, roles: ['EMPLOYEE', 'ADMIN'] },
    { id: 1, username: 'alice', email: 'a@ex.com', active: false, roles: ['VIEWER'] },
  ]);
  assert.deepEqual(
    sortedUsers.map((u) => u.username),
    ['alice', 'zoe']
  );
  assert.deepEqual(sortedUsers[1].roles, ['ADMIN', 'EMPLOYEE']);

  const sortedRoles = sortRoles([
    { id: 2, name: 'EMPLOYEE', description: null, permissions: ['VIEW_OWN_PROFILE', 'EDIT_PROFILE'] },
    { id: 1, name: 'ADMIN', description: 'All access', permissions: ['VIEW_USERS', 'CREATE_USER'] },
  ]);
  assert.deepEqual(
    sortedRoles.map((r) => r.name),
    ['ADMIN', 'EMPLOYEE']
  );
  assert.deepEqual(sortedRoles[0].permissions, ['CREATE_USER', 'VIEW_USERS']);

  const sortedPerms = sortPermissions([
    { id: 2, name: 'VIEW_USERS', description: null },
    { id: 1, name: 'ASSIGN_ROLES', description: null },
  ]);
  assert.deepEqual(
    sortedPerms.map((p) => p.name),
    ['ASSIGN_ROLES', 'VIEW_USERS']
  );
});

test('sortAuditLogsNewestFirst preserves descending chronological order', () => {
  const logs = sortAuditLogsNewestFirst([
    { id: 1, createdAt: '2026-11-24T10:00:00.000Z', username: 'admin', action: 'LOGIN', details: null },
    { id: 2, createdAt: '2026-11-24T12:34:10.524Z', username: 'admin', action: 'CREATE_USER', details: 'alice' },
    { id: 3, createdAt: '2026-11-24T11:15:00.000Z', username: 'admin', action: 'ASSIGN_ROLES', details: null },
  ]);
  assert.deepEqual(
    logs.map((l) => l.id),
    [2, 3, 1]
  );
});

test('formatLocalDateTime formats valid ISO timestamps and passes through invalid strings', () => {
  const formatted = formatLocalDateTime('2026-11-24T12:34:10.524Z');
  assert.ok(formatted.includes('2026'));
  assert.equal(formatLocalDateTime('not-a-date'), 'not-a-date');
});

test('form validation enforces prompt rules', () => {
  assert.ok(validateUsername('ab') !== null);
  assert.equal(validateUsername('abc'), null);
  assert.ok(validateUsername('a'.repeat(51)) !== null);

  assert.ok(validateEmail('') !== null);
  assert.ok(validateEmail('bad-email') !== null);
  assert.equal(validateEmail('admin@example.com'), null);

  assert.ok(validatePassword('short') !== null);
  assert.equal(validatePassword('password123'), null);
  assert.ok(validatePassword('a'.repeat(101)) !== null);
  assert.equal(validatePassword('admin', { requireMinLength: false }), null);

  assert.ok(validateResourceName('   ', 'Role name') !== null);
  assert.equal(validateResourceName('AUDITOR', 'Role name'), null);
  assert.ok(validateResourceName('X'.repeat(101), 'Permission name') !== null);

  assert.equal(validateDescription('Short description'), null);
  assert.ok(validateDescription('D'.repeat(256)) !== null);
});
