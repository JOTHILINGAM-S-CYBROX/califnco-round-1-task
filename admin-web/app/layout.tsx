import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Califnco Water Purifiers - Admin Operations Portal',
  description: 'Real-time order fulfillment, wholesale dealer verification, and service desk management.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="light">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
        {children}
      </body>
    </html>
  );
}
