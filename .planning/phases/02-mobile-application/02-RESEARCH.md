# Phase 2: Mobile Application - Research

**Phase:** 02
**Researched:** 2026-11-30
**Confidence:** HIGH

## Technical Approach & Architecture

### 1. Navigation Architecture
- **RootNavigator**:
  - Checks `user` from `useAuth()`:
    - If `!user`: Render `AuthStack` (LoginScreen, RegisterScreen with role picker).
    - If `user.role === 'dealer' && !user.isApproved`: Render `PendingApprovalScreen`.
    - If `user`: Render `MainTabs` (Catalog, Cart with badge counter, Orders, Service Desk, Profile).
- Styled with pure white tab bars (`#FFFFFF`), active tint `sky-600` (`#0284C7`), inactive tint `slate-400` (`#94A3B8`), and border `slate-200` (`#E2E8F0`).

### 2. High-Performance Image Zoom Lightbox Modal
- To guarantee zero native crash risks in Expo and universal compatibility across Android, iOS, and Web:
  - Implement `ImageZoomModal.tsx` utilizing a React Native `Modal` with gesture-enabled `ScrollView` (`maximumZoomScale={3}`, `minimumZoomScale={1}`, `showsHorizontalScrollIndicator={false}`, `showsVerticalScrollIndicator={false}`).
  - Include floating top-right close icon (`X`) with smooth backdrop touch-to-dismiss.
  - Display product title, category tag, and zoom instruction ("Pinch to zoom / double tap").

### 3. OpenStreetMap (Nominatim) Address Search
- Endpoint: `https://nominatim.openstreetmap.org/search?format=json&q={encodeURIComponent(query)}&addressdetails=1&limit=5`
- Headers: `User-Agent: CalifncoWaterPurifierApp/1.0 (support@califnco.com)`
- Debounce: 500ms between keystrokes to ensure compliance with Nominatim Fair Use Policy.
- Results extract: `display_name`, `lat`, `lon`, and city/state components.
- Fallback: Manual address entry with default coordinates (e.g., Chennai / Bangalore / Delhi center) if network is unreachable.

### 4. Razorpay Test Mode Integration
- Key ID: `rzp_test_...`
- Flow:
  1. Validate cart items and address.
  2. Compute total amount in paise (`amount * 100`).
  3. Trigger Razorpay checkout modal or simulated test modal in Expo.
  4. On success, receive `razorpay_payment_id` (e.g. `pay_test_923847293847`).
  5. Write order to Firestore `/orders` collection with status `"Pending"`.
  6. Clear cart and navigate to Order Confirmation / History screen.

### 5. Automated Multi-Channel Notifications (EmailJS & TextBee)
- **EmailJS**:
  - REST Endpoint: `https://api.emailjs.com/api/v1.0/email/send`
  - Payload: `{ service_id, template_id, user_id, template_params: { to_name, to_email, order_id, order_total, items_list } }`
- **TextBee SMS API**:
  - REST Endpoint: `https://api.textbee.dev/api/v1/gateway/devices/{DEVICE_ID}/sendSMS`
  - Headers: `x-api-key: {TEXTBEE_API_KEY}`
  - Payload: `{ recipients: [customer_phone, admin_phone], message: "Califnco Alert: Order #{orderId} of Rs.{total} confirmed! Delivery to {address}." }`
- Provide automatic mock simulation when external API keys are not supplied.

## Pitfalls & Mitigations
- **Pitfall**: Nominatim 403 Forbidden without User-Agent.
  - **Mitigation**: Strictly pass a descriptive `User-Agent` header.
- **Pitfall**: Dealer purchasing wholesale without meeting `minBulkQty`.
  - **Mitigation**: In `CartContext`, verify `item.quantity >= item.product.minBulkQty`. If below minimum, calculate item at retail price and show an amber prompt: "Add X more units to unlock wholesale price (₹Y/unit)".
