import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gift,
  Maximize2,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  Printer,
  RotateCcw,
  Send,
} from 'lucide-react';
import { EventItem, Order, Ticket } from '../types/vibely';
import {
  downloadEventIcs,
  formatEventDateTime,
  formatNaira,
  formatNgnPrint,
} from '../lib/format';
import { QrCodeCanvas } from './QrCodeCanvas';

interface PaperTicketStubProps {
  ticket: Ticket;
  event: EventItem | undefined;
  order?: Order;
  onOpenFullScreenQr?: (ticket: Ticket) => void;
  onPrintPdf?: (ticket: Ticket) => void;
  onRefundTicket?: (ticket: Ticket) => void;
  onTransferTicket?: (ticket: Ticket) => void;
  onOpenPublicView?: (uuid: string) => void;
  printMode?: boolean;
}

export function getTicketStatusMeta(status: Ticket['status']) {
  switch (status) {
    case 'active':
      return {
        label: 'Valid pass',
        icon: CheckCircle2,
        classes: 'bg-[#12301F] text-[#4ADE80]',
      };
    case 'used':
      return {
        label: 'Checked in',
        icon: CheckCircle2,
        classes: 'bg-[#14221E] text-[#A9BEB7]',
      };
    case 'reserved':
      return {
        label: 'Awaiting payment',
        icon: Clock,
        classes: 'bg-[#3A2A0A] text-[#FBBF24]',
      };
    case 'refunded':
      return {
        label: 'Refunded',
        icon: Ban,
        classes: 'bg-[#3A1517] text-[#FF6B6B]',
      };
  }
}

export const PaperTicketStub: React.FC<PaperTicketStubProps> = ({
  ticket,
  event,
  order,
  onOpenFullScreenQr,
  onPrintPdf,
  onRefundTicket,
  onTransferTicket,
  onOpenPublicView,
  printMode = false,
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [moreOpen]);

  const statusMeta = getTicketStatusMeta(ticket.status);
  const StatusIcon = statusMeta.icon;
  const qrPath = `/tickets/${ticket.uuid}/view`;
  const qrPayload =
    typeof window !== 'undefined' ? `${window.location.origin}${qrPath}` : qrPath;

  const canRefund = ticket.status === 'active' || ticket.status === 'reserved';
  const canTransfer = ticket.status === 'active';
  const holderName = ticket.holderName ?? order?.buyerName ?? 'Guest';
  const eventUrl =
    typeof window !== 'undefined' && event
      ? `${window.location.origin}/events/${event.id}`
      : '';
  const whatsappText = event
    ? encodeURIComponent(
        `Going to ${event.name} at ${event.venue} (${formatEventDateTime(event.eventDate)})! Grab your pass on Vibely: ${eventUrl}`
      )
    : '';

  const hasMoreMobileActions = Boolean(
    event || onOpenPublicView || (onTransferTicket && canTransfer) || (onRefundTicket && canRefund)
  );

  return (
    <article
      className={`relative rounded-[20px] border overflow-visible ${
        printMode
          ? 'print-only-ticket bg-[#FFF4DF] text-[#1A1426] border-[#E5D5B5]'
          : 'bg-[var(--v-ticket-bg)] text-[var(--v-ticket-ink)] border-[var(--v-ticket-border)]'
      }`}
    >
      <div className="flex flex-col md:flex-row rounded-[20px] overflow-hidden">
        {/* Left main stub */}
        <div className="flex-1 p-5 sm:p-6 md:p-7 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p
                className={`text-xs font-semibold ${
                  printMode ? 'text-[#6D5F7D]' : 'text-[var(--v-ticket-muted)]'
                }`}
              >
                Vibely official pass {order ? `· ${order.orderNumber}` : ''}
                {ticket.tierName ? ` · ${ticket.tierName}` : ''}
              </p>
              <h3 className="font-display text-xl md:text-2xl font-bold mt-1 leading-tight">
                {event?.name ?? 'Event Pass'}
              </h3>
              <p
                className={`text-sm mt-1.5 ${
                  printMode ? 'text-[#4A3F5C]' : 'text-[var(--v-ticket-muted)]'
                }`}
              >
                {event ? formatEventDateTime(event.eventDate) : ''}
              </p>
              <p className="text-sm font-medium mt-0.5">{event?.venue ?? 'Venue TBA'}</p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${statusMeta.classes}`}
            >
              <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
              {statusMeta.label}
            </span>
          </div>

          <div
            className={`grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-dashed ${
              printMode ? 'border-[#D3C19E]' : 'border-[var(--v-ticket-border)]'
            }`}
          >
            <div>
              <p
                className={`text-xs font-medium ${
                  printMode ? 'text-[#6D5F7D]' : 'text-[var(--v-ticket-muted)]'
                }`}
              >
                Seat / Admission
              </p>
              <p className="text-base font-bold mt-0.5 tabular-nums">
                {ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'General Admission'}
              </p>
            </div>
            <div>
              <p
                className={`text-xs font-medium ${
                  printMode ? 'text-[#6D5F7D]' : 'text-[var(--v-ticket-muted)]'
                }`}
              >
                Holder
              </p>
              <p className="text-sm font-semibold mt-0.5 truncate">{holderName}</p>
            </div>
            <div>
              <p
                className={`text-xs font-medium ${
                  printMode ? 'text-[#6D5F7D]' : 'text-[var(--v-ticket-muted)]'
                }`}
              >
                Amount
              </p>
              <p className="text-base font-bold mt-0.5 tabular-nums">
                {printMode ? formatNgnPrint(ticket.pricePaid) : formatNaira(ticket.pricePaid)}
              </p>
            </div>
          </div>

          {!printMode && ticket.transferNote && (
            <div className="rounded-xl bg-[#1A2824] border border-white/15 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#F7F5F0]">
              <Gift className="w-4 h-4 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="italic leading-relaxed">“{ticket.transferNote}”</p>
            </div>
          )}

          {!printMode && ticket.status === 'active' && event?.hostNote && (
            <div className="rounded-xl bg-[#102A22] border border-[#6EE7B7]/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#DCE4E0]">
              <MessageSquareText className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <span className="font-bold text-[#6EE7B7]">Host update:</span> {event.hostNote}
              </p>
            </div>
          )}

          {!printMode && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onOpenFullScreenQr && (
                <button
                  type="button"
                  onClick={() => onOpenFullScreenQr(ticket)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--v-ticket-btn-bg)] text-[var(--v-ticket-btn-ink)] text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[40px] cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Full-screen QR
                </button>
              )}
              {onPrintPdf && (
                <button
                  type="button"
                  onClick={() => onPrintPdf(ticket)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--v-ticket-border)] text-xs font-bold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 min-h-[44px] sm:min-h-[40px] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  PDF
                </button>
              )}

              {/* Compact mobile More overflow menu for secondary actions */}
              {hasMoreMobileActions && (
                <div ref={moreMenuRef} className="relative sm:hidden ml-auto">
                  <button
                    type="button"
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    onClick={() => setMoreOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--v-ticket-border)] text-xs font-semibold hover:opacity-80 min-h-[44px] whitespace-nowrap cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                    More
                  </button>
                  {moreOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 bottom-full mb-2 w-52 rounded-2xl bg-[#1F2631] border border-[#333B4A] shadow-xl p-1.5 z-30 flex flex-col gap-0.5 animate-dropdown-in"
                    >
                      {event && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            downloadEventIcs(event, ticket);
                            setMoreOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#F7F5F0] hover:bg-white/10 min-h-[40px]"
                        >
                          <CalendarPlus className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />
                          Add to calendar
                        </button>
                      )}
                      {event && ticket.status === 'active' && (
                        <a
                          role="menuitem"
                          href={`https://wa.me/?text=${whatsappText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setMoreOpen(false)}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#F7F5F0] hover:bg-white/10 min-h-[40px]"
                        >
                          <MessageCircle className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />
                          Invite on WhatsApp
                        </a>
                      )}
                      {onOpenPublicView && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onOpenPublicView(ticket.uuid);
                            setMoreOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#F7F5F0] hover:bg-white/10 min-h-[40px]"
                        >
                          <ExternalLink className="w-4 h-4 text-[#B8B2A6]" aria-hidden="true" />
                          Public pass
                        </button>
                      )}
                      {onTransferTicket && canTransfer && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onTransferTicket(ticket);
                            setMoreOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#F7F5F0] hover:bg-white/10 min-h-[40px]"
                        >
                          <Send className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                          Transfer pass
                        </button>
                      )}
                      {onRefundTicket && canRefund && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onRefundTicket(ticket);
                            setMoreOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-[#FF8A8A] hover:bg-white/10 min-h-[40px]"
                        >
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                          Refund pass
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Desktop / tablet inline secondary actions */}
              <div className="hidden sm:flex flex-wrap items-center gap-2 flex-1">
                {event && (
                  <button
                    type="button"
                    onClick={() => downloadEventIcs(event, ticket)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--v-ticket-border)] text-xs font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    Calendar
                  </button>
                )}
                {event && ticket.status === 'active' && (
                  <a
                    href={`https://wa.me/?text=${whatsappText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--v-ticket-border)] text-xs font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#6EE7B7]" aria-hidden="true" />
                    Invite
                  </a>
                )}
                {onOpenPublicView && (
                  <button
                    type="button"
                    onClick={() => onOpenPublicView(ticket.uuid)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--v-ticket-muted)] hover:underline whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    Public pass
                  </button>
                )}
                <div className="flex items-center gap-2 ml-auto">
                  {onTransferTicket && canTransfer && (
                    <button
                      type="button"
                      onClick={() => onTransferTicket(ticket)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--v-ticket-border)] text-xs font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      Transfer
                    </button>
                  )}
                  {onRefundTicket && canRefund && (
                    <button
                      type="button"
                      onClick={() => onRefundTicket(ticket)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[#FF8A8A] text-xs font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Refund
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Perforation divider + notches */}
        <div
          className={`relative md:w-[1px] h-[1px] md:h-auto border-t md:border-t-0 md:border-l border-dashed mx-6 md:mx-0 md:my-5 ${
            printMode ? 'border-[#CBB893]' : 'border-[var(--v-ticket-border)]'
          }`}
        >
          {!printMode && (
            <>
              <span
                aria-hidden="true"
                className="hidden md:block absolute -top-8 -left-3 w-6 h-6 rounded-full bg-[var(--v-bg)] border border-[var(--v-hairline)]"
              />
              <span
                aria-hidden="true"
                className="hidden md:block absolute -bottom-8 -left-3 w-6 h-6 rounded-full bg-[var(--v-bg)] border border-[var(--v-hairline)]"
              />
            </>
          )}
        </div>

        {/* Right QR tear-off stub */}
        <div
          className={`p-6 flex flex-col items-center justify-center gap-2.5 md:w-52 shrink-0 ${
            printMode ? 'bg-[#F9EAD0]/60' : 'bg-[var(--v-ticket-panel)]'
          }`}
        >
          <div className="p-2 rounded-xl bg-[#FFF4DF] border border-[#E2D1B0]">
            <QrCodeCanvas value={qrPayload} size={124} />
          </div>
          <p
            className={`font-mono text-[11px] tracking-tight text-center break-all max-w-[160px] ${
              printMode ? 'text-[#4A3F5C]' : 'text-[var(--v-ticket-muted)]'
            }`}
          >
            {ticket.uuid.slice(0, 13)}…
          </p>
        </div>
      </div>
    </article>
  );
};
