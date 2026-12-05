import React, { useState } from 'react';
import {
  Armchair,
  ArrowUpRight,
  Ban,
  Bookmark,
  Clock,
  MapPin,
  Star,
  Ticket as TicketIcon,
  TrendingUp,
  Users,
} from 'lucide-react';
import { EventItem } from '../types/vibely';
import { formatDateChip, formatEventDate, formatEventTime, formatNaira } from '../lib/format';
import { useVibely } from '../lib/store';
import { CategoryIcon } from './CategoryIcon';

interface EventCardProps {
  event: EventItem;
  onSelect: (eventId: string) => void;
  variant?: 'default' | 'featured' | 'trending';
  rank?: number;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  onSelect,
  variant = 'default',
  rank,
}) => {
  const {
    getEventAvailableCount,
    getEventSoldCount,
    getAttendeePulse,
    getEventRatingSummary,
    isEventSaved,
    toggleSaveEvent,
  } = useVibely();
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const available = getEventAvailableCount(event.id);
  const sold = getEventSoldCount(event.id);
  const claimedPct =
    event.capacity > 0 ? Math.min(100, Math.round((sold / event.capacity) * 100)) : 0;
  const pulse = getAttendeePulse(event.id);
  const ratingSummary = getEventRatingSummary(event.id);
  const saved = isEventSaved(event.id);
  const isCancelled = event.status === 'cancelled';
  const isSoldOut = !isCancelled && available === 0;
  const chip = formatDateChip(event.eventDate);
  const hasMultipleTiers = Boolean(event.tiers && event.tiers.length > 1);
  const isSeated = Boolean(event.rows && event.seatsPerRow);
  const priceLabel = hasMultipleTiers ? `From ${formatNaira(event.price)}` : formatNaira(event.price);

  const renderPosterFallback = () => (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[var(--v-raised)] to-[var(--v-bg)] text-[var(--v-muted)] p-6 text-center">
      <CategoryIcon category={event.category} className="w-8 h-8 text-[var(--v-primary)]" />
      <span className="font-display text-sm font-semibold text-[var(--v-text)]">{event.name}</span>
    </div>
  );

  const renderSaveButton = (topOffsetClass = 'top-3 right-3') => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void toggleSaveEvent(event.id, event.name);
      }}
      aria-label={saved ? `Remove ${event.name} from saved` : `Save ${event.name}`}
      title={saved ? 'Saved event' : 'Save event'}
      className={`absolute ${topOffsetClass} z-20 w-8 h-8 rounded-lg flex items-center justify-center backdrop-blur-sm border transition-all cursor-pointer ${
        saved
          ? 'bg-[#0A5C46] border-[#34D399]/60 text-white shadow-sm'
          : 'bg-[#0D1614]/75 border-white/15 text-[#F7F5F0] hover:bg-[#0A5C46]'
      }`}
    >
      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} aria-hidden="true" />
    </button>
  );

  // 1. FEATURED: Editorial horizontal spotlight card (semantic <article> with stretched trigger)
  if (variant === 'featured') {
    return (
      <article className="group relative text-left w-full h-full rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] overflow-hidden hibiscus-glow-hover focus-within:ring-2 focus-within:ring-[#0A5C46]/40 hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-150 flex flex-col sm:flex-row">
        <div className="relative sm:w-5/12 md:w-2/5 lg:w-5/12 aspect-[16/10] sm:aspect-auto sm:min-h-[250px] bg-[var(--v-raised)] overflow-hidden shrink-0">
          {!imgError && event.imagePath && !imgLoaded && (
            <div aria-hidden="true" className="absolute inset-0 bg-[var(--v-raised)] animate-pulse" />
          )}
          {!imgError && event.imagePath ? (
            <img
              src={event.imagePath}
              alt={event.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            renderPosterFallback()
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
          />

          {/* Compact calendar anchor */}
          <div className="absolute top-3.5 left-3.5 rounded-xl bg-[#0D1614]/90 backdrop-blur-sm border border-white/15 px-2.5 py-1.5 text-center min-w-[46px]">
            <div className="text-[10px] font-bold tracking-wider text-[#FBBF24] leading-none">
              {chip.month}
            </div>
            <div className="text-base font-bold text-[#F7F5F0] leading-tight tabular-nums mt-0.5">
              {chip.day}
            </div>
          </div>

          {renderSaveButton('top-3.5 right-3.5')}

          {(isCancelled || isSoldOut) && (
            <div
              className={`absolute bottom-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                isCancelled
                  ? 'bg-[#FEE2E2] text-[#B91C1C]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              <Ban className="w-3 h-3" aria-hidden="true" />
              {isCancelled ? 'Cancelled' : 'Sold out'}
            </div>
          )}
        </div>

        <div className="flex-1 p-5 sm:p-6 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#0A5C46] truncate">
              Featured <span aria-hidden="true" className="text-[var(--v-muted)]">·</span> {event.category}
            </p>

            <h3 className="font-display text-xl font-bold text-[var(--v-text)] leading-snug group-hover:text-[var(--v-accent)] transition-colors line-clamp-2">
              <button
                type="button"
                onClick={() => onSelect(event.id)}
                className="text-left focus:outline-none after:absolute after:inset-0 after:z-10 cursor-pointer"
              >
                {event.name}
              </button>
            </h3>

            <p className="text-sm text-[var(--v-muted)] line-clamp-2 leading-relaxed">
              {event.description}
            </p>

            <div className="pt-1 space-y-1.5 text-xs text-[var(--v-muted)]">
              <p className="flex items-center gap-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
                <span className="truncate text-[var(--v-text)] font-medium">{event.venue}</span>
              </p>
              <p className="flex items-center gap-1.5 truncate">
                <Clock className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                <span>
                  {formatEventDate(event.eventDate)} ·{' '}
                  {event.doorsTime ? `Doors ${event.doorsTime}` : formatEventTime(event.eventDate)}
                </span>
              </p>
              {event.host && (
                <p className="flex items-center gap-1.5 truncate">
                  <span className="truncate">Hosted by {event.host.name}</span>
                  {ratingSummary.count > 0 && (
                    <span className="inline-flex items-center gap-1 text-[#B45309] font-bold shrink-0 tabular-nums">
                      · <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                      {ratingSummary.average.toFixed(1)} ({ratingSummary.count})
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="pt-3.5 border-t border-[var(--v-hairline)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 text-xs">
              {pulse.count > 0 && !isCancelled ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#0A5C46] tabular-nums">
                  <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {pulse.count} going
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[var(--v-muted)] tabular-nums">
                  {isSeated ? (
                    <Armchair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <TicketIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  {available} spots left
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1.5 text-base font-bold text-[var(--v-price)] tabular-nums shrink-0">
              <span>{priceLabel}</span>
              <ArrowUpRight
                className="w-4 h-4 text-[#0A5C46] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </article>
    );
  }

  // 2. TRENDING: Momentum & sell-through card
  if (variant === 'trending') {
    return (
      <article className="group relative text-left w-full rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] overflow-hidden hibiscus-glow-hover focus-within:ring-2 focus-within:ring-[#0A5C46]/40 hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-150 flex flex-col">
        <div className="relative w-full aspect-[16/10] overflow-hidden bg-[var(--v-raised)]">
          {!imgError && event.imagePath && !imgLoaded && (
            <div aria-hidden="true" className="absolute inset-0 bg-[var(--v-raised)] animate-pulse" />
          )}
          {!imgError && event.imagePath ? (
            <img
              src={event.imagePath}
              alt={event.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
                imgLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            renderPosterFallback()
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
          />

          <div className="absolute top-3 left-3 rounded-lg bg-[#0D1614]/90 backdrop-blur-sm border border-white/15 px-2.5 py-1 text-center flex items-center gap-2">
            {typeof rank === 'number' && (
              <span className="text-xs font-extrabold text-[#FBBF24] tabular-nums">
                #{String(rank).padStart(2, '0')}
              </span>
            )}
            <span className="text-xs font-bold text-[#F7F5F0] tabular-nums">
              {chip.month} {chip.day}
            </span>
          </div>

          {renderSaveButton('top-3 right-3')}

          {(isCancelled || isSoldOut) && (
            <div
              className={`absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                isCancelled
                  ? 'bg-[#FEE2E2] text-[#B91C1C]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
              }`}
            >
              <Ban className="w-3 h-3" aria-hidden="true" />
              {isCancelled ? 'Cancelled' : 'Sold out'}
            </div>
          )}
        </div>

        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--v-muted)]">
              <span className="truncate text-[#0A5C46] font-semibold">
                {event.category}
              </span>
              <span className="text-[#B45309] font-semibold shrink-0">
                {event.city}
              </span>
            </div>

            <h3 className="font-display text-lg font-bold text-[var(--v-text)] leading-snug group-hover:text-[var(--v-accent)] transition-colors line-clamp-2">
              <button
                type="button"
                onClick={() => onSelect(event.id)}
                className="text-left focus:outline-none after:absolute after:inset-0 after:z-10 cursor-pointer"
              >
                {event.name}
              </button>
            </h3>

            <p className="flex items-center gap-1.5 text-xs text-[var(--v-muted)] truncate">
              <MapPin className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>

            {/* Honest velocity / sell-through progress bar */}
            {!isCancelled && (
              <div className="pt-1.5 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-[#0A5C46]">
                    <TrendingUp className="w-3 h-3" aria-hidden="true" />
                    <span className="tabular-nums">{claimedPct}% claimed</span>
                  </span>
                  <span className="text-[var(--v-muted)] tabular-nums">
                    {available > 0 ? `${available} left` : 'Full'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      claimedPct >= 80 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                    }`}
                    style={{ width: `${claimedPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--v-hairline)]">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--v-muted)]">
              <Clock className="w-3.5 h-3.5 text-[var(--v-accent)]" aria-hidden="true" />
              {formatEventTime(event.eventDate)}
              {ratingSummary.count > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[#B45309] font-bold tabular-nums">
                  · <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                  {ratingSummary.average.toFixed(1)}
                </span>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-base font-bold text-[var(--v-price)] tabular-nums shrink-0">
              {priceLabel}
              <ArrowUpRight
                className="w-4 h-4 text-[#0A5C46] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </article>
    );
  }

  // 3. DEFAULT / UPCOMING: Airy chronological grid card
  return (
    <article className="group relative text-left w-full rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] overflow-hidden hibiscus-glow-hover focus-within:ring-2 focus-within:ring-[#0A5C46]/40 hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-150 flex flex-col">
      <div className="relative w-full aspect-[16/10] overflow-hidden bg-[var(--v-raised)]">
        {!imgError && event.imagePath && !imgLoaded && (
          <div aria-hidden="true" className="absolute inset-0 bg-[var(--v-raised)] animate-pulse" />
        )}
        {!imgError && event.imagePath ? (
          <img
            src={event.imagePath}
            alt={event.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : (
          renderPosterFallback()
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
        />

        {/* Compact date anchor */}
        <div className="absolute top-3 left-3 rounded-xl bg-[#0D1614]/90 backdrop-blur-sm border border-white/15 px-2.5 py-1.5 text-center min-w-[46px]">
          <div className="text-[10px] font-bold tracking-wider text-[#FBBF24] leading-none">
            {chip.month}
          </div>
          <div className="text-base font-bold text-[#F7F5F0] leading-tight tabular-nums mt-0.5">
            {chip.day}
          </div>
        </div>

        {renderSaveButton('top-3 right-3')}

        {(isCancelled || isSoldOut) && (
          <div
            className={`absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
              isCancelled
                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            <Ban className="w-3 h-3" aria-hidden="true" />
            {isCancelled ? 'Cancelled' : 'Sold out'}
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--v-muted)] truncate">
            <span className="truncate text-[#0A5C46] font-semibold">{event.category}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-semibold text-[var(--v-text)]">{event.city}</span>
          </div>

          <h3 className="font-display text-lg font-bold text-[var(--v-text)] leading-snug group-hover:text-[var(--v-accent)] transition-colors line-clamp-2">
            <button
              type="button"
              onClick={() => onSelect(event.id)}
              className="text-left focus:outline-none after:absolute after:inset-0 after:z-10 cursor-pointer"
            >
              {event.name}
            </button>
          </h3>

          <div className="space-y-1 text-xs text-[var(--v-muted)] pt-0.5">
            <p className="flex items-center gap-1.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#0A5C46] shrink-0" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>
            <p className="flex items-center gap-1.5 truncate">
              <Clock className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
              <span>{formatEventTime(event.eventDate)}</span>
              <span aria-hidden="true">·</span>
              {isSeated ? (
                <span className="inline-flex items-center gap-1">
                  <Armchair className="w-3 h-3" aria-hidden="true" />
                  Seated
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <TicketIcon className="w-3 h-3" aria-hidden="true" />
                  GA
                </span>
              )}
            </p>
            {event.host && (
              <p className="flex items-center gap-1.5 truncate">
                <span className="truncate">By {event.host.name}</span>
                {ratingSummary.count > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[#B45309] font-bold shrink-0 tabular-nums">
                    · <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                    {ratingSummary.average.toFixed(1)}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--v-hairline)]">
          {pulse.count > 0 && !isCancelled ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A5C46] tabular-nums">
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {pulse.count} going
            </span>
          ) : (
            <span className="text-xs text-[var(--v-muted)] tabular-nums">
              {isCancelled ? 'Refunded' : `${available} left`}
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-base font-bold text-[var(--v-price)] tabular-nums shrink-0">
            {priceLabel}
            <ArrowUpRight
              className="w-4 h-4 text-[#0A5C46] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
};
