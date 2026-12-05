import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bookmark, Clock, Heart, MessageSquareText, Star, Ticket as TicketIcon, WifiOff, X } from 'lucide-react';
import { Ticket } from '../types/vibely';
import { formatEventDate, formatNaira } from '../lib/format';
import { useVibely } from '../lib/store';
import { PaperTicketStub } from '../components/PaperTicketStub';
import { ScrollMelt } from '../components/ScrollReveal';
import { ConfirmDialog } from '../components/Overlays';
import {
  FullScreenQrModal,
  PrintTicketModal,
  TransferTicketModal,
} from '../components/TicketModals';

interface MyTicketsPageProps {
  onNavigate: (path: string) => void;
}

export const MyTicketsPage: React.FC<MyTicketsPageProps> = ({ onNavigate }) => {
  const {
    db,
    currentUser,
    savedEventIds,
    isOnline,
    getTicketsForUser,
    getEventById,
    refundTicket,
    transferTicket,
    cancelOrder,
    rateEvent,
    isFollowingHost,
    toggleFollowHost,
    toggleSaveEvent,
  } = useVibely();

  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [qrTicket, setQrTicket] = useState<Ticket | null>(null);
  const [printTicket, setPrintTicket] = useState<Ticket | null>(null);
  const [transferTarget, setTransferTarget] = useState<Ticket | null>(null);
  const [refundTarget, setRefundTarget] = useState<Ticket | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<string | null>(null);

  const userTickets = useMemo(
    () => getTicketsForUser(currentUser),
    [getTicketsForUser, currentUser]
  );

  const nowMs = useMemo(() => Date.now(), [db.events, db.tickets]);

  const { upcoming, past, pendingOrders } = useMemo(() => {
    const up: Ticket[] = [];
    const pa: Ticket[] = [];
    for (const t of userTickets) {
      const evt = getEventById(t.eventId);
      const evtTime = evt ? new Date(evt.eventDate).getTime() : 0;
      if (
        evtTime >= nowMs - 6 * 60 * 60 * 1000 &&
        t.status !== 'used' &&
        t.status !== 'refunded'
      ) {
        up.push(t);
      } else {
        pa.push(t);
      }
    }
    const pending = currentUser
      ? db.orders.filter(
          (o) =>
            o.status === 'pending_payment' &&
            (o.userId === currentUser.id ||
              o.buyerEmail.toLowerCase() === currentUser.email.toLowerCase())
        )
      : [];
    return { upcoming: up, past: pa, pendingOrders: pending };
  }, [userTickets, getEventById, nowMs, currentUser, db.orders]);

  const upcomingHostNotes = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ eventId: string; eventName: string; hostName: string; note: string }> = [];
    for (const t of upcoming) {
      if (t.status !== 'active' || seen.has(t.eventId)) continue;
      const evt = getEventById(t.eventId);
      if (evt?.hostNote) {
        seen.add(t.eventId);
        list.push({
          eventId: evt.id,
          eventName: evt.name,
          hostName: evt.host?.name ?? 'Event host',
          note: evt.hostNote,
        });
      }
    }
    return list;
  }, [upcoming, getEventById]);

  const savedEvents = useMemo(
    () =>
      savedEventIds
        .map((id) => getEventById(id))
        .filter((evt): evt is NonNullable<typeof evt> => Boolean(evt && evt.status === 'active')),
    [savedEventIds, getEventById]
  );

  const followedHostDrops = useMemo(() => {
    if (db.followedHosts.length === 0) return [];
    const followedSet = new Set(db.followedHosts);
    return db.events
      .filter(
        (evt) =>
          evt.status === 'active' &&
          evt.host &&
          followedSet.has(evt.host.id) &&
          new Date(evt.eventDate).getTime() >= nowMs
      )
      .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime())
      .slice(0, 3);
  }, [db.events, db.followedHosts, nowMs]);

  if (!currentUser) {
    return (
      <div className="max-w-[720px] mx-auto px-4 py-16 text-center">
        <div className="rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-10">
          <TicketIcon className="w-10 h-10 text-[var(--v-accent)] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[var(--v-text)] mt-4">
            Sign in to view your passes
          </h1>
          <p className="text-sm text-[var(--v-muted)] mt-2">
            Your QR tickets, receipts, and seat reservations live here.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/auth')}
            className="mt-6 px-7 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
          >
            Sign in to Vibely
          </button>
        </div>
      </div>
    );
  }

  const displayed = tab === 'upcoming' ? upcoming : past;

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-14 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--v-text)]">
            My tickets
          </h1>
          <p className="text-sm text-[var(--v-muted)] mt-1">
            Signed in as {currentUser.name} ({currentUser.email})
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] self-start">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`relative px-5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer tabular-nums ${
              tab === 'upcoming'
                ? 'text-[var(--v-primary-ink)]'
                : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
            }`}
          >
            {tab === 'upcoming' && (
              <motion.span
                layoutId="tickets-tab-bg"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                className="absolute inset-0 rounded-lg bg-[var(--v-primary)]"
              />
            )}
            <span className="relative z-10">Upcoming ({upcoming.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`relative px-5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer tabular-nums ${
              tab === 'past'
                ? 'text-[var(--v-primary-ink)]'
                : 'text-[var(--v-muted)] hover:text-[var(--v-text)]'
            }`}
          >
            {tab === 'past' && (
              <motion.span
                layoutId="tickets-tab-bg"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                className="absolute inset-0 rounded-lg bg-[var(--v-primary)]"
              />
            )}
            <span className="relative z-10">Past ({past.length})</span>
          </button>
        </div>
      </div>

      {!isOnline && (
        <div
          role="status"
          className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#92400E]"
        >
          <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Offline wallet mode — your cached passes and gate QR codes work without internet.</span>
        </div>
      )}

      {tab === 'upcoming' && upcomingHostNotes.length > 0 && (
        <div className="rounded-[20px] bg-[#ECFDF5] border border-[#A7F3D0] p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0A5C46]">
            <MessageSquareText className="w-4 h-4" aria-hidden="true" />
            Arrival notes from your hosts
          </div>
          <div className="space-y-2.5">
            {upcomingHostNotes.map((item) => (
              <div
                key={item.eventId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80 rounded-xl px-4 py-3 border border-[#A7F3D0]"
              >
                <div className="text-xs sm:text-sm text-[#14181F]">
                  <span className="font-bold text-[#0A5C46]">{item.eventName}</span>{' '}
                  <span className="text-[#5A6270]">({item.hostName}):</span> {item.note}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/events/${item.eventId}`)}
                  className="text-xs font-bold text-[#0A5C46] hover:underline shrink-0 self-start sm:self-center cursor-pointer"
                >
                  Event details
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'upcoming' && followedHostDrops.length > 0 && (
        <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A5C46]">
              <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
              From hosts you follow
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/explore')}
              className="text-xs font-bold text-[#0A5C46] hover:underline cursor-pointer"
            >
              Browse all
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {followedHostDrops.map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => onNavigate(`/events/${evt.id}`)}
                className="text-left p-3.5 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] hover:border-[#0A5C46] transition-colors flex flex-col justify-between gap-2 cursor-pointer"
              >
                <div>
                  <p className="text-[11px] font-semibold text-[#0A5C46] truncate">
                    {evt.host?.name}
                  </p>
                  <p className="font-display text-sm font-bold text-[var(--v-text)] mt-0.5 line-clamp-1">
                    {evt.name}
                  </p>
                  <p className="text-[11px] text-[var(--v-muted)] mt-0.5">
                    {formatEventDate(evt.eventDate)} · {evt.city}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[var(--v-hairline)]">
                  <span className="font-bold text-[var(--v-price)] tabular-nums">
                    {formatNaira(evt.price)}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0A5C46]">
                    View <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'upcoming' && savedEvents.length > 0 && (
        <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0A5C46]">
              <Bookmark className="w-4 h-4 fill-current" aria-hidden="true" />
              Saved events ({savedEvents.length})
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/explore?saved=1')}
              className="text-xs font-bold text-[#0A5C46] hover:underline cursor-pointer"
            >
              View in Explore
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {savedEvents.slice(0, 6).map((evt) => (
              <div
                key={evt.id}
                className="p-3.5 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/events/${evt.id}`)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold text-[#0A5C46] truncate">
                      {evt.category}
                    </p>
                    <p className="font-display text-sm font-bold text-[var(--v-text)] mt-0.5 line-clamp-1">
                      {evt.name}
                    </p>
                    <p className="text-[11px] text-[var(--v-muted)] mt-0.5">
                      {formatEventDate(evt.eventDate)} · {evt.city}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleSaveEvent(evt.id, evt.name)}
                    aria-label={`Remove ${evt.name} from saved`}
                    className="p-1 rounded-lg text-[var(--v-muted)] hover:text-[#B91C1C] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-[var(--v-hairline)]">
                  <span className="font-bold text-[var(--v-price)] tabular-nums">
                    {formatNaira(evt.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/events/${evt.id}`)}
                    className="inline-flex items-center gap-1 font-bold text-[#0A5C46] hover:underline cursor-pointer"
                  >
                    Book <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {pendingOrders.length > 0 && (
        <div className="space-y-3">
          {pendingOrders.map((po) => {
            const evt = getEventById(po.eventId);
            const poTickets = db.tickets.filter((t) => t.orderId === po.id);
            const total = poTickets.reduce((s, t) => s + t.pricePaid, 0);
            return (
              <div
                key={po.id}
                className="rounded-[20px] bg-[#FFFBEB] border border-[#FCD34D] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-[#14181F]">
                      Unpaid reservation · {evt?.name ?? 'Event'} ({po.orderNumber})
                    </p>
                    <p className="text-xs text-[#5A6270] mt-0.5 tabular-nums">
                      {poTickets.length} ticket(s) · {formatNaira(total)} due
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/checkout/${po.id}`)}
                    className="px-5 py-2 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold min-h-[40px] cursor-pointer"
                  >
                    Complete payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setCancelOrderTarget(po.id)}
                    className="px-4 py-2 rounded-xl border border-[#D97706]/40 text-[#92400E] text-xs font-bold min-h-[40px] cursor-pointer"
                  >
                    Cancel order
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        >
          {displayed.length === 0 ? (
            <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-12 text-center">
              <TicketIcon className="w-9 h-9 text-[var(--v-muted)] mx-auto" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[var(--v-text)] mt-3">
                {tab === 'upcoming' ? 'No upcoming tickets yet' : 'No past tickets yet'}
              </h2>
              <p className="text-sm text-[var(--v-muted)] mt-1.5">
                {tab === 'upcoming'
                  ? 'Find a concert, food festival, or comedy room across Nigeria.'
                  : 'Events you have attended will appear here after the date passes.'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/explore')}
                className="mt-6 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
              >
                Explore events
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {displayed.map((t, idx) => {
                const evt = getEventById(t.eventId);
                const ord = db.orders.find((o) => o.id === t.orderId);
                const savedRating = evt ? db.eventRatings[evt.id] ?? 0 : 0;
                const hostFollowed = evt?.host ? isFollowingHost(evt.host.id) : false;

                return (
                  <ScrollMelt key={t.uuid} delayMs={Math.min(idx * 35, 105)}>
                    <div className="space-y-2.5">
                      <PaperTicketStub
                        ticket={t}
                        event={evt}
                        order={ord}
                        onOpenFullScreenQr={setQrTicket}
                        onPrintPdf={setPrintTicket}
                        onTransferTicket={tab === 'upcoming' ? setTransferTarget : undefined}
                        onOpenPublicView={(uuid) => onNavigate(`/tickets/${uuid}/view`)}
                        onRefundTicket={tab === 'upcoming' ? setRefundTarget : undefined}
                      />

                      {tab === 'past' && evt && t.status === 'used' && (
                        <div className="rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-bold text-[#0A5C46]">
                              Attended memory · How was {evt.name}?
                            </p>
                            <div className="flex items-center gap-1.5 mt-2">
                              {[1, 2, 3, 4, 5].map((star) => {
                                const filled = star <= savedRating;
                                return (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() => void rateEvent(evt.id, star)}
                                    aria-label={`Rate ${star} out of 5 stars`}
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                      filled
                                        ? 'text-[#B45309] bg-[#FEF3C7]'
                                        : 'text-[var(--v-muted)] hover:text-[#B45309] hover:bg-[var(--v-bg)]'
                                    }`}
                                  >
                                    <Star
                                      className={`w-4 h-4 ${filled ? 'fill-current' : ''}`}
                                      aria-hidden="true"
                                    />
                                  </button>
                                );
                              })}
                              <span className="text-xs text-[var(--v-muted)] ml-2">
                                {savedRating > 0 ? `Rated ${savedRating}/5` : 'Tap to rate the vibe'}
                              </span>
                            </div>
                          </div>

                          {evt.host && (
                            <button
                              type="button"
                              onClick={() => void toggleFollowHost(evt.host!.id, evt.host!.name)}
                              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold min-h-[40px] shrink-0 cursor-pointer transition-colors ${
                                hostFollowed
                                  ? 'bg-[#0A5C46] text-white'
                                  : 'border border-[var(--v-hairline)] bg-[var(--v-bg)] text-[var(--v-text)] hover:border-[#0A5C46]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${hostFollowed ? 'fill-current' : ''}`}
                                aria-hidden="true"
                              />
                              {hostFollowed ? `Following ${evt.host.name}` : `Follow ${evt.host.name}`}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </ScrollMelt>
                );
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <FullScreenQrModal
        ticket={qrTicket}
        event={qrTicket ? getEventById(qrTicket.eventId) : undefined}
        onClose={() => setQrTicket(null)}
      />

      <PrintTicketModal
        tickets={printTicket ? [printTicket] : []}
        event={printTicket ? getEventById(printTicket.eventId) : undefined}
        order={printTicket ? db.orders.find((o) => o.id === printTicket.orderId) : undefined}
        onClose={() => setPrintTicket(null)}
      />

      <TransferTicketModal
        ticket={transferTarget}
        event={transferTarget ? getEventById(transferTarget.eventId) : undefined}
        onClose={() => setTransferTarget(null)}
        onTransfer={transferTicket}
      />

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Refund this ticket?"
        description="This pass will be marked refunded and cannot be scanned at the door."
        confirmLabel="Refund ticket"
        onCancel={() => setRefundTarget(null)}
        onConfirm={() => {
          if (refundTarget) void refundTicket(refundTarget.uuid);
          setRefundTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelOrderTarget)}
        title="Cancel unpaid order?"
        description="All reserved spots for this order will be released."
        confirmLabel="Cancel order"
        onCancel={() => setCancelOrderTarget(null)}
        onConfirm={() => {
          if (cancelOrderTarget) void cancelOrder(cancelOrderTarget);
          setCancelOrderTarget(null);
        }}
      />
    </div>
  );
};
