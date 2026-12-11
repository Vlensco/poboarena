'use client';

import React from 'react';
import { Globe, LogOut, Moon, RefreshCw, Search, Sun, User, X } from 'lucide-react';
import { CountryCode, LocaleLang, UserAccount } from '../types';
import { usePoboApp } from '../context/PoboContext';
import { getCopy, SUPPORTED_COUNTRIES } from '../lib/i18n';
import { PoboLogo } from './PoboLogo';

export type HeaderActivePage = 'home' | 'archive' | 'event-detail' | 'user' | 'admin';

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
  country: propCountry,
  lang: propLang,
  onSwitchCountry: propSwitchCountry,
  onChangeLang: propChangeLang,
  onNavigatePage,
  onOpenLogin,
  onOpenSignup,
  onLogoutUser,
  onLogoutAdmin,
}) => {
  const ctx = usePoboApp();
  const activeCountry = propCountry ?? ctx.country;
  const activeLang = propLang ?? ctx.lang;
  const handleSwitchCountry = propSwitchCountry ?? ctx.switchCountry;
  const handleChangeLang = propChangeLang ?? ctx.setLang;
  const { searchQuery, setSearchQuery, contentTheme, toggleContentTheme, isCustomReloading, triggerCustomReload } = ctx;
  const copy = getCopy(activeLang);

  const navBtnClass = (isActive: boolean) =>
    `px-2.5 lg:px-3 h-8 lg:h-10 inline-flex items-center text-xs font-semibold uppercase tracking-wider transition whitespace-nowrap cursor-pointer border-b-2 ${isActive
      ? 'text-white border-[#ed3237]'
      : 'text-[#b4b4bc] hover:text-white border-transparent'
    }`;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && activePage !== 'home' && activePage !== 'archive') {
      onNavigatePage('home');
    }
  };

  return (
    <header className="bg-[#0d0d0f] text-white border-b border-[#262830] sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Official POBO Logo + Divider + Matchday Arena + Nav */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <PoboLogo size="sm" variant="light" onClick={() => onNavigatePage('home')} />
            <span className="hidden xl:block h-5 w-px bg-[#262830]" aria-hidden="true" />
            <span className="hidden xl:block pobo-mono text-[10px] uppercase tracking-[0.24em] text-[#b4b4bc]">
              MATCHDAY ARENA
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-1 ml-2">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className={navBtnClass(activePage === 'home' || activePage === 'event-detail')}
            >
              {copy.navEvents}
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('archive')}
              className={navBtnClass(activePage === 'archive')}
            >
              {copy.navArchive}
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={() => onNavigatePage('user')}
                className={navBtnClass(activePage === 'user')}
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

        {/* Right: Sharp Segmented Switchers + Theme Toggle + Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {/* Region Switcher (ID | SG | MY) on sm+ top bar (moved to mobile utility strip on < sm to avoid narrow-phone overflow) */}
          <div className="hidden sm:flex items-center border border-[#2c2e38] bg-[#16171b]">
            <span
              className="inline-flex items-center justify-center px-2.5 h-10 border-r border-[#2c2e38] text-[#8e909c]"
              title="Region"
            >
              <Globe className="w-3.5 h-3.5 text-[#8e909c]" strokeWidth={1.75} />
            </span>
            {SUPPORTED_COUNTRIES.map(code => (
              <button
                key={code}
                type="button"
                onClick={() => handleSwitchCountry(code)}
                className={`min-w-[36px] h-10 px-2.5 text-xs font-semibold uppercase transition-colors cursor-pointer ${activeCountry === code
                    ? 'bg-white text-[#0d0d0f]'
                    : 'text-[#b4b4bc] hover:text-white'
                  }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>

          {/* Language Switcher (ID | EN) matching POBO ID|EN|中文 segmented block */}
          <div className="hidden sm:flex items-center border border-[#2c2e38] bg-[#16171b]">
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

          {/* Custom Smooth Data Reload Button */}
          <button
            type="button"
            onClick={() => void triggerCustomReload()}
            disabled={isCustomReloading}
            aria-label="Segarkan data halaman"
            title="Segarkan data (Custom Reload)"
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 shrink-0 border border-[#2c2e38] bg-[#16171b] text-white hover:border-[#525666] disabled:opacity-70 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 text-white ${isCustomReloading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
          </button>

          {/* Light / Dark Content Area Toggle matching POBO tracking site */}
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
                className="hidden sm:block h-10 bg-[#d12328] hover:bg-[#b51c20] text-white px-4 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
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
            <button
              type="button"
              onClick={() => onNavigatePage('archive')}
              className={navBtnClass(activePage === 'archive')}
            >
              {copy.navArchive}
            </button>
            {currentUser && (
              <button
                type="button"
                onClick={() => onNavigatePage('user')}
                className={navBtnClass(activePage === 'user')}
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

          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <div className="flex items-center border border-[#2c2e38] bg-[#16171b]" aria-label="Region">
              {SUPPORTED_COUNTRIES.map(code => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSwitchCountry(code)}
                  className={`px-2 h-7 text-[10px] font-bold uppercase cursor-pointer transition-colors ${activeCountry === code ? 'bg-white text-[#0d0d0f]' : 'text-[#b4b4bc]'
                    }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex items-center border border-[#2c2e38] bg-[#16171b]" aria-label="Language">
              {(['id', 'en'] as const).map(l => (
                <button
                  key={l}
                  type="button"
                  onClick={() => handleChangeLang(l)}
                  className={`px-2 h-7 text-[10px] font-bold uppercase cursor-pointer transition-colors ${activeLang === l ? 'bg-white text-[#0d0d0f]' : 'text-[#b4b4bc]'
                    }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
