import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUp,
  Compass,
  Home,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Store,
  Ticket,
  User,
  X,
} from 'lucide-react';
import { useVibely } from '../lib/store';
import { ActiveHoldBanner } from './ActiveHoldBanner';
import { PWAInstallButton } from './PWAInstallButton';

interface StorefrontLayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export const StorefrontLayout: React.FC<StorefrontLayoutProps> = ({
  currentPath,
  onNavigate,
  children,
}) => {
  const { currentUser, signOut, getTicketsForUser } = useVibely();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const activeTicketCount = getTicketsForUser(currentUser).filter((t) => t.status === 'active').length;

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      setShowBackToTop(y > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const isStaff = currentUser && currentUser.role !== 'customer';
  const isEventDetail = currentPath.startsWith('/events/');
  const isCheckoutFlow = currentPath.startsWith('/checkout/');
  const showMobileBottomNav = !isEventDetail && !isCheckoutFlow;

  const handleLink = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  const getStaffTarget = () => {
    if (!currentUser) return '/staff';
    if (currentUser.role === 'administrator') return '/staff/admin';
    if (currentUser.role === 'inspector') return '/staff/check-in';
    return '/staff';
  };

  const isDemoActive = currentPath.startsWith('/demo');
  const isExploreActive = currentPath.startsWith('/explore') || isEventDetail;
  const isTicketsActive = currentPath.startsWith('/my-tickets');
  const isRolesActive = currentPath.startsWith('/roles');

  const navTabs = [
    { id: 'demo', label: 'Storefront', mobileLabel: 'Home', path: '/demo', icon: Store, active: isDemoActive },
    { id: 'explore', label: 'Explore', mobileLabel: 'Explore', path: '/explore', icon: Compass, active: isExploreActive },
    { id: 'tickets', label: 'My tickets', mobileLabel: 'Tickets', path: '/my-tickets', icon: Ticket, active: isTicketsActive },
    { id: 'roles', label: 'Roles', mobileLabel: 'Portals', path: '/roles', icon: KeyRound, active: isRolesActive },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--v-bg)] text-[var(--v-text)] transition-colors duration-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0A5C46] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Translucent top navbar: strict 3-zone contract, compacts on scroll, drawer below lg for clean 768px tablets */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md border-b border-[var(--v-hairline)] transition-all duration-150 no-print ${
          scrolled ? 'shadow-sm' : ''
        }`}
        style={{ backgroundColor: 'var(--v-bg-translucent)' }}
      >
        <div
          className={`max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 flex items-center justify-between gap-4 lg:gap-8 transition-all duration-150 ${
            scrolled ? 'h-[50px] lg:h-[56px]' : 'h-[54px] lg:h-[72px]'
          }`}
        >
          {/* Zone 1: Brand wordmark -> Landing Page */}
          <button
            type="button"
            onClick={() => handleLink('/')}
            className={`inline-flex items-center gap-2.5 font-display font-extrabold tracking-tight text-[var(--v-text)] hover:text-[var(--v-accent)] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              scrolled ? 'text-xl' : 'text-2xl'
            }`}
          >
            <span
              className={`rounded-lg bg-[#0A5C46] text-white flex items-center justify-center shrink-0 transition-all duration-150 ${
                scrolled ? 'w-7 h-7' : 'w-8 h-8'
              }`}
            >
              <Ticket className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>Vibely</span>
          </button>

          {/* Zone 2: Clean typography nav tabs (Desktop >= 1024px) */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-semibold h-full">
            {navTabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  className={`relative h-full inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    item.active
                      ? 'text-[var(--v-accent)]'
                      : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.active && (
                    <motion.span
                      layoutId="storefront-nav-underline"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-[#0A5C46]"
                    />
                  )}
                </button>
              );
            })}

            {isStaff && (
              <button
                type="button"
                onClick={() => handleLink(getStaffTarget())}
                className="relative h-full inline-flex items-center gap-1.5 text-[var(--v-price)] hover:text-[var(--v-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                <span>Staff console</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Primary Action + optional PWA install (Desktop >= 1024px) */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            {currentUser ? (
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--v-muted)] max-w-[170px] truncate">
                  <User className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
                  <span className="truncate">{currentUser.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void signOut();
                    handleLink('/');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-surface)] text-sm font-semibold text-[var(--v-text)] hover:border-[var(--v-primary)] active:scale-[0.98] transition-all duration-150 min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleLink('/auth')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] active:scale-[0.98] transition-all duration-150 min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer hibiscus-focus"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Sign in
              </button>
            )}
          </div>

          {/* Mobile & Tablet menu action + quick ticket link */}
          <div className="flex lg:hidden items-center gap-2">
            {!currentUser && (
              <button
                type="button"
                onClick={() => handleLink('/auth')}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold min-h-[40px] whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Sign in
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="p-2.5 rounded-xl border border-[var(--v-hairline)] text-[var(--v-text)] min-w-[44px] min-h-[44px] inline-flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet overlay drawer */}
        {mobileMenuOpen && (
          <>
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-x-0 top-[50px] bottom-0 bg-[#0D1614]/45 backdrop-blur-xs z-30"
              aria-hidden="true"
            />
            <div className="lg:hidden relative z-40 border-t border-[var(--v-hairline)] bg-[var(--v-surface)] px-4 py-4 flex flex-col gap-1.5 animate-dropdown-in shadow-xl max-h-[calc(100vh-4rem)] overflow-y-auto">
              <button
                type="button"
                onClick={() => handleLink('/')}
                className="flex items-center gap-2.5 text-left px-3 py-3 rounded-xl text-sm font-semibold text-[var(--v-text)] hover:bg-[var(--v-raised)] min-h-[44px]"
              >
                <Home className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                Landing page
              </button>
              {navTabs.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLink(item.path)}
                    className={`flex items-center gap-2.5 text-left px-3 py-3 rounded-xl text-sm font-semibold transition-colors min-h-[44px] ${
                      item.active
                        ? 'bg-[#ECFDF5] text-[#0A5C46]'
                        : 'text-[var(--v-text)] hover:bg-[var(--v-raised)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
              {isStaff && (
                <button
                  type="button"
                  onClick={() => handleLink(getStaffTarget())}
                  className="flex items-center gap-2.5 text-left px-3 py-3 rounded-xl text-sm font-semibold text-[var(--v-price)] hover:bg-[var(--v-raised)] min-h-[44px]"
                >
                  <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                  Staff console
                </button>
              )}
              <div className="pt-2 border-t border-[var(--v-hairline)] space-y-2">
                <PWAInstallButton className="w-full justify-center" />
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      void signOut();
                      handleLink('/');
                    }}
                    className="w-full py-3 rounded-xl border border-[var(--v-hairline)] text-sm font-semibold text-[var(--v-text)] inline-flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Sign out ({currentUser.email})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleLink('/auth')}
                    className="w-full py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold inline-flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    Sign in / Create account
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </header>

      <ActiveHoldBanner currentPath={currentPath} onNavigate={onNavigate} />

      <main id="main-content" className="flex-1">{children}</main>

      {/* Storefront Footer */}
      <footer className="border-t border-[var(--v-hairline)] bg-[var(--v-bg)] mt-16 no-print">
        <div
          className={`max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 pt-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 ${
            showMobileBottomNav ? 'pb-24 lg:pb-10' : 'pb-24 lg:pb-10'
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 font-display text-xl font-extrabold text-[var(--v-text)]">
              <Ticket className="w-5 h-5 text-[#0A5C46]" aria-hidden="true" />
              <span>Vibely</span>
            </div>
            <p className="text-sm text-[var(--v-muted)] mt-1.5 inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
              There’s always something happening across Nigeria. Find your moment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-[var(--v-muted)]">
            <button
              type="button"
              onClick={() => handleLink('/')}
              className="inline-flex items-center gap-1.5 hover:text-[var(--v-text)] cursor-pointer"
            >
              <Home className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Landing
            </button>
            <button
              type="button"
              onClick={() => handleLink('/demo')}
              className="inline-flex items-center gap-1.5 hover:text-[var(--v-text)] cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Storefront
            </button>
            <button
              type="button"
              onClick={() => handleLink('/explore')}
              className="inline-flex items-center gap-1.5 hover:text-[var(--v-text)] cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Explore
            </button>
            <button
              type="button"
              onClick={() => handleLink('/my-tickets')}
              className="inline-flex items-center gap-1.5 hover:text-[var(--v-text)] cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              My tickets
            </button>
            <button
              type="button"
              onClick={() => handleLink('/roles')}
              className="inline-flex items-center gap-1.5 hover:text-[var(--v-text)] cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              Role portals
            </button>
          </div>
        </div>
      </footer>

      {/* Back to top button (positioned cleanly above mobile bottom dock; suppressed below lg on EventDetailPage) */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          title="Back to top"
          className={`fixed bottom-[74px] right-4 lg:bottom-6 lg:right-5 z-30 w-11 h-11 rounded-full bg-[#0A5C46] text-white border border-white/15 shadow-md hover:bg-[#074635] hover:-translate-y-0.5 active:scale-95 transition-all duration-150 items-center justify-center cursor-pointer hibiscus-focus no-print ${
            isEventDetail || isCheckoutFlow ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {/* Redesigned Mobile Thumb-Zone Navigation Dock (< lg, suppressed on event/checkout bottom action screens) */}
      {showMobileBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--v-surface)]/95 backdrop-blur-lg border-t border-[var(--v-hairline)] shadow-[0_-6px_24px_-12px_rgba(13,22,20,0.14)] pb-[env(safe-area-inset-bottom)] no-print"
        >
          <div className="max-w-lg mx-auto grid grid-cols-4 items-center h-[58px] px-2 gap-1">
            {navTabs.map((item) => {
              const Icon = item.icon;
              const badgeCount = item.id === 'tickets' ? activeTicketCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleLink(item.path)}
                  aria-current={item.active ? 'page' : undefined}
                  className="relative flex flex-col items-center justify-center h-full min-w-[44px] rounded-xl transition-all duration-150 active:scale-[0.96] cursor-pointer hibiscus-focus"
                >
                  {item.active && (
                    <motion.span
                      layoutId="storefront-mobile-tab-bar"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute top-0 w-8 h-[2.5px] rounded-full bg-[#0A5C46]"
                    />
                  )}
                  <span
                    className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                      item.active
                        ? 'bg-[#0A5C46]/[0.09] text-[#0A5C46]'
                        : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
                    }`}
                  >
                    <span className="relative inline-flex items-center justify-center">
                      <Icon
                        className="w-[19px] h-[19px]"
                        strokeWidth={item.active ? 2.25 : 1.85}
                        aria-hidden="true"
                      />
                      {badgeCount > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0A5C46] text-white text-[9px] font-bold leading-none flex items-center justify-center tabular-nums">
                          {badgeCount > 9 ? '9+' : badgeCount}
                        </span>
                      )}
                    </span>
                    <span
                      className={`text-[11px] leading-none tracking-tight whitespace-nowrap ${
                        item.active ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {item.mobileLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
