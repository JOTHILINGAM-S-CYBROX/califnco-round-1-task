/**
 * Razorpay Test Mode Payment Service
 * Integrates simulated test mode checkout for Expo and mobile applications.
 */

interface PaymentOptions {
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

export const processRazorpayPayment = async (options: PaymentOptions): Promise<PaymentResult> => {
  // Key ID placeholder from environment
  const keyId = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_CalifncoWaterPurifiers2026';

  return new Promise((resolve) => {
    // Simulate payment transaction network latency (1.2 seconds)
    setTimeout(() => {
      // Generate a realistic Razorpay test payment ID
      const randomHex = Math.random().toString(36).substring(2, 12).toUpperCase();
      const testPaymentId = `pay_test_${randomHex}`;

      resolve({
        success: true,
        paymentId: testPaymentId,
      });
    }, 1200);
  });
};

export default {
  processRazorpayPayment,
};
