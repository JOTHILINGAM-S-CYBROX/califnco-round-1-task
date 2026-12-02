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
  icons: {
    icon: [
      { url: '/favicon.png?v=2', type: 'image/png', sizes: '192x192' },
      { url: '/favicon.ico?v=2', sizes: 'any' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: [{ url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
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
