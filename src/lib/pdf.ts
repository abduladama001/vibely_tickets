import type { EventItem, Order, Ticket } from '../types/vibely';
import { formatEventDateTime, formatNgnPrint } from './format';

function sanitizePdfText(value: string): string {
  return value
    .replace(/₦/g, 'NGN ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, '|')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

export async function downloadTicketsPdf(
  tickets: Ticket[],
  event: EventItem | undefined,
  order: Order | undefined
): Promise<void> {
  if (tickets.length === 0) return;

  const [{ jsPDF }, QRCode] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const cardWidth = pageWidth - marginX * 2;
  const cardHeight = 112;

  for (let i = 0; i < tickets.length; i += 1) {
    const ticket = tickets[i];
    const slotOnPage = i % 2;
    if (i > 0 && slotOnPage === 0) {
      doc.addPage();
    }

    const topY = slotOnPage === 0 ? 16 : 144;
    const qrPayload =
      typeof window !== 'undefined'
        ? `${window.location.origin}/tickets/${ticket.uuid}/view`
        : `/tickets/${ticket.uuid}/view`;

    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 1,
      color: {
        dark: '#14181F',
        light: '#FFF4DF',
      },
      errorCorrectionLevel: 'M',
    });

    // Ticket background card (Cream parchment)
    doc.setFillColor(255, 244, 223);
    doc.setDrawColor(214, 203, 181);
    doc.roundedRect(marginX, topY, cardWidth, cardHeight, 4, 4, 'FD');

    // Top dark emerald header bar
    doc.setFillColor(13, 22, 20);
    doc.roundedRect(marginX, topY, cardWidth, 22, 4, 4, 'F');
    doc.rect(marginX, topY + 12, cardWidth, 10, 'F');

    doc.setTextColor(110, 231, 183);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const headerMeta = sanitizePdfText(
      [
        'VIBELY OFFICIAL PASS',
        order?.orderNumber ? `ORDER ${order.orderNumber}` : null,
        ticket.tierName ? ticket.tierName.toUpperCase() : null,
      ]
        .filter(Boolean)
        .join('  -  ')
    );
    doc.text(headerMeta, marginX + 6, topY + 9);

    doc.setTextColor(247, 245, 240);
    doc.setFontSize(11);
    doc.text(
      sanitizePdfText(event?.name ?? 'Vibely Event Pass').slice(0, 56),
      marginX + 6,
      topY + 17
    );

    // Left details area
    const bodyTop = topY + 30;
    const leftColWidth = cardWidth - 58;

    doc.setTextColor(90, 98, 112);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DATE & TIME', marginX + 6, bodyTop);
    doc.setTextColor(20, 24, 31);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      sanitizePdfText(event ? formatEventDateTime(event.eventDate) : 'Date TBA'),
      marginX + 6,
      bodyTop + 5.5
    );

    doc.setTextColor(90, 98, 112);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('VENUE', marginX + 6, bodyTop + 14);
    doc.setTextColor(20, 24, 31);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const venueLines = doc.splitTextToSize(
      sanitizePdfText(event?.venue ?? 'Venue TBA'),
      leftColWidth - 6
    );
    doc.text(venueLines.slice(0, 2), marginX + 6, bodyTop + 19.5);

    // Details row (Seat / Holder / Amount / Status)
    const rowY = bodyTop + 34;
    doc.setDrawColor(211, 193, 158);
    doc.line(marginX + 6, rowY - 4, marginX + leftColWidth, rowY - 4);

    doc.setTextColor(90, 98, 112);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('ADMISSION / SEAT', marginX + 6, rowY + 1);
    doc.text('PASS HOLDER', marginX + 46, rowY + 1);
    doc.text('AMOUNT', marginX + 94, rowY + 1);

    doc.setTextColor(20, 24, 31);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(
      sanitizePdfText(ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'General Admission'),
      marginX + 6,
      rowY + 7
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const holder = sanitizePdfText(ticket.holderName ?? order?.buyerName ?? 'Guest') || 'Guest';
    doc.text(holder.slice(0, 24), marginX + 46, rowY + 7);
    doc.setFont('helvetica', 'bold');
    doc.text(sanitizePdfText(formatNgnPrint(ticket.pricePaid)), marginX + 94, rowY + 7);

    // Host note or transfer note
    const noteY = rowY + 17;
    doc.setTextColor(10, 92, 70);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(`STATUS: ${sanitizePdfText(ticket.status.toUpperCase())}`, marginX + 6, noteY);

    if (event?.hostNote) {
      doc.setTextColor(74, 63, 92);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const noteLines = doc.splitTextToSize(
        sanitizePdfText(`Host note: ${event.hostNote}`),
        leftColWidth - 6
      );
      doc.text(noteLines.slice(0, 2), marginX + 6, noteY + 5.5);
    }

    // Perforation vertical dashed line
    const perfX = marginX + cardWidth - 48;
    doc.setDrawColor(203, 184, 147);
    for (let y = topY + 25; y < topY + cardHeight - 4; y += 3.5) {
      doc.line(perfX, y, perfX, Math.min(y + 1.8, topY + cardHeight - 4));
    }

    // QR Code image
    const qrX = perfX + 6;
    const qrY = topY + 29;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 209, 176);
    doc.roundedRect(qrX - 2, qrY - 2, 40, 40, 2, 2, 'FD');
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, 36, 36);

    doc.setTextColor(90, 98, 112);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.text(ticket.uuid.slice(0, 18), qrX + 18, qrY + 44, { align: 'center' });
    doc.text(ticket.uuid.slice(18), qrX + 18, qrY + 48, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text('Present QR at gate', qrX + 18, qrY + 56, { align: 'center' });
  }

  const slug = (event?.name ?? 'vibely-pass').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const suffix = tickets.length === 1 ? tickets[0].seatLabel ?? tickets[0].uuid.slice(0, 8) : order?.orderNumber ?? 'passes';
  doc.save(`${slug}-${suffix}.pdf`);
}
