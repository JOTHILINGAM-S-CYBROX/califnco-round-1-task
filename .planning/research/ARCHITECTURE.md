# Architecture Research

**Domain:** Water Purifier E-Commerce, Wholesale & Service Automation System
**Researched:** 2026-11-30
**Confidence:** HIGH

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                           Client Presentation Tier                              │
├───────────────────────────────────────┬─────────────────────────────────────────┤
│  /mobile-app (React Native Expo)     │  /admin-web (Next.js App Router)        │
│  - Customer & Dealer Auth             │  - Admin Auth & Protected Route         │
│  - 55+ Product Catalog (Tabs & Search)│  - Real-Time Orders Dashboard           │
│  - Image Zoom Lightbox Modal          │  - Dealer Approval Desk (Approve/Reject)│
│  - Cart (Bulk Minimum Enforcement)    │  - Service Desk Ticketing               │
│  - OpenStreetMap Address Search       │  - Crisp Light Theme (Pure White Cards, │
│  - Razorpay Test Checkout             │    Slate-50, Sky-Blue & Emerald)        │
│  - Service Booking Desk               │                                         │
├───────────────────────────────────────┴─────────────────────────────────────────┤
│                             Data & Service Tier                                 │
├─────────────────────────────────────────────────────────────────────────────────┤
│  Firebase Backend                                                               │
│  - Firebase Authentication (Email / Password)                                   │
│  - Cloud Firestore (Real-time onSnapshot listeners):                            │
│      • /users/{uid}                                                             │
│      • /products/{productId}                                                    │
│      • /orders/{orderId}                                                        │
│      • /serviceRequests/{requestId}                                             │
│  - Firebase Cloud Messaging (FCM Token Registration)                            │
├─────────────────────────────────────────────────────────────────────────────────┤
│                        Automation & Integration Tier                            │
├───────────────────────┬─────────────────────────┬───────────────────────────────┤
│  /seed-script         │  Notification Gateways  │  External APIs                │
│  - firebase-admin     │  - EmailJS API          │  - Razorpay Test Checkout     │
│  - 55 Water Purifier  │  - TextBee SMS Gateway  │  - OpenStreetMap Nominatim    │
│    Items Seeder       │                         │                               │
└───────────────────────┴─────────────────────────┴───────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| `/mobile-app` | End-user and dealer mobile interface | React Native (Expo), TypeScript, Context API / Zustand for Cart, React Navigation |
| `/admin-web` | Operations portal for order fulfillment, dealer vetting, service dispatch | Next.js 14+ (App Router), Tailwind CSS, Firebase Web SDK, real-time Firestore listeners |
| `/seed-script` | Initial batch seeding of 55 water purifier products with full attributes | Node.js script using `firebase-admin` service account credential |
| Firestore `/users` | User profile, role identification, approval state, FCM tokens | Document schema: `{ name, email, phone, role, isApproved, referralCode, fcmToken }` |
| Firestore `/products` | Catalog inventory, retail vs wholesale prices, bulk minimums | Document schema: `{ name, category, retailPrice, wholesalePrice, minBulkQty, imageUrl, stock }` |
| Firestore `/orders` | Order records, line items, transaction IDs, geographical coordinates | Document schema: `{ userId, userName, userRole, items, totalAmount, paymentId, deliveryAddress, status, createdAt }` |
| Firestore `/serviceRequests` | Maintenance, filter replacement, and repair service tickets | Document schema: `{ userId, userName, phone, productName, issueType, preferredDate, status, createdAt }` |

## Recommended Project Structure

```
califnco-assignment/
├── .planning/                     # Project memory, specs, and roadmaps
├── mobile-app/                    # Expo React Native Mobile App
│   ├── assets/                    # Static images, splash, icons
│   ├── src/
│   │   ├── components/            # ProductCard, ImageZoomModal, AddressPicker, etc.
│   │   ├── navigation/            # RootNavigator, AuthStack, AppTabs
│   │   ├── screens/               # Auth, Catalog, ProductDetail, Cart, Checkout, Orders, ServiceDesk
│   │   ├── services/              # firebase.ts, razorpay.ts, emailjs.ts, textbee.ts, osm.ts
│   │   ├── context/               # AuthContext, CartContext
│   │   └── theme/                 # colors.ts (slate-50, sky-blue, emerald, white)
│   ├── app.json
│   ├── package.json
│   └── .env.example
├── admin-web/                     # Next.js App Router Admin Portal
│   ├── app/
│   │   ├── layout.tsx             # Root layout with Tailwind light theme
│   │   ├── page.tsx               # Login / Overview
│   │   ├── dashboard/             # Main operations view
│   │   │   ├── orders/            # Real-time order fulfillment & status
│   │   │   ├── dealers/           # Dealer approval/reject management
│   │   │   └── service-desk/      # Service ticket management
│   │   └── globals.css            # Tailwind directives
│   ├── components/                # StatsCard, OrderTable, DealerRow, ServiceModal
│   ├── lib/                       # firebase.ts, types.ts
│   ├── package.json
│   ├── tailwind.config.js
│   └── .env.example
└── seed-script/                   # Automated 55-Product Seed Tool
    ├── products.json              # 55 Curated water purifier items across 5 categories
    ├── seed.js                    # firebase-admin bulk insert script
    ├── package.json
    └── .env.example
```
