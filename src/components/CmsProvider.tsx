'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { cmsThemeCss, DEFAULT_CMS, sanitizeCms, type CmsConfig } from '@/lib/cms';
import { setCopyOverrides } from '@/lib/i18n';

const CmsContext = createContext<CmsConfig>(DEFAULT_CMS);

/** Messages between the admin CMS editor and the site shown in its live-preview iframe. */
export const CMS_MSG = { ready: 'pobo-cms-ready', draft: 'pobo-cms-draft', focus: 'pobo-cms-focus' } as const;

/**
 * Makes the admin-edited site content available to every client component.
 * Inside the CMS live-preview iframe it shows the editor's unsaved draft instead of the saved version.
 */
export function CmsProvider({ value, children }: { value: CmsConfig; children: React.ReactNode }) {
  const [draft, setDraft] = useState<CmsConfig | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (e: MessageEvent) => {
      // Only our own admin page (same origin, our direct parent) may drive the preview.
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.type === CMS_MSG.draft) setDraft(sanitizeCms(e.data.cms));
      if (e.data?.type === CMS_MSG.focus) {
        document.getElementById(`cms-block-${String(e.data.id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: CMS_MSG.ready }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const cms = draft ?? value;
  // getCopy() is a plain function used everywhere, so its overrides live in module scope.
  setCopyOverrides(cms.copy);
  const themeCss = cmsThemeCss(cms.theme);
  return (
    <CmsContext.Provider value={cms}>
      {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
      {children}
    </CmsContext.Provider>
  );
}

export const useCms = () => useContext(CmsContext);
