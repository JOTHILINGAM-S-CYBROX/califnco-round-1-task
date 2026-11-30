# Phase 3: Admin Web Dashboard - Research

**Phase:** 03
**Researched:** 2026-11-30
**Confidence:** HIGH

## Technical Approach & Best Practices

### Next.js App Router Architecture
- Structure:
  - `app/layout.tsx`: Root HTML layout with Tailwind CSS styles, metadata, and light mode body class.
  - `app/page.tsx`: Admin login portal with credential inputs and quick evaluator login button.
  - `app/dashboard/layout.tsx`: Sidebar navigation, brand header, top stats bar, and live operational status indicator.
  - `app/dashboard/page.tsx`: Unified Command Center combining Live Orders, Dealer Approval, and Service Desk tabs.
- Mark interactive Firestore components with `'use client'`.

### Firestore Real-Time Listener Hygiene
- When using `onSnapshot` inside `useEffect`, always capture the returned unsubscribe function and return it:
  ```typescript
  useEffect(() => {
    const q = collection(db, 'orders');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // process documents
    });
    return () => unsubscribe();
  }, []);
  ```
- This prevents memory leaks and ensures active listeners stay bounded to mounted views.

### Strict Light Mode Theme Styling
- Background: `bg-slate-50` (`#F8FAFC`)
- Cards & Panels: `bg-white` (`#FFFFFF`), `border border-slate-200`, `shadow-sm`
- Primary Accents: `text-sky-600`, `bg-sky-600 hover:bg-sky-700`, `bg-sky-50 text-sky-700`
- Success / Approved Badges: `text-emerald-700 bg-emerald-50 border-emerald-200`
- Pending / Alert Badges: `text-amber-700 bg-amber-50 border-amber-200`
- Absolute prohibition against dark theme classes (`dark:...`).
