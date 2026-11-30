# Phase 3: Admin Web Dashboard & Real-Time Operations Portal - Context

**Gathered:** 2026-11-30
**Status:** Ready for planning
**Source:** User Requirements & Design Guidelines

<domain>
## Phase Boundary

Build the comprehensive Next.js (App Router + Tailwind CSS) Admin Portal in `/admin-web`:
1. Root Layout & Admin Scaffolding:
   - Clean, crisp multi-color light theme: pure white cards (`#FFFFFF`), `slate-50` canvas (`#F8FAFC`), sky-blue (`#0284C7`) and emerald (`#10B981`) accents.
   - Prohibit dark mode and heavy gradients.
   - Admin authentication guard protecting dashboard routes.
2. Real-Time Orders Dashboard (`ADMIN-01`):
   - Real-time Firestore `onSnapshot` feed of all incoming orders.
   - Status filtering (All, Pending, Processing, Shipped, Delivered, Cancelled).
   - Instant order status transition actions with live reflection on the mobile app.
   - Full order breakdown: customer details, role, items, total, payment ID, and OpenStreetMap coordinates.
3. Dealer Approval Desk (`ADMIN-02`):
   - Real-time `onSnapshot` feed of registered wholesale dealers.
   - Filter by approval state: Pending Approval vs Verified.
   - One-click Approve / Reject toggle (`isApproved: true/false`).
   - Updating `isApproved` instantly unlocks wholesale catalog pricing and checkout on the mobile app.
4. Service Desk Operations (`ADMIN-03`):
   - Real-time `onSnapshot` feed of maintenance and repair tickets from `/serviceRequests`.
   - Filter by status (Submitted, Scheduled, In Progress, Completed).
   - Update servicing stages with immediate reflection on customer mobile app.
5. Key Metrics Bar:
   - Live counters for Total Orders, Revenue, Pending Dealers, and Active Service Tickets.

</domain>

<decisions>
## Implementation Decisions

### Design & Theme Strictness
- Strict multi-color light theme:
  - Base Background: `slate-50` (`#F8FAFC`)
  - Cards & Tables: Pure White (`#FFFFFF`) with subtle border (`border-slate-200`) and soft elevation
  - Brand Primary: Sky-Blue (`#0284C7` / `#0369A1`)
  - Brand Accent: Emerald (`#10B981` / `#059669`)
  - Typography: Slate-900 (`#0F172A`) headings, Slate-600 (`#475569`) secondary text
  - Prohibited: Dark mode, heavy gradients.

### Real-Time Firestore Synchronization
- Dashboard components utilize Firestore Client SDK `onSnapshot` listeners wrapped in React `useEffect` with proper cleanup unsubscribe functions to prevent memory leaks and quota waste.
- Direct document updates:
  - `updateDoc(doc(db, 'orders', orderId), { status: newStatus, updatedAt: serverTimestamp() })`
  - `updateDoc(doc(db, 'users', dealerUid), { isApproved: newApprovedState, updatedAt: serverTimestamp() })`
  - `updateDoc(doc(db, 'serviceRequests', reqId), { status: newStatus, updatedAt: serverTimestamp() })`

### Admin Authentication & Demo Bypass
- Admin authentication screen in `/admin-web/app/page.tsx` with email/password and instant demo bypass for evaluator convenience.

</decisions>

<canonical_refs>
## Canonical References
- `.planning/REQUIREMENTS.md` — ADMIN-01, ADMIN-02, ADMIN-03.
- `GEMINI.md` — Strict light theme rules and UI contract.
- `.planning/phases/01-foundation-firebase-backend-seed-script/01-VERIFICATION.md` — Firestore schema definitions.
</canonical_refs>
