import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  CalendarPlus,
  FileSpreadsheet,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { UserRole } from '../types/vibely';
import { useVibely } from '../lib/store';
import { PWAInstallButton } from './PWAInstallButton';

interface StaffLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

interface StaffNavItem {
  path: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
}

const STAFF_NAV: StaffNavItem[] = [
  {
    path: '/staff/admin',
    label: 'Event statement',
    icon: ShieldCheck,
    roles: ['administrator'],
  },
  {
    path: '/staff',
    label: 'Overview and events',
    icon: LayoutDashboard,
    roles: ['organizer', 'administrator'],
  },
  {
    path: '/staff/create',
    label: 'Create event',
    icon: CalendarPlus,
    roles: ['organizer', 'administrator'],
  },
  {
    path: '/staff/orders',
    label: 'Orders lookup',
    icon: ReceiptText,
    roles: ['organizer', 'administrator'],
  },
  {
    path: '/staff/check-in',
    label: 'Check-in',
    icon: QrCode,
    roles: ['inspector', 'administrator'],
  },
  {
    path: '/staff/reports',
    label: 'Reports',
    icon: FileSpreadsheet,
    roles: ['administrator'],
  },
  {
    path: '/staff/analytics',
    label: 'Analytics',
    icon: BarChart3,
    roles: ['administrator'],
  },
  {
    path: '/staff/audit',
    label: 'Audit log',
    icon: History,
    roles: ['administrator'],
  },
  {
    path: '/staff/team',
    label: 'Team & roles',
    icon: Users,
    roles: ['administrator'],
  },
];

export function canAccessStaffRoute(role: UserRole | undefined, path: string): boolean {
  if (!role || role === 'customer') return false;
  if (path.startsWith('/staff/admin')) {
    return role === 'administrator';
  }
  if (path === '/staff' || path === '/staff/') {
    return role === 'organizer' || role === 'administrator';
  }
  if (
    path.startsWith('/staff/create') ||
    path.startsWith('/staff/edit/') ||
    path.startsWith('/staff/orders')
  ) {
    return role === 'organizer' || role === 'administrator';
  }
  if (path.startsWith('/staff/check-in')) {
    return role === 'inspector' || role === 'administrator';
  }
  if (
    path.startsWith('/staff/reports') ||
    path.startsWith('/staff/analytics') ||
    path.startsWith('/staff/audit') ||
    path.startsWith('/staff/team')
  ) {
    return role === 'administrator';
  }
  return false;
}

export const StaffLayout: React.FC<StaffLayoutProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  const { currentUser, signOut } = useVibely();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  const visibleNav = currentUser
    ? STAFF_NAV.filter((item) => item.roles.includes(currentUser.role))
    : [];

  const hasAccess = canAccessStaffRoute(currentUser?.role, currentPath);

  const isNavItemActive = (path: string) =>
    path === '/staff'
      ? currentPath === '/staff' || currentPath === '/staff/' || currentPath.startsWith('/staff/edit/')
      : currentPath.startsWith(path);

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0D1614] text-[#F7F5F0]">
      <div className="px-6 py-5 border-b border-[#1F352E] flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#0A5C46] text-white flex items-center justify-center shrink-0">
            <Ticket className="w-4 h-4" aria-hidden="true" />
          </span>
          <span>
            <span className="font-display text-lg font-extrabold tracking-tight block leading-tight">
              Vibely
            </span>
            <span className="text-[11px] font-medium text-[#A9BEB7] capitalize block">
              {currentUser?.role ?? 'Staff'} workspace
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close staff menu"
          className="lg:hidden p-1.5 rounded-lg text-[#A9BEB7] hover:text-[#F7F5F0] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Staff navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                onNavigate(item.path);
              }}
              className={`relative w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors text-left whitespace-nowrap cursor-pointer ${
                active
                  ? 'text-white'
                  : 'text-[#A9BEB7] hover:text-[#F7F5F0] hover:bg-[#14221E]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="staff-nav-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-[#0A5C46]"
                />
              )}
              <Icon className="w-4 h-4 shrink-0 relative z-10" aria-hidden="true" />
              <span className="truncate relative z-10">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#1F352E] space-y-2">
        <PWAInstallButton variant="dark" />
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/roles');
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#14221E] border border-[#1F352E] text-xs font-bold text-[#6EE7B7] hover:border-[#34D399] transition-colors min-h-[40px] cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          Role portals
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/demo');
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#1F352E] text-xs font-bold text-[#F7F5F0] hover:border-[#34D399] hover:text-[#34D399] transition-colors min-h-[40px] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to storefront
        </button>
        {currentUser && (
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              void signOut();
              onNavigate('/');
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-[#A9BEB7] hover:text-[#FF8A8A] transition-colors min-h-[38px] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[var(--v-bg)] text-[var(--v-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0A5C46] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div className="flex-1 flex">
        {/* Desktop Full Sidebar (>= 1024px) — static/sticky to left viewport during scroll */}
        <aside className="hidden lg:block w-[260px] shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden">
          {renderSidebarContent()}
        </aside>

        {/* Tablet Compact Icon Rail (768px - 1023px) — static/sticky to left viewport during scroll */}
        <aside
          aria-label="Tablet quick navigation"
          className="hidden md:flex lg:hidden w-[72px] shrink-0 md:sticky md:top-0 md:h-screen overflow-y-auto flex-col items-center bg-[#0D1614] text-[#F7F5F0] border-r border-[#1F352E] py-4 justify-between"
        >
          <div className="flex flex-col items-center gap-3 w-full px-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              title="Vibely Landing"
              aria-label="Vibely Landing"
              className="w-10 h-10 rounded-xl bg-[#0A5C46] text-white flex items-center justify-center shrink-0 mb-2 cursor-pointer"
            >
              <Ticket className="w-5 h-5" aria-hidden="true" />
            </button>
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  title={item.label}
                  aria-label={item.label}
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0A5C46] text-white'
                      : 'text-[#A9BEB7] hover:text-white hover:bg-[#14221E]'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2 px-2">
            <button
              type="button"
              onClick={() => onNavigate('/roles')}
              title="Role portals"
              aria-label="Role portals"
              className="w-11 h-11 rounded-xl flex items-center justify-center text-[#6EE7B7] hover:bg-[#14221E] cursor-pointer"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              title="Back to storefront"
              aria-label="Back to storefront"
              className="w-11 h-11 rounded-xl flex items-center justify-center text-[#A9BEB7] hover:text-white hover:bg-[#14221E] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Mobile / Tablet Slide-Over Drawer */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Staff navigation menu"
          >
            <div className="w-[260px] h-full">{renderSidebarContent()}</div>
            <div
              className="flex-1 bg-[#0D1614]/60 backdrop-blur-sm"
              onClick={() => setSidebarOpen(false)}
            />
          </div>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 bg-[var(--v-surface)]/95 backdrop-blur-md border-b border-[var(--v-hairline)] px-4 sm:px-8 h-14 md:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open staff menu"
                className="lg:hidden p-2 rounded-xl border border-[var(--v-hairline)] text-[var(--v-text)] min-w-[40px] min-h-[40px] inline-flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <span className="font-display text-base font-bold text-[var(--v-text)] truncate">
                {currentUser?.role === 'administrator' ? 'Event Statement' : 'Staff Console'}
              </span>
            </div>

            {currentUser && (
              <div className="flex items-center gap-2 sm:gap-3 text-xs shrink-0">
                <span className="text-[var(--v-muted)] hidden sm:inline truncate max-w-[180px]">
                  {currentUser.email}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/roles')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D1614] text-[#F7F5F0] font-bold capitalize hover:bg-[var(--v-primary)] transition-colors cursor-pointer"
                >
                  {currentUser.role}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
                    onNavigate('/');
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--v-hairline)] text-[var(--v-text)] font-semibold hover:border-[var(--v-primary)] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            )}
          </header>

          <main id="main-content" className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 md:pb-6 lg:p-8 max-w-[1240px] w-full mx-auto">
            {hasAccess ? (
              children
            ) : (
              <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-8 sm:p-10 text-center max-w-lg mx-auto mt-8">
                <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" aria-hidden="true" />
                <h1 className="font-display text-2xl font-bold text-[var(--v-text)] mt-3">
                  Staff permission required
                </h1>
                <p className="text-sm text-[var(--v-muted)] mt-2">
                  {currentUser
                    ? `Your current role (${currentUser.role}) cannot access this section. Open Role portals to switch workspace or return to your permitted view.`
                    : 'Sign in with a staff account (Organizer, Inspector, or Administrator) to continue.'}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/roles')}
                    className="px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[44px] hover:bg-[var(--v-primary-hover)] transition-colors cursor-pointer"
                  >
                    Open role portals
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/demo')}
                    className="px-6 py-3 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-surface)] text-[var(--v-text)] text-sm font-bold min-h-[44px] hover:border-[var(--v-primary)] transition-colors cursor-pointer"
                  >
                    Back to storefront
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Staff Mobile Bottom Dock (< md) */}
      {currentUser && currentUser.role !== 'customer' && (
        <nav
          aria-label="Mobile staff bottom navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D1614]/95 backdrop-blur-lg border-t border-[#1F352E] shadow-[0_-6px_24px_-10px_rgba(0,0,0,0.4)] pb-[env(safe-area-inset-bottom)] no-print"
        >
          <div className="max-w-md mx-auto grid grid-cols-4 items-center h-[56px] px-2 gap-1 text-[#A9BEB7]">
            {(currentUser.role === 'administrator'
              ? [
                  { path: '/staff/admin', label: 'Statement', icon: ShieldCheck },
                  { path: '/staff', label: 'Events', icon: LayoutDashboard },
                  { path: '/staff/check-in', label: 'Gate QR', icon: QrCode },
                ]
              : currentUser.role === 'inspector'
              ? [
                  { path: '/staff/check-in', label: 'Gate QR', icon: QrCode },
                  { path: '/roles', label: 'Portals', icon: KeyRound },
                  { path: '/demo', label: 'Storefront', icon: ArrowLeft },
                ]
              : [
                  { path: '/staff', label: 'Events', icon: LayoutDashboard },
                  { path: '/staff/create', label: 'Create', icon: CalendarPlus },
                  { path: '/staff/orders', label: 'Orders', icon: ReceiptText },
                ]
            ).map((item) => {
              const Icon = item.icon;
              const active =
                item.path.startsWith('/staff') ? isNavItemActive(item.path) : currentPath.startsWith(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex flex-col items-center justify-center h-full min-w-[44px] rounded-xl transition-all duration-150 active:scale-[0.96] cursor-pointer"
                >
                  {active && (
                    <span className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#34D399]" />
                  )}
                  <span
                    className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl ${
                      active ? 'bg-[#0A5C46]/35 text-[#6EE7B7]' : 'text-[#A9BEB7] hover:text-white'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span className={`text-[11px] leading-none whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
                      {item.label}
                    </span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="relative flex flex-col items-center justify-center h-full min-w-[44px] rounded-xl text-[#A9BEB7] hover:text-white active:scale-[0.96] transition-all cursor-pointer"
            >
              <span className="flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl">
                <Menu className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">More</span>
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
