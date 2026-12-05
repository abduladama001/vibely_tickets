import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Ban,
  Camera,
  CheckCircle2,
  Clock,
  MessageSquareText,
  QrCode,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  ShieldX,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { CheckInResult } from '../../types/vibely';
import { formatTimestamp, playGateTone } from '../../lib/format';
import { useVibely } from '../../lib/store';
import { DropdownSelect } from '../../components/DropdownSelect';

export const StaffCheckInPage: React.FC = () => {
  const {
    db,
    isOnline,
    pendingGateSyncCount,
    verifyCheckIn,
    undoCheckIn,
    syncOfflineCheckIns,
    updateHostNote,
    getEventById,
    lookupCheckInGuests,
  } = useVibely();

  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [continuousMode, setContinuousMode] = useState(true);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [guestSearch, setGuestSearch] = useState('');
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const [notePanelOpen, setNotePanelOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const continuousModeRef = useRef(continuousMode);
  const lastScannedRef = useRef<{ code: string; at: number } | null>(null);

  useEffect(() => {
    continuousModeRef.current = continuousMode;
  }, [continuousMode]);

  const activeEvents = useMemo(
    () => db.events.filter((e) => e.status === 'active'),
    [db.events]
  );

  const lockedEvent =
    selectedEventId !== 'all' ? getEventById(selectedEventId) : undefined;

  const doorProgress = useMemo(() => {
    const scopeTickets =
      selectedEventId === 'all'
        ? db.tickets
        : db.tickets.filter((t) => t.eventId === selectedEventId);
    const validOrUsed = scopeTickets.filter((t) => t.status === 'active' || t.status === 'used');
    const checkedIn = validOrUsed.filter((t) => t.status === 'used').length;
    return { checkedIn, totalValid: validOrUsed.length };
  }, [db.tickets, selectedEventId]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraStatus('');
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const runVerification = async (raw: string) => {
    const res = await verifyCheckIn(raw, selectedEventId);
    setResult(res);
    if (soundEnabled) {
      playGateTone(res.verdict === 'admitted' ? 'admit' : 'reject');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    void runVerification(codeInput);
  };

  const startCameraScan = async () => {
    if (cameraOpen) {
      stopCamera();
      return;
    }
    setCameraOpen(true);
    setCameraStatus('Requesting camera access…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }
      ).BarcodeDetector;

      const detector = BarcodeDetectorCtor
        ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
        : null;

      setCameraStatus(
        detector
          ? 'Point camera at Vibely QR pass…'
          : 'Camera active (universal jsQR decoder) — point at Vibely QR pass…'
      );

      let frameCount = 0;
      const decodeWithJsQr = (video: HTMLVideoElement): string | null => {
        const canvas = canvasRef.current ?? document.createElement('canvas');
        canvasRef.current = canvas;
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'dontInvert',
        });
        return decoded?.data ?? null;
      };

      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        const video = videoRef.current;

        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          frameCount += 1;
          let decodedValue: string | null = null;

          if (detector) {
            try {
              const codes = await detector.detect(video);
              if (codes.length > 0 && codes[0].rawValue) {
                decodedValue = codes[0].rawValue;
              }
            } catch {
              decodedValue = decodeWithJsQr(video);
            }
            // Also cross-check with jsQR every 4th frame in case native BarcodeDetector misses screen QR codes
            if (!decodedValue && frameCount % 4 === 0) {
              try {
                decodedValue = decodeWithJsQr(video);
              } catch {
                // ignore transient canvas error
              }
            }
          } else {
            try {
              decodedValue = decodeWithJsQr(video);
            } catch {
              // ignore transient frame read error
            }
          }

          if (decodedValue) {
            const now = Date.now();
            if (
              continuousModeRef.current &&
              lastScannedRef.current &&
              lastScannedRef.current.code === decodedValue &&
              now - lastScannedRef.current.at < 2200
            ) {
              rafRef.current = requestAnimationFrame(tick);
              return;
            }
            lastScannedRef.current = { code: decodedValue, at: now };
            setCodeInput(decodedValue);
            void runVerification(decodedValue);
            if (!continuousModeRef.current) {
              stopCamera();
              return;
            }
            setCameraStatus('Pass verified — point at next guest QR pass…');
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraStatus(
        'Camera permission unavailable in this browser/sandbox. Paste URL or UUID above.'
      );
    }
  };

  const handleUndo = async (ticketUuid: string) => {
    const res = await undoCheckIn(ticketUuid);
    if (res.ok && result?.ticket?.uuid === ticketUuid) {
      setResult(null);
    }
  };

  const sampleCases = useMemo(() => {
    const activeT = db.tickets.find(
      (t) =>
        t.status === 'active' &&
        getEventById(t.eventId)?.status === 'active' &&
        (selectedEventId === 'all' || t.eventId === selectedEventId)
    );
    const otherEventT =
      selectedEventId !== 'all'
        ? db.tickets.find(
            (t) =>
              t.status === 'active' &&
              t.eventId !== selectedEventId &&
              getEventById(t.eventId)?.status === 'active'
          )
        : undefined;
    const usedT = db.tickets.find((t) => t.status === 'used');
    const refundedT = db.tickets.find((t) => t.status === 'refunded');
    const unpaidT = db.tickets.find((t) => t.status === 'reserved');
    const cancelledEvt = db.events.find((e) => e.status === 'cancelled');
    const cancelledEvtTicket = cancelledEvt
      ? db.tickets.find((t) => t.eventId === cancelledEvt.id)
      : undefined;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return [
      activeT && {
        label: 'Valid active pass (URL)',
        value: `${origin}/tickets/${activeT.uuid}/view`,
      },
      otherEventT && {
        label: 'Pass for different event',
        value: otherEventT.uuid,
      },
      usedT && { label: 'Already used pass', value: usedT.uuid },
      refundedT && { label: 'Refunded pass', value: refundedT.uuid },
      unpaidT && { label: 'Not paid pass', value: unpaidT.uuid },
      cancelledEvtTicket && { label: 'Cancelled event pass', value: cancelledEvtTicket.uuid },
    ].filter(Boolean) as { label: string; value: string }[];
  }, [db.tickets, db.events, getEventById, selectedEventId]);

  const recentCheckIns = useMemo(
    () =>
      db.auditLogs
        .filter((a) => a.action === 'CHECK_IN_ADMITTED' || a.action === 'CHECK_IN_UNDONE')
        .slice(0, 6),
    [db.auditLogs]
  );

  const guestMatches = useMemo(
    () => lookupCheckInGuests(guestSearch, selectedEventId),
    [lookupCheckInGuests, guestSearch, selectedEventId]
  );

  const renderVerdictCard = (res: CheckInResult) => {
    let bg = 'bg-[#DCFCE7] border-[#16A34A] text-[#14532D]';
    let badgeBg = 'bg-[#16A34A] text-white';
    let title = 'Admitted';
    let Icon = CheckCircle2;

    if (res.verdict === 'already_used') {
      bg = 'bg-[#FEE2E2] border-[#DC2626] text-[#7F1D1D]';
      badgeBg = 'bg-[#DC2626] text-white';
      title = 'Already used';
      Icon = ShieldX;
    } else if (res.verdict === 'refunded') {
      bg = 'bg-[#FEE2E2] border-[#DC2626] text-[#7F1D1D]';
      badgeBg = 'bg-[#DC2626] text-white';
      title = 'Refunded';
      Icon = Ban;
    } else if (res.verdict === 'event_cancelled') {
      bg = 'bg-[#FEE2E2] border-[#DC2626] text-[#7F1D1D]';
      badgeBg = 'bg-[#DC2626] text-white';
      title = 'Event cancelled';
      Icon = XCircle;
    } else if (res.verdict === 'wrong_event') {
      bg = 'bg-[#FEF3C7] border-[#D97706] text-[#78350F]';
      badgeBg = 'bg-[#D97706] text-white';
      title = 'Wrong event';
      Icon = AlertTriangle;
    } else if (res.verdict === 'not_paid') {
      bg = 'bg-[#FEF3C7] border-[#D97706] text-[#78350F]';
      badgeBg = 'bg-[#D97706] text-white';
      title = 'Not paid';
      Icon = Clock;
    } else if (res.verdict === 'not_found') {
      bg = 'bg-[#FEE2E2] border-[#DC2626] text-[#7F1D1D]';
      badgeBg = 'bg-[#DC2626] text-white';
      title = 'Not found';
      Icon = XCircle;
    }

    const canUndo =
      res.ticket && (res.verdict === 'admitted' || res.verdict === 'already_used');

    return (
      <div
        role="status"
        aria-live="polite"
        className={`rounded-[24px] border-2 p-6 sm:p-8 ${bg}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${badgeBg}`}>
              <Icon className="w-8 h-8" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                {title}
              </h2>
              <p className="text-sm sm:text-base font-semibold mt-1 opacity-90">
                {res.message}
              </p>
              {res.groupProgress && (
                <p className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/70 text-[#14181F] text-xs font-bold tabular-nums">
                  <Users className="w-3.5 h-3.5 text-[#0A5C46]" aria-hidden="true" />
                  Guest {res.groupProgress.arrived} of {res.groupProgress.total} in{' '}
                  {res.groupProgress.buyerName}&rsquo;s group
                </p>
              )}
            </div>
          </div>

          {canUndo && res.ticket && (
            <button
              type="button"
              onClick={() => void handleUndo(res.ticket!.uuid)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/85 border border-current/25 text-xs font-bold text-[#14181F] hover:bg-white cursor-pointer shrink-0 self-start sm:self-center"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Undo check-in
            </button>
          )}
        </div>

        {res.ticket && (
          <div className="mt-6 pt-5 border-t border-current/15 grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-xs font-semibold opacity-75">Event</p>
              <p className="font-bold mt-0.5">{res.event?.name ?? 'Event'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold opacity-75">Ticket holder</p>
              <p className="font-bold mt-0.5">
                {res.ticket.holderName ?? res.order?.buyerName ?? 'Guest'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold opacity-75">Seat / Admission</p>
              <p className="font-bold mt-0.5 tabular-nums">
                {res.ticket.seatLabel ? `Seat ${res.ticket.seatLabel}` : 'General Admission'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold opacity-75">
                {res.ticket.usedAt ? 'Used at' : 'Ticket status'}
              </p>
              <p className="font-bold mt-0.5 tabular-nums">
                {res.ticket.usedAt ? formatTimestamp(res.ticket.usedAt) : res.ticket.status}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#14181F]">
            Ticket check-in
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            Lock to an event gate or scan across all active events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <DropdownSelect
            ariaLabel="Gate event filter"
            compact
            value={selectedEventId}
            onChange={(val) => {
              setSelectedEventId(val);
              setResult(null);
              const nextEvt = val !== 'all' ? getEventById(val) : undefined;
              setNoteDraft(nextEvt?.hostNote ?? '');
            }}
            active={selectedEventId !== 'all'}
            triggerClassName="bg-white min-h-[44px]"
            className="w-full sm:w-64"
            options={[
              { value: 'all', label: 'Gate mode: All active events' },
              ...activeEvents.map((evt) => ({
                value: evt.id,
                label: `Gate: ${evt.name}`,
              })),
            ]}
          />

          {lockedEvent && (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(lockedEvent.hostNote ?? '');
                setNotePanelOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold text-[#0A5C46] hover:border-[#0A5C46] min-h-[44px] cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4" aria-hidden="true" />
              Gate note
            </button>
          )}

          <button
            type="button"
            onClick={() => setContinuousMode((v) => !v)}
            aria-pressed={continuousMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold min-h-[44px] cursor-pointer transition-colors ${
              continuousMode
                ? 'bg-[#ECFDF5] border-[#0A5C46] text-[#0A5C46]'
                : 'bg-white border-[#DDD7C9] text-[#14181F]'
            }`}
          >
            <Repeat className="w-4 h-4" aria-hidden="true" />
            {continuousMode ? 'Continuous scan' : 'Single scan'}
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Mute scanner chime' : 'Enable scanner chime'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#DDD7C9] text-xs font-bold text-[#14181F] min-h-[44px] cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#0A5C46]" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#5A6270]" aria-hidden="true" />
            )}
            {soundEnabled ? 'Sound on' : 'Muted'}
          </button>
        </div>
      </div>

      {(!isOnline || pendingGateSyncCount > 0) && (
        <div
          role="status"
          className="rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#92400E]"
        >
          <div className="flex items-center gap-2.5 font-semibold">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {!isOnline
                ? 'Offline gate mode — scans validate against cached tickets and queue for sync.'
                : `${pendingGateSyncCount} offline check-in(s) queued for server reconciliation.`}
            </span>
          </div>
          {pendingGateSyncCount > 0 && isOnline && (
            <button
              type="button"
              disabled={syncingQueue}
              onClick={() => {
                void (async () => {
                  setSyncingQueue(true);
                  try {
                    await syncOfflineCheckIns();
                  } finally {
                    setSyncingQueue(false);
                  }
                })();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#92400E] text-white font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer self-start sm:self-center"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingQueue ? 'animate-spin' : ''}`} aria-hidden="true" />
              {syncingQueue ? 'Syncing…' : `Sync now (${pendingGateSyncCount})`}
            </button>
          )}
        </div>
      )}

      {/* Inline Gate Arrival Note Publisher */}
      {lockedEvent && notePanelOpen && (
        <div className="rounded-[20px] bg-[#ECFDF5] border border-[#A7F3D0] p-5 space-y-3">
          <p className="text-xs font-bold text-[#0A5C46]">
            Live arrival update for {lockedEvent.name}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="e.g. Gate B express lane is open for QR ticket holders…"
              className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-[#A7F3D0] text-sm text-[#14181F]"
            />
            <button
              type="button"
              onClick={() => {
                void updateHostNote(lockedEvent.id, noteDraft);
                setNotePanelOpen(false);
              }}
              className="px-5 py-2.5 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] cursor-pointer"
            >
              Publish to guests
            </button>
          </div>
        </div>
      )}

      {/* Live Gate Progress */}
      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#5A6270]">Gate attendance</p>
          <p className="font-display text-xl font-extrabold text-[#14181F] tabular-nums">
            {doorProgress.checkedIn} / {doorProgress.totalValid} checked in
          </p>
        </div>
        <div className="flex-1 max-w-md h-3 rounded-full bg-[#EFECE4] overflow-hidden">
          <div
            style={{
              width: `${
                doorProgress.totalValid > 0
                  ? Math.round((doorProgress.checkedIn / doorProgress.totalValid) * 100)
                  : 0
              }%`,
            }}
            className="h-full rounded-full bg-[#0A5C46] transition-all duration-300"
          />
        </div>
      </div>

      {/* Scanner Input Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[20px] bg-white border border-[#DDD7C9] p-6 space-y-4"
      >
        <label className="block text-xs font-bold text-[#14181F]" htmlFor="checkin-code">
          Scanned code or ticket ID
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <QrCode
              className="w-5 h-5 text-[#5A6270] absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="checkin-code"
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Paste /tickets/:uuid/view URL or UUID…"
              className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm font-mono text-[#14181F] focus:outline-none focus:border-[#0A5C46]"
            />
          </div>

          <div className="grid grid-cols-1 sm:flex gap-2.5 shrink-0">
            <button
              type="submit"
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-[#0A5C46] text-white text-sm font-bold hover:bg-[#074635] transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
            >
              Verify & admit
            </button>

            <button
              type="button"
              onClick={startCameraScan}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-[#DDD7C9] text-sm font-bold text-[#14181F] hover:bg-[#F7F5F0] min-h-[48px] whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              {cameraOpen ? 'Stop camera' : 'Camera scan'}
            </button>
          </div>
        </div>

        {cameraOpen && (
          <div className="rounded-2xl bg-[#0D1614] text-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#6EE7B7]">
                {continuousMode ? 'Continuous scan active (2.2s cooldown)' : 'Single-pass mode'}
              </span>
              <button
                type="button"
                onClick={stopCamera}
                className="px-2.5 py-1 rounded-lg bg-white/10 text-white hover:bg-white/20 font-semibold cursor-pointer"
              >
                Close camera
              </button>
            </div>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-64 rounded-xl object-cover bg-black"
            />
            <p className="text-xs text-[#A9BEB7]">{cameraStatus}</p>
          </div>
        )}

        {sampleCases.length > 0 && (
          <div className="pt-3 border-t border-[#DDD7C9]">
            <p className="text-xs font-semibold text-[#5A6270] mb-2">
              Quick scan test samples:
            </p>
            <div className="flex flex-wrap gap-2">
              {sampleCases.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setCodeInput(sample.value);
                    void runVerification(sample.value);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-xs font-semibold text-[#14181F] hover:border-[#0A5C46] transition-colors cursor-pointer"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {result && renderVerdictCard(result)}

      {/* Dead-battery / manual guest lookup */}
      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#14181F]">
            Guest lookup (phone dead / lost QR fallback)
          </h2>
          <p className="text-xs text-[#5A6270] mt-0.5">
            Search by attendee name, email, phone number, seat, or order number (e.g. VB-).
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-[#5A6270] absolute left-4 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={guestSearch}
            onChange={(e) => setGuestSearch(e.target.value)}
            placeholder="Search Adaeze, ada@example.com, VB-104218…"
            className="w-full pl-11 pr-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#DDD7C9] text-sm text-[#14181F] focus:outline-none focus:border-[#0A5C46]"
          />
        </div>

        {guestSearch.trim() && (
          guestMatches.length === 0 ? (
            <p className="text-xs text-[#5A6270] py-2">
              No matching guest passes found for &ldquo;{guestSearch}&rdquo;.
            </p>
          ) : (
            <div className="divide-y divide-[#DDD7C9]">
              {guestMatches.map(({ ticket, order, event }) => {
                const holder = ticket.holderName ?? order?.buyerName ?? 'Guest';
                const email = ticket.holderEmail ?? order?.buyerEmail ?? '';
                return (
                  <div
                    key={ticket.uuid}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#14181F] truncate">
                        {holder}{' '}
                        <span className="font-mono text-xs font-normal text-[#5A6270]">
                          · {order?.orderNumber ?? ticket.uuid.slice(0, 8)}
                        </span>
                      </p>
                      <p className="text-xs text-[#5A6270] truncate">
                        {event?.name ?? 'Event'} ·{' '}
                        {ticket.seatLabel ? `Seat ${ticket.seatLabel}` : 'GA'} · {email}
                        {order?.buyerPhone ? ` · ${order.buyerPhone}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold capitalize ${
                          ticket.status === 'active'
                            ? 'text-[#15803D]'
                            : ticket.status === 'used'
                            ? 'text-[#5A6270]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {ticket.status}
                      </span>
                      {ticket.status === 'used' && (
                        <button
                          type="button"
                          onClick={() => void handleUndo(ticket.uuid)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-[#DDD7C9] text-xs font-bold text-[#14181F] hover:border-[#B45309] cursor-pointer min-h-[44px]"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          Undo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setCodeInput(ticket.uuid);
                          void runVerification(ticket.uuid);
                        }}
                        className="px-4 py-2 rounded-xl bg-[#0A5C46] text-white text-xs font-bold hover:bg-[#074635] cursor-pointer min-h-[44px]"
                      >
                        {ticket.status === 'active' ? 'Verify & admit' : 'Check pass'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </div>

      <div className="rounded-[20px] bg-white border border-[#DDD7C9] p-6">
        <h2 className="font-display text-lg font-bold text-[#14181F] mb-3">
          Recent door admissions
        </h2>
        {recentCheckIns.length === 0 ? (
          <p className="text-sm text-[#5A6270]">No passes scanned yet in this session.</p>
        ) : (
          <ul className="divide-y divide-[#DDD7C9] text-sm">
            {recentCheckIns.map((log) => (
              <li key={log.id} className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-[#14181F] font-medium">{log.details}</span>
                <span className="text-xs text-[#5A6270] whitespace-nowrap tabular-nums">
                  {formatTimestamp(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
