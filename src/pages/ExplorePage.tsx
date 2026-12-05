import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  CalendarDays,
  ChevronDown,
  Compass,
  Filter,
  Heart,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import { EventCategory } from '../types/vibely';
import { useVibely } from '../lib/store';
import { EventCard } from '../components/EventCard';
import { CategoryIcon } from '../components/CategoryIcon';
import { DropdownOption, DropdownSelect } from '../components/DropdownSelect';
import { SpotlightGrid } from '../components/SpotlightGrid';
import { ScrollMelt } from '../components/ScrollReveal';

interface ExplorePageProps {
  queryString: string;
  onNavigate: (path: string) => void;
}

type SortKey = 'soonest' | 'price_asc' | 'price_desc' | 'popular';
type PriceCeiling = 'any' | '5000' | '10000' | '25000' | '50000';

const VIBE_OPTIONS: ('All vibes' | EventCategory)[] = [
  'All vibes',
  'Music & Nightlife',
  'Tech & Founders',
  'Food & Culture',
  'Comedy & Stage',
  'Worship & Choir',
  'Art & Markets',
];

export const ExplorePage: React.FC<ExplorePageProps> = ({ queryString, onNavigate }) => {
  const { db, savedEventIds, isEventSaved, getEventSoldCount, isFollowingHost } = useVibely();

  const initialParams = useMemo(() => new URLSearchParams(queryString), [queryString]);

  const [searchTerm, setSearchTerm] = useState(initialParams.get('q') ?? '');
  const [vibe, setVibe] = useState<'All vibes' | EventCategory>(
    (initialParams.get('vibe') as EventCategory) || 'All vibes'
  );
  const [city, setCity] = useState(initialParams.get('city') ?? 'All');
  const [dateFrom, setDateFrom] = useState(initialParams.get('from') ?? '');
  const [dateTo, setDateTo] = useState(initialParams.get('to') ?? '');
  const [priceCeiling, setPriceCeiling] = useState<PriceCeiling>(
    (['5000', '10000', '25000', '50000'].includes(initialParams.get('maxPrice') ?? '')
      ? (initialParams.get('maxPrice') as PriceCeiling)
      : 'any')
  );
  const [followedOnly, setFollowedOnly] = useState(initialParams.get('followed') === '1');
  const [savedOnly, setSavedOnly] = useState(initialParams.get('saved') === '1');
  const [sortBy, setSortBy] = useState<SortKey>(
    (['soonest', 'price_asc', 'price_desc', 'popular'].includes(initialParams.get('sort') ?? '')
      ? (initialParams.get('sort') as SortKey)
      : 'soonest')
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(queryString);
    setSearchTerm(p.get('q') ?? '');
    setCity(p.get('city') ?? 'All');
    setVibe((p.get('vibe') as EventCategory) || 'All vibes');
    setDateFrom(p.get('from') ?? '');
    setDateTo(p.get('to') ?? '');
    const mp = p.get('maxPrice') ?? '';
    setPriceCeiling(
      ['5000', '10000', '25000', '50000'].includes(mp) ? (mp as PriceCeiling) : 'any'
    );
    setFollowedOnly(p.get('followed') === '1');
    setSavedOnly(p.get('saved') === '1');
    const s = p.get('sort') ?? '';
    setSortBy(
      ['soonest', 'price_asc', 'price_desc', 'popular'].includes(s) ? (s as SortKey) : 'soonest'
    );
  }, [queryString]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.pathname.startsWith('/explore')) return;
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set('q', searchTerm.trim());
    if (vibe !== 'All vibes') params.set('vibe', vibe);
    if (city !== 'All') params.set('city', city);
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    if (priceCeiling !== 'any') params.set('maxPrice', priceCeiling);
    if (followedOnly) params.set('followed', '1');
    if (savedOnly) params.set('saved', '1');
    if (sortBy !== 'soonest') params.set('sort', sortBy);

    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [searchTerm, vibe, city, dateFrom, dateTo, priceCeiling, followedOnly, savedOnly, sortBy]);

  useEffect(() => {
    if (!mobileSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileSheetOpen]);

  const cities = useMemo(
    () => Array.from(new Set(db.events.map((e) => e.city))).sort(),
    [db.events]
  );

  const vibeDropdownOptions = useMemo<DropdownOption<'All vibes' | EventCategory>[]>(
    () =>
      VIBE_OPTIONS.map((v) => ({
        value: v,
        label: v,
        icon: <CategoryIcon category={v} className="w-4 h-4 text-[#0A5C46]" />,
      })),
    []
  );

  const cityDropdownOptions = useMemo<DropdownOption[]>(
    () => [
      {
        value: 'All',
        label: 'All locations',
        icon: <MapPin className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
      ...cities.map((c) => ({
        value: c,
        label: c,
        icon: <MapPin className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      })),
    ],
    [cities]
  );

  const priceCeilingOptions = useMemo<DropdownOption<PriceCeiling>[]>(
    () => [
      {
        value: 'any',
        label: 'Any price',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '5000',
        label: 'Under ₦5,000',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '10000',
        label: 'Under ₦10,000',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '25000',
        label: 'Under ₦25,000',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '50000',
        label: 'Under ₦50,000',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
    ],
    []
  );

  const sortOptions = useMemo<DropdownOption<SortKey>[]>(
    () => [
      {
        value: 'soonest',
        label: 'Sort: Soonest',
        icon: <SlidersHorizontal className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
      {
        value: 'price_asc',
        label: 'Price: Low to high',
        icon: <SlidersHorizontal className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
      {
        value: 'price_desc',
        label: 'Price: High to low',
        icon: <SlidersHorizontal className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
      {
        value: 'popular',
        label: 'Most popular',
        icon: <SlidersHorizontal className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
    ],
    []
  );

  const resetFilters = () => {
    setSearchTerm('');
    setVibe('All vibes');
    setCity('All');
    setDateFrom('');
    setDateTo('');
    setPriceCeiling('any');
    setFollowedOnly(false);
    setSavedOnly(false);
    setSortBy('soonest');
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count += 1;
    if (vibe !== 'All vibes') count += 1;
    if (city !== 'All') count += 1;
    if (dateFrom || dateTo) count += 1;
    if (priceCeiling !== 'any') count += 1;
    if (followedOnly) count += 1;
    if (savedOnly) count += 1;
    return count;
  }, [searchTerm, vibe, city, dateFrom, dateTo, priceCeiling, followedOnly, savedOnly]);

  const hasActiveFilters = activeFilterCount > 0;

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = db.events.filter((evt) => {
      if (q) {
        const hay = `${evt.name} ${evt.venue} ${evt.city} ${evt.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (vibe !== 'All vibes' && evt.category !== vibe) return false;
      if (city !== 'All' && evt.city !== city) return false;
      if (followedOnly && (!evt.host || !isFollowingHost(evt.host.id))) return false;
      if (savedOnly && !isEventSaved(evt.id)) return false;
      if (dateFrom) {
        if (new Date(evt.eventDate).getTime() < new Date(dateFrom).getTime()) return false;
      }
      if (dateTo) {
        const toEnd = new Date(dateTo);
        toEnd.setHours(23, 59, 59, 999);
        if (new Date(evt.eventDate).getTime() > toEnd.getTime()) return false;
      }
      if (priceCeiling !== 'any') {
        const limit = Number(priceCeiling);
        if (evt.price > limit) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'soonest') {
        return new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime();
      }
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'popular') return getEventSoldCount(b.id) - getEventSoldCount(a.id);
      return 0;
    });

    return list;
  }, [
    db.events,
    searchTerm,
    vibe,
    city,
    followedOnly,
    savedOnly,
    isFollowingHost,
    isEventSaved,
    dateFrom,
    dateTo,
    priceCeiling,
    sortBy,
    getEventSoldCount,
  ]);

  const savedToggleButton = (
    <button
      type="button"
      onClick={() => setSavedOnly((v) => !v)}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-[13px] font-semibold min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 hibiscus-focus ${
        savedOnly
          ? 'bg-[#ECFDF5] border-[#0A5C46]/45 text-[#0A5C46]'
          : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/70'
      }`}
    >
      <Bookmark className={`w-3.5 h-3.5 shrink-0 ${savedOnly ? 'fill-current text-[#0A5C46]' : 'text-[#0A5C46]'}`} aria-hidden="true" />
      <span>Saved</span>
      <span className="tabular-nums text-[11px] opacity-75">{savedEventIds.length}</span>
    </button>
  );

  const followedToggleButton = (
    <button
      type="button"
      onClick={() => setFollowedOnly((v) => !v)}
      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-[13px] font-semibold min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 hibiscus-focus ${
        followedOnly
          ? 'bg-[#ECFDF5] border-[#0A5C46]/45 text-[#0A5C46]'
          : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/70'
      }`}
    >
      <Heart className={`w-3.5 h-3.5 shrink-0 ${followedOnly ? 'fill-current text-[#0A5C46]' : 'text-[#0A5C46]'}`} aria-hidden="true" />
      <span>Followed</span>
      <span className="tabular-nums text-[11px] opacity-75">{db.followedHosts.length}</span>
    </button>
  );

  const clearButton = hasActiveFilters ? (
    <button
      type="button"
      onClick={resetFilters}
      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#0A5C46] bg-[#ECFDF5] hover:bg-[#D1FAE5] min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
    >
      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Clear</span>
    </button>
  ) : null;

  const mobileFilterFormContent = (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5">
          Search events or venues
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#0A5C46] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Afrobeat, Eko Hotel, Abuja…"
            className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] placeholder:text-[var(--v-muted)]/70 focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>
      </div>

      <DropdownSelect
        label="Vibe"
        value={vibe}
        options={vibeDropdownOptions}
        onChange={setVibe}
      />

      <DropdownSelect
        label="Location"
        value={city}
        options={cityDropdownOptions}
        onChange={setCity}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--v-muted)] mb-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
            Date from
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--v-muted)] mb-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
            Date to
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>
      </div>

      <DropdownSelect
        label="Price"
        value={priceCeiling}
        options={priceCeilingOptions}
        onChange={setPriceCeiling}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setFollowedOnly((v) => !v)}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
            followedOnly
              ? 'bg-[#ECFDF5] border-[#0A5C46] text-[#0A5C46]'
              : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/60'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Heart className={`w-3.5 h-3.5 ${followedOnly ? 'fill-current' : ''}`} aria-hidden="true" />
            Followed hosts
          </span>
          <span className="tabular-nums text-[11px] opacity-75">{db.followedHosts.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setSavedOnly((v) => !v)}
          className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
            savedOnly
              ? 'bg-[#ECFDF5] border-[#0A5C46] text-[#0A5C46]'
              : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/60'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Bookmark className={`w-3.5 h-3.5 ${savedOnly ? 'fill-current' : ''}`} aria-hidden="true" />
            Saved events
          </span>
          <span className="tabular-nums text-[11px] opacity-75">{savedEventIds.length}</span>
        </button>
      </div>

      <div className="pt-2 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(false)}
          className="w-full py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] active:scale-[0.98] transition-all duration-150 cursor-pointer"
        >
          Show results ({filteredEvents.length})
        </button>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-muted)] hover:text-[var(--v-text)] hover:border-[var(--v-primary)] active:scale-[0.98] transition-all duration-150 min-h-[42px] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset filters
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 py-8 md:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46]">
            <Compass className="w-4 h-4" aria-hidden="true" />
            <span>Discover events</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--v-text)] mt-1">
            Explore events
          </h1>
          <p className="text-sm text-[var(--v-muted)] mt-1.5 tabular-nums">
            Showing {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            className={`md:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] active:scale-[0.98] transition-all duration-150 cursor-pointer ${
              hasActiveFilters
                ? 'bg-[#ECFDF5] border-[#0A5C46]/45 text-[#0A5C46]'
                : 'bg-[var(--v-surface)] border-[var(--v-hairline)] text-[var(--v-text)]'
            }`}
          >
            <Filter className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
            <span>Filters{hasActiveFilters ? ` (${activeFilterCount})` : ''}</span>
          </button>

          <DropdownSelect
            ariaLabel="Sort events"
            value={sortBy}
            options={sortOptions}
            onChange={setSortBy}
            menuAlign="right"
            triggerClassName="bg-[var(--v-surface)]"
          />
        </div>
      </div>

      {/* Mobile inline search bar (< 768px) */}
      <div className="md:hidden mb-5">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#0A5C46] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search events, artists, or venues…"
            aria-label="Search events or venues"
            className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] placeholder:text-[var(--v-muted)]/70 focus:outline-none focus:border-[var(--v-accent)] min-h-[44px]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Static Horizontal Filter Bar (Tablet & Desktop >= 768px) */}
      <div className="hidden md:flex flex-col xl:flex-row xl:items-center gap-2 rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] p-2.5 mb-8">
        <div className="flex items-center gap-2 xl:flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#0A5C46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search events, venues, or cities…"
              aria-label="Search events or venues"
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-[13px] font-medium text-[var(--v-text)] placeholder:text-[var(--v-muted)]/75 focus:outline-none focus:border-[#0A5C46] min-h-[42px]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex xl:hidden items-center gap-2 shrink-0">
            {savedToggleButton}
            {followedToggleButton}
            {clearButton}
          </div>
        </div>

        <div className="grid grid-cols-4 xl:flex xl:items-center gap-2 shrink-0">
          <DropdownSelect
            ariaLabel="Filter by vibe"
            value={vibe}
            options={vibeDropdownOptions}
            onChange={setVibe}
            compact
            active={vibe !== 'All vibes'}
            className="min-w-0 xl:w-[172px]"
          />

          <DropdownSelect
            ariaLabel="Filter by location"
            value={city}
            options={cityDropdownOptions}
            onChange={setCity}
            compact
            active={city !== 'All'}
            className="min-w-0 xl:w-[152px]"
          />

          <DropdownSelect
            ariaLabel="Filter by price"
            value={priceCeiling}
            options={priceCeilingOptions}
            onChange={setPriceCeiling}
            compact
            active={priceCeiling !== 'any'}
            className="min-w-0 xl:w-[144px]"
          />

          <DateRangePopover
            dateFrom={dateFrom}
            dateTo={dateTo}
            onChangeFrom={setDateFrom}
            onChangeTo={setDateTo}
            onClear={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="min-w-0 xl:w-[156px]"
          />
        </div>

        <div className="hidden xl:flex items-center gap-2 shrink-0">
          {savedToggleButton}
          {followedToggleButton}
          {clearButton}
        </div>
      </div>

      {/* Full-width Event Grid */}
      <div className="w-full">
        {filteredEvents.length === 0 ? (
          <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-12 text-center">
            <p className="font-display text-xl font-bold text-[var(--v-text)]">
              No events matched your filters
            </p>
            <p className="text-sm text-[var(--v-muted)] mt-2 max-w-md mx-auto">
              Clear your vibe, city, date, or price filters to see everything happening across Nigeria.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] active:scale-[0.98] transition-all duration-150 min-h-[48px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset filters
            </button>
          </div>
        ) : (
          <SpotlightGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((evt, index) => (
              <ScrollMelt key={evt.id} delayMs={(index % 3) * 40} className="h-full">
                <EventCard
                  event={evt}
                  onSelect={(id) => onNavigate(`/events/${id}`)}
                />
              </ScrollMelt>
            ))}
          </SpotlightGrid>
        )}
      </div>

      {mobileSheetOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
          className="fixed inset-0 z-50 md:hidden flex items-end sm:items-center justify-center bg-[#0D1614]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Filter events"
        >
          <div className="w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[var(--v-text)]">
                <Filter className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                Filters
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close filters"
                className="p-2 rounded-xl border border-[var(--v-hairline)] text-[var(--v-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {mobileFilterFormContent}
          </div>
        </div>
      )}
    </div>
  );
};

interface DateRangePopoverProps {
  dateFrom: string;
  dateTo: string;
  onChangeFrom: (val: string) => void;
  onChangeTo: (val: string) => void;
  onClear: () => void;
  className?: string;
}

const formatShortInputDate = (isoDate: string): string => {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
};

const DateRangePopover: React.FC<DateRangePopoverProps> = ({
  dateFrom,
  dateTo,
  onChangeFrom,
  onChangeTo,
  onClear,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; openUpward: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();

  const isActive = Boolean(dateFrom || dateTo);

  const label = useMemo(() => {
    if (dateFrom && dateTo) {
      return `${formatShortInputDate(dateFrom)} – ${formatShortInputDate(dateTo)}`;
    }
    if (dateFrom) return `From ${formatShortInputDate(dateFrom)}`;
    if (dateTo) return `Until ${formatShortInputDate(dateTo)}`;
    return 'Any date';
  }, [dateFrom, dateTo]);

  const updatePos = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const panelWidth = Math.min(300, vw - 24);
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const left = Math.max(12, Math.min(rect.right - panelWidth, vw - panelWidth - 12));
    const top = openUpward ? Math.max(12, rect.top - 8) : Math.min(vh - 12, rect.bottom + 8);
    setPos({ top, left, openUpward });
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePos();
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePos();
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [open, updatePos]);

  const panel =
    open && pos ? (
      <div
        ref={panelRef}
        id={popoverId}
        role="dialog"
        aria-label="Filter by date range"
        style={{
          position: 'fixed',
          top: pos.top,
          left: pos.left,
          width: '300px',
          maxWidth: 'calc(100vw - 24px)',
          transform: pos.openUpward ? 'translateY(-100%)' : undefined,
        }}
        className="z-[65] rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] shadow-xl p-4 space-y-3.5 animate-dropdown-in"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--v-muted)]">
            Event dates
          </span>
          {isActive && (
            <button
              type="button"
              onClick={onClear}
              className="text-xs font-semibold text-[#0A5C46] hover:underline cursor-pointer"
            >
              Clear dates
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
              From
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => onChangeFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[#0A5C46]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
              To
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => onChangeTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[#0A5C46]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="w-full py-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold hover:bg-[var(--v-primary-hover)] min-h-[38px] cursor-pointer transition-colors"
        >
          Done
        </button>
      </div>
    ) : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label="Filter by date"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[13px] font-semibold min-h-[42px] cursor-pointer transition-all duration-150 active:scale-[0.99] hibiscus-focus ${
          open
            ? 'border-[#0A5C46] ring-2 ring-[#0A5C46]/15 bg-[var(--v-surface)] text-[var(--v-text)]'
            : isActive
            ? 'border-[#0A5C46]/40 bg-[#ECFDF5] text-[#0A5C46]'
            : 'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[#0A5C46]/70'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-[#0A5C46]' : isActive ? 'text-[#0A5C46]' : 'text-[var(--v-muted)]'
          }`}
          aria-hidden="true"
        />
      </button>

      {typeof document !== 'undefined' && panel ? createPortal(panel, document.body) : null}
    </div>
  );
};
