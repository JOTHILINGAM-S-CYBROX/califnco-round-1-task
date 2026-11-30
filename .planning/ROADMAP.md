# Roadmap: Califnco Water Purifier E-Commerce & AI Automation

## Overview

This roadmap defines the vertical slice delivery for the Califnco Water Purifier multi-platform system. Starting with shared data modeling, Firebase backend setup, and 55-item catalog seeding (Phase 1), we build the end-to-end customer and wholesale dealer mobile experience with image lightbox, OpenStreetMap geocoding, Razorpay test checkout, and automated EmailJS/TextBee notifications (Phase 2), followed by the real-time operational Next.js Admin Web Dashboard for order fulfillment, dealer approval gating, and service desk management (Phase 3).

## Phases

- [x] **Phase 1: Foundation, Firebase Backend & 55-Product Seed Script** - Monorepo architecture, shared Firebase schemas, light design system tokens, and 55-product database seeder.
- [x] **Phase 2: Mobile Application (Customer & Dealer E-Commerce, Lightbox, Checkout & Service Desk)** - Complete Expo React Native app with role-based pricing, image zoom modal, OSM geocoding, Razorpay test payment, automated dual alerts, and service booking.
- [ ] **Phase 3: Admin Web Dashboard & Real-Time Operations Portal** - Next.js (App Router + Tailwind CSS) portal for live order tracking, one-click dealer approval/rejection toggle, and service desk management.

## Phase Details

### Phase 1: Foundation, Firebase Backend & 55-Product Seed Script
**Goal**: Establish the monorepo workspace (`/mobile-app`, `/admin-web`, `/seed-script`), configure shared Firebase Auth & Firestore schemas, implement multi-color light theme design tokens, and seed the complete 55-item water purifier database.
**Mode**: mvp
**Depends on**: Nothing (first phase)
**Requirements**: ARCH-01, ARCH-02, ARCH-03, DATA-01, DATA-02, AUTH-01, AUTH-02, AUTH-03
**Success Criteria** (what must be TRUE):
  1. Monorepo folder layout created with `/mobile-app`, `/admin-web`, and `/seed-script`, each containing its dependencies, configuration files, and `.env.example` templates.
  2. Node.js `firebase-admin` seed script successfully populates 55 categorized products into Firestore across "Purifiers", "Dispensers", "Pumps", "Filters", and "Spares" with retail/wholesale pricing and bulk thresholds.
  3. Firebase authentication and Firestore user documents handle Customer, Dealer, and Admin roles, routing unapproved dealers (`isApproved: false`) to a dedicated "Pending Approval" view.
  4. Core light theme palette tokens (`slate-50`, `#FFFFFF`, sky-blue `#0284C7`, emerald `#10B981`) are established across both mobile and web codebases.
**Plans**: 2 plans

Plans:
- [x] 01-01: Setup monorepo directories, shared Firebase configurations, theme tokens, and role-based authentication flows.
- [x] 01-02: Create and execute the 55-product database seed script with full attribute schemas.

### Phase 2: Mobile Application (Customer & Dealer E-Commerce, Lightbox, Checkout & Service Desk)
**Goal**: Build the full Expo React Native mobile app delivering product browsing with category tabs and image zoom lightbox, dual-role pricing, cart with bulk volume rules, OpenStreetMap address geocoding, Razorpay test payment checkout, automated EmailJS & TextBee alerts, and service request booking.
**Mode**: mvp
**Depends on**: Phase 1
**Requirements**: PROD-01, PROD-02, PROD-03, CART-01, CART-02, CART-03, SERV-01, SERV-02, NOTIF-01, NOTIF-02
**Success Criteria** (what must be TRUE):
  1. User can browse 55+ items filtered by category tabs ("Purifiers", "Dispensers", "Pumps", "Filters", "Spares") and search query, tapping any product image to inspect it with a pinch-to-zoom lightbox modal.
  2. Customers see retail prices while verified dealers (`isApproved: true`) see wholesale rates, with cart validation enforcing minimum bulk quantities for dealer orders.
  3. User can search delivery addresses using OpenStreetMap Nominatim and complete checkout via Razorpay Test Mode, immediately creating an order record in Firestore.
  4. Order creation automatically triggers an EmailJS order confirmation email and a TextBee SMS notification.
  5. Customers can book service maintenance tickets with issue descriptions and preferred dates, tracking live ticket status in real-time.
**Plans**: 3 plans

Plans:
- [x] 02-01: Implement mobile navigation, role-based screens (Customer, Dealer Pending Approval), product catalog tabs, and image zoom lightbox modal.
- [x] 02-02: Build cart state, OpenStreetMap Nominatim address picker, and Razorpay Test Mode checkout integration.
- [x] 02-03: Implement automated alerts (EmailJS + TextBee), order history tracking, and service booking desk.

### Phase 3: Admin Web Dashboard & Real-Time Operations Portal
**Goal**: Build the Next.js (App Router + Tailwind CSS) Admin Panel with real-time Firestore `onSnapshot` subscriptions to fulfill orders, approve or reject wholesale dealers, and triage customer service tickets.
**Mode**: mvp
**Depends on**: Phase 2
**Requirements**: ADMIN-01, ADMIN-02, ADMIN-03
**Success Criteria** (what must be TRUE):
  1. Admin can log in securely and view live incoming orders updated in real-time via `onSnapshot`, transitioning fulfillment status (Pending, Processing, Shipped, Delivered, Cancelled).
  2. Admin can inspect pending dealer accounts and toggle one-click Approve/Reject (`isApproved`), immediately unlocking wholesale purchasing for that dealer on the mobile app.
  3. Admin can view, inspect, and update servicing tickets submitted by customers through the Service Desk.
  4. UI renders strictly in the clean multi-color light theme (pure white cards, slate-50 background, sky-blue/emerald accents, no dark mode).
**Plans**: 2 plans

Plans:
- [x] 03-01: Create Next.js App Router admin scaffolding with light theme styling, admin authentication guard, and real-time orders management table.
- [x] 03-02: Implement dealer verification desk (Approve/Reject toggle) and real-time Service Desk ticketing dashboard.

### Phase 4: Admin Web Enterprise Redesign & Professional SaaS UI Overhaul
**Goal**: Transform the Admin Portal from a generic prototype layout into an enterprise-grade SaaS command center inspired by modern operational tools (Stripe Dashboard, Vercel Console, Shopify Admin). Re-architect the navigation into a sleek responsive Sidebar + Header workspace with live badges, redesigned KPI metrics with trend sparks, enhanced data grids with customer avatars and status pills, and slide-over inspectors.
**Requirements**: ADMIN-01, ADMIN-02, ADMIN-03
**Success Criteria**:
  1. Persistent professional Sidebar navigation with Califnco brand lockup, category grouping (Operations, Partner Network, Field Services, System), and real-time live indicator badges.
  2. Sleek Top Navbar with breadcrumbs, global quick-search command bar (`⌘K` shortcut trigger), live Firestore sync pulse, and admin profile dropdown.
  3. Redesigned high-impact KPI & Analytics cards with metric trends (`+12% vs last week`), visual hierarchy, and interactive quick-tab routing.
  4. Production-grade Live Orders Table, Wholesale Dealer Verification Desk, and Service Desk Manager featuring customer avatars, contact dial links, clear multi-colored status pills, and detailed modal/drawer inspectors.
  5. Strictly complies with the Califnco crisp light-theme design system (slate-50 `#F8FAFC`, pure white cards `#FFFFFF`, sky-blue `#0284C7` and emerald `#10B981` accents, zero dark mode).
**Plans**: 2 plans

Plans:
- [x] 04-01: Build enterprise Sidebar and Top Navbar shell with workspace switcher, live counters, breadcrumbs, command palette trigger, and redesigned dashboard layout.
- [x] 04-02: Overhaul KPI cards, Live Orders data grid, Dealer verification desk, and Service Desk queue with authentic SaaS visual hierarchy, avatar chips, and detail drawers.

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation, Firebase Backend & 55-Product Seed Script | 2/2 | Complete | 2026-11-30 |
| 2. Mobile Application (Customer & Dealer E-Commerce, Lightbox, Checkout & Service Desk) | 3/3 | Complete | 2026-11-30 |
| 3. Admin Web Dashboard & Real-Time Operations Portal | 2/2 | Complete | 2026-11-30 |
| 4. Admin Web Enterprise Redesign & Professional SaaS UI Overhaul | 2/2 | Complete | 2026-11-30 |
