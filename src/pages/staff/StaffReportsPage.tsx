import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv, formatEventDate, formatNaira, formatTimestamp } from '../../lib/format';
import { useVibely } from '../../lib/store';

export const StaffReportsPage: React.FC = () => {
  const { db } = useVibely();

  const eventRows = useMemo(() => {
    return db.events
      .map((evt) => {
        const validTickets = db.tickets.filter(
          (t) => t.eventId === evt.id && (t.status === 'active' || t.status === 'used')
        );
        const revenue = validTickets.reduce((s, t) => s + t.pricePaid, 0);
        return {
          event: evt,
          sold: validTickets.length,
          revenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [db.events, db.tickets]);

  const totals = useMemo(() => {
    return eventRows.reduce(
      (acc, r) => ({
        sold: acc.sold + r.sold,
        revenue: acc.revenue + r.revenue,
      }),
      { sold: 0, revenue: 0 }
    );
  }, [eventRows]);

  const providerSummary = useMemo(() => {
    const succeeded = db.payments.filter((p) => p.status === 'succeeded');
    const byProvider = new Map<string, { count: number; gross: number; fee: number }>();
    for (const p of succeeded) {
      const feeRate = p.provider === 'paystack' ? 0.015 : p.provider === 'flutterwave' ? 0.014 : p.provider === 'stripe' ? 0.029 : 0;
      const fee = Math.round(p.amount * feeRate);
      const prev = byProvider.get(p.provider) ?? { count: 0, gross: 0, fee: 0 };
      byProvider.set(p.provider, {
        count: prev.count + 1,
        gross: prev.gross + p.amount,
        fee: prev.fee + fee,
      });
    }
    return Array.from(byProvider.entries()).map(([provider, stats]) => ({
      provider,
      ...stats,
      net: stats.gross - stats.fee,
    }));
  }, [db.payments]);

  const refundedRows = useMemo(() => {
    return db.tickets
      .filter((t) => t.status === 'refunded')
      .map((t) => {
        const evt = db.events.find((e) => e.id === t.eventId);
        const ord = db.orders.find((o) => o.id === t.orderId);
        return {
          ticket: t,
          eventName: evt?.name ?? 'Unknown event',
          buyer: ord ? `${ord.buyerName} (${ord.buyerEmail})` : 'Unknown buyer',
        };
      });
  }, [db.tickets, db.events, db.orders]);

  const handleExportRevenue = () => {
    downloadCsv(
      'vibely-revenue-by-event.csv',
      ['Event', 'Venue', 'Date', 'Status', 'Tickets Sold', 'Revenue (NGN)'],
      eventRows.map((r) => [
        r.event.name,
        r.event.venue,
        formatEventDate(r.event.eventDate),
        r.event.status,
        r.sold,
        r.revenue,
      ])
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
            Reports
          </h1>
          <p className="text-sm text-[#5A6270] mt-0.5">
            Audited ticket revenue by event, gateway settlement breakdown, and refund ledger.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportRevenue}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Revenue by event */}
      <section className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDD7C9] flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#14181F]">Revenue by event</h2>
          <span className="md:hidden text-xs font-extrabold text-[#0A5C46] tabular-nums">
            {formatNaira(totals.revenue)} net
          </span>
        </div>

        {/* Mobile stacked cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {eventRows.map(({ event, sold, revenue }) => (
            <div key={event.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#14181F] truncate">{event.name}</p>
                  <p className="text-xs text-[#5A6270] truncate">{event.venue}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold capitalize shrink-0 ${
                    event.status === 'cancelled'
                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                  }`}
                >
                  {event.status}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-1 tabular-nums">
                <span className="text-[#5A6270]">
                  {formatEventDate(event.eventDate)} · {sold} sold
                </span>
                <span className="font-bold text-[#14181F]">{formatNaira(revenue)}</span>
              </div>
            </div>
          ))}
          <div className="p-4 bg-[#FBF9F5] flex items-center justify-between text-sm font-extrabold text-[#14181F] tabular-nums">
            <span>Total net revenue ({totals.sold} sold)</span>
            <span>{formatNaira(totals.revenue)}</span>
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3 px-6">Event</th>
                <th className="py-3 px-4">Venue</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Tickets sold</th>
                <th className="py-3 px-6 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {eventRows.map(({ event, sold, revenue }) => (
                <tr key={event.id} className="hover:bg-[#FBF9F5]">
                  <td className="py-3.5 px-6 font-bold text-[#14181F]">{event.name}</td>
                  <td className="py-3.5 px-4 text-[#5A6270] max-w-[220px] truncate">
                    {event.venue}
                  </td>
                  <td className="py-3.5 px-4 text-[#14181F] whitespace-nowrap tabular-nums">
                    {formatEventDate(event.eventDate)}
                  </td>
                  <td className="py-3.5 px-4 capitalize text-xs font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-md ${
                        event.status === 'cancelled'
                          ? 'bg-[#FEE2E2] text-[#B91C1C]'
                          : 'bg-[#DCFCE7] text-[#15803D]'
                      }`}
                    >
                      {event.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold tabular-nums">{sold}</td>
                  <td className="py-3.5 px-6 text-right font-bold tabular-nums text-[#14181F]">
                    {formatNaira(revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#14181F]/15 bg-[#FBF9F5] text-sm font-extrabold text-[#14181F]">
                <td colSpan={4} className="py-3.5 px-6">
                  Total net revenue
                </td>
                <td className="py-3.5 px-4 text-right tabular-nums">{totals.sold}</td>
                <td className="py-3.5 px-6 text-right tabular-nums">
                  {formatNaira(totals.revenue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Settlement by Provider */}
      <section className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDD7C9]">
          <h2 className="font-display text-lg font-bold text-[#14181F]">
            Payment gateway settlement & estimated fees
          </h2>
        </div>

        {/* Mobile stacked provider cards */}
        <div className="md:hidden divide-y divide-[#DDD7C9]">
          {providerSummary.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#5A6270]">No settled payments yet.</p>
          ) : (
            providerSummary.map((row) => (
              <div key={row.provider} className="p-4 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold capitalize text-sm text-[#14181F]">
                    {row.provider}
                  </span>
                  <span className="font-bold text-sm text-[#0A5C46] tabular-nums">
                    {formatNaira(row.net)} net
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5A6270] tabular-nums">
                  <span>{row.count} transaction(s)</span>
                  <span>
                    Gross {formatNaira(row.gross)} · Fee -{formatNaira(row.fee)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                <th className="py-3 px-6">Provider</th>
                <th className="py-3 px-4 text-right">Transactions</th>
                <th className="py-3 px-4 text-right">Gross settled</th>
                <th className="py-3 px-4 text-right">Est. gateway fee</th>
                <th className="py-3 px-6 text-right">Net payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDD7C9] text-sm">
              {providerSummary.map((row) => (
                <tr key={row.provider} className="hover:bg-[#FBF9F5]">
                  <td className="py-3.5 px-6 font-bold capitalize text-[#14181F]">
                    {row.provider}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums">{row.count}</td>
                  <td className="py-3.5 px-4 text-right tabular-nums">{formatNaira(row.gross)}</td>
                  <td className="py-3.5 px-4 text-right text-[#B91C1C] tabular-nums">
                    -{formatNaira(row.fee)}
                  </td>
                  <td className="py-3.5 px-6 text-right font-bold text-[#0A5C46] tabular-nums">
                    {formatNaira(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Refunded tickets */}
      <section className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DDD7C9]">
          <h2 className="font-display text-lg font-bold text-[#14181F]">
            Refunded tickets ({refundedRows.length})
          </h2>
        </div>

        {refundedRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#5A6270]">No refunded tickets recorded.</p>
        ) : (
          <>
            <div className="md:hidden divide-y divide-[#DDD7C9]">
              {refundedRows.map(({ ticket, eventName, buyer }) => (
                <div key={ticket.uuid} className="p-4 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#14181F] truncate">{eventName}</p>
                      <p className="text-[#5A6270] truncate">{buyer}</p>
                    </div>
                    <span className="font-bold text-sm text-[#B91C1C] tabular-nums shrink-0">
                      {formatNaira(ticket.pricePaid)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#5A6270] tabular-nums">
                    <span className="font-mono">
                      {ticket.uuid.slice(0, 12)}…{ticket.seatLabel ? ` (${ticket.seatLabel})` : ''}
                    </span>
                    <span>{formatTimestamp(ticket.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DDD7C9] bg-[#FBF9F5] text-[11px] font-bold uppercase tracking-wider text-[#5A6270]">
                    <th className="py-3 px-6">Ticket</th>
                    <th className="py-3 px-4">Event</th>
                    <th className="py-3 px-4">Buyer</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-6 text-right">Purchased</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD7C9] text-sm">
                  {refundedRows.map(({ ticket, eventName, buyer }) => (
                    <tr key={ticket.uuid} className="hover:bg-[#FBF9F5]">
                      <td className="py-3.5 px-6 font-mono text-xs text-[#14181F]">
                        {ticket.uuid.slice(0, 13)}…
                        {ticket.seatLabel ? ` (${ticket.seatLabel})` : ''}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#14181F]">{eventName}</td>
                      <td className="py-3.5 px-4 text-[#5A6270]">{buyer}</td>
                      <td className="py-3.5 px-4 text-right font-bold text-[#B91C1C] tabular-nums">
                        {formatNaira(ticket.pricePaid)}
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs text-[#5A6270] whitespace-nowrap tabular-nums">
                        {formatTimestamp(ticket.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
