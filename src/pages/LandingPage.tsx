import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  Ticket,
  X,
} from 'lucide-react';
import { HERO_BACKDROP_IMAGE } from '../lib/seed';
import { useVibely } from '../lib/store';
import { AuthForm } from '../components/AuthForm';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const { db, currentUser, signOut } = useVibely();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const stats = useMemo(() => {
    const activeEvents = db.events.filter((e) => e.status === 'active').length;
    const validPasses = db.tickets.filter((t) => t.status === 'active' || t.status === 'used').length;
    const checkedInPasses = db.tickets.filter((t) => t.status === 'used').length;
    const cities = new Set(db.events.map((e) => e.city)).size;
    return { activeEvents, validPasses, checkedInPasses, cities };
  }, [db.events, db.tickets]);

  const getHomeForRole = (role: string | undefined) => {
    if (role === 'administrator') return '/staff/admin';
    if (role === 'organizer') return '/staff';
    if (role === 'inspector') return '/staff/check-in';
    return '/demo';
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#14181F]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0A5C46] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#F7F5F0]/92 border-b border-[#DDD7C9]">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#14181F] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="w-7 h-7 rounded-lg bg-[#0A5C46] text-white flex items-center justify-center shrink-0">
              <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span>Vibely</span>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A6270]">
            <a
              href="#capabilities"
              className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/roles')}
              className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Role portals
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="hover:text-[#14181F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live demo
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton variant="compact" className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-[#0A5C46] text-white text-xs sm:text-sm font-semibold hover:bg-[#074635] active:scale-[0.98] transition-all duration-150 min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Open demo</span>
              <span className="hidden sm:inline">Open demo storefront</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="md:hidden p-2 rounded-xl border border-[#DDD7C9] bg-white text-[#14181F] min-w-[40px] min-h-[40px] inline-flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#DDD7C9] bg-white px-4 py-3 flex flex-col gap-1 animate-dropdown-in shadow-md">
            <a
              href="#capabilities"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-xl text-sm font-semibold text-[#14181F] hover:bg-[#F7F5F0] min-h-[44px] flex items-center"
            >
              Capabilities
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/roles');
              }}
              className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#14181F] hover:bg-[#F7F5F0] min-h-[44px] flex items-center gap-2"
            >
              <KeyRound className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              Role portals
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate('/auth');
              }}
              className="text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0A5C46] hover:bg-[#F7F5F0] min-h-[44px] flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign in / Create account
            </button>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1 max-w-[1060px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-7">
        {/* Hero Split: Compact Proposition left, Live Sign-In / Account card right */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 relative rounded-[24px] overflow-hidden border border-[#1F352E] bg-[#0D1614] text-[#F7F5F0] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <img
              src={HERO_BACKDROP_IMAGE}
              alt="Live music showcase in Lagos"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0D1614] via-[#0D1614]/88 to-[#0D1614]/60"
            />

            <div className="relative z-10 space-y-3">
              <p className="text-xs font-medium text-[#6EE7B7]">
                Nigeria Event Ticketing · Lagos · Abuja · Port Harcourt · Kano
              </p>
              <h1
                className="font-display font-bold text-[#F7F5F0] leading-[1.12] tracking-[-0.025em] max-w-lg"
                style={{ fontSize: 'clamp(2.25rem, 2.8vw, 2.65rem)', textWrap: 'balance' }}
              >
                Live event ticketing and gate control in one place.
              </h1>
              <p className="text-sm sm:text-[15px] text-[#DCE4E0] max-w-md leading-relaxed">
                Book reserved seats in naira across Nigeria, scan QR passes at the door, and oversee settlements from one operations console.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/demo')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5C46] text-white text-sm font-semibold hover:bg-[#074635] active:scale-[0.98] transition-all duration-150 min-h-[44px] whitespace-nowrap cursor-pointer border border-white/15"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>Launch storefront demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/roles')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#F7F5F0] text-sm font-medium border border-white/20 transition-all duration-150 min-h-[44px] whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                <span>Access role portals</span>
              </button>
            </div>
          </div>

          {/* Right: Compact Integrated Sign in / Create account panel */}
          <div className="lg:col-span-5 rounded-[24px] bg-white border border-[#DDD7C9] p-5 sm:p-6 flex flex-col justify-between">
            {currentUser ? (
              <div className="flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46]">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Active session
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold tracking-tight text-[#14181F]">
                      Signed in as {currentUser.name}
                    </h2>
                    <p className="text-xs text-[#5A6270] mt-0.5">
                      {currentUser.email} · <span className="capitalize font-semibold text-[#14181F]">{currentUser.role}</span>
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] p-3.5 space-y-1 text-xs sm:text-sm text-[#5A6270]">
                    <p className="font-semibold text-[#14181F]">Current workspace</p>
                    <p className="leading-relaxed">
                      {currentUser.role === 'administrator'
                        ? 'Full access to ticketing operations, revenue reconciliation, audit logs, and event management.'
                        : currentUser.role === 'organizer'
                        ? 'Create and edit events, configure seat maps, and manage box-office orders.'
                        : currentUser.role === 'inspector'
                        ? 'Verify QR passes at the venue door and look up guests.'
                        : 'Browse upcoming Nigerian events, pick seats, and manage your QR passes.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-[#DDD7C9]">
                  <button
                    type="button"
                    onClick={() => onNavigate(getHomeForRole(currentUser.role))}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0A5C46] text-white text-sm font-semibold hover:bg-[#074635] transition-colors min-h-[44px] cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {currentUser.role === 'customer' ? 'Go to storefront demo' : 'Open my workspace'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('/roles')}
                      className="py-2 px-3 rounded-xl border border-[#DDD7C9] text-xs font-semibold text-[#14181F] hover:border-[#0A5C46] transition-colors min-h-[40px] cursor-pointer"
                    >
                      Switch role
                    </button>
                    <button
                      type="button"
                      onClick={signOut}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#DDD7C9] text-xs font-semibold text-[#5A6270] hover:text-[#B91C1C] hover:border-[#FCA5A5] transition-colors min-h-[40px] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      Sign out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <AuthForm variant="landing" onNavigate={onNavigate} />
            )}
          </div>
        </section>

        {/* Compact Unified Live Footprint Strip */}
        <section
          aria-label="Live platform footprint"
          className="rounded-2xl bg-white border border-[#DDD7C9] grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#DDD7C9]"
        >
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-[#5A6270]">Active live events</p>
            <p className="font-display text-2xl font-bold text-[#14181F] mt-0.5 tabular-nums">
              {stats.activeEvents}
            </p>
            <p className="text-xs text-[#0A5C46] font-medium mt-0.5">Ready to book in demo</p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-[#5A6270]">Tickets issued</p>
            <p className="font-display text-2xl font-bold text-[#14181F] mt-0.5 tabular-nums">
              {stats.validPasses}
            </p>
            <p className="text-xs text-[#5A6270] mt-0.5">QR passes & seat holds</p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-[#5A6270]">Gate check-ins</p>
            <p className="font-display text-2xl font-bold text-[#14181F] mt-0.5 tabular-nums">
              {stats.checkedInPasses}
            </p>
            <p className="text-xs text-[#0A5C46] font-medium mt-0.5">Verified at venue doors</p>
          </div>
          <div className="p-4 sm:px-5 sm:py-4">
            <p className="text-xs font-medium text-[#5A6270]">Nigerian cities</p>
            <p className="font-display text-2xl font-bold text-[#14181F] mt-0.5 tabular-nums">
              {stats.cities}
            </p>
            <p className="text-xs text-[#B45309] font-medium mt-0.5">Paystack, Flutterwave & Stripe</p>
          </div>
        </section>

        {/* Compact Asymmetric Core Platform Capabilities */}
        <section id="capabilities" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#0A5C46]">
                Platform architecture
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#14181F] mt-0.5">
                Built around every stage of a live event
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/roles')}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Explore all 4 role portals</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6 rounded-[20px] bg-white border border-[#DDD7C9] p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0A5C46]">01. Storefront & seat reservation</p>
                <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#14181F]">
                  Interactive seat maps, vibe filters, and instant naira checkout
                </h3>
                <p className="text-sm text-[#5A6270] leading-relaxed">
                  Filter events by vibe, city, date, and budget, pick adjacent seats with the best-available matcher, hold spots for 10 minutes, and download print-ready QR passes.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[#DDD7C9]">
                <span className="text-xs font-medium text-[#5A6270]">
                  Includes transfers, promo codes & waitlists
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('/demo')}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open storefront demo</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="flex-1 rounded-[20px] bg-white border border-[#DDD7C9] p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#B45309]">02. Door check-in & guest lookup</p>
                  <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#14181F]">
                    Fast QR gate verification even when phones lose battery
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6270] leading-relaxed">
                    Scan ticket URLs or UUIDs with instant admit feedback, or look up guests by name, email, or phone number.
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#DDD7C9]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#14181F]">
                    <QrCode className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
                    Inspector role portal
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/roles')}
                    className="font-semibold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open portal
                  </button>
                </div>
              </div>

              <div className="flex-1 rounded-[20px] bg-white border border-[#DDD7C9] p-5 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0A5C46]">03. Operations & financial overview</p>
                  <h3 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#14181F]">
                    Event statement console with live reconciliation
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5A6270] leading-relaxed">
                    Monitor net revenue, Paystack/Flutterwave/Stripe splits, admission throughput, payment holds, and the audit log.
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#DDD7C9]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#14181F]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
                    Administrator & Organizer consoles
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/roles')}
                    className="font-semibold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Open console
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DDD7C9] bg-[#F7F5F0] mt-6">
        <div className="max-w-[1060px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-2 font-display text-base font-bold text-[#14181F]">
              <Ticket className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              <span>Vibely</span>
            </span>
            <span className="text-xs text-[#5A6270]">
              Nigerian live events &amp; QR ticketing · React, TypeScript, Express &amp; PWA
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#5A6270]">
            <button
              type="button"
              onClick={() => onNavigate('/demo')}
              className="hover:text-[#14181F] whitespace-nowrap cursor-pointer"
            >
              Storefront demo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/explore')}
              className="hover:text-[#14181F] whitespace-nowrap cursor-pointer"
            >
              Explore events
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/roles')}
              className="hover:text-[#14181F] whitespace-nowrap cursor-pointer"
            >
              Role portals
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/auth')}
              className="hover:text-[#14181F] whitespace-nowrap cursor-pointer"
            >
              Sign in
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
