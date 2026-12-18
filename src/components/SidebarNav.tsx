import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Compass,
  CreditCard,
  GitCompareArrows,
  Globe,
  Heart,
  Home,
  Info,
  Menu,
  MessageSquareText,
  UserCheck,
  X,
} from 'lucide-react';
import { UI_COPY } from '../data/translations';
import { LanguageCode, PageId } from '../types/card';

interface SidebarNavProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  favouritesCount: number;
  compareCount: number;
}

const NAV_ITEMS: Array<{ id: PageId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', icon: Home },
  { id: 'advisor', icon: MessageSquareText },
  { id: 'recommendations', icon: Compass },
  { id: 'compare', icon: GitCompareArrows },
  { id: 'eligibility', icon: UserCheck },
  { id: 'calculator', icon: Calculator },
  { id: 'favourites', icon: Heart },
  { id: 'about', icon: Info },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  currentPage,
  onNavigate,
  language,
  onLanguageChange,
  favouritesCount,
  compareCount,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const copy = UI_COPY[language];

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setDrawerOpen(false);
  };

  return (
    <>
      {/* Compact Executive Top Bar (Side Navigation Hidden by Default) */}
      <header className="sticky top-0 z-40 h-[56px] border-b border-slate-800 bg-[#0A192F] text-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={drawerOpen}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white hover:bg-white/15 transition-colors duration-150 cursor-pointer"
            >
              {drawerOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>

            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                <CreditCard className="h-4 w-4" />
              </span>
              <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
                {copy.brand}
              </span>
            </button>

            <span className="hidden sm:inline text-slate-600 select-none" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-xs font-medium text-sky-200/80 truncate">
              {copy.nav[currentPage]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={copy.languageLabel}
              className="inline-flex rounded-lg border border-white/10 bg-white/5 p-0.5"
            >
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  language === 'en' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('te')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  language === 'te' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                తెలుగు
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Collapsible Slide-Out Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[1px] transition-opacity"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <aside
            aria-label="Main Navigation"
            className="relative z-10 flex h-full w-[272px] max-w-[84vw] flex-col border-r border-slate-800 bg-[#0A192F] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <CreditCard className="h-4.5 w-4.5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-base font-bold tracking-tight text-white truncate">
                    {copy.brand}
                  </span>
                  <span className="block text-[11px] text-sky-200/75 truncate">
                    {language === 'te' ? 'భారతీయ కార్డ్ సహాయకుడు' : 'Indian Card Assistant'}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
              {NAV_ITEMS.map(({ id, icon: Icon }) => {
                const active = currentPage === id;
                const isAdvisor = id === 'advisor';
                const badgeCount =
                  id === 'favourites' ? favouritesCount : id === 'compare' ? compareCount : 0;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNav(id)}
                    className={`group flex w-full items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white'
                        : isAdvisor
                          ? 'bg-white/8 text-sky-100 hover:bg-white/14 hover:text-white'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? 'text-white'
                            : isAdvisor
                              ? 'text-sky-300'
                              : 'text-slate-400 group-hover:text-sky-200'
                        }`}
                      />
                      <span className="truncate">{copy.nav[id]}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`font-mono-tabular text-xs font-medium ${
                          active ? 'text-white' : 'text-sky-300'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Globe className="h-3.5 w-3.5 text-sky-300" />
                  <span>{copy.languageLabel}</span>
                </span>
              </div>
              <div
                role="group"
                aria-label={copy.languageLabel}
                className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-white/5 p-1"
              >
                <button
                  type="button"
                  onClick={() => onLanguageChange('en')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    language === 'en'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onLanguageChange('te')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    language === 'te'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  తెలుగు
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
