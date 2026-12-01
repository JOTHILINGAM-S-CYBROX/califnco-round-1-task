/**
 * Califnco Automated Notifications Service
 * Dispatches live EmailJS emails and TextBee SMS messages using environment credentials.
 */
import { Order, ServiceRequest } from '../types';

interface EmailJsParams {
  to_name: string;
  to_email: string;
  order_id: string;
  order_total: string;
  item_count: number;
  delivery_address: string;
}

export interface NotificationResult {
  success: boolean;
  error?: string;
}

export function formatShortOrderId(rawId?: string): string {
  const cleaned = (rawId || '').trim();
  if (!cleaned) {
    return 'CAL-ORDER';
  }
  return `CAL-${cleaned.slice(-6).toUpperCase()}`;
}

async function dispatchTextBeeSms(
  recipientPhone: string,
  message: string
): Promise<NotificationResult> {
  const apiKey = (process.env.EXPO_PUBLIC_TEXTBEE_API_KEY || '').trim();
  const deviceId = (process.env.EXPO_PUBLIC_TEXTBEE_DEVICE_ID || '').trim();

  if (!apiKey || !deviceId || apiKey.includes('your_textbee') || deviceId.includes('your_textbee')) {
    return {
      success: false,
      error: 'TextBee credentials (EXPO_PUBLIC_TEXTBEE_API_KEY / EXPO_PUBLIC_TEXTBEE_DEVICE_ID) are not configured.',
    };
  }

  const response = await fetch(
    `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(deviceId)}/send-sms`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        recipients: [recipientPhone],
        message,
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`TextBee SMS error (${response.status}): ${errText || 'Request failed'}`);
  }

  return { success: true };
}

export const sendOrderConfirmationEmail = async (
  order: Order,
  recipientEmail: string
): Promise<NotificationResult> => {
  const serviceId = (process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID || '').trim();
  const templateId = (process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID || '').trim();
  const publicKey = (process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY || '').trim();

  if (
    !serviceId ||
    !templateId ||
    !publicKey ||
    serviceId.includes('your_service') ||
    templateId.includes('your_template')
  ) {
    return {
      success: false,
      error: 'EmailJS credentials (EXPO_PUBLIC_EMAILJS_*) are not configured.',
    };
  }

  const emailParams: EmailJsParams = {
    to_name: order.userName || 'Customer',
    to_email: recipientEmail,
    order_id: formatShortOrderId(order.id),
    order_total: '₹' + order.totalAmount.toLocaleString('en-IN'),
    item_count: order.items.reduce((acc, i) => acc + i.quantity, 0),
    delivery_address: (order.deliveryAddress?.text || '').trim(),
  };

  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      template_params: emailParams,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`EmailJS error (${response.status}): ${errText || 'Request failed'}`);
  }

  return { success: true };
};

export const sendOrderSmsAlert = async (
  order: Order,
  recipientPhone: string
): Promise<NotificationResult> => {
  const shortId = formatShortOrderId(order.id);
  const customerName = (order.userName || 'Customer').trim();
  const itemSummary =
    order.items.length === 0
      ? 'Order items'
      : order.items.length === 1
        ? `${order.items[0].name} (x${order.items[0].quantity})`
        : `${order.items[0].name} +${order.items.length - 1} more`;
  const deliveryAddress = (order.deliveryAddress?.text || '').trim();

  const lines = [
    'Califnco Order Confirmed!',
    `Customer: ${customerName}`,
    `Order ID: #${shortId}`,
    `Items: ${itemSummary}`,
    `Total: ₹${order.totalAmount.toLocaleString('en-IN')}`,
    ...(deliveryAddress ? [`Delivery: ${deliveryAddress}`] : []),
    'Thank you for shopping with Califnco.',
  ];

  return dispatchTextBeeSms(recipientPhone, lines.join('\n'));
};

export const sendServiceRequestSms = async (
  request: ServiceRequest
): Promise<NotificationResult> => {
  const smsMessage = `Califnco Service: Request for ${request.productName} (${request.issueType}) booked for ${request.preferredDate}. Technician will contact ${request.phone}.`;
  return dispatchTextBeeSms(request.phone, smsMessage);
};

export default {
  sendOrderConfirmationEmail,
  sendOrderSmsAlert,
  sendServiceRequestSms,
};
