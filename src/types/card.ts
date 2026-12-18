export type LanguageCode = 'en' | 'te';

export type PageId =
  | 'home'
  | 'advisor'
  | 'recommendations'
  | 'compare'
  | 'eligibility'
  | 'calculator'
  | 'favourites'
  | 'about';

export type CardCategory =
  | 'Debit Cards'
  | 'Credit Cards'
  | 'Prepaid Cards'
  | 'Transit / NCMC Cards'
  | 'Forex Cards'
  | 'Fuel Cards'
  | 'Secured Credit Cards';

export type EmploymentType =
  | 'Salaried'
  | 'Self-Employed'
  | 'Student'
  | 'No Regular Income'
  | 'Retired';

export type VerificationStatus =
  | 'Verified Official Record'
  | 'Pending Verification';

export interface CardFees {
  joiningFee: number;
  annualFee: number;
  annualFeeWaiverSpend: number | null;
  forexMarkupPercent: number | null;
  fuelSurchargeWaiverPercent: number | null;
  issuanceNote: string;
}

export interface CardRewardRules {
  onlineShoppingRate: number;
  onlineMonthlyCap: number | null;
  transitRate: number;
  transitMonthlyCap: number | null;
  fuelRate: number;
  fuelMonthlyCap: number | null;
  diningGroceryRate: number;
  diningGroceryMonthlyCap: number | null;
  internationalRate: number;
  internationalMonthlyCap: number | null;
  baseRate: number;
  baseMonthlyCap: number | null;
  exclusions: string[];
  ruleSummary: string;
}

export interface CardEligibility {
  minAge: number;
  maxAge: number;
  minMonthlyIncome: number;
  employmentTypes: EmploymentType[];
  fdRequiredAmount?: number;
  panRequired: boolean;
  notes: string;
}

export interface CardLocalizedText {
  summary: string;
  benefits: string[];
  advantages: string[];
  disadvantages: string[];
  unsuitableFor: string[];
  eligibilityNotes: string;
  rewardRuleSummary: string;
  exclusions: string[];
}

export interface CardRecord {
  id: string;
  cardName: string;
  bankName: string;
  category: CardCategory;
  network: 'RuPay' | 'RuPay NCMC' | 'Visa' | 'Mastercard';
  isDemoRecord: false;
  verificationStatus: VerificationStatus;
  lastVerifiedDate: string;
  officialSourceUrl: string;
  affiliateApplyUrl?: string | null;
  summary: string;
  fees: CardFees;
  rewardRules: CardRewardRules;
  benefits: string[];
  eligibility: CardEligibility;
  advantages: string[];
  disadvantages: string[];
  unsuitableFor: string[];
  idealUseCases: string[];
  cardPalette: {
    bgFrom: string;
    bgTo: string;
    accent: string;
  };
  te: CardLocalizedText;
}

export interface UserFinancialProfile {
  occupation: string;
  employmentType?: EmploymentType;
  monthlyIncome?: number | null;
  ageYears?: number | null;
  ageRange?: string;
  primaryNeeds: string[];
  travelPattern: string;
  onlineShoppingFocus: boolean;
  fuelFocus: boolean;
  transitFocus: boolean;
  diningGroceryFocus?: boolean;
  internationalFocus: boolean;
  lowFeePreference: boolean;
  noIncomeOrPrepaidNeeded: boolean;
  fdBackedOpen?: boolean;
  notes?: string;
}

export interface CardRecommendationItem {
  rank: 1 | 2 | 3;
  cardId: string;
  cardName: string;
  bankName: string;
  category: CardCategory;
  suitabilityScore: number;
  matchSummary: string;
  reasons: string[];
  limitations: string[];
  unsuitableConditions: string[];
}

export interface AdvisorTurnResponse {
  reply: string;
  responseType: 'recommendations' | 'clarification' | 'card_qa' | 'alternatives';
  shouldShowRecommendations: boolean;
  focusedCardId?: string;
  language: LanguageCode;
  engineMode: 'gemini-ai' | 'rule-based-fallback';
  primaryNeeds: string[];
  selectedCategories: CardCategory[];
  followUpQuestions: string[];
  extractedProfile: UserFinancialProfile;
  recommendations: CardRecommendationItem[];
  alternatives?: CardRecommendationItem[];
  privacyNotice?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  responseMeta?: AdvisorTurnResponse;
}

export interface AdvisorHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
  recommendedCards?: Array<{
    rank: number;
    cardId: string;
    cardName: string;
  }>;
}

export interface PersistedAdvisorState {
  messages: ChatMessage[];
  latestResponse: AdvisorTurnResponse | null;
  editableProfile: UserFinancialProfile | null;
}

export interface MonthlySpendInput {
  onlineShopping: number;
  transitCommute: number;
  fuel: number;
  diningGrocery: number;
  internationalTravel: number;
  generalRetail: number;
}

export interface SavingsBreakdownLine {
  categoryKey: keyof MonthlySpendInput;
  label: string;
  monthlySpend: number;
  annualSpend: number;
  ratePercent: number;
  monthlyCap: number | null;
  estimatedAnnualReward: number;
  capApplied: boolean;
}

export interface SavingsCalculationResult {
  card: CardRecord;
  totalAnnualSpend: number;
  grossAnnualRewards: number;
  effectiveAnnualFee: number;
  feeWaived: boolean;
  netEstimatedAnnualBenefit: number;
  lines: SavingsBreakdownLine[];
}

export interface EligibilityAssessment {
  card: CardRecord;
  status: 'Likely Eligible' | 'Conditional / Check Terms' | 'Not Eligible';
  reasons: string[];
}

export interface UserProfileRecord {
  uid: string;
  fullName: string;
  email: string;
  occupation: string;
  employmentType: EmploymentType;
  monthlyIncome: number;
  preferredLanguage: LanguageCode;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ConversationSummaryRecord {
  id: string;
  userId: string;
  title: string;
  language: LanguageCode;
  messageCount: number;
  lastMessagePreview: string;
  extractedProfile: UserFinancialProfile | null;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SavedRecommendationRecord {
  id: string;
  userId: string;
  cardId: string;
  cardName: string;
  bankName: string;
  category: CardCategory;
  suitabilityScore: number;
  matchSummary: string;
  reasons: string[];
  conversationId: string;
  savedAtMs: number;
}

export interface GuestMigrationSummary {
  migratedMessagesCount: number;
  migratedFavouritesCount: number;
  newConversationId: string | null;
}

