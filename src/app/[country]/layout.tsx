import React from 'react';
import { notFound } from 'next/navigation';
import { isValidCountry } from '@/lib/i18n';

export default async function CountryLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ country: string }>;
}) {
  const { country } = await params;

  if (!isValidCountry(country)) {
    notFound();
  }

  return <>{children}</>;
}
