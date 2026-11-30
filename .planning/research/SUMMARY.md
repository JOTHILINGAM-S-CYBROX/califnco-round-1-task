# Project Research Summary

**Project:** Califnco Water Purifier E-Commerce & AI Automation
**Domain:** Water Purifier E-Commerce, Wholesale Dealer Platform & Service Automation System
**Researched:** 2026-11-30
**Confidence:** HIGH

## Executive Summary

The Califnco system is an integrated multi-platform water purification solution combining customer retail shopping, wholesale dealer purchasing, field service management, and operational oversight. The system addresses dual customer types: end-consumers seeking home purifiers and replacement filters at retail pricing, and verified B2B dealers purchasing bulk units (dispensers, pumps, RO membranes) at wholesale rates subject to minimum order thresholds and admin verification.

The chosen architecture splits cleanly into three monorepo packages: `/mobile-app` (Expo React Native for Android customers and dealers), `/admin-web` (Next.js App Router with Tailwind CSS for operations, orders, dealer approval, and service ticketing), and `/seed-script` (Node.js script with `firebase-admin` to pre-seed 55 realistic water purifier catalog items). A shared Firebase backend powers real-time updates via `onSnapshot`, user authentication, and notification triggers.

The primary risk areas—unauthorized wholesale pricing access, dealer minimum quantity bypasses, and third-party API rate limits (Nominatim, Razorpay test mode)—are prevented through architectural guarantees: strict role approval guards, centralized pricing utilities, debounced address search, and resilient notification fallbacks (EmailJS + TextBee). The design strictly adheres to a multi-color light theme (pure white cards, slate-50 background, sky-blue/emerald accents, no dark mode).

## Key Findings

### Recommended Stack

A unified JavaScript/TypeScript ecosystem maximizes code reuse and velocity across mobile and web:
- **Mobile Client:** React Native with Expo SDK, React Navigation, pinch-to-zoom image viewer, Lucide icons.
- **Admin Dashboard:** Next.js 14+ (App Router), Tailwind CSS for rapid light-theme UI, Firebase client SDK.
- **Backend & Database:** Firebase Authentication (Email/Password), Cloud Firestore with real-time `onSnapshot` subscriptions.
- **Seeding & Tools:** Node.js with `firebase-admin` SDK and pre-built 55-item catalog across 5 product categories.
- **External Integrations:** OpenStreetMap Nominatim for address geocoding, Razorpay Test Mode for checkout, EmailJS + TextBee SMS for multi-channel automated alerts.

### Expected Features

**Must have (table stakes):**
- Role-based registration & authentication (Customer, Dealer, Admin).
- 55+ item catalog categorized into "Purifiers", "Dispensers", "Pumps", "Filters", and "Spares".
- Shopping cart, delivery address picker with OpenStreetMap location lookup, and Razorpay Test Mode checkout.
- Real-time order history tracking with status stages.
- Service request booking with issue categories and preferred appointment dates.
- Admin dashboard for live order fulfillment, dealer approval/rejection toggle, and service ticketing.

**Should have (competitive differentiators):**
- Dual-role dynamic pricing (Retail vs Wholesale) with bulk minimum volume rules.
- Dealer approval gatekeeper keeping unverified dealers in a "Pending Approval" state.
- Interactive image zoom lightbox modal for product inspection.
- Automated instant dual notifications (EmailJS email + TextBee SMS) on orders and service updates.
- Pure light mode design system with sky-blue and emerald accents on a slate-50 canvas.

**Defer (v2+):**
- In-app conversational LLM chatbot (deferred per user confirmation to prioritize high-reliability order automation).
- Production payment gateway KYC and live banking settlement.
- iOS native store binaries.

### Architecture Approach

The system connects mobile clients and web administration directly to Cloud Firestore with real-time document listeners (`onSnapshot`). Administrative security and data initialization are handled via `firebase-admin`. Third-party services (Razorpay, EmailJS, TextBee, Nominatim) are integrated cleanly at the service layer with graceful mock fallbacks when API keys are not supplied.

### Critical Pitfalls

1. **Unapproved Dealers accessing Wholesale Pricing:** Prevented by storing `isApproved: false` at registration, locking wholesale discounts and blocking checkout until an admin toggles approval.
2. **Dealer Minimum Bulk Quantity Bypass:** Prevented by checking `quantity >= minBulkQty` before applying wholesale rates.
3. **Firestore Listener Memory Leaks:** Prevented by always unsubscribing from `onSnapshot` listeners in `useEffect` cleanup.
4. **Checkout & Geocoding Rate Limits:** Prevented by debouncing Nominatim queries and providing fallback mock payment options for testing.

## Implications for Roadmap

### Phase 1: Shared Backend, Monorepo Setup & 55-Product Seed Script
**Delivers:** Monorepo folder structure (`/mobile-app`, `/admin-web`, `/seed-script`), shared Firebase configuration, Firestore schema definitions (`users`, `products`, `orders`, `serviceRequests`), and execution of the 55-product seed script.

### Phase 2: Mobile Application (Customer, Dealer, Cart, Checkout & Service)
**Delivers:** Complete Expo React Native app featuring authentication, role-based dealer pending screen, 55+ item catalog with category tabs and image zoom modal, cart with bulk volume rules, OpenStreetMap address geocoding, Razorpay test payment integration, EmailJS & TextBee alerts, and service booking.

### Phase 3: Admin Web Dashboard & Real-Time Operations Desk
**Delivers:** Next.js (App Router + Tailwind CSS) administrative web dashboard with real-time order tracking, Dealer Approval/Rejection toggle desk, and Service Desk management in a clean multi-color light theme.

---
*Generated by GSD project research*
