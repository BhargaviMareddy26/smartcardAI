import React from 'react';
import { CheckCircle2, Database, Lock, Sparkles } from 'lucide-react';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { UI_COPY } from '../data/translations';
import { LanguageCode, PageId } from '../types/card';

interface AboutPageProps {
  language: LanguageCode;
  onNavigate: (page: PageId) => void;
}

export const AboutPage: React.FC<AboutPageProps> = ({ language, onNavigate }) => {
  const copy = UI_COPY[language];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A192F] sm:text-3xl">
          {copy.about.title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{copy.about.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0A192F]">
            <Sparkles className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-base font-bold">
              {language === 'te'
                ? 'AI నిర్ణయ ఇంజిన్ + రూల్-బేస్డ్ ఫాల్‌బ్యాక్'
                : 'AI Decision Engine with Rule-Based Fallback'}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {language === 'te'
              ? 'SmartCard AI మీ సహజ భాషా అవసరాలను (ఇంగ్లీష్ లేదా తెలుగు) విశ్లేషించడానికి సర్వర్-సైడ్ Google Gemini మోడల్‌ను ఉపయోగిస్తుంది. AI సేవ అందుబాటులో లేకపోయినా, మా రూల్-బేస్డ్ ఇంజిన్ ఖచ్చితమైన టాప్ 3 సిఫార్సులను అందిస్తుంది.'
              : 'SmartCard AI runs a server-side Gemini decision engine strictly grounded in our structured card catalog. Whenever the AI upstream is unavailable, a deterministic rule-based scorer takes over seamlessly so recommendations remain reliable.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0A192F]">
            <Database className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-base font-bold">
              {language === 'te'
                ? 'ధృవీకరించిన భారతీయ బ్యాంక్ కార్డ్ కేటలాగ్'
                : 'Verified Indian Bank Card Catalog'}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {language === 'te'
              ? `మా కేటలాగ్‌లో ప్రస్తుతం 7 విభాగాల్లో ${CARDS_DATABASE.length} ధృవీకరించిన భారతీయ బ్యాంక్ కార్డులు ఉన్నాయి. ప్రతి కార్డులో ఫీజులు, రివార్డ్ క్యాప్‌లు, అర్హత, అధికారిక బ్యాంక్ సమాచార URL మరియు చివరి తనిఖీ తేదీ ఉంటాయి.`
              : `Our catalog hosts ${CARDS_DATABASE.length} verified Indian bank cards across 7 categories. Every record stores fee structures, reward caps, exclusions, official issuer information URL, and verification date, with affiliate application links kept cleanly separate.`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0A192F]">
            <CheckCircle2 className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-base font-bold">
              {language === 'te'
                ? 'ఫీజులు లేదా ప్రయోజనాలను ఎప్పుడూ కల్పించము'
                : 'Zero-Fabrication & Limitation Policy'}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {language === 'te'
              ? 'ప్రతి సిఫార్సులో ప్రయోజనాలతో పాటు పరిమితులు, మినహాయింపులు మరియు కార్డ్ ఎవరికి సరిపడదో స్పష్టంగా చూపిస్తాము. హామీ ఇచ్చిన ఆదా లేదా తక్షణ బ్యాంక్ ఆమోదాలను మేము ప్రకటించము.'
              : 'Every card recommendation and calculator output adheres strictly to published reward rates, monthly caps, and exclusions. Eligibility checks and savings math are transparent estimates—never bank approvals or guaranteed returns.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#0A192F]">
            <Lock className="h-5 w-5 text-blue-700" />
            <h2 className="font-display text-base font-bold">
              {language === 'te'
                ? 'గోప్యత & సున్నితమైన సమాచార రక్షణ'
                : 'Privacy-First Design'}
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            {language === 'te'
              ? 'మేము కార్డ్ నంబర్లు, CVV, PIN, OTP లేదా పూర్తి PAN నంబర్లను ఎప్పుడూ సేకరించము. API కీలు పూర్తిగా సర్వర్ వైపు సురక్షితంగా ఉంటాయి.'
              : 'SmartCard AI never requests or persists card numbers, CVV, PIN, OTP, or full PAN numbers. Any accidental sensitive pattern typed in chat is automatically masked before processing, and favourites stay locally in your browser.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('advisor')}
          className="rounded-lg bg-[#0A192F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 cursor-pointer"
        >
          {copy.home.primaryAction}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('recommendations')}
          className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0A192F] hover:bg-slate-50 cursor-pointer"
        >
          {copy.nav.recommendations}
        </button>
      </div>
    </div>
  );
};
