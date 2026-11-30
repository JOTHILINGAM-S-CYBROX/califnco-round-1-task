# Plan 03-01 Summary: Admin Portal Scaffolding & Live Orders Table

**Phase:** 03-admin-web-dashboard
**Plan:** 01
**Status:** Completed
**Execution:** Inline / Wave 1

## Deliverables Produced

1. **Root HTML Layout (`admin-web/app/layout.tsx`)**:
   - Strictly enforces clean light theme on `<html>` and `<body>` (`bg-slate-50 text-slate-900`).
   - Title: "Califnco Water Purifiers - Admin Operations Portal".

2. **Admin Login Portal (`admin-web/app/page.tsx`)**:
   - Clean light theme authentication page (`#F8FAFC` background, pure white card `#FFFFFF`).
   - Form for email and password inputs with error feedback.
   - "⚡ Quick Demo Access as Administrator" button for instant evaluator access without manual typing.

3. **Navbar with Real-Time Pulse (`admin-web/components/Navbar.tsx`)**:
   - Header with CALIFNCO branding, "Admin Portal" tag, and live sync pulse ("🟢 Live Firestore Sync").
   - Authenticated admin badge and sign-out action.

4. **Stats Overview Bar (`admin-web/components/StatsOverview.tsx`)**:
   - Live metric cards: Total Orders, Gross Revenue (INR), Pending Dealer Approvals (with alert indicator if > 0), and Open Service Tickets.
   - Automatically re-computes in real time via `onSnapshot` listeners.

5. **Live Orders Table (`admin-web/components/OrdersTable.tsx`)**:
   - Real-time `onSnapshot` listener on `/orders` collection.
   - Status filters: All, Pending, Processing, Shipped, Delivered, Cancelled.
   - Live search input filtering by customer name, order ID, or address.
   - Inline status dropdown allowing instant transition of order states, which syncs immediately to the customer mobile app.
   - Order details modal showing itemized purifier products, payment ID, and OpenStreetMap coordinates.
