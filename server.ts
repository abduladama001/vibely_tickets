import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AuditLog,
  CheckInResult,
  EventCategory,
  EventItem,
  EventPublicStats,
  Order,
  PaymentGatewayStatus,
  PaymentProvider,
  PromoCode,
  Seat,
  Ticket,
  TicketTier,
  User,
  UserRole,
  UserStatus,
  VibelyDatabase,
} from './src/types/vibely.ts';
import {
  extractCityFromVenue,
  extractTicketUuid,
  formatNaira,
  isValidEmail,
  makeUuid,
} from './src/lib/format.ts';
import {
  createSeedDatabase,
  generateSeatsForEvent,
  PRESET_POSTERS,
} from './src/lib/seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DB_FILE = path.resolve(__dirname, '.vibely-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_COOKIE = 'vibely_session';
const GUEST_ORDERS_COOKIE = 'vibely_guest_orders';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface PersistedEnvelope {
  version: number;
  updatedAt: string;
  data: VibelyDatabase;
}

interface AuthedRequest extends Request {
  authUser: User | null;
  authViaBearer: boolean;
  guestOrderIds: string[];
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedToken<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;
  try {
    const expected = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payload)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf-8');
    const b = Buffer.from(expected, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as T;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSecureCookie(res: Response, name: string, value: string, maxAgeMs = SESSION_TTL_MS): void {
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: maxAgeMs,
  });
}

function clearSecureCookie(res: Response, name: string): void {
  res.cookie(name, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: 0,
  });
}

function sanitizeUser(u: User): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    savedEventIds: Array.isArray(u.savedEventIds) ? u.savedEventIds : [],
    role: u.role,
    status: u.status ?? 'active',
    createdAt: u.createdAt,
  };
}

let memoryEnvelope: PersistedEnvelope | null = null;

function hydrateAndMigrateDb(raw: VibelyDatabase): { db: VibelyDatabase; changed: boolean } {
  let changed = false;
  const users: User[] = (Array.isArray(raw.users) ? raw.users : []).map((u) => {
    let passwordHash = u.passwordHash;
    // Upgrade legacy seed/demo hashes or missing hashes to salted scrypt
    if (!passwordHash || passwordHash === 'vb_efemuz') {
      passwordHash = hashPasswordScrypt('vibely2026');
      changed = true;
    }
    return {
      ...u,
      passwordHash,
      status: u.status ?? 'active',
      savedEventIds: Array.isArray(u.savedEventIds) ? u.savedEventIds : [],
    };
  });

  const db: VibelyDatabase = {
    ...raw,
    users,
    events: Array.isArray(raw.events) ? raw.events : [],
    seats: Array.isArray(raw.seats) ? raw.seats : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    tickets: Array.isArray(raw.tickets) ? raw.tickets : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
    waitlist: (Array.isArray(raw.waitlist) ? raw.waitlist : []).map((w) => ({
      ...w,
      status: w.status ?? 'waiting',
    })),
    followedHosts: Array.isArray(raw.followedHosts) ? raw.followedHosts : [],
    eventRatings:
      raw.eventRatings && typeof raw.eventRatings === 'object' ? raw.eventRatings : {},
    savedEventIds: Array.isArray(raw.savedEventIds) ? raw.savedEventIds : [],
    currentUserId: null,
  };

  return { db, changed };
}

function writeEnvelopeToDisk(envelope: PersistedEnvelope): void {
  memoryEnvelope = envelope;
  try {
    const tempPath = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(envelope), 'utf-8');
    fs.renameSync(tempPath, DB_FILE);
  } catch {
    // ignore read-only FS
  }
}

function ensureDatabase(): PersistedEnvelope {
  if (memoryEnvelope) return memoryEnvelope;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedEnvelope;
      if (parsed && typeof parsed.version === 'number' && parsed.data) {
        const { db, changed } = hydrateAndMigrateDb(parsed.data);
        const envelope: PersistedEnvelope = {
          version: changed ? parsed.version + 1 : parsed.version,
          updatedAt: changed ? new Date().toISOString() : parsed.updatedAt,
          data: db,
        };
        if (changed) {
          writeEnvelopeToDisk(envelope);
        } else {
          memoryEnvelope = envelope;
        }
        return envelope;
      }
    }
  } catch {
    // fall back to fresh seed
  }
  const seeded = createSeedDatabase();
  const { db } = hydrateAndMigrateDb(seeded);
  const envelope: PersistedEnvelope = {
    version: 1,
    updatedAt: new Date().toISOString(),
    data: db,
  };
  writeEnvelopeToDisk(envelope);
  return envelope;
}

function computeAvailableInDb(state: VibelyDatabase, eventId: string): number {
  const evt = state.events.find((e) => e.id === eventId);
  if (!evt || evt.status === 'cancelled') return 0;
  if (evt.rows && evt.seatsPerRow) {
    return state.seats.filter((s) => s.eventId === eventId && s.status === 'available').length;
  }
  const held = state.tickets.filter(
    (t) =>
      t.eventId === eventId &&
      (t.status === 'active' || t.status === 'used' || t.status === 'reserved')
  ).length;
  return Math.max(0, evt.capacity - held);
}

function applyWaitlistNotifications(
  state: VibelyDatabase,
  eventIds: string[],
  actorEmail = 'system@vibely.ng'
): { nextState: VibelyDatabase; notifiedCount: number } {
  const now = new Date().toISOString();
  const targetEventIds = new Set<string>();
  for (const eventId of eventIds) {
    if (computeAvailableInDb(state, eventId) > 0) {
      targetEventIds.add(eventId);
    }
  }
  if (targetEventIds.size === 0) {
    return { nextState: state, notifiedCount: 0 };
  }

  let notifiedCount = 0;
  const newLogs: AuditLog[] = [];
  const nextWaitlist = state.waitlist.map((entry) => {
    if (targetEventIds.has(entry.eventId) && (entry.status ?? 'waiting') === 'waiting') {
      notifiedCount += 1;
      return { ...entry, status: 'notified' as const, notifiedAt: now };
    }
    return entry;
  });

  if (notifiedCount === 0) {
    return { nextState: state, notifiedCount: 0 };
  }

  for (const evtId of targetEventIds) {
    const evt = state.events.find((e) => e.id === evtId);
    const countForEvt = state.waitlist.filter(
      (w) => w.eventId === evtId && (w.status ?? 'waiting') === 'waiting'
    ).length;
    if (countForEvt > 0) {
      newLogs.push({
        id: makeUuid(),
        action: 'WAITLIST_NOTIFIED',
        userId: null,
        userEmail: actorEmail,
        details: `Notified ${countForEvt} waitlisted guest(s) that spots reopened for ${evt?.name ?? evtId}.`,
        createdAt: now,
      });
    }
  }

  return {
    nextState: {
      ...state,
      waitlist: nextWaitlist,
      auditLogs: [...newLogs, ...state.auditLogs],
    },
    notifiedCount,
  };
}

function expireStaleReservationsInEnvelope(): PersistedEnvelope {
  const envelope = ensureDatabase();
  const prev = envelope.data;
  const now = Date.now();
  const expiredOrders = prev.orders.filter(
    (o) =>
      o.status === 'pending_payment' &&
      o.expiresAt &&
      new Date(o.expiresAt).getTime() <= now
  );
  if (expiredOrders.length === 0) return envelope;

  const expiredSet = new Set(expiredOrders.map((o) => o.id));
  const affectedEventIds = Array.from(new Set(expiredOrders.map((o) => o.eventId)));
  const releasedSeatIds = new Set(
    prev.tickets
      .filter((t) => expiredSet.has(t.orderId) && t.seatId)
      .map((t) => t.seatId as string)
  );
  const updated: VibelyDatabase = {
    ...prev,
    orders: prev.orders.map((o) =>
      expiredSet.has(o.id) ? { ...o, status: 'cancelled' } : o
    ),
    tickets: prev.tickets.filter((t) => !expiredSet.has(t.orderId)),
    seats: prev.seats.map((s) =>
      releasedSeatIds.has(s.id) ? { ...s, status: 'available' } : s
    ),
    auditLogs: [
      ...expiredOrders.map((o) => ({
        id: makeUuid(),
        action: 'RESERVATION_EXPIRED',
        userId: null,
        userEmail: 'system@vibely.ng',
        details: `Held reservation ${o.orderNumber} expired after 10 minutes; seats released.`,
        createdAt: new Date(now).toISOString(),
      })),
      ...prev.auditLogs,
    ],
  };
  const finalDb = applyWaitlistNotifications(updated, affectedEventIds).nextState;
  const nextEnv: PersistedEnvelope = {
    version: envelope.version + 1,
    updatedAt: new Date(now).toISOString(),
    data: finalDb,
  };
  writeEnvelopeToDisk(nextEnv);
  return nextEnv;
}

function mutateDb(updater: (prev: VibelyDatabase) => VibelyDatabase): PersistedEnvelope {
  const current = expireStaleReservationsInEnvelope();
  const nextData = updater(current.data);
  if (nextData === current.data) return current;
  const nextEnv: PersistedEnvelope = {
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
    data: nextData,
  };
  writeEnvelopeToDisk(nextEnv);
  return nextEnv;
}

function getSeatPriceServer(event: EventItem, seat: Seat): { price: number; tierName?: string } {
  if (event.tiers && event.tiers.length > 0) {
    const matched = event.tiers.find(
      (t) => t.rowRange && seat.rowIndex >= t.rowRange[0] && seat.rowIndex <= t.rowRange[1]
    );
    if (matched) return { price: matched.price, tierName: matched.name };
  }
  return { price: event.price, tierName: undefined };
}

function computeEventStats(db: VibelyDatabase): Record<string, EventPublicStats> {
  const stats: Record<string, EventPublicStats> = {};
  for (const evt of db.events) {
    const evtTickets = db.tickets.filter((t) => t.eventId === evt.id);
    const soldCount = evtTickets.filter(
      (t) => t.status === 'active' || t.status === 'used'
    ).length;
    const heldCount = evtTickets.filter(
      (t) => t.status === 'active' || t.status === 'used' || t.status === 'reserved'
    ).length;
    const seen = new Set<string>();
    const pulseNames: string[] = [];
    for (const t of evtTickets) {
      if (t.status !== 'active' && t.status !== 'used') continue;
      const ord = db.orders.find((o) => o.id === t.orderId);
      const rawName = (t.holderName || ord?.buyerName || '').trim();
      if (!rawName) continue;
      const parts = rawName.split(/\s+/);
      const shortName =
        parts.length > 1 ? `${parts[0]} ${parts[1][0].toUpperCase()}.` : parts[0];
      if (!seen.has(shortName)) {
        seen.add(shortName);
        pulseNames.push(shortName);
      }
    }
    stats[evt.id] = {
      soldCount,
      heldCount,
      pulseCount: soldCount,
      pulseNames: pulseNames.slice(0, 8),
    };
  }
  return stats;
}

function getPaymentGatewayStatus(): PaymentGatewayStatus {
  return {
    paystackLive: Boolean(process.env.PAYSTACK_SECRET_KEY?.trim()),
    flutterwaveLive: Boolean(process.env.FLUTTERWAVE_SECRET_KEY?.trim()),
  };
}

function buildScopedDatabase(
  db: VibelyDatabase,
  user: User | null,
  guestOrderIds: string[]
): VibelyDatabase {
  const role = user?.role;
  const isAdmin = role === 'administrator';
  const isOrganizer = role === 'organizer';
  const isInspector = role === 'inspector';
  const isPrivileged = isAdmin || isOrganizer;
  const guestSet = new Set(guestOrderIds);
  const userEmail = user?.email.toLowerCase() ?? '';

  const users = isAdmin
    ? db.users.map(sanitizeUser)
    : user
    ? [sanitizeUser(user)]
    : [];

  const events = isPrivileged
    ? db.events
    : db.events.map((e) => ({
        ...e,
        promoCodes: undefined,
      }));

  let orders: Order[];
  let tickets: Ticket[];
  let payments = db.payments;
  let waitlist = db.waitlist;
  let auditLogs = db.auditLogs;

  if (isPrivileged) {
    orders = db.orders;
    tickets = db.tickets;
  } else if (isInspector) {
    orders = db.orders;
    tickets = db.tickets;
    payments = [];
    waitlist = [];
    auditLogs = db.auditLogs.filter(
      (a) => a.action === 'CHECK_IN_ADMITTED' || a.action === 'CHECK_IN_UNDONE'
    );
  } else {
    const ownedOrders = db.orders.filter(
      (o) =>
        (user &&
          (o.userId === user.id || o.buyerEmail.toLowerCase() === userEmail)) ||
        guestSet.has(o.id)
    );
    const ownedOrderIds = new Set(ownedOrders.map((o) => o.id));
    tickets = db.tickets.filter(
      (t) =>
        ownedOrderIds.has(t.orderId) ||
        (user && t.holderEmail?.toLowerCase() === userEmail)
    );
    const extraOrderIds = new Set(tickets.map((t) => t.orderId));
    orders = db.orders.filter(
      (o) => ownedOrderIds.has(o.id) || extraOrderIds.has(o.id)
    );
    const visibleOrderIds = new Set(orders.map((o) => o.id));
    payments = db.payments.filter((p) => visibleOrderIds.has(p.orderId));
    waitlist = user
      ? db.waitlist.filter((w) => w.email.toLowerCase() === userEmail)
      : [];
    auditLogs = [];
  }

  return {
    users,
    events,
    seats: db.seats,
    orders,
    tickets,
    payments,
    auditLogs,
    waitlist,
    followedHosts: db.followedHosts,
    eventRatings: db.eventRatings,
    savedEventIds: user?.savedEventIds ?? [],
    eventStats: computeEventStats(db),
    currentUserId: user?.id ?? null,
  };
}

function buildBootstrapResponse(
  envelope: PersistedEnvelope,
  user: User | null,
  guestOrderIds: string[]
) {
  return {
    version: envelope.version,
    updatedAt: envelope.updatedAt,
    user: user ? sanitizeUser(user) : null,
    db: buildScopedDatabase(envelope.data, user, guestOrderIds),
    paymentConfig: getPaymentGatewayStatus(),
  };
}

function recordGuestOrderCookie(res: Response, currentIds: string[], orderId: string): string[] {
  const next = Array.from(new Set([orderId, ...currentIds])).slice(0, 20);
  const signed = signPayload({ ids: next, exp: Date.now() + SESSION_TTL_MS });
  setSecureCookie(res, GUEST_ORDERS_COOKIE, signed);
  return next;
}

async function verifyExternalGatewayTransaction(
  provider: PaymentProvider,
  reference: string,
  expectedAmountNgn: number
): Promise<{ ok: boolean; error?: string }> {
  if (provider === 'paystack') {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret) return { ok: true };
    const safeRef = encodeURIComponent(reference.trim());
    const resp = await fetch(`https://api.paystack.co/transaction/verify/${safeRef}`, {
      headers: { Authorization: `Bearer ${secret}` },
    });
    const body = (await resp.json()) as {
      status?: boolean;
      data?: { status?: string; amount?: number; currency?: string };
      message?: string;
    };
    if (!resp.ok || !body.status || body.data?.status !== 'success') {
      return { ok: false, error: body.message ?? 'Paystack verification failed.' };
    }
    const paidNgn = Math.round((body.data.amount ?? 0) / 100);
    if (body.data.currency !== 'NGN' || paidNgn < expectedAmountNgn) {
      return { ok: false, error: 'Verified payment amount does not match order total.' };
    }
    return { ok: true };
  }
  if (provider === 'flutterwave') {
    const secret = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
    if (!secret) return { ok: true };
    const safeRef = encodeURIComponent(reference.trim());
    const resp = await fetch(
      `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${safeRef}`,
      { headers: { Authorization: `Bearer ${secret}` } }
    );
    const body = (await resp.json()) as {
      status?: string;
      data?: { status?: string; amount?: number; currency?: string };
      message?: string;
    };
    if (!resp.ok || body.status !== 'success' || body.data?.status !== 'successful') {
      return { ok: false, error: body.message ?? 'Flutterwave verification failed.' };
    }
    if (body.data.currency !== 'NGN' || (body.data.amount ?? 0) < expectedAmountNgn) {
      return { ok: false, error: 'Verified payment amount does not match order total.' };
    }
    return { ok: true };
  }
  return { ok: true };
}

async function startServer() {
  ensureDatabase();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  // Auth & Guest context extraction middleware
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const areq = req as unknown as AuthedRequest;
    const cookies = parseCookies(req.headers.cookie);
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';

    const rawToken = bearer || cookies[SESSION_COOKIE] || '';
    areq.authViaBearer = Boolean(bearer);
    areq.authUser = null;

    const envelope = ensureDatabase();
    if (rawToken) {
      const parsed = verifySignedToken<{ uid?: string; exp?: number }>(rawToken);
      if (parsed?.uid && typeof parsed.exp === 'number' && parsed.exp > Date.now()) {
        const found = envelope.data.users.find(
          (u) => u.id === parsed.uid && u.status !== 'disabled'
        );
        if (found) areq.authUser = found;
      }
    }

    const guestParsed = verifySignedToken<{ ids?: string[]; exp?: number }>(
      cookies[GUEST_ORDERS_COOKIE]
    );
    areq.guestOrderIds =
      guestParsed && Array.isArray(guestParsed.ids) ? guestParsed.ids : [];

    next();
  });

  // CSRF check for cookie-authenticated mutations
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      next();
      return;
    }
    const areq = req as unknown as AuthedRequest;
    if (areq.authViaBearer) {
      next();
      return;
    }
    const hasCustomHeader = req.headers['x-requested-with'] === 'VibelyApp';
    const originHeader = req.headers.origin;
    const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
    let originMatches = false;
    if (typeof originHeader === 'string' && typeof forwardedHost === 'string') {
      try {
        const originHost = new URL(originHeader).host;
        originMatches = originHost === forwardedHost.split(',')[0].trim();
      } catch {
        originMatches = false;
      }
    }
    if (!hasCustomHeader && !originMatches) {
      res.status(403).json({ ok: false, error: 'Cross-site request blocked.' });
      return;
    }
    next();
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const areq = req as unknown as AuthedRequest;
    if (!areq.authUser) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    next();
  };

  const requireRole =
    (...roles: UserRole[]) =>
    (req: Request, res: Response, next: NextFunction) => {
      const areq = req as unknown as AuthedRequest;
      if (!areq.authUser) {
        res.status(401).json({ ok: false, error: 'Authentication required.' });
        return;
      }
      if (!roles.includes(areq.authUser.role)) {
        res.status(403).json({
          ok: false,
          error: `Role (${areq.authUser.role}) is not permitted to perform this action.`,
        });
        return;
      }
      next();
    };

  const canAccessOrder = (areq: AuthedRequest, order: Order): boolean => {
    const u = areq.authUser;
    if (u && (u.role === 'administrator' || u.role === 'organizer')) return true;
    if (u && (order.userId === u.id || order.buyerEmail.toLowerCase() === u.email.toLowerCase())) {
      return true;
    }
    return areq.guestOrderIds.includes(order.id);
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'vibely',
      paymentConfig: getPaymentGatewayStatus(),
    });
  });

  app.get('/sitemap.xml', (req, res) => {
    const env = ensureDatabase();
    const configuredUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('host');
    const base = configuredUrl || (host ? `${proto}://${host}` : '');
    const escapeXml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const urls = [
      `${base}/`,
      `${base}/demo`,
      `${base}/explore`,
      `${base}/roles`,
      ...env.data.events
        .filter((e) => e.status === 'active')
        .map((e) => `${base}/events/${encodeURIComponent(e.id)}`),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${escapeXml(u)}</loc></url>`)
      .join('\n')}\n</urlset>\n`;

    res.type('application/xml').send(xml);
  });

  app.get('/api/bootstrap', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const envelope = expireStaleReservationsInEnvelope();
    res.json({
      ok: true,
      ...buildBootstrapResponse(envelope, areq.authUser, areq.guestOrderIds),
    });
  });

  // Public single-ticket verification view (no buyer email/phone leaked)
  app.get('/api/tickets/:uuid', (req, res) => {
    const envelope = expireStaleReservationsInEnvelope();
    const uuid = String(req.params.uuid || '').trim();
    const ticket = envelope.data.tickets.find(
      (t) => t.uuid.toLowerCase() === uuid.toLowerCase()
    );
    if (!ticket) {
      res.status(404).json({ ok: false, error: 'Ticket pass not found.' });
      return;
    }
    const event = envelope.data.events.find((e) => e.id === ticket.eventId);
    const order = envelope.data.orders.find((o) => o.id === ticket.orderId);
    if (!event) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    res.json({
      ok: true,
      ticket: {
        uuid: ticket.uuid,
        eventId: ticket.eventId,
        orderId: ticket.orderId,
        seatLabel: ticket.seatLabel,
        seatId: ticket.seatId,
        tierName: ticket.tierName,
        holderName: ticket.holderName || order?.buyerName,
        transferNote: ticket.transferNote,
        pricePaid: ticket.pricePaid,
        status: ticket.status,
        usedAt: ticket.usedAt,
        createdAt: ticket.createdAt,
      },
      event: { ...event, promoCodes: undefined },
      orderNumber: order?.orderNumber ?? 'Direct',
    });
  });

  // AUTH ROUTES
  app.post('/api/auth/login', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as { email?: string; password?: string } | undefined;
    const normalized = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');
    if (!isValidEmail(normalized)) {
      res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
      return;
    }
    if (!password.trim()) {
      res.status(400).json({ ok: false, error: 'Enter your password.' });
      return;
    }

    const envelope = ensureDatabase();
    const user = envelope.data.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      res.status(401).json({ ok: false, error: 'No account found with that email.' });
      return;
    }
    if (user.status === 'disabled') {
      res
        .status(403)
        .json({ ok: false, error: 'This account has been disabled by an administrator.' });
      return;
    }
    if (!verifyPasswordScrypt(password, user.passwordHash)) {
      res.status(401).json({ ok: false, error: 'Incorrect password.' });
      return;
    }

    const updatedEnv = mutateDb((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: makeUuid(),
          action: 'USER_LOGIN',
          userId: user.id,
          userEmail: user.email,
          details: `${user.email} signed in (${user.role})`,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));

    const token = signPayload({
      uid: user.id,
      role: user.role,
      iat: Date.now(),
      exp: Date.now() + SESSION_TTL_MS,
    });
    setSecureCookie(res, SESSION_COOKIE, token);
    res.json({
      ok: true,
      token,
      ...buildBootstrapResponse(updatedEnv, user, areq.guestOrderIds),
    });
  });

  app.post('/api/auth/signup', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as
      | { name?: string; email?: string; password?: string; confirmPassword?: string }
      | undefined;
    const cleanEmail = String(body?.email ?? '').trim().toLowerCase();
    const cleanName = String(body?.name ?? '').trim() || cleanEmail.split('@')[0];
    const password = String(body?.password ?? '');
    const confirmPassword = String(body?.confirmPassword ?? '');

    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: 'Password must be at least 6 characters.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ ok: false, error: 'Passwords do not match.' });
      return;
    }

    const envelope = ensureDatabase();
    if (envelope.data.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
      return;
    }

    const newUser: User = {
      id: `user-${makeUuid().slice(0, 8)}`,
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPasswordScrypt(password),
      savedEventIds: [],
      role: 'customer',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'USER_REGISTERED',
          userId: newUser.id,
          userEmail: newUser.email,
          details: `New customer account created for ${newUser.email}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));

    const token = signPayload({
      uid: newUser.id,
      role: newUser.role,
      iat: Date.now(),
      exp: Date.now() + SESSION_TTL_MS,
    });
    setSecureCookie(res, SESSION_COOKIE, token);
    res.json({
      ok: true,
      token,
      ...buildBootstrapResponse(nextEnv, newUser, areq.guestOrderIds),
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    clearSecureCookie(res, SESSION_COOKIE);
    const env = expireStaleReservationsInEnvelope();
    res.json({
      ok: true,
      ...buildBootstrapResponse(env, null, areq.guestOrderIds),
    });
  });

  app.post('/api/auth/demo-role', (req, res) => {
    if (process.env.DISABLE_DEMO_ROLE_SWITCH === 'true') {
      res.status(403).json({ ok: false, error: 'Demo role switching is disabled.' });
      return;
    }
    const areq = req as unknown as AuthedRequest;
    const role = (req.body as { role?: UserRole } | undefined)?.role;
    if (!role || !['customer', 'organizer', 'inspector', 'administrator'].includes(role)) {
      res.status(400).json({ ok: false, error: 'Invalid role.' });
      return;
    }
    const envelope = expireStaleReservationsInEnvelope();
    const target = envelope.data.users.find((u) => u.role === role && u.status !== 'disabled');
    if (!target) {
      res.status(404).json({
        ok: false,
        error: `No active ${role} account found. Enable or provision one in Team & roles.`,
      });
      return;
    }

    const token = signPayload({
      uid: target.id,
      role: target.role,
      iat: Date.now(),
      exp: Date.now() + SESSION_TTL_MS,
    });
    setSecureCookie(res, SESSION_COOKIE, token);
    res.json({
      ok: true,
      token,
      ...buildBootstrapResponse(envelope, target, areq.guestOrderIds),
    });
  });

  app.post('/api/auth/reset-demo', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const seeded = createSeedDatabase();
    const { db } = hydrateAndMigrateDb(seeded);
    const current = ensureDatabase();
    const nextEnv: PersistedEnvelope = {
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
      data: db,
    };
    writeEnvelopeToDisk(nextEnv);
    clearSecureCookie(res, GUEST_ORDERS_COOKIE);

    const matchedCurrent = areq.authUser
      ? db.users.find((u) => u.id === areq.authUser!.id && u.status !== 'disabled') ?? null
      : null;

    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, matchedCurrent, []),
    });
  });

  app.patch('/api/me/profile', requireAuth, (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as { name?: string; phone?: string } | undefined;
    const nextName = body?.name !== undefined ? body.name.trim() : areq.authUser!.name;
    const nextPhone = body?.phone !== undefined ? body.phone.trim() || undefined : areq.authUser!.phone;
    if (!nextName) {
      res.status(400).json({ ok: false, error: 'Name cannot be blank.' });
      return;
    }

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === areq.authUser!.id ? { ...u, name: nextName, phone: nextPhone } : u
      ),
    }));
    const updatedUser = nextEnv.data.users.find((u) => u.id === areq.authUser!.id) ?? areq.authUser!;
    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, updatedUser, areq.guestOrderIds),
    });
  });

  // Saved events, host follow, rating, waitlist, promo check
  app.post('/api/events/:id/save', requireAuth, (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const env = ensureDatabase();
    if (!env.data.events.some((e) => e.id === eventId)) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    const existingSaved = areq.authUser!.savedEventIds ?? [];
    const saved = existingSaved.includes(eventId);
    const nextSaved = saved
      ? existingSaved.filter((id) => id !== eventId)
      : [...existingSaved, eventId];

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === areq.authUser!.id ? { ...u, savedEventIds: nextSaved } : u
      ),
    }));
    const updatedUser = nextEnv.data.users.find((u) => u.id === areq.authUser!.id) ?? areq.authUser!;
    res.json({
      ok: true,
      saved: !saved,
      ...buildBootstrapResponse(nextEnv, updatedUser, areq.guestOrderIds),
    });
  });

  app.post('/api/hosts/:id/follow', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const hostId = req.params.id;
    const nextEnv = mutateDb((prev) => {
      const exists = prev.followedHosts.includes(hostId);
      return {
        ...prev,
        followedHosts: exists
          ? prev.followedHosts.filter((id) => id !== hostId)
          : [...prev.followedHosts, hostId],
      };
    });
    res.json({
      ok: true,
      following: nextEnv.data.followedHosts.includes(hostId),
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/events/:id/rate', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const ratingRaw = Number((req.body as { rating?: number } | undefined)?.rating);
    if (!Number.isFinite(ratingRaw)) {
      res.status(400).json({ ok: false, error: 'Invalid rating.' });
      return;
    }
    const clamped = Math.min(5, Math.max(1, Math.round(ratingRaw)));
    const nextEnv = mutateDb((prev) => ({
      ...prev,
      eventRatings: {
        ...prev.eventRatings,
        [eventId]: clamped,
      },
    }));
    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/events/:id/promo-check', (req, res) => {
    const eventId = req.params.id;
    const code = String((req.body as { code?: string } | undefined)?.code ?? '')
      .trim()
      .toUpperCase();
    if (!code) {
      res.status(400).json({ ok: false, error: 'Enter a promo code.' });
      return;
    }
    const env = ensureDatabase();
    const evt = env.data.events.find((e) => e.id === eventId);
    if (!evt) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    const matched = evt.promoCodes?.find((p) => p.code.toUpperCase() === code);
    if (!matched) {
      res.status(404).json({ ok: false, error: 'Invalid promo code for this event.' });
      return;
    }
    res.json({ ok: true, promo: matched });
  });

  app.post('/api/events/:id/waitlist', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const body = req.body as { name?: string; email?: string } | undefined;
    const cleanName = String(body?.name ?? '').trim();
    const cleanEmail = String(body?.email ?? '').trim().toLowerCase();

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Enter your name.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
      return;
    }

    const env = ensureDatabase();
    const evt = env.data.events.find((e) => e.id === eventId);
    if (!evt) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    if (
      env.data.waitlist.some(
        (w) =>
          w.eventId === eventId &&
          w.email.toLowerCase() === cleanEmail &&
          (w.status ?? 'waiting') === 'waiting'
      )
    ) {
      res.status(409).json({ ok: false, error: 'You are already on the waitlist for this event.' });
      return;
    }

    const now = new Date().toISOString();
    const nextEnv = mutateDb((prev) => ({
      ...prev,
      waitlist: [
        {
          id: makeUuid(),
          eventId,
          name: cleanName,
          email: cleanEmail,
          status: 'waiting',
          createdAt: now,
        },
        ...prev.waitlist,
      ],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'WAITLIST_JOINED',
          userId: areq.authUser?.id ?? null,
          userEmail: cleanEmail,
          details: `${cleanName} joined waitlist for ${evt.name}`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  // CHECKOUT & ORDERS (Authoritative server pricing & seat locking)
  app.post('/api/orders', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as
      | {
          eventId?: string;
          buyerName?: string;
          buyerEmail?: string;
          buyerPhone?: string;
          quantity?: number;
          seatIds?: string[];
          tierId?: string;
          promoCode?: string;
          attendees?: Array<{ name: string; email: string }>;
        }
      | undefined;

    const env = expireStaleReservationsInEnvelope();
    const db = env.data;
    const evt = db.events.find((e) => e.id === body?.eventId);
    if (!evt) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    if (evt.status === 'cancelled') {
      res.status(400).json({ ok: false, error: 'This event has been cancelled.' });
      return;
    }

    const buyerName = String(body?.buyerName ?? '').trim();
    const buyerEmail = String(body?.buyerEmail ?? '').trim().toLowerCase();
    const buyerPhone = body?.buyerPhone?.trim() || undefined;
    if (!buyerName) {
      res.status(400).json({ ok: false, error: 'Your name is required.' });
      return;
    }
    if (!isValidEmail(buyerEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
      return;
    }

    if (body?.attendees) {
      for (let i = 0; i < body.attendees.length; i += 1) {
        const attEmail = body.attendees[i]?.email?.trim();
        if (attEmail && !isValidEmail(attEmail)) {
          res.status(400).json({
            ok: false,
            error: `Guest #${i + 1} email address is not valid.`,
          });
          return;
        }
      }
    }

    const isSeated = Boolean(evt.rows && evt.seatsPerRow);
    const selectedSeatIds = Array.isArray(body?.seatIds) ? body!.seatIds : [];
    const qty = isSeated ? selectedSeatIds.length : Number(body?.quantity ?? 1);

    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      res.status(400).json({ ok: false, error: 'You can book between 1 and 20 tickets per order.' });
      return;
    }

    if (isSeated) {
      const chosenSeats = db.seats.filter(
        (s) => s.eventId === evt.id && selectedSeatIds.includes(s.id)
      );
      if (chosenSeats.length !== qty || chosenSeats.some((s) => s.status !== 'available')) {
        res.status(409).json({ ok: false, error: 'One or more chosen seats are no longer available.' });
        return;
      }
    } else {
      const available = computeAvailableInDb(db, evt.id);
      if (qty > available) {
        res.status(409).json({
          ok: false,
          error: available === 0 ? 'This event is sold out.' : `Only ${available} tickets remaining.`,
        });
        return;
      }
    }

    const selectedGaTier =
      !isSeated && evt.tiers && evt.tiers.length > 0
        ? evt.tiers.find((t) => t.id === body?.tierId) ?? evt.tiers[0]
        : undefined;

    const rawUnitPrices: { seat?: Seat; price: number; tierName?: string }[] = isSeated
      ? selectedSeatIds.map((seatId) => {
          const seat = db.seats.find((s) => s.id === seatId)!;
          const info = getSeatPriceServer(evt, seat);
          return { seat, price: info.price, tierName: info.tierName };
        })
      : Array.from({ length: qty }, () => ({
          price: selectedGaTier ? selectedGaTier.price : evt.price,
          tierName: selectedGaTier?.name,
        }));

    const subtotal = rawUnitPrices.reduce((s, x) => s + x.price, 0);

    let discountAmount = 0;
    let appliedPromo: string | undefined;
    if (body?.promoCode && body.promoCode.trim() && evt.promoCodes) {
      const normalizedPromo = body.promoCode.trim().toUpperCase();
      const promo = evt.promoCodes.find((p) => p.code.toUpperCase() === normalizedPromo);
      if (promo && subtotal > 0) {
        appliedPromo = promo.code;
        discountAmount =
          promo.type === 'percent'
            ? Math.min(subtotal, Math.round((subtotal * promo.value) / 100))
            : Math.min(subtotal, promo.value);
      }
    }

    let remainingDiscount = discountAmount;
    const discountedPrices = rawUnitPrices.map((item, idx) => {
      if (discountAmount === 0 || subtotal === 0) return item.price;
      if (idx === rawUnitPrices.length - 1) {
        return Math.max(0, item.price - remainingDiscount);
      }
      const share = Math.min(item.price, Math.round((item.price / subtotal) * discountAmount));
      remainingDiscount -= share;
      return Math.max(0, item.price - share);
    });

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    const orderId = `ord-${makeUuid().slice(0, 8)}`;
    const orderNumber = `VB-${Math.floor(100000 + Math.random() * 899999)}`;

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      buyerName,
      buyerEmail,
      buyerPhone,
      userId: areq.authUser?.id ?? null,
      eventId: evt.id,
      status: 'pending_payment',
      promoCode: appliedPromo,
      discountAmount,
      expiresAt,
      createdAt: nowIso,
    };

    const newTickets: Ticket[] = rawUnitPrices.map((item, idx) => {
      const att = body?.attendees?.[idx];
      const holderName = att?.name?.trim() || undefined;
      const holderEmailRaw = att?.email?.trim().toLowerCase();
      const holderEmail =
        holderEmailRaw && isValidEmail(holderEmailRaw) ? holderEmailRaw : undefined;
      return {
        uuid: makeUuid(),
        eventId: evt.id,
        orderId,
        seatLabel: item.seat ? item.seat.label : null,
        seatId: item.seat ? item.seat.id : null,
        tierName: item.tierName,
        holderName,
        holderEmail,
        pricePaid: discountedPrices[idx],
        status: 'reserved',
        usedAt: null,
        createdAt: nowIso,
      };
    });

    const seatIdSet = new Set(selectedSeatIds);
    const finalAmount = newTickets.reduce((s, t) => s + t.pricePaid, 0);

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users:
        areq.authUser && buyerPhone && !areq.authUser.phone
          ? prev.users.map((u) =>
              u.id === areq.authUser!.id ? { ...u, phone: buyerPhone } : u
            )
          : prev.users,
      orders: [newOrder, ...prev.orders],
      tickets: [...newTickets, ...prev.tickets],
      seats: isSeated
        ? prev.seats.map((s) => (seatIdSet.has(s.id) ? { ...s, status: 'reserved' } : s))
        : prev.seats,
      payments: [
        {
          id: `pay-${makeUuid().slice(0, 8)}`,
          orderId,
          provider: 'test',
          reference: `RES-${orderNumber}`,
          amount: finalAmount,
          status: 'pending',
          createdAt: nowIso,
        },
        ...prev.payments,
      ],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'ORDER_RESERVED',
          userId: areq.authUser?.id ?? null,
          userEmail: buyerEmail,
          details: `Reserved ${qty} ticket(s) for ${evt.name} (${orderNumber})${
            appliedPromo ? ` · Promo ${appliedPromo}` : ''
          }`,
          createdAt: nowIso,
        },
        ...prev.auditLogs,
      ],
    }));

    const nextGuestIds = recordGuestOrderCookie(res, areq.guestOrderIds, orderId);
    const currentUserUpdated = areq.authUser
      ? nextEnv.data.users.find((u) => u.id === areq.authUser!.id) ?? areq.authUser
      : null;

    res.json({
      ok: true,
      order: newOrder,
      ...buildBootstrapResponse(nextEnv, currentUserUpdated, nextGuestIds),
    });
  });

  app.post('/api/orders/:id/pay', async (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const orderId = req.params.id;
    const body = req.body as
      | { provider?: PaymentProvider; channel?: string; externalReference?: string }
      | undefined;
    const provider: PaymentProvider = body?.provider ?? 'paystack';
    const channel = body?.channel;

    const env = expireStaleReservationsInEnvelope();
    const order = env.data.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (!canAccessOrder(areq, order)) {
      res.status(403).json({ ok: false, error: 'You do not have access to this order.' });
      return;
    }
    if (order.status !== 'pending_payment') {
      res.status(409).json({ ok: false, error: 'Order is no longer awaiting payment.' });
      return;
    }
    const evt = env.data.events.find((e) => e.id === order.eventId);
    if (evt?.status === 'cancelled') {
      res.status(400).json({ ok: false, error: 'Cannot complete payment for a cancelled event.' });
      return;
    }

    const orderTickets = env.data.tickets.filter((t) => t.orderId === orderId);
    const amount = orderTickets.reduce((s, t) => s + t.pricePaid, 0);

    // Optional live gateway verification when secret key + externalReference are provided
    if (amount > 0 && body?.externalReference && provider !== 'test') {
      try {
        const verified = await verifyExternalGatewayTransaction(
          provider,
          body.externalReference,
          amount
        );
        if (!verified.ok) {
          res.status(402).json({ ok: false, error: verified.error });
          return;
        }
      } catch {
        res.status(502).json({
          ok: false,
          error: 'Could not reach payment provider to verify transaction.',
        });
        return;
      }
    }

    const seatIdSet = new Set(orderTickets.map((t) => t.seatId).filter(Boolean) as string[]);
    const now = new Date().toISOString();
    const refPrefix =
      provider === 'paystack'
        ? 'PSK'
        : provider === 'flutterwave'
        ? 'FLW'
        : provider === 'stripe'
        ? 'STR'
        : 'TST';

    const updatedOrder: Order = { ...order, status: 'completed', expiresAt: undefined };
    const nextEnv = mutateDb((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
      tickets: prev.tickets.map((t) => (t.orderId === orderId ? { ...t, status: 'active' } : t)),
      seats: prev.seats.map((s) => (seatIdSet.has(s.id) ? { ...s, status: 'booked' } : s)),
      payments: [
        {
          id: `pay-${makeUuid().slice(0, 8)}`,
          orderId,
          provider,
          channel,
          reference:
            body?.externalReference?.trim() ||
            `${refPrefix}-${Math.floor(100000 + Math.random() * 899999)}`,
          amount,
          status: 'succeeded',
          createdAt: now,
        },
        ...prev.payments.filter((p) => !(p.orderId === orderId && p.status === 'pending')),
      ],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'PURCHASE_COMPLETED',
          userId: areq.authUser?.id ?? order.userId,
          userEmail: order.buyerEmail,
          details: `Order ${order.orderNumber} paid (${formatNaira(amount)} via ${provider}${
            channel ? ` · ${channel}` : ''
          }) — receipt sent to ${order.buyerEmail}`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      order: updatedOrder,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/orders/:id/fail', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const orderId = req.params.id;
    const provider: PaymentProvider =
      (req.body as { provider?: PaymentProvider } | undefined)?.provider ?? 'test';

    const env = expireStaleReservationsInEnvelope();
    const order = env.data.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (!canAccessOrder(areq, order)) {
      res.status(403).json({ ok: false, error: 'You do not have access to this order.' });
      return;
    }
    if (order.status !== 'pending_payment') {
      res.status(409).json({ ok: false, error: 'Order is no longer awaiting payment.' });
      return;
    }

    const orderTickets = env.data.tickets.filter((t) => t.orderId === orderId);
    const seatIdSet = new Set(orderTickets.map((t) => t.seatId).filter(Boolean) as string[]);
    const amount = orderTickets.reduce((s, t) => s + t.pricePaid, 0);
    const now = new Date().toISOString();
    const updatedOrder: Order = { ...order, status: 'cancelled' };

    const nextEnv = mutateDb((prev) => {
      const nextDb: VibelyDatabase = {
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
        tickets: prev.tickets.filter((t) => t.orderId !== orderId),
        seats: prev.seats.map((s) => (seatIdSet.has(s.id) ? { ...s, status: 'available' } : s)),
        payments: [
          {
            id: `pay-${makeUuid().slice(0, 8)}`,
            orderId,
            provider,
            reference: `FAIL-${Math.floor(100000 + Math.random() * 899999)}`,
            amount,
            status: 'failed',
            createdAt: now,
          },
          ...prev.payments.filter((p) => !(p.orderId === orderId && p.status === 'pending')),
        ],
        auditLogs: [
          {
            id: makeUuid(),
            action: 'PAYMENT_FAILED',
            userId: areq.authUser?.id ?? order.userId,
            userEmail: order.buyerEmail,
            details: `Payment failed for ${order.orderNumber}; held seats released back to available.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      };
      return applyWaitlistNotifications(nextDb, [order.eventId], order.buyerEmail).nextState;
    });

    res.json({
      ok: true,
      order: updatedOrder,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/orders/:id/cancel', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const orderId = req.params.id;
    const env = expireStaleReservationsInEnvelope();
    const order = env.data.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (!canAccessOrder(areq, order)) {
      res.status(403).json({ ok: false, error: 'You do not have access to this order.' });
      return;
    }
    if (order.status !== 'pending_payment') {
      res.status(409).json({ ok: false, error: 'Only unpaid pending orders can be cancelled.' });
      return;
    }

    const orderTickets = env.data.tickets.filter((t) => t.orderId === orderId);
    const seatIdSet = new Set(orderTickets.map((t) => t.seatId).filter(Boolean) as string[]);
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => {
      const nextDb: VibelyDatabase = {
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)),
        tickets: prev.tickets.filter((t) => t.orderId !== orderId),
        seats: prev.seats.map((s) => (seatIdSet.has(s.id) ? { ...s, status: 'available' } : s)),
        auditLogs: [
          {
            id: makeUuid(),
            action: 'ORDER_CANCELLED',
            userId: areq.authUser?.id ?? order.userId,
            userEmail: order.buyerEmail,
            details: `Unpaid order ${order.orderNumber} cancelled and seats released.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      };
      return applyWaitlistNotifications(nextDb, [order.eventId], order.buyerEmail).nextState;
    });

    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/orders/:id/resend-receipt', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const orderId = req.params.id;
    const env = ensureDatabase();
    const order = env.data.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    if (!canAccessOrder(areq, order)) {
      res.status(403).json({ ok: false, error: 'Forbidden.' });
      return;
    }

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: makeUuid(),
          action: 'RECEIPT_RESENT',
          userId: areq.authUser?.id ?? null,
          userEmail: areq.authUser?.email ?? order.buyerEmail,
          details: `Resent PDF ticket receipt for ${order.orderNumber} to ${order.buyerEmail}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  const canManageTicket = (areq: AuthedRequest, db: VibelyDatabase, ticket: Ticket): boolean => {
    const u = areq.authUser;
    if (u && (u.role === 'administrator' || u.role === 'organizer')) return true;
    const order = db.orders.find((o) => o.id === ticket.orderId);
    if (u) {
      const email = u.email.toLowerCase();
      if (
        ticket.holderEmail?.toLowerCase() === email ||
        order?.userId === u.id ||
        order?.buyerEmail.toLowerCase() === email
      ) {
        return true;
      }
    }
    return order ? areq.guestOrderIds.includes(order.id) : false;
  };

  app.post('/api/tickets/:uuid/refund', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const uuid = req.params.uuid;
    const env = ensureDatabase();
    const ticket = env.data.tickets.find((t) => t.uuid === uuid);
    if (!ticket) {
      res.status(404).json({ ok: false, error: 'Ticket not found.' });
      return;
    }
    if (!canManageTicket(areq, env.data, ticket)) {
      res.status(403).json({ ok: false, error: 'You cannot refund this ticket.' });
      return;
    }
    if (ticket.status !== 'active' && ticket.status !== 'reserved') {
      res.status(409).json({ ok: false, error: `Cannot refund a ${ticket.status} ticket.` });
      return;
    }

    const order = env.data.orders.find((o) => o.id === ticket.orderId);
    const evt = env.data.events.find((e) => e.id === ticket.eventId);
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => {
      const nextDb: VibelyDatabase = {
        ...prev,
        tickets: prev.tickets.map((t) =>
          t.uuid === uuid ? { ...t, status: 'refunded' } : t
        ),
        seats: ticket.seatId
          ? prev.seats.map((s) => (s.id === ticket.seatId ? { ...s, status: 'available' } : s))
          : prev.seats,
        auditLogs: [
          {
            id: makeUuid(),
            action: 'TICKET_REFUNDED',
            userId: areq.authUser?.id ?? null,
            userEmail:
              ticket.holderEmail ?? order?.buyerEmail ?? areq.authUser?.email ?? 'unknown',
            details: `Refunded ticket ${ticket.uuid.slice(0, 8)} (${
              evt?.name ?? 'Event'
            }) — confirmation emailed`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      };
      return applyWaitlistNotifications(
        nextDb,
        [ticket.eventId],
        areq.authUser?.email ?? 'system@vibely.ng'
      ).nextState;
    });

    res.json({
      ok: true,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/tickets/:uuid/assign', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const uuid = req.params.uuid;
    const body = req.body as { holderName?: string; holderEmail?: string } | undefined;
    const cleanName = String(body?.holderName ?? '').trim();
    const cleanEmail = String(body?.holderEmail ?? '').trim().toLowerCase();

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Attendee name is required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid attendee email.' });
      return;
    }

    const env = ensureDatabase();
    const ticket = env.data.tickets.find((t) => t.uuid === uuid);
    if (!ticket) {
      res.status(404).json({ ok: false, error: 'Ticket not found.' });
      return;
    }
    if (!canManageTicket(areq, env.data, ticket)) {
      res.status(403).json({ ok: false, error: 'You cannot assign this ticket.' });
      return;
    }
    if (ticket.status !== 'active' && ticket.status !== 'reserved') {
      res.status(409).json({ ok: false, error: 'Only active or reserved tickets can be assigned.' });
      return;
    }

    const evt = env.data.events.find((e) => e.id === ticket.eventId);
    const updatedTicket: Ticket = {
      ...ticket,
      holderName: cleanName,
      holderEmail: cleanEmail,
    };
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.uuid === uuid ? updatedTicket : t)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'TICKET_ASSIGNED',
          userId: areq.authUser?.id ?? null,
          userEmail: areq.authUser?.email ?? cleanEmail,
          details: `Assigned ${evt?.name ?? 'pass'} (${
            ticket.seatLabel ?? 'GA'
          }) to ${cleanName} <${cleanEmail}>`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      ticket: updatedTicket,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/tickets/:uuid/transfer', (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const uuid = req.params.uuid;
    const body = req.body as
      | { recipientName?: string; recipientEmail?: string; note?: string }
      | undefined;
    const cleanName = String(body?.recipientName ?? '').trim();
    const cleanEmail = String(body?.recipientEmail ?? '').trim().toLowerCase();
    const cleanNote = body?.note?.trim() || undefined;

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Recipient name is required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid recipient email.' });
      return;
    }

    const env = ensureDatabase();
    const ticket = env.data.tickets.find((t) => t.uuid === uuid);
    if (!ticket) {
      res.status(404).json({ ok: false, error: 'Ticket not found.' });
      return;
    }
    if (!canManageTicket(areq, env.data, ticket)) {
      res.status(403).json({ ok: false, error: 'You cannot transfer this ticket.' });
      return;
    }
    if (ticket.status !== 'active') {
      res.status(409).json({ ok: false, error: 'Only active paid tickets can be transferred.' });
      return;
    }

    const evt = env.data.events.find((e) => e.id === ticket.eventId);
    const updatedTicket: Ticket = {
      ...ticket,
      uuid: makeUuid(),
      holderName: cleanName,
      holderEmail: cleanEmail,
      transferNote: cleanNote,
    };
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.uuid === uuid ? updatedTicket : t)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'TICKET_TRANSFERRED',
          userId: areq.authUser?.id ?? null,
          userEmail: areq.authUser?.email ?? cleanEmail,
          details: `Transferred ${evt?.name ?? 'ticket'} (${
            ticket.seatLabel ?? 'GA'
          }) to ${cleanName} <${cleanEmail}>${cleanNote ? ' with personal note' : ''}; old QR invalidated.`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      ticket: updatedTicket,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  // STAFF & ADMIN RBAC ROUTES
  app.post('/api/events', requireRole('organizer', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const payload = req.body as {
      name?: string;
      venue?: string;
      eventDate?: string;
      price?: number;
      capacity?: number;
      hasSeatMap?: boolean;
      rows?: number;
      seatsPerRow?: number;
      imagePath?: string;
      category?: EventCategory;
      description?: string;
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
    };

    const name = String(payload?.name ?? '').trim();
    const venue = String(payload?.venue ?? '').trim();
    if (!name) {
      res.status(400).json({ ok: false, error: 'Event name cannot be blank.' });
      return;
    }
    if (!venue) {
      res.status(400).json({ ok: false, error: 'Venue cannot be blank.' });
      return;
    }
    const dateMs = new Date(payload.eventDate ?? '').getTime();
    if (Number.isNaN(dateMs) || dateMs <= Date.now()) {
      res.status(400).json({ ok: false, error: 'Event date must be in the future.' });
      return;
    }

    const cleanTiers =
      payload.tiers && payload.tiers.length > 0
        ? payload.tiers
            .filter((t) => t.name.trim())
            .map((t) => ({
              ...t,
              id: t.id || `tier-${makeUuid().slice(0, 6)}`,
              name: t.name.trim(),
              price: Math.round(t.price),
            }))
        : undefined;

    if (cleanTiers) {
      for (const t of cleanTiers) {
        if (t.price < 0 || t.price > 2000000) {
          res.status(400).json({
            ok: false,
            error: `Tier "${t.name}" price must be between ₦0 and ₦2,000,000.`,
          });
          return;
        }
      }
    }

    const basePrice =
      cleanTiers && cleanTiers.length > 0
        ? Math.min(...cleanTiers.map((t) => t.price))
        : Math.round(Number(payload.price ?? 0));

    if (basePrice < 0 || basePrice > 2000000) {
      res.status(400).json({ ok: false, error: 'Ticket price must be between ₦0 and ₦2,000,000.' });
      return;
    }

    const rows = payload.hasSeatMap
      ? Math.min(26, Math.max(1, Math.floor(Number(payload.rows ?? 1))))
      : null;
    const seatsPerRow = payload.hasSeatMap
      ? Math.min(24, Math.max(1, Math.floor(Number(payload.seatsPerRow ?? 1))))
      : null;
    const capacity =
      rows && seatsPerRow ? rows * seatsPerRow : Math.floor(Number(payload.capacity ?? 0));

    if (capacity < 1) {
      res.status(400).json({ ok: false, error: 'Capacity must be at least 1.' });
      return;
    }

    const eventId = `evt-${makeUuid().slice(0, 8)}`;
    let promoCodes: PromoCode[] | undefined;
    if (payload.promoCodes && payload.promoCodes.length > 0) {
      promoCodes = payload.promoCodes
        .filter((p) => p.code.trim() && p.value > 0)
        .map((p) => ({
          code: p.code.trim().toUpperCase(),
          type: p.type,
          value: Math.round(p.value),
        }));
      if (promoCodes.length === 0) promoCodes = undefined;
    } else if (payload.promoCode?.trim() && payload.promoPercent && payload.promoPercent > 0) {
      promoCodes = [
        {
          code: payload.promoCode.trim().toUpperCase(),
          type: 'percent',
          value: payload.promoPercent,
        },
      ];
    }

    const cleanHostNote = payload.hostNote?.trim() || undefined;
    const hostName = areq.authUser!.name;
    const newEvent: EventItem = {
      id: eventId,
      name,
      venue,
      city: extractCityFromVenue(venue),
      eventDate: new Date(payload.eventDate!).toISOString(),
      capacity,
      price: basePrice,
      status: 'active',
      createdBy: areq.authUser!.id,
      imagePath: payload.imagePath || PRESET_POSTERS[0].path,
      rows,
      seatsPerRow,
      category: payload.category ?? 'Music & Nightlife',
      description:
        payload.description?.trim() ||
        `${name} live at ${venue}. Reserve your tickets on Vibely for instant QR entry.`,
      goodToKnow: [
        'Present your Vibely QR pass at the venue gate for instant check-in.',
        rows
          ? `Assigned seating across ${rows} rows (${capacity} total seats).`
          : 'General admission entry.',
      ],
      featured: Boolean(payload.featured),
      trending: payload.trending !== undefined ? payload.trending : true,
      tiers: cleanTiers,
      promoCodes,
      doorsTime: payload.doorsTime?.trim() || undefined,
      headlinerTime: payload.headlinerTime?.trim() || undefined,
      vibeTags: payload.vibeTags && payload.vibeTags.length > 0 ? payload.vibeTags : undefined,
      hostNote: cleanHostNote,
      hostNoteUpdatedAt: cleanHostNote ? new Date().toISOString() : undefined,
      host: {
        id: `host-${areq.authUser!.id}`,
        name: hostName,
        handle: `@${hostName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'vibelyhost'}`,
        bio: 'Verified organizer hosting live cultural experiences on Vibely.',
        verified: true,
        pastEventsCount: 4,
        supportPhone: '+234 800 842 3590',
        avatarColor: '#0A5C46',
      },
    };

    const newSeats = rows && seatsPerRow ? generateSeatsForEvent(eventId, rows, seatsPerRow) : [];
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      events: [newEvent, ...prev.events],
      seats: [...prev.seats, ...newSeats],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'EVENT_CREATED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Published event "${newEvent.name}" (${newEvent.capacity} capacity · ${formatNaira(newEvent.price)})`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      event: newEvent,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.patch('/api/events/:id', requireRole('organizer', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const payload = req.body as Record<string, unknown>;
    const env = ensureDatabase();
    const existing = env.data.events.find((e) => e.id === eventId);
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }

    const name = String(payload.name ?? '').trim();
    const venue = String(payload.venue ?? '').trim();
    if (!name || !venue) {
      res.status(400).json({ ok: false, error: 'Event name and venue cannot be blank.' });
      return;
    }

    const rawTiers = payload.tiers as TicketTier[] | undefined;
    const cleanTiers =
      rawTiers !== undefined
        ? rawTiers
            .filter((t) => t.name.trim())
            .map((t) => ({
              ...t,
              id: t.id || `tier-${makeUuid().slice(0, 6)}`,
              name: t.name.trim(),
              price: Math.round(t.price),
            }))
        : existing.tiers;

    if (cleanTiers) {
      for (const t of cleanTiers) {
        if (t.price < 0 || t.price > 2000000) {
          res.status(400).json({
            ok: false,
            error: `Tier "${t.name}" price must be between ₦0 and ₦2,000,000.`,
          });
          return;
        }
      }
    }

    const basePrice =
      cleanTiers && cleanTiers.length > 0
        ? Math.min(...cleanTiers.map((t) => t.price))
        : Math.round(Number(payload.price ?? existing.price));

    if (basePrice < 0 || basePrice > 2000000) {
      res.status(400).json({ ok: false, error: 'Ticket price must be between ₦0 and ₦2,000,000.' });
      return;
    }

    const soldOrHeld = env.data.tickets.filter(
      (t) =>
        t.eventId === eventId &&
        (t.status === 'active' || t.status === 'used' || t.status === 'reserved')
    ).length;

    const nextCapacity =
      existing.rows && existing.seatsPerRow
        ? existing.capacity
        : Math.floor(Number(payload.capacity ?? existing.capacity));
    if (nextCapacity < soldOrHeld) {
      res.status(409).json({
        ok: false,
        error: `Capacity cannot be lower than already sold/held tickets (${soldOrHeld}).`,
      });
      return;
    }

    const rawPromos = payload.promoCodes as PromoCode[] | undefined;
    const cleanPromos =
      rawPromos !== undefined
        ? rawPromos
            .filter((p) => p.code.trim() && p.value > 0)
            .map((p) => ({
              code: p.code.trim().toUpperCase(),
              type: p.type,
              value: Math.round(p.value),
            }))
        : existing.promoCodes;

    const now = new Date().toISOString();
    const nextHostNote =
      payload.hostNote !== undefined
        ? String(payload.hostNote).trim() || undefined
        : existing.hostNote;
    const hostNoteChanged =
      payload.hostNote !== undefined && nextHostNote !== existing.hostNote;

    const updated: EventItem = {
      ...existing,
      name,
      venue,
      city: extractCityFromVenue(venue),
      eventDate: new Date(String(payload.eventDate ?? existing.eventDate)).toISOString(),
      price: basePrice,
      capacity: nextCapacity,
      imagePath: String(payload.imagePath || existing.imagePath),
      category: (payload.category as EventCategory) ?? existing.category,
      description: String(payload.description ?? '').trim() || existing.description,
      tiers: cleanTiers && cleanTiers.length > 0 ? cleanTiers : undefined,
      promoCodes: cleanPromos && cleanPromos.length > 0 ? cleanPromos : undefined,
      featured: payload.featured !== undefined ? Boolean(payload.featured) : existing.featured,
      trending: payload.trending !== undefined ? Boolean(payload.trending) : existing.trending,
      doorsTime:
        payload.doorsTime !== undefined
          ? String(payload.doorsTime).trim() || undefined
          : existing.doorsTime,
      headlinerTime:
        payload.headlinerTime !== undefined
          ? String(payload.headlinerTime).trim() || undefined
          : existing.headlinerTime,
      vibeTags:
        payload.vibeTags !== undefined
          ? (payload.vibeTags as string[])
          : existing.vibeTags,
      hostNote: nextHostNote,
      hostNoteUpdatedAt: hostNoteChanged
        ? nextHostNote
          ? now
          : undefined
        : existing.hostNoteUpdatedAt,
    };

    const capacityIncreased = nextCapacity > existing.capacity;
    const nextEnv = mutateDb((prev) => {
      const nextDb: VibelyDatabase = {
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? updated : e)),
        auditLogs: [
          {
            id: makeUuid(),
            action: 'EVENT_UPDATED',
            userId: areq.authUser!.id,
            userEmail: areq.authUser!.email,
            details: `Updated details for "${updated.name}" (${updated.venue})`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      };
      if (capacityIncreased && updated.status === 'active') {
        return applyWaitlistNotifications(nextDb, [eventId], areq.authUser!.email).nextState;
      }
      return nextDb;
    });

    res.json({
      ok: true,
      event: updated,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/events/:id/duplicate', requireRole('organizer', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const env = ensureDatabase();
    const source = env.data.events.find((e) => e.id === eventId);
    if (!source) {
      res.status(404).json({ ok: false, error: 'Source event not found.' });
      return;
    }

    const newId = `evt-${makeUuid().slice(0, 8)}`;
    const baseMs = new Date(source.eventDate).getTime();
    const targetMs = Math.max(baseMs, Date.now()) + 7 * 24 * 60 * 60 * 1000;
    const now = new Date().toISOString();

    const cloned: EventItem = {
      ...source,
      id: newId,
      name: `${source.name} (Copy)`,
      eventDate: new Date(targetMs).toISOString(),
      status: 'active',
      createdBy: areq.authUser!.id,
      featured: false,
      trending: false,
      tiers: source.tiers ? source.tiers.map((t) => ({ ...t })) : undefined,
      promoCodes: source.promoCodes ? source.promoCodes.map((p) => ({ ...p })) : undefined,
      vibeTags: source.vibeTags ? [...source.vibeTags] : undefined,
      goodToKnow: [...source.goodToKnow],
      seedRatingAvg: undefined,
      seedRatingCount: undefined,
    };

    const newSeats =
      cloned.rows && cloned.seatsPerRow
        ? generateSeatsForEvent(newId, cloned.rows, cloned.seatsPerRow)
        : [];

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      events: [cloned, ...prev.events],
      seats: [...prev.seats, ...newSeats],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'EVENT_DUPLICATED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Duplicated "${source.name}" into "${cloned.name}"`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      event: cloned,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.patch(
    '/api/events/:id/host-note',
    requireRole('organizer', 'inspector', 'administrator'),
    (req, res) => {
      const areq = req as unknown as AuthedRequest;
      const eventId = req.params.id;
      const note = String((req.body as { note?: string } | undefined)?.note ?? '');
      const env = ensureDatabase();
      const evt = env.data.events.find((e) => e.id === eventId);
      if (!evt) {
        res.status(404).json({ ok: false, error: 'Event not found.' });
        return;
      }

      const cleanNote = note.trim() || undefined;
      const now = new Date().toISOString();
      const updated: EventItem = {
        ...evt,
        hostNote: cleanNote,
        hostNoteUpdatedAt: cleanNote ? now : undefined,
      };

      const nextEnv = mutateDb((prev) => ({
        ...prev,
        events: prev.events.map((e) => (e.id === eventId ? updated : e)),
        auditLogs: [
          {
            id: makeUuid(),
            action: 'HOST_NOTE_UPDATED',
            userId: areq.authUser!.id,
            userEmail: areq.authUser!.email,
            details: cleanNote
              ? `Updated live arrival note for "${evt.name}": ${cleanNote}`
              : `Cleared arrival note for "${evt.name}"`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));

      res.json({
        ok: true,
        event: updated,
        ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
      });
    }
  );

  app.post(
    '/api/events/:id/notify-waitlist',
    requireRole('organizer', 'administrator'),
    (req, res) => {
      const areq = req as unknown as AuthedRequest;
      const eventId = req.params.id;
      const env = ensureDatabase();
      const evt = env.data.events.find((e) => e.id === eventId);
      if (!evt) {
        res.status(404).json({ ok: false, error: 'Event not found.' });
        return;
      }
      const waitingEntries = env.data.waitlist.filter(
        (w) => w.eventId === eventId && (w.status ?? 'waiting') === 'waiting'
      );
      if (waitingEntries.length === 0) {
        res.status(400).json({ ok: false, error: 'No waiting guests for this event.' });
        return;
      }
      if (computeAvailableInDb(env.data, eventId) <= 0) {
        res.status(409).json({
          ok: false,
          error: 'No available spots yet. Increase capacity or release holds first.',
        });
        return;
      }

      let count = 0;
      const nextEnv = mutateDb((prev) => {
        const result = applyWaitlistNotifications(prev, [eventId], areq.authUser!.email);
        count = result.notifiedCount;
        return result.nextState;
      });

      res.json({
        ok: true,
        count: count || waitingEntries.length,
        ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
      });
    }
  );

  app.post('/api/events/:id/cancel', requireRole('organizer', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const eventId = req.params.id;
    const env = ensureDatabase();
    const evt = env.data.events.find((e) => e.id === eventId);
    if (!evt) {
      res.status(404).json({ ok: false, error: 'Event not found.' });
      return;
    }
    if (evt.status === 'cancelled') {
      res.status(409).json({ ok: false, error: 'Event is already cancelled.' });
      return;
    }

    const toRefund = env.data.tickets.filter(
      (t) => t.eventId === eventId && (t.status === 'active' || t.status === 'reserved')
    );
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, status: 'cancelled' } : e)),
      tickets: prev.tickets.map((t) =>
        t.eventId === eventId && (t.status === 'active' || t.status === 'reserved')
          ? { ...t, status: 'refunded' }
          : t
      ),
      seats: prev.seats.map((s) => (s.eventId === eventId ? { ...s, status: 'available' } : s)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'EVENT_CANCELLED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Cancelled "${evt.name}" and refunded ${toRefund.length} ticket(s) — buyers emailed`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      refundedCount: toRefund.length,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/check-in', requireRole('inspector', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as { rawCode?: string; expectedEventId?: string } | undefined;
    const uuid = extractTicketUuid(String(body?.rawCode ?? ''));
    const expectedEventId = body?.expectedEventId;
    const now = new Date().toISOString();

    const env = expireStaleReservationsInEnvelope();
    const db = env.data;
    const ticket = db.tickets.find((t) => t.uuid.toLowerCase() === uuid.toLowerCase());

    if (!ticket) {
      const result: CheckInResult = {
        verdict: 'not_found',
        message: 'No matching ticket UUID found. Check the code and scan again.',
        timestamp: now,
      };
      res.json({ ok: true, result });
      return;
    }

    const event = db.events.find((e) => e.id === ticket.eventId);
    const order = db.orders.find((o) => o.id === ticket.orderId);

    if (expectedEventId && expectedEventId !== 'all' && ticket.eventId !== expectedEventId) {
      const expectedEvt = db.events.find((e) => e.id === expectedEventId);
      const result: CheckInResult = {
        verdict: 'wrong_event',
        message: `Wrong event — pass belongs to "${event?.name ?? 'another event'}", not "${
          expectedEvt?.name ?? 'this gate'
        }".`,
        ticket,
        event,
        order,
        timestamp: now,
      };
      res.json({ ok: true, result });
      return;
    }

    if (event?.status === 'cancelled') {
      res.json({
        ok: true,
        result: {
          verdict: 'event_cancelled',
          message: `Event cancelled — ${event.name} is no longer active.`,
          ticket,
          event,
          order,
          timestamp: now,
        } satisfies CheckInResult,
      });
      return;
    }

    if (ticket.status === 'refunded') {
      res.json({
        ok: true,
        result: {
          verdict: 'refunded',
          message: 'Ticket refunded — this pass is void and cannot be admitted.',
          ticket,
          event,
          order,
          timestamp: now,
        } satisfies CheckInResult,
      });
      return;
    }

    if (ticket.status === 'reserved' || order?.status === 'pending_payment') {
      res.json({
        ok: true,
        result: {
          verdict: 'not_paid',
          message: 'Not paid — payment has not been completed for this reservation.',
          ticket,
          event,
          order,
          timestamp: now,
        } satisfies CheckInResult,
      });
      return;
    }

    const groupTickets = db.tickets.filter(
      (t) => t.orderId === ticket.orderId && t.status !== 'refunded'
    );
    const alreadyArrivedInGroup = groupTickets.filter((t) => t.status === 'used').length;

    if (ticket.status === 'used') {
      const result: CheckInResult = {
        verdict: 'already_used',
        message: `Already used — scanned earlier at ${ticket.usedAt ?? 'unknown time'}.`,
        ticket,
        event,
        order,
        groupProgress:
          groupTickets.length > 1
            ? {
                arrived: alreadyArrivedInGroup,
                total: groupTickets.length,
                buyerName: order?.buyerName ?? 'Buyer',
              }
            : undefined,
        timestamp: now,
      };
      res.json({ ok: true, result });
      return;
    }

    const updatedTicket: Ticket = { ...ticket, status: 'used', usedAt: now };
    const nextEnv = mutateDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.uuid === ticket.uuid ? updatedTicket : t)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'CHECK_IN_ADMITTED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Admitted ${ticket.holderName ?? order?.buyerName ?? 'Guest'} (${
            ticket.seatLabel ?? 'GA'
          }) at ${event?.name ?? 'Event'}`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    const result: CheckInResult = {
      verdict: 'admitted',
      message: 'Admitted — valid pass verified and checked in.',
      ticket: updatedTicket,
      event,
      order,
      groupProgress:
        groupTickets.length > 1
          ? {
              arrived: alreadyArrivedInGroup + 1,
              total: groupTickets.length,
              buyerName: order?.buyerName ?? 'Buyer',
            }
          : undefined,
      timestamp: now,
    };

    res.json({
      ok: true,
      result,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/check-in/:uuid/undo', requireRole('inspector', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const uuid = req.params.uuid;
    const env = ensureDatabase();
    const ticket = env.data.tickets.find((t) => t.uuid === uuid);
    if (!ticket) {
      res.status(404).json({ ok: false, error: 'Ticket not found.' });
      return;
    }
    if (ticket.status !== 'used') {
      res.status(409).json({ ok: false, error: 'Only checked-in tickets can be reverted.' });
      return;
    }
    const evt = env.data.events.find((e) => e.id === ticket.eventId);
    const order = env.data.orders.find((o) => o.id === ticket.orderId);
    const reverted: Ticket = { ...ticket, status: 'active', usedAt: null };
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) => (t.uuid === uuid ? reverted : t)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'CHECK_IN_UNDONE',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Reverted check-in for ${ticket.holderName ?? order?.buyerName ?? 'Guest'} (${
            ticket.seatLabel ?? 'GA'
          }) at ${evt?.name ?? 'Event'}`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      ticket: reverted,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  // ADMIN USER PROVISIONING & HOLDS
  app.post('/api/admin/users', requireRole('administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const body = req.body as
      | { name?: string; email?: string; role?: UserRole; password?: string }
      | undefined;
    const cleanName = String(body?.name ?? '').trim();
    const cleanEmail = String(body?.email ?? '').trim().toLowerCase();
    const role = body?.role;
    const password = String(body?.password ?? '');

    if (!cleanName) {
      res.status(400).json({ ok: false, error: 'Full name is required.' });
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ ok: false, error: 'Enter a valid email address.' });
      return;
    }
    if (!role || !['customer', 'organizer', 'inspector', 'administrator'].includes(role)) {
      res.status(400).json({ ok: false, error: 'Invalid role.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ ok: false, error: 'Temporary password must be at least 6 characters.' });
      return;
    }

    const env = ensureDatabase();
    if (env.data.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const created: User = {
      id: `user-${makeUuid().slice(0, 8)}`,
      name: cleanName,
      email: cleanEmail,
      passwordHash: hashPasswordScrypt(password),
      savedEventIds: [],
      role,
      status: 'active',
      createdAt: now,
    };

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users: [created, ...prev.users],
      auditLogs: [
        {
          id: makeUuid(),
          action: 'USER_PROVISIONED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Provisioned ${role} account for ${cleanName} <${cleanEmail}>`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      managedUser: sanitizeUser(created),
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.patch('/api/admin/users/:id', requireRole('administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const userId = req.params.id;
    const body = req.body as { role?: UserRole; status?: UserStatus } | undefined;
    const role = body?.role;
    const status = body?.status;

    if (!role || !['customer', 'organizer', 'inspector', 'administrator'].includes(role)) {
      res.status(400).json({ ok: false, error: 'Invalid role.' });
      return;
    }
    if (!status || !['active', 'disabled'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Invalid status.' });
      return;
    }

    const env = ensureDatabase();
    const target = env.data.users.find((u) => u.id === userId);
    if (!target) {
      res.status(404).json({ ok: false, error: 'User account not found.' });
      return;
    }
    if (userId === areq.authUser!.id && status === 'disabled') {
      res
        .status(400)
        .json({ ok: false, error: 'You cannot disable your own active administrator session.' });
      return;
    }
    const activeAdmins = env.data.users.filter(
      (u) => u.role === 'administrator' && u.status !== 'disabled' && u.id !== userId
    );
    if (
      target.role === 'administrator' &&
      (role !== 'administrator' || status === 'disabled') &&
      activeAdmins.length === 0
    ) {
      res.status(400).json({ ok: false, error: 'Keep at least one active administrator account.' });
      return;
    }

    const updated: User = { ...target, role, status };
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? updated : u)),
      auditLogs: [
        {
          id: makeUuid(),
          action: 'USER_ROLE_UPDATED',
          userId: areq.authUser!.id,
          userEmail: areq.authUser!.email,
          details: `Updated ${target.email}: role=${role}, status=${status}`,
          createdAt: now,
        },
        ...prev.auditLogs,
      ],
    }));

    res.json({
      ok: true,
      managedUser: sanitizeUser(updated),
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  app.post('/api/admin/release-holds', requireRole('organizer', 'administrator'), (req, res) => {
    const areq = req as unknown as AuthedRequest;
    const env = ensureDatabase();
    const pendingOrders = env.data.orders.filter((o) => o.status === 'pending_payment');
    if (pendingOrders.length === 0) {
      res.status(400).json({ ok: false, error: 'No pending checkout holds to release.' });
      return;
    }

    const nowMs = Date.now();
    const expiredOnly = pendingOrders.filter(
      (o) => !o.expiresAt || new Date(o.expiresAt).getTime() <= nowMs
    );
    const targets = expiredOnly.length > 0 ? expiredOnly : pendingOrders;
    const targetIds = new Set(targets.map((o) => o.id));
    const affectedEventIds = Array.from(new Set(targets.map((o) => o.eventId)));
    const releasedSeatIds = new Set(
      env.data.tickets
        .filter((t) => targetIds.has(t.orderId) && t.seatId)
        .map((t) => t.seatId as string)
    );
    const now = new Date().toISOString();

    const nextEnv = mutateDb((prev) => {
      const nextDb: VibelyDatabase = {
        ...prev,
        orders: prev.orders.map((o) =>
          targetIds.has(o.id) ? { ...o, status: 'cancelled' } : o
        ),
        tickets: prev.tickets.filter((t) => !targetIds.has(t.orderId)),
        seats: prev.seats.map((s) =>
          releasedSeatIds.has(s.id) ? { ...s, status: 'available' } : s
        ),
        auditLogs: [
          {
            id: makeUuid(),
            action: 'HOLDS_RELEASED',
            userId: areq.authUser!.id,
            userEmail: areq.authUser!.email,
            details: `Released ${targets.length} held checkout order(s) and returned seats to inventory.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      };
      return applyWaitlistNotifications(nextDb, affectedEventIds, areq.authUser!.email).nextState;
    });

    res.json({
      ok: true,
      releasedOrders: targets.length,
      ...buildBootstrapResponse(nextEnv, areq.authUser, areq.guestOrderIds),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vibely server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Vibely server:', err);
  process.exit(1);
});
