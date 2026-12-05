import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  Flame,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { EventCategory } from '../types/vibely';
import { HERO_BACKDROP_IMAGE } from '../lib/seed';
import { formatEventDate, formatNaira } from '../lib/format';
import { useVibely } from '../lib/store';
import { EventCard } from '../components/EventCard';
import { CategoryIcon } from '../components/CategoryIcon';
import { DropdownOption, DropdownSelect } from '../components/DropdownSelect';
import { SpotlightGrid } from '../components/SpotlightGrid';
import { ScrollMelt, ScrollReveal } from '../components/ScrollReveal';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const VIBE_OPTIONS: ('All vibes' | EventCategory)[] = [
  'All vibes',
  'Music & Nightlife',
  'Tech & Founders',
  'Food & Culture',
  'Comedy & Stage',
  'Worship & Choir',
  'Art & Markets',
];

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const { db } = useVibely();

  const [heroQuery, setHeroQuery] = useState('');
  const [heroCity, setHeroCity] = useState('Anywhere');
  const [ctaOffset, setCtaOffset] = useState({ x: 0, y: 0 });

  const [selectedVibe, setSelectedVibe] = useState<'All vibes' | EventCategory>('All vibes');
  const [filterCity, setFilterCity] = useState('All');
  const [filterDateWindow, setFilterDateWindow] = useState<'any' | '7d' | '30d'>('any');
  const [filterPrice, setFilterPrice] = useState<'any' | 'free' | 'paid'>('any');

  const cities = useMemo(() => {
    return Array.from(new Set(db.events.map((e) => e.city))).sort();
  }, [db.events]);

  const heroCityOptions = useMemo<DropdownOption[]>(
    () => [
      {
        value: 'Anywhere',
        label: 'Anywhere',
        icon: <MapPin className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      ...cities.map((c) => ({
        value: c,
        label: c,
        icon: <MapPin className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      })),
    ],
    [cities]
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

  const filterCityOptions = useMemo<DropdownOption[]>(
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

  const dateWindowOptions = useMemo<DropdownOption<'any' | '7d' | '30d'>[]>(
    () => [
      {
        value: 'any',
        label: 'Any date',
        icon: <CalendarDays className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '7d',
        label: 'Next 7 days',
        icon: <CalendarDays className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: '30d',
        label: 'Next 30 days',
        icon: <CalendarDays className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
    ],
    []
  );

  const priceOptions = useMemo<DropdownOption<'any' | 'free' | 'paid'>[]>(
    () => [
      {
        value: 'any',
        label: 'Any price',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
      {
        value: 'free',
        label: 'Free',
        icon: <Tag className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />,
      },
      {
        value: 'paid',
        label: 'Paid',
        icon: <Tag className="w-4 h-4 text-[#B45309]" aria-hidden="true" />,
      },
    ],
    []
  );

  const nowMs = useMemo(() => Date.now(), [db.events]);

  const futureOrActiveEvents = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return db.events
      .filter((e) => new Date(e.eventDate).getTime() >= todayStart.getTime())
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime());
  }, [db.events]);

  const heroSuggestions = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return futureOrActiveEvents
      .filter((e) => {
        if (heroCity !== 'Anywhere' && e.city !== heroCity) return false;
        return `${e.name} ${e.venue} ${e.city} ${e.category}`.toLowerCase().includes(q);
      })
      .slice(0, 4);
  }, [heroQuery, heroCity, futureOrActiveEvents]);

  const featuredEvents = useMemo(
    () => futureOrActiveEvents.filter((e) => e.featured && e.status === 'active'),
    [futureOrActiveEvents]
  );

  const trendingEvents = useMemo(
    () => futureOrActiveEvents.filter((e) => e.trending && e.status === 'active'),
    [futureOrActiveEvents]
  );

  const upcomingFiltered = useMemo(() => {
    return futureOrActiveEvents.filter((evt) => {
      if (selectedVibe !== 'All vibes' && evt.category !== selectedVibe) return false;
      if (filterCity !== 'All' && evt.city !== filterCity) return false;
      if (filterPrice === 'free' && evt.price > 0) return false;
      if (filterPrice === 'paid' && evt.price === 0) return false;

      if (filterDateWindow !== 'any') {
        const diffDays = (new Date(evt.eventDate).getTime() - nowMs) / (1000 * 60 * 60 * 24);
        if (diffDays < -0.5) return false;
        if (filterDateWindow === '7d' && diffDays > 7) return false;
        if (filterDateWindow === '30d' && diffDays > 30) return false;
      }
      return true;
    });
  }, [futureOrActiveEvents, selectedVibe, filterCity, filterPrice, filterDateWindow, nowMs]);

  const hasActiveFilters =
    selectedVibe !== 'All vibes' ||
    filterCity !== 'All' ||
    filterDateWindow !== 'any' ||
    filterPrice !== 'any';

  const resetUpcomingFilters = () => {
    setSelectedVibe('All vibes');
    setFilterCity('All');
    setFilterDateWindow('any');
    setFilterPrice('any');
  };

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set('q', heroQuery.trim());
    if (heroCity !== 'Anywhere') params.set('city', heroCity);
    const qs = params.toString();
    onNavigate(qs ? `/explore?${qs}` : '/explore');
  };

  const handleCtaMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (
      typeof window === 'undefined' ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 3;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 3;
    setCtaOffset({
      x: Math.max(-3, Math.min(3, Number(dx.toFixed(2)))),
      y: Math.max(-3, Math.min(3, Number(dy.toFixed(2)))),
    });
  };

  const resetCtaOffset = () => {
    setCtaOffset({ x: 0, y: 0 });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 py-6 md:py-10 space-y-14">
      {/* 1. Hero Section */}
      <section className="relative rounded-[28px] border border-[var(--v-hairline)] bg-[#0D1614] min-h-[440px] md:min-h-[500px] flex items-end">
        <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none">
          <img
            src={HERO_BACKDROP_IMAGE}
            alt="Packed open-air Afrobeat concert in Lagos at night"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/25"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: 'var(--v-primary)' }}
          />
          <div
            aria-hidden="true"
            className="absolute -top-24 -right-16 w-80 h-80 rounded-full blur-3xl opacity-25"
            style={{ backgroundColor: 'var(--v-price)' }}
          />
          <div aria-hidden="true" className="absolute inset-0 hero-grain" />
        </div>

        <div className="relative z-10 w-full p-6 sm:p-10 lg:p-14 max-w-4xl">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#6EE7B7] tracking-wide">
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lagos · Abuja · Port Harcourt · Kano · Ibadan · Enugu</span>
          </p>
          <h1
            className="font-display font-extrabold text-[#F7F5F0] mt-3 leading-[1.02] tracking-tight"
            style={{ fontSize: 'clamp(2.5rem, 6vw, 4.5rem)', textWrap: 'balance' }}
          >
            Life is happening.
          </h1>
          <p className="text-base sm:text-lg text-[#DCE4E0] mt-4 max-w-xl leading-relaxed">
            There’s always something happening. Find your moment — live music, comedy rooms, food festivals, and founder nights across Nigeria.
          </p>

          {/* Search + Location bar with instant suggestions */}
          <div className="relative mt-8">
            <form
              onSubmit={handleHeroSubmit}
              className="p-2 rounded-[20px] bg-[var(--v-surface)]/95 backdrop-blur-md border border-[var(--v-hairline)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <label className="flex-1 flex items-center gap-3 px-4 py-2.5">
                <Search className="w-5 h-5 text-[var(--v-accent)] shrink-0" aria-hidden="true" />
                <span className="sr-only">Search events</span>
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search events, artists, or venues"
                  className="w-full bg-transparent text-sm sm:text-base text-[var(--v-text)] placeholder:text-[var(--v-muted)] focus:outline-none"
                />
              </label>

              <div className="hidden sm:block w-px h-7 bg-[var(--v-hairline)]" aria-hidden="true" />

              <DropdownSelect
                ariaLabel="Select location"
                value={heroCity}
                options={heroCityOptions}
                onChange={setHeroCity}
                className="sm:w-48"
                triggerClassName="bg-transparent border-transparent hover:border-[var(--v-hairline)]"
              />

              <button
                type="submit"
                onMouseMove={handleCtaMouseMove}
                onMouseLeave={resetCtaOffset}
                style={{
                  transform: `translate3d(${ctaOffset.x}px, ${ctaOffset.y}px, 0)`,
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] active:scale-[0.98] transition-all duration-150 min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer hibiscus-focus"
              >
                <span>Find events</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {heroSuggestions.length > 0 && (
              <div className="mt-2 rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] overflow-hidden divide-y divide-[var(--v-hairline)]">
                {heroSuggestions.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onNavigate(`/events/${evt.id}`)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-4 hover:bg-[var(--v-raised)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon
                        category={evt.category}
                        className="w-4 h-4 text-[#0A5C46] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--v-text)] truncate">{evt.name}</p>
                        <p className="text-xs text-[var(--v-muted)] truncate">
                          {formatEventDate(evt.eventDate)} · {evt.venue}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-[var(--v-price)] tabular-nums shrink-0">
                      {formatNaira(evt.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Featured events — Editorial Spotlight Cards */}
      {featuredEvents.length > 0 && (
        <section aria-labelledby="featured-heading">
          <ScrollReveal>
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--v-accent)]">
                  <Sparkles className="w-4 h-4 text-[var(--v-price)]" aria-hidden="true" />
                  <span>Curated spotlights</span>
                </div>
                <h2
                  id="featured-heading"
                  className="font-display text-2xl sm:text-3xl font-bold text-[var(--v-text)] mt-1"
                >
                  Featured events
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--v-accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore all</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </ScrollReveal>
          <SpotlightGrid className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {featuredEvents.map((evt, index) => (
              <ScrollMelt key={evt.id} delayMs={index * 50} className="h-full">
                <EventCard
                  event={evt}
                  variant="featured"
                  onSelect={(id) => onNavigate(`/events/${id}`)}
                />
              </ScrollMelt>
            ))}
          </SpotlightGrid>
        </section>
      )}

      {/* 3. Trending now — Momentum & Velocity Cards */}
      {trendingEvents.length > 0 && (
        <section aria-labelledby="trending-heading">
          <ScrollReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B45309]">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                  <span>Moving fast across Nigeria</span>
                </div>
                <h2
                  id="trending-heading"
                  className="font-display text-2xl sm:text-3xl font-bold text-[var(--v-text)] mt-1"
                >
                  Trending now
                </h2>
              </div>
              <span className="text-xs font-medium text-[var(--v-muted)]">
                Live sell-through & remaining gate spots
              </span>
            </div>
          </ScrollReveal>

          <SpotlightGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {trendingEvents.map((evt, index) => (
              <ScrollMelt key={evt.id} delayMs={(index % 3) * 45} className="h-full">
                <EventCard
                  event={evt}
                  variant="trending"
                  rank={index + 1}
                  onSelect={(id) => onNavigate(`/events/${id}`)}
                />
              </ScrollMelt>
            ))}
          </SpotlightGrid>
        </section>
      )}

      {/* 4. Upcoming events + Compact Unified Filter Bar */}
      <section aria-labelledby="upcoming-heading" className="pt-2 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--v-accent)]">
              <CalendarRange className="w-4 h-4" aria-hidden="true" />
              <span>Your next night out</span>
            </div>
            <h2
              id="upcoming-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[var(--v-text)] mt-1"
            >
              Upcoming events
            </h2>
          </div>

          <span className="text-xs font-semibold text-[var(--v-muted)] tabular-nums">
            Showing {upcomingFiltered.length}{' '}
            {upcomingFiltered.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {/* Compact, organised single-strip dropdown toolbar */}
        <div className="rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] p-2 flex flex-col lg:flex-row lg:items-center gap-2">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 flex-1">
            <DropdownSelect
              id="home-filter-vibe"
              ariaLabel="Filter by vibe"
              value={selectedVibe}
              options={vibeDropdownOptions}
              onChange={setSelectedVibe}
              compact
              active={selectedVibe !== 'All vibes'}
            />

            <DropdownSelect
              id="home-filter-location"
              ariaLabel="Filter by location"
              value={filterCity}
              options={filterCityOptions}
              onChange={setFilterCity}
              compact
              active={filterCity !== 'All'}
            />

            <DropdownSelect
              id="home-filter-date"
              ariaLabel="Filter by date"
              value={filterDateWindow}
              options={dateWindowOptions}
              onChange={setFilterDateWindow}
              compact
              active={filterDateWindow !== 'any'}
            />

            <DropdownSelect
              id="home-filter-price"
              ariaLabel="Filter by price"
              value={filterPrice}
              options={priceOptions}
              onChange={setFilterPrice}
              compact
              active={filterPrice !== 'any'}
              menuAlign="right"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetUpcomingFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#0A5C46] bg-[#ECFDF5] hover:bg-[#D1FAE5] min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>

        {upcomingFiltered.length === 0 ? (
          <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-10 text-center">
            <p className="font-display text-lg font-bold text-[var(--v-text)]">
              No events match those filters
            </p>
            <p className="text-sm text-[var(--v-muted)] mt-1.5">
              Try switching to all vibes or widening your city and date window.
            </p>
            <button
              type="button"
              onClick={resetUpcomingFilters}
              className="mt-5 inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] active:scale-[0.98] transition-all duration-150 min-h-[44px] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset filters
            </button>
          </div>
        ) : (
          <SpotlightGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingFiltered.map((evt, index) => (
              <ScrollMelt key={evt.id} delayMs={(index % 3) * 45} className="h-full">
                <EventCard
                  event={evt}
                  onSelect={(id) => onNavigate(`/events/${id}`)}
                />
              </ScrollMelt>
            ))}
          </SpotlightGrid>
        )}
      </section>
    </div>
  );
};
