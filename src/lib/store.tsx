import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AuditLog,
  CheckInResult,
  EventCategory,
  EventItem,
  Order,
  PaymentGatewayStatus,
  PaymentProvider,
  PromoCode,
  Seat,
  Ticket,
  TicketTier,
  ToastItem,
  User,
  UserRole,
  UserStatus,
  VibelyDatabase,
} from '../types/vibely';
import {
  extractTicketUuid,
  formatNaira,
  isValidEmail,
  makeUuid,
} from './format';
import { createSeedDatabase } from './seed';
import { applyThemeToDocument } from './themes';
import { useOnlineStatus } from './pwa';

const OFFLINE_CACHE_KEY = 'vibely_offline_cache_v1';
const OFFLINE_QUEUE_KEY = 'vibely_offline_checkin_queue_v1';
const GUEST_SAVED_KEY = 'vibely_guest_saved_v1';
const SYNC_CHANNEL = 'vibely_sync_v1';

interface QueuedCheckIn {
  id: string;
  rawCode: string;
  expectedEventId?: string;
  queuedAt: string;
}

function readGuestSavedIds(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeGuestSavedIds(ids: string[]): void {
  try {
    localStorage.setItem(GUEST_SAVED_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function readOfflineQueue(): QueuedCheckIn[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(queue: QueuedCheckIn[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore storage errors
  }
}

function sanitizeDbForClient(raw: VibelyDatabase): VibelyDatabase {
  const users = Array.isArray(raw.users)
    ? raw.users.map((u) => {
        const { passwordHash: _ignored, ...safe } = u;
        return {
          ...safe,
          status: safe.status ?? 'active',
          savedEventIds: Array.isArray(safe.savedEventIds) ? safe.savedEventIds : [],
        };
      })
    : [];
  return {
    ...raw,
    users,
    events: Array.isArray(raw.events) ? raw.events : [],
    seats: Array.isArray(raw.seats) ? raw.seats : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    waitlist: Array.isArray(raw.waitlist) ? raw.waitlist : [],
    followedHosts: Array.isArray(raw.followedHosts) ? raw.followedHosts : [],
    eventRatings:
      raw.eventRatings && typeof raw.eventRatings === 'object' ? raw.eventRatings : {},
    savedEventIds: Array.isArray(raw.savedEventIds) ? raw.savedEventIds : [],
    currentUserId: raw.currentUserId ?? null,
  };
}

function loadInitialClientState(): VibelyDatabase {
  try {
    const cached = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as VibelyDatabase;
      if (parsed && Array.isArray(parsed.events)) {
        return sanitizeDbForClient(parsed);
      }
    }
  } catch {
    // fall back to public seed events preview
  }
  const seed = createSeedDatabase();
  return sanitizeDbForClient({
    ...seed,
    users: [],
    orders: [],
    tickets: [],
    payments: [],
    auditLogs: [],
    waitlist: [],
    currentUserId: null,
    savedEventIds: readGuestSavedIds(),
  });
}

function writeOfflineCache(snapshot: VibelyDatabase): void {
  try {
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(sanitizeDbForClient(snapshot)));
  } catch {
    // ignore storage quota limits
  }
}

export interface ReservePayload {
  eventId: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  quantity: number;
  seatIds?: string[];
  tierId?: string;
  promoCode?: string;
  attendees?: Array<{ name: string; email: string }>;
}

export interface CreateEventPayload {
  name: string;
  venue: string;
  eventDate: string;
  price: number;
  capacity: number;
  hasSeatMap: boolean;
  rows: number;
  seatsPerRow: number;
  imagePath: string;
  category: EventCategory;
  description: string;
  promoCode?: string;
  promoPercent?: number;
  promoCodes?: PromoCode[];
  tiers?: TicketTier[];
  featured?: boolean;
  trending?: boolean;
  doorsTime?: string;
  headlinerTime?: string;
  vibeTags?: string[];
  hostNote?: string;
}

export interface UpdateEventPayload {
  name: string;
  venue: string;
  eventDate: string;
  price: number;
  capacity: number;
  imagePath: string;
  category: EventCategory;
  description: string;
  tiers?: TicketTier[];
  promoCodes?: PromoCode[];
  featured?: boolean;
  trending?: boolean;
  doorsTime?: string;
  headlinerTime?: string;
  vibeTags?: string[];
  hostNote?: string;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface BootstrapEnvelope {
  ok?: boolean;
  version?: number;
  user?: User | null;
  db?: VibelyDatabase;
  paymentConfig?: PaymentGatewayStatus;
  token?: string;
  error?: string;
}

interface VibelyContextValue {
  db: VibelyDatabase;
  currentUser: User | null;
  bootstrapped: boolean;
  isOnline: boolean;
  pendingGateSyncCount: number;
  paymentConfig: PaymentGatewayStatus;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Auth & profile
  signIn: (email: string, password: string) => Promise<ActionResult<User>>;
  signUp: (
    name: string,
    email: string,
    password: string,
    confirmPassword: string
  ) => Promise<ActionResult<User>>;
  signOut: () => Promise<void>;
  switchDevRole: (role: UserRole) => Promise<ActionResult<User>>;
  resetDemoData: () => Promise<void>;
  updateProfile: (payload: { name?: string; phone?: string }) => Promise<ActionResult<User>>;

  // Event & Seat queries
  getEventById: (eventId: string) => EventItem | undefined;
  getEventSoldCount: (eventId: string) => number;
  getEventHeldCount: (eventId: string) => number;
  getEventAvailableCount: (eventId: string) => number;
  getEventSeats: (eventId: string) => Seat[];
  getSeatPrice: (event: EventItem, seat: Seat) => { price: number; tierName?: string };
  findBestSeatsTogether: (eventId: string, count: number) => Seat[];
  getOrderDetails: (orderId: string) => {
    order: Order | undefined;
    event: EventItem | undefined;
    tickets: Ticket[];
    totalAmount: number;
  };
  getTicketsForUser: (user: User | null) => Ticket[];
  activePendingOrders: Order[];
  getEventWaitlistCount: (eventId: string) => number;
  getEventRatingSummary: (eventId: string) => {
    average: number;
    count: number;
    userRating?: number;
  };
  getAttendeePulse: (eventId: string) => { count: number; names: string[] };
  isFollowingHost: (hostId: string) => boolean;
  toggleFollowHost: (hostId: string, hostName?: string) => Promise<void>;
  isEventSaved: (eventId: string) => boolean;
  savedEventIds: string[];
  toggleSaveEvent: (eventId: string, eventName?: string) => Promise<void>;
  rateEvent: (eventId: string, rating: number) => Promise<void>;
  checkPromoCode: (eventId: string, code: string) => Promise<ActionResult<PromoCode>>;
  fetchPublicTicket: (
    uuid: string
  ) => Promise<ActionResult<{ ticket: Ticket; event: EventItem; orderNumber: string }>>;
  lookupCheckInGuests: (
    query: string,
    expectedEventId?: string
  ) => Array<{ ticket: Ticket; order: Order | undefined; event: EventItem | undefined }>;

  // Checkout & Orders
  reserveOrder: (payload: ReservePayload) => Promise<ActionResult<Order>>;
  confirmPayment: (
    orderId: string,
    provider: PaymentProvider,
    channel?: string,
    externalReference?: string
  ) => Promise<ActionResult<Order>>;
  failPayment: (orderId: string, provider: PaymentProvider) => Promise<ActionResult<Order>>;
  cancelOrder: (orderId: string) => Promise<ActionResult>;
  expireReservation: (orderId: string) => Promise<void>;
  refundTicket: (ticketUuid: string) => Promise<ActionResult>;
  assignTicketHolder: (
    ticketUuid: string,
    holderName: string,
    holderEmail: string
  ) => Promise<ActionResult<Ticket>>;
  transferTicket: (
    ticketUuid: string,
    recipientName: string,
    recipientEmail: string,
    note?: string
  ) => Promise<ActionResult<Ticket>>;
  joinWaitlist: (eventId: string, name: string, email: string) => Promise<ActionResult>;
  notifyEventWaitlist: (eventId: string) => Promise<ActionResult<{ count: number }>>;
  resendOrderReceipt: (orderId: string) => Promise<void>;

  // Staff operations
  createEvent: (payload: CreateEventPayload) => Promise<ActionResult<EventItem>>;
  updateEvent: (eventId: string, payload: UpdateEventPayload) => Promise<ActionResult<EventItem>>;
  duplicateEvent: (eventId: string) => Promise<ActionResult<EventItem>>;
  updateHostNote: (eventId: string, note: string) => Promise<ActionResult<EventItem>>;
  cancelEventAndRefundAll: (eventId: string) => Promise<ActionResult<{ refundedCount: number }>>;
  verifyCheckIn: (rawCode: string, expectedEventId?: string) => Promise<CheckInResult>;
  undoCheckIn: (ticketUuid: string) => Promise<ActionResult<Ticket>>;
  syncOfflineCheckIns: () => Promise<number>;
  provisionStaffUser: (
    name: string,
    email: string,
    role: UserRole,
    password: string
  ) => Promise<ActionResult<User>>;
  updateUserRoleAndStatus: (
    userId: string,
    role: UserRole,
    status: UserStatus
  ) => Promise<ActionResult<User>>;
  releaseExpiredHolds: () => Promise<ActionResult<{ releasedOrders: number }>>;
}

const VibelyContext = createContext<VibelyContextValue | null>(null);

export const VibelyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDbState] = useState<VibelyDatabase>(loadInitialClientState);
  const [guestSavedIds, setGuestSavedIds] = useState<string[]>(readGuestSavedIds);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayStatus>({
    paystackLive: false,
    flutterwaveLive: false,
  });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<QueuedCheckIn[]>(readOfflineQueue);

  const isOnline = useOnlineStatus();
  // Session token held ONLY in React JS memory (never localStorage or sessionStorage)
  const sessionTokenRef = useRef<string | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    applyThemeToDocument('palms');
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = makeUuid();
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const applyBootstrap = useCallback((payload: BootstrapEnvelope) => {
    if (payload.paymentConfig) {
      setPaymentConfig(payload.paymentConfig);
    }
    if (payload.db) {
      const sanitized = sanitizeDbForClient(payload.db);
      setDbState(sanitized);
      writeOfflineCache(sanitized);
      setBootstrapped(true);
    }
  }, []);

  const broadcastRefresh = useCallback(() => {
    try {
      channelRef.current?.postMessage({ type: 'REFRESH_BOOTSTRAP' });
    } catch {
      // ignore
    }
  }, []);

  const apiFetch = useCallback(
    async <T = Record<string, unknown>>(
      url: string,
      init?: RequestInit
    ): Promise<{ ok: boolean; status: number; json: T & BootstrapEnvelope }> => {
      const headers = new Headers(init?.headers);
      if (init?.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      headers.set('X-Requested-With', 'VibelyApp');
      if (sessionTokenRef.current) {
        headers.set('Authorization', `Bearer ${sessionTokenRef.current}`);
      }
      const res = await fetch(url, {
        ...init,
        headers,
        credentials: 'same-origin',
      });
      const json = (await res.json().catch(() => ({}))) as T & BootstrapEnvelope;
      return { ok: res.ok, status: res.status, json };
    },
    []
  );

  const refreshBootstrap = useCallback(async () => {
    try {
      const { ok, json } = await apiFetch<BootstrapEnvelope>('/api/bootstrap');
      if (ok && json.db) {
        applyBootstrap(json);
      }
    } catch {
      // remain gracefully on offline cache
    }
  }, [apiFetch, applyBootstrap]);

  // Initial bootstrap + BroadcastChannel cross-tab refresh + periodic visibility polling
  useEffect(() => {
    let active = true;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(SYNC_CHANNEL);
        channelRef.current = ch;
        ch.onmessage = (event) => {
          if (!active) return;
          if (event.data?.type === 'REFRESH_BOOTSTRAP') {
            void refreshBootstrap();
          }
        };
      }
    } catch {
      // BroadcastChannel unavailable
    }

    void refreshBootstrap();

    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refreshBootstrap();
      }
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [refreshBootstrap]);

  // Auto-expire local pending countdown banners cleanly on client clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setDbState((prev) => {
        const hasExpired = prev.orders.some(
          (o) =>
            o.status === 'pending_payment' &&
            o.expiresAt &&
            new Date(o.expiresAt).getTime() <= now
        );
        if (!hasExpired) return prev;
        if (navigator.onLine) {
          void refreshBootstrap();
        }
        return prev;
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [refreshBootstrap]);

  const currentUser = useMemo(
    () => db.users.find((u) => u.id === db.currentUserId && u.status !== 'disabled') ?? null,
    [db.users, db.currentUserId]
  );

  const savedEventIds = useMemo(() => {
    if (currentUser) {
      return currentUser.savedEventIds ?? db.savedEventIds ?? [];
    }
    return guestSavedIds;
  }, [currentUser, db.savedEventIds, guestSavedIds]);

  const activePendingOrders = useMemo(() => {
    const now = Date.now();
    return db.orders.filter(
      (o) =>
        o.status === 'pending_payment' &&
        (!o.expiresAt || new Date(o.expiresAt).getTime() > now)
    );
  }, [db.orders]);

  // AUTH
  const signIn = useCallback(
    async (email: string, password: string): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ user?: User; token?: string }>(
          '/api/auth/login',
          {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          }
        );
        if (!ok || !json.user) {
          return { ok: false, error: json.error ?? 'Unable to sign in.' };
        }
        if (json.token) sessionTokenRef.current = json.token;
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({ type: 'ok', title: `Welcome back, ${json.user.name.split(' ')[0]}` });
        return { ok: true, data: json.user };
      } catch {
        return { ok: false, error: 'Network unavailable. Check your connection.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const signUp = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      confirmPassword: string
    ): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ user?: User; token?: string }>(
          '/api/auth/signup',
          {
            method: 'POST',
            body: JSON.stringify({ name, email, password, confirmPassword }),
          }
        );
        if (!ok || !json.user) {
          return { ok: false, error: json.error ?? 'Unable to create account.' };
        }
        if (json.token) sessionTokenRef.current = json.token;
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Account created',
          detail: `Signed in as ${json.user.email}`,
        });
        return { ok: true, data: json.user };
      } catch {
        return { ok: false, error: 'Network unavailable. Check your connection.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const signOut = useCallback(async () => {
    sessionTokenRef.current = null;
    try {
      const { ok, json } = await apiFetch('/api/auth/logout', { method: 'POST' });
      if (ok) applyBootstrap(json);
    } catch {
      setDbState((prev) => ({ ...prev, currentUserId: null, users: [] }));
    }
    pushToast({ type: 'ok', title: 'Signed out' });
  }, [apiFetch, applyBootstrap, pushToast]);

  const switchDevRole = useCallback(
    async (role: UserRole): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ user?: User; token?: string }>(
          '/api/auth/demo-role',
          {
            method: 'POST',
            body: JSON.stringify({ role }),
          }
        );
        if (!ok || !json.user) {
          pushToast({
            type: 'warn',
            title: `Could not switch to ${role}`,
            detail: json.error ?? 'Role unavailable.',
          });
          return { ok: false, error: json.error };
        }
        if (json.token) sessionTokenRef.current = json.token;
        applyBootstrap(json);
        pushToast({
          type: 'ok',
          title: `Switched to ${role}`,
          detail: `${json.user.name} (${json.user.email})`,
        });
        return { ok: true, data: json.user };
      } catch {
        return { ok: false, error: 'Unable to switch role offline.' };
      }
    },
    [apiFetch, applyBootstrap, pushToast]
  );

  const resetDemoData = useCallback(async () => {
    try {
      const { ok, json } = await apiFetch('/api/auth/reset-demo', { method: 'POST' });
      if (ok) {
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Demo data restored',
          detail: 'Seed events and orders reset.',
        });
      }
    } catch {
      pushToast({ type: 'bad', title: 'Cannot reset seed data while offline' });
    }
  }, [apiFetch, applyBootstrap, broadcastRefresh, pushToast]);

  const updateProfile = useCallback(
    async (payload: { name?: string; phone?: string }): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ user?: User }>('/api/me/profile', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (!ok || !json.user) {
          return { ok: false, error: json.error ?? 'Could not update profile.' };
        }
        applyBootstrap(json);
        return { ok: true, data: json.user };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap]
  );

  // QUERIES
  const getEventById = useCallback(
    (eventId: string) => db.events.find((e) => e.id === eventId),
    [db.events]
  );

  const getEventSoldCount = useCallback(
    (eventId: string) => {
      if (db.eventStats?.[eventId]) return db.eventStats[eventId].soldCount;
      return db.tickets.filter(
        (t) => t.eventId === eventId && (t.status === 'active' || t.status === 'used')
      ).length;
    },
    [db.eventStats, db.tickets]
  );

  const getEventHeldCount = useCallback(
    (eventId: string) => {
      if (db.eventStats?.[eventId]) return db.eventStats[eventId].heldCount;
      return db.tickets.filter(
        (t) =>
          t.eventId === eventId &&
          (t.status === 'active' || t.status === 'used' || t.status === 'reserved')
      ).length;
    },
    [db.eventStats, db.tickets]
  );

  const getEventAvailableCount = useCallback(
    (eventId: string) => {
      const evt = db.events.find((e) => e.id === eventId);
      if (!evt || evt.status === 'cancelled') return 0;
      if (evt.rows && evt.seatsPerRow) {
        return db.seats.filter((s) => s.eventId === eventId && s.status === 'available').length;
      }
      const held = getEventHeldCount(eventId);
      return Math.max(0, evt.capacity - held);
    },
    [db.events, db.seats, getEventHeldCount]
  );

  const getEventSeats = useCallback(
    (eventId: string) =>
      db.seats
        .filter((s) => s.eventId === eventId)
        .sort((a, b) => (a.rowIndex !== b.rowIndex ? a.rowIndex - b.rowIndex : a.colIndex - b.colIndex)),
    [db.seats]
  );

  const getSeatPrice = useCallback((event: EventItem, seat: Seat) => {
    if (event.tiers && event.tiers.length > 0) {
      const matched = event.tiers.find(
        (t) => t.rowRange && seat.rowIndex >= t.rowRange[0] && seat.rowIndex <= t.rowRange[1]
      );
      if (matched) return { price: matched.price, tierName: matched.name };
    }
    return { price: event.price, tierName: undefined };
  }, []);

  const findBestSeatsTogether = useCallback(
    (eventId: string, count: number): Seat[] => {
      const evt = db.events.find((e) => e.id === eventId);
      if (!evt || !evt.rows || !evt.seatsPerRow || count < 1) return [];
      const eventSeats = db.seats.filter((s) => s.eventId === eventId);
      const centerCol = (evt.seatsPerRow - 1) / 2;

      let bestBlock: Seat[] = [];
      let bestScore = Infinity;

      for (let r = 0; r < evt.rows; r += 1) {
        const rowSeats = eventSeats
          .filter((s) => s.rowIndex === r)
          .sort((a, b) => a.colIndex - b.colIndex);

        for (let start = 0; start <= rowSeats.length - count; start += 1) {
          const slice = rowSeats.slice(start, start + count);
          if (slice.every((s) => s.status === 'available')) {
            const sliceCenter = (slice[0].colIndex + slice[slice.length - 1].colIndex) / 2;
            const score = r * 10 + Math.abs(sliceCenter - centerCol);
            if (score < bestScore) {
              bestScore = score;
              bestBlock = slice;
            }
          }
        }
      }
      return bestBlock;
    },
    [db.events, db.seats]
  );

  const getOrderDetails = useCallback(
    (orderId: string) => {
      const order = db.orders.find((o) => o.id === orderId);
      const event = order ? db.events.find((e) => e.id === order.eventId) : undefined;
      const tickets = db.tickets.filter((t) => t.orderId === orderId);
      const totalAmount = tickets.reduce((sum, t) => sum + t.pricePaid, 0);
      return { order, event, tickets, totalAmount };
    },
    [db.orders, db.events, db.tickets]
  );

  const getTicketsForUser = useCallback(
    (user: User | null): Ticket[] => {
      if (!user) return [];
      const userEmail = user.email.toLowerCase();
      const userOrderIds = new Set(
        db.orders
          .filter((o) => o.userId === user.id || o.buyerEmail.toLowerCase() === userEmail)
          .map((o) => o.id)
      );
      return db.tickets
        .filter(
          (t) =>
            (t.holderEmail && t.holderEmail.toLowerCase() === userEmail) ||
            (!t.holderEmail && userOrderIds.has(t.orderId))
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    [db.orders, db.tickets]
  );

  const getEventWaitlistCount = useCallback(
    (eventId: string) =>
      db.waitlist.filter((w) => w.eventId === eventId && (w.status ?? 'waiting') === 'waiting')
        .length,
    [db.waitlist]
  );

  const getEventRatingSummary = useCallback(
    (eventId: string) => {
      const evt = db.events.find((e) => e.id === eventId);
      const userRating = db.eventRatings[eventId];
      const seedAvg = evt?.seedRatingAvg ?? 0;
      const seedCount = evt?.seedRatingCount ?? 0;
      if (seedCount === 0 && !userRating) {
        return { average: 0, count: 0, userRating: undefined };
      }
      const count = seedCount + (userRating ? 1 : 0);
      const totalSum = seedAvg * seedCount + (userRating ?? 0);
      const average = Math.round((totalSum / count) * 10) / 10;
      return { average, count, userRating };
    },
    [db.eventRatings, db.events]
  );

  const getAttendeePulse = useCallback(
    (eventId: string) => {
      if (db.eventStats?.[eventId]) {
        return {
          count: db.eventStats[eventId].pulseCount,
          names: db.eventStats[eventId].pulseNames,
        };
      }
      const eventTickets = db.tickets.filter(
        (t) => t.eventId === eventId && (t.status === 'active' || t.status === 'used')
      );
      const seenNames = new Set<string>();
      const names: string[] = [];
      for (const ticket of eventTickets) {
        const order = db.orders.find((o) => o.id === ticket.orderId);
        const rawName = (ticket.holderName || order?.buyerName || '').trim();
        if (!rawName) continue;
        const parts = rawName.split(/\s+/);
        const shortName =
          parts.length > 1 ? `${parts[0]} ${parts[1][0].toUpperCase()}.` : parts[0];
        if (!seenNames.has(shortName)) {
          seenNames.add(shortName);
          names.push(shortName);
        }
      }
      return { count: eventTickets.length, names };
    },
    [db.eventStats, db.orders, db.tickets]
  );

  const isFollowingHost = useCallback(
    (hostId: string) => db.followedHosts.includes(hostId),
    [db.followedHosts]
  );

  const toggleFollowHost = useCallback(
    async (hostId: string, hostName?: string) => {
      const currentlyFollowing = db.followedHosts.includes(hostId);
      try {
        const { ok, json } = await apiFetch(`/api/hosts/${encodeURIComponent(hostId)}/follow`, {
          method: 'POST',
        });
        if (ok) {
          applyBootstrap(json);
          broadcastRefresh();
        }
      } catch {
        // ignore offline
      }
      pushToast({
        type: 'ok',
        title: currentlyFollowing
          ? `Unfollowed ${hostName ?? 'organizer'}`
          : `Following ${hostName ?? 'organizer'}`,
        detail: currentlyFollowing
          ? 'Removed from your followed hosts.'
          : 'You’ll see their new drops and host notes first.',
      });
    },
    [apiFetch, applyBootstrap, broadcastRefresh, db.followedHosts, pushToast]
  );

  const isEventSaved = useCallback(
    (eventId: string) => savedEventIds.includes(eventId),
    [savedEventIds]
  );

  const toggleSaveEvent = useCallback(
    async (eventId: string, eventName?: string) => {
      const currentlySaved = savedEventIds.includes(eventId);
      if (!currentUser) {
        const next = currentlySaved
          ? guestSavedIds.filter((id) => id !== eventId)
          : [...guestSavedIds, eventId];
        setGuestSavedIds(next);
        writeGuestSavedIds(next);
        pushToast({
          type: 'ok',
          title: currentlySaved
            ? `Removed ${eventName ?? 'event'} from saved`
            : `Saved ${eventName ?? 'event'}`,
          detail: currentlySaved
            ? 'Removed from your saved shortlist.'
            : 'Find your saved events anytime in Explore or My tickets.',
        });
        return;
      }

      try {
        const { ok, json } = await apiFetch(`/api/events/${encodeURIComponent(eventId)}/save`, {
          method: 'POST',
        });
        if (ok) {
          applyBootstrap(json);
          pushToast({
            type: 'ok',
            title: currentlySaved
              ? `Removed ${eventName ?? 'event'} from saved`
              : `Saved ${eventName ?? 'event'}`,
            detail: currentlySaved
              ? 'Removed from your saved shortlist.'
              : 'Find your saved events anytime in Explore or My tickets.',
          });
        }
      } catch {
        pushToast({ type: 'bad', title: 'Could not update saved events offline' });
      }
    },
    [apiFetch, applyBootstrap, currentUser, guestSavedIds, pushToast, savedEventIds]
  );

  const rateEvent = useCallback(
    async (eventId: string, rating: number) => {
      const clamped = Math.min(5, Math.max(1, Math.round(rating)));
      try {
        const { ok, json } = await apiFetch(`/api/events/${encodeURIComponent(eventId)}/rate`, {
          method: 'POST',
          body: JSON.stringify({ rating: clamped }),
        });
        if (ok) {
          applyBootstrap(json);
          broadcastRefresh();
        }
      } catch {
        // ignore
      }
      pushToast({
        type: 'ok',
        title: 'Thanks for sharing your memory',
        detail: `Rated ${clamped}/5 for this event.`,
      });
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const checkPromoCode = useCallback(
    async (eventId: string, code: string): Promise<ActionResult<PromoCode>> => {
      try {
        const { ok, json } = await apiFetch<{ promo?: PromoCode }>(
          `/api/events/${encodeURIComponent(eventId)}/promo-check`,
          {
            method: 'POST',
            body: JSON.stringify({ code }),
          }
        );
        if (!ok || !json.promo) {
          return { ok: false, error: json.error ?? 'Invalid promo code for this event.' };
        }
        return { ok: true, data: json.promo };
      } catch {
        return { ok: false, error: 'Cannot verify promo code offline.' };
      }
    },
    [apiFetch]
  );

  const fetchPublicTicket = useCallback(
    async (
      uuid: string
    ): Promise<ActionResult<{ ticket: Ticket; event: EventItem; orderNumber: string }>> => {
      try {
        const { ok, json } = await apiFetch<{
          ticket?: Ticket;
          event?: EventItem;
          orderNumber?: string;
        }>(`/api/tickets/${encodeURIComponent(uuid)}`);
        if (!ok || !json.ticket || !json.event) {
          return { ok: false, error: json.error ?? 'Ticket pass not found.' };
        }
        return {
          ok: true,
          data: {
            ticket: json.ticket,
            event: json.event,
            orderNumber: json.orderNumber ?? 'Direct',
          },
        };
      } catch {
        // Offline cache fallback for public ticket view
        const ticket = db.tickets.find((t) => t.uuid.toLowerCase() === uuid.toLowerCase());
        const event = ticket ? db.events.find((e) => e.id === ticket.eventId) : undefined;
        const order = ticket ? db.orders.find((o) => o.id === ticket.orderId) : undefined;
        if (ticket && event) {
          return {
            ok: true,
            data: { ticket, event, orderNumber: order?.orderNumber ?? 'Direct' },
          };
        }
        return { ok: false, error: 'Ticket pass unavailable offline.' };
      }
    },
    [apiFetch, db.events, db.orders, db.tickets]
  );

  const lookupCheckInGuests = useCallback(
    (query: string, expectedEventId?: string) => {
      const trimmed = query.trim().toLowerCase();
      if (!trimmed) return [];
      const results: Array<{
        ticket: Ticket;
        order: Order | undefined;
        event: EventItem | undefined;
      }> = [];
      for (const ticket of db.tickets) {
        if (expectedEventId && expectedEventId !== 'all' && ticket.eventId !== expectedEventId) {
          continue;
        }
        const order = db.orders.find((o) => o.id === ticket.orderId);
        const event = db.events.find((e) => e.id === ticket.eventId);
        const haystack = [
          ticket.holderName,
          ticket.holderEmail,
          ticket.seatLabel,
          ticket.uuid,
          order?.buyerName,
          order?.buyerEmail,
          order?.buyerPhone,
          order?.orderNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (haystack.includes(trimmed)) {
          results.push({ ticket, order, event });
        }
      }
      return results.slice(0, 12);
    },
    [db.events, db.orders, db.tickets]
  );

  // CHECKOUT & ORDERS
  const reserveOrder = useCallback(
    async (payload: ReservePayload): Promise<ActionResult<Order>> => {
      try {
        const { ok, json } = await apiFetch<{ order?: Order }>('/api/orders', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!ok || !json.order) {
          return { ok: false, error: json.error ?? 'Could not reserve tickets.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        return { ok: true, data: json.order };
      } catch {
        return { ok: false, error: 'Checkout requires an active internet connection.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh]
  );

  const confirmPayment = useCallback(
    async (
      orderId: string,
      provider: PaymentProvider,
      channel?: string,
      externalReference?: string
    ): Promise<ActionResult<Order>> => {
      try {
        const { ok, json } = await apiFetch<{ order?: Order }>(
          `/api/orders/${encodeURIComponent(orderId)}/pay`,
          {
            method: 'POST',
            body: JSON.stringify({ provider, channel, externalReference }),
          }
        );
        if (!ok || !json.order) {
          return { ok: false, error: json.error ?? 'Payment could not be confirmed.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Payment confirmed',
          detail: `QR passes & PDF receipt sent to ${json.order.buyerEmail}${
            json.order.buyerPhone ? ` & ${json.order.buyerPhone}` : ''
          }`,
        });
        return { ok: true, data: json.order };
      } catch {
        return { ok: false, error: 'Network error while verifying payment.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const failPayment = useCallback(
    async (orderId: string, provider: PaymentProvider): Promise<ActionResult<Order>> => {
      try {
        const { ok, json } = await apiFetch<{ order?: Order }>(
          `/api/orders/${encodeURIComponent(orderId)}/fail`,
          {
            method: 'POST',
            body: JSON.stringify({ provider }),
          }
        );
        if (!ok || !json.order) {
          return { ok: false, error: json.error ?? 'Could not update payment status.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'bad',
          title: 'Payment failed',
          detail: 'Your reservation was cancelled and held seats have been released.',
        });
        return { ok: true, data: json.order };
      } catch {
        return { ok: false, error: 'Network error.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const cancelOrder = useCallback(
    async (orderId: string): Promise<ActionResult> => {
      try {
        const { ok, json } = await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
          method: 'POST',
        });
        if (!ok) {
          return { ok: false, error: json.error ?? 'Could not cancel order.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({ type: 'warn', title: 'Order cancelled', detail: 'Reserved tickets released.' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const expireReservation = useCallback(
    async (orderId: string) => {
      await cancelOrder(orderId);
    },
    [cancelOrder]
  );

  const refundTicket = useCallback(
    async (ticketUuid: string): Promise<ActionResult> => {
      const ticket = db.tickets.find((t) => t.uuid === ticketUuid);
      try {
        const { ok, json } = await apiFetch(
          `/api/tickets/${encodeURIComponent(ticketUuid)}/refund`,
          { method: 'POST' }
        );
        if (!ok) {
          pushToast({ type: 'bad', title: json.error ?? 'Could not refund ticket' });
          return { ok: false, error: json.error };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Ticket refunded',
          detail: `${formatNaira(ticket?.pricePaid ?? 0)} refund confirmation processed.`,
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, db.tickets, pushToast]
  );

  const assignTicketHolder = useCallback(
    async (
      ticketUuid: string,
      holderName: string,
      holderEmail: string
    ): Promise<ActionResult<Ticket>> => {
      try {
        const { ok, json } = await apiFetch<{ ticket?: Ticket }>(
          `/api/tickets/${encodeURIComponent(ticketUuid)}/assign`,
          {
            method: 'POST',
            body: JSON.stringify({ holderName, holderEmail }),
          }
        );
        if (!ok || !json.ticket) {
          return { ok: false, error: json.error ?? 'Could not assign ticket.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Guest assigned',
          detail: `${json.ticket.seatLabel ?? 'General Admission'} assigned to ${json.ticket.holderName}.`,
        });
        return { ok: true, data: json.ticket };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const transferTicket = useCallback(
    async (
      ticketUuid: string,
      recipientName: string,
      recipientEmail: string,
      note?: string
    ): Promise<ActionResult<Ticket>> => {
      try {
        const { ok, json } = await apiFetch<{ ticket?: Ticket }>(
          `/api/tickets/${encodeURIComponent(ticketUuid)}/transfer`,
          {
            method: 'POST',
            body: JSON.stringify({ recipientName, recipientEmail, note }),
          }
        );
        if (!ok || !json.ticket) {
          return { ok: false, error: json.error ?? 'Could not transfer ticket.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Ticket transferred',
          detail: `Fresh QR pass sent to ${json.ticket.holderEmail}. Previous QR voided.`,
        });
        return { ok: true, data: json.ticket };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const joinWaitlist = useCallback(
    async (eventId: string, name: string, email: string): Promise<ActionResult> => {
      try {
        const { ok, json } = await apiFetch(
          `/api/events/${encodeURIComponent(eventId)}/waitlist`,
          {
            method: 'POST',
            body: JSON.stringify({ name, email }),
          }
        );
        if (!ok) {
          return { ok: false, error: json.error ?? 'Could not join waitlist.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Added to waitlist',
          detail: `We’ll email ${email.trim().toLowerCase()} if passes open up.`,
        });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const notifyEventWaitlist = useCallback(
    async (eventId: string): Promise<ActionResult<{ count: number }>> => {
      try {
        const { ok, json } = await apiFetch<{ count?: number }>(
          `/api/events/${encodeURIComponent(eventId)}/notify-waitlist`,
          { method: 'POST' }
        );
        if (!ok) {
          pushToast({ type: 'warn', title: json.error ?? 'Could not notify waitlist' });
          return { ok: false, error: json.error };
        }
        applyBootstrap(json);
        broadcastRefresh();
        const evt = getEventById(eventId);
        pushToast({
          type: 'ok',
          title: `Notified ${json.count ?? 1} waitlisted guest(s)`,
          detail: evt ? `Sent pass availability alert for ${evt.name}.` : undefined,
        });
        return { ok: true, data: { count: json.count ?? 0 } };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, getEventById, pushToast]
  );

  const resendOrderReceipt = useCallback(
    async (orderId: string) => {
      const order = db.orders.find((o) => o.id === orderId);
      try {
        const { ok, json } = await apiFetch(
          `/api/orders/${encodeURIComponent(orderId)}/resend-receipt`,
          { method: 'POST' }
        );
        if (ok) {
          applyBootstrap(json);
          pushToast({
            type: 'ok',
            title: 'Receipt re-sent',
            detail: order ? `Emailed ${order.orderNumber} passes to ${order.buyerEmail}` : undefined,
          });
        }
      } catch {
        pushToast({ type: 'bad', title: 'Could not resend receipt offline' });
      }
    },
    [apiFetch, applyBootstrap, db.orders, pushToast]
  );

  // STAFF OPERATIONS
  const createEvent = useCallback(
    async (payload: CreateEventPayload): Promise<ActionResult<EventItem>> => {
      try {
        const { ok, json } = await apiFetch<{ event?: EventItem }>('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!ok || !json.event) {
          return { ok: false, error: json.error ?? 'Could not publish event.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({ type: 'ok', title: 'Event published', detail: json.event.name });
        return { ok: true, data: json.event };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const updateEvent = useCallback(
    async (eventId: string, payload: UpdateEventPayload): Promise<ActionResult<EventItem>> => {
      try {
        const { ok, json } = await apiFetch<{ event?: EventItem }>(
          `/api/events/${encodeURIComponent(eventId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify(payload),
          }
        );
        if (!ok || !json.event) {
          return { ok: false, error: json.error ?? 'Could not update event.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({ type: 'ok', title: 'Event updated', detail: json.event.name });
        return { ok: true, data: json.event };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const duplicateEvent = useCallback(
    async (eventId: string): Promise<ActionResult<EventItem>> => {
      try {
        const { ok, json } = await apiFetch<{ event?: EventItem }>(
          `/api/events/${encodeURIComponent(eventId)}/duplicate`,
          { method: 'POST' }
        );
        if (!ok || !json.event) {
          return { ok: false, error: json.error ?? 'Could not duplicate event.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Event duplicated',
          detail: `Created "${json.event.name}" with fresh inventory.`,
        });
        return { ok: true, data: json.event };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const updateHostNote = useCallback(
    async (eventId: string, note: string): Promise<ActionResult<EventItem>> => {
      try {
        const { ok, json } = await apiFetch<{ event?: EventItem }>(
          `/api/events/${encodeURIComponent(eventId)}/host-note`,
          {
            method: 'PATCH',
            body: JSON.stringify({ note }),
          }
        );
        if (!ok || !json.event) {
          return { ok: false, error: json.error ?? 'Could not update host note.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: json.event.hostNote ? 'Arrival note published' : 'Arrival note cleared',
          detail: json.event.name,
        });
        return { ok: true, data: json.event };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const cancelEventAndRefundAll = useCallback(
    async (eventId: string): Promise<ActionResult<{ refundedCount: number }>> => {
      const evt = getEventById(eventId);
      try {
        const { ok, json } = await apiFetch<{ refundedCount?: number }>(
          `/api/events/${encodeURIComponent(eventId)}/cancel`,
          { method: 'POST' }
        );
        if (!ok) {
          pushToast({ type: 'bad', title: json.error ?? 'Could not cancel event' });
          return { ok: false, error: json.error };
        }
        applyBootstrap(json);
        broadcastRefresh();
        const refundedCount = json.refundedCount ?? 0;
        pushToast({
          type: 'warn',
          title: `${evt?.name ?? 'Event'} cancelled`,
          detail: `${refundedCount} ticket(s) refunded and buyers notified.`,
        });
        return { ok: true, data: { refundedCount } };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, getEventById, pushToast]
  );

  // Offline-capable check-in verification + queue
  const localOfflineVerifyCheckIn = useCallback(
    (rawCode: string, expectedEventId?: string): CheckInResult => {
      const uuid = extractTicketUuid(rawCode);
      const now = new Date().toISOString();
      const ticket = db.tickets.find((t) => t.uuid.toLowerCase() === uuid.toLowerCase());
      if (!ticket) {
        return {
          verdict: 'not_found',
          message: 'Offline check: no matching ticket UUID in cached gate roster.',
          timestamp: now,
        };
      }
      const event = db.events.find((e) => e.id === ticket.eventId);
      const order = db.orders.find((o) => o.id === ticket.orderId);
      if (expectedEventId && expectedEventId !== 'all' && ticket.eventId !== expectedEventId) {
        return {
          verdict: 'wrong_event',
          message: `Wrong event — pass belongs to "${event?.name ?? 'another event'}".`,
          ticket,
          event,
          order,
          timestamp: now,
        };
      }
      if (event?.status === 'cancelled') {
        return {
          verdict: 'event_cancelled',
          message: `Event cancelled — ${event.name} is no longer active.`,
          ticket,
          event,
          order,
          timestamp: now,
        };
      }
      if (ticket.status === 'refunded') {
        return {
          verdict: 'refunded',
          message: 'Ticket refunded — this pass is void.',
          ticket,
          event,
          order,
          timestamp: now,
        };
      }
      if (ticket.status === 'reserved' || order?.status === 'pending_payment') {
        return {
          verdict: 'not_paid',
          message: 'Not paid — payment has not been completed.',
          ticket,
          event,
          order,
          timestamp: now,
        };
      }
      if (ticket.status === 'used') {
        return {
          verdict: 'already_used',
          message: `Already used — scanned earlier at ${ticket.usedAt ?? 'unknown time'}.`,
          ticket,
          event,
          order,
          timestamp: now,
        };
      }

      const updatedTicket: Ticket = { ...ticket, status: 'used', usedAt: now };
      setDbState((prev) => {
        const next: VibelyDatabase = {
          ...prev,
          tickets: prev.tickets.map((t) => (t.uuid === ticket.uuid ? updatedTicket : t)),
        };
        writeOfflineCache(next);
        return next;
      });
      setOfflineQueue((prev) => {
        const nextQueue = [
          ...prev,
          { id: makeUuid(), rawCode, expectedEventId, queuedAt: now },
        ];
        writeOfflineQueue(nextQueue);
        return nextQueue;
      });

      return {
        verdict: 'admitted',
        message: 'Admitted offline — cached pass verified and queued for sync.',
        ticket: updatedTicket,
        event,
        order,
        timestamp: now,
      };
    },
    [db.events, db.orders, db.tickets]
  );

  const verifyCheckIn = useCallback(
    async (rawCode: string, expectedEventId?: string): Promise<CheckInResult> => {
      if (!navigator.onLine) {
        return localOfflineVerifyCheckIn(rawCode, expectedEventId);
      }
      try {
        const { ok, json } = await apiFetch<{ result?: CheckInResult }>('/api/check-in', {
          method: 'POST',
          body: JSON.stringify({ rawCode, expectedEventId }),
        });
        if (!ok || !json.result) {
          return {
            verdict: 'not_found',
            message: json.error ?? 'Could not verify ticket pass.',
            timestamp: new Date().toISOString(),
          };
        }
        if (json.db) {
          applyBootstrap(json);
          broadcastRefresh();
        }
        return json.result;
      } catch {
        return localOfflineVerifyCheckIn(rawCode, expectedEventId);
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, localOfflineVerifyCheckIn]
  );

  const syncOfflineCheckIns = useCallback(async (): Promise<number> => {
    const queue = readOfflineQueue();
    if (queue.length === 0 || !navigator.onLine) return 0;
    let synced = 0;
    const remaining: QueuedCheckIn[] = [];
    for (const item of queue) {
      try {
        const { ok, json } = await apiFetch<{ result?: CheckInResult }>('/api/check-in', {
          method: 'POST',
          body: JSON.stringify({
            rawCode: item.rawCode,
            expectedEventId: item.expectedEventId,
          }),
        });
        if (ok) {
          synced += 1;
          if (json.db) applyBootstrap(json);
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    setOfflineQueue(remaining);
    writeOfflineQueue(remaining);
    if (synced > 0) {
      broadcastRefresh();
      pushToast({
        type: 'ok',
        title: `Synced ${synced} offline check-in${synced === 1 ? '' : 's'}`,
        detail: 'Door logs are up to date with the server.',
      });
    }
    return synced;
  }, [apiFetch, applyBootstrap, broadcastRefresh, pushToast]);

  // Automatically flush queued offline check-ins whenever connectivity returns
  useEffect(() => {
    if (isOnline && offlineQueue.length > 0 && currentUser && currentUser.role !== 'customer') {
      void syncOfflineCheckIns();
    }
  }, [isOnline, offlineQueue.length, currentUser, syncOfflineCheckIns]);

  const undoCheckIn = useCallback(
    async (ticketUuid: string): Promise<ActionResult<Ticket>> => {
      try {
        const { ok, json } = await apiFetch<{ ticket?: Ticket }>(
          `/api/check-in/${encodeURIComponent(ticketUuid)}/undo`,
          { method: 'POST' }
        );
        if (!ok || !json.ticket) {
          return { ok: false, error: json.error ?? 'Could not revert check-in.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'warn',
          title: 'Check-in reverted',
          detail: `${json.ticket.seatLabel ?? 'GA'} pass returned to active status.`,
        });
        return { ok: true, data: json.ticket };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const provisionStaffUser = useCallback(
    async (
      name: string,
      email: string,
      role: UserRole,
      password: string
    ): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ managedUser?: User }>('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify({ name, email, role, password }),
        });
        if (!ok || !json.managedUser) {
          return { ok: false, error: json.error ?? 'Could not provision account.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Account provisioned',
          detail: `${json.managedUser.name} added as ${json.managedUser.role}.`,
        });
        return { ok: true, data: json.managedUser };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const updateUserRoleAndStatus = useCallback(
    async (
      userId: string,
      role: UserRole,
      status: UserStatus
    ): Promise<ActionResult<User>> => {
      try {
        const { ok, json } = await apiFetch<{ managedUser?: User }>(
          `/api/admin/users/${encodeURIComponent(userId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ role, status }),
          }
        );
        if (!ok || !json.managedUser) {
          return { ok: false, error: json.error ?? 'Could not update member permissions.' };
        }
        applyBootstrap(json);
        broadcastRefresh();
        pushToast({
          type: 'ok',
          title: 'Member permissions updated',
          detail: `${json.managedUser.name} · ${role} (${status})`,
        });
        return { ok: true, data: json.managedUser };
      } catch {
        return { ok: false, error: 'Network unavailable.' };
      }
    },
    [apiFetch, applyBootstrap, broadcastRefresh, pushToast]
  );

  const releaseExpiredHolds = useCallback(async (): Promise<
    ActionResult<{ releasedOrders: number }>
  > => {
    try {
      const { ok, json } = await apiFetch<{ releasedOrders?: number }>(
        '/api/admin/release-holds',
        { method: 'POST' }
      );
      if (!ok) {
        pushToast({ type: 'warn', title: json.error ?? 'No pending holds to release' });
        return { ok: false, error: json.error };
      }
      applyBootstrap(json);
      broadcastRefresh();
      const releasedOrders = json.releasedOrders ?? 0;
      pushToast({
        type: 'ok',
        title: `Released ${releasedOrders} checkout hold(s)`,
        detail: 'Held seats and inventory are now available.',
      });
      return { ok: true, data: { releasedOrders } };
    } catch {
      return { ok: false, error: 'Network unavailable.' };
    }
  }, [apiFetch, applyBootstrap, broadcastRefresh, pushToast]);

  const value: VibelyContextValue = {
    db,
    currentUser,
    bootstrapped,
    isOnline,
    pendingGateSyncCount: offlineQueue.length,
    paymentConfig,
    toasts,
    pushToast,
    dismissToast,
    signIn,
    signUp,
    signOut,
    switchDevRole,
    resetDemoData,
    updateProfile,
    getEventById,
    getEventSoldCount,
    getEventHeldCount,
    getEventAvailableCount,
    getEventSeats,
    getSeatPrice,
    findBestSeatsTogether,
    getOrderDetails,
    getTicketsForUser,
    activePendingOrders,
    getEventWaitlistCount,
    getEventRatingSummary,
    getAttendeePulse,
    isFollowingHost,
    toggleFollowHost,
    isEventSaved,
    savedEventIds,
    toggleSaveEvent,
    rateEvent,
    checkPromoCode,
    fetchPublicTicket,
    lookupCheckInGuests,
    reserveOrder,
    confirmPayment,
    failPayment,
    cancelOrder,
    expireReservation,
    refundTicket,
    assignTicketHolder,
    transferTicket,
    joinWaitlist,
    notifyEventWaitlist,
    resendOrderReceipt,
    createEvent,
    updateEvent,
    duplicateEvent,
    updateHostNote,
    cancelEventAndRefundAll,
    verifyCheckIn,
    undoCheckIn,
    syncOfflineCheckIns,
    provisionStaffUser,
    updateUserRoleAndStatus,
    releaseExpiredHolds,
  };

  return <VibelyContext.Provider value={value}>{children}</VibelyContext.Provider>;
};

export function useVibely(): VibelyContextValue {
  const ctx = useContext(VibelyContext);
  if (!ctx) throw new Error('useVibely must be used inside VibelyProvider');
  return ctx;
}
