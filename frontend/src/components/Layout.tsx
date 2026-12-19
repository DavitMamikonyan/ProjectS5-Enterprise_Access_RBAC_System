import { useState, type ReactNode } from 'react';
import {
  ClipboardList,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Users,
  X,
} from 'lucide-react';
import type { CurrentUser } from '../api';
import { buildHashRoute, hasPermission, type AppRoute } from '../utils/rbac';

interface LayoutProps {
  currentUser: CurrentUser;
  currentRoute: AppRoute;
  onLogout: () => void;
  children: ReactNode;
}

interface NavItem {
  route: AppRoute;
  label: string;
  permission?: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { route: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: '/users', label: 'Users', permission: 'VIEW_USERS', icon: Users },
  { route: '/roles', label: 'Roles', permission: 'VIEW_ROLES', icon: Shield },
  { route: '/permissions', label: 'Permissions', permission: 'VIEW_PERMISSIONS', icon: KeyRound },
  { route: '/audit-logs', label: 'Audit Log', permission: 'VIEW_AUDIT_LOGS', icon: FileText },
  { route: '/reports', label: 'Reports', permission: 'VIEW_REPORTS', icon: ClipboardList },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/login': 'Sign In',
  '/register': 'Create Account',
  '/dashboard': 'Dashboard',
  '/users': 'Users',
  '/roles': 'Roles',
  '/permissions': 'Permissions',
  '/audit-logs': 'Audit Log',
  '/reports': 'Reports',
};

export function Layout({ currentUser, currentRoute, onLogout, children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(currentUser.permissions, item.permission)
  );

  const currentTitle = ROUTE_TITLES[currentRoute] ?? 'Dashboard';

  const navContent = (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentRoute === item.route;
        return (
          <a
            key={item.route}
            href={buildHashRoute(item.route)}
            onClick={() => setMobileMenuOpen(false)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 transition-colors duration-100 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </a>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-6">
          <a
            href={buildHashRoute('/dashboard')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Access Control
          </a>
        </div>
        {navContent}
        <div className="border-t border-slate-200 px-5 py-4">
          <p className="truncate text-sm font-medium text-slate-900">{currentUser.username}</p>
          <p className="truncate text-xs text-slate-500">{currentUser.email}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setMobileMenuOpen(false);
            }
          }}
        >
          <div className="fixed inset-0 bg-slate-950/40" aria-hidden="true" />
          <aside className="relative z-50 flex w-64 max-w-[80vw] flex-col border-r border-slate-200 bg-white">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
                Access Control
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between gap-6 border-b border-slate-200 bg-white px-4 sm:px-8 lg:h-16">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 whitespace-nowrap">
              <span className="hidden sm:inline">Console</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden text-sm text-slate-600 sm:inline whitespace-nowrap">
              {currentUser.username}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
