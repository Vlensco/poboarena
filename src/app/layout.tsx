import type { Metadata } from 'next';
import './globals.css';
import { PoboAppProvider } from '@/context/PoboContext';
import { CmsProvider } from '@/components/CmsProvider';
import { cmsThemeCss, DEFAULT_CMS, type CmsConfig } from '@/lib/cms';
import { getCms } from '@/lib/repo';

// Content comes from the admin CMS, so every request reads the current version.
export const dynamic = 'force-dynamic';

async function loadCms(): Promise<CmsConfig> {
  try {
    return await getCms();
  } catch (err) {
    console.error('[cms] falling back to defaults:', err);
    return DEFAULT_CMS;
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await loadCms();
  return {
    title: seo.title,
    description: seo.description,
    openGraph: { title: seo.title, description: seo.description, siteName: 'POBO Arena', type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cms = await loadCms();
  const themeCss = cmsThemeCss(cms.theme);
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
      <body className="bg-[#0d0d0f] text-[#111113] font-sans antialiased min-h-screen selection:bg-[var(--pobo-accent)] selection:text-white">
        {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
        <CmsProvider value={cms}>
          <PoboAppProvider>{children}</PoboAppProvider>
        </CmsProvider>
      </body>
    </html>
  );
}
