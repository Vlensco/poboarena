'use client';

import React from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';
import { COUNTRY_CONFIGS, getCopy, SUPPORTED_COUNTRIES } from '../lib/i18n';
import { PoboLogo } from './PoboLogo';

export const SiteFooter: React.FC = () => {
  const { country, lang, navigateToPage, switchCountry, isAdminLoggedIn, currentUserAccount, contentTheme } = usePoboApp();
  const copy = getCopy(lang);
  const canViewArchive = Boolean(currentUserAccount || isAdminLoggedIn);

  const paymentLabels =
    country === 'sg'
      ? ['PayNow QR', 'FAST Transfer', 'GrabPay', 'Visa / Mastercard']
      : country === 'my'
        ? ['DuitNow QR', 'FPX Online', "Touch 'n Go", 'Visa / Mastercard']
        : ['QRIS', 'BCA / Mandiri VA', 'E-Wallet', 'Midtrans Snap'];

  return (
    <footer className="w-full bg-[var(--pobo-surface)] text-[var(--pobo-ink-muted)] border-t border-[var(--pobo-border)] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <PoboLogo
            size="sm"
            variant={contentTheme === 'dark' ? 'light' : 'dark'}
            onClick={() => navigateToPage('home')}
          />
          <p className="text-xs text-[var(--pobo-ink-muted)] leading-relaxed max-w-xs">
            {copy.footerTagline}
          </p>
          <div className="inline-flex items-center gap-1.5 pobo-mono text-[10px] uppercase tracking-[0.15em] text-[var(--pobo-ink)] bg-[var(--pobo-bg)] border border-[var(--pobo-border)] px-2.5 py-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
            <span>{copy.verifiedCommunity}</span>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="pobo-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--pobo-ink)]">
            {copy.footerExplore}
          </h3>
          <ul className="space-y-2 text-xs text-[var(--pobo-ink-muted)]">
            <li>
              <button
                type="button"
                onClick={() => navigateToPage('home')}
                className="hover:text-[var(--pobo-ink)] transition cursor-pointer"
              >
                {copy.navEvents}
              </button>
            </li>
            {canViewArchive && (
              <li>
                <button
                  type="button"
                  onClick={() => navigateToPage('archive')}
                  className="hover:text-[var(--pobo-ink)] transition cursor-pointer"
                >
                  {copy.navArchive}
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                onClick={() => navigateToPage('user')}
                className="hover:text-[var(--pobo-ink)] transition cursor-pointer"
              >
                {copy.navMyAccount}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateToPage('admin')}
                className="hover:text-[var(--pobo-ink)] transition cursor-pointer"
              >
                {isAdminLoggedIn ? copy.navAdmin : 'Admin Panel'}
              </button>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="pobo-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--pobo-ink)]">
            {copy.footerRegions}
          </h3>
          <ul className="space-y-2 text-xs text-[var(--pobo-ink-muted)]">
            {SUPPORTED_COUNTRIES.map(code => {
              const cfg = COUNTRY_CONFIGS[code];
              return (
                <li key={code}>
                  <button
                    type="button"
                    onClick={() => switchCountry(code)}
                    className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
                      country === code
                        ? 'text-[var(--pobo-ink)] font-semibold'
                        : 'hover:text-[var(--pobo-ink)]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 text-[var(--pobo-ink-muted)]" strokeWidth={1.75} />
                    <span>
                      {cfg.shortLabel} · {cfg.name[lang]} ({cfg.currency})
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="pobo-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--pobo-ink)]">
            {copy.footerPayments}
          </h3>
          <div className="flex flex-wrap gap-2">
            {paymentLabels.map(label => (
              <span
                key={label}
                className="pobo-mono text-[10px] font-medium px-2.5 py-1 bg-[var(--pobo-bg)] border border-[var(--pobo-border)] text-[var(--pobo-ink)]"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--pobo-border)] py-4 px-4 sm:px-6 lg:px-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--pobo-ink-muted)]">
          <span>© 2026 POBO Sportswear · POBO Arena. Semua hak dilindungi.</span>
          <span className="pobo-mono text-[10px] uppercase tracking-[0.2em]">
            #FYP [FootballYukPobo]
          </span>
        </div>
      </div>
    </footer>
  );
};
