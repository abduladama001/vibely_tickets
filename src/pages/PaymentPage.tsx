import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Hash,
  Loader2,
  Phone,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { PaymentProvider } from '../types/vibely';
import { formatCountdown, formatEventDateTime, formatNaira } from '../lib/format';
import { useVibely } from '../lib/store';
import { ConfirmDialog } from '../components/Overlays';

interface PaymentPageProps {
  orderId: string;
  onNavigate: (path: string) => void;
}

const PROVIDERS: { id: PaymentProvider; label: string; subtitle: string }[] = [
  { id: 'paystack', label: 'Paystack', subtitle: 'Cards, Bank Transfer, USSD' },
  { id: 'flutterwave', label: 'Flutterwave', subtitle: 'Naira Cards & Mobile Money' },
  { id: 'stripe', label: 'Stripe', subtitle: 'International Cards (Visa / Mastercard)' },
  { id: 'test', label: 'Test QA Sandbox', subtitle: 'Instant Pay / Fail simulator for QA' },
];

type PaystackChannel = 'Card' | 'Bank Transfer' | 'USSD';
type FlutterwaveChannel = 'Naira Card' | 'OPay / Mobile Money' | 'Bank Account';

export const PaymentPage: React.FC<PaymentPageProps> = ({ orderId, onNavigate }) => {
  const {
    paymentConfig,
    getOrderDetails,
    confirmPayment,
    failPayment,
    cancelOrder,
    expireReservation,
    pushToast,
  } = useVibely();
  const { order, event, tickets, totalAmount } = getOrderDetails(orderId);

  const [provider, setProvider] = useState<PaymentProvider>('paystack');
  const [paystackChannel, setPaystackChannel] = useState<PaystackChannel>('Card');
  const [flutterwaveChannel, setFlutterwaveChannel] = useState<FlutterwaveChannel>('Naira Card');
  const [ussdBank, setUssdBank] = useState('GTBank (*737#)');
  const [cardLast4, setCardLast4] = useState('4084 0840 8408 4084');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('408');
  const [mobileHandle, setMobileHandle] = useState('0803 456 7890');
  const [externalReference, setExternalReference] = useState('');
  const [processing, setProcessing] = useState<'pay' | 'fail' | null>(null);
  const [failedMessage, setFailedMessage] = useState('');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [msLeft, setMsLeft] = useState<number>(() =>
    order?.expiresAt ? Math.max(0, new Date(order.expiresAt).getTime() - Date.now()) : 600000
  );

  useEffect(() => {
    if (!order || order.status !== 'pending_payment' || !order.expiresAt) return;
    const targetMs = new Date(order.expiresAt).getTime();
    const tick = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setMsLeft(0);
        void expireReservation(order.id);
        setFailedMessage('Your 10-minute seat hold expired and reserved spots were released.');
        return;
      }
      setMsLeft(diff);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [order, expireReservation]);

  if (!order || !event) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[var(--v-text)]">Order not found</h1>
        <p className="text-sm text-[var(--v-muted)] mt-2">
          We couldn’t locate this reservation.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/explore')}
          className="mt-6 px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
        >
          Back to events
        </button>
      </div>
    );
  }

  if (order.status === 'completed') {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-16 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-[#4ADE80] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold text-[var(--v-text)]">
          This order is already paid
        </h1>
        <button
          type="button"
          onClick={() => onNavigate(`/orders/${order.id}`)}
          className="px-7 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
        >
          View your tickets
        </button>
      </div>
    );
  }

  if (order.status === 'cancelled' || failedMessage) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-16">
        <div className="rounded-[20px] bg-[#FEF2F2] border border-[#FCA5A5] p-8 text-center">
          <XCircle className="w-12 h-12 text-[#DC2626] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#14181F] mt-4">
            Reservation released
          </h1>
          <p className="text-sm text-[#5A6270] mt-2 leading-relaxed">
            {failedMessage ||
              'This pending order was cancelled and any held seats have been returned to available inventory.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate(`/events/${event.id}`)}
              className="px-6 py-3 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold min-h-[48px] cursor-pointer"
            >
              Return to event
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/explore')}
              className="px-6 py-3 rounded-xl border border-[#DDD7C9] bg-white text-sm font-semibold text-[#14181F] min-h-[48px] cursor-pointer"
            >
              Browse other events
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeChannelLabel =
    provider === 'paystack'
      ? paystackChannel === 'USSD'
        ? `USSD (${ussdBank})`
        : paystackChannel
      : provider === 'flutterwave'
      ? flutterwaveChannel
      : provider === 'stripe'
      ? 'International Card'
      : 'QA Simulator';

  const virtualAccountNo = `9014${order.orderNumber.replace(/\D/g, '').slice(0, 6).padEnd(6, '8')}`;
  const ussdPrefix = ussdBank.includes('901')
    ? '*901'
    : ussdBank.includes('966')
    ? '*966'
    : '*737';
  const ussdDialString = `${ussdPrefix}*000*${order.orderNumber.replace(/\D/g, '').slice(0, 4)}#`;

  const isLiveGateway =
    (provider === 'paystack' && paymentConfig.paystackLive) ||
    (provider === 'flutterwave' && paymentConfig.flutterwaveLive);

  const handlePay = async () => {
    setProcessing('pay');
    try {
      const res = await confirmPayment(
        order.id,
        provider,
        activeChannelLabel,
        externalReference.trim() || undefined
      );
      if (!res.ok) {
        setFailedMessage(res.error ?? 'Payment could not be confirmed.');
        return;
      }
      onNavigate(`/orders/${order.id}`);
    } finally {
      setProcessing(null);
    }
  };

  const handleFail = async () => {
    setProcessing('fail');
    try {
      await failPayment(order.id, provider);
      setFailedMessage(
        'Simulated payment failure recorded. Held seats and capacity have been released immediately.'
      );
    } finally {
      setProcessing(null);
    }
  };

  const copyValue = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ type: 'ok', title: `${label} copied`, detail: text });
    } catch {
      pushToast({ type: 'ok', title: label, detail: text });
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-14 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[var(--v-accent)]">
            Step 2 of 2 · Checkout
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[var(--v-text)] mt-1">
            Payment
          </h1>
          <p className="text-sm text-[var(--v-muted)] mt-1">
            Order <span className="font-mono text-[var(--v-text)]">{order.orderNumber}</span> · Held for{' '}
            {order.buyerEmail}
          </p>
        </div>

        {/* Live 10-min seat-hold countdown */}
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-xs font-bold text-[#92400E] tabular-nums self-start">
          <Clock className="w-4 h-4" aria-hidden="true" />
          Seats held for {formatCountdown(msLeft)}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {totalAmount === 0 ? (
            <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 space-y-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--v-text)]">
                    Free Pass Confirmation
                  </h2>
                  <p className="text-sm text-[var(--v-muted)] mt-1 leading-relaxed">
                    No payment is required for this reservation. Confirm below to issue your official QR pass immediately.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  disabled={Boolean(processing)}
                  onClick={() => {
                    void (async () => {
                      setProcessing('pay');
                      try {
                        const res = await confirmPayment(order.id, 'paystack', 'Free Admission');
                        if (!res.ok) {
                          setFailedMessage(res.error ?? 'Could not issue pass.');
                          return;
                        }
                        onNavigate(`/orders/${order.id}`);
                      } finally {
                        setProcessing(null);
                      }
                    })();
                  }}
                  className="flex-1 py-3.5 px-6 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer hibiscus-focus flex items-center justify-center gap-2"
                >
                  {processing === 'pay' && <Loader2 className="w-4 h-4 animate-spin" />}
                  {processing === 'pay' ? 'Issuing pass…' : 'Issue Free Pass'}
                </button>
              </div>
            </section>
          ) : (
            <>
              <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6">
                <h2 className="font-display text-lg font-bold text-[var(--v-text)] mb-4">
                  Choose payment provider
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PROVIDERS.map((p) => {
                    const selected = provider === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={Boolean(processing)}
                        onClick={() => setProvider(p.id)}
                        className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          selected
                            ? 'bg-[var(--v-raised)] border-[var(--v-accent)]'
                            : 'bg-[var(--v-bg)] border-[var(--v-hairline)] hover:border-[var(--v-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CreditCard
                            className={`w-5 h-5 shrink-0 ${
                              selected ? 'text-[var(--v-accent)]' : 'text-[var(--v-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--v-text)] truncate">{p.label}</p>
                            <p className="text-[11px] text-[var(--v-muted)] mt-0.5 truncate">
                              {p.subtitle}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            selected ? 'border-[var(--v-accent)]' : 'border-[var(--v-hairline)]'
                          }`}
                        >
                          {selected && (
                            <span className="w-2 h-2 rounded-full bg-[var(--v-accent)]" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Channel-Specific Checkout Panel */}
              <section className="rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-lg font-bold text-[var(--v-text)]">
                        {PROVIDERS.find((p) => p.id === provider)?.label} Checkout
                      </h2>
                      <p className="text-xs text-[var(--v-muted)] mt-0.5">
                        {isLiveGateway
                          ? 'Live server verification enabled — enter your gateway transaction reference below.'
                          : 'Sandbox simulator · Pick a channel below or test failure handling.'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#0A5C46] tabular-nums">
                    {formatNaira(totalAmount)}
                  </span>
                </div>

                {provider === 'paystack' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                      {(['Card', 'Bank Transfer', 'USSD'] as PaystackChannel[]).map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setPaystackChannel(ch)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            paystackChannel === ch
                              ? 'bg-[#0A5C46] text-white border-[#0A5C46]'
                              : 'bg-[var(--v-bg)] text-[var(--v-text)] border-[var(--v-hairline)] hover:border-[#0A5C46]/60'
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>

                    {paystackChannel === 'Card' && (
                      <div className="p-4 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
                            Test card number
                          </label>
                          <input
                            type="text"
                            value={cardLast4}
                            onChange={(e) => setCardLast4(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
                              Expiry
                            </label>
                            <input
                              type="text"
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(e.target.value)}
                              className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
                              CVV
                            </label>
                            <input
                              type="text"
                              value={cardCvv}
                              onChange={(e) => setCardCvv(e.target.value)}
                              className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {paystackChannel === 'Bank Transfer' && (
                      <div className="p-4 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--v-text)]">
                            <Building2 className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                            Paystack-Titan / Wema Bank
                          </span>
                          <span className="text-[11px] text-[#B45309] font-semibold tabular-nums">
                            Expires in {formatCountdown(msLeft)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)]">
                          <div>
                            <p className="text-[11px] text-[var(--v-muted)]">One-time checkout account</p>
                            <p className="font-mono text-lg font-extrabold text-[var(--v-text)] tabular-nums">
                              {virtualAccountNo}
                            </p>
                            <p className="text-xs text-[var(--v-muted)]">Vibely Events Checkout</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyValue(virtualAccountNo, 'Account number')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-text)] hover:border-[#0A5C46] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
                            Copy
                          </button>
                        </div>
                      </div>
                    )}

                    {paystackChannel === 'USSD' && (
                      <div className="p-4 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {['GTBank (*737#)', 'Access (*901#)', 'Zenith (*966#)'].map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setUssdBank(b)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                                ussdBank === b
                                  ? 'bg-[#ECFDF5] border-[#0A5C46] text-[#0A5C46]'
                                  : 'bg-[var(--v-surface)] border-[var(--v-hairline)] text-[var(--v-muted)]'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)]">
                          <div className="flex items-center gap-2.5">
                            <Hash className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
                            <div>
                              <p className="text-[11px] text-[var(--v-muted)]">Dial on your phone</p>
                              <p className="font-mono text-base font-bold text-[var(--v-text)]">
                                {ussdDialString}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyValue(ussdDialString, 'USSD code')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--v-hairline)] text-xs font-bold text-[var(--v-text)] hover:border-[#0A5C46] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
                            Copy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {provider === 'flutterwave' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                      {(['Naira Card', 'OPay / Mobile Money', 'Bank Account'] as FlutterwaveChannel[]).map(
                        (ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setFlutterwaveChannel(ch)}
                            className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                              flutterwaveChannel === ch
                                ? 'bg-[#0A5C46] text-white border-[#0A5C46]'
                                : 'bg-[var(--v-bg)] text-[var(--v-text)] border-[var(--v-hairline)] hover:border-[#0A5C46]/60'
                            }`}
                          >
                            {ch}
                          </button>
                        )
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-2.5">
                      <label className="block text-xs font-semibold text-[var(--v-muted)]">
                        {flutterwaveChannel === 'OPay / Mobile Money'
                          ? 'OPay / PalmPay mobile number'
                          : flutterwaveChannel === 'Bank Account'
                          ? 'Account phone / BVN verification'
                          : 'Verve / Naira Mastercard'}
                      </label>
                      <input
                        type="text"
                        value={flutterwaveChannel === 'Naira Card' ? cardLast4 : mobileHandle}
                        onChange={(e) =>
                          flutterwaveChannel === 'Naira Card'
                            ? setCardLast4(e.target.value)
                            : setMobileHandle(e.target.value)
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                      />
                    </div>
                  </div>
                )}

                {provider === 'stripe' && (
                  <div className="p-4 rounded-2xl bg-[var(--v-bg)] border border-[var(--v-hairline)] space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--v-muted)] mb-1">
                        International card (Visa / Mastercard)
                      </label>
                      <input
                        type="text"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        aria-label="Card expiry"
                        className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                      />
                      <input
                        type="text"
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        aria-label="Card CVC"
                        className="w-full px-3.5 py-2 rounded-xl bg-[var(--v-surface)] border border-[var(--v-hairline)] text-sm font-mono text-[var(--v-text)]"
                      />
                    </div>
                  </div>
                )}

                {isLiveGateway && (
                  <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] space-y-2">
                    <label
                      htmlFor="gateway-ref"
                      className="block text-xs font-bold text-[#0A5C46]"
                    >
                      Verified {PROVIDERS.find((p) => p.id === provider)?.label} transaction reference
                    </label>
                    <input
                      id="gateway-ref"
                      type="text"
                      value={externalReference}
                      onChange={(e) => setExternalReference(e.target.value)}
                      placeholder="e.g. PSK_ref_123456 or FLW_tx_987654"
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#A7F3D0] text-sm font-mono text-[#14181F]"
                    />
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() => void handlePay()}
                    className="flex-1 py-3.5 px-6 rounded-xl bg-[var(--v-primary)] text-[var(--v-primary-ink)] text-sm font-bold hover:bg-[var(--v-primary-hover)] disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer hibiscus-focus flex items-center justify-center gap-2"
                  >
                    {processing === 'pay' && <Loader2 className="w-4 h-4 animate-spin" />}
                    {processing === 'pay'
                      ? 'Authorizing…'
                      : provider === 'paystack' && paystackChannel === 'Bank Transfer'
                      ? `I have sent ${formatNaira(totalAmount)}`
                      : `Pay ${formatNaira(totalAmount)} (${activeChannelLabel})`}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(processing)}
                    onClick={() => void handleFail()}
                    className="sm:w-40 py-3.5 px-6 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#B91C1C] text-sm font-bold hover:bg-[#FEE2E2] disabled:opacity-60 transition-colors min-h-[48px] cursor-pointer flex items-center justify-center gap-2"
                  >
                    {processing === 'fail' && <Loader2 className="w-4 h-4 animate-spin" />}
                    Fail payment
                  </button>
                </div>
              </section>
            </>
          )}

          {/* Plain-English Checkout Reassurance */}
          <section className="rounded-[20px] bg-[#FBF9F5] border border-[var(--v-hairline)] p-6 space-y-3.5">
            <h2 className="font-display text-sm font-bold text-[#0A5C46]">
              What happens after you pay
            </h2>
            <ul className="space-y-2.5 text-xs sm:text-sm text-[var(--v-muted)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Your QR passes appear instantly in <strong className="text-[var(--v-text)]">My tickets</strong> and are sent to <strong className="text-[var(--v-text)]">{order.buyerEmail}</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <RotateCcw className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Change of plans? Refund any ticket yourself before the event starts, or get an automatic refund if the organizer cancels.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Phone battery dies at the gate? Door staff can look up your booking by name, email, or phone number.
                </span>
              </li>
              {event.host?.supportPhone && (
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#0A5C46] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Host support desk ({event.host.name}): <strong className="text-[var(--v-text)]">{event.host.supportPhone}</strong>.
                  </span>
                </li>
              )}
            </ul>
          </section>
        </div>

        <aside className="lg:col-span-5 rounded-[20px] bg-[var(--v-surface)] border border-[var(--v-hairline)] p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--v-text)]">Order summary</h2>
          <div className="pb-4 border-b border-[var(--v-hairline)]">
            <p className="font-semibold text-[var(--v-text)]">{event.name}</p>
            <p className="text-xs text-[var(--v-muted)] mt-1">{formatEventDateTime(event.eventDate)}</p>
            <p className="text-xs text-[var(--v-muted)] mt-0.5">{event.venue}</p>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between text-[var(--v-muted)]">
              <span>Tickets ({tickets.length})</span>
              <span className="tabular-nums text-[var(--v-text)] font-semibold">
                {tickets.some((t) => t.seatLabel)
                  ? tickets.map((t) => t.seatLabel).join(', ')
                  : tickets[0]?.tierName ?? 'General Admission'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[var(--v-muted)]">
              <span>Buyer</span>
              <span className="text-[var(--v-text)]">{order.buyerName}</span>
            </div>
            {order.promoCode && order.discountAmount && (
              <div className="flex items-center justify-between text-[#0A5C46]">
                <span>Promo ({order.promoCode})</span>
                <span className="tabular-nums font-bold">-{formatNaira(order.discountAmount)}</span>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--v-hairline)] flex items-center justify-between">
            <span className="text-sm font-semibold text-[var(--v-text)]">Total due</span>
            <span className="text-2xl font-bold text-[var(--v-price)] tabular-nums">
              {formatNaira(totalAmount)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmCancelOpen(true)}
            className="w-full py-2.5 rounded-xl border border-[var(--v-hairline)] text-xs font-semibold text-[var(--v-muted)] hover:text-[#B91C1C] hover:border-[#FCA5A5] transition-colors min-h-[42px] cursor-pointer flex items-center justify-center gap-1.5"
          >
            <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
            Cancel unpaid order
          </button>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel this reservation?"
        description="Your held seats or capacity will be released immediately."
        confirmLabel="Cancel order"
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => {
          setConfirmCancelOpen(false);
          void cancelOrder(order.id);
          onNavigate(`/events/${event.id}`);
        }}
      />
    </div>
  );
};
