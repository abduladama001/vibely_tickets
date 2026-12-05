import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarPlus, Eye, Loader2, Printer, ShieldAlert } from 'lucide-react';
import type { EventItem, Ticket } from '../types/vibely';
import { downloadEventIcs, formatEventDateTime, formatNaira } from '../lib/format';
import { useVibely } from '../lib/store';
import { QrCodeCanvas } from '../components/QrCodeCanvas';
import { getTicketStatusMeta } from '../components/PaperTicketStub';
import { PrintTicketModal } from '../components/TicketModals';

interface PublicTicketPageProps {
  ticketUuid: string;
  onNavigate: (path: string) => void;
}

export const PublicTicketPage: React.FC<PublicTicketPageProps> = ({ ticketUuid, onNavigate }) => {
  const { db, getEventById, fetchPublicTicket } = useVibely();
  const [printOpen, setPrintOpen] = useState(false);

  const localTicket = db.tickets.find((t) => t.uuid.toLowerCase() === ticketUuid.toLowerCase());
  const localEvent = localTicket ? getEventById(localTicket.eventId) : undefined;
  const localOrder = localTicket ? db.orders.find((o) => o.id === localTicket.orderId) : undefined;

  const [fetched, setFetched] = useState<{
    ticket: Ticket;
    event: EventItem;
    orderNumber: string;
  } | null>(null);
  const [loading, setLoading] = useState(!localTicket || !localEvent);

  useEffect(() => {
    let active = true;
    setLoading(!localTicket || !localEvent);
    void fetchPublicTicket(ticketUuid).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setFetched(res.data);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [ticketUuid, fetchPublicTicket, localTicket, localEvent]);

  const ticket = fetched?.ticket ?? localTicket;
  const event = fetched?.event ?? localEvent;
  const orderNumber = fetched?.orderNumber ?? localOrder?.orderNumber ?? 'Direct';

  if (loading && (!ticket || !event)) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-16 text-center space-y-3" aria-busy="true">
        <Loader2 className="w-8 h-8 animate-spin text-[#0A5C46] mx-auto" aria-hidden="true" />
        <p className="text-sm text-[var(--v-muted)]">Loading pass details…</p>
      </div>
    );
  }

  if (!ticket || !event) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-16 text-center">
        <ShieldAlert className="w-10 h-10 text-[#DC2626] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-[var(--v-text)] mt-3">
          Ticket pass not found
        </h1>
        <p className="text-sm text-[var(--v-muted)] mt-2">
          No pass exists for UUID <span className="font-mono">{ticketUuid}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/demo')}
          className="mt-6 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
        >
          Go to storefront demo
        </button>
      </div>
    );
  }

  const meta = getTicketStatusMeta(ticket.status);
  const StatusIcon = meta.icon;
  const qrPayload =
    typeof window !== 'undefined'
      ? `${window.location.origin}/tickets/${ticket.uuid}/view`
      : `/tickets/${ticket.uuid}/view`;

  return (
    <div className="max-w-[640px] mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/demo')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to storefront
        </button>

        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--v-muted)]">
          <Eye className="w-4 h-4 text-[var(--v-accent)]" aria-hidden="true" />
          Read-only ticket view
        </span>
      </div>

      <div className="rounded-2xl bg-[var(--v-surface)] border border-[var(--v-hairline)] px-4 py-3 text-xs text-[var(--v-muted)]">
        Public pass view (no login required). Opening this page never admits anyone — door staff verify passes inside Check-in.
      </div>

      <article className="rounded-[24px] bg-[var(--v-ticket-bg)] text-[var(--v-ticket-ink)] border border-[var(--v-ticket-border)] p-6 sm:p-8 text-center space-y-6">
        <div className="flex items-center justify-between gap-3 text-left">
          <div>
            <p className="text-xs font-semibold text-[var(--v-ticket-muted)]">
              Vibely pass · {orderNumber}
              {ticket.tierName ? ` · ${ticket.tierName}` : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
              {event.name}
            </h1>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 ${meta.classes}`}
          >
            <StatusIcon className="w-4 h-4" aria-hidden="true" />
            {meta.label}
          </span>
        </div>

        <div className="flex justify-center py-2">
          <div className="p-4 rounded-2xl bg-[#FFF4DF] border border-[#E2D1B0]">
            <QrCodeCanvas value={qrPayload} size={220} />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-left pt-5 border-t border-dashed border-[var(--v-ticket-border)]">
          <div>
            <p className="text-xs text-[var(--v-ticket-muted)]">Date & Time</p>
            <p className="text-sm font-bold mt-0.5">{formatEventDateTime(event.eventDate)}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--v-ticket-muted)]">Seat</p>
            <p className="text-sm font-bold mt-0.5 tabular-nums">
              {ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'General Admission'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--v-ticket-muted)]">Holder</p>
            <p className="text-sm font-bold mt-0.5 truncate">
              {ticket.holderName ?? localOrder?.buyerName ?? 'Guest'}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between text-left text-xs text-[var(--v-ticket-muted)]">
          <span>
            <strong className="text-[var(--v-ticket-ink)]">Venue:</strong> {event.venue}
          </span>
          <span className="font-bold text-sm text-[var(--v-ticket-ink)] tabular-nums">
            {formatNaira(ticket.pricePaid)}
          </span>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] text-[var(--v-ticket-muted)] break-all select-all">
            {ticket.uuid}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadEventIcs(event, ticket)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--v-ticket-border)] text-xs font-bold min-h-[44px] cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              Calendar
            </button>
            <button
              type="button"
              onClick={() => setPrintOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[var(--v-ticket-btn-bg)] text-[var(--v-ticket-btn-ink)] text-xs font-bold hover:opacity-90 min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Download PDF
            </button>
          </div>
        </div>
      </article>

      <PrintTicketModal
        tickets={printOpen ? [ticket] : []}
        event={event}
        order={localOrder}
        onClose={() => setPrintOpen(false)}
      />
    </div>
  );
};
