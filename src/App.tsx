import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { VibelyProvider, useVibely } from './lib/store';
import { ToastStack } from './components/Overlays';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StorefrontLayout } from './components/StorefrontLayout';
import { StaffLayout } from './components/StaffLayout';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const RoleAccessPage = lazy(() =>
  import('./pages/RoleAccessPage').then((m) => ({ default: m.RoleAccessPage }))
);
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const ExplorePage = lazy(() =>
  import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const EventDetailPage = lazy(() =>
  import('./pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage }))
);
const PaymentPage = lazy(() =>
  import('./pages/PaymentPage').then((m) => ({ default: m.PaymentPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const MyTicketsPage = lazy(() =>
  import('./pages/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage }))
);
const PublicTicketPage = lazy(() =>
  import('./pages/PublicTicketPage').then((m) => ({ default: m.PublicTicketPage }))
);
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const StaffAdminOverviewPage = lazy(() =>
  import('./pages/staff/StaffAdminOverviewPage').then((m) => ({
    default: m.StaffAdminOverviewPage,
  }))
);
const StaffOverviewPage = lazy(() =>
  import('./pages/staff/StaffOverviewPage').then((m) => ({ default: m.StaffOverviewPage }))
);
const StaffCreateEventPage = lazy(() =>
  import('./pages/staff/StaffCreateEventPage').then((m) => ({
    default: m.StaffCreateEventPage,
  }))
);
const StaffEditEventPage = lazy(() =>
  import('./pages/staff/StaffEditEventPage').then((m) => ({ default: m.StaffEditEventPage }))
);
const StaffOrdersPage = lazy(() =>
  import('./pages/staff/StaffOrdersPage').then((m) => ({ default: m.StaffOrdersPage }))
);
const StaffCheckInPage = lazy(() =>
  import('./pages/staff/StaffCheckInPage').then((m) => ({ default: m.StaffCheckInPage }))
);
const StaffReportsPage = lazy(() =>
  import('./pages/staff/StaffReportsPage').then((m) => ({ default: m.StaffReportsPage }))
);
const StaffAnalyticsPage = lazy(() =>
  import('./pages/staff/StaffAnalyticsPage').then((m) => ({ default: m.StaffAnalyticsPage }))
);
const StaffAuditLogPage = lazy(() =>
  import('./pages/staff/StaffAuditLogPage').then((m) => ({ default: m.StaffAuditLogPage }))
);
const StaffTeamPage = lazy(() =>
  import('./pages/staff/StaffTeamPage').then((m) => ({ default: m.StaffTeamPage }))
);

function getCurrentRoute() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

const routeMotionProps = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const },
};

const RouteFallback: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <div
    className={`min-h-[45vh] flex items-center justify-center px-6 ${
      dark ? 'text-[#B9C7C2]' : 'text-[#5A6270]'
    }`}
    aria-busy="true"
  >
    <div className="flex items-center gap-3 text-xs font-semibold">
      <span className="w-4 h-4 rounded-full border-2 border-[#0A5C46] border-t-transparent animate-spin" />
      <span>Loading view…</span>
    </div>
  </div>
);

const VibelyRouter: React.FC = () => {
  const [route, setRoute] = useState(getCurrentRoute);
  const { getEventById } = useVibely();

  useEffect(() => {
    const onPopState = () => {
      setRoute(getCurrentRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const [pathPart, queryPart] = to.split('?');
    const nextPath = pathPart || '/';
    const nextSearch = queryPart ? `?${queryPart}` : '';
    const fullUrl = `${nextPath}${nextSearch}`;

    if (`${window.location.pathname}${window.location.search}` !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    setRoute({ pathname: nextPath, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const { pathname, search } = route;

  useEffect(() => {
    let title = 'Vibely — Discover Events & Manage Tickets';
    if (pathname === '/' || pathname === '') {
      title = 'Vibely — Nigerian Events & Live QR Ticketing';
    } else if (pathname.startsWith('/demo')) {
      title = 'Discover Events | Vibely';
    } else if (pathname.startsWith('/explore')) {
      title = 'Explore Events | Vibely';
    } else if (pathname.startsWith('/events/')) {
      const id = decodeURIComponent(pathname.replace('/events/', '').split('/')[0]);
      const ev = getEventById(id);
      title = ev ? `${ev.name} | Vibely` : 'Event Details | Vibely';
    } else if (pathname.startsWith('/checkout/')) {
      title = 'Checkout | Vibely';
    } else if (pathname.startsWith('/orders/')) {
      title = 'Your Order & Passes | Vibely';
    } else if (pathname.startsWith('/my-tickets')) {
      title = 'My Tickets & Saved | Vibely';
    } else if (pathname.startsWith('/tickets/')) {
      title = 'Event Pass | Vibely';
    } else if (pathname.startsWith('/roles')) {
      title = 'Role Portals | Vibely';
    } else if (pathname.startsWith('/auth')) {
      title = 'Sign In | Vibely';
    } else if (pathname.startsWith('/staff/admin')) {
      title = 'Event Statement & Operations | Vibely';
    } else if (pathname.startsWith('/staff/check-in')) {
      title = 'Gate Check-In | Vibely';
    } else if (pathname.startsWith('/staff/orders')) {
      title = 'Orders & Passes | Vibely';
    } else if (pathname.startsWith('/staff/reports')) {
      title = 'Revenue Reports | Vibely';
    } else if (pathname.startsWith('/staff/analytics')) {
      title = 'Platform Analytics | Vibely';
    } else if (pathname.startsWith('/staff/audit')) {
      title = 'Audit Log | Vibely';
    } else if (pathname.startsWith('/staff/team')) {
      title = 'Team & Access | Vibely';
    } else if (pathname.startsWith('/staff')) {
      title = 'Organizer Console | Vibely';
    } else {
      title = 'Page Not Found | Vibely';
    }
    document.title = title;

    const canonicalUrl = `${window.location.origin}${pathname === '/' ? '/' : pathname}`;
    const ogImageUrl = `${window.location.origin}/og-image.jpg`;
    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);

    const setMetaContent = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMetaContent('meta[property="og:url"]', canonicalUrl);
    setMetaContent('meta[property="og:title"]', title);
    setMetaContent('meta[name="twitter:title"]', title);
    setMetaContent('meta[property="og:image"]', ogImageUrl);
    setMetaContent('meta[name="twitter:image"]', ogImageUrl);
  }, [pathname, getEventById]);

  // Dedicated Platform Landing Page (/)
  if (pathname === '/' || pathname === '') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key="/" {...routeMotionProps}>
            <LandingPage onNavigate={navigate} />
          </motion.div>
        </AnimatePresence>
      </Suspense>
    );
  }

  // Staff Dashboard routes (/staff*)
  if (pathname === '/staff' || pathname === '/staff/' || pathname.startsWith('/staff/')) {
    let staffView: React.ReactNode | null = null;

    if (pathname === '/staff' || pathname === '/staff/') {
      staffView = <StaffOverviewPage onNavigate={navigate} />;
    } else if (pathname.startsWith('/staff/admin')) {
      staffView = <StaffAdminOverviewPage onNavigate={navigate} />;
    } else if (pathname.startsWith('/staff/create')) {
      staffView = <StaffCreateEventPage onNavigate={navigate} />;
    } else if (pathname.startsWith('/staff/edit/')) {
      const eventId = decodeURIComponent(pathname.replace('/staff/edit/', '').split('/')[0]);
      staffView = <StaffEditEventPage eventId={eventId} onNavigate={navigate} />;
    } else if (pathname.startsWith('/staff/orders')) {
      staffView = <StaffOrdersPage />;
    } else if (pathname.startsWith('/staff/check-in')) {
      staffView = <StaffCheckInPage />;
    } else if (pathname.startsWith('/staff/reports')) {
      staffView = <StaffReportsPage />;
    } else if (pathname.startsWith('/staff/analytics')) {
      staffView = <StaffAnalyticsPage />;
    } else if (pathname.startsWith('/staff/audit')) {
      staffView = <StaffAuditLogPage />;
    } else if (pathname.startsWith('/staff/team')) {
      staffView = <StaffTeamPage />;
    } else {
      staffView = <NotFoundPage pathname={pathname} onNavigate={navigate} dark />;
    }

    return (
      <StaffLayout currentPath={pathname} onNavigate={navigate}>
        <Suspense fallback={<RouteFallback dark />}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={pathname} {...routeMotionProps}>
              {staffView}
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </StaffLayout>
    );
  }

  // Storefront & Role Portal routes
  let storefrontView: React.ReactNode;

  if (pathname === '/demo' || pathname === '/demo/') {
    storefrontView = <HomePage onNavigate={navigate} />;
  } else if (pathname.startsWith('/roles')) {
    storefrontView = <RoleAccessPage onNavigate={navigate} />;
  } else if (pathname.startsWith('/explore')) {
    storefrontView = <ExplorePage queryString={search} onNavigate={navigate} />;
  } else if (pathname.startsWith('/events/')) {
    const eventId = decodeURIComponent(pathname.replace('/events/', '').split('/')[0]);
    storefrontView = <EventDetailPage eventId={eventId} onNavigate={navigate} />;
  } else if (pathname.startsWith('/checkout/')) {
    const orderId = decodeURIComponent(pathname.replace('/checkout/', '').split('/')[0]);
    storefrontView = <PaymentPage orderId={orderId} onNavigate={navigate} />;
  } else if (pathname.startsWith('/orders/')) {
    const orderId = decodeURIComponent(pathname.replace('/orders/', '').split('/')[0]);
    storefrontView = <OrderConfirmationPage orderId={orderId} onNavigate={navigate} />;
  } else if (pathname.startsWith('/my-tickets')) {
    storefrontView = <MyTicketsPage onNavigate={navigate} />;
  } else if (pathname.match(/^\/tickets\/([^/]+)\/view\/?$/)) {
    const match = pathname.match(/^\/tickets\/([^/]+)\/view\/?$/);
    const uuid = decodeURIComponent(match?.[1] ?? '');
    storefrontView = <PublicTicketPage ticketUuid={uuid} onNavigate={navigate} />;
  } else if (pathname.startsWith('/auth')) {
    storefrontView = <AuthPage onNavigate={navigate} />;
  } else {
    storefrontView = <NotFoundPage pathname={pathname} onNavigate={navigate} />;
  }

  return (
    <StorefrontLayout currentPath={pathname} onNavigate={navigate}>
      <Suspense fallback={<RouteFallback />}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pathname} {...routeMotionProps}>
            {storefrontView}
          </motion.div>
        </AnimatePresence>
      </Suspense>
    </StorefrontLayout>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <VibelyProvider>
          <OfflineIndicator />
          <VibelyRouter />
          <ToastStack />
        </VibelyProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
