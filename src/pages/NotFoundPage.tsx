import React from 'react';
import { Compass, Home, SearchX, Ticket } from 'lucide-react';

interface NotFoundPageProps {
  pathname: string;
  onNavigate: (path: string) => void;
  dark?: boolean;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ pathname, onNavigate, dark = false }) => {
  return (
    <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-16 text-center">
      <div
        className={`rounded-[24px] p-8 sm:p-12 space-y-5 border ${
          dark
            ? 'bg-[var(--v-staff-surface)] border-[var(--v-staff-border)] text-[var(--v-staff-text)]'
            : 'bg-[var(--v-surface)] border-[var(--v-hairline)] text-[var(--v-text)]'
        }`}
      >
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
            dark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[#ECFDF5] text-[#0A5C46]'
          }`}
        >
          <SearchX className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className={`text-xs font-semibold ${dark ? 'text-emerald-300' : 'text-[#0A5C46]'}`}>
            Page not found · 404
          </p>
          <h1
            className={`font-display text-3xl sm:text-4xl font-extrabold ${
              dark ? 'text-white' : 'text-[var(--v-text)]'
            }`}
          >
            We couldn’t find that page
          </h1>
          <p
            className={`text-sm max-w-md mx-auto leading-relaxed ${
              dark ? 'text-[var(--v-staff-muted)]' : 'text-[var(--v-muted)]'
            }`}
          >
            No route exists at{' '}
            <code className={`font-mono ${dark ? 'text-white' : 'text-[var(--v-text)]'}`}>
              {pathname}
            </code>
            . Jump back into live events or check your saved passes below.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/explore')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] min-h-[46px] cursor-pointer"
          >
            <Compass className="w-4 h-4" aria-hidden="true" />
            Explore events
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/demo')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-bg)] text-sm font-semibold text-[var(--v-text)] hover:border-[var(--v-primary)] min-h-[46px] cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
            Storefront home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/my-tickets')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[var(--v-hairline)] bg-[var(--v-bg)] text-sm font-semibold text-[var(--v-text)] hover:border-[var(--v-primary)] min-h-[46px] cursor-pointer"
          >
            <Ticket className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
            My tickets
          </button>
        </div>
      </div>
    </div>
  );
};
