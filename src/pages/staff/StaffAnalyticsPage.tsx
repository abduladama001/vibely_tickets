import React, { useMemo } from 'react';
import { formatNaira } from '../../lib/format';
import { useVibely } from '../../lib/store';

function formatCompactNaira(amount: number): string {
  if (amount <= 0) return '₦0';
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `₦${Number.isInteger(val) ? val : val.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    const val = Math.round(amount / 1_000);
    return `₦${val}k`;
  }
  return `₦${amount}`;
}

export const StaffAnalyticsPage: React.FC = () => {
  const { db, getEventSoldCount } = useVibely();

  // Net revenue by month from valid (active + used) tickets, dated by settled payment or order timestamp
  const monthlyRevenue = useMemo(() => {
    const paymentDateByOrder = new Map<string, string>();
    for (const p of db.payments) {
      if (p.status === 'succeeded') {
        paymentDateByOrder.set(p.orderId, p.createdAt);
      }
    }
    const orderDateById = new Map<string, string>();
    for (const o of db.orders) {
      orderDateById.set(o.id, o.createdAt);
    }

    const map = new Map<string, { label: string; amount: number; sortKey: string }>();

    for (const t of db.tickets) {
      if (t.status !== 'active' && t.status !== 'used') continue;
      const ts = paymentDateByOrder.get(t.orderId) ?? orderDateById.get(t.orderId) ?? t.createdAt;
      const d = new Date(ts);
      if (Number.isNaN(d.getTime())) continue;
      const sortKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-NG', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });
      const prev = map.get(sortKey);
      if (prev) {
        prev.amount += t.pricePaid;
      } else {
        map.set(sortKey, { label, amount: t.pricePaid, sortKey });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [db.orders, db.payments, db.tickets]);

  const maxMonthRev = Math.max(1, ...monthlyRevenue.map((m) => m.amount));

  const popularEvents = useMemo(() => {
    return db.events
      .map((evt) => ({
        event: evt,
        sold: getEventSoldCount(evt.id),
      }))
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 6);
  }, [db.events, getEventSoldCount]);

  const maxPopularSold = Math.max(1, ...popularEvents.map((p) => p.sold));

  const occupancyRows = useMemo(() => {
    return db.events.map((evt) => {
      const sold = getEventSoldCount(evt.id);
      const pct = evt.capacity > 0 ? Math.min(100, Math.round((sold / evt.capacity) * 100)) : 0;
      return { event: evt, sold, pct };
    });
  }, [db.events, getEventSoldCount]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
          Analytics
        </h1>
        <p className="text-sm text-[#5A6270] mt-0.5">
          Net monthly revenue trends, top-selling events, and venue occupancy.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue by month chart — dedicated left Y-axis + top headroom prevent any label collision */}
        <section className="rounded-[20px] bg-white border border-[#DDD7C9] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-[#14181F]">Revenue by month</h2>
            <span className="text-xs font-semibold text-[#0A5C46]">Net ticket revenue</span>
          </div>

          {monthlyRevenue.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#5A6270]">No net ticket revenue yet.</p>
          ) : (
            <div className="flex items-stretch">
              {/* Dedicated Left Y-Axis Gutter */}
              <div
                aria-hidden="true"
                className="w-14 sm:w-16 shrink-0 flex flex-col justify-between text-right pr-3 mt-7 h-[180px] border-r border-[#DDD7C9] text-[11px] font-medium text-[#5A6270] tabular-nums select-none"
              >
                <span className="-translate-y-1/2">{formatCompactNaira(maxMonthRev)}</span>
                <span>{formatCompactNaira(Math.round(maxMonthRev / 2))}</span>
                <span className="translate-y-1/2">₦0</span>
              </div>

              {/* Scrollable Plot Area */}
              <div className="flex-1 min-w-0 overflow-x-auto pb-1">
                <div className="min-w-[280px] px-3">
                  {/* Fixed-scale 180px Plot Track with 28px (mt-7) Headroom */}
                  <div
                    className="relative mt-7 h-[180px]"
                    role="img"
                    aria-label="Bar chart showing net monthly ticket revenue"
                  >
                    {/* Horizontal Reference Gridlines */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                    >
                      <div className="border-t border-dashed border-[#DDD7C9]" />
                      <div className="border-t border-dashed border-[#DDD7C9]/75" />
                      <div className="border-t border-[#DDD7C9]" />
                    </div>

                    {/* Bars + Exact Positioned Headroom Value Labels */}
                    <div className="relative z-10 flex items-end gap-3 sm:gap-5 h-full">
                      {monthlyRevenue.map((m) => {
                        const heightPct =
                          m.amount <= 0 ? 0 : Math.max(4, Math.round((m.amount / maxMonthRev) * 100));
                        return (
                          <div
                            key={m.sortKey}
                            className="flex-1 min-w-[60px] h-full relative flex items-end justify-center group"
                          >
                            <span
                              style={{ bottom: `calc(${heightPct}% + 6px)` }}
                              className="absolute left-1/2 -translate-x-1/2 text-[11px] font-bold text-[#14181F] tabular-nums whitespace-nowrap pointer-events-none leading-none"
                            >
                              {formatCompactNaira(m.amount)}
                            </span>
                            <div
                              style={{ height: `${heightPct}%` }}
                              className="w-full max-w-[44px] rounded-t-lg bg-[#14181F] group-hover:bg-[#0A5C46] transition-colors cursor-default"
                              title={`${m.label}: ${formatNaira(m.amount)}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Aligned X-Axis Labels */}
                  <div className="flex items-center gap-3 sm:gap-5 pt-2.5">
                    {monthlyRevenue.map((m) => (
                      <div
                        key={m.sortKey}
                        className="flex-1 min-w-[60px] text-center text-xs font-semibold text-[#5A6270] whitespace-nowrap"
                      >
                        {m.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Popular events */}
        <section className="rounded-[20px] bg-white border border-[#DDD7C9] p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-lg font-bold text-[#14181F]">Popular events</h2>
            <span className="text-xs font-semibold text-[#5A6270]">By tickets sold</span>
          </div>

          <div className="space-y-4">
            {popularEvents.map(({ event, sold }) => {
              const widthPct = sold <= 0 ? 0 : Math.max(2, Math.round((sold / maxPopularSold) * 100));
              return (
                <div key={event.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[#14181F] truncate pr-3">
                      {event.name}
                    </span>
                    <span className="font-bold text-[#14181F] tabular-nums shrink-0">
                      {sold} sold
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EFECE4] overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#0A5C46] transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Occupancy by event */}
      <section className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDD7C9]">
          <h2 className="font-display text-lg font-bold text-[#14181F]">Occupancy by event</h2>
        </div>

        {/* Mobile stacked cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {occupancyRows.map(({ event, sold, pct }) => (
            <div key={event.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-sm text-[#14181F]">
                  {event.name}
                  {event.status === 'cancelled' && (
                    <span className="ml-1.5 text-xs font-semibold text-[#B91C1C]">(Cancelled)</span>
                  )}
                </p>
                <span className="text-xs font-bold tabular-nums text-[#14181F] shrink-0">
                  {pct}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#EFECE4] overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full rounded-full ${
                    pct >= 75 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                  }`}
                />
              </div>
              <p className="text-xs text-[#5A6270] tabular-nums">
                {sold} / {event.capacity} spots filled
              </p>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3 px-6">Event</th>
                <th className="py-3 px-4 text-right">Sold / Capacity</th>
                <th className="py-3 px-6 w-64">Occupancy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {occupancyRows.map(({ event, sold, pct }) => (
                <tr key={event.id} className="hover:bg-[#FBF9F5]">
                  <td className="py-3.5 px-6 font-bold text-[#14181F]">
                    {event.name}
                    {event.status === 'cancelled' && (
                      <span className="ml-2 text-xs font-semibold text-[#B91C1C]">(Cancelled)</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold tabular-nums text-[#14181F]">
                    {sold} / {event.capacity}
                  </td>
                  <td className="py-3.5 px-6">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2.5 rounded-full bg-[#EFECE4] overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${
                            pct >= 75 ? 'bg-[#B45309]' : 'bg-[#0A5C46]'
                          }`}
                        />
                      </div>
                      <span className="w-10 text-right text-xs font-bold tabular-nums text-[#14181F]">
                        {pct}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
