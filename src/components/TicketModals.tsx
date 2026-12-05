import React, { useEffect, useState } from 'react';
import { Download, Printer, Send, X } from 'lucide-react';
import { EventItem, Order, Ticket } from '../types/vibely';
import { formatEventDateTime, formatNgnPrint } from '../lib/format';
import { downloadTicketsPdf } from '../lib/pdf';
import { useVibely } from '../lib/store';
import { QrCodeCanvas } from './QrCodeCanvas';
import { getTicketStatusMeta, PaperTicketStub } from './PaperTicketStub';

function useModalBehavior(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);
}

interface FullScreenQrModalProps {
  ticket: Ticket | null;
  event: EventItem | undefined;
  onClose: () => void;
}

export const FullScreenQrModal: React.FC<FullScreenQrModalProps> = ({
  ticket,
  event,
  onClose,
}) => {
  useModalBehavior(Boolean(ticket), onClose);

  if (!ticket) return null;

  const qrPath = `/tickets/${ticket.uuid}/view`;
  const qrPayload = typeof window !== 'undefined' ? `${window.location.origin}${qrPath}` : qrPath;
  const meta = getTicketStatusMeta(ticket.status);
  const Icon = meta.icon;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1614]/85 backdrop-blur-md no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen ticket QR code"
    >
      <div className="w-full max-w-sm rounded-[24px] bg-[#FFF4DF] text-[#1A1426] p-6 text-center relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close full-screen QR"
          className="absolute top-4 right-4 p-2 rounded-xl hover:bg-[#EFE0C3] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs font-semibold text-[#6D5F7D]">
          Gate scanner pass
        </p>
        <h3 className="font-display text-xl font-bold mt-1 pr-6">{event?.name ?? 'Event Pass'}</h3>
        <p className="text-xs text-[#4A3F5C] mt-1">
          {event ? formatEventDateTime(event.eventDate) : ''}
        </p>

        <div className="my-6 flex justify-center">
          <div className="p-3 rounded-2xl bg-white border border-[#E2D1B0]">
            <QrCodeCanvas value={qrPayload} size={220} />
          </div>
        </div>

        <div className="flex items-center justify-between text-left bg-[#F4E6C9] rounded-2xl px-4 py-3">
          <div>
            <p className="text-[11px] text-[#6D5F7D] font-medium">Admission</p>
            <p className="text-sm font-bold tabular-nums">
              {ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'General Admission'}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold ${meta.classes}`}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            {meta.label}
          </span>
        </div>

        <p className="font-mono text-[11px] text-[#6D5F7D] mt-4 break-all select-all">
          {ticket.uuid}
        </p>
      </div>
    </div>
  );
};

interface PrintTicketModalProps {
  tickets: Ticket[];
  event: EventItem | undefined;
  order: Order | undefined;
  onClose: () => void;
}

export const PrintTicketModal: React.FC<PrintTicketModalProps> = ({
  tickets,
  event,
  order,
  onClose,
}) => {
  const { pushToast } = useVibely();
  const [downloading, setDownloading] = useState(false);
  useModalBehavior(tickets.length > 0, onClose);

  if (tickets.length === 0) return null;
  const totalPrint = tickets.reduce((s, t) => s + t.pricePaid, 0);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadTicketsPdf(tickets, event, order);
      pushToast({
        type: 'ok',
        title: 'PDF downloaded',
        detail: `${tickets.length} ${tickets.length === 1 ? 'pass' : 'passes'} exported as PDF.`,
      });
    } catch {
      pushToast({
        type: 'bad',
        title: 'Could not generate PDF',
        detail: 'Try the Print button to save via browser print.',
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1614]/80 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Printable PDF Ticket Preview"
    >
      <div className="w-full max-w-2xl rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 my-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5 no-print">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--v-text)]">
              Ticket Pass Export (PDF)
            </h3>
            <p className="text-xs text-[var(--v-muted)]">
              {tickets.length} {tickets.length === 1 ? 'pass' : 'passes'} · Formatted in NGN ({formatNgnPrint(totalPrint)})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 transition-colors min-h-[44px] cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {downloading ? 'Generating…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-text)] hover:border-[var(--v-accent)] min-h-[44px] cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="p-2.5 rounded-xl border border-[var(--v-hairline)] text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {tickets.map((t) => (
            <PaperTicketStub key={t.uuid} ticket={t} event={event} order={order} printMode />
          ))}
        </div>
      </div>
    </div>
  );
};

interface TransferTicketModalProps {
  ticket: Ticket | null;
  event: EventItem | undefined;
  onClose: () => void;
  onTransfer: (
    ticketUuid: string,
    name: string,
    email: string,
    note?: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export const TransferTicketModal: React.FC<TransferTicketModalProps> = ({
  ticket,
  event,
  onClose,
  onTransfer,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  useModalBehavior(Boolean(ticket), onClose);

  if (!ticket) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await onTransfer(ticket.uuid, name, email, note);
      if (!res.ok) {
        setError(res.error ?? 'Could not transfer ticket.');
        return;
      }
      setName('');
      setEmail('');
      setNote('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D1614]/75 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-[24px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 text-[var(--v-text)] space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="transfer-title" className="font-display text-lg font-bold">
              Transfer pass to a friend
            </h2>
            <p className="text-xs text-[var(--v-muted)] mt-1">
              {event?.name} · {ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'General Admission'}. A brand-new QR UUID will be issued and the old QR voided.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transfer modal"
            className="p-1.5 rounded-xl text-[var(--v-muted)] hover:text-[var(--v-text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1" htmlFor="tr-name">
            Recipient full name
          </label>
          <input
            id="tr-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Kunle Adeyemi"
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1" htmlFor="tr-email">
            Recipient email
          </label>
          <input
            id="tr-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="kunle@example.ng"
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1" htmlFor="tr-note">
            Personal gift note (optional)
          </label>
          <textarea
            id="tr-note"
            rows={2}
            maxLength={140}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Happy birthday! Meet us by the main lawn at 7:30 PM."
            className="w-full px-4 py-2.5 rounded-xl bg-[var(--v-bg)] border border-[var(--v-hairline)] text-sm text-[var(--v-text)] focus:outline-none focus:border-[var(--v-accent)]"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-bold min-h-[42px] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-xs font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 min-h-[42px] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            {submitting ? 'Transferring…' : 'Transfer & reissue QR'}
          </button>
        </div>
      </form>
    </div>
  );
};
