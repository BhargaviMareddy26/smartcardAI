import React from 'react';
import { Calculator, ExternalLink, Heart, Trash2 } from 'lucide-react';
import { CardVisualArtwork } from '../components/CardVisualArtwork';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { LanguageCode, PageId } from '../types/card';
import { formatINR, getCardActionLink } from '../utils/cardCalculations';

interface FavouritesPageProps {
  language: LanguageCode;
  favourites: string[];
  onToggleFavourite: (cardId: string) => void;
  compareIds: string[];
  onToggleCompare: (cardId: string) => void;
  onOpenCalculator: (cardId: string) => void;
  onNavigate: (page: PageId) => void;
}

export const FavouritesPage: React.FC<FavouritesPageProps> = ({
  language,
  favourites,
  onToggleFavourite,
  compareIds,
  onToggleCompare,
  onOpenCalculator,
  onNavigate,
}) => {
  const copy = UI_COPY[language];
  const savedCards = CARDS_DATABASE.filter((c) => favourites.includes(c.id));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
          {copy.favourites.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{copy.favourites.subtitle}</p>
      </div>

      {savedCards.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#0A192F]">
            <Heart className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#0A192F]">
            {copy.favourites.emptyTitle}
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">{copy.favourites.emptyBody}</p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="rounded-lg bg-[#0A192F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 cursor-pointer"
            >
              {copy.favourites.exploreButton}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {savedCards.map((card) => {
            const isCompared = compareIds.includes(card.id);
            return (
              <article
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <CardVisualArtwork card={card} compact />
                  <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {card.category} · <span className="text-emerald-700 font-medium">{card.verificationStatus}</span>
                    </span>
                    {(() => {
                      const actionLink = getCardActionLink(card);
                      return (
                        <a
                          href={actionLink.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>{language === 'te' ? actionLink.labelTe : actionLink.labelEn}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      );
                    })()}
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#0A192F]">
                    {card.cardName}
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {language === 'te' ? card.te.summary : card.summary}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs font-mono-tabular text-slate-700">
                    <span>Joining: {formatINR(card.fees.joiningFee)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Annual: {formatINR(card.fees.annualFee)}</span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => onToggleCompare(card.id)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      isCompared
                        ? 'border-[#0A192F] bg-[#0A192F] text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isCompared ? copy.recommendations.addedToCompare : copy.recommendations.addToCompare}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(card.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Calculator className="h-3.5 w-3.5" />
                    <span>{copy.recommendations.calculateSavings}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavourite(card.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{copy.favourites.removeButton}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
