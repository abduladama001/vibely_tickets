import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  CopyPlus,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  Search,
  TrendingUp,
  X,
} from 'lucide-react';
import { EventItem } from '../../types/vibely';
import { formatEventDate, formatNaira } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { ConfirmDialog } from '../../components/Overlays';

interface StaffOverviewPageProps {
  onNavigate: (path: string) => void;
}

interface RowActionsProps {
  evt: EventItem;
  waitlistCount: number;
  availableCount: number;
  onNotifyWaitlist: () => void;
  onOpenNote: () => void;
  onDuplicate: () => void;
  onCancelRefund: () => void;
}

const EventRowActionsMenu: React.FC<RowActionsProps> = ({
  evt,
  waitlistCount,
  availableCount,
  onNotifyWaitlist,
  onOpenNote,
  onDuplicate,
  onCancelRefund,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isCancelled = evt.status === 'cancelled';

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const el = btnRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const menuW = 196;
      const menuH = 190;
      const openUp = window.innerHeight - r.bottom < menuH + 12 && r.top > menuH;
      const left = Math.max(12, Math.min(r.right - menuW, window.innerWidth - menuW - 12));
      const top = openUp ? r.top - menuH - 6 : r.bottom + 6;
      setCoords({ top, left });
    };
    place();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!btnRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${evt.name}`}
        className="p-2 rounded-lg border border-[#DDD7C9] text-[#5A6270] hover:text-[#14181F] hover:border-[#0A5C46] transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ position: 'fixed', top: coords.top, left: coords.left, width: 196 }}
            className="z-[90] rounded-xl bg-white border border-[#DDD7C9] shadow-lg p-1.5 text-xs font-semibold text-[#14181F] animate-dropdown-in"
          >
            {waitlistCount > 0 && availableCount > 0 && !isCancelled && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onNotifyWaitlist();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#92400E] hover:bg-[#FFFBEB] text-left cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Notify waitlist ({waitlistCount})
              </button>
            )}
            {!isCancelled && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onOpenNote();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#0A5C46] hover:bg-[#ECFDF5] text-left cursor-pointer"
              >
                <MessageSquareText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Live arrival note
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDuplicate();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[#F7F5F0] text-left cursor-pointer"
            >
              <CopyPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Duplicate event
            </button>
            {!isCancelled && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onCancelRefund();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2] text-left cursor-pointer mt-0.5 border-t border-[#DDD7C9]/70 pt-2"
              >
                <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Cancel + refund all
              </button>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

export const StaffOverviewPage: React.FC<StaffOverviewPageProps> = ({ onNavigate }) => {
  const {
    db,
    getEventSoldCount,
    getEventAvailableCount,
    getEventWaitlistCount,
    cancelEventAndRefundAll,
    duplicateEvent,
    updateHostNote,
    notifyEventWaitlist,
  } = useVibely();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'cancelled'>('all');
  const [cancelTarget, setCancelTarget] = useState<EventItem | null>(null);
  const [noteTarget, setNoteTarget] = useState<EventItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  useEffect(() => {
    if (!noteTarget) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNoteTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [noteTarget]);

  const metrics = useMemo(() => {
    const validTickets = db.tickets.filter((t) => t.status === 'active' || t.status === 'used');
    const totalRevenue = validTickets.reduce((s, t) => s + t.pricePaid, 0);
    const usedCount = db.tickets.filter((t) => t.status === 'used').length;
    const activeEvents = db.events.filter((e) => e.status === 'active').length;
    const refundedCount = db.tickets.filter((t) => t.status === 'refunded').length;
    return {
      totalRevenue,
      soldCount: validTickets.length,
      activeEvents,
      usedCount,
      refundedCount,
    };
  }, [db.events, db.tickets]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.events
      .filter((e) => {
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        if (q) {
          return `${e.name} ${e.venue} ${e.city}`.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());
  }, [db.events, search, statusFilter]);

  const targetActiveTicketCount = cancelTarget
    ? db.tickets.filter(
        (t) => t.eventId === cancelTarget.id && (t.status === 'active' || t.status === 'reserved')
      ).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
            Overview and events
          </h1>
          <p className="text-sm text-[#5A6270] mt-0.5">
            Live ticket velocity, capacities, waitlists, and event controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/staff/create')}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] transition-colors min-h-[48px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          Create event
        </button>
      </div>

      {/* KPI Stat Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Net ticket revenue</p>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-1 tabular-nums">
            {formatNaira(metrics.totalRevenue)}
          </p>
          <p className="inline-flex items-center gap-1 text-xs font-bold text-[#0A5C46] mt-2">
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            Active & checked-in passes
          </p>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Tickets sold</p>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-1 tabular-nums">
            {metrics.soldCount}
          </p>
          <p className="text-xs font-semibold text-[#0A5C46] mt-2 tabular-nums">
            {metrics.refundedCount} refunded passes
          </p>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Active events</p>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-1 tabular-nums">
            {metrics.activeEvents}
          </p>
          <p className="text-xs text-[#5A6270] mt-2 tabular-nums">
            {db.waitlist.filter((w) => (w.status ?? 'waiting') === 'waiting').length} waiting on waitlists
          </p>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <p className="text-xs font-semibold text-[#5A6270]">Checked-in at door</p>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-1 tabular-nums">
            {metrics.usedCount}
          </p>
          <p className="text-xs font-semibold text-[#0A5C46] mt-2">
            Verified via QR gate
          </p>
        </div>
      </div>

      {/* Events Table */}
      <div className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DDD7C9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#5A6270] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter events by name or venue…"
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#14181F]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] self-start">
            {(['all', 'active', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-[#0A5C46] text-white'
                    : 'text-[#5A6270] hover:text-[#14181F]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile stacked event cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {filteredEvents.length === 0 ? (
            <p className="py-10 px-4 text-center text-sm text-[#5A6270]">
              No events match your search.
            </p>
          ) : (
            filteredEvents.map((evt) => {
              const sold = getEventSoldCount(evt.id);
              const avail = getEventAvailableCount(evt.id);
              const wl = getEventWaitlistCount(evt.id);
              const isCancelled = evt.status === 'cancelled';
              return (
                <div key={evt.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-[#14181F]">{evt.name}</h3>
                      <p className="text-xs text-[#5A6270] mt-0.5 truncate">{evt.venue}</p>
                      <p className="text-xs text-[#5A6270] mt-0.5 tabular-nums">
                        {formatEventDate(evt.eventDate)} ·{' '}
                        {evt.rows && evt.seatsPerRow
                          ? `Seat map (${evt.rows}×${evt.seatsPerRow})`
                          : 'General admission'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                        isCancelled ? 'text-[#B91C1C]' : 'text-[#15803D]'
                      }`}
                    >
                      {isCancelled ? (
                        <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {isCancelled ? 'Cancelled' : 'Active'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs bg-[#FBF9F5] rounded-xl px-3 py-2 border border-[#DDD7C9]/70 tabular-nums">
                    <span className="font-semibold text-[#14181F]">
                      {sold} / {evt.capacity} sold
                      {wl > 0 ? ` · ${wl} waitlisted` : ''}
                    </span>
                    <span className="font-bold text-[#14181F]">{formatNaira(evt.price)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {wl > 0 && avail > 0 && !isCancelled && (
                      <button
                        type="button"
                        onClick={() => void notifyEventWaitlist(evt.id)}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7] min-h-[40px] cursor-pointer"
                      >
                        <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                        Notify ({wl})
                      </button>
                    )}
                    {!isCancelled && (
                      <button
                        type="button"
                        onClick={() => {
                          setNoteTarget(evt);
                          setNoteDraft(evt.hostNote ?? '');
                        }}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:bg-[#ECFDF5] min-h-[40px] cursor-pointer"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                        Live note
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void duplicateEvent(evt.id)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:bg-[#F7F5F0] min-h-[40px] cursor-pointer"
                    >
                      <CopyPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/staff/edit/${evt.id}`)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:bg-[#F7F5F0] min-h-[40px] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    {!isCancelled ? (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(evt)}
                        className="px-3 py-2 rounded-lg border border-[#FCA5A5] text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] min-h-[40px] cursor-pointer"
                      >
                        Cancel + refund
                      </button>
                    ) : (
                      <span className="text-xs text-[#5A6270] px-1">Refunded</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3.5 px-5">Event</th>
                <th className="py-3.5 px-4">Venue & Date</th>
                <th className="py-3.5 px-4 w-48">Sales & Capacity</th>
                <th className="py-3.5 px-4 text-right">Price</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#5A6270]">
                    No events match your search.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => {
                  const sold = getEventSoldCount(evt.id);
                  const avail = getEventAvailableCount(evt.id);
                  const wl = getEventWaitlistCount(evt.id);
                  const isCancelled = evt.status === 'cancelled';
                  const pct =
                    evt.capacity > 0 ? Math.min(100, Math.round((sold / evt.capacity) * 100)) : 0;
                  return (
                    <tr key={evt.id} className="hover:bg-[#FBF9F5] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-[#14181F]">{evt.name}</div>
                        <div className="text-xs text-[#5A6270] mt-0.5">
                          {evt.rows && evt.seatsPerRow
                            ? `Seat map (${evt.rows}×${evt.seatsPerRow})`
                            : 'General admission'}
                          {wl > 0 && (
                            <span className="text-[#B45309] font-semibold">
                              {' '}
                              · {wl} waitlisted
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-[#14181F] max-w-[230px] truncate">
                          {evt.venue}
                        </div>
                        <div className="text-xs text-[#5A6270] whitespace-nowrap tabular-nums mt-0.5">
                          {formatEventDate(evt.eventDate)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-between text-xs font-semibold tabular-nums mb-1">
                          <span className="text-[#14181F]">
                            {sold} / {evt.capacity}
                          </span>
                          <span className="text-[#5A6270]">{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 80 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums whitespace-nowrap text-[#14181F]">
                        {evt.price === 0 ? 'Free' : formatNaira(evt.price)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${
                            isCancelled ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {isCancelled ? (
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {isCancelled ? 'Cancelled' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/staff/edit/${evt.id}`)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                            Edit
                          </button>
                          <EventRowActionsMenu
                            evt={evt}
                            waitlistCount={wl}
                            availableCount={avail}
                            onNotifyWaitlist={() => void notifyEventWaitlist(evt.id)}
                            onOpenNote={() => {
                              setNoteTarget(evt);
                              setNoteDraft(evt.hostNote ?? '');
                            }}
                            onDuplicate={() => void duplicateEvent(evt.id)}
                            onCancelRefund={() => setCancelTarget(evt)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Quick Live Arrival Note Modal */}
      {noteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1614]/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Update live arrival note"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNoteTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-[24px] bg-white border border-[#DDD7C9] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#14181F]">
                  Live arrival note
                </h2>
                <p className="text-xs text-[#5A6270] mt-0.5">{noteTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-xl text-[#5A6270] hover:text-[#14181F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. Gate B is now open for express QR scanning. Doors open at 6:30 PM."
              className="w-full px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#0A5C46]"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void updateHostNote(noteTarget.id, noteDraft);
                  setNoteTarget(null);
                }}
                className="px-5 py-2 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] cursor-pointer"
              >
                Publish note
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`Cancel ${cancelTarget?.name}?`}
        description={`This will mark the event cancelled, refund ${targetActiveTicketCount} active/reserved ticket(s), release all seats, and email every buyer.`}
        confirmLabel="Cancel + refund all"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) void cancelEventAndRefundAll(cancelTarget.id);
          setCancelTarget(null);
        }}
      />
    </div>
  );
};
