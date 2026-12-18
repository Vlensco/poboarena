'use client';

import React, { useEffect, useRef } from 'react';

// Baked in at build time; when empty the captcha is off everywhere (server skips it too without a secret).
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

let scriptPromise: Promise<TurnstileApi> | null = null;
function loadTurnstile(): Promise<TurnstileApi> {
  const w = window as typeof window & { turnstile?: TurnstileApi };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (w.turnstile ? resolve(w.turnstile) : reject(new Error('turnstile missing')));
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('turnstile load failed'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * Cloudflare Turnstile widget. Tokens are single-use: remount it (change its `key`) after each
 * request that consumed a token. Renders nothing when no site key is configured.
 */
export const TurnstileWidget: React.FC<{ onToken: (token: string | null) => void }> = ({ onToken }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !boxRef.current) return;
    let widgetId: string | null = null;
    let cancelled = false;
    loadTurnstile()
      .then(api => {
        if (cancelled || !boxRef.current) return;
        widgetId = api.render(boxRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: 'id',
          callback: (t: string) => onTokenRef.current(t),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        });
      })
      .catch(() => onTokenRef.current(null));
    return () => {
      cancelled = true;
      onTokenRef.current(null);
      const w = window as typeof window & { turnstile?: TurnstileApi };
      if (widgetId && w.turnstile) w.turnstile.remove(widgetId);
    };
  }, []);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={boxRef} className="flex justify-center min-h-[65px]" />;
};
