export type UserRole = 'customer' | 'organizer' | 'inspector' | 'administrator';

export type UserStatus = 'active' | 'disabled';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  phone?: string;
  savedEventIds?: string[];
  role: UserRole;
  status?: UserStatus;
  createdAt: string;
}

export type EventCategory =
  | 'Music & Nightlife'
  | 'Tech & Founders'
  | 'Food & Culture'
  | 'Comedy & Stage'
  | 'Worship & Choir'
  | 'Art & Markets';

export type EventStatus = 'active' | 'cancelled';

export interface HostProfile {
  id: string;
  name: string;
  handle: string;
  bio: string;
  verified: boolean;
  pastEventsCount: number;
  supportPhone: string;
  avatarColor: string;
}

export interface TicketTier {
  id: string;
  name: string;
  price: number;
  description?: string;
  rowRange?: [number, number]; // inclusive 0-based row indices for seated events
}

export interface PromoCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
}

export interface EventItem {
  id: string;
  name: string;
  venue: string;
  city: string;
  eventDate: string; // ISO string
  capacity: number;
  price: number; // Base NGN price, 0 = free, max 100000
  status: EventStatus;
  createdBy: string;
  imagePath: string;
  rows: number | null; // null if general admission
  seatsPerRow: number | null;
  category: EventCategory;
  description: string;
  goodToKnow: string[];
  featured?: boolean;
  trending?: boolean;
  tiers?: TicketTier[];
  promoCodes?: PromoCode[];
  host?: HostProfile;
  doorsTime?: string;
  headlinerTime?: string;
  vibeTags?: string[];
  hostNote?: string;
  hostNoteUpdatedAt?: string;
  seedRatingAvg?: number;
  seedRatingCount?: number;
}

export type SeatStatus = 'available' | 'reserved' | 'booked';

export interface Seat {
  id: string;
  eventId: string;
  label: string; // e.g. A1
  rowIndex: number; // 0-based
  colIndex: number; // 0-based
  status: SeatStatus;
}

export type OrderStatus = 'pending_payment' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone?: string;
  userId: string | null;
  eventId: string;
  status: OrderStatus;
  promoCode?: string;
  discountAmount?: number;
  expiresAt?: string;
  createdAt: string;
}

export type TicketStatus = 'reserved' | 'active' | 'used' | 'refunded';

export interface Ticket {
  uuid: string;
  eventId: string;
  orderId: string;
  seatLabel: string | null; // e.g. "C5" or null for General Admission
  seatId: string | null;
  tierName?: string;
  holderName?: string;
  holderEmail?: string;
  transferNote?: string;
  pricePaid: number;
  status: TicketStatus;
  usedAt: string | null;
  createdAt: string;
}

export type PaymentProvider = 'paystack' | 'flutterwave' | 'stripe' | 'test';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed';

export interface Payment {
  id: string;
  orderId: string;
  provider: PaymentProvider;
  channel?: string;
  reference: string;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  userId: string | null;
  userEmail: string;
  details: string;
  createdAt: string;
}

export interface WaitlistEntry {
  id: string;
  eventId: string;
  name: string;
  email: string;
  status?: 'waiting' | 'notified';
  notifiedAt?: string;
  createdAt: string;
}

export type CheckInVerdict =
  | 'admitted'
  | 'already_used'
  | 'refunded'
  | 'not_paid'
  | 'event_cancelled'
  | 'wrong_event'
  | 'not_found';

export interface CheckInResult {
  verdict: CheckInVerdict;
  message: string;
  ticket?: Ticket;
  event?: EventItem;
  order?: Order;
  groupProgress?: {
    arrived: number;
    total: number;
    buyerName: string;
  };
  timestamp: string;
}

export interface ToastItem {
  id: string;
  type: 'ok' | 'bad' | 'warn';
  title: string;
  detail?: string;
}

export interface EventPublicStats {
  soldCount: number;
  heldCount: number;
  pulseCount: number;
  pulseNames: string[];
}

export interface PaymentGatewayStatus {
  paystackLive: boolean;
  flutterwaveLive: boolean;
}

export interface VibelyDatabase {
  users: User[];
  events: EventItem[];
  seats: Seat[];
  orders: Order[];
  tickets: Ticket[];
  payments: Payment[];
  auditLogs: AuditLog[];
  waitlist: WaitlistEntry[];
  followedHosts: string[];
  eventRatings: Record<string, number>;
  savedEventIds?: string[];
  eventStats?: Record<string, EventPublicStats>;
  currentUserId: string | null;
}
