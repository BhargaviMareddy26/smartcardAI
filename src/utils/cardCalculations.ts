import type {
  CardRecord,
  EligibilityAssessment,
  EmploymentType,
  MonthlySpendInput,
  SavingsBreakdownLine,
  SavingsCalculationResult,
} from '../types/card.ts';

export const AFFILIATE_DISCLOSURE = {
  en: 'Some application links are affiliate links. We may earn a commission if you apply through these links, at no additional cost to you.',
  te: 'కొన్ని దరఖాస్తు లింక్‌లు అఫిలియేట్ లింక్‌లు. మీరు ఈ లింక్‌ల ద్వారా దరఖాస్తు చేస్తే, మీకు ఎలాంటి అదనపు ఖర్చు లేకుండా మాకు కమిషన్ లభించవచ్చు.',
} as const;

export function getCardActionLink(card: CardRecord): {
  url: string;
  isAffiliate: boolean;
  labelEn: 'Apply Now' | 'Visit Official Website';
  labelTe: 'అప్లై చేయండి' | 'అధికారిక వెబ్‌సైట్ చూడండి';
} {
  if (card.affiliateApplyUrl) {
    return {
      url: card.affiliateApplyUrl,
      isAffiliate: true,
      labelEn: 'Apply Now',
      labelTe: 'అప్లై చేయండి',
    };
  }
  const isInfoOnlyPage =
    /\.pdf$|\/eligibility$|\/terms-and-conditions$|\/help-center\/|\/blogs\/|\/insights\//i.test(
      card.officialSourceUrl
    );
  if (isInfoOnlyPage) {
    return {
      url: card.officialSourceUrl,
      isAffiliate: false,
      labelEn: 'Visit Official Website',
      labelTe: 'అధికారిక వెబ్‌సైట్ చూడండి',
    };
  }
  return {
    url: card.officialSourceUrl,
    isAffiliate: false,
    labelEn: 'Apply Now',
    labelTe: 'అప్లై చేయండి',
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function calculateCardSavings(
  card: CardRecord,
  spend: MonthlySpendInput
): SavingsCalculationResult {
  const r = card.rewardRules;

  const categories: Array<{
    key: keyof MonthlySpendInput;
    label: string;
    monthlySpend: number;
    rate: number;
    monthlyCap: number | null;
  }> = [
    {
      key: 'onlineShopping',
      label: 'Online Shopping',
      monthlySpend: Math.max(0, spend.onlineShopping),
      rate: r.onlineShoppingRate,
      monthlyCap: r.onlineMonthlyCap,
    },
    {
      key: 'transitCommute',
      label: 'Bus / Metro / Transit',
      monthlySpend: Math.max(0, spend.transitCommute),
      rate: r.transitRate,
      monthlyCap: r.transitMonthlyCap,
    },
    {
      key: 'fuel',
      label: 'Fuel (Petrol / Diesel / CNG)',
      monthlySpend: Math.max(0, spend.fuel),
      rate: r.fuelRate,
      monthlyCap: r.fuelMonthlyCap,
    },
    {
      key: 'diningGrocery',
      label: 'Dining & Groceries',
      monthlySpend: Math.max(0, spend.diningGrocery),
      rate: r.diningGroceryRate,
      monthlyCap: r.diningGroceryMonthlyCap,
    },
    {
      key: 'internationalTravel',
      label: 'International & Travel',
      monthlySpend: Math.max(0, spend.internationalTravel),
      rate: r.internationalRate,
      monthlyCap: r.internationalMonthlyCap,
    },
    {
      key: 'generalRetail',
      label: 'General Retail / Other',
      monthlySpend: Math.max(0, spend.generalRetail),
      rate: r.baseRate,
      monthlyCap: r.baseMonthlyCap,
    },
  ];

  const lines: SavingsBreakdownLine[] = categories.map((item) => {
    const uncappedMonthly = item.monthlySpend * item.rate;
    const capApplied =
      item.monthlyCap !== null && item.monthlyCap >= 0 && uncappedMonthly > item.monthlyCap;
    const effectiveMonthly =
      item.monthlyCap !== null && item.monthlyCap >= 0
        ? Math.min(uncappedMonthly, item.monthlyCap)
        : uncappedMonthly;

    return {
      categoryKey: item.key,
      label: item.label,
      monthlySpend: item.monthlySpend,
      annualSpend: item.monthlySpend * 12,
      ratePercent: Number((item.rate * 100).toFixed(2)),
      monthlyCap: item.monthlyCap,
      estimatedAnnualReward: Math.round(effectiveMonthly * 12),
      capApplied,
    };
  });

  const totalAnnualSpend = lines.reduce((sum, l) => sum + l.annualSpend, 0);
  const grossAnnualRewards = lines.reduce((sum, l) => sum + l.estimatedAnnualReward, 0);

  const waiverSpend = card.fees.annualFeeWaiverSpend;
  const feeWaived =
    card.fees.annualFee > 0 && waiverSpend !== null && totalAnnualSpend >= waiverSpend;
  const effectiveAnnualFee = feeWaived ? 0 : card.fees.annualFee;
  const netEstimatedAnnualBenefit = grossAnnualRewards - effectiveAnnualFee;

  return {
    card,
    totalAnnualSpend,
    grossAnnualRewards,
    effectiveAnnualFee,
    feeWaived,
    netEstimatedAnnualBenefit,
    lines,
  };
}

export interface EligibilityQuery {
  age: number;
  monthlyIncome: number;
  employmentType: EmploymentType;
  occupation: string;
  hasFdCapacity: boolean;
  fdAmount: number;
}

export function evaluateCardEligibility(
  card: CardRecord,
  query: EligibilityQuery
): EligibilityAssessment {
  const reasons: string[] = [];
  let hardFail = false;
  let conditional = false;

  if (query.age < card.eligibility.minAge || query.age > card.eligibility.maxAge) {
    hardFail = true;
    reasons.push(
      `Age requirement is ${card.eligibility.minAge}–${card.eligibility.maxAge} years (selected age: ${query.age}).`
    );
  } else {
    reasons.push(
      `Age ${query.age} meets the ${card.eligibility.minAge}–${card.eligibility.maxAge} years range.`
    );
  }

  if (!card.eligibility.employmentTypes.includes(query.employmentType)) {
    hardFail = true;
    reasons.push(
      `Not typically issued for "${query.employmentType}" (published for: ${card.eligibility.employmentTypes.join(', ')}).`
    );
  } else {
    reasons.push(`Employment profile (${query.employmentType}) matches card criteria.`);
  }

  if (card.eligibility.minMonthlyIncome > 0) {
    if (query.monthlyIncome < card.eligibility.minMonthlyIncome * 0.8) {
      hardFail = true;
      reasons.push(
        `Estimated monthly income ${formatINR(query.monthlyIncome)} is below published minimum of ${formatINR(card.eligibility.minMonthlyIncome)}/month.`
      );
    } else if (query.monthlyIncome < card.eligibility.minMonthlyIncome) {
      conditional = true;
      reasons.push(
        `Monthly income ${formatINR(query.monthlyIncome)} is close to the ${formatINR(card.eligibility.minMonthlyIncome)}/month threshold — approval depends on bank relationship & credit bureau check.`
      );
    } else {
      reasons.push(
        `Monthly income ${formatINR(query.monthlyIncome)} satisfies the ${formatINR(card.eligibility.minMonthlyIncome)}/month minimum.`
      );
    }
  } else {
    reasons.push('No minimum monthly income requirement published for this card.');
  }

  if (card.eligibility.fdRequiredAmount) {
    if (!query.hasFdCapacity || query.fdAmount < card.eligibility.fdRequiredAmount) {
      hardFail = true;
      reasons.push(
        `Requires a Fixed Deposit of at least ${formatINR(card.eligibility.fdRequiredAmount)}.`
      );
    } else {
      reasons.push(
        `FD capacity (${formatINR(query.fdAmount)}) meets the ${formatINR(card.eligibility.fdRequiredAmount)} deposit requirement.`
      );
    }
  }

  if (card.category === 'Credit Cards') {
    conditional = true;
    reasons.push('Unsecured credit cards remain subject to bank KYC and credit bureau assessment.');
  }

  const status: EligibilityAssessment['status'] = hardFail
    ? 'Not Eligible'
    : conditional
      ? 'Conditional / Check Terms'
      : 'Likely Eligible';

  return { card, status, reasons };
}
