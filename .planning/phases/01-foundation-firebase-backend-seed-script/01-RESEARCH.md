# Phase 1: Foundation, Firebase Backend & 55-Product Seed Script - Research

**Phase:** 01
**Researched:** 2026-11-30
**Confidence:** HIGH

## Technical Approach & Best Practices

### Monorepo Setup Without Workspace Conflicts
- Keep `/mobile-app`, `/admin-web`, and `/seed-script` as separate projects with independent `package.json` files.
- This prevents React Native Expo React version mismatches (e.g. React 18.2.0 vs React 19) from colliding with Next.js dependencies.
- Provide a root helper script or package.json for convenience if desired, but keep install boundaries clean.

### Firebase Architecture & Shared Schemas
- **Next.js App Router**:
  - Firebase Client SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`) must be initialized in a client-safe module with checks for existing apps (`getApps().length ? getApp() : initializeApp(...)`).
  - Components listening to Firestore must be marked with `'use client'`.
- **Expo React Native**:
  - Firebase Client SDK can be used directly or via standard Web SDK in Expo.
  - Auth persistence configured cleanly.
- **Node.js Seed Script**:
  - Uses `firebase-admin` SDK with service account credentials or project ID fallback for test verification.
  - Firestore writes should use `batch` operations (Firestore limits batch writes to 500 documents; our 55 products easily fit within a single batch write).

### Theme Tokens & Design Implementation
- Create a shared `theme/colors.ts` in `/mobile-app` and configure `tailwind.config.js` in `/admin-web`:
  - `background`: `#F8FAFC` (slate-50)
  - `card`: `#FFFFFF`
  - `primary`: `#0284C7` (sky-600)
  - `primary-dark`: `#0369A1` (sky-700)
  - `accent`: `#10B981` (emerald-500)
  - `text-primary`: `#0F172A` (slate-900)
  - `text-secondary`: `#475569` (slate-600)
  - `border`: `#E2E8F0` (slate-200)

### 55-Product Catalog Distribution
To give Califnco an authentic, rich water purifier catalog, distribute the 55 products across the 5 required categories:
1. **Purifiers (15 products)**: RO+UV+UF+TDS Domestic Purifiers, Alkaline Mineral RO, Copper+Zinc RO, 25 LPH Commercial RO, 50 LPH School/Office RO, 100 LPH Commercial RO Plant, Under-Sink RO System, Wall-Mount Compact RO, Smart IoT RO Purifier, Gravity Water Purifier, Heavy Metals Removal RO, etc.
2. **Dispensers (10 products)**: Hot/Cold/Normal RO Water Dispenser, Floor Standing 3-Tap Dispenser, Desktop Countertop Dispenser, Direct POU Water Dispenser, Stainless Steel Dual-Tap Dispenser, Touchless Sensor Dispenser, etc.
3. **Pumps (10 products)**: 75 GPD RO Booster Pump, 100 GPD Heavy-Duty Booster Pump, 150 GPD Commercial Booster Pump, 24V DC Diaphragm Pump, 36V DC High-Flow Pump, Self-Priming RO Pump, Commercial 300 GPD Pump, etc.
4. **Filters (10 products)**: 5-Micron Spun Sediment Filter, Activated Granular Carbon (GAC) Filter, Carbon Block (CTO) Filter, 75 GPD Vontron RO Membrane, 80 GPD Filmtec RO Membrane, 100 GPD High-TDS Membrane, Alkaline Mineral Cartridge, UV Disinfection Lamp & Quartz Sleeve, Post-Carbon Inline Polisher, UF Ultrafiltration Hollow Fiber Membrane.
5. **Spares (10 products)**: 24V 2.5A SMPS Power Supply Adapter, 36V 3A SMPS Adapter, Solenoid Valve (SV) 24V 1/4", Low Pressure Switch (LPS), High Pressure Switch (HPS), Auto Shut-Off Valve (ASOV), Float Valve with Microswitch, Push-Fit Elbow & Tee Connector Kit, RO Membrane Housing with Wrench, TDS Controller Valve Brass.

Each item includes:
- `id`: unique slug
- `name`: descriptive model title
- `category`: strictly one of `"Purifiers" | "Dispensers" | "Pumps" | "Filters" | "Spares"`
- `retailPrice`: standard single-unit customer price (INR)
- `wholesalePrice`: discounted B2B unit price (INR)
- `minBulkQty`: minimum order units to unlock wholesale rate (e.g. 1-2 for large RO plants, 5-10 for filters/spares)
- `imageUrl`: high-resolution, reliable unsplash/placeholder product imagery
- `stock`: available inventory count
- `rating`: 4.5 - 4.9
- `description`: key specifications & filtration stages

## Pitfalls & Mitigations
- **Pitfall**: Expo router / CLI dependencies failing during monorepo root npm commands.
  - **Mitigation**: Keep each folder independent with its own `package.json` and clear setup documentation.
- **Pitfall**: Firebase credentials missing during development/testing.
  - **Mitigation**: Provide full `.env.example` templates, dummy/fallback data loaders, and a dry-run flag for the seed script so it can run and validate all 55 items even without live cloud connection.
