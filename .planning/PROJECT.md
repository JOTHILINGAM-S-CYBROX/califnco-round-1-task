# Califnco Water Purifier E-Commerce & AI Automation

## What This Is

Califnco Water Purifier E-Commerce & AI Automation is a complete multi-platform solution for water purifier sales, wholesale dealer operations, and customer service management. It comprises an Expo React Native mobile application for end customers and wholesale dealers, a Next.js (App Router + Tailwind CSS) administrative web dashboard, and a shared Firebase backend accompanied by an automated Node.js database seeding script.

## Core Value

Seamless role-based water purifier purchasing (retail for customers and bulk wholesale with admin approval gates for dealers) paired with real-time order tracking, service request handling, and automated communication alerts.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] **Monorepo Architecture**: Clean separation into `/mobile-app` (React Native Expo), `/admin-web` (Next.js App Router + Tailwind CSS), and `/seed-script` (Node.js firebase-admin).
- [ ] **Shared Firebase Backend**:
  - `users` collection: `{ name, email, phone, role ("customer"|"dealer"|"admin"), isApproved, referralCode, fcmToken }`
  - `products` collection: `{ name, category ("Purifiers"|"Dispensers"|"Pumps"|"Filters"|"Spares"), retailPrice, wholesalePrice, minBulkQty, imageUrl, stock }`
  - `orders` collection: `{ userId, userName, userRole, items, totalAmount, paymentId, deliveryAddress: { text, lat, lng }, status, createdAt }`
  - `serviceRequests` collection: `{ userId, userName, phone, productName, issueType, preferredDate, status, createdAt }`
- [ ] **55-Product Seed Script**: Node.js script utilizing `firebase-admin` to populate 55 high-quality water purifier, dispenser, pump, filter, and spare parts products.
- [ ] **Role-Based Authentication**:
  - Email/Password authentication for Customers, Dealers, and Admins.
  - Dealer approval gateway: unapproved dealers are held on a "Pending Approval" screen with read-only/restricted purchasing until approved by an admin.
- [ ] **Mobile App (Customers & Dealers)**:
  - 55+ item catalog with category filtering ("Purifiers", "Dispensers", "Pumps", "Filters", "Spares") and search.
  - Role-adaptive pricing: Retail price for customers, discounted wholesale pricing with minimum bulk quantity enforcement for approved dealers.
  - Interactive image zoom lightbox modal for product images.
  - Shopping cart with quantity increment/decrement, bulk minimum warnings, and price breakdown.
  - Delivery address input featuring OpenStreetMap (Nominatim / coordinates picker) location search.
  - Razorpay Test Mode checkout integration with transaction confirmation.
  - Automated alerts: EmailJS order confirmations and TextBee SMS order alerts.
  - Order history tracking with live Firestore `onSnapshot` status updates.
  - Service booking desk: Request purifier maintenance, repair, or installation with issue type and preferred date selection.
- [ ] **Admin Web Dashboard**:
  - Real-time orders dashboard with Firestore `onSnapshot` updates and status management (Pending, Processing, Shipped, Delivered, Cancelled).
  - Dealer management desk: View pending dealer registrations with one-click Approve/Reject toggle (`isApproved`).
  - Service Desk: View incoming service requests, inspect issue details, and update servicing status.
- [ ] **Design & Theme Specification**:
  - Clean, crisp multi-color light theme: pure white (`#FFFFFF`) cards, `slate-50` background (`#F8FAFC`), sky-blue (`#0284C7`) and emerald (`#10B981`) accents.
  - No dark mode, no heavy gradients.
  - Smooth micro-animations and responsive touch states.

### Out of Scope

- In-app AI conversational chatbot (explicitly deferred per user instruction to focus on core e-commerce & alert automation).
- Live Razorpay production transactions (using test mode mock keys and simulated payments).
- iOS native store builds (focusing on Expo Android and web platform preview).

## Context

- Target completion: Before Dec 2, 2026.
- Greenfield development starting from initial repository state.
- Environment configurations (Firebase project keys, Razorpay test credentials, EmailJS, TextBee) structured cleanly with `.env.example` templates and mock fallbacks for standalone execution.

## Constraints

- **Tech Stack**:
  - Mobile: Expo (React Native), React Navigation / Expo Router, Lucide / Vector Icons.
  - Admin Web: Next.js 14+ (App Router), Tailwind CSS, Lucide React.
  - Backend / DB: Firebase (Authentication, Firestore, FCM), Node.js (firebase-admin).
  - External Services: Razorpay Checkout (Test Mode), OpenStreetMap (Nominatim API), EmailJS REST API, TextBee SMS Gateway.
- **UI Guidelines**: Strictly light mode (`slate-50` background, pure white cards, sky-blue/emerald accents), high-contrast readability, smooth micro-interactions, no dark mode.
- **Timeline**: Deliver complete system before Dec 2, 2026.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Focus on Notification Automation vs Chatbot | User prioritized robust order & service automation (EmailJS + TextBee) over complex LLM dialogs | ✓ Good |
| Multi-color Light Theme (Sky-Blue & Emerald on Slate-50) | Matches clean, refreshing water purification aesthetic without clutter | ✓ Good |
| Independent Monorepo Modules | Keeps mobile app, admin portal, and seed script modular with dedicated configs | ✓ Good |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-11-30 after initialization*
