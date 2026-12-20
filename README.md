# Enterprise Access RBAC System

A role-based access control (RBAC) system for managing users, roles and permissions in an organization.
Built as an individual project for the course Project S5 (UFAR, faculty IMA) and as a portfolio project.

Users receive **roles**, roles hold **permissions**, and every protected API endpoint checks the caller's
permissions on the server. Security-relevant actions are written to an **audit log**.

## Repository structure

```
rbac-system/   Spring Boot backend (Java 21, Maven). Also serves the built web interface.
frontend/      React + TypeScript web interface (Vite, Tailwind CSS).
java_file/     First plain-Java prototype of the domain model (Permission, Role, User), before Spring Boot.
```

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Java 21, Spring Boot 4.1.2, Spring Security, Spring Data JPA (Hibernate) |
| Database | Microsoft SQL Server (database `rbac_db`) |
| Authentication | JWT (jjwt 0.12.6), passwords hashed with BCrypt |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Tests | JUnit 5, Mockito (18 unit tests) |
| Build | Maven |

## Features

- Self-registration and login with JWT; passwords stored only as BCrypt hashes
- Admin screens for users, roles and permissions: create, assign roles, assign permissions, edit, activate or deactivate
- Reports page with user, role and permission counts (permission `VIEW_REPORTS`)
- Method-level authorization with `@PreAuthorize("hasAuthority('...')")`
- JSON error responses: 400 (validation), 401 (not authenticated), 403 (no permission), 404 (not found), 409 (duplicate)
- The web interface only shows the menu items and buttons that the logged-in user is allowed to use
- Audit log of logins, failed logins, access denials and every administrative change

## Data model

```
User  --many-to-many-->  Role  --many-to-many-->  Permission
(users, user_roles)      (roles, role_permissions)  (permissions)

AuditLog (audit_logs): timestamp, username, action, details
```

A user's effective permissions are the union of the permissions of all their roles.
An inactive user has no permissions.

## Default roles and permissions

Created at startup by the seed data:

| Role | Permissions |
|---|---|
| `ADMIN` | ASSIGN_PERMISSIONS, ASSIGN_ROLES, CREATE_USER, DEACTIVATE_USER, MANAGE_PERMISSIONS, MANAGE_ROLES, UPDATE_USER, VIEW_AUDIT_LOGS, VIEW_OWN_PROFILE, VIEW_PERMISSIONS, VIEW_ROLES, VIEW_USERS |
| `EMPLOYEE` | VIEW_OWN_PROFILE |
| `MANAGER` | VIEW_REPORTS |

Seeded demo accounts: `admin` (role ADMIN), `employee` (role EMPLOYEE) and `inactive_user` (deactivated).
Their password is the value of `app.seed.password` in your `application.properties`.
New self-registered users get the `EMPLOYEE` role.

| Permission | Description |
|---|---|
| VIEW_OWN_PROFILE | Can view own profile |
| VIEW_USERS | Can view users |
| CREATE_USER | Can create users |
| UPDATE_USER | Can update users |
| DEACTIVATE_USER | Can deactivate users |
| ASSIGN_ROLES | Can assign roles to users |
| VIEW_ROLES | Can view roles |
| MANAGE_ROLES | Can create, update and delete roles |
| ASSIGN_PERMISSIONS | Can assign permissions to roles |
| VIEW_PERMISSIONS | Can view permissions |
| MANAGE_PERMISSIONS | Can create, update and delete permissions |
| VIEW_AUDIT_LOGS | Can view audit logs |
| VIEW_REPORTS | Can view reports |

## REST API

All endpoints except register and login need the header `Authorization: Bearer <token>`.

| Method and path | Required permission | Purpose |
|---|---|---|
| `POST /api/auth/register` | public | Register a new account |
| `POST /api/auth/login` | public | Log in and receive a JWT |
| `GET /api/me` | any logged-in user | Current user with roles and permissions |
| `GET /api/users` | VIEW_USERS | List users |
| `POST /api/users` | CREATE_USER | Create a user |
| `PUT /api/users/{id}` | UPDATE_USER | Change a user's email |
| `PUT /api/users/{id}/roles` | ASSIGN_ROLES | Set a user's roles |
| `PATCH /api/users/{id}/active` | DEACTIVATE_USER | Activate or deactivate a user |
| `GET /api/roles` | VIEW_ROLES | List roles |
| `POST /api/roles` | MANAGE_ROLES | Create a role |
| `PUT /api/roles/{id}` | MANAGE_ROLES | Change a role's description |
| `PUT /api/roles/{id}/permissions` | ASSIGN_PERMISSIONS | Set a role's permissions |
| `GET /api/permissions` | VIEW_PERMISSIONS | List permissions |
| `POST /api/permissions` | MANAGE_PERMISSIONS | Create a permission |
| `PUT /api/permissions/{id}` | MANAGE_PERMISSIONS | Change a permission's description |
| `GET /api/reports/summary` | VIEW_REPORTS | User, role and permission counts |
| `GET /api/audit-logs` | VIEW_AUDIT_LOGS | Latest audit log entries |

Names of users, roles and permissions cannot be edited after creation, because the security rules refer to
them by name. Administrators cannot deactivate their own account.

## Audit log

Recorded actions: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCESS_DENIED`, `USER_REGISTERED`, `USER_CREATED`,
`USER_UPDATED`, `ROLES_ASSIGNED`, `USER_ACTIVATED`, `USER_DEACTIVATED`, `ROLE_CREATED`, `ROLE_UPDATED`,
`PERMISSIONS_ASSIGNED`, `PERMISSION_CREATED`, `PERMISSION_UPDATED`.

Audit entries are written in their own transaction, so an entry such as a failed login is kept even when the
main operation is rolled back.

## Running the project

### Requirements

- Java 21
- Microsoft SQL Server (Express is enough), listening on `localhost:1433`, with an empty database named `rbac_db`
- Node.js and npm (only to rebuild the frontend)

### Steps

1. Create the database `rbac_db` and a SQL Server login that can use it.
2. Go to `rbac-system/src/main/resources/`. Copy `application.example.properties` to a new file named
   `application.properties` and replace every `CHANGE_ME` value (database user and password, seed password,
   and any secret). The real `application.properties` is ignored by Git, so your passwords are never committed.
3. Start the application from IntelliJ (`RbacSystemApplication`) or from the `rbac-system` folder with
   `./mvnw spring-boot:run`.
4. Open <http://localhost:8080> and log in as `admin` with your seed password.

Tables are created automatically at startup, and the default roles, permissions and demo accounts are seeded.

### Rebuilding the frontend

The built interface is already included in `rbac-system/src/main/resources/static`. If you change the frontend,
run these commands from the repository root (PowerShell):

```
cd frontend
npm install
npm run build
cd ..
Remove-Item rbac-system\src\main\resources\static\* -Recurse -Force
Copy-Item frontend\dist\* rbac-system\src\main\resources\static\ -Recurse
```

Then rebuild the backend project and restart the application.

## Tests

```
cd rbac-system
./mvnw test
```

The 18 unit tests (Mockito) cover `UserService`, `RoleService` and `PermissionService`: duplicate detection,
name normalization, password hashing, blocking self-deactivation, description and email edits, not-found
cases and audit entries.

## Known limitations

- A JWT lasts one hour. The effect of deactivating a user on a token that was already issued has not been verified.
- The token is kept in `sessionStorage` in the browser, which is simple but exposed to XSS; a production system
  could use HttpOnly cookies instead.
- Users, roles and permissions cannot be deleted from the interface.
- There are no automated endpoint (integration) tests yet.
