# Vibely — Live Events & QR Ticketing Platform

Vibely is a full-stack event discovery, interactive seat-reservation, and live QR check-in web application built for concerts, festivals, comedy nights, and tech meetups across Nigeria.

---

## Key Capabilities

### Customer Flow
- **Event Discovery & Horizontal Filtering**: Search by title, artist, host, city (`Lagos`, `Abuja`, `Port Harcourt`, `Ibadan`, `Enugu`), category, date window, or bookmarked favorites.
- **Interactive Seat Selection & Adjacent Seat Finder**: Tap seats on tiered venue maps with zoom and row-section filters, or auto-pick the best adjacent seats for groups.
- **Server-Validated Checkout & Holds**: 10-minute seat holds with automatic expiration cleanup, global active-hold countdown banner, group guest assignment, promo codes (`VIBELY10`, etc.), and sandbox or live Paystack/Flutterwave verification.
- **Offline Pass Wallet & PDF Tickets**: Saved passes cache cleanly via the PWA service worker and export as crisp printable/downloadable PDF stubs (`jspdf` + `qrcode`, code-split on demand).

### Operations, Gate & Admin Portals
- **Gate Inspector (`/staff/check-in`)**: Live camera QR scanner (`jsQR`) with continuous scan mode, audio/visual admit/reject verdicts, single-tap Undo, host gate notes, and offline check-in queue sync.
- **Event Organizer (`/staff`)**: Create, edit, and duplicate events, configure seat tiers & promo codes, look up orders, and notify waitlists when inventory opens.
- **Administrator (`/staff/admin`, `/staff/analytics`, `/staff/reports`, `/staff/audit`, `/staff/team`)**: Event statement overview, capacity & gate performance breakdown, revenue reporting, audit trail, and role/permission management.

---

## Architecture & Security Highlights

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion animations, Lucide icons, Vite + `vite-plugin-pwa` (Workbox runtime caching + installable manifest).
- **Backend**: Node.js + Express (`server.ts`) serving both the REST API and Vite / static production build.
- **Authentication & Sessions**: `scrypt` per-user salted password hashing (`crypto.timingSafeEqual`), HMAC-SHA256 signed `HttpOnly` cookies + bearer token support, and origin/`X-Requested-With` CSRF protection.
- **Role-Based Access Control (RBAC)**: Staff/admin routes enforce server-side role checks, public bootstraps omit private user/promo/order data, and checkout pricing/seat locking is computed strictly on the server.
- **Performance**: Route-level `React.lazy` + `Suspense` splitting, dynamic on-demand PDF/QR library loading, and thumb-zone mobile navigation docks.

---

## Demo Accounts & Role Tour

You can switch between all 4 roles in one click from `/roles`, or sign in directly:

| Role | Email | Password | Workspace |
| --- | --- | --- | --- |
| **Customer** | `ada@example.com` | `vibely2026` | `/demo`, `/explore`, `/my-tickets` |
| **Organizer** | `tunde@vibely.ng` | `vibely2026` | `/staff`, `/staff/create`, `/staff/orders` |
| **Gate Inspector** | `inspector@vibely.ng` | `vibely2026` | `/staff/check-in` |
| **Administrator** | `admin@vibely.ng` | `vibely2026` | `/staff/admin`, `/staff/analytics`, `/staff/team` |

Sample promo code on seeded events: `VIBELY10` (10% off).

---

## Running Locally & Production Deployment

```bash
# 1. Install dependencies
npm install

# 2. Start development server (Express + Vite middleware on port 3000)
npm run dev

# 3. Typecheck and build production bundle + PWA assets
npm run lint
npm run build

# 4. Run production server serving dist/
NODE_ENV=production npm start
```

### Environment Variables
See `.env.example`:
- `PORT` — Server port (defaults to `3000`)
- `APP_URL` — Public origin URL for canonical & sitemap generation
- `SESSION_SECRET` — Fixed 32+ character random string for persistent sessions in production
- `DISABLE_DEMO_ROLE_SWITCH` — Set to `true` to hide 1-click demo role switching
- `PAYSTACK_SECRET_KEY` / `FLUTTERWAVE_SECRET_KEY` — Optional server-side gateway verification keys (runs in sandbox mode if omitted)
