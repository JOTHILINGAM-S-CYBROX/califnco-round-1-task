# Stack Research

**Domain:** Water Purifier E-Commerce, Wholesale & Service Automation System
**Researched:** 2026-11-30
**Confidence:** HIGH

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| React Native / Expo | Expo SDK 51+ / RN 0.74+ | Cross-platform mobile app (/mobile-app) | Rapid development, fast refresh, native Android deployment support, easy asset/icon bundling |
| Next.js | 14.2+ (App Router) | Admin Web Dashboard (/admin-web) | React Server Components, clean App Router architecture, instant Vercel deployment, zero-config SSR |
| Tailwind CSS | 3.4+ | Admin Web & UI styling | Rapid utility-first styling matching clean light theme (pure white cards, slate-50 background, sky-blue/emerald accents) |
| Firebase Client SDK | 10.12+ | Web & Mobile Auth, Firestore, FCM | Real-time `onSnapshot` listeners, cross-platform auth persistence, seamless document queries |
| firebase-admin | 12.0+ | Database Seeding Script (/seed-script) | Elevated backend privileges to seed 55 products with categories and wholesale pricing |
| Node.js | 20+ LTS | Runtime environment for seed script & dev tooling | Modern ESM/CommonJS support, stable performance |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Lucide React / Lucide React Native | Latest | UI Icons | Clean, modern iconography matching the light theme |
| react-native-image-viewing | Latest | Mobile Image Zoom Lightbox | High-performance gesture-driven pinch-to-zoom modal for product imagery |
| Nominatim OpenStreetMap API | v1 (REST) | Address search & geocoding | Free, open-source location search without costly Google Maps API billing |
| Razorpay Checkout JS / React Native | Latest (Test Mode) | Payment Gateway Integration | Standard Indian payment gateway supporting UPI, Cards, NetBanking in test mode |
| EmailJS REST / SDK | Latest | Order confirmation emails | Serverless client-side email dispatch for immediate order & service alerts |
| TextBee SMS API | Latest (REST) | SMS notification gateway | Automated SMS dispatch to customers and admins upon order and status changes |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| TypeScript | 5.4+ | Strict type safety for Firestore models (User, Product, Order, ServiceRequest) |
| PostCSS / Autoprefixer | Latest | CSS compilation for Next.js Tailwind setup |

## Installation

```bash
# Mobile App (/mobile-app)
cd mobile-app
npx create-expo-app . --template blank-typescript
npx expo install firebase react-native-image-viewing lucide-react-native @react-navigation/native @react-navigation/native-stack

# Admin Web (/admin-web)
cd ../admin-web
npx create-next-app@latest . --typescript --tailwind --app --eslint --no-src-dir
npm install firebase lucide-react

# Seed Script (/seed-script)
cd ../seed-script
npm init -y
npm install firebase-admin dotenv
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Next.js App Router | Vite + React SPA | Use Vite if no SSR/SEO or server routes are needed. Next.js was specifically requested and offers seamless Vercel deployment. |
| OpenStreetMap Nominatim | Google Places API | Use Google Places if street-level autocomplete with billing is explicitly required. Nominatim is cost-effective and open. |
| Firebase Auth & Firestore | Supabase (PostgreSQL) | Use Supabase for complex relational SQL joins. Firebase was specified with native real-time `onSnapshot`. |

## What NOT to Use

- **Dark Mode CSS toggles**: The design contract strictly specifies a clean, crisp multi-color light theme (pure white cards, slate-50 background, sky-blue/emerald accents, NO dark mode).
- **Heavy Gradients**: Keep cards and backdrops flat and crisp to maintain professional clarity.
- **Complex LLM Chatbot Libraries (LangChain, etc.)**: User explicitly confirmed deferring in-app AI conversational chat to focus strictly on e-commerce and notification automation.
