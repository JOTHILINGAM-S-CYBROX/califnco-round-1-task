# Requirements: Califnco Water Purifier E-Commerce & AI Automation

**Defined:** 2026-11-30
**Core Value:** Seamless role-based water purifier purchasing (retail for customers and bulk wholesale with admin approval gates for dealers) paired with real-time order tracking, service request handling, and automated communication alerts.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Architecture & Foundation

- [x] **ARCH-01**: Monorepo workspace setup with modular directories: `/mobile-app` (Expo React Native), `/admin-web` (Next.js App Router + Tailwind CSS), and `/seed-script` (Node.js).
- [x] **ARCH-02**: Shared Firebase client and administrative configurations for Authentication, Cloud Firestore, and FCM.
- [x] **ARCH-03**: Consistent multi-color light design system configured across apps (pure white `#FFFFFF` cards, `slate-50` `#F8FAFC` background, sky-blue `#0284C7` and emerald `#10B981` accents, smooth micro-animations, NO dark mode).

### Data Modeling & Seeding

- [x] **DATA-01**: Firestore collections defined for `users`, `products`, `orders`, and `serviceRequests` with required schemas.
- [x] **DATA-02**: Node.js `firebase-admin` seed script executing and pre-populating 55 realistic water purifier items across "Purifiers", "Dispensers", "Pumps", "Filters", and "Spares" with retail/wholesale pricing, bulk minimums, stock, and image URLs.

### Role-Based Authentication & Dealer Verification

- [x] **AUTH-01**: User can register and log in with Email and Password as either a Customer or a Dealer.
- [x] **AUTH-02**: Dealer registration defaults to `isApproved: false`, routing unverified dealers to a dedicated "Pending Approval" screen and locking wholesale purchasing until approved.
- [x] **AUTH-03**: Administrator authentication secures the Next.js admin dashboard against unauthorized access.

### Product Catalog & Inspection

- [x] **PROD-01**: User can browse the 55+ product catalog filtered by category tabs ("Purifiers", "Dispensers", "Pumps", "Filters", "Spares") and search query.
- [x] **PROD-02**: Customers see retail prices; verified dealers (`isApproved: true`) see discounted wholesale pricing with minimum bulk quantity indicators.
- [x] **PROD-03**: User can tap product images to open an interactive pinch-to-zoom image lightbox modal.

### Cart, Geocoding & Payment Checkout

- [x] **CART-01**: User can add items to cart, adjust quantities, and dealers are enforced/guided to meet `minBulkQty` wholesale requirements.
- [x] **CART-02**: User can search and select delivery address using OpenStreetMap Nominatim with address text and lat/lng coordinates capture.
- [x] **CART-03**: User can complete checkout via Razorpay Test Mode with payment verification, writing orders to Firestore with initial status "Pending".

### Service Desk & Field Requests

- [x] **SERV-01**: Customer can submit water purifier maintenance, repair, or filter replacement requests specifying product name, issue type, and preferred date.
- [x] **SERV-02**: Customer can monitor the real-time status of their submitted service requests.

### Operations Desk (Admin Web Portal)

- [x] **ADMIN-01**: Admin can view live incoming orders in real-time (`onSnapshot`) and update order fulfillment status (Pending, Processing, Shipped, Delivered, Cancelled).
- [x] **ADMIN-02**: Admin can inspect registered dealers and toggle Approve / Reject (`isApproved: true/false`) with immediate reflection on dealer app access.
- [x] **ADMIN-03**: Admin can manage the Service Desk queue, inspect reported purifier issues, and update service progress.

### Automated Notifications

- [x] **NOTIF-01**: Order confirmation email automatically triggered to customer via EmailJS upon successful checkout.
- [x] **NOTIF-02**: Automated SMS alerts dispatched to customer and admin via TextBee API upon order placement and status updates.

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Conversational Support & Smart Diagnosis

- **AI-01**: In-app conversational AI troubleshooting assistant for water purifier fault diagnosis.
- **AI-02**: Automated predictive filter replacement recommendations based on household usage and TDS water levels.

### Mobile Releases & Enhanced Logistics

- **LOG-01**: Standalone iOS App Store native release build.
- **LOG-02**: Live turn-by-turn technician tracking for home service visits.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Dark Theme Mode | Explicitly prohibited by design contract — strictly light theme (slate-50, pure white cards, sky-blue/emerald). |
| Heavy Gradient Overlays | Explicitly prohibited by design contract to maintain crisp, professional water-quality aesthetics. |
| In-App LLM Chatbot | Deferred per user confirmation to prioritize zero-delay checkout and robust notification automation. |
| Live Razorpay Production KYC | Using Razorpay Test Mode with mock credentials for assignment demonstration. |

## Traceability

Which phases cover which requirements.

| Requirement | Phase | Status |
|-------------|-------|--------|
| ARCH-01 | Phase 1 | Complete |
| ARCH-02 | Phase 1 | Complete |
| ARCH-03 | Phase 1 | Complete |
| DATA-01 | Phase 1 | Complete |
| DATA-02 | Phase 1 | Complete |
| AUTH-01 | Phase 1 | Complete |
| AUTH-02 | Phase 1 | Complete |
| AUTH-03 | Phase 1 | Complete |
| PROD-01 | Phase 2 | Complete |
| PROD-02 | Phase 2 | Complete |
| PROD-03 | Phase 2 | Complete |
| CART-01 | Phase 2 | Complete |
| CART-02 | Phase 2 | Complete |
| CART-03 | Phase 2 | Complete |
| SERV-01 | Phase 2 | Complete |
| SERV-02 | Phase 2 | Complete |
| NOTIF-01 | Phase 2 | Complete |
| NOTIF-02 | Phase 2 | Complete |
| ADMIN-01 | Phase 3 | Complete |
| ADMIN-02 | Phase 3 | Complete |
| ADMIN-03 | Phase 3 | Complete |

**Coverage:**
- v1 requirements: 21 total
- Mapped to phases: 21
- Completed: 21 (100%)
- Unmapped: 0 ✓

---
*Requirements defined: 2026-11-30*
*Last updated: 2026-11-30 after Phase 3 completion*
