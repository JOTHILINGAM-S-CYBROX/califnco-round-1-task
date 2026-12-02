import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import './globals.css';

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-montserrat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Califnco Water Purifiers - Admin Operations Portal',
  description: 'Real-time order fulfillment, wholesale partner approval, catalog management, and service operations.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`light ${montserrat.variable}`}>
      <body
        className={`${montserrat.className} font-sans min-h-screen bg-[#F4F5F0] text-[#1F2724] antialiased selection:bg-[#668B83]/20 selection:text-[#1F2724]`}
      >
        {children}
      </body>
    </html>
  );
}
