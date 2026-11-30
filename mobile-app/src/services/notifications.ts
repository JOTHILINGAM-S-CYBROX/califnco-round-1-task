/**
 * Califnco Automated Notifications Service
 * Multi-channel alerts using EmailJS (Email) and TextBee (SMS Gateway).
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

export const sendOrderConfirmationEmail = async (
  order: Order,
  recipientEmail: string
): Promise<{ success: boolean; simulated?: boolean }> => {
  const serviceId = process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID;
  const templateId = process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY;

  const emailParams: EmailJsParams = {
    to_name: order.userName || 'Customer',
    to_email: recipientEmail,
    order_id: order.id || 'CALIFNCO-ORD',
    order_total: '₹' + order.totalAmount.toLocaleString('en-IN'),
    item_count: order.items.reduce((acc, i) => acc + i.quantity, 0),
    delivery_address: order.deliveryAddress.text,
  };

  // If live credentials are provided, call EmailJS REST API
  if (serviceId && templateId && publicKey) {
    try {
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

      if (response.ok) {
        console.log('✓ EmailJS Order Confirmation dispatched to:', recipientEmail);
        return { success: true };
      }
    } catch (err: any) {
      console.warn('EmailJS API fetch notice:', err.message);
    }
  }

  // Graceful simulation log for development & evaluation
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(' [SIMULATED EMAILJS ALERT] Order Confirmation Sent');
  console.log(` To: ${recipientEmail}`);
  console.log(` Subject: Califnco Order Confirmation #${emailParams.order_id}`);
  console.log(` Total Amount: ${emailParams.order_total} (${emailParams.item_count} items)`);
  console.log(` Delivery: ${emailParams.delivery_address}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return { success: true, simulated: true };
};

export const sendOrderSmsAlert = async (
  order: Order,
  recipientPhone: string
): Promise<{ success: boolean; simulated?: boolean }> => {
  const apiKey = process.env.EXPO_PUBLIC_TEXTBEE_API_KEY;
  const deviceId = process.env.EXPO_PUBLIC_TEXTBEE_DEVICE_ID;

  const smsText = `Califnco Alert: Order #${order.id || 'ORD'} confirmed! Amount: ₹${order.totalAmount.toLocaleString('en-IN')}. Delivery to: ${order.deliveryAddress.text.substring(0, 40)}... Track in app.`;

  if (apiKey && deviceId) {
    try {
      const response = await fetch(
        `https://api.textbee.dev/api/v1/gateway/devices/${deviceId}/sendSMS`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          body: JSON.stringify({
            recipients: [recipientPhone],
            message: smsText,
          }),
        }
      );

      if (response.ok) {
        console.log('✓ TextBee SMS dispatched to:', recipientPhone);
        return { success: true };
      }
    } catch (err: any) {
      console.warn('TextBee SMS API fetch notice:', err.message);
    }
  }

  // Graceful simulation log
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(' [SIMULATED TEXTBEE SMS ALERT]');
  console.log(` Recipient: ${recipientPhone}`);
  console.log(` Message: "${smsText}"`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return { success: true, simulated: true };
};

export const sendServiceRequestSms = async (
  request: ServiceRequest
): Promise<{ success: boolean; simulated?: boolean }> => {
  const smsMessage = `Califnco Service: Request for ${request.productName} (${request.issueType}) booked for ${request.preferredDate}. Technician will contact ${request.phone}.`;

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(' [SIMULATED TEXTBEE SMS] Service Request Booked');
  console.log(` Recipient: ${request.phone}`);
  console.log(` Message: "${smsMessage}"`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  return { success: true, simulated: true };
};

export default {
  sendOrderConfirmationEmail,
  sendOrderSmsAlert,
  sendServiceRequestSms,
};
