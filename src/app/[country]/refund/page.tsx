import type { Metadata } from 'next';
import { PolicyPage } from '@/components/PolicyPage';
import { DEFAULT_CMS } from '@/lib/cms';
import { getCms } from '@/lib/repo';

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getCms().catch(() => DEFAULT_CMS);
  return { title: `${cms.pages.refund.title} - POBO Arena` };
}

export default function RefundPage() {
  return <PolicyPage page="refund" />;
}
