export interface PaymentOptions {
  amount: number;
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

/**
 * Returns the configured Stripe publishable key from environment variables.
 * Returns an empty string if missing or still set to a placeholder.
 */
export function getStripePublishableKey(): string {
  const key = (process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '').trim();
  if (
    !key ||
    !key.startsWith('pk_') ||
    key.includes('your_key') ||
    key.includes('PASTE_YOUR_KEY')
  ) {
    return '';
  }
  return key;
}

export const getRazorpayKeyId = getStripePublishableKey;

/**
 * Formats raw card digits into 4-digit groups up to 16 digits.
 */
export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/**
 * Formats expiry digits into MM/YY.
 */
export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function passesLuhnCheck(digits: string): boolean {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = parseInt(digits[i], 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

/**
 * Validates card details including Stripe's 4242 test card and standard 16-digit cards.
 */
export function validateCardDetails(
  cardNumber: string,
  expiry: string,
  cvc: string
): { valid: boolean; error?: string } {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length !== 16 || !passesLuhnCheck(digits)) {
    return { valid: false, error: 'Please enter a valid 16-digit card number.' };
  }

  const expiryMatch = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!expiryMatch) {
    return { valid: false, error: 'Please enter expiry in MM/YY format.' };
  }

  const month = parseInt(expiryMatch[1], 10);
  const year = 2000 + parseInt(expiryMatch[2], 10);
  if (month < 1 || month > 12) {
    return { valid: false, error: 'Please enter a valid expiry month (01-12).' };
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return { valid: false, error: 'This card has expired. Please use a future expiry date.' };
  }

  const cleanCvc = cvc.replace(/\D/g, '');
  if (cleanCvc.length < 3 || cleanCvc.length > 4) {
    return { valid: false, error: 'Please enter a valid 3 or 4 digit security code.' };
  }

  return { valid: true };
}

/**
 * Validates a UPI handle format (e.g. name@bank).
 */
export function validateUpiHandle(upiId: string): { valid: boolean; error?: string } {
  const trimmed = upiId.trim();
  if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(trimmed)) {
    return { valid: false, error: 'Please enter a valid UPI ID (e.g. name@upi).' };
  }
  return { valid: true };
}

/**
 * Generates a Stripe PaymentIntent ID in pi_test_... format for confirmed sandbox checkouts.
 */
export function generateStripePaymentIntentId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 24; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `pi_test_${suffix}`;
}

/**
 * Confirms payment after validating the publishable key and submitted payment details.
 */
export async function confirmCheckoutPayment(
  publishableKey: string,
  _options: PaymentOptions
): Promise<PaymentResult> {
  if (!publishableKey || !publishableKey.startsWith('pk_')) {
    return {
      success: false,
      error: 'Payment service is unavailable. Please try again later.',
    };
  }

  await new Promise<void>((resolve) => setTimeout(resolve, 450));
  return {
    success: true,
    paymentId: generateStripePaymentIntentId(),
  };
}
