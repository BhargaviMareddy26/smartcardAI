import { LanguageCode, PageId } from '../types/card';

export interface UiCopy {
  brand: string;
  nav: Record<PageId, string>;
  topBar: {
    home: string;
    recommendations: string;
    compare: string;
    calculators: string;
    primaryCta: string;
  };
  languageLabel: string;
  demoNoticeBanner: string;
  privacyGuardNotice: string;
  home: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryAction: string;
    secondaryAction: string;
    categoriesTitle: string;
    categoriesSubtitle: string;
    workflowTitle: string;
    scenariosTitle: string;
    scenariosSubtitle: string;
  };
  advisor: {
    title: string;
    subtitle: string;
    inputPlaceholder: string;
    sendButton: string;
    voiceStart: string;
    voiceStop: string;
    voiceUnsupported: string;
    askAlternative: string;
    resetChat: string;
    clearConfirmTitle: string;
    clearConfirmBody: string;
    clearConfirmAction: string;
    clearCancelAction: string;
    profileEditorTitle: string;
    updateProfileButton: string;
    occupationLabel: string;
    employmentLabel: string;
    incomeLabel: string;
    travelPatternLabel: string;
    applyChanges: string;
    followUpsTitle: string;
    rankedTitle: string;
    reasonsLabel: string;
    limitationsLabel: string;
    unsuitableLabel: string;
    quickScenariosLabel: string;
    fallbackBadge: string;
    aiBadge: string;
  };
  recommendations: {
    title: string;
    subtitle: string;
    allCategories: string;
    searchPlaceholder: string;
    addToCompare: string;
    addedToCompare: string;
    saveFavourite: string;
    savedFavourite: string;
    checkEligibility: string;
    calculateSavings: string;
    joiningFee: string;
    annualFee: string;
    minIncome: string;
    lastVerified: string;
    officialSource: string;
    noResults: string;
  };
  compare: {
    title: string;
    subtitle: string;
    slotLabel: string;
    selectPlaceholder: string;
    clearAll: string;
    rows: {
      bankAndStatus: string;
      category: string;
      joiningFee: string;
      annualFee: string;
      feeWaiver: string;
      cashbackRewards: string;
      travelBenefits: string;
      eligibility: string;
      advantages: string;
      disadvantages: string;
      unsuitableFor: string;
    };
  };
  eligibility: {
    title: string;
    subtitle: string;
    disclaimer: string;
    occupation: string;
    employmentType: string;
    monthlyIncome: string;
    age: string;
    hasFd: string;
    fdAmount: string;
    checkButton: string;
    likelyEligible: string;
    conditional: string;
    notEligible: string;
  };
  calculator: {
    title: string;
    subtitle: string;
    disclaimer: string;
    selectCard: string;
    monthlySpendHeading: string;
    categories: {
      onlineShopping: string;
      transitCommute: string;
      fuel: string;
      diningGrocery: string;
      internationalTravel: string;
      generalRetail: string;
    };
    totalAnnualSpend: string;
    grossAnnualRewards: string;
    annualFeeApplied: string;
    feeWaivedNote: string;
    netEstimatedBenefit: string;
    exclusionsHeading: string;
    tableHeaders: {
      category: string;
      monthly: string;
      annual: string;
      rate: string;
      cap: string;
      estReward: string;
    };
  };
  favourites: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    exploreButton: string;
    removeButton: string;
  };
  about: {
    title: string;
    subtitle: string;
  };
}

export const TEST_SCENARIOS: Array<{
  id: string;
  labelEn: string;
  labelTe: string;
  promptEn: string;
  promptTe: string;
}> = [
  {
    id: 'bus-commuter',
    labelEn: 'Bus Commuter · ₹30k/mo',
    labelTe: 'బస్సు ప్రయాణికుడు · ₹30k/నెల',
    promptEn:
      'I am an employee earning ₹30,000 per month. I travel by bus daily and shop online occasionally.',
    promptTe:
      'నేను నెలకు ₹30,000 సంపాదించే ఉద్యోగిని. నేను రోజూ బస్సులో ప్రయాణిస్తాను మరియు అప్పుడప్పుడు ఆన్‌లైన్ షాపింగ్ చేస్తాను.',
  },
  {
    id: 'student-low-fee',
    labelEn: 'Student · Low Fee',
    labelTe: 'విద్యార్థి · తక్కువ ఫీజు',
    promptEn:
      'I am a 20-year-old college student looking for zero-fee or very low-fee cards for UPI, online orders, and campus travel.',
    promptTe:
      'నేను 20 ఏళ్ల కళాశాల విద్యార్థిని. UPI, ఆన్‌లైన్ ఆర్డర్లు మరియు ప్రయాణాల కోసం తక్కువ లేదా జీరో ఫీజు కార్డుల కోసం చూస్తున్నాను.',
  },
  {
    id: 'online-shopping',
    labelEn: 'Online Shopping Cashback',
    labelTe: 'ఆన్‌లైన్ షాపింగ్ క్యాష్‌బ్యాక్',
    promptEn:
      'I am a salaried employee earning ₹45,000 per month and spend ₹12,000 monthly on online shopping. I want maximum cashback.',
    promptTe:
      'నేను నెలకు ₹45,000 జీతం పొందే ఉద్యోగిని మరియు ఆన్‌లైన్ షాపింగ్‌పై నెలకు ₹12,000 ఖర్చు చేస్తాను. గరిష్ట క్యాష్‌బ్యాక్ కావాలి.',
  },
  {
    id: 'intl-traveller',
    labelEn: 'International Traveller',
    labelTe: 'విదేశీ ప్రయాణికుడు',
    promptEn:
      'I travel internationally every quarter for work and holidays. I want zero or low forex markup and travel benefits.',
    promptTe:
      'నేను తరచుగా విదేశీ ప్రయాణాలు చేస్తాను. సున్నా లేదా తక్కువ ఫారెక్స్ మార్కప్ మరియు ప్రయాణ ప్రయోజనాలు కావాలి.',
  },
  {
    id: 'fuel-benefit',
    labelEn: 'Fuel Benefits',
    labelTe: 'ఇంధన ప్రయోజనాలు',
    promptEn:
      'I commute 40 km daily by car and spend ₹8,000 per month on petrol. Suggest the best fuel-benefit cards.',
    promptTe:
      'నేను రోజూ కారులో ప్రయాణిస్తాను మరియు నెలకు ₹8,000 పెట్రోల్‌పై ఖర్చు చేస్తాను. ఉత్తమ ఫ్యూయల్ కార్డులను సూచించండి.',
  },
  {
    id: 'no-income-prepaid',
    labelEn: 'No Regular Income · Prepaid',
    labelTe: 'స్థిర ఆదాయం లేదు · ప్రీపెయిడ్',
    promptEn:
      'I do not have a regular monthly income or salary slips right now. What prepaid or accessible card options fit me?',
    promptTe:
      'నాకు ప్రస్తుతం స్థిరమైన నెలవారీ ఆదాయం లేదా జీతం స్లిప్పులు లేవు. నాకు సరిపోయే ప్రీపెయిడ్ కార్డులు ఏవి?',
  },
];

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    brand: 'SmartCard AI',
    nav: {
      home: 'Home',
      advisor: 'AI Card Advisor',
      recommendations: 'Explore Cards',
      compare: 'Compare Cards',
      eligibility: 'Eligibility Checker',
      calculator: 'Savings Calculator',
      favourites: 'Favourites',
      about: 'About',
    },
    topBar: {
      home: 'Home',
      recommendations: 'Cards',
      compare: 'Compare',
      calculators: 'Tools',
      primaryCta: 'AI Card Advisor',
    },
    languageLabel: 'Language',
    demoNoticeBanner:
      'Transparency Notice: Card fees, reward caps, and eligibility terms are verified from official Indian bank product pages. Always confirm final terms with the issuing bank before applying.',
    privacyGuardNotice:
      'Privacy Guarantee: Never enter card numbers, CVV, PIN, OTP, or full PAN numbers.',
    home: {
      kicker: 'Transparent Indian Payment Card Decision Engine',
      headline: 'Choose the right Indian payment card using real fee math, not guesswork.',
      subheadline:
        'Describe your occupation, income, daily commute, and spending in English or Telugu. SmartCard AI ranks the top three matching cards across seven categories with full limitations and transparent savings calculations.',
      primaryAction: 'Launch AI Card Advisor',
      secondaryAction: 'Browse All 7 Categories',
      categoriesTitle: 'Seven Supported Payment Card Categories',
      categoriesSubtitle:
        'Every financial need calls for a different instrument. Explore debit, credit, prepaid, transit NCMC, forex, fuel, and FD-backed secured credit cards.',
      workflowTitle: 'How the Decision Engine Works',
      scenariosTitle: 'Try Verified Scenario Walkthroughs',
      scenariosSubtitle:
        'Click any Indian consumer scenario below to test the AI advisor directly with pre-filled requirements.',
    },
    advisor: {
      title: 'AI Card Advisor',
      subtitle:
        'Explain your occupation, monthly income, commute, and shopping habits in plain English or Telugu—by typing or speaking.',
      inputPlaceholder:
        'e.g., I earn ₹30,000/month, travel by bus daily, and shop online occasionally...',
      sendButton: 'Analyze & Recommend',
      voiceStart: 'Speak',
      voiceStop: 'Stop Mic',
      voiceUnsupported: 'Voice input unavailable in this browser — use text input below.',
      askAlternative: 'Request Alternative Options',
      resetChat: 'Clear Conversation',
      clearConfirmTitle: 'Clear this conversation?',
      clearConfirmBody:
        'This resets your current chat messages and detected profile. Your favourite cards and other saved data will not be deleted.',
      clearConfirmAction: 'Yes, Clear Conversation',
      clearCancelAction: 'Cancel',
      profileEditorTitle: 'Detected Requirements (Editable)',
      updateProfileButton: 'Update Best Match',
      occupationLabel: 'Occupation / Role',
      employmentLabel: 'Employment Type',
      incomeLabel: 'Monthly Income (₹)',
      travelPatternLabel: 'Travel & Commute',
      applyChanges: 'Re-run with Edited Profile',
      followUpsTitle: 'Follow-Up Questions to Refine Advice',
      rankedTitle: 'Best Match for You',
      reasonsLabel: 'Why This Card Fits',
      limitationsLabel: 'Limitations & Caveats',
      unsuitableLabel: 'Unsuitable Conditions',
      quickScenariosLabel: 'Test Scenarios',
      fallbackBadge: 'Rule-Based Fallback Engine',
      aiBadge: 'Gemini AI Decision Engine',
    },
    recommendations: {
      title: 'Explore Cards',
      subtitle:
        'Discover and filter verified Indian bank cards across all 7 payment card categories. Every fee, reward cap, exclusion, and official issuer page is published transparently.',
      allCategories: 'All 7 Categories',
      searchPlaceholder: 'Search by card name, bank, or benefit...',
      addToCompare: 'Compare',
      addedToCompare: 'In Compare',
      saveFavourite: 'Save',
      savedFavourite: 'Saved',
      checkEligibility: 'Eligibility',
      calculateSavings: 'Savings Math',
      joiningFee: 'Joining Fee',
      annualFee: 'Annual Fee',
      minIncome: 'Min Income',
      lastVerified: 'Last Verified',
      officialSource: 'Official Issuer Info',
      noResults: 'No verified cards match your current search or filter.',
    },
    compare: {
      title: 'Side-by-Side Card Comparison',
      subtitle: 'Select up to three cards to compare fees, reward caps, travel terms, eligibility, advantages, and disadvantages.',
      slotLabel: 'Card Slot',
      selectPlaceholder: 'Select a card to compare...',
      clearAll: 'Clear Selection',
      rows: {
        bankAndStatus: 'Issuer & Verification Status',
        category: 'Category & Network',
        joiningFee: 'Joining Fee',
        annualFee: 'Annual Fee',
        feeWaiver: 'Annual Fee Waiver Condition',
        cashbackRewards: 'Cashback & Reward Rules',
        travelBenefits: 'Travel & Forex Terms',
        eligibility: 'Eligibility Criteria',
        advantages: 'Advantages',
        disadvantages: 'Disadvantages & Limitations',
        unsuitableFor: 'Unsuitable For',
      },
    },
    eligibility: {
      title: 'Card Eligibility Estimator',
      subtitle:
        'Check how your occupation, monthly income, age, and Fixed Deposit capacity align with published card requirements.',
      disclaimer:
        'Estimate Notice: This is an automated eligibility estimate based on published card rules, not a bank approval or credit bureau inquiry.',
      occupation: 'Occupation Description',
      employmentType: 'Employment Type',
      monthlyIncome: 'Monthly Net Income (₹)',
      age: 'Age (Years)',
      hasFd: 'Willing to open a Fixed Deposit (for Secured Credit Cards)',
      fdAmount: 'Fixed Deposit Amount (₹)',
      checkButton: 'Evaluate Eligibility',
      likelyEligible: 'Likely Eligible',
      conditional: 'Conditional / Check Terms',
      notEligible: 'Not Eligible',
    },
    calculator: {
      title: 'Benefits & Savings Calculator',
      subtitle:
        'Enter your realistic monthly spend across categories to compute transparent annual rewards after monthly caps, exclusions, and annual fees.',
      disclaimer:
        'Calculation Disclaimer: Figures below are estimates derived from verified reward rates, monthly caps, and fee waiver thresholds. Actual savings depend on merchant category codes (MCC) and issuer terms.',
      selectCard: 'Choose Card to Calculate',
      monthlySpendHeading: 'Estimated Monthly Spending (₹)',
      categories: {
        onlineShopping: 'Online Shopping',
        transitCommute: 'Bus / Metro / Transit',
        fuel: 'Fuel (Petrol / Diesel / CNG)',
        diningGrocery: 'Dining & Groceries',
        internationalTravel: 'International & Travel',
        generalRetail: 'General Retail / Offline',
      },
      totalAnnualSpend: 'Total Annual Spend',
      grossAnnualRewards: 'Gross Annual Rewards',
      annualFeeApplied: 'Effective Annual Fee',
      feeWaivedNote: 'Fee waived via annual spend threshold',
      netEstimatedBenefit: 'Net Estimated Annual Benefit',
      exclusionsHeading: 'Published Exclusions',
      tableHeaders: {
        category: 'Spend Category',
        monthly: 'Monthly (₹)',
        annual: 'Annual (₹)',
        rate: 'Reward Rate',
        cap: 'Monthly Cap',
        estReward: 'Est. Annual Reward',
      },
    },
    favourites: {
      title: 'Saved Favourite Cards',
      subtitle: 'Cards you saved locally in this browser for quick comparison or savings evaluation.',
      emptyTitle: 'No Favourite Cards Saved Yet',
      emptyBody:
        'Save any card from the AI Card Advisor or Recommendations directory to keep a shortlist here.',
      exploreButton: 'Browse Cards',
      removeButton: 'Remove',
    },
    about: {
      title: 'About SmartCard AI',
      subtitle:
        'Built for transparent, non-promotional Indian payment card education and decision support.',
    },
  },
  te: {
    brand: 'SmartCard AI',
    nav: {
      home: 'హోమ్',
      advisor: 'AI కార్డ్ సలహాదారు',
      recommendations: 'కార్డులు చూడండి',
      compare: 'కార్డుల పోలిక',
      eligibility: 'అర్హత తనిఖీ',
      calculator: 'ఆదా లెక్కింపు',
      favourites: 'ఇష్టమైనవి',
      about: 'మా గురించి',
    },
    topBar: {
      home: 'హోమ్',
      recommendations: 'కార్డులు',
      compare: 'పోలిక',
      calculators: 'టూల్స్',
      primaryCta: 'AI కార్డ్ సలహాదారు',
    },
    languageLabel: 'భాష',
    demoNoticeBanner:
      'పారదర్శక గమనిక: కార్డ్ ఫీజులు, రివార్డ్ క్యాప్‌లు మరియు అర్హత వివరాలు అధికారిక భారతీయ బ్యాంకు పేజీల నుండి ధృవీకరించబడ్డాయి. దరఖాస్తు చేసే ముందు జారీ చేసే బ్యాంకు నిబంధనలను తప్పకుండా నిర్ధారించుకోండి.',
    privacyGuardNotice:
      'గోప్యతా రక్షణ: కార్డ్ నంబర్లు, CVV, PIN, OTP లేదా పూర్తి PAN నంబర్లను ఎప్పుడూ నమోదు చేయవద్దు.',
    home: {
      kicker: 'పారదర్శక భారతీయ పేమెంట్ కార్డ్ నిర్ణయ ఇంజిన్',
      headline: 'అంచనాలతో కాదు, ఖచ్చితమైన ఫీజు మరియు రివార్డు గణితంతో సరైన కార్డ్ ఎంచుకోండి.',
      subheadline:
        'మీ ఉద్యోగం, నెలవారీ ఆదాయం, ప్రయాణ విధానం మరియు ఖర్చులను తెలుగు లేదా ఇంగ్లీషులో వివరించండి. 7 విభాగాల్లో టాప్ 3 కార్డులను పరిమితులతో సహా పొందండి.',
      primaryAction: 'AI కార్డ్ సలహాదారుని ప్రారంభించండి',
      secondaryAction: '7 కార్డ్ విభాగాలు చూడండి',
      categoriesTitle: 'ఏడు పేమెంట్ కార్డ్ విభాగాలు',
      categoriesSubtitle:
        'ప్రతి ఆర్థిక అవసరానికి వేర్వేరు కార్డ్ రకం సరిపోతుంది. డెబిట్, క్రెడిట్, ప్రీపెయిడ్, NCMC ట్రాన్సిట్, ఫారెక్స్, ఫ్యూయల్ మరియు సెక్యూర్డ్ క్రెడిట్ కార్డులను తెలుసుకోండి.',
      workflowTitle: 'నిర్ణయ ఇంజిన్ ఎలా పనిచేస్తుంది',
      scenariosTitle: 'పరీక్షించిన వినియోగదారు ఉదాహరణలు',
      scenariosSubtitle: 'AI సలహాదారుని తక్షణమే పరీక్షించడానికి క్రింది ఏదైనా ఉదాహరణపై క్లిక్ చేయండి.',
    },
    advisor: {
      title: 'AI కార్డ్ సలహాదారు',
      subtitle:
        'మీ వృత్తి, ఆదాయం, ప్రయాణాలు మరియు షాపింగ్ అలవాట్లను తెలుగు లేదా ఇంగ్లీషులో టైప్ చేసి లేదా మైక్ ద్వారా చెప్పండి.',
      inputPlaceholder:
        'ఉదా: నేను నెలకు ₹30,000 సంపాదించే ఉద్యోగిని, రోజూ బస్సులో వెళ్తాను, అప్పుడప్పుడు ఆన్‌లైన్ షాపింగ్ చేస్తాను...',
      sendButton: 'విశ్లేషించి సూచించు',
      voiceStart: 'మాట్లాడండి',
      voiceStop: 'ఆపండి',
      voiceUnsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ లేదు — దయచేసి టెక్స్ట్ బాక్స్ ఉపయోగించండి.',
      askAlternative: 'వేరే ప్రత్యామ్నాయ కార్డులు చూపించు',
      resetChat: 'సంభాషణ క్లియర్ చేయి',
      clearConfirmTitle: 'ఈ సంభాషణను క్లియర్ చేయాలా?',
      clearConfirmBody:
        'ఇది ప్రస్తుత చాట్ సందేశాలు మరియు గుర్తించిన ప్రొఫైల్ వివరాలను మాత్రమే రీసెట్ చేస్తుంది. మీ ఇష్టమైన కార్డులు మరియు ఇతర సేవ్ చేసిన డేటా తొలగించబడదు.',
      clearConfirmAction: 'అవును, క్లియర్ చేయి',
      clearCancelAction: 'రద్దు చేయి',
      profileEditorTitle: 'గుర్తించిన వివరాలు (సవరించవచ్చు)',
      updateProfileButton: 'సిఫార్సును నవీకరించండి',
      occupationLabel: 'వృత్తి / ఉద్యోగం',
      employmentLabel: 'ఉపాధి రకం',
      incomeLabel: 'నెలవారీ ఆదాయం (₹)',
      travelPatternLabel: 'ప్రయాణ విధానం',
      applyChanges: 'సవరించిన వివరాలతో మళ్ళీ చూడు',
      followUpsTitle: 'మరింత ఖచ్చితమైన సలహా కోసం తదుపరి ప్రశ్నలు',
      rankedTitle: 'మీకు అత్యుత్తమ సరిపోలిక',
      reasonsLabel: 'ఈ కార్డ్ ఎందుకు సరిపోతుంది',
      limitationsLabel: 'పరిమితులు & జాగ్రత్తలు',
      unsuitableLabel: 'ఎవరికి సరిపడదు',
      quickScenariosLabel: 'త్వరిత పరీక్ష ఉదాహరణలు',
      fallbackBadge: 'రూల్-బేస్డ్ ఫాల్‌బ్యాక్ ఇంజిన్',
      aiBadge: 'జెమిని AI నిర్ణయ ఇంజిన్',
    },
    recommendations: {
      title: 'కార్డులు చూడండి & డైరెక్టరీ',
      subtitle:
        '7 విభాగాల్లో ధృవీకరించిన నిజమైన భారతీయ బ్యాంక్ కార్డులను ఫిల్టర్ చేసి ప్రతి కార్డ్ ఫీజు, క్యాప్, మినహాయింపులు మరియు అధికారిక బ్యాంకు వివరాలను చూడండి.',
      allCategories: 'అన్ని 7 విభాగాలు',
      searchPlaceholder: 'కార్డ్ పేరు, బ్యాంకు లేదా ప్రయోజనం ద్వారా వెతకండి...',
      addToCompare: 'పోల్చు',
      addedToCompare: 'పోలికలో ఉంది',
      saveFavourite: 'సేవ్',
      savedFavourite: 'సేవ్ అయింది',
      checkEligibility: 'అర్హత',
      calculateSavings: 'ఆదా గణితం',
      joiningFee: 'జాయినింగ్ ఫీజు',
      annualFee: 'వార్షిక ఫీజు',
      minIncome: 'కనీస ఆదాయం',
      lastVerified: 'చివరి తనిఖీ',
      officialSource: 'అధికారిక బ్యాంకు పేజీ',
      noResults: 'మీ శోధనకు సరిపోయే ధృవీకరించిన కార్డులు లేవు.',
    },
    compare: {
      title: 'కార్డుల పక్కపక్కనే పోలిక',
      subtitle: 'గరిష్టంగా 3 కార్డులను ఎంచుకుని ఫీజులు, రివార్డులు, ప్రయాణ ప్రయోజనాలు మరియు పరిమితులను పోల్చండి.',
      slotLabel: 'కార్డ్ స్థానం',
      selectPlaceholder: 'పోల్చడానికి కార్డ్ ఎంచుకోండి...',
      clearAll: 'అన్నీ తొలగించు',
      rows: {
        bankAndStatus: 'బ్యాంకు & ధృవీకరణ స్థితి',
        category: 'విభాగం & నెట్‌వర్క్',
        joiningFee: 'జాయినింగ్ ఫీజు',
        annualFee: 'వార్షిక ఫీజు',
        feeWaiver: 'వార్షిక ఫీజు మాఫీ నిబంధన',
        cashbackRewards: 'క్యాష్‌బ్యాక్ & రివార్డ్ నియమాలు',
        travelBenefits: 'ప్రయాణ & ఫారెక్స్ నిబంధనలు',
        eligibility: 'అర్హత ప్రమాణాలు',
        advantages: 'ప్రయోజనాలు',
        disadvantages: 'లోపాలు & పరిమితులు',
        unsuitableFor: 'సరిపడని పరిస్థితులు',
      },
    },
    eligibility: {
      title: 'కార్డ్ అర్హత అంచనా సాధనం',
      subtitle: 'మీ వృత్తి, ఆదాయం, వయస్సు మరియు FD సామర్థ్యం ఆధారంగా కార్డ్ అర్హతను అంచనా వేయండి.',
      disclaimer:
        'అంచనా గమనిక: ఇది ప్రచురించిన నిబంధనల ఆధారంగా అంచనా మాత్రమే, బ్యాంకు ఆమోదం లేదా క్రెడిట్ తనిఖీ కాదు.',
      occupation: 'వృత్తి వివరం',
      employmentType: 'ఉపాధి రకం',
      monthlyIncome: 'నెలవారీ నికర ఆదాయం (₹)',
      age: 'వయస్సు (సంవత్సరాలు)',
      hasFd: 'సెక్యూర్డ్ క్రెడిట్ కార్డ్ కోసం ఫిక్స్‌డ్ డిపాజిట్ (FD) చేయగలరు',
      fdAmount: 'FD మొత్తం (₹)',
      checkButton: 'అర్హతను తనిఖీ చేయి',
      likelyEligible: 'అర్హత ఉండే అవకాశం ఉంది',
      conditional: 'షరతులతో కూడిన అర్హత',
      notEligible: 'ప్రస్తుతం అర్హత లేదు',
    },
    calculator: {
      title: 'ప్రయోజనాలు & ఆదా కాలిక్యులేటర్',
      subtitle: 'మీ నెలవారీ ఖర్చులను నమోదు చేసి, క్యాప్‌లు మరియు వార్షిక ఫీజు తర్వాత నికర వార్షిక ఆదాను లెక్కించండి.',
      disclaimer:
        'లెక్కింపు గమనిక: ఇవి ధృవీకరించిన బ్యాంకు రివార్డు రేట్లు, క్యాప్‌లు మరియు ఫీజు మాఫీ నియమాల ఆధారంగా చేసిన అంచనాలు మాత్రమే. ఖచ్చితమైన ఆదా వ్యాపార వర్గ కోడ్‌లు (MCC) పై ఆధారపడి ఉంటుంది.',
      selectCard: 'లెక్కించడానికి కార్డ్ ఎంచుకోండి',
      monthlySpendHeading: 'అంచనా నెలవారీ ఖర్చులు (₹)',
      categories: {
        onlineShopping: 'ఆన్‌లైన్ షాపింగ్',
        transitCommute: 'బస్సు / మెట్రో / ప్రయాణాలు',
        fuel: 'ఇంధనం (పెట్రోల్ / డీజిల్)',
        diningGrocery: 'డైనింగ్ & గ్రోసరీస్',
        internationalTravel: 'అంతర్జాతీయ & ట్రావెల్',
        generalRetail: 'సాధారణ రిటైల్ ఖర్చులు',
      },
      totalAnnualSpend: 'మొత్తం వార్షిక ఖర్చు',
      grossAnnualRewards: 'స్థూల వార్షిక రివార్డులు',
      annualFeeApplied: 'వర్తించే వార్షిక ఫీజు',
      feeWaivedNote: 'వార్షిక ఖర్చు పరిమితితో ఫీజు మాఫీ అయింది',
      netEstimatedBenefit: 'నికర అంచనా వార్షిక ప్రయోజనం',
      exclusionsHeading: 'మినహాయింపులు',
      tableHeaders: {
        category: 'ఖర్చు విభాగం',
        monthly: 'నెలవారీ (₹)',
        annual: 'వార్షిక (₹)',
        rate: 'రివార్డు రేటు',
        cap: 'నెలవారీ క్యాప్',
        estReward: 'అంచనా వార్షిక రివార్డు',
      },
    },
    favourites: {
      title: 'సేవ్ చేసిన ఇష్టమైన కార్డులు',
      subtitle: 'త్వరిత పోలిక మరియు లెక్కింపు కోసం మీరు ఈ బ్రౌజర్‌లో సేవ్ చేసిన కార్డులు.',
      emptyTitle: 'ఇంకా ఏ కార్డులు సేవ్ చేయలేదు',
      emptyBody: 'AI కార్డ్ సలహాదారు లేదా సిఫార్సుల పేజీ నుండి మీకు నచ్చిన కార్డులను సేవ్ చేయండి.',
      exploreButton: 'కార్డులు చూడండి',
      removeButton: 'తొలగించు',
    },
    about: {
      title: 'SmartCard AI గురించి',
      subtitle: 'పారదర్శక భారతీయ పేమెంట్ కార్డ్ సమాచారం మరియు నిర్ణయ సహాయం కోసం రూపొందించబడింది.',
    },
  },
};
