# Califnco Water Purifier Project Instructions

## Project Overview
Califnco Water Purifier E-Commerce & AI Automation system:
- `/mobile-app`: React Native (Expo) Android app for Customers & Wholesale Dealers.
- `/admin-web`: Next.js (App Router + Tailwind CSS) Admin Portal for order management, dealer approval, and service desk.
- `/seed-script`: Node.js firebase-admin script to seed 55 water purifier products.
- Shared Firebase: Authentication (Email/Password), Firestore (real-time `onSnapshot`), FCM.

## UI & Architecture Standards
- Strict clean, crisp multi-color light theme:
  - Pure white cards (`#FFFFFF`)
  - Slate-50 background (`#F8FAFC`)
  - Sky-blue (`#0284C7`) and emerald (`#10B981`) accents
  - NO dark mode
  - NO heavy gradients
  - Smooth micro-animations and image zoom lightbox modal.
  - NEVER render internal infrastructure names, SDK/vendor names (Firebase, Firestore, Cloudinary, EmailJS, TextBee), sync status pills, or 'Configure / Setup Now' banners anywhere in the user-facing mobile app or admin web UI.
  - NEVER include 'Demo Login' buttons, mock auth bypasses, '+ Simulate Order / Application / Ticket' generator buttons, simulated payment/SMS stubs, hardcoded trend percentages, or internal SDK/infrastructure labels (Firebase, Firestore, Cloudinary, EmailJS, TextBee, Synced, Setup Now) anywhere in the mobile app or admin web panel.

## GSD Workflow Rules
- Project planning state is tracked under `.planning/`.
- Refer to `.planning/STATE.md` and `.planning/ROADMAP.md` for current progress and next steps.

## Token Optimization Rules
- Always target only the exact file paths requested, never run broad directory scans across ignored paths, and keep edits direct without spawning multi-agent planning loops for single-task updates.
