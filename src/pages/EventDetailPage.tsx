import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Ban,
  BellPlus,
  Bookmark,
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  Info,
  MapPin,
  MessageSquareText,
  Minus,
  Phone,
  Plus,
  Share2,
  Sparkles,
  Star,
  Tag,
  UserPlus,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PromoCode } from '../types/vibely';
import { useVibely } from '../lib/store';
import {
  downloadEventIcs,
  formatEventDateTime,
  formatNaira,
  rowLabel,
} from '../lib/format';
import { DropdownSelect } from '../components/DropdownSelect';

interface EventDetailPageProps {
  eventId: string;
  onNavigate: (path: string) => void;
}

export const EventDetailPage: React.FC<EventDetailPageProps> = ({ eventId, onNavigate }) => {
  const {
    db,
    currentUser,
    getEventById,
    getEventAvailableCount,
    getEventSeats,
    getSeatPrice,
    getEventWaitlistCount,
    getEventRatingSummary,
    getAttendeePulse,
    isFollowingHost,
    toggleFollowHost,
    isEventSaved,
    toggleSaveEvent,
    checkPromoCode,
    updateProfile,
    findBestSeatsTogether,
    reserveOrder,
    joinWaitlist,
    pushToast,
  } = useVibely();

  const checkoutRef = useRef<HTMLFormElement | null>(null);
  const seatSelectionRef = useRef<HTMLElement | null>(null);
  const event = getEventById(eventId);
  const availableCount = event ? getEventAvailableCount(event.id) : 0;
  const seats = useMemo(() => (event ? getEventSeats(event.id) : []), [event, getEventSeats]);
  const isSeated = Boolean(event?.rows && event?.seatsPerRow);
  const hasTiers = Boolean(event?.tiers && event.tiers.length > 0);

  const [quantity, setQuantity] = useState(1);
  const [selectedTierId, setSelectedTierId] = useState<string>(event?.tiers?.[0]?.id ?? '');
  const [togetherCount, setTogetherCount] = useState(2);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [seatZoom, setSeatZoom] = useState(1);
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [buyerName, setBuyerName] = useState(currentUser?.name ?? '');
  const [buyerEmail, setBuyerEmail] = useState(currentUser?.email ?? '');
  const [buyerPhone, setBuyerPhone] = useState(currentUser?.phone ?? '');
  const [showAssignGuests, setShowAssignGuests] = useState(false);
  const [guestAssignments, setGuestAssignments] = useState<
    Array<{ name: string; email: string }>
  >([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoFeedback, setPromoFeedback] = useState('');
  const [promoChecking, setPromoChecking] = useState(false);
  const [waitlistName, setWaitlistName] = useState(currentUser?.name ?? '');
  const [waitlistEmail, setWaitlistEmail] = useState(currentUser?.email ?? '');
  const [waitlistDone, setWaitlistDone] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [formError, setFormError] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setSelectedTierId(event?.tiers?.[0]?.id ?? '');
    setTogetherCount(2);
    setSelectedSeatIds([]);
    setSeatZoom(1);
    setSectionFilter('all');
    setShowAssignGuests(false);
    setGuestAssignments([]);
    setPromoInput('');
    setAppliedPromoCode('');
    setAppliedPromo(null);
    setPromoFeedback('');
    setWaitlistDone(false);
    setFormError('');
    setImgError(false);
  }, [eventId, event?.id, event?.tiers]);

  useEffect(() => {
    if (currentUser) {
      setBuyerName((prev) => prev || currentUser.name);
      setBuyerEmail((prev) => prev || currentUser.email);
      setBuyerPhone((prev) => prev || currentUser.phone || '');
      setWaitlistName((prev) => prev || currentUser.name);
      setWaitlistEmail((prev) => prev || currentUser.email);
    }
  }, [currentUser]);

  if (!event) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[var(--v-text)]">Event not found</h1>
        <p className="text-sm text-[var(--v-muted)] mt-2">
          This listing may have been removed or the link is incorrect.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/explore')}
          className="mt-6 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
        >
          Browse events
        </button>
      </div>
    );
  }

  const isCancelled = event.status === 'cancelled';
  const isSoldOut = !isCancelled && availableCount === 0;
  const canPurchase = !isCancelled && !isSoldOut;
  const waitlistCount = getEventWaitlistCount(event.id);
  const ratingSummary = getEventRatingSummary(event.id);
  const pulse = getAttendeePulse(event.id);
  const followingHost = event.host ? isFollowingHost(event.host.id) : false;
  const savedEvent = isEventSaved(event.id);

  const userNotifiedWaitlist = Boolean(
    canPurchase &&
      currentUser &&
      db.waitlist.some(
        (w) =>
          w.eventId === event.id &&
          w.status === 'notified' &&
          w.email.toLowerCase() === currentUser.email.toLowerCase()
      )
  );

  const selectedSeats = seats.filter((s) => selectedSeatIds.includes(s.id));
  const activeGaTier =
    !isSeated && hasTiers
      ? event.tiers!.find((t) => t.id === selectedTierId) ?? event.tiers![0]
      : undefined;

  const subtotal = isSeated
    ? selectedSeats.reduce((sum, s) => sum + getSeatPrice(event, s).price, 0)
    : quantity * (activeGaTier ? activeGaTier.price : event.price);

  const matchedPromo =
    appliedPromo && appliedPromo.code.toUpperCase() === appliedPromoCode.toUpperCase()
      ? appliedPromo
      : appliedPromoCode && event.promoCodes
      ? event.promoCodes.find((p) => p.code.toUpperCase() === appliedPromoCode.toUpperCase())
      : undefined;

  const discountAmount =
    matchedPromo && subtotal > 0
      ? matchedPromo.type === 'percent'
        ? Math.min(subtotal, Math.round((subtotal * matchedPromo.value) / 100))
        : Math.min(subtotal, matchedPromo.value)
      : 0;

  const totalAmount = Math.max(0, subtotal - discountAmount);
  const ticketCount = isSeated ? selectedSeats.length : quantity;

  const seatedTierSections =
    isSeated && event.tiers ? event.tiers.filter((t) => Boolean(t.rowRange)) : [];
  const activeRowFilterTier =
    sectionFilter !== 'all'
      ? seatedTierSections.find((t) => t.id === sectionFilter)
      : undefined;

  const cellPx = Math.round(36 * seatZoom);
  const cellFontPx = Math.max(9, Math.round(11 * seatZoom));
  const fitSeatZoom = event.seatsPerRow
    ? Math.max(0.75, Math.min(1, Number((9 / Math.max(1, event.seatsPerRow)).toFixed(2))))
    : 1;

  const updateGuestField = (idx: number, field: 'name' | 'email', val: string) => {
    setGuestAssignments((prev) => {
      const copy = [...prev];
      while (copy.length <= idx) {
        copy.push({ name: '', email: '' });
      }
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  const toggleSeat = (seatId: string) => {
    if (!canPurchase) return;
    setFormError('');
    setSelectedSeatIds((prev) => {
      if (prev.includes(seatId)) return prev.filter((id) => id !== seatId);
      if (prev.length >= 20) {
        pushToast({ type: 'warn', title: 'Maximum 20 seats per order' });
        return prev;
      }
      return [...prev, seatId];
    });
  };

  const handleSeatsTogether = () => {
    const found = findBestSeatsTogether(event.id, togetherCount);
    if (found.length === 0) {
      pushToast({
        type: 'warn',
        title: `No ${togetherCount} adjacent seats left`,
        detail: 'Try a smaller group size or pick individual seats.',
      });
      return;
    }
    setSelectedSeatIds(found.map((s) => s.id));
    setFormError('');
    pushToast({
      type: 'ok',
      title: `Selected ${found.map((s) => s.label).join(', ')}`,
      detail: 'Best available adjacent seats chosen.',
    });
  };

  const handleApplyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromoCode('');
      setAppliedPromo(null);
      setPromoFeedback('');
      return;
    }
    setPromoChecking(true);
    try {
      const res = await checkPromoCode(event.id, code);
      if (!res.ok || !res.data) {
        setAppliedPromoCode('');
        setAppliedPromo(null);
        setPromoFeedback(res.error ?? 'Invalid promo code for this event.');
        return;
      }
      setAppliedPromoCode(res.data.code);
      setAppliedPromo(res.data);
      setPromoFeedback(
        res.data.type === 'percent'
          ? `${res.data.code} applied (${res.data.value}% off)`
          : `${res.data.code} applied (${formatNaira(res.data.value)} off)`
      );
    } finally {
      setPromoChecking(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({ type: 'ok', title: 'Event link copied', detail: shareUrl });
    } catch {
      pushToast({ type: 'ok', title: 'Share link ready', detail: shareUrl });
    }
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (isSeated && selectedSeatIds.length === 0) {
      setFormError('Pick at least one seat on the map.');
      return;
    }
    const trimmedAttendees = showAssignGuests
      ? Array.from({ length: ticketCount }, (_, i) => ({
          name: guestAssignments[i]?.name ?? '',
          email: guestAssignments[i]?.email ?? '',
        }))
      : undefined;

    setReserving(true);
    try {
      const res = await reserveOrder({
        eventId: event.id,
        buyerName,
        buyerEmail,
        buyerPhone,
        quantity: isSeated ? selectedSeatIds.length : quantity,
        seatIds: isSeated ? selectedSeatIds : undefined,
        tierId: activeGaTier?.id,
        promoCode: appliedPromoCode || undefined,
        attendees: trimmedAttendees,
      });
      if (!res.ok || !res.data) {
        setFormError(res.error ?? 'Could not reserve tickets.');
        return;
      }
      if (currentUser && buyerPhone.trim() && buyerPhone.trim() !== (currentUser.phone ?? '')) {
        void updateProfile({ phone: buyerPhone.trim() });
      }
      onNavigate(`/checkout/${res.data.id}`);
    } finally {
      setReserving(false);
    }
  };

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await joinWaitlist(event.id, waitlistName, waitlistEmail);
    if (!res.ok) {
      pushToast({ type: 'bad', title: res.error ?? 'Could not join waitlist' });
      return;
    }
    setWaitlistDone(true);
  };

  return (
    <div className="pb-24 lg:pb-16">
      {/* Edge-to-edge poster header */}
      <div className="relative w-full h-[320px] sm:h-[420px] bg-[#0D1614] overflow-hidden border-b border-[var(--v-hairline)]">
        {!imgError && event.imagePath ? (
          <img
            src={event.imagePath}
            alt={event.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#14221E] to-[#0D1614]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent"
        />

        <div className="absolute inset-x-0 bottom-0 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 pb-8">
          <button
            type="button"
            onClick={() => onNavigate('/explore')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F7F5F0]/90 hover:text-[#6EE7B7] mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to events
          </button>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#DCE4E0]">
            <span className="text-[#6EE7B7]">{event.category}</span>
            <span aria-hidden="true">·</span>
            <span>{event.city}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {availableCount} of {event.capacity} spots left
            </span>
            {ratingSummary.count > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#FBBF24] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  {ratingSummary.average.toFixed(1)} ({ratingSummary.count})
                </span>
              </>
            )}
          </div>

          <h1
            className="font-display text-3xl sm:text-5xl font-extrabold text-[#F7F5F0] mt-2 leading-tight max-w-3xl"
            style={{ textWrap: 'balance' }}
          >
            {event.name}
          </h1>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-sm text-[#F7F5F0]">
            <span className="inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />
              {formatEventDateTime(event.eventDate)}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
              {event.venue}
            </span>
            <span className="text-lg font-bold text-[#FBBF24] tabular-nums">
              {hasTiers ? `From ${formatNaira(event.price)}` : formatNaira(event.price)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-14 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          {/* Waitlist reopened alert */}
          {userNotifiedWaitlist && (
            <div
              role="status"
              className="rounded-[20px] bg-[#ECFDF5] border border-[#A7F3D0] p-5 flex items-start gap-3"
            >
              <BellPlus className="w-5 h-5 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="font-display text-base font-bold text-[#0A5C46]">
                  Waitlist passes reopened
                </h2>
                <p className="text-xs sm:text-sm text-[#14181F] mt-1">
                  {availableCount} {availableCount === 1 ? 'spot has' : 'spots have'} just returned to inventory. Reserve below before they’re claimed.
                </p>
              </div>
            </div>
          )}

          {/* Cancelled / Sold out + Waitlist notice */}
          {(isCancelled || isSoldOut) && (
            <div
              role="alert"
              className={`rounded-[20px] border p-6 space-y-4 ${
                isCancelled
                  ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#B91C1C]'
                  : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
              }`}
            >
              <div className="flex items-start gap-3">
                <Ban className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#14181F]">
                    {isCancelled ? 'This event has been cancelled' : 'Tickets are sold out'}
                  </h2>
                  <p className="text-sm text-[#5A6270] mt-1">
                    {isCancelled
                      ? 'Ticket purchases are disabled. All existing ticket holders have been refunded automatically.'
                      : `All ${event.capacity} spots are claimed. Join the waitlist (${waitlistCount} waiting) to be notified if a ticket is refunded or spots reopen.`}
                  </p>
                </div>
              </div>

              {isSoldOut && (
                <div className="pt-3 border-t border-[#FDE68A]">
                  {waitlistDone ? (
                    <p className="text-sm font-bold text-[#0A5C46]">
                      You’re on the waitlist — we’ll email {waitlistEmail} as soon as a pass opens up.
                    </p>
                  ) : (
                    <form onSubmit={handleJoinWaitlist} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={waitlistName}
                        onChange={(e) => setWaitlistName(e.target.value)}
                        placeholder="Your name"
                        className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD7C9] text-sm text-[#14181F] placeholder:text-[#5A6270]"
                      />
                      <input
                        type="email"
                        required
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        placeholder="Email for alerts"
                        className="px-4 py-2.5 rounded-xl bg-white border border-[#DDD7C9] text-sm text-[#14181F] placeholder:text-[#5A6270]"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B45309] text-white text-sm font-bold hover:opacity-90 cursor-pointer min-h-[44px]"
                      >
                        <BellPlus className="w-4 h-4" aria-hidden="true" />
                        Join waitlist
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Human Touch: Evening Timeline, Vibe Metadata & Who's Going */}
          {(event.doorsTime || event.headlinerTime || (event.vibeTags && event.vibeTags.length > 0) || pulse.count > 0) && (
            <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-5 sm:p-6 space-y-4">
              {(event.doorsTime || event.headlinerTime) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {event.doorsTime && (
                    <div className="flex items-center gap-3 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] px-4 py-3">
                      <Clock className="w-4 h-4 text-[#0A5C46] shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--v-muted)]">
                          Doors & arrival
                        </p>
                        <p className="text-sm font-bold text-[var(--v-text)]">{event.doorsTime}</p>
                      </div>
                    </div>
                  )}
                  {event.headlinerTime && (
                    <div className="flex items-center gap-3 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] px-4 py-3">
                      <Sparkles className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--v-muted)]">
                          Main moment
                        </p>
                        <p className="text-sm font-bold text-[var(--v-text)]">{event.headlinerTime}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {event.vibeTags && event.vibeTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#5A6270]">
                  <span className="text-xs text-[#0A5C46] font-bold">
                    Expect:
                  </span>
                  {event.vibeTags.map((tag, idx) => (
                    <React.Fragment key={tag}>
                      {idx > 0 && <span aria-hidden="true" className="text-[#CFC8B9]">·</span>}
                      <span className="text-[var(--v-text)]">{tag}</span>
                    </React.Fragment>
                  ))}
                </div>
              )}

              {pulse.count > 0 && !isCancelled && (
                <div className="pt-3 border-t border-[var(--v-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex -space-x-2" aria-hidden="true">
                      {(pulse.names.length > 0 ? pulse.names.slice(0, 4) : ['V']).map((name, idx) => (
                        <span
                          key={`${name}-${idx}`}
                          className="w-8 h-8 rounded-full bg-[#0A5C46] text-white border-2 border-white flex items-center justify-center text-[11px] font-bold"
                        >
                          {name[0]?.toUpperCase() ?? 'G'}
                        </span>
                      ))}
                    </div>
                    <div className="text-xs sm:text-sm">
                      <span className="font-bold text-[var(--v-text)] tabular-nums">
                        {pulse.count} {pulse.count === 1 ? 'person' : 'people'} going
                      </span>
                      {pulse.names.length > 0 && (
                        <span className="text-[var(--v-muted)]">
                          {' '}
                          · {pulse.names.slice(0, 3).join(', ')}
                          {pulse.names.length > 3 ? ` & ${pulse.names.length - 3} more` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46]">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified attendees
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Live Host Note */}
          {event.hostNote && !isCancelled && (
            <section className="rounded-[20px] bg-[#ECFDF5] border border-[#A7F3D0] p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <MessageSquareText className="w-5 h-5 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold text-[#0A5C46]">
                      Live note from {event.host?.name ?? 'your host'}
                    </p>
                    {event.hostNoteUpdatedAt && (
                      <span className="text-[11px] text-[#047857]">
                        · Updated recently
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#14181F] mt-1.5 leading-relaxed">{event.hostNote}</p>
                </div>
              </div>
            </section>
          )}

          {/* Ticket / Seat Selection Card */}
          <section
            ref={seatSelectionRef}
            className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[var(--v-text)]">
                  {isSeated ? 'Pick your seats' : 'Choose your tickets'}
                </h2>
                <p className="text-sm text-[var(--v-muted)] mt-1">
                  {isSeated
                    ? 'Tap seats below or let Vibely pick the best adjacent spots.'
                    : 'General admission — up to 20 tickets per order.'}
                </p>
              </div>

              {!isSeated && (
                <div className="flex items-center gap-3 bg-[var(--v-bg)] border border-[var(--v-hairline)] rounded-xl p-1.5">
                  <button
                    type="button"
                    disabled={!canPurchase || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease ticket quantity"
                    className="w-10 h-10 rounded-lg flex items-center justify-center bg-[var(--v-raised)] text-[var(--v-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-bold text-lg text-[var(--v-text)] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={!canPurchase || quantity >= Math.min(20, availableCount)}
                    onClick={() => setQuantity((q) => Math.min(20, availableCount, q + 1))}
                    aria-label="Increase ticket quantity"
                    className="w-10 h-10 rounded-lg flex items-center justify-center bg-[var(--v-raised)] text-[var(--v-text)] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Ticket Tier Selector for GA or Tier Legend for Seated */}
            {hasTiers && !isSeated && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {event.tiers!.map((tier) => {
                  const selected = (activeGaTier?.id ?? '') === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      disabled={!canPurchase}
                      onClick={() => setSelectedTierId(tier.id)}
                      className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--v-raised)] border-[var(--v-accent)]'
                          : 'bg-[var(--v-bg)] border-[var(--v-hairline)] hover:border-[var(--v-primary)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[var(--v-text)]">{tier.name}</span>
                        <span className="font-bold text-sm text-[var(--v-price)] tabular-nums">
                          {formatNaira(tier.price)}
                        </span>
                      </div>
                      {tier.description && (
                        <p className="text-xs text-[var(--v-muted)] mt-1">{tier.description}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {hasTiers && isSeated && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {event.tiers!.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() =>
                      setSectionFilter((curr) => (curr === tier.id ? 'all' : tier.id))
                    }
                    className={`text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      sectionFilter === tier.id
                        ? 'bg-[#ECFDF5] border-[#0A5C46]'
                        : 'bg-[var(--v-bg)] border-[var(--v-hairline)] hover:border-[#0A5C46]/60'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-[var(--v-text)]">{tier.name}</p>
                      {tier.description && (
                        <p className="text-[11px] text-[var(--v-muted)]">{tier.description}</p>
                      )}
                    </div>
                    <span className="text-sm font-bold text-[var(--v-price)] tabular-nums shrink-0">
                      {formatNaira(tier.price)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {isSeated && event.rows && event.seatsPerRow && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--v-hairline)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--v-muted)]">Group size:</span>
                    <div className="w-28">
                      <DropdownSelect
                        id="together-count"
                        ariaLabel="Group size for adjacent seats"
                        compact
                        value={String(togetherCount)}
                        onChange={(val) => setTogetherCount(Number(val))}
                        options={[2, 3, 4, 5, 6].map((n) => ({
                          value: String(n),
                          label: `${n} seats`,
                        }))}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!canPurchase}
                      onClick={handleSeatsTogether}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-40 transition-colors min-h-[40px] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      Seats together
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {seatedTierSections.length > 0 && (
                      <div className="flex items-center gap-1 bg-[var(--v-bg)] border border-[var(--v-hairline)] rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() => setSectionFilter('all')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            sectionFilter === 'all'
                              ? 'bg-[#0A5C46] text-white'
                              : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
                          }`}
                        >
                          All rows
                        </button>
                        {seatedTierSections.map((tier) => (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => setSectionFilter(tier.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              sectionFilter === tier.id
                                ? 'bg-[#0A5C46] text-white'
                                : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
                            }`}
                          >
                            {tier.name.split('(')[0].trim()}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSeatZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))
                        }
                        aria-label="Zoom out seat map"
                        className="p-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatZoom(1)}
                        className="px-2.5 py-1.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-[11px] font-semibold text-[var(--v-muted)] hover:text-[var(--v-text)] tabular-nums cursor-pointer"
                      >
                        {Math.round(seatZoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSeatZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))
                        }
                        aria-label="Zoom in seat map"
                        className="p-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSeatZoom(fitSeatZoom)}
                        className="px-2.5 py-1.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-[11px] font-bold text-[#0A5C46] hover:border-[#0A5C46] cursor-pointer"
                      >
                        Fit
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-center">
                  <div className="mx-auto max-w-sm py-1.5 rounded-xl bg-[var(--v-raised)] border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-muted)]">
                    Stage
                  </div>
                  {event.seatsPerRow > 8 && (
                    <p className="sm:hidden text-[11px] text-[var(--v-muted)] mt-1.5">
                      Swipe seat grid horizontally or tap Fit to view all {event.seatsPerRow} columns
                    </p>
                  )}
                </div>

                <div className="overflow-x-auto touch-pan-x pb-2">
                  <div className="w-max min-w-full mx-auto space-y-2">
                    {Array.from({ length: event.rows }).map((_, rIdx) => {
                      if (
                        activeRowFilterTier?.rowRange &&
                        (rIdx < activeRowFilterTier.rowRange[0] ||
                          rIdx > activeRowFilterTier.rowRange[1])
                      ) {
                        return null;
                      }
                      const rowSeats = seats.filter((s) => s.rowIndex === rIdx);
                      const isVipRow = Boolean(
                        event.tiers?.some(
                          (t) =>
                            t.price > event.price &&
                            t.rowRange &&
                            rIdx >= t.rowRange[0] &&
                            rIdx <= t.rowRange[1]
                        )
                      );
                      return (
                        <div key={rIdx} className="flex items-center justify-center gap-1.5">
                          <span
                            className={`w-6 text-xs font-bold text-right mr-1 shrink-0 ${
                              isVipRow ? 'text-[var(--v-price)]' : 'text-[var(--v-muted)]'
                            }`}
                            title={isVipRow ? 'VIP Row' : undefined}
                          >
                            {rowLabel(rIdx)}
                          </span>
                          {rowSeats.map((seat) => {
                            const isSelected = selectedSeatIds.includes(seat.id);
                            const disabled = !canPurchase || seat.status !== 'available';

                            let seatClasses =
                              'bg-[var(--v-raised)] border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[var(--v-accent)]';
                            if (isSelected) {
                              seatClasses =
                                'bg-[var(--v-primary)] border-[var(--v-primary)] text-[var(--v-primary-ink)] font-bold animate-seat-pop';
                            } else if (seat.status === 'reserved') {
                              seatClasses =
                                'bg-[#FEF3C7] border-[#D97706]/50 text-[#92400E] cursor-not-allowed';
                            } else if (seat.status === 'booked') {
                              seatClasses =
                                'bg-[var(--v-bg)] border-[var(--v-hairline)] text-[var(--v-muted)]/35 cursor-not-allowed';
                            } else if (isVipRow) {
                              seatClasses =
                                'bg-[var(--v-raised)] border-[var(--v-price)]/60 text-[var(--v-text)] hover:border-[var(--v-accent)]';
                            }

                            return (
                              <button
                                key={seat.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => toggleSeat(seat.id)}
                                aria-label={`Seat ${seat.label}, ${isSelected ? 'selected' : seat.status}`}
                                style={{
                                  width: `${cellPx}px`,
                                  height: `${cellPx}px`,
                                  fontSize: `${cellFontPx}px`,
                                }}
                                className={`rounded-lg border font-semibold tabular-nums transition-colors shrink-0 flex items-center justify-center ${seatClasses} ${
                                  !disabled ? 'cursor-pointer' : ''
                                }`}
                              >
                                {seat.label}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center justify-center gap-5 pt-3 border-t border-[var(--v-hairline)] text-xs text-[var(--v-muted)]">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[var(--v-raised)] border border-[var(--v-hairline)]" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[var(--v-accent)]" />
                    Selected
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[#FEF3C7] border border-[#D97706]/50" />
                    Reserved
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[var(--v-bg)] border border-[var(--v-hairline)] opacity-50" />
                    Booked
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Event Details / Venue / Good to Know */}
          <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--v-text)]">Event details</h2>
              <p className="text-sm sm:text-base text-[var(--v-muted)] mt-2 leading-relaxed">
                {event.description}
              </p>
            </div>

            <div className="pt-5 border-t border-[var(--v-hairline)]">
              <h3 className="font-display text-lg font-bold text-[var(--v-text)]">
                Venue and getting there
              </h3>
              <p className="text-sm text-[var(--v-muted)] mt-1.5">{event.venue}</p>
            </div>

            <div className="pt-5 border-t border-[var(--v-hairline)]">
              <h3 className="font-display text-lg font-bold text-[var(--v-text)]">Good to know</h3>
              <ul className="mt-2.5 space-y-2 text-sm text-[var(--v-muted)]">
                {event.goodToKnow.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-[var(--v-accent)] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-5 border-t border-[var(--v-hairline)] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--v-muted)]">
                Bringing friends or saving the date?
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void toggleSaveEvent(event.id, event.name)}
                  aria-pressed={savedEvent}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors min-h-[42px] cursor-pointer ${
                    savedEvent
                      ? 'bg-[#ECFDF5] border-[#0A5C46] text-[#0A5C46]'
                      : 'border-[var(--v-hairline)] text-[var(--v-text)] hover:border-[var(--v-accent)]'
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 text-[var(--v-accent)] ${savedEvent ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  {savedEvent ? 'Saved' : 'Save event'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadEventIcs(event)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-accent)] transition-colors min-h-[42px] cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
                  Add to calendar
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-accent)] transition-colors min-h-[42px] cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
                  Share / copy link
                </button>
              </div>
            </div>
          </section>

          {/* Verified Host Card */}
          {event.host && (
            <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0"
                    style={{ backgroundColor: event.host.avatarColor || '#0A5C46' }}
                    aria-hidden="true"
                  >
                    {event.host.name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-[var(--v-text)]">
                        {event.host.name}
                      </h2>
                      {event.host.verified && (
                        <span className="inline-flex items-center gap-1 text-[#0A5C46] text-xs font-bold">
                          <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                          Verified host
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--v-muted)] mt-0.5">
                      {event.host.handle} · {event.host.pastEventsCount} events hosted on Vibely
                      {ratingSummary.count > 0
                        ? ` · ${ratingSummary.average.toFixed(1)} ★ (${ratingSummary.count})`
                        : ''}
                    </p>
                    <p className="text-sm text-[var(--v-muted)] mt-3 leading-relaxed">
                      {event.host.bio}
                    </p>
                    <a
                      href={`tel:${event.host.supportPhone.replace(/\s+/g, '')}`}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46] hover:underline"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      Guest desk: {event.host.supportPhone}
                    </a>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleFollowHost(event.host!.id, event.host!.name)}
                  className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-colors min-h-[42px] shrink-0 cursor-pointer ${
                    followingHost
                      ? 'bg-[#0A5C46] text-white'
                      : 'border border-[var(--v-hairline)] bg-[var(--v-bg)] text-[var(--v-text)] hover:border-[#0A5C46]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${followingHost ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  {followingHost ? 'Following' : 'Follow organizer'}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Right: Sticky Purchase Module (scrollable internally if multi-guest rows expand) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto rounded-[20px]">
          <form
            ref={checkoutRef}
            onSubmit={handleReserve}
            className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 space-y-4 pb-8 lg:pb-6"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--v-hairline)]">
              <div>
                <p className="text-xs font-medium text-[var(--v-muted)]">Order summary</p>
                <p className="font-display text-xl font-bold text-[var(--v-text)] mt-0.5 tabular-nums">
                  {ticketCount} {ticketCount === 1 ? 'ticket' : 'tickets'}
                </p>
              </div>
              <div className="text-right">
                {discountAmount > 0 && (
                  <p className="text-xs line-through text-[var(--v-muted)] tabular-nums">
                    {formatNaira(subtotal)}
                  </p>
                )}
                <p className="text-2xl font-bold text-[var(--v-price)] tabular-nums">
                  {formatNaira(totalAmount)}
                </p>
              </div>
            </div>

            {isSeated && (
              <div>
                <p className="text-xs font-semibold text-[var(--v-muted)]">Chosen seats</p>
                {selectedSeats.length > 0 ? (
                  <p className="text-sm font-bold text-[var(--v-accent)] mt-1 tabular-nums">
                    {selectedSeats.map((s) => s.label).join(', ')}
                  </p>
                ) : (
                  <p className="text-xs text-[var(--v-muted)]/70 mt-1">
                    No seats selected yet.
                  </p>
                )}
              </div>
            )}

            {/* Promo code */}
            {canPurchase && (
              <div>
                <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5" htmlFor="promo-code">
                  Promo code{event.promoCodes?.[0]?.code ? ` (try ${event.promoCodes[0].code})` : ''}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag
                      className="w-3.5 h-3.5 text-[var(--v-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="promo-code"
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder={event.promoCodes?.[0]?.code ?? 'Enter promo code'}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-xs font-semibold uppercase text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={promoChecking}
                    onClick={() => void handleApplyPromo()}
                    className="px-4 py-2 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-text)] hover:border-[var(--v-accent)] disabled:opacity-60 cursor-pointer"
                  >
                    {promoChecking ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {promoFeedback && (
                  <p
                    className={`text-[11px] font-semibold mt-1.5 ${
                      appliedPromoCode ? 'text-[#0A5C46]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {promoFeedback}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5" htmlFor="buyer-name">
                Your name
              </label>
              <input
                id="buyer-name"
                type="text"
                required
                disabled={!canPurchase}
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Adaeze Okafor"
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] placeholder:text-[var(--v-muted)]/60 focus:outline-none focus:border-[var(--v-accent)] disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5" htmlFor="buyer-email">
                Email for your tickets
              </label>
              <input
                id="buyer-email"
                type="email"
                required
                disabled={!canPurchase}
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="ada@example.com"
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] placeholder:text-[var(--v-muted)]/60 focus:outline-none focus:border-[var(--v-accent)] disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1.5" htmlFor="buyer-phone">
                WhatsApp / Phone (optional)
              </label>
              <input
                id="buyer-phone"
                type="tel"
                disabled={!canPurchase}
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="+234 803 000 0000"
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] placeholder:text-[var(--v-muted)]/60 focus:outline-none focus:border-[var(--v-accent)] disabled:opacity-50"
              />
            </div>

            {/* Group Pass Assignment at Checkout */}
            {canPurchase && ticketCount > 0 && (
              <div className="pt-1 border-t border-[var(--v-hairline)]">
                <button
                  type="button"
                  onClick={() => setShowAssignGuests((v) => !v)}
                  className="w-full flex items-center justify-between py-2 text-xs font-bold text-[#0A5C46] hover:underline cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    Assign passes to guests (optional)
                  </span>
                  {showAssignGuests ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>

                {showAssignGuests && (
                  <div className="mt-2 space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {Array.from({ length: ticketCount }).map((_, idx) => {
                      const seat = selectedSeats[idx];
                      const passLabel = seat
                        ? `Seat ${seat.label}`
                        : `${activeGaTier?.name ?? 'Pass'} #${idx + 1}`;
                      return (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-1.5"
                        >
                          <p className="text-xs font-semibold text-[var(--v-muted)]">
                            {passLabel}
                          </p>
                          <input
                            type="text"
                            value={guestAssignments[idx]?.name ?? ''}
                            onChange={(e) => updateGuestField(idx, 'name', e.target.value)}
                            placeholder="Guest name (leave blank for buyer)"
                            className="w-full px-3 py-1.5 rounded-lg bg-[var(--v-surface)] border border-[var(--v-hairline)] text-xs text-[var(--v-text)]"
                          />
                          <input
                            type="email"
                            value={guestAssignments[idx]?.email ?? ''}
                            onChange={(e) => updateGuestField(idx, 'email', e.target.value)}
                            placeholder="Guest email (optional)"
                            className="w-full px-3 py-1.5 rounded-lg bg-[var(--v-surface)] border border-[var(--v-hairline)] text-xs text-[var(--v-text)]"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {formError && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 rounded-xl">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={!canPurchase || reserving}
              className="w-full py-3.5 px-6 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-h-[48px] cursor-pointer hibiscus-focus flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              {isCancelled
                ? 'Event cancelled'
                : isSoldOut
                ? 'Sold out'
                : reserving
                ? 'Reserving seats…'
                : totalAmount === 0
                ? 'Reserve free pass'
                : `Continue to payment · ${formatNaira(totalAmount)}`}
            </button>

            <p className="text-[11px] text-[var(--v-muted)] text-center">
              Seats are held for 10 minutes while you complete payment.
            </p>
          </form>
        </aside>
      </div>

      {/* Redesigned Mobile Sticky Checkout Dock (<= 15% viewport height) */}
      {canPurchase && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--v-surface)]/95 backdrop-blur-lg border-t border-[var(--v-hairline)] shadow-[0_-8px_28px_-12px_rgba(13,22,20,0.16)] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] no-print">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-[var(--v-muted)] truncate">
                {isSeated
                  ? ticketCount === 0
                    ? 'Tap seats on the map above'
                    : `${ticketCount} ${ticketCount === 1 ? 'seat' : 'seats'} · ${selectedSeats
                        .slice(0, 3)
                        .map((s) => s.label)
                        .join(', ')}${selectedSeats.length > 3 ? ` +${selectedSeats.length - 3}` : ''}`
                  : `${ticketCount} × ${activeGaTier?.name ?? 'General Admission'}`}
              </p>
              <div className="flex items-baseline gap-2 mt-0.5">
                {isSeated && ticketCount === 0 ? (
                  <p className="font-display text-base font-extrabold text-[var(--v-text)] tabular-nums leading-none">
                    From {formatNaira(event.price)}
                  </p>
                ) : (
                  <p className="font-display text-lg font-extrabold text-[var(--v-price)] tabular-nums leading-none">
                    {totalAmount === 0 ? 'Free pass' : formatNaira(totalAmount)}
                  </p>
                )}
                {discountAmount > 0 && ticketCount > 0 && (
                  <>
                    <span className="text-[11px] line-through text-[var(--v-muted)] tabular-nums">
                      {formatNaira(subtotal)}
                    </span>
                    <span className="text-[11px] font-bold text-[#0A5C46] tabular-nums">
                      -{formatNaira(discountAmount)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {isSeated && ticketCount === 0 ? (
              <button
                type="button"
                onClick={() =>
                  seatSelectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="shrink-0 px-4 py-2.5 rounded-xl border border-[#0A5C46] bg-[#ECFDF5] text-[#0A5C46] text-xs font-bold min-h-[44px] inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-all cursor-pointer hibiscus-focus"
              >
                Pick seats
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }
                className="shrink-0 px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[46px] inline-flex items-center gap-1.5 shadow-sm hover:bg-[var(--v-primary-hover)] active:scale-[0.97] transition-all whitespace-nowrap cursor-pointer hibiscus-focus"
              >
                {totalAmount === 0 ? 'Reserve pass' : 'Continue'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
