# Phase 2: Mobile Application (Customer & Dealer E-Commerce, Lightbox, Checkout & Service Desk) - Context

**Gathered:** 2026-11-30
**Status:** Ready for planning
**Source:** User Requirements, Phase 1 Foundations & Design Guidelines

<domain>
## Phase Boundary

Build the complete mobile application for Califnco water purifiers in `/mobile-app`:
1. Implement full navigation: AuthStack (Login, Register with Customer vs Dealer selection, Pending Approval gate) and MainTabs (Catalog, Cart, Orders, Service Desk, Profile).
2. Product Catalog:
   - Category filtering across 5 tabs: "Purifiers", "Dispensers", "Pumps", "Filters", "Spares".
   - Search bar filtering products by title and description.
   - Dual-role pricing: Customers see `retailPrice`, verified dealers (`isApproved: true`) see `wholesalePrice` with bulk quantity badge.
   - Interactive pinch-to-zoom image lightbox modal on product image tap.
3. Cart & Checkout:
   - `CartContext` managing line items, quantities, and price breakdown.
   - Dealer bulk quantity enforcement (`minBulkQty`).
   - Delivery address picker using OpenStreetMap (Nominatim API) with debounced search, address string, and lat/lng coordinates capture.
   - Razorpay Test Mode checkout with transaction receipt.
4. Notifications & Alerts:
   - EmailJS order confirmation email dispatch on checkout.
   - TextBee SMS notification dispatch to customer and administrator.
5. Service Booking Desk:
   - Ticket submission for filter replacement, leakage, low flow, taste/odor, and maintenance with preferred appointment date.
   - Live order history and service ticket tracking with Firestore `onSnapshot`.

</domain>

<decisions>
## Implementation Decisions

### Design & Theme Strictness
- Strict multi-color light theme throughout all screens:
  - Background: `slate-50` (`#F8FAFC`)
  - Cards: Pure white (`#FFFFFF`) with `border-slate-200`
  - Accents: Sky-blue (`#0284C7`) for primary interactive actions and water theme; emerald (`#10B981`) for approvals, price savings, and success states.
  - No dark mode, no heavy gradients.
  - Smooth micro-animations for card taps and modal open/close.

### Product Image Lightbox Modal
- Tapping any product thumbnail opens an interactive image zoom modal with full-screen zoom, pan gestures, and clean close button (`X`), enabling close inspection of purifier filters and machine specs.

### OpenStreetMap (Nominatim) Address Search
- Uses Nominatim API (`https://nominatim.openstreetmap.org/search?format=json&q=...`) with custom `User-Agent: CalifncoMobileApp/1.0` header.
- 500ms debounce on keystroke to respect rate limits.
- Displays search suggestions with full address text and auto-fills coordinates (`lat`, `lng`).
- Includes fallback manual address entry.

### Razorpay Test Mode Integration
- Integrated via test mode checkout handler with mock transaction confirmation when running in dev/Expo environment without native build wrappers.
- Generates realistic test payment IDs (`pay_test_...`) and transitions order status to "Pending".

### Notification Pipeline
- Client-side services in `mobile-app/src/services/notifications.ts`:
  - `sendOrderEmailConfirmation(order)`: Calls EmailJS REST API.
  - `sendOrderSmsAlert(order)`: Calls TextBee SMS API.
  - Graceful console simulation fallback when API keys are not supplied in `.env`.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — PROD-01..03, CART-01..03, SERV-01..02, NOTIF-01..02.
- `.planning/phases/01-foundation-firebase-backend-seed-script/01-VERIFICATION.md` — Seeded products dataset and auth models.
- `GEMINI.md` — Strict light theme rules and UI contract.
</canonical_refs>

<specifics>
## Specific Requirements
- 55 items from `seed-script/data/products.json` must be loaded by the catalog service with Firestore sync fallback.
- Dealers must clearly see how much they save per unit when wholesale pricing is active.
- Unapproved dealers cannot access cart checkout or wholesale rates until approved.
</specifics>
