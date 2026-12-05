import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  MapPin,
  Pencil,
  QrCode,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { downloadCsv, formatEventDate, formatNaira, formatTimestamp } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { DropdownOption, DropdownSelect } from '../../components/DropdownSelect';

interface StaffAdminOverviewPageProps {
  onNavigate: (path: string) => void;
}

export const StaffAdminOverviewPage: React.FC<StaffAdminOverviewPageProps> = ({ onNavigate }) => {
  const {
    db,
    getEventSoldCount,
    getEventAvailableCount,
    getEventWaitlistCount,
    notifyEventWaitlist,
    releaseExpiredHolds,
  } = useVibely();
  const [cityFilter, setCityFilter] = useState<string>('ALL');

  const cities = useMemo(
    () => Array.from(new Set(db.events.map((e) => e.city))).sort(),
    [db.events]
  );

  const cityOptions = useMemo<DropdownOption[]>(
    () => [
      {
        value: 'ALL',
        label: 'All cities',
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

  const scopedEvents = useMemo(
    () =>
      db.events
        .filter((e) => cityFilter === 'ALL' || e.city === cityFilter)
        .sort((a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()),
    [db.events, cityFilter]
  );

  const scopedEventIds = useMemo(() => new Set(scopedEvents.map((e) => e.id)), [scopedEvents]);

  const metrics = useMemo(() => {
    const scopedTickets = db.tickets.filter((t) => scopedEventIds.has(t.eventId));
    const scopedOrders = db.orders.filter((o) => scopedEventIds.has(o.eventId));
    const validTickets = scopedTickets.filter((t) => t.status === 'active' || t.status === 'used');
    const reservedTickets = scopedTickets.filter((t) => t.status === 'reserved');
    const usedTickets = scopedTickets.filter((t) => t.status === 'used');
    const refundedTickets = scopedTickets.filter((t) => t.status === 'refunded');

    const netRevenue = validTickets.reduce((s, t) => s + t.pricePaid, 0);
    const pendingHoldValue = reservedTickets.reduce((s, t) => s + t.pricePaid, 0);
    const refundedValue = refundedTickets.reduce((s, t) => s + t.pricePaid, 0);

    const seatedSold = validTickets.filter((t) => Boolean(t.seatId)).length;
    const gaSold = validTickets.length - seatedSold;

    const totalCapacity = scopedEvents
      .filter((e) => e.status === 'active')
      .reduce((s, e) => s + e.capacity, 0);
    const activeEventsCount = scopedEvents.filter((e) => e.status === 'active').length;
    const cancelledEventsCount = scopedEvents.filter((e) => e.status === 'cancelled').length;

    const admissionPct =
      validTickets.length > 0 ? Math.round((usedTickets.length / validTickets.length) * 100) : 0;

    const completedOrders = scopedOrders.filter((o) => o.status === 'completed');
    const pendingOrders = scopedOrders.filter((o) => o.status === 'pending_payment');
    const cancelledOrders = scopedOrders.filter((o) => o.status === 'cancelled');

    const waitlistCount = db.waitlist.filter(
      (w) => scopedEventIds.has(w.eventId) && (w.status ?? 'waiting') === 'waiting'
    ).length;

    return {
      netRevenue,
      pendingHoldValue,
      refundedValue,
      soldCount: validTickets.length,
      seatedSold,
      gaSold,
      reservedCount: reservedTickets.length,
      usedCount: usedTickets.length,
      admissionPct,
      refundedCount: refundedTickets.length,
      totalCapacity,
      activeEventsCount,
      cancelledEventsCount,
      completedOrdersCount: completedOrders.length,
      pendingOrders,
      cancelledOrdersCount: cancelledOrders.length,
      waitlistCount,
    };
  }, [db.orders, db.tickets, db.waitlist, scopedEventIds, scopedEvents]);

  const gatewaySummary = useMemo(() => {
    const orderIdsInScope = new Set(
      db.orders.filter((o) => scopedEventIds.has(o.eventId)).map((o) => o.id)
    );
    const succeeded = db.payments.filter(
      (p) => p.status === 'succeeded' && orderIdsInScope.has(p.orderId)
    );
    const map = new Map<string, { count: number; gross: number; fee: number }>();
    for (const p of succeeded) {
      const rate =
        p.provider === 'paystack'
          ? 0.015
          : p.provider === 'flutterwave'
          ? 0.014
          : p.provider === 'stripe'
          ? 0.029
          : 0;
      const fee = Math.round(p.amount * rate);
      const prev = map.get(p.provider) ?? { count: 0, gross: 0, fee: 0 };
      map.set(p.provider, {
        count: prev.count + 1,
        gross: prev.gross + p.amount,
        fee: prev.fee + fee,
      });
    }
    const rows = Array.from(map.entries())
      .map(([provider, stats]) => ({
        provider,
        ...stats,
        net: stats.gross - stats.fee,
      }))
      .sort((a, b) => b.gross - a.gross);
    const totalGross = Math.max(1, rows.reduce((s, r) => s + r.gross, 0));
    return { rows, totalGross };
  }, [db.orders, db.payments, scopedEventIds]);

  const eventRows = useMemo(() => {
    return scopedEvents.map((evt) => {
      const sold = getEventSoldCount(evt.id);
      const available = getEventAvailableCount(evt.id);
      const waitlist = getEventWaitlistCount(evt.id);
      const evtTickets = db.tickets.filter(
        (t) => t.eventId === evt.id && (t.status === 'active' || t.status === 'used')
      );
      const used = evtTickets.filter((t) => t.status === 'used').length;
      const revenue = evtTickets.reduce((s, t) => s + t.pricePaid, 0);
      const occupancyPct =
        evt.capacity > 0 ? Math.min(100, Math.round((sold / evt.capacity) * 100)) : 0;
      return {
        event: evt,
        sold,
        available,
        waitlist,
        used,
        revenue,
        occupancyPct,
      };
    });
  }, [scopedEvents, db.tickets, getEventSoldCount, getEventAvailableCount, getEventWaitlistCount]);

  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      tone: 'warn' | 'bad' | 'ok';
      title: string;
      detail: string;
      actionLabel: string;
      actionPath: string;
      quickActionLabel?: string;
      onQuickAction?: () => void;
    }> = [];

    if (metrics.pendingOrders.length > 0) {
      items.push({
        id: 'pending-holds',
        tone: 'warn',
        title: `${metrics.pendingOrders.length} unpaid checkout hold(s) active`,
        detail: `${formatNaira(metrics.pendingHoldValue)} awaiting payment before 10-min seat release.`,
        actionLabel: 'Inspect orders',
        actionPath: '/staff/orders',
        quickActionLabel: 'Release holds',
        onQuickAction: () => {
          void releaseExpiredHolds();
        },
      });
    }

    for (const row of eventRows) {
      if (row.event.status === 'active' && (row.occupancyPct >= 75 || row.waitlist > 0)) {
        const canNotifyWaitlist = row.waitlist > 0 && row.available > 0;
        items.push({
          id: `cap-${row.event.id}`,
          tone: row.available === 0 ? 'bad' : 'warn',
          title:
            row.available === 0
              ? `${row.event.name} is sold out`
              : `${row.event.name} at ${row.occupancyPct}% capacity`,
          detail: `${row.available} spots left · ${row.waitlist} waitlisted buyer(s).`,
          actionLabel: 'Edit capacity',
          actionPath: `/staff/edit/${row.event.id}`,
          quickActionLabel: canNotifyWaitlist ? `Notify (${row.waitlist})` : undefined,
          onQuickAction: canNotifyWaitlist
            ? () => {
                void notifyEventWaitlist(row.event.id);
              }
            : undefined,
        });
      }
    }

    if (metrics.refundedCount > 0) {
      items.push({
        id: 'refund-ledger',
        tone: 'ok',
        title: `${metrics.refundedCount} ticket refund(s) reconciled`,
        detail: `${formatNaira(metrics.refundedValue)} returned and seats released cleanly.`,
        actionLabel: 'View reports',
        actionPath: '/staff/reports',
      });
    }

    return items.slice(0, 5);
  }, [eventRows, metrics, notifyEventWaitlist, releaseExpiredHolds]);

  const recentAudit = useMemo(() => db.auditLogs.slice(0, 7), [db.auditLogs]);

  const handleExportOpsCsv = () => {
    downloadCsv(
      'vibely-operations-overview.csv',
      ['Event', 'City', 'Date', 'Status', 'Sold', 'Capacity', 'Admitted', 'Waitlist', 'Revenue (NGN)'],
      eventRows.map((r) => [
        r.event.name,
        r.event.city,
        formatEventDate(r.event.eventDate),
        r.event.status,
        r.sold,
        r.event.capacity,
        r.used,
        r.waitlist,
        r.revenue,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Single-Line Filter & Action Bar */}
      <div className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A5C46]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Event statement</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F] mt-0.5">
              Event ticketing & financial statement
            </h1>
            <p className="text-sm text-[#5A6270] mt-0.5">
              Ticket revenue, seat sell-through, gate admission throughput, and gateway settlements.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-nowrap overflow-x-auto pb-1 xl:pb-0 shrink-0">
            <DropdownSelect
              ariaLabel="Filter operations by city"
              value={cityFilter}
              options={cityOptions}
              onChange={setCityFilter}
              compact
              active={cityFilter !== 'ALL'}
              menuAlign="right"
              triggerClassName="bg-white min-h-[40px]"
              className="w-40 shrink-0"
            />
            <button
              type="button"
              onClick={() => onNavigate('/staff/team')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
              Manage team
            </button>
            <button
              type="button"
              onClick={handleExportOpsCsv}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/staff/create')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] min-h-[40px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Create event
            </button>
          </div>
        </div>
      </div>

      {/* 4-Tile KPI Operations Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#5A6270]">
            <span>Net ticket revenue</span>
            <TrendingUp className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-2 tabular-nums">
            {formatNaira(metrics.netRevenue)}
          </p>
          <p className="text-xs text-[#5A6270] mt-2 tabular-nums">
            {metrics.pendingHoldValue > 0
              ? `${formatNaira(metrics.pendingHoldValue)} held in checkout`
              : `${metrics.completedOrdersCount} settled order(s)`}
          </p>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#5A6270]">
            <span>Valid tickets sold</span>
            <Ticket className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-2 tabular-nums">
            {metrics.soldCount}
            <span className="text-sm font-semibold text-[#5A6270] ml-1.5">
              / {metrics.totalCapacity} cap
            </span>
          </p>
          <p className="text-xs text-[#0A5C46] font-semibold mt-2 tabular-nums">
            {metrics.seatedSold} seated · {metrics.gaSold} GA · {metrics.waitlistCount} waitlisted
          </p>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#5A6270]">
            <span>Door check-in progress</span>
            <QrCode className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-2 tabular-nums">
            {metrics.admissionPct}%
            <span className="text-sm font-semibold text-[#5A6270] ml-1.5">
              ({metrics.usedCount}/{metrics.soldCount})
            </span>
          </p>
          <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden mt-2.5">
            <div
              className="h-full rounded-full bg-[#0A5C46] transition-all duration-300"
              style={{ width: `${metrics.admissionPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#5A6270]">
            <span>Refunds & cancellations</span>
            <RotateCcw className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-extrabold text-[#14181F] mt-2 tabular-nums">
            {metrics.refundedCount}
            <span className="text-sm font-semibold text-[#5A6270] ml-1.5">
              ({formatNaira(metrics.refundedValue)})
            </span>
          </p>
          <p className="text-xs text-[#5A6270] mt-2 tabular-nums">
            {metrics.cancelledOrdersCount} cancelled order(s) · {metrics.cancelledEventsCount} cancelled event(s)
          </p>
        </div>
      </div>

      {/* Full-Width Event Inventory & Gate Performance Table */}
      <section className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DDD7C9] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#14181F]">
              Event inventory & gate performance
            </h2>
            <p className="text-xs text-[#5A6270]">
              {metrics.activeEventsCount} active event(s) in current statement scope
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/staff')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#0A5C46] hover:underline whitespace-nowrap cursor-pointer"
          >
            <span>Manage events</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Mobile stacked event cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {eventRows.length === 0 ? (
            <p className="py-10 px-5 text-center text-sm text-[#5A6270]">
              No events found for this city filter.
            </p>
          ) : (
            eventRows.map(({ event, sold, available, waitlist, used, revenue, occupancyPct }) => {
              const isCancelled = event.status === 'cancelled';
              return (
                <div key={event.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sm text-[#14181F] truncate">
                          {event.name}
                        </h3>
                        {isCancelled && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B91C1C]">
                            <Ban className="w-3 h-3" aria-hidden="true" />
                            Cancelled
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5A6270] tabular-nums mt-0.5 truncate">
                        {event.venue} · {formatEventDate(event.eventDate)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/staff/edit/${event.id}`)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] min-h-[40px] shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                      <span className="text-[#14181F]">
                        {sold}/{event.capacity} sold ({available} left)
                      </span>
                      <span className="text-[#5A6270]">{occupancyPct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          occupancyPct >= 80 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                        }`}
                        style={{ width: `${occupancyPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#5A6270] tabular-nums">
                      Gate: <strong className="text-[#14181F]">{used}/{sold}</strong>
                      {waitlist > 0 ? ` · ${waitlist} waitlisted` : ''}
                    </span>
                    <span className="font-bold text-[#14181F] tabular-nums">
                      {formatNaira(revenue)}
                    </span>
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
                <th className="py-3 px-5">Event</th>
                <th className="py-3 px-4">Venue & Date</th>
                <th className="py-3 px-4 w-52">Sold / Capacity</th>
                <th className="py-3 px-4 text-right">Available</th>
                <th className="py-3 px-4 text-right">Waitlist</th>
                <th className="py-3 px-4 text-right">Gate Admitted</th>
                <th className="py-3 px-4 text-right">Net Revenue</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {eventRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#5A6270]">
                    No events found for this city filter.
                  </td>
                </tr>
              ) : (
                eventRows.map(({ event, sold, available, waitlist, used, revenue, occupancyPct }) => {
                  const isCancelled = event.status === 'cancelled';
                  const gatePct = sold > 0 ? Math.round((used / sold) * 100) : 0;
                  return (
                    <tr key={event.id} className="hover:bg-[#FBF9F5] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-[#14181F] flex items-center gap-2">
                          <span>{event.name}</span>
                          {isCancelled && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B91C1C]">
                              <Ban className="w-3 h-3" aria-hidden="true" />
                              Cancelled
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#5A6270] mt-0.5">
                          {event.category} · {event.rows && event.seatsPerRow ? 'Seated map' : 'General admission'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-[#14181F] max-w-[240px] truncate">
                          {event.venue}
                        </div>
                        <div className="text-xs text-[#5A6270] tabular-nums mt-0.5">
                          {formatEventDate(event.eventDate)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-between text-xs font-semibold tabular-nums mb-1">
                          <span className="text-[#14181F]">
                            {sold} / {event.capacity}
                          </span>
                          <span className="text-[#5A6270]">{occupancyPct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              occupancyPct >= 80 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                            }`}
                            style={{ width: `${occupancyPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-semibold text-[#14181F] tabular-nums whitespace-nowrap">
                        {isCancelled ? '—' : available}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs tabular-nums whitespace-nowrap">
                        {waitlist > 0 ? (
                          <span className="font-bold text-[#B45309]">{waitlist} waiting</span>
                        ) : (
                          <span className="text-[#5A6270]">0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs font-semibold text-[#14181F] tabular-nums whitespace-nowrap">
                        {used} / {sold}{' '}
                        <span className="text-[#5A6270] font-normal">({gatePct}%)</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#14181F] tabular-nums whitespace-nowrap">
                        {formatNaira(revenue)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/staff/edit/${event.id}`)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#0A5C46] cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Equal 2×2 Card Grid: Gateway Settlements, Order Funnel, Attention Queue, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Card 1: Payment gateway settlements */}
        <section className="h-full rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DDD7C9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#14181F]">
                Payment gateway settlements
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/staff/reports')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full report</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-center">
            {gatewaySummary.rows.length === 0 ? (
              <p className="text-xs text-[#5A6270] py-6 text-center">
                No settled payments in this scope yet.
              </p>
            ) : (
              <div className="space-y-4">
                {gatewaySummary.rows.map((row) => {
                  const sharePct = Math.round((row.gross / gatewaySummary.totalGross) * 100);
                  return (
                    <div key={row.provider} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold capitalize text-[#14181F]">
                          {row.provider}{' '}
                          <span className="font-normal text-[#5A6270] tabular-nums">
                            ({row.count} txn)
                          </span>
                        </span>
                        <span className="font-bold text-[#14181F] tabular-nums">
                          {formatNaira(row.gross)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0A5C46] transition-all duration-300"
                          style={{ width: `${sharePct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#5A6270] tabular-nums">
                        <span>{sharePct}% volume share</span>
                        <span>Est. net {formatNaira(row.net)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Card 2: Order funnel health */}
        <section className="h-full rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DDD7C9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ReceiptText className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#14181F]">
                Order funnel health
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/staff/orders')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Lookup orders</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4">
                <p className="text-[11px] font-bold text-[#0A5C46]">Completed</p>
                <p className="font-display text-2xl font-extrabold text-[#14181F] tabular-nums mt-1">
                  {metrics.completedOrdersCount}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] p-4">
                <p className="text-[11px] font-bold text-[#B45309]">Held</p>
                <p className="font-display text-2xl font-extrabold text-[#14181F] tabular-nums mt-1">
                  {metrics.pendingOrders.length}
                </p>
              </div>
              <div className="rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] p-4">
                <p className="text-[11px] font-bold text-[#5A6270]">Cancelled</p>
                <p className="font-display text-2xl font-extrabold text-[#14181F] tabular-nums mt-1">
                  {metrics.cancelledOrdersCount}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FBF9F5] border border-[#DDD7C9] px-4 py-3 flex items-center justify-between text-xs tabular-nums">
              <span className="text-[#5A6270]">Pending checkout hold value</span>
              <span className="font-bold text-[#14181F]">{formatNaira(metrics.pendingHoldValue)}</span>
            </div>
          </div>
        </section>

        {/* Card 3: Operational attention queue */}
        <section className="h-full rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DDD7C9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#14181F]">
                Operational attention queue
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#5A6270] tabular-nums">
              {attentionItems.length} item(s)
            </span>
          </div>

          <div className="p-5 flex-1 flex flex-col justify-center">
            {attentionItems.length === 0 ? (
              <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex items-center gap-3 text-sm text-[#0A5C46] font-semibold">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                All active events and settlements are operating normally.
              </div>
            ) : (
              <div className="space-y-2.5">
                {attentionItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#DDD7C9] bg-[#FBF9F5] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {item.tone === 'bad' ? (
                        <Ban className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : item.tone === 'warn' ? (
                        <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#14181F] truncate">{item.title}</p>
                        <p className="text-xs text-[#5A6270] mt-0.5">{item.detail}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.onQuickAction && item.quickActionLabel && (
                        <button
                          type="button"
                          onClick={item.onQuickAction}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A5C46] text-white text-[11px] font-bold hover:bg-[#074635] whitespace-nowrap cursor-pointer"
                        >
                          <BellRing className="w-3 h-3" aria-hidden="true" />
                          {item.quickActionLabel}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate(item.actionPath)}
                        className="text-xs font-bold text-[#0A5C46] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {item.actionLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Card 4: Recent ticketing activity */}
        <section className="h-full rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#DDD7C9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#14181F]">
                Recent ticketing activity
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/staff/audit')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0A5C46] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full audit log</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-[#DDD7C9] flex-1">
            {recentAudit.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5A6270]">No audit activity yet.</p>
            ) : (
              recentAudit.slice(0, 5).map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-[#FBF9F5]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0A5C46]">{entry.action}</span>
                      <span className="text-[#5A6270]">·</span>
                      <span className="font-semibold text-[#14181F] truncate">{entry.userEmail}</span>
                    </div>
                    <p className="text-[#5A6270] mt-0.5 line-clamp-1">{entry.details}</p>
                  </div>
                  <span className="text-[11px] text-[#5A6270] tabular-nums whitespace-nowrap shrink-0">
                    {formatTimestamp(entry.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
