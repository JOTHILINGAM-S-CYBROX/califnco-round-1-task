# Feature Research

**Domain:** Water Purifier E-Commerce, Wholesale & Service Automation System
**Researched:** 2026-11-30
**Confidence:** HIGH

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Email & Password Authentication | Basic access control for accounts | LOW | Handled via Firebase Auth with role stored in Firestore `/users` |
| Product Catalog & Category Tabs | Users must browse purifiers, dispensers, pumps, filters, spares | MEDIUM | 5 category filters: "Purifiers", "Dispensers", "Pumps", "Filters", "Spares" |
| Search & Filter | Quick lookup of specific water purifier models or replacement parts | LOW | Client-side and Firestore query filtering |
| Shopping Cart & Quantity Controls | Adding items to cart, modifying quantities | MEDIUM | Dynamic recalculation based on role (retail vs wholesale bulk minimums) |
| Order Checkout & Address Search | Completing purchase and specifying delivery location | MEDIUM | OpenStreetMap Nominatim search for location text + lat/lng coordinates |
| Payment Gateway Integration | Seamless payment processing | MEDIUM | Razorpay Test Mode modal/webview integration |
| Order History & Real-Time Status | Users need to know if orders are placed, processing, shipped, or delivered | LOW | Firestore `onSnapshot` real-time listeners |
| Service Booking Desk | Water purifier customers regularly need filter changes, repairs, and annual maintenance | MEDIUM | Service ticket form with product name, issue type, and preferred date |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Dual-Role Pricing (Retail vs Wholesale) | Dealers get discounted wholesale pricing when meeting minimum bulk quantity | MEDIUM | Enforced in mobile app UI and cart validation |
| Dealer Approval Gateway | Protects wholesale margins by verifying legitimate B2B dealers | MEDIUM | Dealer registrations default to `isApproved: false`, blocking purchases until admin verifies |
| Admin Real-Time Operations Portal | Instant visibility into orders, service tickets, and dealer approval queues | MEDIUM | Next.js dashboard with instant toggle for dealer approval and order status updates |
| Image Zoom Lightbox Modal | Detailed inspection of purifier filters, membrane housings, and machine specs | LOW | Pinch-to-zoom interactive viewer on product detail cards |
| Automated Dual Notifications | Fast multi-channel alerts to reduce missed orders and service delays | MEDIUM | EmailJS order confirmations + TextBee SMS dispatch |
| Clean Crisp Light Theme | Enhances clarity, trust, and cleanliness appropriate for drinking water products | LOW | Slate-50 background, pure white cards, sky-blue/emerald accents |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Dark Theme Toggle | Popular in consumer apps | Clashes with the clean, medical-grade water purification aesthetic and creates visual inconsistency | Strict crisp light theme with high-contrast text and sky-blue/emerald highlights |
| Over-complicated Conversational LLM Bot | High AI hype | Prone to hallucinations, high token latency, delays core checkout flow | Automated EmailJS + TextBee triggers and structured service desk issue types |
| Full Native Map Engine (Heavy SDK) | Native maps feel rich | High bundle size, requires Google API credit cards and complex Android build keys | OpenStreetMap Nominatim REST search with clean coordinates preview |

## Feature Dependencies

```
[Firebase Auth]
    └──requires──> [User Registration (Role Selection: Customer / Dealer)]
                       └──requires──> [Firestore /users document creation]

[Dealer Wholesale Pricing]
    └──requires──> [Admin Approval (isApproved: true)]
                       └──requires──> [Admin Web Dealer Desk]

[Order Placement]
    └──requires──> [Cart Validation (Bulk Qty for Dealers)]
    └──requires──> [Delivery Address (OpenStreetMap)]
    └──requires──> [Razorpay Checkout]
                       └──triggers──> [Firestore /orders creation]
                       └──triggers──> [EmailJS Confirmation]
                       └──triggers──> [TextBee SMS Alert]

[Service Booking]
    └──triggers──> [Firestore /serviceRequests creation]
    └──triggers──> [Admin Service Desk update]
```

### Dependency Notes

- **Dealer Wholesale Pricing requires Admin Approval:** Unapproved dealers must see a "Pending Approval" state; wholesale discounts and bulk order placement remain locked until `isApproved === true`.
- **Order Placement triggers Notifications:** Once Razorpay returns a successful `paymentId`, the order document is written to Firestore, followed immediately by EmailJS and TextBee notification dispatches.
- **Service Booking links to Admin Service Desk:** Real-time Firestore `onSnapshot` ensures the admin sees new service inquiries without refreshing the page.
