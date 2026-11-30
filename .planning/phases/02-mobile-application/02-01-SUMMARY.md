# Plan 02-01 Summary: Mobile Navigation, Catalog, Dual Pricing & Image Lightbox

**Phase:** 02-mobile-application
**Plan:** 01
**Status:** Completed
**Execution:** Inline / Wave 1

## Deliverables Produced

1. **Catalog Service (`mobile-app/src/services/catalogService.ts`)**:
   - Accesses verified 55-item water purifier catalog across 5 categories ("Purifiers", "Dispensers", "Pumps", "Filters", "Spares").
   - Implements live Firestore syncing with local fallback.
   - Dynamic search query filtering by model title, category, and specifications.

2. **Image Zoom Lightbox Modal (`mobile-app/src/components/ImageZoomModal.tsx`)**:
   - High-performance modal with gesture-driven pinch-to-zoom (`ScrollView` with `maximumZoomScale={3.5}`, `minimumZoomScale={1.0}`).
   - Category chip, title header, smooth close button (`✕`), and two-finger zoom instruction hint.

3. **Dual-Role Pricing Product Card (`mobile-app/src/components/ProductCard.tsx`)**:
   - Clean light theme card (`#FFFFFF`) with subtle border (`#E2E8F0`) and soft shadow on `slate-50` background.
   - Retail Customer View: Prominent retail price (`₹XX,XXX`) in sky-blue.
   - Approved Dealer View: Wholesale price in emerald with strikethrough retail price, savings percentage tag, and "Min Bulk Qty: X units" badge.
   - Tap-to-zoom overlay button triggering `ImageZoomModal`.

4. **Screen Components**:
   - `LoginScreen.tsx`: Clean email/password inputs with instant demo quick-switch buttons (Retail Customer, Verified Dealer, Pending Dealer).
   - `RegisterScreen.tsx`: Role selector toggle (Retail Customer vs Wholesale Dealer) with clear dealer approval notice.
   - `CatalogScreen.tsx`: 5 category tabs + "All", live search bar, product count, and `ProductCard` list.
   - `ProductDetailScreen.tsx`: Hero image, specifications table, warranty assurance, and role-based wholesale calculator.

5. **Navigation Architecture (`mobile-app/src/navigation/RootNavigator.tsx`)**:
   - Evaluates auth and approval state:
     - Unauthenticated → `AuthStack`
     - Unapproved Dealer → `PendingApprovalScreen`
     - Authenticated → `MainTabs` (`Catalog`, `Cart`, `Orders`, `ServiceDesk`, `Profile`)
