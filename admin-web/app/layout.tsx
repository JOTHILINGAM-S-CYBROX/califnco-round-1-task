import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-montserrat',
  display: 'swap',
});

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
    <html lang="en" className={`light ${montserrat.variable}`}>
      <body
        className={`${montserrat.className} font-sans min-h-screen bg-[#F8FAFC] text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900`}
      >
        {children}
      </body>
    </html>
  );
}
