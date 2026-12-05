import React, { useState } from 'react';
import {
  ArrowRight,
  Ban,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Mail,
  MessageCircle,
  Printer,
  UserPlus,
} from 'lucide-react';
import { Ticket } from '../types/vibely';
import { downloadEventIcs, formatEventDateTime, formatNaira } from '../lib/format';
import { downloadTicketsPdf } from '../lib/pdf';
import { useVibely } from '../lib/store';
import { PaperTicketStub } from '../components/PaperTicketStub';
import { ConfirmDialog } from '../components/Overlays';
import {
  FullScreenQrModal,
  PrintTicketModal,
  TransferTicketModal,
} from '../components/TicketModals';

interface OrderConfirmationPageProps {
  orderId: string;
  onNavigate: (path: string) => void;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  orderId,
  onNavigate,
}) => {
  const {
    getOrderDetails,
    refundTicket,
    transferTicket,
    assignTicketHolder,
    cancelOrder,
    pushToast,
  } = useVibely();
  const { order, event, tickets, totalAmount } = getOrderDetails(orderId);

  const [qrTicket, setQrTicket] = useState<Ticket | null>(null);
  const [printTickets, setPrintTickets] = useState<Ticket[]>([]);
  const [transferTarget, setTransferTarget] = useState<Ticket | null>(null);
  const [refundTarget, setRefundTarget] = useState<Ticket | null>(null);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignDrafts, setAssignDrafts] = useState<
    Record<string, { name: string; email: string }>
  >({});

  if (!order || !event) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[var(--v-text)]">Order not found</h1>
        <button
          type="button"
          onClick={() => onNavigate('/my-tickets')}
          className="mt-6 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
        >
          Go to My tickets
        </button>
      </div>
    );
  }

  const activePrintable = tickets.filter((t) => t.status !== 'refunded');

  const handleDownloadPdf = async (list: Ticket[]) => {
    if (list.length === 0) return;
    setDownloadingPdf(true);
    try {
      await downloadTicketsPdf(list, event, order);
      pushToast({
        type: 'ok',
        title: 'PDF downloaded',
        detail: `${list.length} ${list.length === 1 ? 'pass' : 'passes'} saved as PDF.`,
      });
    } catch {
      pushToast({ type: 'bad', title: 'Could not export PDF' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleSaveAssignee = async (ticket: Ticket) => {
    const draft = assignDrafts[ticket.uuid];
    const name = (draft?.name ?? ticket.holderName ?? '').trim();
    const email = (draft?.email ?? ticket.holderEmail ?? '').trim();
    const res = await assignTicketHolder(ticket.uuid, name, email);
    if (!res.ok) {
      pushToast({ type: 'bad', title: res.error ?? 'Could not assign guest' });
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-14 py-10 space-y-8">
      <div className="rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0A5C46]">
            {order.status === 'completed' ? (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Order confirmed · {order.orderNumber}
              </>
            ) : (
              <>
                <Ban className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                <span className="text-[#B45309]">
                  {order.status === 'pending_payment' ? 'Pending payment' : 'Cancelled'} ·{' '}
                  {order.orderNumber}
                </span>
              </>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--v-text)]">
            {order.status === 'completed'
              ? 'You’re in. See you there!'
              : order.status === 'pending_payment'
              ? 'Complete payment to activate passes'
              : 'Order cancelled'}
          </h1>

          <p className="text-sm text-[var(--v-muted)] flex items-center gap-2">
            <Mail className="w-4 h-4 text-[var(--v-accent)] shrink-0" aria-hidden="true" />
            <span>
              {order.status === 'completed'
                ? `PDF passes and receipt sent to ${order.buyerEmail}`
                : `Reserved for ${order.buyerEmail}`}
            </span>
          </p>

          {order.status === 'completed' && (
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {activePrintable.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={() => void handleDownloadPdf(activePrintable)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 min-h-[42px] cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    {downloadingPdf ? 'Preparing PDF…' : 'Download all passes (PDF)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintTickets(activePrintable)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-accent)] min-h-[42px] cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
                    Print view
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => downloadEventIcs(event, activePrintable[0])}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-accent)] min-h-[42px] cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
                Add to calendar
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `I just locked in passes for ${event.name} (${formatEventDateTime(event.eventDate)}) at ${event.venue}! Join us on Vibely: ${
                    typeof window !== 'undefined' ? `${window.location.origin}/events/${event.id}` : ''
                  }`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0A5C46]/30 bg-[#ECFDF5] text-xs font-bold text-[#0A5C46] hover:bg-[#DCFCE7] min-h-[42px]"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                Share invite on WhatsApp
              </a>
              <button
                type="button"
                onClick={async () => {
                  const text = `Come with us to ${event.name} (${formatEventDateTime(event.eventDate)}) at ${event.venue}: ${window.location.origin}/events/${event.id}`;
                  try {
                    await navigator.clipboard.writeText(text);
                    pushToast({ type: 'ok', title: 'Group invite copied', detail: 'Ready to paste into your group chat.' });
                  } catch {
                    pushToast({ type: 'ok', title: 'Invite ready', detail: text });
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-text)] hover:border-[var(--v-accent)] min-h-[42px] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--v-accent)]" aria-hidden="true" />
                Copy invite
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-2">
          <p className="text-xs text-[var(--v-muted)]">Order total</p>
          <p className="text-2xl font-bold text-[var(--v-price)] tabular-nums">
            {formatNaira(totalAmount)}
          </p>
          {order.status === 'pending_payment' && (
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => onNavigate(`/checkout/${order.id}`)}
                className="px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold min-h-[42px] cursor-pointer"
              >
                Pay now
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancelOrder(true)}
                className="px-4 py-2.5 rounded-xl border border-[#FCA5A5] text-[#B91C1C] text-xs font-bold min-h-[42px] cursor-pointer"
              >
                Cancel order
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quick post-purchase guest assignment */}
      {order.status === 'completed' && activePrintable.length > 1 && (
        <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--v-text)] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                Assign passes to individual guests
              </h2>
              <p className="text-xs text-[var(--v-muted)] mt-0.5">
                Put a friend’s name and email on a pass so it appears directly in their Vibely wallet.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAssignOpen((v) => !v)}
              className="px-4 py-2 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-text)] hover:border-[#0A5C46] cursor-pointer"
            >
              {assignOpen ? 'Hide assignment' : 'Assign guests'}
            </button>
          </div>

          {assignOpen && (
            <div className="space-y-2.5 pt-2 border-t border-[var(--v-hairline)]">
              {activePrintable.map((tk, idx) => {
                const draft = assignDrafts[tk.uuid] ?? {
                  name: tk.holderName ?? '',
                  email: tk.holderEmail ?? '',
                };
                return (
                  <div
                    key={tk.uuid}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)]"
                  >
                    <div className="sm:col-span-3">
                      <p className="text-xs font-bold text-[var(--v-text)]">
                        {tk.seatLabel ? `Seat ${tk.seatLabel}` : `Pass #${idx + 1}`}
                      </p>
                      <p className="text-[11px] text-[var(--v-muted)] truncate">
                        {tk.holderName ?? order.buyerName}
                      </p>
                    </div>
                    <input
                      type="text"
                      value={draft.name}
                      onChange={(e) =>
                        setAssignDrafts((prev) => ({
                          ...prev,
                          [tk.uuid]: { ...draft, name: e.target.value },
                        }))
                      }
                      placeholder="Guest full name"
                      className="sm:col-span-3 px-3 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-xs text-[var(--v-text)]"
                    />
                    <input
                      type="email"
                      value={draft.email}
                      onChange={(e) =>
                        setAssignDrafts((prev) => ({
                          ...prev,
                          [tk.uuid]: { ...draft, email: e.target.value },
                        }))
                      }
                      placeholder="guest@example.com"
                      className="sm:col-span-4 px-3 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-xs text-[var(--v-text)]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveAssignee(tk)}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tickets list */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[var(--v-text)]">
            Your passes ({tickets.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/my-tickets')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--v-accent)] hover:underline cursor-pointer"
          >
            Open My tickets
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {tickets.length === 0 ? (
          <div className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-8 text-center text-sm text-[var(--v-muted)]">
            No active tickets remain on this cancelled order.
          </div>
        ) : (
          <div className="space-y-5">
            {tickets.map((t) => (
              <PaperTicketStub
                key={t.uuid}
                ticket={t}
                event={event}
                order={order}
                onOpenFullScreenQr={setQrTicket}
                onPrintPdf={(tk) => void handleDownloadPdf([tk])}
                onTransferTicket={setTransferTarget}
                onOpenPublicView={(uuid) => onNavigate(`/tickets/${uuid}/view`)}
                onRefundTicket={setRefundTarget}
              />
            ))}
          </div>
        )}
      </div>

      <FullScreenQrModal
        ticket={qrTicket}
        event={event}
        onClose={() => setQrTicket(null)}
      />

      <PrintTicketModal
        tickets={printTickets}
        event={event}
        order={order}
        onClose={() => setPrintTickets([])}
      />

      <TransferTicketModal
        ticket={transferTarget}
        event={event}
        onClose={() => setTransferTarget(null)}
        onTransfer={transferTicket}
      />

      <ConfirmDialog
        open={Boolean(refundTarget)}
        title="Refund this ticket?"
        description={`Only this ticket (${refundTarget?.seatLabel ?? 'General Admission'}) will be refunded and its seat released.`}
        confirmLabel="Refund ticket"
        onCancel={() => setRefundTarget(null)}
        onConfirm={() => {
          if (refundTarget) void refundTicket(refundTarget.uuid);
          setRefundTarget(null);
        }}
      />

      <ConfirmDialog
        open={confirmCancelOrder}
        title="Cancel unpaid order?"
        description="All held tickets for this pending order will be released."
        confirmLabel="Cancel order"
        onCancel={() => setConfirmCancelOrder(false)}
        onConfirm={() => {
          void cancelOrder(order.id);
          setConfirmCancelOrder(false);
        }}
      />
    </div>
  );
};
