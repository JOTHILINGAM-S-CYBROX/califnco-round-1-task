# Walking Skeleton — Califnco Water Purifier E-Commerce & AI Automation

**Phase:** 1
**Generated:** 2026-11-30

## Capability Proven End-to-End

A registered user (Customer or Dealer) can authenticate with Email and Password, and an unapproved dealer is verified and held at the "Pending Approval" state, while 55 categorized water purifier products with retail and wholesale pricing are seeded into Firebase Firestore.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Mobile Client | React Native (Expo SDK 51+) | Rapid development, fast Android testing, rich component ecosystem |
| Admin Web | Next.js 14+ (App Router) + Tailwind CSS | React Server Components, App Router routing, instant Vercel deployment, zero-config SSR |
| Data & Auth | Firebase Auth + Cloud Firestore | Real-time `onSnapshot` subscriptions across mobile and web with unified auth tokens |
| Catalog Seeder | Node.js + `firebase-admin` | Direct server-level bulk seeding of 55 items with full metadata |
| Theme & Styling | Strict multi-color light theme | Slate-50 background, pure white cards, sky-blue/emerald accents, no dark mode, no heavy gradients |
| Directory Layout | Monorepo with `/mobile-app`, `/admin-web`, `/seed-script` | Independent dependency trees preventing Expo and Next.js version collisions |

## Stack Touched in Phase 1

- [ ] Project scaffold (`/mobile-app`, `/admin-web`, `/seed-script`, environment configs)
- [ ] Shared Firebase configuration with type definitions
- [ ] Database — Firestore collections (`users`, `products`, `orders`, `serviceRequests`)
- [ ] Database Seeding — 55 categorized water purifier items seeded via `firebase-admin`
- [ ] Authentication & Role Flow — Customer, Dealer (with `isApproved: false` pending gate), and Admin login
- [ ] Design Tokens — Light theme palette (`slate-50`, `#FFFFFF`, `#0284C7`, `#10B981`)

## Out of Scope (Deferred to Later Slices)

- Mobile product catalog browsing tabs, search, and image zoom modal (Phase 2)
- Mobile shopping cart with bulk minimum enforcement (Phase 2)
- OpenStreetMap Nominatim address search and Razorpay test payment (Phase 2)
- EmailJS and TextBee automated notification dispatch (Phase 2)
- Mobile service booking desk (Phase 2)
- Admin web dashboard live orders table, dealer approval toggle, and service desk (Phase 3)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: Complete Mobile E-Commerce App (Product Catalog, Lightbox Modal, Cart, OSM Geocoding, Razorpay Test Checkout, Notifications, Service Booking)
- Phase 3: Complete Admin Web Dashboard (Real-time Order Fulfillment, Dealer Approval/Rejection Desk, Service Management Desk)
