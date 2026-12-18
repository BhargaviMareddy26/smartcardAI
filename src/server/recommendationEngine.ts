import { GoogleGenAI } from '@google/genai';
import { CARDS_DATABASE } from '../data/cardsDatabase.ts';
import type {
  AdvisorHistoryTurn,
  AdvisorTurnResponse,
  CardCategory,
  CardRecommendationItem,
  CardRecord,
  EmploymentType,
  LanguageCode,
  UserFinancialProfile,
} from '../types/card.ts';
import { formatINR } from '../utils/cardCalculations.ts';
import { sanitizeSensitiveInputs } from '../utils/privacyGuard.ts';

export interface AdvisorRequestPayload {
  message: string;
  language: LanguageCode;
  history?: AdvisorHistoryTurn[];
  previousProfile?: Partial<UserFinancialProfile>;
  profileOverride?: Partial<UserFinancialProfile>;
  excludeCardIds?: string[];
  focusedCardId?: string;
}

export class AdvisorServiceError extends Error {
  httpStatus: number;
  errorCode: string;
  fallbackAvailable: boolean;

  constructor(
    httpStatus: number,
    errorCode: string,
    message: string,
    fallbackAvailable = true
  ) {
    super(message);
    this.name = 'AdvisorServiceError';
    this.httpStatus = httpStatus;
    this.errorCode = errorCode;
    this.fallbackAvailable = fallbackAvailable;
  }
}

export type InputScriptStyle = 'en' | 'te-script' | 'te-roman';

export function detectInputScriptStyle(
  text: string,
  uiLanguage: LanguageCode
): InputScriptStyle {
  if (/[\u0C00-\u0C7F]/.test(text)) {
    return 'te-script';
  }
  const romanTeluguPattern =
    /\b(nenu|naaku|naku|naa|mee|meeku|meku|roju|pratiroju|takkuva|thakkuva|ekkuva|kavali|kavala|kaavali|undali|undi|unnayi|unna|vastundi|ostundi|cheppu|cheppandi|cheyyi|cheyandi|entha|ela|manchi|gurinchi|vivaralu|udyogi|udyogam|jeetham|jitham|aadayam|aadhaayam|sampadana|vidyardhi|vidyarthi|vyaparam|bassu|indhanam|videshi|vere|maro|inkoka|inkemaina|ledu|leda|kosam|mariyu|appudappudu|chesanu|chesthanu|chestunnanu|nelaku|nela|modati|rendo|moodo|sunna|uchita|lekunda|saripothayi|chupinchandi)\b/i;
  if (romanTeluguPattern.test(text)) {
    return 'te-roman';
  }
  return uiLanguage === 'te' && text.trim().length < 4 ? 'te-script' : 'en';
}

let cachedAiKey = '';
let cachedAiClient: GoogleGenAI | null = null;

function getSharedAiClient(apiKey: string): GoogleGenAI {
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

const MAX_CACHE_ENTRIES = 80;
const advisorResponseCache = new Map<string, AdvisorTurnResponse>();

function getCacheKey(payload: AdvisorRequestPayload): string {
  const historyTail = (payload.history || [])
    .slice(-2)
    .map((h) => `${h.role}:${h.content.slice(0, 60)}`)
    .join('|');
  const exclude = [...(payload.excludeCardIds || [])].sort().join(',');
  const override = payload.profileOverride ? JSON.stringify(payload.profileOverride) : '';
  return [
    payload.language,
    payload.message.trim().toLowerCase(),
    payload.focusedCardId || '',
    exclude,
    override,
    historyTail,
  ].join('::');
}

function saveToAdvisorCache(key: string, value: AdvisorTurnResponse) {
  if (advisorResponseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = advisorResponseCache.keys().next().value;
    if (oldestKey !== undefined) advisorResponseCache.delete(oldestKey);
  }
  advisorResponseCache.set(key, value);
}

function parseIncomeFromText(text: string): number | null {
  const normalized = text.toLowerCase().replace(/,/g, '');
  const incomeKeywordMatch = normalized.match(
    /(?:earn|earning|income|salary|jeetham|jitham|aadayam|aadhaayam|sampadana|జీతం|ఆదాయం|సంపాద)\D{0,22}(\d+(?:\.\d+)?)\s*(k|lakh|lakhs|lac|lpa)?/i
  );
  if (incomeKeywordMatch) {
    const base = parseFloat(incomeKeywordMatch[1]);
    const unit = (incomeKeywordMatch[2] || '').toLowerCase();
    if (unit === 'k') return Math.round(base * 1000);
    if (unit === 'lpa') return Math.round((base * 100000) / 12);
    if (unit.startsWith('lac') || unit.startsWith('lakh')) {
      return normalized.includes('year') || normalized.includes('annum')
        ? Math.round((base * 100000) / 12)
        : Math.round(base * 100000);
    }
    if (base >= 1000) return Math.round(base);
  }

  const lpaMatch = normalized.match(/(\d+(?:\.\d+)?)\s*lpa\b/i);
  if (lpaMatch) {
    return Math.round((parseFloat(lpaMatch[1]) * 100000) / 12);
  }

  const hasSpendCue =
    /\b(spend|spending|kharchu|petrol|diesel|fuel|shopping|grocery|dining|bill)\b/i.test(
      normalized
    ) || /ఖర్చు|పెట్రోల్|డీజిల్|షాపింగ్/.test(text);

  if (!hasSpendCue) {
    const kMatch = normalized.match(/(?:rs\.?|₹|inr)?\s*(\d+(?:\.\d+)?)\s*k\b/i);
    if (kMatch) {
      return Math.round(parseFloat(kMatch[1]) * 1000);
    }
    const standaloneNum = normalized.match(/\b(\d{4,7})\b/);
    if (standaloneNum) {
      const num = parseInt(standaloneNum[1], 10);
      if (num >= 3000 && num <= 2000000) return num;
    }
  }
  return null;
}

function parseAgeFromText(text: string): number | null {
  const m1 = text.match(/\b(\d{2})\s*(?:-|\s)?\s*(?:years?\s*old|yrs?\s*old|yr\s*old|years?|yrs?)\b/i);
  if (m1) {
    const age = parseInt(m1[1], 10);
    if (age >= 10 && age <= 95) return age;
  }
  const m2 = text.match(/\bage\s*(?:is|:)?\s*(\d{2})\b/i);
  if (m2) {
    const age = parseInt(m2[1], 10);
    if (age >= 10 && age <= 95) return age;
  }
  const mTe = text.match(/(\d{2})\s*ఏళ్ల/);
  if (mTe) {
    const age = parseInt(mTe[1], 10);
    if (age >= 10 && age <= 95) return age;
  }
  return null;
}

function extractSingleTurnCues(text: string) {
  const lower = text.toLowerCase();

  const isStudent =
    /\b(student|college|university|campus|study|studying|vidyardhi|vidyarthi|chaduvutunnanu)\b/.test(
      lower
    ) || /విద్యార్థి|కళాశాల|చదువు/.test(text);
  const isNoIncome =
    /\b(no regular income|no income|unemployed|homemaker|housewife|without income|no salary|zero income|aadayam ledu|aadhaayam ledu|jeetham ledu|jitham ledu|salary ledu|income ledu|udyogam ledu|pani ledu)\b/.test(
      lower
    ) || /ఆదాయం లేదు|ఉద్యోగం లేదు|జీతం లేదు/.test(text);
  const isSelfEmployed =
    /\b(self[- ]employed|freelancer|business|consultant|shop owner|vyaparam|vyapari|swayam upadhi)\b/.test(
      lower
    ) || /స్వయం ఉపాధి|వ్యాపారం/.test(text);
  const isRetired = /\b(retired|pensioner|senior citizen|vishrantha)\b/.test(lower);
  const isSalaried =
    /\b(employee|salaried|salary|job|office|working|it professional|software|udyogi|udyogam|jeetham|jitham|sampadana|pani chestunnanu)\b/.test(
      lower
    ) || /ఉద్యోగి|జీతం/.test(text);

  let employmentType: EmploymentType | undefined;
  let occupation: string | undefined;

  if (isStudent) {
    employmentType = 'Student';
    occupation = 'Student';
  } else if (isNoIncome) {
    employmentType = 'No Regular Income';
    occupation = 'Individual without regular income';
  } else if (isRetired) {
    employmentType = 'Retired';
    occupation = 'Retired / Pensioner';
  } else if (isSelfEmployed) {
    employmentType = 'Self-Employed';
    occupation = 'Self-Employed / Freelancer';
  } else if (isSalaried) {
    employmentType = 'Salaried';
    occupation = 'Salaried Employee';
  }

  const parsedIncome = parseIncomeFromText(text);
  const monthlyIncome = isNoIncome ? 0 : parsedIncome;
  const ageYears = parseAgeFromText(text);

  const fuelOrPrivateVehicle =
    /\b(fuel|petrol|diesel|cng|car|bike|scooter|highway|pump|indhanam)\b/.test(lower) ||
    /పెట్రోల్|డీజిల్|ఇంధనం|కారు|బైక్|స్కూటర్/.test(text);
  const transitFocus =
    /\b(bus|bassu|metro|commute|transit|ncmc|train|railway|rail|irctc|daily travel|prayanam|prayana)\b/.test(lower) ||
    /బస్సు|మెట్రో|రైలు/.test(text) ||
    (/ప్రయాణ/.test(text) && !fuelOrPrivateVehicle);
  const onlineShoppingFocus =
    /\b(online|shopping|amazon|flipkart|ecommerce|e-commerce|cashback|offline|retail|pos|in-store)\b/.test(lower) ||
    /ఆన్‌లైన్|షాపింగ్|క్యాష్‌బ్యాక్/.test(text);
  const diningGroceryFocus =
    /\b(dining|restaurant|food|swiggy|zomato|grocery|groceries|supermarket|blinkit|bigbasket|instamart|zepto)\b/.test(
      lower
    ) || /డైనింగ్|ఆహారం|కిరాణా/.test(text);
  const fuelFocus =
    /\b(fuel|petrol|diesel|cng|bike|car|highway|pump|indhanam)\b/.test(lower) ||
    /పెట్రోల్|డీజిల్|ఇంధనం/.test(text);
  const internationalFocus =
    /\b(international|abroad|foreign|forex|overseas|flight|travel abroad|usd|eur|trip|videshi)\b/.test(
      lower
    ) || /విదేశీ|అంతర్జాతీయ|ఫారెక్స్/.test(text);
  const lowFeePreference =
    /\b(low[- ]?fee|zero[- ]?(?:annual[- ]?)?fee|no[- ]?annual[- ]?fee|fee[- ]?free|free card|lifetime[- ]?free|budget|cheap|takkuva[- ]?fees?|thakkuva[- ]?fees?|fees?[- ]?takkuva|fees?[- ]?thakkuva|sunna[- ]?fee|fee[- ]?ledu|fee[- ]?lekunda|uchita)\b/.test(
      lower
    ) || /తక్కువ ఫీజు|ఉచిత|ఫీజు లేని|వార్షిక ఫీజు లే/.test(text);
  const noIncomeOrPrepaidNeeded =
    isNoIncome ||
    /\b(prepaid|no credit check|without credit|fd backed|secured)\b/.test(lower) ||
    /ప్రీపెయిడ్/.test(text);

  return {
    employmentType,
    occupation,
    monthlyIncome,
    ageYears,
    isStudent,
    isNoIncome,
    transitFocus,
    onlineShoppingFocus,
    diningGroceryFocus,
    fuelFocus,
    internationalFocus,
    lowFeePreference,
    noIncomeOrPrepaidNeeded,
  };
}

export function extractUserProfile(
  textOrTurns: string | string[],
  override?: Partial<UserFinancialProfile>,
  previousProfile?: Partial<UserFinancialProfile>
): UserFinancialProfile {
  const turns = Array.isArray(textOrTurns) ? textOrTurns.filter(Boolean) : [textOrTurns];
  const turnCues = turns.map((t) => extractSingleTurnCues(t));

  let employmentType: EmploymentType | undefined =
    override?.employmentType ?? previousProfile?.employmentType;
  let occupation = override?.occupation || previousProfile?.occupation || 'General Consumer';
  let monthlyIncome: number | null | undefined =
    override?.monthlyIncome !== undefined
      ? override.monthlyIncome
      : previousProfile?.monthlyIncome ?? null;
  let ageYears: number | null | undefined =
    override?.ageYears !== undefined ? override.ageYears : previousProfile?.ageYears ?? null;

  let transitFocus = Boolean(previousProfile?.transitFocus);
  let onlineShoppingFocus = Boolean(previousProfile?.onlineShoppingFocus);
  let diningGroceryFocus = Boolean(previousProfile?.diningGroceryFocus);
  let fuelFocus = Boolean(previousProfile?.fuelFocus);
  let internationalFocus = Boolean(previousProfile?.internationalFocus);
  let lowFeePreference = Boolean(previousProfile?.lowFeePreference);
  let noIncomeOrPrepaidNeeded = Boolean(previousProfile?.noIncomeOrPrepaidNeeded);
  let isStudentSeen = employmentType === 'Student';

  for (const cues of turnCues) {
    if (!override?.employmentType && cues.employmentType) {
      employmentType = cues.employmentType;
      if (!override?.occupation && cues.occupation) {
        occupation = cues.occupation;
      }
    }
    if (override?.monthlyIncome === undefined && cues.monthlyIncome !== null) {
      monthlyIncome = cues.monthlyIncome;
    }
    if (override?.ageYears === undefined && cues.ageYears !== null) {
      ageYears = cues.ageYears;
    }
    if (cues.isStudent) isStudentSeen = true;
    if (cues.transitFocus) transitFocus = true;
    if (cues.onlineShoppingFocus) onlineShoppingFocus = true;
    if (cues.diningGroceryFocus) diningGroceryFocus = true;
    if (cues.fuelFocus) fuelFocus = true;
    if (cues.internationalFocus) internationalFocus = true;
    if (cues.lowFeePreference) lowFeePreference = true;
    if (cues.noIncomeOrPrepaidNeeded) noIncomeOrPrepaidNeeded = true;
  }

  transitFocus = override?.transitFocus ?? transitFocus;
  onlineShoppingFocus = override?.onlineShoppingFocus ?? onlineShoppingFocus;
  diningGroceryFocus = override?.diningGroceryFocus ?? diningGroceryFocus;
  fuelFocus = override?.fuelFocus ?? fuelFocus;
  internationalFocus = override?.internationalFocus ?? internationalFocus;
  lowFeePreference = override?.lowFeePreference ?? lowFeePreference;
  noIncomeOrPrepaidNeeded = override?.noIncomeOrPrepaidNeeded ?? noIncomeOrPrepaidNeeded;

  const primaryNeeds: string[] = [];
  if (transitFocus) primaryNeeds.push('Daily Bus / Metro / Rail Transit');
  if (onlineShoppingFocus) primaryNeeds.push('Online & Retail Shopping Cashback');
  if (diningGroceryFocus) primaryNeeds.push('Dining & Grocery Rewards');
  if (fuelFocus) primaryNeeds.push('Fuel Savings');
  if (internationalFocus) primaryNeeds.push('International / Forex Travel');
  if (lowFeePreference || isStudentSeen) primaryNeeds.push('Low / Zero Annual Fees');
  if (noIncomeOrPrepaidNeeded) primaryNeeds.push('No-Income-Proof / Prepaid Access');
  if (primaryNeeds.length === 0) primaryNeeds.push('Everyday Payment Value');

  const travelPattern = internationalFocus
    ? 'Frequent International Travel'
    : transitFocus
      ? 'Daily Bus / Metro / Rail Commute'
      : fuelFocus
        ? 'Personal Vehicle / Road Commute'
        : previousProfile?.travelPattern || 'Occasional Domestic Travel';

  return {
    occupation,
    employmentType,
    monthlyIncome: monthlyIncome ?? null,
    ageYears: ageYears ?? null,
    ageRange:
      override?.ageRange ||
      previousProfile?.ageRange ||
      (ageYears ? `${ageYears} yrs` : isStudentSeen ? '18–25' : '21–45'),
    primaryNeeds,
    travelPattern,
    onlineShoppingFocus,
    fuelFocus,
    transitFocus,
    diningGroceryFocus,
    internationalFocus,
    lowFeePreference,
    noIncomeOrPrepaidNeeded,
    fdBackedOpen: override?.fdBackedOpen ?? previousProfile?.fdBackedOpen,
    notes: override?.notes ?? previousProfile?.notes,
  };
}

function hasUnsupportedDemand(rawText: string): boolean {
  const lower = rawText.toLowerCase();
  return /\b(crypto|bitcoin|ethereum|nft|unlimited free first class)\b/.test(lower);
}

function isStrictlyIneligible(card: CardRecord, profile: UserFinancialProfile): boolean {
  if (profile.ageYears !== null && profile.ageYears !== undefined) {
    if (profile.ageYears < card.eligibility.minAge || profile.ageYears > card.eligibility.maxAge) {
      return true;
    }
  }
  if (profile.employmentType && !card.eligibility.employmentTypes.includes(profile.employmentType)) {
    return true;
  }
  if (
    card.eligibility.minMonthlyIncome > 0 &&
    profile.monthlyIncome !== null &&
    profile.monthlyIncome !== undefined &&
    profile.monthlyIncome < card.eligibility.minMonthlyIncome
  ) {
    return true;
  }
  return false;
}

function scoreCardForProfile(
  card: CardRecord,
  profile: UserFinancialProfile,
  excludeIds: Set<string>,
  rawText = ''
): number {
  if (excludeIds.has(card.id)) return -999;

  let score = 0;
  const income = profile.monthlyIncome ?? null;
  const emp = profile.employmentType;
  const lower = rawText.toLowerCase();
  const occasionalOnline =
    /\b(occasionally|sometimes|light|rarely|appudappudu|konchem)\b/.test(lower) ||
    /అప్పుడప్పుడు/.test(rawText);

  if (profile.ageYears !== null && profile.ageYears !== undefined) {
    if (profile.ageYears < card.eligibility.minAge || profile.ageYears > card.eligibility.maxAge) {
      score -= 140;
    }
  }

  if (card.eligibility.minMonthlyIncome > 0) {
    if (profile.noIncomeOrPrepaidNeeded || emp === 'No Regular Income' || emp === 'Student') {
      if (income === null || income < card.eligibility.minMonthlyIncome) {
        score -= 80;
      }
    } else if (income !== null && income < card.eligibility.minMonthlyIncome) {
      score -= 60;
    } else if (income !== null && income >= card.eligibility.minMonthlyIncome) {
      score += 14;
    }
  }

  if (emp && !card.eligibility.employmentTypes.includes(emp)) {
    score -= 55;
  }

  if (profile.transitFocus) {
    if (card.category === 'Transit / NCMC Cards') score += 62;
    score += card.rewardRules.transitRate * 650;
    if (card.id === 'sbi-nation-first-ncmc') score += 18;
    if (card.id === 'airtel-ncmc-rupay') score += 10;
    if (card.id === 'axis-neo-rupay-cc' || card.id === 'idfc-first-millennia-cc') score += 12;
  }

  if (profile.onlineShoppingFocus) {
    const onlineWeight = occasionalOnline && profile.transitFocus ? 250 : 680;
    score += card.rewardRules.onlineShoppingRate * onlineWeight;
    if (card.id === 'sbi-cashback-cc') {
      score += occasionalOnline && profile.transitFocus ? -14 : 26;
    }
    if (card.id === 'hdfc-millennia-cc' || card.id === 'icici-amazon-pay-cc') {
      score += occasionalOnline && profile.transitFocus ? -6 : 18;
    }
    if (card.id === 'hdfc-millennia-debit') score += 16;
  }

  if (profile.diningGroceryFocus) {
    score += card.rewardRules.diningGroceryRate * 750;
    if (card.rewardRules.diningGroceryRate >= 0.02) score += 18;
  }

  if (profile.fuelFocus) {
    if (card.category === 'Fuel Cards') score += 55;
    score += card.rewardRules.fuelRate * 950;
    if (
      card.id === 'bpcl-sbi-octane' &&
      income !== null &&
      income >= card.eligibility.minMonthlyIncome
    ) {
      score += 18;
    }
    if (
      (card.id === 'bpcl-sbi-card' || card.id === 'indianoil-axis-cc') &&
      (income === null || income >= card.eligibility.minMonthlyIncome)
    ) {
      score += 14;
    }
  }

  if (profile.internationalFocus) {
    if (card.category === 'Forex Cards') score += 60;
    if (card.fees.forexMarkupPercent === 0) score += 28;
    if (card.fees.forexMarkupPercent !== null && card.fees.forexMarkupPercent <= 2.0) score += 18;
    score += card.rewardRules.internationalRate * 500;
  }

  if (profile.lowFeePreference || emp === 'Student') {
    if (card.fees.annualFee === 0) score += 28;
    else if (card.fees.annualFee <= 200) score += 10;
    else score -= 18;

    if (card.fees.joiningFee === 0) score += 12;
    if (card.id === 'kotak-811-virtual-debit' && emp === 'Student') score += 30;
    if (card.id === 'sbi-nation-first-ncmc' && emp === 'Student') score += 20;
    if (card.id === 'sbi-ez-pay-prepaid') score += 12;
    if (card.id === 'idfc-first-wow-cc' || card.id === 'kotak-811-dreamdifferent-cc') score += 14;
  }

  if (profile.noIncomeOrPrepaidNeeded || emp === 'No Regular Income') {
    if (card.category === 'Prepaid Cards') score += 50;
    if (card.category === 'Transit / NCMC Cards') score += 22;
    if (card.category === 'Secured Credit Cards') score += 18;
    if (card.category === 'Credit Cards') score -= 45;
  }

  if (!profile.fuelFocus && card.category === 'Fuel Cards') score -= 18;
  if (!profile.internationalFocus && card.category === 'Forex Cards') score -= 25;

  return score;
}

function computeSuitabilityScore(rawScore: number, rank: 1 | 2 | 3): number {
  const base = Math.round(74 + Math.min(22, Math.max(-14, rawScore / 4.5)));
  const rankCap = rank === 1 ? 97 : rank === 2 ? 92 : 87;
  return Math.max(58, Math.min(rankCap, base));
}

function detectReferencedCard(
  message: string,
  focusedCardId?: string,
  history: AdvisorHistoryTurn[] = []
): CardRecord | undefined {
  if (focusedCardId) {
    const byId = CARDS_DATABASE.find((c) => c.id === focusedCardId);
    if (byId) return byId;
  }

  const lower = message.toLowerCase();

  // If user is clearly asking for new card recommendations rather than asking about a specific card,
  // only match if they name the exact full card name or an ordinal reference.
  const isRecommendationRequest =
    /\b(suggest|recommend|looking for|kavali|kaavali|kavala|need a card|want a card|manchi card|best card|which card)\b/i.test(
      lower
    ) || /సూచించండి|కావాలి|మంచి కార్డ్/.test(message);

  const isSpecificQuestion =
    /\b(tell me|about|explain|details|disadvantage|advantage|eligibility|pan|limitation|worth|waiver|cap|why|how|first card|second card|third card|1st|2nd|3rd|card 1|card 2|card 3|modati|rendo|moodo|gurinchi|vivaralu|cheppu|cheppandi)\b/i.test(
      lower
    ) || /గురించి|ప్రయోజన|పరిమిత|అర్హత|వివర|మొదటి|రెండవ|మూడవ/.test(message);

  if (!isSpecificQuestion) return undefined;

  // Check ordinal references against most recently shown cards in history
  const lastShownTurn = [...history]
    .reverse()
    .find((h) => h.role === 'assistant' && h.recommendedCards && h.recommendedCards.length > 0);
  if (lastShownTurn?.recommendedCards) {
    let ordinalIdx: number | null = null;
    if (/\b(first|1st|card 1|modati)\b|మొదటి/.test(lower)) ordinalIdx = 0;
    else if (/\b(second|2nd|card 2|rendo)\b|రెండవ/.test(lower)) ordinalIdx = 1;
    else if (/\b(third|3rd|card 3|moodo)\b|మూడవ/.test(lower)) ordinalIdx = 2;

    if (ordinalIdx !== null && lastShownTurn.recommendedCards[ordinalIdx]) {
      const targetId = lastShownTurn.recommendedCards[ordinalIdx].cardId;
      const byOrdinal = CARDS_DATABASE.find((c) => c.id === targetId);
      if (byOrdinal) return byOrdinal;
    }
  }

  // Match distinctive card product/brand tokens (never generic category words like cashback/travel/metro)
  const genericTokens = new Set([
    'card', 'credit', 'debit', 'prepaid', 'ncmc', 'forex', 'fuel', 'secured', 'demo',
    'cashback', 'metro', 'bus', 'everyday', 'commute', 'shop', 'shopping', 'campus',
    'travel', 'global', 'highway', 'prime', 'plus', 'horizon', 'freedom', 'bharat',
    'reward', 'rewards', 'savings', 'everyday', 'zero', 'wallet', 'stepup', 'linked',
  ]);

  for (const card of CARDS_DATABASE) {
    const cardLower = card.cardName.toLowerCase();
    if (lower.includes(cardLower)) return card;
    if (isRecommendationRequest) continue;

    const distinctiveTokens = cardLower
      .split(/[\s&+\-]+/)
      .filter((t) => t.length >= 5 && !genericTokens.has(t));
    if (distinctiveTokens.some((tok) => lower.includes(tok))) {
      return card;
    }
  }
  return undefined;
}

function buildRecommendationItem(
  card: CardRecord,
  rank: 1 | 2 | 3,
  profile: UserFinancialProfile,
  lang: LanguageCode,
  rawScore = 60
): CardRecommendationItem {
  const isTe = lang === 'te';
  const reasons: string[] = [];

  if (isTe) {
    if (profile.transitFocus && card.category === 'Transit / NCMC Cards') {
      reasons.push(`బస్సు మరియు మెట్రో గేట్ల వద్ద ఆఫ్‌లైన్ NCMC ట్యాప్-అండ్-పే కోసం రూపొందించబడింది.`);
    } else if (profile.transitFocus && card.rewardRules.transitRate >= 0.01) {
      reasons.push(
        `ప్రయాణ ఖర్చులపై ${Math.round(card.rewardRules.transitRate * 1000) / 10}% రివార్డు (${card.te.rewardRuleSummary}).`
      );
    }
    if (profile.onlineShoppingFocus && card.rewardRules.onlineShoppingRate >= 0.01) {
      reasons.push(
        `ఆన్‌లైన్ షాపింగ్‌పై ${Math.round(card.rewardRules.onlineShoppingRate * 1000) / 10}% క్యాష్‌బ్యాక్ లభిస్తుంది.`
      );
    }
    if (profile.diningGroceryFocus && card.rewardRules.diningGroceryRate >= 0.01) {
      reasons.push(
        `డైనింగ్ మరియు కిరాణా ఖర్చులపై ${Math.round(card.rewardRules.diningGroceryRate * 1000) / 10}% రివార్డు లభిస్తుంది.`
      );
    }
    if (profile.fuelFocus && card.rewardRules.fuelRate > 0) {
      reasons.push(
        `ఇంధన ఖర్చులపై ${Math.round(card.rewardRules.fuelRate * 1000) / 10}% వరకు ఆదా అందిస్తుంది.`
      );
    }
    if (
      profile.internationalFocus &&
      card.fees.forexMarkupPercent !== null &&
      card.fees.forexMarkupPercent <= 2.0
    ) {
      reasons.push(`విదేశీ లావాదేవీలపై తక్కువ ${card.fees.forexMarkupPercent}% ఫారెక్స్ మార్కప్.`);
    }
    reasons.push(
      `ధృవీకరించిన ఫీజు: జాయినింగ్ ${formatINR(card.fees.joiningFee)}, వార్షిక ఫీజు ${formatINR(card.fees.annualFee)}.`
    );
    if (card.eligibility.minMonthlyIncome === 0) {
      reasons.push('నెలవారీ ఆదాయ ధృవీకరణ అవసరం లేకుండా అర్హత లభిస్తుంది.');
    } else if (profile.monthlyIncome && profile.monthlyIncome >= card.eligibility.minMonthlyIncome) {
      reasons.push(
        `మీ ఆదాయం (${formatINR(profile.monthlyIncome)}/నెల) ఈ కార్డ్ కనీస నిబంధన (${formatINR(card.eligibility.minMonthlyIncome)}/నెల) కంటే ఎక్కువగా ఉంది.`
      );
    }
    if (reasons.length === 0) {
      reasons.push(card.te.advantages[0] || card.te.summary);
    }
  } else {
    if (profile.transitFocus && card.category === 'Transit / NCMC Cards') {
      reasons.push('Built specifically for offline RuPay NCMC tap-and-pay at Indian metro & bus gates.');
    } else if (profile.transitFocus && card.rewardRules.transitRate >= 0.01) {
      reasons.push(
        `Offers ${Math.round(card.rewardRules.transitRate * 1000) / 10}% on transit/commute (${card.rewardRules.ruleSummary}).`
      );
    }
    if (profile.onlineShoppingFocus && card.rewardRules.onlineShoppingRate >= 0.01) {
      reasons.push(
        `Earns ${Math.round(card.rewardRules.onlineShoppingRate * 1000) / 10}% on online shopping${card.rewardRules.onlineMonthlyCap ? ` (capped at ${formatINR(card.rewardRules.onlineMonthlyCap)}/mo)` : ''}.`
      );
    }
    if (profile.diningGroceryFocus && card.rewardRules.diningGroceryRate >= 0.01) {
      reasons.push(
        `Earns ${Math.round(card.rewardRules.diningGroceryRate * 1000) / 10}% on dining and grocery spending.`
      );
    }
    if (profile.fuelFocus && card.rewardRules.fuelRate > 0) {
      reasons.push(
        `Delivers ${Math.round(card.rewardRules.fuelRate * 1000) / 10}% effective fuel value${card.rewardRules.fuelMonthlyCap ? ` (up to ${formatINR(card.rewardRules.fuelMonthlyCap)}/mo)` : ''}.`
      );
    }
    if (
      profile.internationalFocus &&
      card.fees.forexMarkupPercent !== null &&
      card.fees.forexMarkupPercent <= 2.0
    ) {
      reasons.push(`Low ${card.fees.forexMarkupPercent}% foreign currency markup for overseas spending.`);
    }
    reasons.push(
      `Verified fees: ${formatINR(card.fees.joiningFee)} joining, ${formatINR(card.fees.annualFee)} annual${card.fees.annualFeeWaiverSpend ? ` (waived at ${formatINR(card.fees.annualFeeWaiverSpend)}/yr spend)` : ''}.`
    );
    if (card.eligibility.minMonthlyIncome === 0) {
      reasons.push('Accessible without minimum monthly salary proof.');
    } else if (profile.monthlyIncome && profile.monthlyIncome >= card.eligibility.minMonthlyIncome) {
      reasons.push(
        `Your reported income (${formatINR(profile.monthlyIncome)}/mo) meets the ${formatINR(card.eligibility.minMonthlyIncome)}/mo threshold.`
      );
    }
    if (reasons.length === 0) {
      reasons.push(card.advantages[0] || card.summary);
    }
  }

  return {
    rank,
    cardId: card.id,
    cardName: card.cardName,
    bankName: card.bankName,
    category: card.category,
    suitabilityScore: computeSuitabilityScore(rawScore, rank),
    matchSummary: isTe ? card.te.summary : card.summary,
    reasons,
    limitations: isTe ? card.te.disadvantages : card.disadvantages,
    unsuitableConditions: isTe ? card.te.unsuitableFor : card.unsuitableFor,
  };
}

export function runRuleBasedAdvisor(
  payload: AdvisorRequestPayload,
  privacyNotice?: string
): AdvisorTurnResponse {
  const {
    language,
    message,
    history = [],
    previousProfile,
    profileOverride,
    excludeCardIds = [],
    focusedCardId,
  } = payload;

  const userTurns = [
    ...history.filter((h) => h.role === 'user').map((h) => h.content),
    message,
  ];
  const combinedContext = userTurns.join(' ');
  const scriptStyle = detectInputScriptStyle(message, language);
  const responseLang: LanguageCode = scriptStyle === 'te-script' ? 'te' : language;

  const profile = extractUserProfile(userTurns, profileOverride, previousProfile);

  // 1. Handle PAN misconception directly in chat
  if (/\bpan\b/i.test(message) && /\b(payment|pay|swipe|card)\b/i.test(message) && !focusedCardId) {
    const reply =
      scriptStyle === 'te-script'
        ? 'PAN (Permanent Account Number) అనేది ఆదాయపు పన్ను శాఖ జారీ చేసే గుర్తింపు పత్రం మాత్రమే — ఇది పేమెంట్ కార్డ్ కాదు. షాపింగ్, బస్సు/మెట్రో లేదా ఆన్‌లైన్ చెల్లింపుల కోసం మీరు డెబిట్, క్రెడిట్, ప్రీపెయిడ్, NCMC లేదా ఫారెక్స్ కార్డులను ఉపయోగించాలి. మీ అవసరాలను చెబితే తగిన పేమెంట్ కార్డులను సూచిస్తాను.'
        : scriptStyle === 'te-roman'
          ? 'PAN (Permanent Account Number) anedi kevalam tax mariyu KYC identity document matrame — idi payment card kaadu. Bus/metro, shopping, leda online payments kosam meeru Debit, Credit, Prepaid, NCMC, leda Forex card vaadali. Mee income mariyu kharchula vivaralu chepthe nenu manchi payment cards suggest chesthanu.'
          : 'PAN (Permanent Account Number) is an official tax and KYC identity document issued by the Income Tax Department of India — it is NOT a payment card and cannot be used to pay at shops, buses, or online checkouts. Tell me your occupation, monthly income, and spending habits so I can recommend actual payment cards for you.';

    return {
      reply,
      responseType: 'clarification',
      shouldShowRecommendations: false,
      language: responseLang,
      engineMode: 'rule-based-fallback',
      primaryNeeds: ['Payment Card Education'],
      selectedCategories: [],
      followUpQuestions:
        scriptStyle === 'te-script'
          ? [
              'మీరు నెలకు సుమారు ఎంత సంపాదిస్తారు మరియు ఎక్కడ ఎక్కువ ఖర్చు చేస్తారు?',
              'రోజువారీ బస్సు/మెట్రో ప్రయాణం లేదా ఆన్‌లైన్ షాపింగ్ కోసం కార్డ్ కావాలా?',
            ]
          : scriptStyle === 'te-roman'
            ? [
                'Mee monthly income entha untundi mariyu deni paina ekkuva kharchu chestharu?',
                'Daily bus/metro travel leda online shopping kosam card kavala?',
              ]
            : [
                'What is your occupation and approximate monthly income?',
                'Do you need a card for daily commute, online shopping, fuel, or foreign travel?',
              ],
      extractedProfile: profile,
      recommendations: [],
      privacyNotice,
    };
  }

  // 2. Handle specific Card Q&A when user clicks "Ask AI About This Card" or asks about a specific card
  const referencedCard = detectReferencedCard(message, focusedCardId, history);
  const wantsAlternative =
    /\b(alternative|other|different|another|more options|next|vere|maro|inkoka|inkemaina)\b/i.test(
      message
    ) || /వేరే|మరో|ఇతర|ఇంకేమైనా/.test(message);

  if (referencedCard && !wantsAlternative && !profileOverride) {
    const isTeScript = scriptStyle === 'te-script';
    const isTeRoman = scriptStyle === 'te-roman';
    const cardSummary = isTeScript ? referencedCard.te.summary : referencedCard.summary;
    const rewardSummary = isTeScript
      ? referencedCard.te.rewardRuleSummary
      : referencedCard.rewardRules.ruleSummary;
    const eligNotes = isTeScript ? referencedCard.te.eligibilityNotes : referencedCard.eligibility.notes;
    const pros = (isTeScript ? referencedCard.te.advantages : referencedCard.advantages).join('; ');
    const cons = (isTeScript ? referencedCard.te.disadvantages : referencedCard.disadvantages).join('; ');
    const panNote = referencedCard.eligibility.panRequired
      ? isTeScript
        ? 'PAN అవసరం ఉంది (KYC).'
        : isTeRoman
          ? 'KYC kosam PAN avasaram.'
          : 'PAN is required during KYC onboarding.'
      : isTeScript
        ? 'కనీస KYC కోసం తక్షణ PAN అవసరం లేదు.'
        : isTeRoman
          ? 'Minimum KYC ki ventane PAN avasaram ledu (₹10,000/month cap).'
          : 'Minimum KYC can start without immediate PAN (subject to ₹10,000/mo reload cap).';

    const reply = isTeScript
      ? `${referencedCard.cardName} (${referencedCard.bankName} · ${referencedCard.category} · ${referencedCard.verificationStatus}): ${cardSummary}\n\n• ఫీజులు: జాయినింగ్ ${formatINR(referencedCard.fees.joiningFee)}, వార్షిక ఫీజు ${formatINR(referencedCard.fees.annualFee)}.\n• రివార్డులు: ${rewardSummary}\n• అర్హత: కనీస ఆదాయం ${formatINR(referencedCard.eligibility.minMonthlyIncome)}/నెల. ${eligNotes} ${panNote}\n• ప్రయోజనాలు: ${pros}.\n• పరిమితులు: ${cons}.`
      : isTeRoman
        ? `${referencedCard.cardName} (${referencedCard.bankName} · ${referencedCard.category} · ${referencedCard.verificationStatus}): ${cardSummary}\n\n• Fees: Joining ${formatINR(referencedCard.fees.joiningFee)}, Annual ${formatINR(referencedCard.fees.annualFee)}${referencedCard.fees.annualFeeWaiverSpend ? ` (${formatINR(referencedCard.fees.annualFeeWaiverSpend)}/yr spend tho fee waiver)` : ''}.\n• Rewards: ${rewardSummary}\n• Eligibility: Min monthly income ${formatINR(referencedCard.eligibility.minMonthlyIncome)}. ${eligNotes} ${panNote}\n• Advantages: ${pros}.\n• Limitations: ${cons}.`
        : `${referencedCard.cardName} (${referencedCard.bankName} · ${referencedCard.category} · ${referencedCard.verificationStatus}): ${cardSummary}\n\n• Fees: Joining ${formatINR(referencedCard.fees.joiningFee)}, Annual ${formatINR(referencedCard.fees.annualFee)}${referencedCard.fees.annualFeeWaiverSpend ? ` (waived at ${formatINR(referencedCard.fees.annualFeeWaiverSpend)}/year spend)` : ''}.\n• Rewards: ${rewardSummary}\n• Eligibility: Min monthly income ${formatINR(referencedCard.eligibility.minMonthlyIncome)}. ${eligNotes} ${panNote}\n• Advantages: ${pros}.\n• Limitations: ${cons}.`;

    return {
      reply,
      responseType: 'card_qa',
      shouldShowRecommendations: false,
      focusedCardId: referencedCard.id,
      language: responseLang,
      engineMode: 'rule-based-fallback',
      primaryNeeds: profile.primaryNeeds,
      selectedCategories: [referencedCard.category],
      followUpQuestions: isTeScript
        ? [
            'ఈ కార్డుకు ప్రత్యామ్నాయ కార్డులను చూపించండి',
            'దీనిని వేరే కార్డుతో ఎలా పోల్చాలి?',
            'నెలకు ₹5,000 ఖర్చు చేస్తే ఎంత ఆదా అవుతుంది?',
          ]
        : isTeRoman
          ? [
              'Deeniki baduluga vere alternative cards chupinchandi',
              'Ee card evariki saripadado cheppandi?',
              'Zero annual fee tho ilanti card unda?',
            ]
          : [
              'Show me alternative cards instead of this one',
              'Which users is this card unsuitable for?',
              'Can I get a similar option with zero annual fee?',
            ],
      extractedProfile: profile,
      recommendations: [],
      privacyNotice,
    };
  }

  // 3. Handle overly vague greetings with zero financial clues in conversation
  const trimmedMsg = message.trim();
  const hasAnyFinancialClue =
    profile.transitFocus ||
    profile.onlineShoppingFocus ||
    Boolean(profile.diningGroceryFocus) ||
    profile.fuelFocus ||
    profile.internationalFocus ||
    profile.lowFeePreference ||
    profile.noIncomeOrPrepaidNeeded ||
    profile.monthlyIncome !== null ||
    Boolean(profile.employmentType) ||
    Boolean(profileOverride);

  if (!hasAnyFinancialClue && trimmedMsg.length < 40 && history.length === 0) {
    return {
      reply:
        scriptStyle === 'te-script'
          ? 'నమస్కారం! నేను మీ SmartCard AI సలహాదారుని. మీకు అత్యుత్తమంగా సరిపోయే ధృవీకరించిన భారతీయ బ్యాంకు కార్డును సూచించడానికి దయచేసి మీ వృత్తి, నెలవారీ ఆదాయం, వయస్సు మరియు ప్రధాన ఖర్చుల (బస్సు/మెట్రో/రైలు, ఆన్‌లైన్ షాపింగ్, డైనింగ్/కిరాణా, ఇంధనం లేదా విదేశీ ప్రయాణాలు) గురించి చెప్పండి.'
          : scriptStyle === 'te-roman'
            ? 'Namaskaram! Nenu mee SmartCard AI advisor ni. Meeku saripoye best verified Indian bank card suggest cheyadaniki, dayachesi mee occupation, monthly income, age mariyu mukhya kharchulu (daily bus/metro/rail travel, online shopping, dining/groceries, petrol, leda foreign trips) cheppandi.'
            : 'Hello! I am SmartCard AI. To find the single best-matching verified Indian bank card for your situation, please share your employment type, approximate monthly income, and what you spend on most (daily bus/metro/rail travel, online or offline shopping, dining/groceries, fuel, or international travel).',
      responseType: 'clarification',
      shouldShowRecommendations: false,
      language: responseLang,
      engineMode: 'rule-based-fallback',
      primaryNeeds: ['Profile Discovery'],
      selectedCategories: [],
      followUpQuestions:
        scriptStyle === 'te-script'
          ? [
              'నేను నెలకు ₹30,000 సంపాదించే ఉద్యోగిని, రోజూ బస్సులో వెళ్తాను.',
              'నేను తక్కువ ఫీజు కార్డుల కోసం చూస్తున్న విద్యార్థిని.',
              'నాకు స్థిర ఆదాయం లేదు, ప్రీపెయిడ్ కార్డ్ కావాలి.',
            ]
          : scriptStyle === 'te-roman'
            ? [
                'Nenu employee ni, monthly 30000 salary vastundi, daily bus lo travel chesthanu.',
                'Naku zero annual fee card kavali, online shopping ki cashback undali.',
                'Naku regular income ledu, prepaid card options cheppandi.',
              ]
            : [
                'I earn ₹30,000/month, travel by bus daily, and shop online occasionally.',
                'I am a student looking for zero-fee cards.',
                'I have no regular income and want prepaid options.',
              ],
      extractedProfile: profile,
      recommendations: [],
      alternatives: [],
      privacyNotice,
    };
  }

  // 4. Rank ONE Best Match + up to TWO suitable optional alternatives
  const excludeSet = new Set<string>(wantsAlternative ? excludeCardIds : []);
  const unsupported = hasUnsupportedDemand(combinedContext);

  const rankedCandidates = [...CARDS_DATABASE]
    .filter((card) => !excludeSet.has(card.id) && !isStrictlyIneligible(card, profile))
    .map((card) => ({
      card,
      score: scoreCardForProfile(card, profile, excludeSet, combinedContext),
    }))
    .sort((a, b) => b.score - a.score);

  const suitableCandidates = unsupported
    ? []
    : rankedCandidates.filter((entry) => entry.score > -20);

  if (suitableCandidates.length === 0) {
    const ageNoteEn =
      profile.ageYears !== null && profile.ageYears !== undefined && profile.ageYears < 18
        ? ` Because you mentioned age ${profile.ageYears}, standard Indian payment cards in our verified catalog generally require applicants to be 18 years or older.`
        : '';
    const noMatchReply =
      scriptStyle === 'te-script'
        ? 'ప్రస్తుతం మా ధృవీకరించిన భారతీయ బ్యాంక్ కార్డుల డేటాబేస్‌లో మీ ఖచ్చితమైన నిబంధనలు మరియు అర్హతకు సరిపోయే కార్డు ఏదీ లేదు. దయచేసి మీ ఆదాయ పరిమితి, వయస్సు లేదా కార్డ్ అవసరాలను సవరించి మళ్ళీ అడగండి.'
        : scriptStyle === 'te-roman'
          ? 'Prastutam maa verified Indian bank cards database lo mee exact avasaralaku mariyu eligibility ki saripoye card edi ledu. Dayachesi mee budget, income, leda card preferences konchem marchi malli adagandi.'
          : `No verified card in our current Indian bank database matches all of your exact requirements and eligibility criteria right now.${ageNoteEn} Try adjusting your income, fee, or feature requirements so I can check other verified options.`;

    return {
      reply: noMatchReply,
      responseType: 'clarification',
      shouldShowRecommendations: false,
      language: responseLang,
      engineMode: 'rule-based-fallback',
      primaryNeeds: profile.primaryNeeds,
      selectedCategories: [],
      followUpQuestions:
        scriptStyle === 'te-script'
          ? ['మీ బడ్జెట్ లేదా ఫీజు ప్రాధాన్యతను మార్చండి', 'ఆదాయ పత్రం లేకుండా ప్రీపెయిడ్ కార్డులు చూడాలా?']
          : scriptStyle === 'te-roman'
            ? ['Mee fee leda category preference marchandi', 'Prepaid leda FD-backed card gurinchi chudala?']
            : ['Adjust your fee or feature requirements', 'Ask about prepaid or FD-backed secured card options'],
      extractedProfile: profile,
      recommendations: [],
      alternatives: [],
      privacyNotice,
    };
  }

  const bestEntry = suitableCandidates[0];
  const recLang: LanguageCode = scriptStyle === 'te-script' ? 'te' : 'en';
  const bestMatch = buildRecommendationItem(bestEntry.card, 1, profile, recLang, bestEntry.score);

  // Up to TWO non-duplicate suitable alternatives (hidden until user clicks Show Alternatives)
  const alternativeItems: CardRecommendationItem[] = suitableCandidates
    .slice(1)
    .filter((entry) => entry.card.id !== bestEntry.card.id && entry.score > -10)
    .slice(0, 2)
    .map((entry, idx) =>
      buildRecommendationItem(entry.card, (idx + 2) as 2 | 3, profile, recLang, entry.score)
    );

  const selectedCategories = [bestEntry.card.category] as CardCategory[];

  const followUpQuestions: string[] = [];
  if (scriptStyle === 'te-script') {
    if (profile.monthlyIncome === null || profile.monthlyIncome === undefined) {
      followUpQuestions.push('మీ నెలవారీ ఆదాయం లేదా బడ్జెట్ సుమారుగా ఎంత ఉంటుంది?');
    }
    if (
      !profile.onlineShoppingFocus &&
      !profile.transitFocus &&
      !profile.fuelFocus &&
      !profile.internationalFocus &&
      !profile.diningGroceryFocus
    ) {
      followUpQuestions.push(
        'మీరు ఎక్కువగా ఆన్‌లైన్ షాపింగ్, ప్రయాణాలు, డైనింగ్ లేదా ఇంధనం — దేనిపై ఖర్చు చేస్తారు?'
      );
    }
    followUpQuestions.push(`${bestEntry.card.cardName} గురించి పూర్తి ఫీజులు మరియు అర్హత చెప్పండి`);
  } else if (scriptStyle === 'te-roman') {
    if (profile.monthlyIncome === null || profile.monthlyIncome === undefined) {
      followUpQuestions.push('Mee monthly income entha untundi?');
    }
    if (
      !profile.onlineShoppingFocus &&
      !profile.transitFocus &&
      !profile.fuelFocus &&
      !profile.internationalFocus &&
      !profile.diningGroceryFocus
    ) {
      followUpQuestions.push(
        'Meeru ekkuva online shopping, daily bus/metro travel, dining, leda petrol paina kharchu chesthara?'
      );
    }
    followUpQuestions.push(`${bestEntry.card.cardName} fees mariyu eligibility gurinchi vivarinchandi`);
  } else {
    if (profile.monthlyIncome === null || profile.monthlyIncome === undefined) {
      followUpQuestions.push('What is your approximate monthly income or monthly card budget?');
    }
    if (
      !profile.onlineShoppingFocus &&
      !profile.transitFocus &&
      !profile.fuelFocus &&
      !profile.internationalFocus &&
      !profile.diningGroceryFocus
    ) {
      followUpQuestions.push(
        'Which spending category matters most: daily transit, online shopping, dining/groceries, fuel, or international travel?'
      );
    }
    followUpQuestions.push(`Tell me more about ${bestEntry.card.cardName} fees and eligibility`);
  }

  const incomePartEn =
    profile.monthlyIncome !== null && profile.monthlyIncome !== undefined
      ? `, ${formatINR(profile.monthlyIncome)}/month`
      : '';
  const incomePartTe =
    profile.monthlyIncome !== null && profile.monthlyIncome !== undefined
      ? `, ${formatINR(profile.monthlyIncome)}/నెల`
      : '';
  const bestReasonsText = bestMatch.reasons.slice(0, 2).join(' ');

  const reply =
    scriptStyle === 'te-script'
      ? `${wantsAlternative ? 'మీ అవసరాలకు సరిపోయే తదుపరి ఉత్తమ ప్రత్యామ్నాయ కార్డ్' : 'మీ వివరాలు (' + profile.occupation + incomePartTe + ') మరియు ప్రధాన అవసరాల (' + profile.primaryNeeds.join(', ') + ') ఆధారంగా మీకు అత్యుత్తమంగా సరిపోయే కార్డ్'}: ${bestMatch.cardName} (${bestMatch.bankName}). ${bestReasonsText} గమనిక: ఇది ధృవీకరించిన బ్యాంకు నిబంధనల ఆధారంగా చేసిన సూచన మాత్రమే; తుది ఆమోదం జారీ చేసే బ్యాంకుపై ఆధారపడి ఉంటుంది.`
      : scriptStyle === 'te-roman'
        ? `${wantsAlternative ? 'Mee avasaralaku saripoye next best alternative card' : 'Mee profile (' + profile.occupation + incomePartEn + ') mariyu mukhya avasarala (' + profile.primaryNeeds.join(', ') + ') prakaram meeku best match ayye card'}: ${bestMatch.cardName} (${bestMatch.bankName}). ${bestReasonsText} Note: Idi verified bank rules prakaram suitability recommendation matrame — bank approval guarantee kaadu.`
        : `${wantsAlternative ? 'Based on your profile, here is the next best verified alternative card for you' : `Based on your profile (${profile.occupation}${incomePartEn}) and needs (${profile.primaryNeeds.join(', ')}), the best match for you is`}: ${bestMatch.cardName} by ${bestMatch.bankName}. ${bestReasonsText} Please note that this is a suitability match based on verified issuer terms, not a guarantee of bank approval.`;

  return {
    reply,
    responseType: wantsAlternative ? 'alternatives' : 'recommendations',
    shouldShowRecommendations: true,
    language: responseLang,
    engineMode: 'rule-based-fallback',
    primaryNeeds: profile.primaryNeeds,
    selectedCategories,
    followUpQuestions: followUpQuestions.slice(0, 3),
    extractedProfile: profile,
    recommendations: [bestMatch],
    alternatives: alternativeItems,
    privacyNotice,
  };
}

function classifyGeminiError(err: unknown): AdvisorServiceError {
  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown Gemini API error');
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : undefined;

  if (
    statusProp === 429 ||
    /429|RESOURCE_EXHAUSTED|quota exceeded/i.test(rawMsg)
  ) {
    return new AdvisorServiceError(
      429,
      'GEMINI_QUOTA_EXCEEDED',
      'Gemini API rate or daily quota exceeded (429 RESOURCE_EXHAUSTED). Please wait a moment or check your billing-enabled API key in Settings > Secrets.',
      true
    );
  }

  if (
    statusProp === 401 ||
    statusProp === 403 ||
    /PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(rawMsg)
  ) {
    return new AdvisorServiceError(
      403,
      'GEMINI_AUTH_ERROR',
      'Gemini API authentication failed (invalid key or permission denied). Please verify GEMINI_API_KEY in Settings > Secrets.',
      true
    );
  }

  if (statusProp === 404 || /NOT_FOUND|is not found/i.test(rawMsg)) {
    return new AdvisorServiceError(
      404,
      'GEMINI_MODEL_NOT_FOUND',
      'Configured Gemini model could not be reached. Please try again later.',
      true
    );
  }

  if (statusProp === 503 || /503|UNAVAILABLE|high demand/i.test(rawMsg)) {
    return new AdvisorServiceError(
      503,
      'GEMINI_TEMPORARILY_UNAVAILABLE',
      'Gemini AI service is temporarily experiencing high demand (503). Please retry in a moment or use the Local Rule-Based Engine below.',
      true
    );
  }

  return new AdvisorServiceError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    'Unable to get a response from the Gemini AI service right now. Please retry.',
    true
  );
}

function formatCompactCardFacts(card: CardRecord): string {
  return [
    `${card.cardName} (${card.bankName} · ${card.category} · ${card.network})`,
    `Fees: joining ₹${card.fees.joiningFee}, annual ₹${card.fees.annualFee}${card.fees.annualFeeWaiverSpend ? ` (waived @₹${card.fees.annualFeeWaiverSpend}/yr)` : ''}${card.fees.forexMarkupPercent !== null ? `, forex ${card.fees.forexMarkupPercent}%` : ''}`,
    `Rewards: ${card.rewardRules.ruleSummary}`,
    `Eligibility: min income ₹${card.eligibility.minMonthlyIncome}/mo, age ${card.eligibility.minAge}-${card.eligibility.maxAge}, ${card.eligibility.employmentTypes.join('/')}. ${card.eligibility.notes}`,
    `Pros: ${card.advantages.slice(0, 3).join('; ')}`,
    `Limits: ${card.disadvantages.slice(0, 2).join('; ')}`,
    `Exclusions: ${card.rewardRules.exclusions.slice(0, 4).join(', ')}`,
  ].join('\n');
}

function prepareFastTurnContext(payload: AdvisorRequestPayload) {
  const sanitized = sanitizeSensitiveInputs(payload.message);
  const scriptStyle = detectInputScriptStyle(sanitized.sanitizedText, payload.language);
  const privacyNotice =
    sanitized.redactedTypes.length > 0
      ? scriptStyle === 'te-script'
        ? `గోప్యతా రక్షణ: మీరు నమోదు చేసిన సున్నితమైన వివరాలు (${sanitized.redactedTypes.join(', ')}) తొలగించబడ్డాయి. దయచేసి కార్డ్ నంబర్లు, CVV, PIN, OTP లేదా పూర్తి PAN ఎప్పుడూ షేర్ చేయవద్దు.`
        : `Privacy safeguard: Sensitive identifiers (${sanitized.redactedTypes.join(', ')}) were masked automatically. Never share card numbers, CVV, PIN, OTP, or full PAN numbers.`
      : undefined;

  const cleanPayload: AdvisorRequestPayload = {
    ...payload,
    message: sanitized.sanitizedText,
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AdvisorServiceError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
      true
    );
  }

  const baseTurn = runRuleBasedAdvisor(cleanPayload, privacyNotice);
  const cardMap = new Map(CARDS_DATABASE.map((c) => [c.id, c]));

  // Check if user sent an open-ended / comparative question without clear financial clues
  const p = baseTurn.extractedProfile;
  const hasFinancialClue =
    p.transitFocus ||
    p.onlineShoppingFocus ||
    Boolean(p.diningGroceryFocus) ||
    p.fuelFocus ||
    p.internationalFocus ||
    p.lowFeePreference ||
    p.noIncomeOrPrepaidNeeded ||
    p.monthlyIncome !== null ||
    Boolean(p.employmentType) ||
    Boolean(cleanPayload.profileOverride);

  const referencedCard = detectReferencedCard(
    cleanPayload.message,
    cleanPayload.focusedCardId,
    cleanPayload.history || []
  );

  const isComparisonOrGeneralQuestion =
    baseTurn.responseType === 'recommendations' &&
    !hasFinancialClue &&
    !referencedCard &&
    /\b(compare|difference|vs|versus|pan|what is|how does|can i|eligible|cibil|limit|waiver|explain)\b/i.test(
      cleanPayload.message
    );

  const initialTurn: AdvisorTurnResponse = isComparisonOrGeneralQuestion
    ? {
        ...baseTurn,
        responseType: 'card_qa',
        shouldShowRecommendations: false,
        recommendations: [],
        alternatives: [],
        engineMode: 'gemini-ai',
      }
    : {
        ...baseTurn,
        engineMode: 'gemini-ai',
      };

  const languageRule =
    scriptStyle === 'te-script'
      ? 'Respond ONLY in natural Telugu script (తెలుగు).'
      : scriptStyle === 'te-roman'
        ? 'Respond ONLY in natural Roman Telugu / Tenglish (Telugu typed in English letters).'
        : cleanPayload.language === 'te'
          ? 'Match the user message language and script naturally (English or Telugu).'
          : 'Respond in clear, concise natural English.';

  const recentTurns = (cleanPayload.history || [])
    .slice(-4)
    .map((h) => `${h.role === 'user' ? 'User' : 'Advisor'}: ${h.content.slice(0, 180)}`)
    .join('\n');

  const bestDbCard =
    initialTurn.shouldShowRecommendations && initialTurn.recommendations[0]
      ? cardMap.get(initialTurn.recommendations[0].cardId)
      : referencedCard || (initialTurn.focusedCardId ? cardMap.get(initialTurn.focusedCardId) : undefined);

  const mentionedCards = CARDS_DATABASE.filter((c) =>
    cleanPayload.message.toLowerCase().includes(c.cardName.toLowerCase().split(' ')[0])
  ).slice(0, 3);

  let groundingBlock = '';
  if (initialTurn.shouldShowRecommendations && bestDbCard) {
    groundingBlock = `VERIFIED_BEST_MATCH:\n${formatCompactCardFacts(bestDbCard)}`;
  } else if (bestDbCard) {
    groundingBlock = `VERIFIED_CARD_DETAILS:\n${formatCompactCardFacts(bestDbCard)}`;
  } else if (mentionedCards.length > 0) {
    groundingBlock = `VERIFIED_CARDS:\n${mentionedCards.map(formatCompactCardFacts).join('\n---\n')}`;
  } else {
    groundingBlock = `VERIFIED_SUMMARY: ${CARDS_DATABASE.slice(0, 5).map((c) => `${c.cardName} (join ₹${c.fees.joiningFee}, annual ₹${c.fees.annualFee}, minInc ₹${c.eligibility.minMonthlyIncome})`).join('; ')}`;
  }

  const systemInstruction = `You are SmartCard AI, a concise Indian payment card advisor.
- ${languageRule}
- Write 2-3 crisp, plain-text sentences (no markdown headers, no raw JSON).
- Use ONLY verified facts below. Never invent numbers or guarantee bank approval (state suitability depends on issuer approval when recommending).
- If recommending VERIFIED_BEST_MATCH, explain ONLY that single card (do not mention alternatives).
- Never ask for card numbers, CVV, PIN, OTP, or full PAN.`;

  const input = `${recentTurns ? `RECENT_CONTEXT:\n${recentTurns}\n\n` : ''}USER_PROFILE: ${p.occupation}${p.monthlyIncome !== null && p.monthlyIncome !== undefined ? `, ₹${p.monthlyIncome}/mo` : ''}, needs: ${p.primaryNeeds.join(', ')}
TURN_MODE: ${initialTurn.responseType}
${groundingBlock}

LATEST_USER_MESSAGE: ${cleanPayload.message}`;

  return {
    apiKey,
    cleanPayload,
    initialTurn,
    systemInstruction,
    input,
    cacheKey: getCacheKey(cleanPayload),
  };
}

export interface AdvisorStreamCallbacks {
  onInitial: (turn: AdvisorTurnResponse) => void;
  onDelta: (textChunk: string) => void;
  onDone: (finalTurn: AdvisorTurnResponse) => void;
}

export async function streamSmartCardAdvisor(
  payload: AdvisorRequestPayload,
  callbacks: AdvisorStreamCallbacks
): Promise<void> {
  const { apiKey, initialTurn, systemInstruction, input, cacheKey } =
    prepareFastTurnContext(payload);

  const cached = advisorResponseCache.get(cacheKey);
  if (cached) {
    callbacks.onInitial(cached);
    callbacks.onDone(cached);
    return;
  }

  const ai = getSharedAiClient(apiKey);
  callbacks.onInitial({ ...initialTurn, reply: '' });

  const runStream = async (model: string, thinkingLevel: 'minimal' | 'low') => {
    const stream = await ai.interactions.create({
      model,
      input,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: thinkingLevel },
      stream: true,
      store: false,
    });
    let fullReply = '';
    for await (const event of stream) {
      if (
        event.event_type === 'step.delta' &&
        event.delta?.type === 'text' &&
        event.delta.text
      ) {
        fullReply += event.delta.text;
        callbacks.onDelta(event.delta.text);
      }
    }
    return fullReply.trim();
  };

  try {
    let replyText = '';
    try {
      replyText = await runStream('gemini-3.5-flash-lite', 'minimal');
    } catch (primaryErr) {
      const classified = classifyGeminiError(primaryErr);
      if (
        classified.errorCode === 'GEMINI_QUOTA_EXCEEDED' ||
        classified.errorCode === 'GEMINI_TEMPORARILY_UNAVAILABLE'
      ) {
        console.warn(
          `gemini-3.5-flash-lite stream unavailable (${classified.errorCode}), falling back to gemini-4-hydrogen.`
        );
        replyText = await runStream('gemini-4-hydrogen', 'low');
      } else {
        throw primaryErr;
      }
    }

    const finalReply = replyText || initialTurn.reply;
    const finalTurn: AdvisorTurnResponse = {
      ...initialTurn,
      reply: finalReply,
      engineMode: 'gemini-ai',
    };
    saveToAdvisorCache(cacheKey, finalTurn);
    callbacks.onDone(finalTurn);
  } catch (err) {
    if (err instanceof AdvisorServiceError) {
      throw err;
    }
    const classified = classifyGeminiError(err);
    console.warn(`Gemini advisor stream failed (${classified.errorCode}):`, classified.message);
    throw classified;
  }
}

export async function runSmartCardAdvisor(
  payload: AdvisorRequestPayload
): Promise<AdvisorTurnResponse> {
  const { apiKey, initialTurn, systemInstruction, input, cacheKey } =
    prepareFastTurnContext(payload);

  const cached = advisorResponseCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const ai = getSharedAiClient(apiKey);

  const runOnce = async (model: string, thinkingLevel: 'minimal' | 'low') => {
    const interaction = await ai.interactions.create({
      model,
      input,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: thinkingLevel },
      store: false,
    });
    return (interaction.output_text ?? '').trim();
  };

  try {
    let replyText = '';
    try {
      replyText = await runOnce('gemini-3.5-flash-lite', 'minimal');
    } catch (primaryErr) {
      const classified = classifyGeminiError(primaryErr);
      if (
        classified.errorCode === 'GEMINI_QUOTA_EXCEEDED' ||
        classified.errorCode === 'GEMINI_TEMPORARILY_UNAVAILABLE'
      ) {
        console.warn(
          `gemini-3.5-flash-lite unavailable (${classified.errorCode}), retrying with gemini-4-hydrogen.`
        );
        replyText = await runOnce('gemini-4-hydrogen', 'low');
      } else {
        throw primaryErr;
      }
    }

    if (!replyText) {
      throw new AdvisorServiceError(
        502,
        'GEMINI_EMPTY_RESPONSE',
        'Gemini returned an empty response. Please retry.',
        true
      );
    }

    const finalTurn: AdvisorTurnResponse = {
      ...initialTurn,
      reply: replyText,
      engineMode: 'gemini-ai',
    };
    saveToAdvisorCache(cacheKey, finalTurn);
    return finalTurn;
  } catch (err) {
    if (err instanceof AdvisorServiceError) {
      throw err;
    }
    const classified = classifyGeminiError(err);
    console.warn(`Gemini advisor request failed (${classified.errorCode}):`, classified.message);
    throw classified;
  }
}
