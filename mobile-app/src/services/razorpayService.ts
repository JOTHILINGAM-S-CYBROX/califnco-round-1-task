/**
 * Razorpay Test Mode Payment Service
 * Validates EXPO_PUBLIC_RAZORPAY_KEY_ID and generates standard Razorpay Checkout payloads.
 */

export interface PaymentOptions {
  amount: number; // in INR
  orderId?: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export interface PaymentResult {
  success: boolean;
  paymentId?: string;
  error?: string;
}

export function getRazorpayKeyId(): string {
  const key = (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || '').trim();
  if (!key || key.includes('your_key_id')) {
    return '';
  }
  return key;
}

/**
 * Generates an HTML host page that opens Razorpay Standard Checkout (checkout.js)
 * inside React Native WebView and posts the real razorpay_payment_id back to the app.
 */
export function buildRazorpayCheckoutHtml(options: PaymentOptions, keyId: string): string {
  const amountPaise = Math.max(100, Math.round(options.amount * 100));
  const safeConfig = JSON.stringify({
    key: keyId,
    amount: amountPaise,
    currency: 'INR',
    name: 'Califnco Water Purifiers',
    description: options.description,
    prefill: {
      name: options.customerName || 'Customer',
      email: options.customerEmail || '',
      contact: options.customerPhone || '',
    },
    theme: {
      color: '#0284C7',
    },
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #F8FAFC;
      color: #0F172A;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      box-sizing: border-box;
      text-align: center;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      padding: 24px;
      max-width: 340px;
      width: 100%;
    }
    .title { font-size: 16px; font-weight: 700; margin: 0 0 6px; }
    .sub { font-size: 13px; color: #64748B; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <p class="title">Opening Secure Payment...</p>
    <p class="sub">Please complete your payment in the popup window.</p>
  </div>
  <script src="https://checkout.razorpay.com/v1/checkout.js" onerror="window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ status: 'error', error: 'Unable to load payment gateway. Check your internet connection.' }))"></script>
  <script>
    (function() {
      function send(payload) {
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        }
      }
      if (typeof Razorpay === 'undefined') {
        send({ status: 'error', error: 'Payment gateway failed to initialize.' });
        return;
      }
      var opts = ${safeConfig};
      opts.handler = function(response) {
        send({
          status: 'success',
          paymentId: response.razorpay_payment_id
        });
      };
      opts.modal = {
        ondismiss: function() {
          send({ status: 'dismissed' });
        }
      };
      try {
        var rzp = new Razorpay(opts);
        rzp.on('payment.failed', function(resp) {
          send({
            status: 'error',
            error: (resp && resp.error && resp.error.description) || 'Payment failed.'
          });
        });
        rzp.open();
      } catch (e) {
        send({ status: 'error', error: e.message || 'Payment initialization failed.' });
      }
    })();
  </script>
</body>
</html>`;
}
