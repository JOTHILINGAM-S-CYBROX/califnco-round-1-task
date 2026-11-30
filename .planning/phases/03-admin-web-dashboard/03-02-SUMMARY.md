# Plan 03-02 Summary: Dealer Approval Desk & Service Desk Operations

**Phase:** 03-admin-web-dashboard
**Plan:** 02
**Status:** Completed
**Execution:** Inline / Wave 2

## Deliverables Produced

1. **Dealer Approval Desk (`admin-web/components/DealerApprovalDesk.tsx`)**:
   - Subscribes in real-time via `onSnapshot` to the Firestore `/users` collection with filter `where('role', '==', 'dealer')`.
   - Dynamic tab counters for `All Dealers`, `Pending Review`, and `Verified`.
   - Displays dealer company name, email, phone, and current verification status badge (`VERIFIED WHOLESALE` vs `PENDING VERIFICATION`).
   - One-click toggle to approve dealer (`isApproved: true`) or revoke wholesale access (`isApproved: false`).
   - Immediate cross-app synchronization: once an admin approves a dealer here, the dealer's mobile app instantly detects `isApproved === true` on their next session/sync and unlocks wholesale catalog pricing and the wholesale cart rules.

2. **Service & Maintenance Desk Manager (`admin-web/components/ServiceDeskManager.tsx`)**:
   - Real-time `onSnapshot` listener on the Firestore `/serviceRequests` collection.
   - Comprehensive status tabs with live badge counters: `All`, `Submitted`, `Scheduled`, `In Progress`, `Completed`, `Cancelled`.
   - Real-time search by customer name, phone number, purifier model, or issue type.
   - Detailed ticket display featuring:
     - Ticket Reference ID
     - Purifier model name and issue category badge (Filter Replacement, Low Water Pressure, Leakage / Dripping, etc.)
     - Customer name, contact telephone (with `tel:` click-to-call link), preferred appointment slot, and issue notes.
   - Live status transition dropdown: updating the status immediately propagates to the user's mobile app "Service Desk" screen.

3. **Admin Dashboard Assembly Page (`admin-web/app/dashboard/page.tsx`)**:
   - Assembles `Navbar`, `StatsOverview`, and a 3-tab navigation bar (`Live Orders Desk`, `Dealer Verification Desk`, `Service Desk Operations`).
   - Integrated tab switching from both the top tab bar and metric card clicks in `StatsOverview`.
   - Strict adherence to the clean light theme design guidelines: `#F8FAFC` background, `#FFFFFF` pure white card containers, sky-blue (`#0284C7`) and emerald (`#10B981`) accent styling. NO dark mode classes.
