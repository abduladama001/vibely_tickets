import React, { useMemo, useState } from 'react';
import { Mail, RotateCcw, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { Ticket } from '../../types/vibely';
import { formatNaira, formatTimestamp } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { ConfirmDialog } from '../../components/Overlays';

export const StaffOrdersPage: React.FC = () => {
  const { db, getEventById, resendOrderReceipt, refundTicket, cancelOrder } = useVibely();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'pending_payment' | 'cancelled'>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<Ticket | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.orders
      .filter((ord) => {
        if (statusFilter !== 'all' && ord.status !== statusFilter) return false;
        if (q) {
          const evtName = getEventById(ord.eventId)?.name ?? '';
          const hay = `${ord.orderNumber} ${ord.buyerName} ${ord.buyerEmail} ${
            ord.buyerPhone ?? ''
          } ${evtName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [db.orders, query, statusFilter, getEventById]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
          Orders lookup
        </h1>
        <p className="text-sm text-[#5A6270] mt-0.5">
          Box-office lookup by order number, buyer name, email, or phone number.
        </p>
      </div>

      <div className="rounded-[20px] bg-white border border-[#DDD7C9] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#DDD7C9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#5A6270] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search VB-260814, ada@example.com, phone…"
              className="w-full pl-10 pr-3 py-2 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9]">
            {(['all', 'completed', 'pending_payment', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-[#0A5C46] text-white'
                    : 'text-[#5A6270] hover:text-[#14181F]'
                }`}
              >
                {st === 'pending_payment' ? 'Pending' : st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#DDD7C9]">
          {filteredOrders.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#5A6270]">
              No matching orders found.
            </p>
          ) : (
            filteredOrders.map((ord) => {
              const evt = getEventById(ord.eventId);
              const ordTickets = db.tickets.filter((t) => t.orderId === ord.id);
              const total = ordTickets.reduce((s, t) => s + t.pricePaid, 0);
              const expanded = expandedOrderId === ord.id;

              return (
                <div key={ord.id} className="p-4 sm:px-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-[#14181F]">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold capitalize ${
                            ord.status === 'completed'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : ord.status === 'pending_payment'
                              ? 'bg-[#FEF3C7] text-[#B45309]'
                              : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {ord.status === 'pending_payment' ? 'Pending payment' : ord.status}
                        </span>
                        <span className="text-xs text-[#5A6270] tabular-nums">
                          {formatTimestamp(ord.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#14181F]">
                        {ord.buyerName} · <span className="font-normal text-[#5A6270]">{ord.buyerEmail}</span>
                        {ord.buyerPhone ? ` · ${ord.buyerPhone}` : ''}
                      </p>
                      <p className="text-xs text-[#5A6270]">
                        {evt?.name ?? 'Event'} · {ordTickets.length} ticket(s)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#14181F] tabular-nums mr-2">
                        {formatNaira(total)}
                      </span>
                      {ord.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => void resendOrderReceipt(ord.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:bg-[#F7F5F0] min-h-[40px] cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          Resend passes
                        </button>
                      )}
                      {ord.status === 'pending_payment' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(ord.id)}
                          className="px-3.5 py-2 rounded-xl border border-[#FCA5A5] text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] min-h-[40px] cursor-pointer"
                        >
                          Cancel unpaid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(expanded ? null : ord.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-xs font-bold text-[#14181F] min-h-[40px] cursor-pointer"
                      >
                        Tickets
                        {expanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-4 pt-4 border-t border-[#DDD7C9] space-y-2">
                      {ordTickets.length === 0 ? (
                        <p className="text-xs text-[#5A6270]">No tickets remain on this order.</p>
                      ) : (
                        ordTickets.map((t) => (
                          <div
                            key={t.uuid}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FBF9F5] px-4 py-2.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-mono text-[#14181F]">{t.uuid.slice(0, 14)}…</span>
                              <span className="font-bold text-[#14181F]">
                                {t.seatLabel ? `Seat ${t.seatLabel}` : t.tierName ?? 'General Admission'}
                              </span>
                              <span className="text-[#5A6270] tabular-nums">
                                {formatNaira(t.pricePaid)}
                              </span>
                              <span className="font-semibold capitalize text-[#14181F]">
                                ({t.status})
                              </span>
                            </div>
                            {(t.status === 'active' || t.status === 'reserved') && (
                              <button
                                type="button"
                                onClick={() => setRefundTarget(t)}
                                className="inline-flex items-center gap-1 text-[#B91C1C] font-bold hover:underline min-h-[36px] px-2 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                Refund
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Refund this ticket?"
        description="The ticket will be invalidated and its seat released."
        confirmLabel="Refund ticket"
        onCancel={() => setRefundTarget(null)}
        onConfirm={() => {
          if (refundTarget) void refundTicket(refundTarget.uuid);
          setRefundTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel unpaid order?"
        description="Reserved spots will be returned to available inventory."
        confirmLabel="Cancel order"
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) void cancelOrder(cancelTarget);
          setCancelTarget(null);
        }}
      />
    </div>
  );
};
