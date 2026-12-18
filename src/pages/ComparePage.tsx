import React from 'react';
import { Trash2 } from 'lucide-react';
import { CardVisualArtwork } from '../components/CardVisualArtwork';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { CardRecord, LanguageCode } from '../types/card';
import { formatINR } from '../utils/cardCalculations';

interface ComparePageProps {
  language: LanguageCode;
  compareIds: string[];
  onSetCompareSlot: (slotIndex: number, cardId: string) => void;
  onClearCompare: () => void;
}

export const ComparePage: React.FC<ComparePageProps> = ({
  language,
  compareIds,
  onSetCompareSlot,
  onClearCompare,
}) => {
  const copy = UI_COPY[language];
  const slots = [0, 1, 2];
  const selectedCards: Array<CardRecord | null> = slots.map((idx) => {
    const id = compareIds[idx];
    return CARDS_DATABASE.find((c) => c.id === id) || null;
  });

  const activeCards = selectedCards.filter((c): c is CardRecord => c !== null);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
            {copy.compare.title}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{copy.compare.subtitle}</p>
        </div>
        {activeCards.length > 0 && (
          <button
            type="button"
            onClick={onClearCompare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{copy.compare.clearAll}</span>
          </button>
        )}
      </div>

      {/* Slot Selectors */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {slots.map((slotIdx) => (
          <div key={slotIdx} className="rounded-xl border border-slate-200 bg-white p-4">
            <label className="block text-xs font-semibold text-slate-500">
              {copy.compare.slotLabel} {slotIdx + 1}
            </label>
            <select
              value={compareIds[slotIdx] || ''}
              onChange={(e) => onSetCompareSlot(slotIdx, e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">{copy.compare.selectPlaceholder}</option>
              {CARDS_DATABASE.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cardName} ({c.category})
                </option>
              ))}
            </select>
            {selectedCards[slotIdx] && (
              <div className="mt-3">
                <CardVisualArtwork card={selectedCards[slotIdx]!} compact />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Comparison Matrix */}
      {activeCards.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="w-56 px-5 py-4 font-display text-xs font-semibold text-slate-600">
                  {language === 'te' ? 'పోలిక అంశం' : 'Comparison Attribute'}
                </th>
                {activeCards.map((card) => (
                  <th key={card.id} className="px-5 py-4 font-display text-sm font-bold text-[#0A192F]">
                    {card.cardName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.bankAndStatus}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs text-slate-700">
                    <div className="font-medium text-slate-900">{card.bankName}</div>
                    <div className="text-slate-500">
                      {card.verificationStatus} · {card.lastVerifiedDate}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.category}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs text-slate-800">
                    {card.category} · {card.network}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.joiningFee}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 font-mono-tabular text-sm font-semibold text-[#0A192F]">
                    {formatINR(card.fees.joiningFee)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.annualFee}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 font-mono-tabular text-sm font-semibold text-[#0A192F]">
                    {formatINR(card.fees.annualFee)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.feeWaiver}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs text-slate-700">
                    {card.fees.annualFeeWaiverSpend
                      ? `${formatINR(card.fees.annualFeeWaiverSpend)} / year`
                      : card.fees.annualFee === 0
                        ? language === 'te'
                          ? 'ఫీజు ₹0 (మాఫీ అవసరం లేదు)'
                          : 'Zero annual fee'
                        : language === 'te'
                          ? 'మాఫీ నిబంధన లేదు'
                          : 'No waiver published'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.cashbackRewards}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs leading-relaxed text-slate-700">
                    {language === 'te' ? card.te.rewardRuleSummary : card.rewardRules.ruleSummary}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.travelBenefits}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs text-slate-700 space-y-1">
                    <div>
                      Transit rate:{' '}
                      <span className="font-mono-tabular font-semibold">
                        {(card.rewardRules.transitRate * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div>
                      Forex markup:{' '}
                      <span className="font-mono-tabular font-semibold">
                        {card.fees.forexMarkupPercent === null
                          ? 'Domestic only'
                          : `${card.fees.forexMarkupPercent}%`}
                      </span>
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.eligibility}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs leading-relaxed text-slate-700 space-y-1">
                    <div>
                      Age: <span className="font-mono-tabular">{card.eligibility.minAge}–{card.eligibility.maxAge}</span> ·
                      Min Income: <span className="font-mono-tabular">{formatINR(card.eligibility.minMonthlyIncome)}</span>
                    </div>
                    <div className="text-slate-600">
                      {language === 'te' ? card.te.eligibilityNotes : card.eligibility.notes}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.advantages}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs leading-relaxed text-slate-700">
                    <ul className="space-y-1">
                      {(language === 'te' ? card.te.advantages : card.advantages).map((a, i) => (
                        <li key={i}>• {a}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.disadvantages}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs leading-relaxed text-slate-700">
                    <ul className="space-y-1">
                      {(language === 'te' ? card.te.disadvantages : card.disadvantages).map((d, i) => (
                        <li key={i}>• {d}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">
                  {copy.compare.rows.unsuitableFor}
                </td>
                {activeCards.map((card) => (
                  <td key={card.id} className="px-5 py-3.5 text-xs leading-relaxed text-slate-700">
                    <ul className="space-y-1">
                      {(language === 'te' ? card.te.unsuitableFor : card.unsuitableFor).map((u, i) => (
                        <li key={i}>• {u}</li>
                      ))}
                    </ul>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
