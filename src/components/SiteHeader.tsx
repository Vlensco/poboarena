'use client';

import React from 'react';
import { Globe, LogOut, Moon, Search, Sun, User, X } from 'lucide-react';
import { CountryCode, LocaleLang, UserAccount } from '../types';
import { usePoboApp } from '../context/PoboContext';
import { getCopy } from '../lib/i18n';
import { PoboLogo } from './PoboLogo';
import { useCms } from './CmsProvider';
import { COMMUNITY_MENU_URL, pickLang } from '../lib/cms';

export type HeaderActivePage = 'home' | 'archive' | 'event-detail' | 'user' | 'admin' | 'info';

interface SiteHeaderProps {
  activePage: HeaderActivePage;
  isAdmin: boolean;
  currentUser: UserAccount | null;
  country?: CountryCode;
  lang?: LocaleLang;
  onSwitchCountry?: (country: CountryCode) => void;
  onChangeLang?: (lang: LocaleLang) => void;
  onNavigatePage: (page: 'home' | 'archive' | 'user' | 'admin' | 'live-preview') => void;
  onOpenLogin: () => void;
  onOpenSignup?: () => void;
  onLogoutUser?: () => void;
  onLogoutAdmin?: () => void;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  activePage,
  isAdmin,
  currentUser,
  lang: propLang,
  onChangeLang: propChangeLang,
  onNavigatePage,
  onOpenLogin,
  onOpenSignup,
  onLogoutUser,
  onLogoutAdmin,
}) => {
  const ctx = usePoboApp();
  const activeLang = propLang ?? ctx.lang;
  const handleChangeLang = propChangeLang ?? ctx.setLang;
  const { searchQuery, setSearchQuery, contentTheme, toggleContentTheme } = ctx;
  const copy = getCopy(activeLang);

  const navBtnClass = (isActive: boolean) =>
    `px-2.5 lg:px-3 h-8 lg:h-10 inline-flex items-center text-xs font-semibold uppercase tracking-wider transition whitespace-nowrap cursor-pointer border-b-2 ${isActive
      ? 'text-white border-[color:var(--pobo-accent)]'
      : 'text-[#b4b4bc] hover:text-white border-transparent'
    }`;

  const [communityOpen, setCommunityOpen] = React.useState(false);

  React.useEffect(() => {
    if (!communityOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCommunityOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [communityOpen]);

  const { nav } = useCms();
  const communityItem = nav.menu.find(m => m.url === COMMUNITY_MENU_URL);
  const externalNav = (
    <>
      {nav.menu.map((m, i) => {
        const label = pickLang(activeLang, m.label, m.labelEn);
        if (m.url === COMMUNITY_MENU_URL) {
          return (
            <button key={i} type="button" onClick={() => setCommunityOpen(true)} className={navBtnClass(false)}>
              {label}
            </button>
          );
        }
        const external = /^https?:/i.test(m.url);
        return (
          <a
            key={i}
            href={m.url}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={navBtnClass(false)}
          >
            {label}
          </a>
        );
      })}
    </>
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && activePage !== 'home') {
      onNavigatePage('home');
    }
  };

  return (
    <header className="bg-[#0d0d0f] text-white border-b border-[#262830] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Official POBO Logo + Nav (Archive is inside Akun Saya) */}
        <div className="flex items-center gap-4 shrink-0">
          <PoboLogo size="sm" variant="light" onClick={() => onNavigatePage('home')} />

          <nav className="hidden lg:flex items-center gap-1 ml-2">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className={navBtnClass(activePage === 'home' || activePage === 'event-detail')}
            >
              {copy.navEvents}
            </button>
            {externalNav}
            {currentUser && (
              <button
                type="button"
                onClick={() => onNavigatePage('user')}
                className={navBtnClass(activePage === 'user' || activePage === 'archive')}
              >
                {copy.navMyAccount}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigatePage('admin')}
                className={navBtnClass(activePage === 'admin')}
              >
                {copy.navAdmin}
              </button>
            )}
          </nav>
        </div>

        {/* Center: Sharp Rectangular Search Input (Desktop) */}
        <div className="hidden md:flex flex-1 max-w-sm mx-2">
          <div className="w-full relative flex items-center bg-[#16171b] border border-[#2c2e38] focus-within:border-white text-white transition px-3 h-10">
            <Search className="w-4 h-4 text-[#8e909c] shrink-0 mr-2.5" strokeWidth={1.75} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={copy.searchPlaceholder}
              className="w-full bg-transparent text-xs font-medium text-white placeholder:text-[#63636c] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#8e909c] hover:text-white ml-1 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Right: Language Switcher ONLY (ID | EN) + Theme Toggle + Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {/* Language Switcher (ID | EN) */}
          <div className="hidden sm:flex items-center border border-[#2c2e38] bg-[#16171b]" aria-label="Language">
            <span
              className="inline-flex items-center justify-center px-2.5 h-10 border-r border-[#2c2e38] text-[#8e909c]"
              title={activeLang === 'en' ? 'Language' : 'Bahasa'}
            >
              <Globe className="w-3.5 h-3.5 text-[#8e909c]" strokeWidth={1.75} />
            </span>
            {(['id', 'en'] as const).map(l => (
              <button
                key={l}
                type="button"
                onClick={() => handleChangeLang(l)}
                className={`min-w-[36px] h-10 px-2.5 text-xs font-semibold uppercase transition-colors cursor-pointer ${activeLang === l
                    ? 'bg-white text-[#0d0d0f]'
                    : 'text-[#b4b4bc] hover:text-white'
                  }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Light / Dark Content Area Toggle */}
          <button
            type="button"
            onClick={toggleContentTheme}
            aria-label={
              contentTheme === 'light'
                ? 'Ubah area konten ke tema gelap'
                : 'Ubah area konten ke tema terang'
            }
            title={
              contentTheme === 'light'
                ? 'Tema gelap area konten'
                : 'Tema terang area konten'
            }
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 shrink-0 border border-[#2c2e38] bg-[#16171b] text-white hover:border-[#525666] transition-colors cursor-pointer"
          >
            {contentTheme === 'light' ? (
              <Moon className="w-4 h-4 text-white" strokeWidth={1.75} />
            ) : (
              <Sun className="w-4 h-4 text-white" strokeWidth={1.75} />
            )}
          </button>

          {activePage === 'admin' && isAdmin ? (
            <button
              type="button"
              onClick={onLogoutAdmin}
              className="h-9 sm:h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-white px-2.5 sm:px-3.5 text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 text-[#b4b4bc]" strokeWidth={1.75} />
              <span className="hidden sm:inline">{copy.btnExitAdmin}</span>
            </button>
          ) : currentUser ? (
            <>
              <button
                type="button"
                onClick={() => onNavigatePage('user')}
                aria-label={currentUser.name}
                className="h-9 sm:h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-white px-2.5 sm:px-3.5 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#b4b4bc]" strokeWidth={1.75} />
                <span className="hidden sm:inline max-w-[90px] truncate">{currentUser.name.split(' ')[0]}</span>
              </button>
              {onLogoutUser && (
                <button
                  type="button"
                  onClick={onLogoutUser}
                  aria-label={copy.btnSignOut}
                  className="h-9 sm:h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-[#b4b4bc] hover:text-white px-2.5 sm:px-3 text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#8e909c]" strokeWidth={1.75} />
                  <span className="hidden sm:inline">{copy.btnSignOut}</span>
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                className="h-9 sm:h-10 border border-[#30333d] bg-[#16171b] hover:border-white text-white px-3 sm:px-3.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                {copy.btnSignIn}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onOpenSignup) {
                    onOpenSignup();
                  } else {
                    onOpenLogin();
                  }
                }}
                className="hidden sm:block h-10 bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white px-4 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
              >
                {copy.btnSignUp}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile Search & Navigation Strip */}
      <div className="lg:hidden border-t border-[#262830] px-3 sm:px-4 py-2 space-y-1.5 bg-[#0d0d0f]">
        <div className="md:hidden relative flex items-center bg-[#16171b] border border-[#2c2e38] focus-within:border-white px-3 h-9">
          <Search className="w-3.5 h-3.5 text-[#8e909c] shrink-0 mr-2" strokeWidth={1.75} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={copy.searchPlaceholder}
            className="w-full bg-transparent text-xs text-white placeholder:text-[#63636c] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[#8e909c] ml-1 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <nav className="flex items-center gap-0.5 overflow-x-auto min-w-0 [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className={navBtnClass(activePage === 'home' || activePage === 'event-detail')}
            >
              {copy.navEvents}
            </button>
            {externalNav}
            {currentUser && (
              <button
                type="button"
                onClick={() => onNavigatePage('user')}
                className={navBtnClass(activePage === 'user' || activePage === 'archive')}
              >
                {copy.navMyAccount}
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigatePage('admin')}
                className={navBtnClass(activePage === 'admin')}
              >
                {copy.navAdmin}
              </button>
            )}
          </nav>

          {/* Mobile Language Switcher ONLY (ID | EN) */}
          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <div className="flex items-center border border-[#2c2e38] bg-[#16171b]" aria-label="Language">
              {(['id', 'en'] as const).map(l => (
                <button
                  key={l}
                  type="button"
                  onClick={() => handleChangeLang(l)}
                  className={`px-2.5 h-7 text-[10px] font-bold uppercase cursor-pointer transition-colors ${activeLang === l ? 'bg-white text-[#0d0d0f]' : 'text-[#b4b4bc]'
                    }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      {communityOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="community-title"
          onClick={() => setCommunityOpen(false)}
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm bg-[#16171b] border border-[#2c2e38] p-5 text-white"
          >
            <div className="flex items-start justify-between gap-3 mb-1">
              <h2 id="community-title" className="text-sm font-bold uppercase tracking-wider">
                {communityItem ? pickLang(activeLang, communityItem.label, communityItem.labelEn) : 'Community'}
              </h2>
              <button
                type="button"
                onClick={() => setCommunityOpen(false)}
                aria-label="Close"
                autoFocus
                className="text-[#8e909c] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <p className="text-xs text-[#b4b4bc] mb-4">{copy.communityPick}</p>
            <div className="grid gap-2">
              {nav.community.map((g, i) => (
                <a
                  key={i}
                  href={g.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setCommunityOpen(false)}
                  className="flex items-center gap-3 h-12 px-4 border border-[#2c2e38] hover:border-white text-sm font-semibold transition-colors"
                >
                  {g.flag && <span aria-hidden="true">{g.flag}</span>}
                  {pickLang(activeLang, g.label, g.labelEn)}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
