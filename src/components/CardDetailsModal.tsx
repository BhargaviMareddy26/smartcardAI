import React from 'react';
import {
  AlertTriangle,
  Calculator,
  Check,
  ExternalLink,
  GitCompareArrows,
  Heart,
  MessageSquareText,
  X,
} from 'lucide-react';
import { CardVisualArtwork } from './CardVisualArtwork';
import { UI_COPY } from '../data/translations';
import { CardRecord, LanguageCode } from '../types/card';
import {
  AFFILIATE_DISCLOSURE,
  formatINR,
  getCardActionLink,
} from '../utils/cardCalculations';

interface CardDetailsModalProps {
  card: CardRecord | null;
  language: LanguageCode;
  isFavourite: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleFavourite: (cardId: string) => void;
  onToggleCompare: (cardId: string) => void;
  onAskAiAboutCard: (card: CardRecord) => void;
  onOpenCalculator: (cardId: string) => void;
}

export const CardDetailsModal: React.FC<CardDetailsModalProps> = ({
  card,
  language,
  isFavourite,
  isCompared,
  onClose,
  onToggleFavourite,
  onToggleCompare,
  onAskAiAboutCard,
  onOpenCalculator,
}) => {
  if (!card) return null;
  const copy = UI_COPY[language];
  const isTe = language === 'te';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={card.cardName}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-blue-700">
              {card.category} · {card.bankName} · {card.verificationStatus}
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0A192F]">{card.cardName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <CardVisualArtwork card={card} compact />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          {isTe ? card.te.summary : card.summary}
        </p>

        {/* Fee & Income Summary */}
        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
          <div>
            <div className="text-[11px] text-slate-500">{copy.recommendations.joiningFee}</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#0A192F]">
              {formatINR(card.fees.joiningFee)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">{copy.recommendations.annualFee}</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#0A192F]">
              {formatINR(card.fees.annualFee)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">{copy.recommendations.minIncome}</div>
            <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[#0A192F]">
              {card.eligibility.minMonthlyIncome === 0
                ? '₹0'
                : formatINR(card.eligibility.minMonthlyIncome)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">{copy.recommendations.lastVerified}</div>
            <div className="mt-0.5 font-mono-tabular text-xs font-semibold text-slate-700">
              {card.lastVerifiedDate}
            </div>
          </div>
        </div>

        {/* Reward Rules & Exclusions */}
        <div className="mt-5 space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-xs">
          <div className="font-semibold text-[#0A192F]">
            {isTe ? 'రివార్డ్ నియమాలు' : 'Reward Rules & Caps'}
          </div>
          <p className="text-slate-700">
            {isTe ? card.te.rewardRuleSummary : card.rewardRules.ruleSummary}
          </p>
          <div className="text-slate-600">
            {(isTe ? card.te.exclusions : card.rewardRules.exclusions).map((ex, i) => (
              <div key={i}>• {ex}</div>
            ))}
          </div>
        </div>

        {/* Benefits, Eligibility, Pros & Cons */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <div className="font-semibold text-[#0A192F]">
              {isTe ? 'ప్రధాన ప్రయోజనాలు' : 'Key Benefits'}
            </div>
            <ul className="mt-2 space-y-1.5 text-slate-700">
              {(isTe ? card.te.benefits : card.benefits).map((b, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className="font-semibold text-amber-800">
              {isTe ? 'పరిమితులు & సరిపడని పరిస్థితులు' : 'Disadvantages & Unsuitable For'}
            </div>
            <ul className="mt-2 space-y-1.5 text-slate-600">
              {(isTe ? card.te.disadvantages : card.disadvantages).map((d, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                  <span>{d}</span>
                </li>
              ))}
              {(isTe ? card.te.unsuitableFor : card.unsuitableFor).map((u, i) => (
                <li key={`u-${i}`} className="text-slate-500">
                  • {u}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-4 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">
            {isTe ? 'అర్హత: ' : 'Eligibility: '}
          </span>
          {isTe ? card.te.eligibilityNotes : card.eligibility.notes}
        </div>

        <div className="mt-3 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span>{copy.recommendations.officialSource}:</span>
            <a
              href={card.officialSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-700 hover:underline truncate"
            >
              <span className="truncate">{card.officialSourceUrl}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>

          {(() => {
            const actionLink = getCardActionLink(card);
            return (
              <a
                href={actionLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <span>{isTe ? actionLink.labelTe : actionLink.labelEn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            );
          })()}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          {isTe ? AFFILIATE_DISCLOSURE.te : AFFILIATE_DISCLOSURE.en}
        </p>

        {/* Footer Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => {
              onAskAiAboutCard(card);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span>{isTe ? 'AI ని ఈ కార్డ్ గురించి అడగండి' : 'Ask AI About This Card'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(card.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
              isCompared
                ? 'border-[#0A192F] bg-[#0A192F] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>{isCompared ? copy.recommendations.addedToCompare : copy.recommendations.addToCompare}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFavourite(card.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
              isFavourite
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${isFavourite ? 'fill-blue-700 text-blue-700' : ''}`} />
            <span>{isFavourite ? copy.recommendations.savedFavourite : copy.recommendations.saveFavourite}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenCalculator(card.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer ml-auto"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span>{copy.recommendations.calculateSavings}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
