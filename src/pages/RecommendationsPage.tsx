import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  ExternalLink,
  Eye,
  GitCompareArrows,
  Heart,
  MessageSquareText,
  Search,
  UserCheck,
} from 'lucide-react';
import { CardDetailsModal } from '../components/CardDetailsModal';
import { CardVisualArtwork } from '../components/CardVisualArtwork';
import { CARD_CATEGORIES, CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { CardCategory, CardRecord, LanguageCode, PageId } from '../types/card';
import { formatINR, getCardActionLink } from '../utils/cardCalculations';

interface RecommendationsPageProps {
  language: LanguageCode;
  selectedCategory: CardCategory | 'All';
  onSelectCategory: (cat: CardCategory | 'All') => void;
  favourites: string[];
  onToggleFavourite: (cardId: string) => void;
  compareIds: string[];
  onToggleCompare: (cardId: string) => void;
  onOpenCalculator: (cardId: string) => void;
  onAskAiAboutCard: (card: CardRecord) => void;
  onNavigate: (page: PageId) => void;
}

const SHORT_CATEGORY_LABEL: Record<CardCategory, string> = {
  'Debit Cards': 'Debit',
  'Credit Cards': 'Credit',
  'Prepaid Cards': 'Prepaid',
  'Transit / NCMC Cards': 'Transit / NCMC',
  'Forex Cards': 'Forex',
  'Fuel Cards': 'Fuel',
  'Secured Credit Cards': 'Secured Credit',
};

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  language,
  selectedCategory,
  onSelectCategory,
  favourites,
  onToggleFavourite,
  compareIds,
  onToggleCompare,
  onOpenCalculator,
  onAskAiAboutCard,
  onNavigate,
}) => {
  const copy = UI_COPY[language];
  const isTe = language === 'te';
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<'all' | 'zero-fee' | 'no-income'>('all');
  const [modalCard, setModalCard] = useState<CardRecord | null>(null);

  const categoryTotalCount = useMemo(() => {
    if (selectedCategory === 'All') return CARDS_DATABASE.length;
    return CARDS_DATABASE.filter((card) => card.category === selectedCategory).length;
  }, [selectedCategory]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CARDS_DATABASE.filter((card) => {
      if (selectedCategory !== 'All' && card.category !== selectedCategory) return false;
      if (quickFilter === 'zero-fee' && card.fees.annualFee !== 0) return false;
      if (quickFilter === 'no-income' && card.eligibility.minMonthlyIncome > 0) return false;
      if (!q) return true;
      const haystack = [
        card.cardName,
        card.bankName,
        card.network,
        card.category,
        card.summary,
        card.te.summary,
        ...card.benefits,
        ...card.idealUseCases,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [selectedCategory, searchQuery, quickFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
          {copy.recommendations.title}
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm text-slate-600">{copy.recommendations.subtitle}</p>
        <p className="mt-2 text-xs text-slate-500">{copy.demoNoticeBanner}</p>
      </div>

      {/* Category Filter Tabs & Search */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5">
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              selectedCategory === 'All'
                ? 'bg-[#0A192F] text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#0A192F]'
            }`}
          >
            {isTe ? `అన్నీ (${CARDS_DATABASE.length})` : `All (${CARDS_DATABASE.length})`}
          </button>
          {CARD_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => onSelectCategory(cat)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0A192F]'
                }`}
              >
                {SHORT_CATEGORY_LABEL[cat]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.recommendations.searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start">
            <button
              type="button"
              onClick={() => setQuickFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                quickFilter === 'all'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              {isTe ? 'అన్ని కార్డులు' : 'All Cards'}
            </button>
            <button
              type="button"
              onClick={() => setQuickFilter('zero-fee')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                quickFilter === 'zero-fee'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              {isTe ? 'జీరో వార్షిక ఫీజు' : 'Zero Annual Fee'}
            </button>
            <button
              type="button"
              onClick={() => setQuickFilter('no-income')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                quickFilter === 'no-income'
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              {isTe ? 'ఆదాయ పత్రం లేదు' : 'No Income Proof'}
            </button>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-xs">
          {selectedCategory !== 'All' && categoryTotalCount === 0
            ? isTe
              ? 'ఈ విభాగంలో ఇంకా ధృవీకరించిన కార్డులు అందుబాటులో లేవు.'
              : 'No verified cards available yet.'
            : copy.recommendations.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredCards.map((card) => {
            const isFav = favourites.includes(card.id);
            const isCompare = compareIds.includes(card.id);
            const benefits = isTe ? card.te.benefits : card.benefits;
            const summary = isTe ? card.te.summary : card.summary;

            return (
              <article
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-blue-500"
              >
                <div>
                  <CardVisualArtwork card={card} compact />

                  <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span>{card.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{card.network}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-emerald-700">{card.verificationStatus}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{card.lastVerifiedDate}</span>
                  </div>

                  <h2 className="mt-1.5 font-display text-lg font-bold text-[#0A192F]">
                    {card.cardName}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">{card.bankName}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{summary}</p>

                  {/* Key Numeric Metrics */}
                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-100 py-3">
                    <div>
                      <div className="text-[11px] text-slate-500">{copy.recommendations.joiningFee}</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#0A192F]">
                        {formatINR(card.fees.joiningFee)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">{copy.recommendations.annualFee}</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#0A192F]">
                        {formatINR(card.fees.annualFee)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">{copy.recommendations.minIncome}</div>
                      <div className="font-mono-tabular text-sm font-semibold text-[#0A192F]">
                        {card.eligibility.minMonthlyIncome === 0
                          ? '₹0'
                          : formatINR(card.eligibility.minMonthlyIncome)}
                      </div>
                    </div>
                  </div>

                  <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                    {benefits.slice(0, 3).map((b, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actions Footer */}
                <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalCard(card)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-50 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{isTe ? 'వివరాలు' : 'Details'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAskAiAboutCard(card)}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                  >
                    <MessageSquareText className="h-3.5 w-3.5" />
                    <span>{isTe ? 'AI అడుగు' : 'Ask AI'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleCompare(card.id)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      isCompare
                        ? 'border-[#0A192F] bg-[#0A192F] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <GitCompareArrows className="h-3.5 w-3.5" />
                    <span>{isCompare ? copy.recommendations.addedToCompare : copy.recommendations.addToCompare}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavourite(card.id)}
                    aria-label="Save to favourites"
                    className={`ml-auto inline-flex h-8 w-8 items-center justify-center rounded-xl border cursor-pointer ${
                      isFav
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-300 bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-blue-700 text-blue-700' : ''}`} />
                  </button>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-blue-700">
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(card.id)}
                    className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Calculator className="h-3 w-3" />
                    <span>{copy.recommendations.calculateSavings}</span>
                  </button>
                  {(() => {
                    const actionLink = getCardActionLink(card);
                    return (
                      <a
                        href={actionLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <span>{isTe ? actionLink.labelTe : actionLink.labelEn}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => onNavigate('eligibility')}
                    className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <UserCheck className="h-3 w-3" />
                    <span>{copy.recommendations.checkEligibility}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CardDetailsModal
        card={modalCard}
        language={language}
        isFavourite={modalCard ? favourites.includes(modalCard.id) : false}
        isCompared={modalCard ? compareIds.includes(modalCard.id) : false}
        onClose={() => setModalCard(null)}
        onToggleFavourite={onToggleFavourite}
        onToggleCompare={onToggleCompare}
        onAskAiAboutCard={onAskAiAboutCard}
        onOpenCalculator={onOpenCalculator}
      />
    </div>
  );
};
