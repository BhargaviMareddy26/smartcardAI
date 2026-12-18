import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { EmploymentType, LanguageCode } from '../types/card';
import { evaluateCardEligibility, formatINR } from '../utils/cardCalculations';

interface EligibilityPageProps {
  language: LanguageCode;
  onOpenCalculator: (cardId: string) => void;
}

export const EligibilityPage: React.FC<EligibilityPageProps> = ({ language, onOpenCalculator }) => {
  const copy = UI_COPY[language];

  const [occupation, setOccupation] = useState('Office Employee');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Salaried');
  const [incomeRange, setIncomeRange] = useState<number>(30000);
  const [ageRange, setAgeRange] = useState<number>(25);
  const [hasFdCapacity, setHasFdCapacity] = useState(false);
  const [fdAmount, setFdAmount] = useState<number>(15000);

  const results = useMemo(() => {
    const query = {
      age: ageRange,
      monthlyIncome: incomeRange,
      employmentType,
      occupation,
      hasFdCapacity,
      fdAmount,
    };

    const assessments = CARDS_DATABASE.map((card) => evaluateCardEligibility(card, query));
    const rankOrder = {
      'Likely Eligible': 0,
      'Conditional / Check Terms': 1,
      'Not Eligible': 2,
    };
    return assessments.sort((a, b) => rankOrder[a.status] - rankOrder[b.status]);
  }, [ageRange, employmentType, fdAmount, hasFdCapacity, incomeRange, occupation]);

  const likelyCount = results.filter((r) => r.status === 'Likely Eligible').length;
  const conditionalCount = results.filter((r) => r.status === 'Conditional / Check Terms').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
          {copy.eligibility.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{copy.eligibility.subtitle}</p>
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-[#0A192F]">
          <Info className="h-4 w-4 shrink-0 text-blue-700 mt-0.5" />
          <span>{copy.eligibility.disclaimer}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Inputs */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {copy.eligibility.occupation}
            </label>
            <input
              type="text"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {copy.eligibility.employmentType}
            </label>
            <select
              value={employmentType}
              onChange={(e) => {
                const next = e.target.value as EmploymentType;
                setEmploymentType(next);
                if (next === 'No Regular Income' || next === 'Student') {
                  setIncomeRange(0);
                }
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="Salaried">Salaried</option>
              <option value="Self-Employed">Self-Employed</option>
              <option value="Student">Student</option>
              <option value="No Regular Income">No Regular Income</option>
              <option value="Retired">Retired</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {copy.eligibility.monthlyIncome}
            </label>
            <select
              value={incomeRange}
              onChange={(e) => setIncomeRange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900"
            >
              <option value={0}>₹0 (No regular income)</option>
              <option value={12000}>₹10,000 – ₹15,000</option>
              <option value={20000}>₹18,000 – ₹22,000</option>
              <option value={30000}>₹25,000 – ₹35,000</option>
              <option value={50000}>₹40,000 – ₹55,000</option>
              <option value={75000}>₹60,000 – ₹1,00,000+</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {copy.eligibility.age}
            </label>
            <select
              value={ageRange}
              onChange={(e) => setAgeRange(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900"
            >
              <option value={17}>16 – 17 years</option>
              <option value={20}>18 – 20 years</option>
              <option value={25}>21 – 28 years</option>
              <option value={35}>29 – 45 years</option>
              <option value={55}>46 – 60 years</option>
              <option value={65}>61 – 70 years</option>
            </select>
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasFdCapacity}
                onChange={(e) => setHasFdCapacity(e.target.checked)}
                className="mt-0.5"
              />
              <span>{copy.eligibility.hasFd}</span>
            </label>
            {hasFdCapacity && (
              <div>
                <label className="block text-xs font-medium text-slate-600">
                  {copy.eligibility.fdAmount}
                </label>
                <input
                  type="number"
                  min={5000}
                  step={5000}
                  value={fdAmount}
                  onChange={(e) => setFdAmount(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono-tabular text-sm text-slate-900"
                />
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3 text-xs text-slate-600 space-y-1">
            <div className="font-mono-tabular">
              {copy.eligibility.likelyEligible}: <strong>{likelyCount}</strong>
            </div>
            <div className="font-mono-tabular">
              {copy.eligibility.conditional}: <strong>{conditionalCount}</strong>
            </div>
          </div>
        </div>

        {/* Assessment Results */}
        <div className="lg:col-span-8 space-y-3">
          {results.map((item) => {
            const isLikely = item.status === 'Likely Eligible';
            const isConditional = item.status === 'Conditional / Check Terms';
            return (
              <div
                key={item.card.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500">
                      {item.card.category} · {item.card.bankName} · Min Income{' '}
                      <span className="font-mono-tabular">
                        {formatINR(item.card.eligibility.minMonthlyIncome)}
                      </span>
                    </div>
                    <h2 className="mt-1 font-display text-base font-bold text-[#0A192F]">
                      {item.card.cardName}
                    </h2>
                  </div>

                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                      isLikely
                        ? 'text-emerald-700'
                        : isConditional
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {isLikely ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : isConditional ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    <span>
                      {isLikely
                        ? copy.eligibility.likelyEligible
                        : isConditional
                          ? copy.eligibility.conditional
                          : copy.eligibility.notEligible}
                    </span>
                  </div>
                </div>

                <ul className="space-y-1 text-xs text-slate-600">
                  {item.reasons.map((r, idx) => (
                    <li key={idx}>• {r}</li>
                  ))}
                </ul>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenCalculator(item.card.id)}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    {copy.recommendations.calculateSavings} →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
