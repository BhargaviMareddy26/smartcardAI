/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { SidebarNav } from './components/SidebarNav';
import { CARDS_DATABASE } from './data/cardsDatabase';
import { UI_COPY } from './data/translations';
import { AboutPage } from './pages/AboutPage';
import { AdvisorPage } from './pages/AdvisorPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { ComparePage } from './pages/ComparePage';
import { EligibilityPage } from './pages/EligibilityPage';
import { FavouritesPage } from './pages/FavouritesPage';
import { HomePage } from './pages/HomePage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import {
  CardCategory,
  CardRecord,
  LanguageCode,
  PageId,
  PersistedAdvisorState,
} from './types/card';

const FAVOURITES_STORAGE_KEY = 'smartcard_ai_favourites_v1';
const LANGUAGE_STORAGE_KEY = 'smartcard_ai_lang_v1';
const LEGACY_ADVISOR_CHAT_STORAGE_KEY = 'smartcard_ai_advisor_chat_v1';

const EMPTY_ADVISOR_STATE: PersistedAdvisorState = {
  messages: [],
  latestResponse: null,
  editableProfile: null,
};

function loadFavourites(): string[] {
  try {
    const raw = localStorage.getItem(FAVOURITES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

// Change this single constant to 'home' to restore the classic overview homepage as the default landing screen.
const DEFAULT_LANDING_PAGE: PageId = 'advisor';

const VALID_PAGES: PageId[] = [
  'home',
  'advisor',
  'recommendations',
  'compare',
  'eligibility',
  'calculator',
  'favourites',
  'about',
];

function getInitialPageFromHash(): PageId {
  const hash = window.location.hash.replace(/^#\/?/, '') as PageId;
  return VALID_PAGES.includes(hash) ? hash : DEFAULT_LANDING_PAGE;
}

function getInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return saved === 'te' ? 'te' : 'en';
  } catch {
    return 'en';
  }
}

export default function App() {
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);
  const [currentPage, setCurrentPage] = useState<PageId>(getInitialPageFromHash);
  const [favourites, setFavourites] = useState<string[]>(loadFavourites);
  const [compareIds, setCompareIds] = useState<string[]>(() =>
    [CARDS_DATABASE[0]?.id, CARDS_DATABASE[2]?.id].filter((id): id is string => Boolean(id))
  );
  const [selectedCategory, setSelectedCategory] = useState<CardCategory | 'All'>('All');
  const [calculatorCardId, setCalculatorCardId] = useState<string>(CARDS_DATABASE[0]?.id || '');
  const [advisorInitialPrompt, setAdvisorInitialPrompt] = useState<string | null>(null);
  const [advisorInitialFocusedCardId, setAdvisorInitialFocusedCardId] = useState<string | null>(null);

  // Kept in React memory only so chat stays intact while navigating pages in the same visit,
  // and starts completely fresh whenever the site is newly opened or reloaded.
  const [advisorState, setAdvisorState] = useState<PersistedAdvisorState>(EMPTY_ADVISOR_STATE);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_ADVISOR_CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const navigate = useCallback((page: PageId) => {
    setCurrentPage(page);
    if (window.location.hash !== `#/${page}`) {
      window.location.hash = `#/${page}`;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(getInitialPageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(favourites));
    } catch {
      // Ignore storage quota errors
    }
  }, [favourites]);

  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }, [language]);

  const toggleFavourite = (cardId: string) => {
    setFavourites((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const toggleCompare = (cardId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 3) {
        return [prev[1], prev[2], cardId];
      }
      return [...prev, cardId];
    });
  };

  const setCompareSlot = (slotIndex: number, cardId: string) => {
    setCompareIds((prev) => {
      const next = [...prev];
      while (next.length <= slotIndex) next.push('');
      next[slotIndex] = cardId;
      return next.filter(Boolean);
    });
  };

  const openCalculatorForCard = (cardId: string) => {
    setCalculatorCardId(cardId);
    navigate('calculator');
  };

  const handleSelectCategoryFromHome = (category: CardCategory) => {
    setSelectedCategory(category);
    navigate('recommendations');
  };

  const handleRunScenarioInAdvisor = (prompt: string) => {
    setAdvisorInitialFocusedCardId(null);
    setAdvisorInitialPrompt(prompt);
    navigate('advisor');
  };

  const handleAskAiAboutCardFromExplore = (card: CardRecord) => {
    const prompt =
      language === 'te'
        ? `${card.cardName} గురించి పూర్తి వివరాలు, ఫీజులు, ప్రయోజనాలు మరియు ఎవరికి సరిపడదో చెప్పండి.`
        : `Tell me more about ${card.cardName}: its fees, eligibility, advantages, and limitations.`;
    setAdvisorInitialFocusedCardId(card.id);
    setAdvisorInitialPrompt(prompt);
    navigate('advisor');
  };

  const clearAdvisorConversation = () => {
    setAdvisorState(EMPTY_ADVISOR_STATE);
  };

  const copy = UI_COPY[language];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SidebarNav
        currentPage={currentPage}
        onNavigate={navigate}
        language={language}
        onLanguageChange={setLanguage}
        favouritesCount={favourites.length}
        compareCount={compareIds.length}
      />

      <div className="flex min-h-[calc(100vh-56px)] flex-col">
        <main className="flex-1">
          {currentPage === 'home' && (
            <HomePage
              language={language}
              onNavigate={navigate}
              onSelectCategory={handleSelectCategoryFromHome}
              onRunScenarioInAdvisor={handleRunScenarioInAdvisor}
            />
          )}

          {currentPage === 'advisor' && (
            <AdvisorPage
              language={language}
              advisorState={advisorState}
              onUpdateAdvisorState={setAdvisorState}
              onClearConversation={clearAdvisorConversation}
              initialPrompt={advisorInitialPrompt}
              initialFocusedCardId={advisorInitialFocusedCardId}
              onClearInitialPrompt={() => {
                setAdvisorInitialPrompt(null);
                setAdvisorInitialFocusedCardId(null);
              }}
              favourites={favourites}
              onToggleFavourite={toggleFavourite}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
              onOpenCalculator={openCalculatorForCard}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'recommendations' && (
            <RecommendationsPage
              language={language}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              favourites={favourites}
              onToggleFavourite={toggleFavourite}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
              onOpenCalculator={openCalculatorForCard}
              onAskAiAboutCard={handleAskAiAboutCardFromExplore}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'compare' && (
            <ComparePage
              language={language}
              compareIds={compareIds}
              onSetCompareSlot={setCompareSlot}
              onClearCompare={() => setCompareIds([])}
            />
          )}

          {currentPage === 'eligibility' && (
            <EligibilityPage language={language} onOpenCalculator={openCalculatorForCard} />
          )}

          {currentPage === 'calculator' && (
            <CalculatorPage
              language={language}
              selectedCardId={calculatorCardId}
              onSelectCardId={setCalculatorCardId}
            />
          )}

          {currentPage === 'favourites' && (
            <FavouritesPage
              language={language}
              favourites={favourites}
              onToggleFavourite={toggleFavourite}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
              onOpenCalculator={openCalculatorForCard}
              onNavigate={navigate}
            />
          )}

          {currentPage === 'about' && <AboutPage language={language} onNavigate={navigate} />}
        </main>

        {currentPage !== 'advisor' && (
          <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="space-y-1">
                <div className="font-display text-sm font-bold text-[#0A192F]">{copy.brand}</div>
                <p className="text-xs text-slate-500 max-w-xl">{copy.demoNoticeBanner}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
                <button
                  type="button"
                  onClick={() => navigate('advisor')}
                  className="hover:text-blue-700 cursor-pointer"
                >
                  {copy.nav.advisor}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('eligibility')}
                  className="hover:text-blue-700 cursor-pointer"
                >
                  {copy.nav.eligibility}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('about')}
                  className="hover:text-blue-700 cursor-pointer"
                >
                  {copy.nav.about}
                </button>
              </div>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
