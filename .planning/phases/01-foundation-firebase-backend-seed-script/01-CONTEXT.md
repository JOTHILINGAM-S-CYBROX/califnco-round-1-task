# Phase 1: Foundation, Firebase Backend & 55-Product Seed Script - Context

**Gathered:** 2026-11-30
**Status:** Ready for planning
**Source:** User Requirements & Project Blueprint

<domain>
## Phase Boundary

Establish the foundational architecture for the Califnco Water Purifier system:
1. Initialize the monorepo structure with `/mobile-app`, `/admin-web`, and `/seed-script`.
2. Configure shared Firebase services (Auth, Firestore, and FCM token schema) with environment variables (`.env.example`).
3. Define the multi-color light theme design tokens (pure white cards, slate-50 background, sky-blue/emerald accents, no dark mode, no heavy gradients).
4. Implement data schemas for `users`, `products`, `orders`, and `serviceRequests`.
5. Implement role-based authentication flows and the Dealer "Pending Approval" gate (`isApproved: false`).
6. Build and execute the Node.js `firebase-admin` seed script to populate 55 water purifier items across 5 categories.

</domain>

<decisions>
## Implementation Decisions

### Monorepo Structure
- `/mobile-app`: React Native with Expo SDK, TypeScript, `@react-navigation/native` or Expo Router, Lucide icons.
- `/admin-web`: Next.js 14+ (App Router), Tailwind CSS, TypeScript, Lucide React.
- `/seed-script`: Node.js ES module or CommonJS script using `firebase-admin` and `dotenv`.
- Each package has its own `package.json` and `.env.example` file.

### Theme & Design Contract
- Strict clean, crisp multi-color light theme:
  - Canvas / Background: `slate-50` (`#F8FAFC`)
  - Cards / Surfaces: Pure White (`#FFFFFF`) with subtle border (`border-slate-200`) and soft shadow (`shadow-sm`)
  - Primary Accent: Sky-Blue (`#0284C7`)
  - Secondary Accent: Emerald (`#10B981`)
  - Text: Slate-900 (`#0F172A`) for headings, Slate-600 (`#475569`) for body
  - Prohibited: Dark mode toggles, heavy dark gradients.

### Firebase Data Models
- `/users/{uid}`: `{ name: string, email: string, phone: string, role: "customer"|"dealer"|"admin", isApproved: boolean, referralCode: string, fcmToken: string, createdAt: timestamp }`
- `/products/{productId}`: `{ name: string, category: "Purifiers"|"Dispensers"|"Pumps"|"Filters"|"Spares", retailPrice: number, wholesalePrice: number, minBulkQty: number, imageUrl: string, stock: number, createdAt: timestamp }`
- `/orders/{orderId}`: `{ userId: string, userName: string, userRole: "customer"|"dealer", items: Array<{ productId: string, name: string, price: number, quantity: number }>, totalAmount: number, paymentId: string, deliveryAddress: { text: string, lat: number, lng: number }, status: "Pending"|"Processing"|"Shipped"|"Delivered"|"Cancelled", createdAt: timestamp }`
- `/serviceRequests/{requestId}`: `{ userId: string, userName: string, phone: string, productName: string, issueType: string, preferredDate: string, status: "Submitted"|"Scheduled"|"In Progress"|"Completed", createdAt: timestamp }`

### Role-Based Access Control
- Customers: Registered with `role: "customer"`, `isApproved: true`. Immediate retail catalog access.
- Dealers: Registered with `role: "dealer"`, `isApproved: false`. Routed directly to a dedicated "Pending Approval" screen with read-only/restricted purchasing until approved by an admin.
- Admins: Seeded/designated account with `role: "admin"` for web dashboard access.

### 55-Product Seed Script
- Node.js script using `firebase-admin` to populate 55 high-quality, realistic water purification items:
  - 15 Purifiers (Domestic RO, Commercial RO Plants, UV+UF Purifiers, Alkaline RO, Wall-Mounted RO)
  - 10 Dispensers (Hot/Cold RO Dispensers, Tabletop Purified Dispensers, Stainless Steel Water Coolers)
  - 10 Pumps (Booster Pumps 75 GPD/100 GPD/150 GPD, Self-Priming Diaphragm Pumps, High-Pressure Commercial Pumps)
  - 10 Filters (Spun Sediment, Pre-Carbon, Post-Carbon, RO Membranes 75/100 GPD, Mineral Cartridges)
  - 10 Spares (SMPS Power Adapters, Solenoid Valves, Low/High Pressure Switches, Auto Cut-Off Valves, Fittings Kit)
- Script includes a standalone mock JSON dataset and idempotent upload logic with dry-run support.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — Complete requirement specifications (ARCH-01..03, DATA-01..02, AUTH-01..03).
- `.planning/ROADMAP.md` — Phase 1 scope and deliverables.
- `GEMINI.md` — Styling rules and design contract.
</canonical_refs>

<specifics>
## Specific Requirements
- All three folders must have working package definitions and test verification scripts.
- The seed script must support both direct Firebase Admin credentials and a mock verification run.
</specifics>

<deferred>
## Deferred Ideas
- Phase 2: Mobile UI catalog browsing, lightbox modal, cart, OSM address search, Razorpay checkout, and service booking.
- Phase 3: Admin Web Dashboard live order fulfillment, dealer approval toggle, and service desk.
</deferred>
