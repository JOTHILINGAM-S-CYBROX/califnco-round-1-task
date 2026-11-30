# Pitfalls Research

**Domain:** Water Purifier E-Commerce, Wholesale & Service Automation System
**Researched:** 2026-11-30
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: Unapproved Dealers Accessing Wholesale Pricing & Checkout

**What goes wrong:**
A dealer signs up and is able to purchase products at wholesale prices immediately before the administrator verifies their business credentials or tax ID, causing inventory loss and margin leakage.

**Why it happens:**
Authentication state is checked (user is signed in), but authorization status (`isApproved === true`) is either omitted or only checked on the client UI without database rule or server-side enforcement.

**How to avoid:**
1. Default `isApproved: false` for all newly registered `dealer` roles in Firestore.
2. The Mobile App must route unapproved dealers to a dedicated "Pending Approval" screen with restricted checkout actions.
3. Firestore security rules must block order creation if `userRole == 'dealer'` and `isApproved != true`.

**Warning signs:**
Dealers with `isApproved: false` are able to view the checkout screen or add items at `wholesalePrice`.

**Phase to address:**
Phase 1 (Data Foundation & Auth Architecture) and Phase 2 (Mobile App Core).

---

### Pitfall 2: Dealer Minimum Bulk Quantity Bypass

**What goes wrong:**
A dealer places an order for a single unit of a commercial RO plant or membrane at the wholesale rate, bypassing the required minimum wholesale volume (e.g. `minBulkQty = 5`).

**Why it happens:**
Pricing logic uses `wholesalePrice` purely based on `userRole === 'dealer'`, without verifying `cartQuantity >= minBulkQty`.

**How to avoid:**
In the cart and pricing utility, enforce that `wholesalePrice` only applies if `quantity >= minBulkQty`. If quantity is below the minimum threshold, display a clear warning prompt to increment quantity to meet the bulk requirement, or calculate at `retailPrice`.

**Warning signs:**
Cart total calculates wholesale price on 1 unit when `minBulkQty` is 5 or 10.

**Phase to address:**
Phase 2 (Mobile App E-Commerce Flow).

---

### Pitfall 3: Firebase Real-Time Listener Memory Leaks in Next.js & React Native

**What goes wrong:**
Attaching Firestore `onSnapshot` listeners inside React components without returning the unsubscribe cleanup function causes multiple redundant active WebSocket connections, high read billing, and stale re-render loops.

**Why it happens:**
`useEffect` hooks that call `onSnapshot` forget `return () => unsubscribe()`.

**How to avoid:**
Always store the unsubscribe handle returned by `onSnapshot` and invoke it in the `useEffect` cleanup return.

**Warning signs:**
React console warnings regarding unmounted component updates; Firestore read quotas escalating rapidly.

**Phase to address:**
Phase 2 (Mobile App) and Phase 3 (Admin Web Dashboard).

---

### Pitfall 4: Razorpay Test Mode Verification Failure in Client-Side Checkout

**What goes wrong:**
Orders are marked as paid before Razorpay verifies the payment signature or callback, or checkout crashes on Android because deep-linking/web checkout handlers are missing.

**Why it happens:**
In React Native, native Razorpay bridges require specific Gradle/SDK configs, or test credentials fail to initialize standard webview fallbacks.

**How to avoid:**
Provide a clean Razorpay Test Mode checkout handler with mock transaction fallbacks when running in Expo Go or non-native builds, ensuring zero blockers during development testing.

**Warning signs:**
App crashes or freezes when clicking "Pay with Razorpay".

**Phase to address:**
Phase 2 (Mobile App Checkout).

---

### Pitfall 5: Nominatim Rate Limiting & User Agent Requirements

**What goes wrong:**
OpenStreetMap Nominatim address search returns HTTP 403 Forbidden or fails silently.

**Why it happens:**
Nominatim strictly requires a custom `User-Agent` header and limits requests to 1 query per second.

**How to avoid:**
Include a distinct `User-Agent: CalifncoWaterPurifierApp/1.0` header in fetch calls, debounce search input by 500ms, and allow manual address entry with fallback coordinates.

**Warning signs:**
Address search works once then fails on rapid typing.

**Phase to address:**
Phase 2 (Mobile App Checkout & Address Picker).
