'use client';

import React from 'react';
import type { LocaleLang } from '../types';
import { pickLang, type CmsBlock } from '../lib/cms';

const linkProps = (url: string) => (/^https?:/i.test(url) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

/** One admin-made homepage section (text, image or call-to-action banner). */
export const HomeBlock: React.FC<{ block: CmsBlock; lang: LocaleLang }> = ({ block, lang }) => {
  const title = pickLang(lang, block.title, block.titleEn);
  const body = pickLang(lang, block.body, block.bodyEn);
  const button = pickLang(lang, block.buttonLabel, block.buttonLabelEn);

  if (block.type === 'image') {
    if (!block.imageUrl) return null;
    // eslint-disable-next-line @next/next/no-img-element
    const img = <img src={block.imageUrl} alt={title || 'POBO Arena'} className="w-full h-auto block border border-[var(--pobo-border)]" loading="lazy" />;
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
        {block.buttonUrl ? <a href={block.buttonUrl} {...linkProps(block.buttonUrl)}>{img}</a> : img}
        {title && <p className="mt-2 text-xs text-[var(--pobo-ink-muted)]">{title}</p>}
      </section>
    );
  }

  if (block.type === 'cta') {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6">
        <div
          className="relative overflow-hidden bg-[#0d0d0f] text-white px-6 py-10 sm:px-10 sm:py-14 bg-cover bg-center"
          style={block.imageUrl ? { backgroundImage: `linear-gradient(rgba(13,13,15,.72),rgba(13,13,15,.72)),url("${encodeURI(block.imageUrl)}")` } : undefined}
        >
          <span className="absolute left-0 top-0 h-full w-1.5 bg-[var(--pobo-accent)]" aria-hidden="true" />
          {title && <h2 className="pobo-display text-2xl sm:text-4xl font-bold uppercase leading-tight">{title}</h2>}
          {body && <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#d4d4d8] whitespace-pre-line">{body}</p>}
          {button && block.buttonUrl && (
            <a
              href={block.buttonUrl}
              {...linkProps(block.buttonUrl)}
              className="mt-6 inline-flex items-center h-11 px-6 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              {button}
            </a>
          )}
        </div>
      </section>
    );
  }

  // text
  if (!title && !body) return null;
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8">
      <div className="max-w-3xl">
        {title && (
          <>
            <div className="flex gap-1.5 mb-3" aria-hidden="true">
              <span className="h-1.5 w-8 bg-[var(--pobo-accent)]" />
              <span className="h-1.5 w-3 bg-[var(--pobo-ink-muted)] opacity-40" />
            </div>
            <h2 className="pobo-display text-2xl sm:text-3xl font-bold uppercase text-[var(--pobo-ink)]">{title}</h2>
          </>
        )}
        {body && <p className="mt-3 text-sm sm:text-base leading-relaxed text-[var(--pobo-ink-muted)] whitespace-pre-line">{body}</p>}
        {button && block.buttonUrl && (
          <a
            href={block.buttonUrl}
            {...linkProps(block.buttonUrl)}
            className="mt-5 inline-flex items-center h-10 px-5 border border-[var(--pobo-border-strong)] text-[var(--pobo-ink)] text-xs font-bold uppercase tracking-wider hover:bg-[var(--pobo-ink)] hover:text-[var(--pobo-bg)] transition-colors"
          >
            {button}
          </a>
        )}
      </div>
    </section>
  );
};
