'use client';

import React from 'react';
import { usePoboApp } from '@/context/PoboContext';
import { SiteHeader } from './SiteHeader';
import { useCms } from './CmsProvider';
import { waNumberToUrl } from '@/lib/cms';

/** Legal page (Terms, Refund) edited in the admin CMS; the footer comes from the app shell. */
export const PolicyPage: React.FC<{ page: 'terms' | 'refund' }> = ({ page }) => {
  const cms = useCms();
  const { title, updated, intro, sections } = cms.pages[page];
  const contactWa = cms.nav.contactWa;
  const { isAdminLoggedIn, currentUserAccount, openAuthModal, handleUserLogout, navigateToPage } = usePoboApp();
  return (
    <div className="min-h-screen bg-[var(--pobo-bg)] text-[var(--pobo-ink)] flex flex-col">
      <SiteHeader
        activePage="info"
        isAdmin={isAdminLoggedIn}
        currentUser={currentUserAccount}
        onNavigatePage={navigateToPage}
        onOpenLogin={() => openAuthModal({ mode: 'login' })}
        onOpenSignup={() => openAuthModal({ mode: 'signup' })}
        onLogoutUser={handleUserLogout}
      />
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <h1 className="pobo-display text-3xl sm:text-4xl font-bold uppercase">{title}</h1>
        <p className="pobo-mono text-[11px] uppercase tracking-[0.2em] text-[var(--pobo-ink-muted)] mt-2">
          Terakhir diperbarui: {updated}
        </p>
        {intro && <p className="mt-6 text-sm leading-relaxed text-[var(--pobo-ink-muted)] whitespace-pre-line">{intro}</p>}
        {sections.map((s, i) => (
          <section key={i} className="mt-8">
            <h2 className="text-base font-bold text-[var(--pobo-ink)]">
              {i + 1}. {s.heading}
            </h2>
            <ul className="mt-3 space-y-2 list-disc pl-5 text-sm leading-relaxed text-[var(--pobo-ink-muted)]">
              {s.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <section className="mt-10 pobo-card p-5 text-sm">
          <h2 className="font-bold text-[var(--pobo-ink)]">Hubungi Kami</h2>
          <p className="mt-2 text-[var(--pobo-ink-muted)]">
            Pertanyaan, keluhan, atau pengajuan refund:{' '}
            <a href={waNumberToUrl(contactWa)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--pobo-accent)] hover:underline">
              WhatsApp {contactWa}
            </a>{' '}
            · Website{' '}
            <a href="https://pobosportswear.com/" className="font-semibold text-[var(--pobo-accent)] hover:underline">
              pobosportswear.com
            </a>
          </p>
        </section>
      </main>
    </div>
  );
};
