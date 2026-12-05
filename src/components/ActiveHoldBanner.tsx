import React, { useEffect, useState } from 'react';
import { ArrowRight, Clock, X } from 'lucide-react';
import { formatCountdown } from '../lib/format';
import { useVibely } from '../lib/store';

interface ActiveHoldBannerProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const ActiveHoldBanner: React.FC<ActiveHoldBannerProps> = ({
  currentPath,
  onNavigate,
}) => {
  const { activePendingOrders, getEventById, cancelOrder } = useVibely();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activeOrder = activePendingOrders[0];
  const isOnCheckoutForOrder =
    activeOrder && currentPath.startsWith(`/checkout/${activeOrder.id}`);

  useEffect(() => {
    if (!activeOrder || isOnCheckoutForOrder) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeOrder, isOnCheckoutForOrder]);

  if (!activeOrder || isOnCheckoutForOrder) return null;

  const event = getEventById(activeOrder.eventId);
  const msLeft = activeOrder.expiresAt
    ? Math.max(0, new Date(activeOrder.expiresAt).getTime() - nowMs)
    : 0;
  if (activeOrder.expiresAt && msLeft <= 0) return null;

  return (
    <div className="bg-[#FFFBEB] border-b border-[#FDE68A] text-[#14181F] px-4 sm:px-6 lg:px-14 py-2.5 no-print">
      <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
          <span className="truncate">
            Active reservation for{' '}
            <strong className="font-bold">{event?.name ?? activeOrder.orderNumber}</strong> ·{' '}
            <span className="font-mono font-bold text-[#B45309] tabular-nums">
              {formatCountdown(msLeft)}
            </span>{' '}
            left
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(`/checkout/${activeOrder.id}`)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A5C46] text-white font-bold hover:bg-[#074635] transition-colors cursor-pointer"
          >
            <span>Resume checkout</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => void cancelOrder(activeOrder.id)}
            aria-label="Release seat hold"
            title="Release seat hold"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FCD34D] bg-white text-[#92400E] font-semibold hover:bg-[#FEF3C7] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Release</span>
          </button>
        </div>
      </div>
    </div>
  );
};
