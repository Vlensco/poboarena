'use client';

import React, { createContext, useContext } from 'react';
import { DEFAULT_CMS, type CmsConfig } from '@/lib/cms';
import { setCopyOverrides } from '@/lib/i18n';

const CmsContext = createContext<CmsConfig>(DEFAULT_CMS);

/** Makes the admin-edited site content available to every client component. */
export function CmsProvider({ value, children }: { value: CmsConfig; children: React.ReactNode }) {
  // getCopy() is a plain function used everywhere, so its overrides live in module scope.
  setCopyOverrides(value.copy);
  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export const useCms = () => useContext(CmsContext);
