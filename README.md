# 💧 Califnco Water Purifiers — Full-Stack E-Commerce, B2B Wholesale & Service Platform

> **A complete multi-platform water purification commerce, B2B dealership, and doorstep service automation ecosystem** — connecting **Retail Customers**, **Wholesale Dealers**, and **Operations Administrators** in real time.

---

## 📖 What Is This Application?

**Califnco Water Purifiers** is an end-to-end digital commerce and after-sales service platform built for selling, distributing, and servicing water purification hardware and components across **5 product categories**:

- **Purifiers** (Domestic RO+UV+UF+TDS systems, Alkaline mineral purifiers, Under-sink & Tankless models, Commercial 25/50/100 LPH RO plants)
- **Dispensers** (Hot/Cold/Normal RO dispensers, Touchless infrared dispensers, SS-304 commercial water coolers)
- **Pumps** (Domestic & commercial 50–600 GPD booster pumps, rotary vane, self-priming, and multistage pumps)
- **Filters** (Spun sediment, GAC, CTO carbon block, 80/100 GPD RO membranes, Alkaline & Copper+Zinc cartridges, UV lamps, Big Blue filters)
- **Spares** (SMPS power adapters, solenoid valves, LPS/HPS switches, ASOV valves, membrane housings, brass TDS controllers, quick-connect kits)

The workspace is organized into three modules backed by a shared cloud database:

| Module | Directory | Audience | Purpose |
| :--- | :--- | :--- | :--- |
| **Mobile App** | [`/mobile-app`](./mobile-app) | Retail Customers & Wholesale Dealers | Guest & authenticated shopping, bulk B2B ordering, live order tracking, deep-linked sharing, and doorstep service desk |
| **Admin Web Portal** | [`/admin-web`](./admin-web) | Operations & Admin Team | Real-time order dispatch, dealer verification, catalog & Cloudinary media management, spares inventory, and service desk |
| **Database Seeders** | [`/seed-script`](./seed-script) | Setup / DevOps | CLI scripts to seed 55 catalog products, create admin accounts, and populate 330 verified product reviews |

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph Clients
        M["Mobile App<br/>(React Native + Expo)"]
        W["Admin Web Portal<br/>(Next.js 14 + Tailwind CSS)"]
        S["Seed Scripts<br/>(Node.js)"]
    end

    subgraph Firebase["Backend (Firebase)"]
        FA["Firebase Authentication<br/>(Email / Password)"]
        FS["Cloud Firestore<br/>(Real-time onSnapshot & Transactions)"]
        PN["Expo Push / FCM Tokens<br/>(users/{uid}.fcmToken)"]
    end

    subgraph Integrations["External Services & APIs"]
        CL["Cloudinary<br/>(Unsigned WebP Product Media)"]
        TB["TextBee API<br/>(Android SMS Gateway)"]
        EJ["EmailJS API<br/>(Order Confirmation Emails)"]
        OSM["OpenStreetMap Nominatim + Leaflet<br/>(Geocoding & Pin-Drop Map)"]
        PAY["Stripe Sandbox Checkout<br/>(Card & UPI Payment Flow)"]
    end

    M <-->|Auth & Live Sync| FA
    M <-->|Products, Orders, Reviews, Tickets| FS
    W <-->|Admin Auth Gate| FA
    W <-->|Real-time Operations| FS
    S -->|Seed Catalog, Admin, Reviews| FS

    W -->|Pre-compressed WebP Upload| CL
    M -->|Order & Service SMS| TB
    M -->|Order Receipt Emails| EJ
    M -->|Address Search & Reverse Geocode| OSM
    M -->|Test Payment Validation| PAY
    M -->|Token Registration & Alerts| PN
```

---

## 🛠️ Tech Stack & Integrations

### 1. Mobile App Tech Stack (`/mobile-app`)
| Layer | Technology |
| :--- | :--- |
| **Framework & Runtime** | React Native `0.88.1`, Expo SDK `58`, React `19.3`, TypeScript `6` |
| **Navigation & Deep Linking** | `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `expo-linking` (`califnco://`) |
| **Local Storage & Caching** | `@react-native-async-storage/async-storage` (guest cart persistence, SWR product catalog cache, saved delivery address, notification preferences) |
| **Maps & Geolocation** | `react-native-webview` (embedded Leaflet interactive map), `expo-location` (GPS coordinates), OpenStreetMap Nominatim API |
| **Media, Sharing & Files** | `expo-file-system` (`File`, `Paths`), `expo-sharing`, `expo-clipboard`, `react-native-image-viewing` |
| **Notifications & UI** | `expo-notifications`, `expo-device`, `expo-status-bar`, `@expo/vector-icons` (`Ionicons`), `react-native-safe-area-context` |

### 2. Frontend / Admin Web Tech Stack (`/admin-web`)
| Layer | Technology |
| :--- | :--- |
| **Framework & Language** | Next.js `14.2.5` (App Router), React `18.3.1`, TypeScript `5.4.5` |
| **Styling & Icons** | Tailwind CSS `3.4.4`, `lucide-react`, `clsx`, `tailwind-merge` |
| **Client-Side Image Pipeline** | Custom HTML5 Canvas optimizer (`lib/imageOptimizer.ts`) resizing images to `~1.55 MP` (`< 2.0 MP`, target `< 350 KB`) WebP before upload |

### 3. Backend & Database Layer
| Component | Details |
| :--- | :--- |
| **Authentication** | **Firebase Authentication** (Email/Password) with React Native `AsyncStorage` persistence (`getReactNativePersistence`) |
| **Database** | **Cloud Firestore** (`products`, `orders`, `service_requests` / `serviceRequests`, `reviews`, `users`) with real-time `onSnapshot` listeners and atomic `runTransaction` stock deductions |
| **Seed & CLI Tooling** | Node.js ESM scripts (`seed.js`, `seedAdmin.js`, `seedProductReviews.js`, `test-seed.js`) using `firebase` SDK |

### 4. All External Services & Tools Used
| Service / Tool | Where Used | Purpose |
| :--- | :--- | :--- |
| **Firebase Auth & Cloud Firestore** | Mobile, Admin Web, Seed Script | Role-based authentication (`customer`, `dealer`, `admin`), live inventory, order sync, dealer approval gating, and verified reviews |
| **TextBee SMS Gateway** (`api.textbee.dev`) | Mobile App (`notifications.ts`) | Dispatches live SMS alerts to the customer's phone when an order is placed or a service ticket is created |
| **EmailJS** (`api.emailjs.com`) | Mobile App (`notifications.ts`) | Sends formatted order confirmation emails (`order_id`, `order_total`, `item_count`, `delivery_address`) after checkout |
| **Cloudinary** (`api.cloudinary.com`) | Admin Web (`cloudinary.ts`) | Stores 1–8 optimized WebP product images per SKU using direct unsigned browser uploads (`califnco/<sku>` folder) |
| **OpenStreetMap Nominatim + Leaflet** | Mobile App (`osmService.ts`, `CheckoutScreen.tsx`) | Forward address autocomplete (`countrycodes=in`), reverse geocoding, and draggable map pin-drop delivery selection |
| **Expo Notifications / FCM** | Mobile App (`pushService.ts`, `AuthContext.tsx`) | Registers device tokens to `users/{uid}.fcmToken` and triggers local alerts on live order status updates & dealer approval |
| **Stripe Sandbox Payment Flow** | Mobile App (`razorpayService.ts`, `RazorpayCheckoutModal.tsx`) | Validates 16-digit Luhn cards & UPI handles (`name@upi`) and generates `pi_test_...` transaction IDs in sandbox mode |
| **Expo FileSystem, Sharing, Linking & Clipboard** | Mobile App (`ProductDetailScreen.tsx`, `RootNavigator.tsx`) | Downloads product photos to cache, copies deep-link captions, shares images to WhatsApp/Instagram/Telegram, and opens `califnco://product/:productId` |

---

## 🖥️ Admin Web Panel — How It Works (`/admin-web`)

The Admin Operations Portal is a light-mode Next.js dashboard gated strictly to administrator accounts.

1. **Admin Authentication Gate (`/`)**:
   - Admins sign in via Firebase Email/Password (`app/page.tsx`).
   - The app verifies `users/{uid}.role === 'admin'` in Firestore; non-admin users are immediately signed out with an access-denied alert.
   - Pre-seeded admin accounts can be created via `seed-script/seedAdmin.js`.

2. **Real-Time Operations Dashboard (`/dashboard`)**:
   - **Live KPI Cards (`StatsOverview.tsx`)**: Displays total dispatched orders, gross revenue (`₹`), pending dealer applications, and active service tickets—each clickable to jump directly to its tab.
   - **Global Search Bar (`Header.tsx`)**: Searches simultaneously across orders, products, dealers, and service tickets and focuses directly on the selected record.

3. **Core Admin Workflows**:
   - **Orders Management (`OrdersTable.tsx`)**:
     - View all customer and wholesale dealer orders sorted newest-first, filter by status (`Pending`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), and paginate (`10` / `25` / `50`).
     - Open the order inspector modal to verify itemized products, payment ID, and pinned OpenStreetMap delivery coordinates (`lat`, `lng`).
     - Update order status in real time—instantly updating the customer's mobile **Order Tracking Timeline** and unlocking verified **Rate & Review** / **Service Desk** eligibility when marked **`Delivered`**.
   - **Wholesale Dealer Approval Desk (`DealerApprovalDesk.tsx`)**:
     - Filter dealer sign-ups by `All`, `Pending`, or `Approved`.
     - One-click **Approve** or **Revoke** updates `users/{uid}.isApproved` in Firestore—immediately unlocking the dealer's mobile app and triggering an approval notification.
   - **Catalog Operations & Media Pipeline (`CatalogOverview.tsx` & `ProductModals.tsx`)**:
     - Create, view, edit, or delete products across all 5 categories (`Purifiers`, `Dispensers`, `Pumps`, `Filters`, `Spares`) with separate **Retail Price**, **Wholesale Price**, and **Minimum Bulk Quantity (`minBulkQty`)**.
     - Upload **1 to 8 images per product**: photos are automatically resized (`~1.55 MP`) and converted to compact WebP in the browser (`imageOptimizer.ts`) before uploading to Cloudinary (`cloudinary.ts`).
   - **Warehouse Spares & Filters (`WarehouseSpares.tsx`)**:
     - Dedicated inventory console for `Spares`, `Filters`, and `Pumps` with `All` / `Low Stock (≤ 10)` / `Healthy` filters and quick `+` / `-` stock adjustments.
   - **Service Desk Manager (`ServiceDeskManager.tsx`)**:
     - View incoming service requests, search by ticket ID, customer, phone, product, or issue type, and update technician dispatch statuses.

---

## 🏢 Mobile App for Wholesale Dealers (A–Z Guide)

Wholesale Dealers use the exact same mobile app with B2B verification, tiered bulk pricing, and business profile tools unlocked automatically upon approval.

### How the Wholesale Dealer Flow Works
1. **Guest Browsing**: Dealers can open the app immediately as a guest to inspect all 55+ products, technical specifications, and retail prices without a forced login wall.
2. **Dealer Registration (`RegisterScreen`)**: Selecting **Wholesale Dealer** creates a Firebase Auth user + `users/{uid}` document with `role: 'dealer'` and `isApproved: false`.
3. **Verification Gate (`PendingApprovalScreen`)**: Unapproved dealers are cleanly gated on `PendingApprovalScreen` with a **Check Verification Status** button and **Sign Out** option while Califnco Admin reviews their application.
4. **Live Approval Unlock**: As soon as Admin sets `isApproved: true` in the Admin Web Portal, `AuthContext`'s live `onSnapshot` listener automatically unlocks the full app and triggers a **"Wholesale Account Approved!"** notification—no app restart required.
5. **Dual-Pricing & Bulk Thresholds (`ProductCard`, `ProductDetailScreen`, `CartContext`)**:
   - Approved dealers see a **`✓ WHOLESALE`** header pill, **`WHOLESALE B2B`** badges, wholesale unit prices, strikethrough retail prices, `%` savings tags, and **`Min Bulk Qty`** requirements on every product.
   - In **Cart (`CartScreen`)**, if quantity is below `minBulkQty`, an interactive banner prompts: *"Add X more units to unlock wholesale price of ₹..."*. Once the threshold is met, `CartContext` automatically switches the item to `wholesalePrice` and computes total wholesale savings.
   - If a dealer added items to their cart *before* signing in, `CartContext` preserves the `AsyncStorage` cart across login and immediately recalculates wholesale pricing.
6. **Checkout, Tracking, Reviews & Service (`CheckoutScreen`, `OrdersScreen`, `ServiceDeskScreen`, `ProfileScreen`)**:
   - Same seamless OpenStreetMap pin-drop + GPS checkout, live 4-step order tracking timeline, `Delivered`-gated verified reviews, and in-app/offline service booking.
   - **Edit Profile (`ProfileScreen`)** includes **Company / Business Name** and **GSTIN** fields saved to `users/{uid}`.

### Wholesale Dealer Features (A–Z)
- **A**utomatic bulk-tier price recalculation when `quantity >= minBulkQty`
- **B**2B registration with verification gate (`PendingApprovalScreen`)
- **C**ompany & GSTIN profile management in `ProfileScreen`
- **D**eep-link product sharing (`califnco://product/:id`) with cached image attachment
- **E**mailJS order confirmation receipts & TextBee SMS dispatch alerts
- **F**ast stale-while-revalidate (SWR) catalog caching with live stock sync
- **G**PS + OpenStreetMap draggable pin-drop delivery selection
- **I**nteractive fullscreen pinch/double-tap image zoom lightbox
- **L**ive dealer approval unlock via Firestore `onSnapshot`
- **M**inimum bulk quantity (`minBulkQty`) progress guidance in Cart
- **O**rder History with visual 4-step tracking timeline (`#CAL-XXXXXX`)
- **R**eal-time stock cap enforcement preventing overselling at checkout
- **S**ervice Desk support for both delivered in-app purchases & external units
- **W**holesale savings breakdown banner in Cart & Checkout

---

## 🛒 Mobile App for Retail Customers (A–Z Guide)

Retail Customers enjoy a zero-friction shopping experience from first launch through delivery, post-delivery feedback, and ongoing purifier maintenance.

### How the Retail Customer Flow Works
1. **Zero-Login Guest Browsing (`CatalogScreen` & `ProductDetailScreen`)**:
   - Opens directly into the 5-tab storefront (`Catalog`, `Cart`, `Orders`, `Service Desk`, `Profile`).
   - Browse live Firestore products, filter across categories (`All`, `Purifiers`, `Dispensers`, `Pumps`, `Filters`, `Spares`), search by keyword, inspect fullscreen zoomable product images, read verified buyer reviews (2 shown initially with **More Reviews** toggle), and explore **You May Also Like** recommendations.
2. **Deep-Linked Sharing (`ProductDetailScreen`)**:
   - Tap the header **Share** icon to download the product photo, copy the formatted caption + `califnco://product/:id` deep link to the clipboard, and share directly to WhatsApp, Instagram, Telegram, or Email. Opening the link launches the app straight into that product.
3. **Persistent Guest Cart (`CartScreen` & `CartContext`)**:
   - Add items as a guest; quantities and live stock validation persist in `AsyncStorage` across app restarts and screen changes.
4. **Seamless Checkout Login Continuation (`CartScreen` → `LoginScreen`/`RegisterScreen` → `CheckoutScreen`)**:
   - Tapping **Proceed to Checkout** while signed out routes to the cardless **Welcome Back** / **Create Your Account** screens with `redirectTo: 'Checkout'`.
   - Immediately upon signing in or creating a customer account, the user is returned straight to **`CheckoutScreen`** with their entire cart preserved.
5. **Map Pin-Drop Delivery & Secure Payment (`CheckoutScreen` & `RazorpayCheckoutModal`)**:
   - Search Indian addresses via OpenStreetMap autocomplete, tap **Use My Current Location** (GPS), or drag the Leaflet map pin to pinpoint the exact delivery spot.
   - Complete payment via Card or UPI in the checkout modal; an atomic Firestore transaction saves the order, deducts stock safely, clears the cart, and triggers EmailJS + TextBee SMS confirmations.
6. **Live Order Tracking & Verified-Delivery Reviews (`OrdersScreen`)**:
   - Tap any order card (`#CAL-XXXXXX`) to open the **Order Details & Live Tracking** modal featuring a 4-step visual timeline (**Order Placed** → **Processing** → **Shipped** → **Delivered**, or a **Cancelled** state banner).
   - **Share Feedback / Rate Product** unlocks strictly when `order.status === 'Delivered'`, letting customers submit 1–5 star verified reviews that recalculate the product's average `rating` and `reviewCount` in Firestore and mark the item **`Reviewed ✓`**.
7. **Real-World Water Purifier Service Desk (`ServiceDeskScreen`)**:
   - Auto-loads the customer's **`Delivered`** in-app purifiers (with thumbnail & `#CAL-XXXXXX` ref) under **My Purchased**, or lets them select **Other / Bought Offline** to pick from the catalog or type any third-party purifier model.
   - Clean dropdowns for **Service / Issue Type** (`Filter / RO Membrane Change`, `Installation / Uninstallation`, `No Water / Booster Pump Issue`, `Water Leakage`, `TDS & Taste Check`, `Annual Maintenance (AMC)`) and **Preferred Date & Time Slot**, pre-filled phone/address, SMS confirmation, and live ticket tracking (`Open`, `In Progress`, `Resolved`).
8. **Centered Profile & Preferences (`ProfileScreen`)**:
   - Cardless centered avatar hero with **Edit Profile**, **Delivery Address** pin picker, **Order History**, **Service Tickets**, **Notifications & Alerts** channel toggles (Push, SMS, Email), and **Sign Out**.

### Retail Customer Features (A–Z)
- **A**ddress autocomplete, GPS detection & draggable map pin-drop
- **B**rowse 55+ live purifiers, dispensers, pumps, filters & spares without login
- **C**ardless Sign In (`Welcome Back`) & Create Account (`+91` phone + password match)
- **D**elivered-only verified product ratings & reviews inside Orders
- **E**xact order tracking timeline with real-time admin status updates
- **F**ast 60fps `FlatList` scrolling with `React.memo` cards & SWR caching
- **G**uest cart persistence in `AsyncStorage` + direct checkout continuation after login
- **I**mage zoom lightbox + multi-image swipeable gallery on Product Detail
- **N**ative system share sheet with product photo & `califnco://` deep link
- **O**ffline & in-app purifier servicing via Service Desk dropdowns
- **P**rofile editor, saved delivery address, and Push/SMS/Email alert switches
- **S**ecure double-tap-protected payment & atomic stock checkout

---

## 🚀 Quick Local Setup

### 1. Seed Database (Optional / Initial Setup)
```bash
cd seed-script
npm install
node seed.js                # Uploads 55 products to Firestore
node seedProductReviews.js  # Populates 330 verified reviews across all 55 products
```
*(To create an admin user, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run `node seedAdmin.js`.)*

### 2. Run Admin Web Portal
```bash
cd admin-web
npm install
# Configure .env.local from .env.example (Firebase + NEXT_PUBLIC_CLOUDINARY_*)
npm run dev
```

### 3. Run Mobile App
```bash
cd mobile-app
npm install --legacy-peer-deps
# Configure .env.local from .env.example (Firebase, Stripe pk_test_..., EmailJS, TextBee)
npx expo start
```

> **Payment Sandbox Note:** Checkout uses Stripe Sandbox Test Mode (`EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...`) with 16-digit Luhn card and UPI handle validation (`pi_test_...` transaction IDs).
