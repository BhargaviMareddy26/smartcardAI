import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { LanguageCode, MonthlySpendInput } from '../types/card';
import { calculateCardSavings, formatINR } from '../utils/cardCalculations';

interface CalculatorPageProps {
  language: LanguageCode;
  selectedCardId: string;
  onSelectCardId: (id: string) => void;
}

export const CalculatorPage: React.FC<CalculatorPageProps> = ({
  language,
  selectedCardId,
  onSelectCardId,
}) => {
  const copy = UI_COPY[language];

  const [spend, setSpend] = useState<MonthlySpendInput>({
    onlineShopping: 6000,
    transitCommute: 2000,
    fuel: 1500,
    diningGrocery: 4000,
    internationalTravel: 0,
    generalRetail: 2500,
  });

  const activeCard = useMemo(
    () => CARDS_DATABASE.find((c) => c.id === selectedCardId) || CARDS_DATABASE[0],
    [selectedCardId]
  );

  const calculation = useMemo(
    () => calculateCardSavings(activeCard, spend),
    [activeCard, spend]
  );

  const updateField = (key: keyof MonthlySpendInput, val: string) => {
    const parsed = Math.max(0, Number(val) || 0);
    setSpend((prev) => ({ ...prev, [key]: parsed }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
          {copy.calculator.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{copy.calculator.subtitle}</p>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-[#0A192F]">
          <Info className="h-4 w-4 shrink-0 text-blue-700 mt-0.5" />
          <span>{copy.calculator.disclaimer}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Input Column */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5 h-fit">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {copy.calculator.selectCard}
            </label>
            <select
              value={activeCard.id}
              onChange={(e) => onSelectCardId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {CARDS_DATABASE.map((card) => (
                <option key={card.id} value={card.id}>
                  {card.cardName} ({card.category})
                </option>
              ))}
            </select>
            <p className="mt-2 text-xs text-slate-500">
              {language === 'te' ? activeCard.te.rewardRuleSummary : activeCard.rewardRules.ruleSummary}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-[#0A192F]">
              {copy.calculator.monthlySpendHeading}
            </h2>

            {(
              [
                ['onlineShopping', copy.calculator.categories.onlineShopping],
                ['transitCommute', copy.calculator.categories.transitCommute],
                ['fuel', copy.calculator.categories.fuel],
                ['diningGrocery', copy.calculator.categories.diningGrocery],
                ['internationalTravel', copy.calculator.categories.internationalTravel],
                ['generalRetail', copy.calculator.categories.generalRetail],
              ] as Array<[keyof MonthlySpendInput, string]>
            ).map(([key, label]) => (
              <div key={key}>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor={`spend-${key}`} className="font-medium text-slate-700">
                    {label}
                  </label>
                  <span className="font-mono-tabular font-semibold text-[#0A192F]">
                    {formatINR(spend[key])}/mo
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    id={`spend-${key}`}
                    type="range"
                    min={0}
                    max={50000}
                    step={500}
                    value={spend[key]}
                    onChange={(e) => updateField(key, e.target.value)}
                    className="flex-1 accent-[#0A192F]"
                  />
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={spend[key]}
                    onChange={(e) => updateField(key, e.target.value)}
                    className="w-24 rounded-md border border-slate-300 px-2 py-1 font-mono-tabular text-xs text-slate-900"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Transparent Math & Summary Column */}
        <div className="lg:col-span-7 space-y-5">
          {/* 4-metric Summary */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{copy.calculator.totalAnnualSpend}</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-[#0A192F]">
                {formatINR(calculation.totalAnnualSpend)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{copy.calculator.grossAnnualRewards}</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-blue-700">
                {formatINR(calculation.grossAnnualRewards)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">{copy.calculator.annualFeeApplied}</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-slate-800">
                -{formatINR(calculation.effectiveAnnualFee)}
              </div>
              {calculation.feeWaived && (
                <div className="mt-0.5 text-[11px] text-emerald-700">
                  {copy.calculator.feeWaivedNote}
                </div>
              )}
            </div>
            <div className="rounded-xl border border-[#0A192F] bg-[#0A192F] p-4 text-white">
              <div className="text-xs text-blue-200">{copy.calculator.netEstimatedBenefit}</div>
              <div className="mt-1 font-mono-tabular text-lg font-bold">
                {formatINR(calculation.netEstimatedAnnualBenefit)}
              </div>
            </div>
          </div>

          {/* Transparent Breakdown Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-semibold">{copy.calculator.tableHeaders.category}</th>
                  <th className="px-4 py-3 text-right font-semibold">{copy.calculator.tableHeaders.monthly}</th>
                  <th className="px-4 py-3 text-right font-semibold">{copy.calculator.tableHeaders.annual}</th>
                  <th className="px-4 py-3 text-right font-semibold">{copy.calculator.tableHeaders.rate}</th>
                  <th className="px-4 py-3 text-right font-semibold">{copy.calculator.tableHeaders.cap}</th>
                  <th className="px-4 py-3 text-right font-semibold">{copy.calculator.tableHeaders.estReward}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {calculation.lines.map((line) => (
                  <tr key={line.categoryKey} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-800">{line.label}</td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700">
                      {formatINR(line.monthlySpend)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700">
                      {formatINR(line.annualSpend)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700">
                      {line.ratePercent}%
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-600">
                      {line.monthlyCap === null
                        ? 'Uncapped'
                        : line.monthlyCap === 0
                          ? '—'
                          : `${formatINR(line.monthlyCap)}/mo`}
                      {line.capApplied && (
                        <span className="block text-[10px] text-amber-700">Cap reached</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-[#0A192F]">
                      {formatINR(line.estimatedAnnualReward)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Exclusions & Rules */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-600">
            <div className="font-semibold text-[#0A192F]">{copy.calculator.exclusionsHeading}</div>
            <ul className="space-y-1">
              {(language === 'te' ? activeCard.te.exclusions : activeCard.rewardRules.exclusions).map(
                (ex, idx) => (
                  <li key={idx}>• {ex}</li>
                )
              )}
            </ul>
            {activeCard.fees.annualFeeWaiverSpend && (
              <div className="pt-1 text-slate-500">
                Fee waiver threshold:{' '}
                <span className="font-mono-tabular">
                  {formatINR(activeCard.fees.annualFeeWaiverSpend)}
                </span>{' '}
                annual spend. Joining fee ({formatINR(activeCard.fees.joiningFee)}) is one-time and not included in recurring annual calculation.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
