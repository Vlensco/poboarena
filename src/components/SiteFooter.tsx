'use client';

import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { usePoboApp } from '../context/PoboContext';
import { getCopy } from '../lib/i18n';
import Link from 'next/link';
import { PoboLogo } from './PoboLogo';
import { CONTACT_WA_URL } from '@/lib/contact';

export const SiteFooter: React.FC = () => {
  const { lang, navigateToPage, isAdminLoggedIn, contentTheme } = usePoboApp();
  const copy = getCopy(lang);
  const paymentLabels = ['QRIS', 'BCA / Mandiri VA', 'E-Wallet', 'Midtrans Snap'];

  return (
    <footer className="w-full bg-[var(--pobo-surface)] text-[var(--pobo-ink-muted)] border-t border-[var(--pobo-border)] mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <a href="https://pobosportswear.com/" title="POBO Sportswear" className="inline-flex hover:opacity-90 transition">
            <PoboLogo size="sm" variant={contentTheme === 'dark' ? 'light' : 'dark'} />
          </a>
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
            {copy.footerHelp}
          </h3>
          <ul className="space-y-2 text-xs text-[var(--pobo-ink-muted)]">
            <li>
              <a href={CONTACT_WA_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[var(--pobo-ink)] transition">
                {copy.footerContact}
              </a>
            </li>
            <li>
              <Link href="/id/terms" className="hover:text-[var(--pobo-ink)] transition">{copy.footerTerms}</Link>
            </li>
            <li>
              <Link href="/id/refund" className="hover:text-[var(--pobo-ink)] transition">{copy.footerRefund}</Link>
            </li>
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
