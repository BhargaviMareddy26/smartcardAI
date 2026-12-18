import React, { useState } from 'react';
import {
  ArrowRight,
  Bus,
  Calculator,
  CreditCard,
  Fuel,
  Globe2,
  Landmark,
  Lock,
  MessageSquareText,
  Send,
  Wallet,
} from 'lucide-react';
import { CARD_CATEGORIES, CARDS_DATABASE } from '../data/cardsDatabase';
import { TEST_SCENARIOS, UI_COPY } from '../data/translations';
import { CardCategory, LanguageCode, PageId } from '../types/card';

interface HomePageProps {
  language: LanguageCode;
  onNavigate: (page: PageId) => void;
  onSelectCategory: (category: CardCategory) => void;
  onRunScenarioInAdvisor: (prompt: string) => void;
}

const CATEGORY_ICONS: Record<CardCategory, React.ReactNode> = {
  'Debit Cards': <Landmark className="h-4.5 w-4.5 text-blue-700" />,
  'Credit Cards': <CreditCard className="h-4.5 w-4.5 text-blue-700" />,
  'Prepaid Cards': <Wallet className="h-4.5 w-4.5 text-blue-700" />,
  'Transit / NCMC Cards': <Bus className="h-4.5 w-4.5 text-blue-700" />,
  'Forex Cards': <Globe2 className="h-4.5 w-4.5 text-blue-700" />,
  'Fuel Cards': <Fuel className="h-4.5 w-4.5 text-blue-700" />,
  'Secured Credit Cards': <Lock className="h-4.5 w-4.5 text-blue-700" />,
};

const CATEGORY_DESC_TE: Record<CardCategory, string> = {
  'Debit Cards': 'మీ బ్యాంక్ ఖాతా బ్యాలెన్స్ నుండే నేరుగా ఖర్చు చేయడానికి అప్పులేని కార్డులు.',
  'Credit Cards': 'రివార్డులు మరియు క్యాష్‌బ్యాక్‌తో కూడిన నెలవారీ బిల్లింగ్ క్రెడిట్ కార్డులు.',
  'Prepaid Cards': 'ఆదాయ ధృవీకరణ లేకుండా బడ్జెట్ లోడ్ చేసుకుని వాడే కార్డులు.',
  'Transit / NCMC Cards': 'బస్సు మరియు మెట్రో గేట్ల వద్ద ఆఫ్‌లైన్ ట్యాప్-అండ్-పే కోసం.',
  'Forex Cards': 'విదేశీ ప్రయాణాల్లో తక్కువ లేదా 0% ఫారెక్స్ మార్కప్ కార్డులు.',
  'Fuel Cards': 'పెట్రోల్/డీజిల్ పై రివార్డులు మరియు సర్‌ఛార్జ్ మాఫీ కార్డులు.',
  'Secured Credit Cards': 'ఫిక్స్‌డ్ డిపాజిట్ (FD) ఆధారంగా క్రెడిట్ స్కోర్ నిర్మించే కార్డులు.',
};

const CATEGORY_DESC_EN: Record<CardCategory, string> = {
  'Debit Cards': 'Direct bank-linked cards for debt-free everyday spending and ATM access.',
  'Credit Cards': 'Revolving credit lines with structured cashback, rewards, and waiver rules.',
  'Prepaid Cards': 'Reloadable budget cards accessible without salary slips or credit checks.',
  'Transit / NCMC Cards': 'Offline tap-and-pay mobility cards built for Indian buses and metros.',
  'Forex Cards': 'Multi-currency travel cards designed to reduce cross-currency markup.',
  'Fuel Cards': 'Specialized fuel rewards and surcharge waiver cards for regular commuters.',
  'Secured Credit Cards': 'Fixed-Deposit backed credit cards that build credit without salary proof.',
};

export const HomePage: React.FC<HomePageProps> = ({
  language,
  onNavigate,
  onSelectCategory,
  onRunScenarioInAdvisor,
}) => {
  const copy = UI_COPY[language];
  const isTe = language === 'te';
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) {
      onNavigate('advisor');
      return;
    }
    onRunScenarioInAdvisor(quickQuery.trim());
  };

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-8 sm:px-6 lg:py-12">
      {/* Executive Hero Workspace Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-wide text-blue-700">
              {copy.home.kicker}
            </p>
            <h1
              className="mt-3 font-display text-[clamp(1.75rem,3.2vw,2.65rem)] font-extrabold tracking-tight text-[#0A192F] leading-[1.14]"
              style={{ textWrap: 'balance' }}
            >
              {copy.home.headline}
            </h1>
            <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600">
              {copy.home.subheadline}
            </p>

            {/* Primary Conversational Prompt Input */}
            <form onSubmit={handleQuickAsk} className="mt-7 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <MessageSquareText className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={
                    isTe
                      ? 'మీ అవసరాన్ని ఇక్కడ రాయండి (ఉదా: ₹30,000 జీతం, బస్సు ప్రయాణం)...'
                      : 'Describe your income & spend (e.g., ₹30,000/mo, daily bus travel)...'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none transition-colors duration-150"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" />
                <span>{copy.home.primaryAction}</span>
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => onNavigate('recommendations')}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0A192F] hover:text-blue-700 transition-colors cursor-pointer"
              >
                <span>{copy.home.secondaryAction}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {CARDS_DATABASE.length} {isTe ? 'ధృవీకరించిన బ్యాంక్ కార్డులు' : 'Verified Indian Bank Cards'}
              </span>
              <span aria-hidden="true">·</span>
              <span>English & తెలుగు</span>
            </div>
          </div>

          <div className="lg:col-span-5 flex">
            <div className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-[#0A192F] min-h-[240px]">
              {!heroImgFailed ? (
                <>
                  <img
                    src="/src/assets/images/hero_smartcard_fintech_1797242089846.jpg"
                    alt="Minimalist navy blue and brushed steel payment cards"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A192F]/35 via-transparent to-transparent"
                    aria-hidden="true"
                  />
                </>
              ) : (
                <div className="flex h-full min-h-[240px] flex-col items-center justify-center bg-[#0A192F] p-8 text-center text-white">
                  <CreditCard className="h-10 w-10 text-sky-300" />
                  <p className="mt-3 font-display text-lg font-semibold">SmartCard AI</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capability Strip */}
        <div className="grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 bg-slate-50/75 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          <div className="px-6 py-5 sm:px-8">
            <div className="font-mono-tabular text-lg font-bold text-[#0A192F]">07</div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800">
              {isTe ? 'కార్డ్ విభాగాలు' : 'Card Categories'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Debit, Credit, Prepaid, NCMC, Forex, Fuel, Secured
            </div>
          </div>
          <div className="px-6 py-5 sm:px-8">
            <div className="font-mono-tabular text-lg font-bold text-[#0A192F]">Top 3</div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800">
              {isTe ? 'చాట్‌లోనే సిఫార్సులు' : 'In-Chat Ranked Picks'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {isTe ? 'సూటబిలిటీ స్కోర్ & పరిమితులతో' : 'Suitability score, pros, cons & follow-ups'}
            </div>
          </div>
          <div className="px-6 py-5 sm:px-8">
            <div className="font-mono-tabular text-lg font-bold text-[#0A192F]">₹ Math</div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800">
              {isTe ? 'క్యాప్ ఆధారిత ఆదా గణితం' : 'Cap-Aware Savings Math'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {isTe ? 'నెలవారీ క్యాప్ & ఫీజుల తర్వాత నికర విలువ' : 'Computes caps, exclusions & fee waivers'}
            </div>
          </div>
          <div className="px-6 py-5 sm:px-8">
            <div className="font-mono-tabular text-lg font-bold text-[#0A192F]">EN / తె</div>
            <div className="mt-0.5 text-xs font-semibold text-slate-800">
              {isTe ? 'ద్విభాషా & వాయిస్ సలహా' : 'Bilingual & Voice Ready'}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {isTe ? 'టెక్స్ట్ లేదా మైక్రోఫోన్ ద్వారా' : 'Speak or type naturally in two languages'}
            </div>
          </div>
        </div>
      </section>

      {/* 7 Supported Card Categories */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0A192F]">
              {copy.home.categoriesTitle}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">{copy.home.categoriesSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.home.secondaryAction} →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CARD_CATEGORIES.map((category) => {
            const count = CARDS_DATABASE.filter((c) => c.category === category).length;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-all duration-150 hover:border-blue-600 hover:-translate-y-0.5 cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50">
                      {CATEGORY_ICONS[category]}
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-500">
                      {count === 0
                        ? isTe
                          ? 'కార్డులు లేవు'
                          : 'No verified cards yet'
                        : `${count} ${isTe ? 'కార్డులు' : 'cards'}`}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold text-[#0A192F] group-hover:text-blue-700 transition-colors">
                    {category}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {isTe ? CATEGORY_DESC_TE[category] : CATEGORY_DESC_EN[category]}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                  <span>{isTe ? 'కార్డులు చూడండి' : 'Explore category'}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}

          <div className="flex flex-col justify-between rounded-xl border border-[#0A192F] bg-[#0A192F] p-5 text-white">
            <div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
                <Calculator className="h-4.5 w-4.5 text-sky-300" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold">
                {isTe ? 'పోలిక, అర్హత & ఆదా టూల్స్' : 'Compare, Eligibility & Math'}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                {isTe
                  ? '3 కార్డులను పోల్చండి, అర్హత అంచనా వేయండి మరియు వార్షిక ఆదాను లెక్కించండి.'
                  : 'Compare up to 3 cards side-by-side, estimate eligibility, and compute real annual savings.'}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-sky-300">
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="hover:underline cursor-pointer"
              >
                {copy.nav.compare}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="hover:underline cursor-pointer"
              >
                {copy.nav.calculator}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Scenario Starters */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#0A192F] sm:text-2xl">
              {copy.home.scenariosTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{copy.home.scenariosSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copy.home.primaryAction} →
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {TEST_SCENARIOS.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => onRunScenarioInAdvisor(isTe ? sc.promptTe : sc.promptEn)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition-all duration-150 hover:border-blue-600 hover:bg-blue-50/40 cursor-pointer"
            >
              <div>
                <div className="font-mono-tabular text-xs font-semibold text-blue-700">
                  0{idx + 1}. {isTe ? sc.labelTe : sc.labelEn}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  “{isTe ? sc.promptTe : sc.promptEn}”
                </p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A192F] group-hover:text-blue-700">
                <span>{isTe ? 'AI చాట్‌లో తెరవండి' : 'Ask AI Advisor'}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
