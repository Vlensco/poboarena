import type { Metadata } from 'next';
import './globals.css';
import { PoboAppProvider } from '@/context/PoboContext';

export const metadata: Metadata = {
  title: 'POBO EVENT - #FYP [FootballYukPobo]',
  description:
    '#FYP [FootballYukPobo] at POBO EVENT - Sunday matchday hub with strict 40-player quota (36 outfield + 4 GK), automated team generator, Midtrans payment, fixtures, and member dashboard.',
  openGraph: {
    title: 'POBO EVENT - #FYP [FootballYukPobo]',
    description:
      '#FYP [FootballYukPobo] at POBO EVENT - Sunday matchday hub with strict 40-player quota (36 outfield + 4 GK), automated team generator, Midtrans payment, fixtures, and member dashboard.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Oswald:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#0d0d0f] text-[#111113] font-sans antialiased min-h-screen selection:bg-[#ed3237] selection:text-white">
        <PoboAppProvider>{children}</PoboAppProvider>
      </body>
    </html>
  );
}
