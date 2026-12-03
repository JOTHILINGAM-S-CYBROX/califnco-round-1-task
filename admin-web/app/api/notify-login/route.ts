import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { firebaseConfig } from '@/firebaseConfig';

export const runtime = 'nodejs';

interface FirebaseLookupUser {
  localId?: string;
  email?: string;
  displayName?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function verifyFirebaseIdToken(idToken: string): Promise<FirebaseLookupUser | null> {
  const apiKey = (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || firebaseConfig.apiKey || '').trim();
  if (!apiKey) return null;

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      cache: 'no-store',
    }
  );

  if (!response.ok) return null;

  const data = (await response.json().catch(() => null)) as {
    users?: FirebaseLookupUser[];
  } | null;

  const user = data?.users?.[0];
  if (!user?.localId) return null;
  return user;
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const idToken = match?.[1]?.trim();

    if (!idToken) {
      return NextResponse.json({ error: 'Missing authorization token.' }, { status: 401 });
    }

    const verifiedUser = await verifyFirebaseIdToken(idToken);
    if (!verifiedUser) {
      return NextResponse.json({ error: 'Invalid or expired session token.' }, { status: 401 });
    }

    const gmailUser = (process.env.GMAIL_USER || '').trim();
    const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
    const recipientEmail = (process.env.LOGIN_ALERT_TO_EMAIL || gmailUser).trim();

    if (!gmailUser || !gmailAppPassword || !recipientEmail) {
      return NextResponse.json(
        { error: 'Gmail SMTP credentials are not configured on the server.' },
        { status: 503 }
      );
    }

    const verifiedEmail = verifiedUser.email || 'Unknown email';
    const verifiedUid = verifiedUser.localId || 'Unknown UID';

    const forwardedFor = request.headers.get('x-forwarded-for') || '';
    const ipAddress =
      forwardedFor.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'Unavailable';
    const userAgent = request.headers.get('user-agent') || 'Unknown browser';

    const now = new Date();
    const formattedIst = now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });
    const isoTimestamp = now.toISOString();

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const subject = `[Califnco Admin] New Sign-In: ${verifiedEmail}`;
    const text = [
      'Someone signed in to the Califnco Admin Web Portal.',
      '',
      `Account Email: ${verifiedEmail}`,
      `User ID: ${verifiedUid}`,
      `Time (IST): ${formattedIst}`,
      `Time (UTC): ${isoTimestamp}`,
      `IP Address: ${ipAddress}`,
      `Device / Browser: ${userAgent}`,
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; color: #1F2724; max-width: 560px; margin: 0 auto; border: 1px solid #DCDFD6; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #668B83; color: #FFFFFF; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 16px;">Califnco Admin Portal — New Sign-In Alert</h2>
        </div>
        <div style="padding: 20px; background-color: #FFFFFF;">
          <p style="margin: 0 0 14px; font-size: 14px; color: #374151;">
            A user just signed in to the admin web application.
          </p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr>
              <td style="padding: 8px 0; color: #5E6B65; width: 140px;"><strong>Account Email</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(verifiedEmail)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #5E6B65;"><strong>User ID</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(verifiedUid)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #5E6B65;"><strong>Time (IST)</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(formattedIst)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #5E6B65;"><strong>Time (UTC)</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(isoTimestamp)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #5E6B65;"><strong>IP Address</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(ipAddress)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #5E6B65;"><strong>Browser / Device</strong></td>
              <td style="padding: 8px 0; color: #1F2724;">${escapeHtml(userAgent)}</td>
            </tr>
          </table>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"Califnco Admin Alerts" <${gmailUser}>`,
      to: recipientEmail,
      subject,
      text,
      html,
    });

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('Login notification failed:', err?.message || err);
    return NextResponse.json(
      { error: 'Failed to send login notification email.' },
      { status: 500 }
    );
  }
}
