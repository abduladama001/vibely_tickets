import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Compass,
  KeyRound,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { UserRole } from '../types/vibely';
import { useVibely } from '../lib/store';

interface RoleAccessPageProps {
  onNavigate: (path: string) => void;
}

interface RoleCardConfig {
  role: UserRole;
  title: string;
  subtitle: string;
  email: string;
  targetPath: string;
  ctaLabel: string;
  icon: React.FC<{ className?: string }>;
  capabilities: string[];
}

const ROLE_CARDS: RoleCardConfig[] = [
  {
    role: 'customer',
    title: 'Customer storefront',
    subtitle: 'Ticket buyer & attendee view',
    email: 'ada@example.com',
    targetPath: '/demo',
    ctaLabel: 'Open customer demo',
    icon: Ticket,
    capabilities: [
      'Filter events by vibe, city, date, and price',
      'Select adjacent seats or GA tiers with 10-min checkout holds',
      'View, print, transfer, or refund QR passes in My tickets',
    ],
  },
  {
    role: 'organizer',
    title: 'Event organizer console',
    subtitle: 'Creator & box-office operations',
    email: 'organizer@vibely.ng',
    targetPath: '/staff',
    ctaLabel: 'Open organizer console',
    icon: CalendarPlus,
    capabilities: [
      'Publish and edit events with custom seat maps and pricing',
      'Track live capacities, waitlists, and host arrival notes',
      'Look up buyer orders, resend passes, or cancel + refund all',
    ],
  },
  {
    role: 'inspector',
    title: 'Gate check-in scanner',
    subtitle: 'Door entry & verification',
    email: 'inspector@vibely.ng',
    targetPath: '/staff/check-in',
    ctaLabel: 'Open gate scanner',
    icon: QrCode,
    capabilities: [
      'Scan full ticket URLs or UUIDs with live camera support',
      'Instant admit, already-used, refunded, or cancelled verdicts',
      'Search guests by name or phone when batteries run out',
    ],
  },
  {
    role: 'administrator',
    title: 'Admin operations overview',
    subtitle: 'Platform-wide oversight & finance',
    email: 'admin@vibely.ng',
    targetPath: '/staff/admin',
    ctaLabel: 'Open admin operations',
    icon: ShieldCheck,
    capabilities: [
      'Unified event statement & revenue reconciliation across all cities',
      'Paystack, Flutterwave, and Stripe gross/fee settlement breakdown',
      'Attention alerts, occupancy tracking, and immutable audit log',
    ],
  },
];

export const RoleAccessPage: React.FC<RoleAccessPageProps> = ({ onNavigate }) => {
  const { currentUser, switchDevRole, resetDemoData, signOut } = useVibely();

  const handleEnterRole = async (cfg: RoleCardConfig) => {
    const res = await switchDevRole(cfg.role);
    if (res.ok) {
      onNavigate(cfg.targetPath);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-14 py-8 md:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A5C46] hover:underline mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to landing page
          </button>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0A5C46]">
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            <span>Separate workspace portals</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#14181F] mt-1">
            Access Vibely by role
          </h1>
          <p className="text-sm text-[#5A6270] mt-1.5 max-w-2xl">
            Choose a dedicated role portal below to step straight into that user’s permissions and workspace—no need to mix customer discovery with staff controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/demo')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#DDD7C9] bg-white text-xs font-bold text-[#14181F] hover:border-[#0A5C46] min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
          Browse storefront demo
        </button>
      </div>

      {currentUser && (
        <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#14181F]">
            <CheckCircle2 className="w-4 h-4 text-[#0A5C46] shrink-0" aria-hidden="true" />
            <span>
              Currently signed in as <strong>{currentUser.name}</strong> ({currentUser.email}) ·{' '}
              <span className="capitalize font-bold text-[#0A5C46]">{currentUser.role}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-xs font-bold text-[#0A5C46] hover:underline self-start sm:self-center cursor-pointer"
          >
            Sign out
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {ROLE_CARDS.map((card) => {
          const Icon = card.icon;
          const isCurrent = currentUser?.role === card.role;
          return (
            <div
              key={card.role}
              className={`rounded-[24px] bg-white border p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all duration-150 ${
                isCurrent ? 'border-[#0A5C46] ring-2 ring-[#0A5C46]/15' : 'border-[#DDD7C9]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-[#ECFDF5] text-[#0A5C46] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#14181F]">
                        {card.title}
                      </h2>
                      <p className="text-xs font-medium text-[#5A6270]">{card.subtitle}</p>
                    </div>
                  </div>
                  {isCurrent && (
                    <span className="text-xs font-bold text-[#0A5C46] shrink-0">Active</span>
                  )}
                </div>

                <p className="text-xs font-mono text-[#5A6270] bg-[#F7F5F0] px-3 py-2 rounded-xl border border-[#DDD7C9]">
                  Seed account: <strong className="text-[#14181F]">{card.email}</strong>
                </p>

                <ul className="space-y-2 text-sm text-[#5A6270]">
                  {card.capabilities.map((cap) => (
                    <li key={cap} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleEnterRole(card)}
                className={`w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-sm font-bold transition-colors min-h-[46px] cursor-pointer ${
                  card.role === 'administrator'
                    ? 'bg-[#0D1614] text-[#F7F5F0] hover:bg-[#1E2C27]'
                    : 'bg-[#0A5C46] text-white hover:bg-[#074635]'
                }`}
              >
                <span>{card.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-[#14181F]">Need a clean slate?</p>
          <p className="text-xs text-[#5A6270] mt-0.5">
            Restore all seed events, seat maps, orders, and audit entries back to initial demo state.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void resetDemoData()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
          Reset seed data
        </button>
      </div>
    </div>
  );
};
