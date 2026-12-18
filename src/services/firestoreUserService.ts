import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdvisorTurnResponse,
  CardCategory,
  CardRecommendationItem,
  ChatMessage,
  ConversationSummaryRecord,
  EmploymentType,
  GuestMigrationSummary,
  LanguageCode,
  PersistedAdvisorState,
  SavedRecommendationRecord,
  UserFinancialProfile,
  UserProfileRecord,
} from '../types/card';
import { sanitizeSensitiveInputs } from '../utils/privacyGuard';

const VALID_EMPLOYMENT_TYPES: EmploymentType[] = [
  'Salaried',
  'Self-Employed',
  'Student',
  'No Regular Income',
  'Retired',
];

export function generateSafeFirestoreId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
  return `${cleanPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`.slice(0, 128);
}

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value) {
    try {
      return (value as { toMillis: () => number }).toMillis();
    } catch {
      return Date.now();
    }
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return Date.now();
}

function normalizeEmploymentType(val: unknown): EmploymentType {
  if (typeof val === 'string' && VALID_EMPLOYMENT_TYPES.includes(val as EmploymentType)) {
    return val as EmploymentType;
  }
  return 'Salaried';
}

export function normalizeProfileForFirestore(
  profile: UserFinancialProfile | null | undefined
): UserFinancialProfile | null {
  if (!profile) return null;
  const occupation = sanitizeSensitiveInputs(String(profile.occupation || '')).sanitizedText
    .trim()
    .slice(0, 120);
  const travelPattern = sanitizeSensitiveInputs(String(profile.travelPattern || '')).sanitizedText
    .trim()
    .slice(0, 160);
  const primaryNeeds = Array.isArray(profile.primaryNeeds)
    ? profile.primaryNeeds
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 10)
        .map((s) => sanitizeSensitiveInputs(s).sanitizedText.trim().slice(0, 80))
    : [];
  const rawIncome = Number(profile.monthlyIncome ?? 0);
  const monthlyIncome = Number.isFinite(rawIncome)
    ? Math.max(0, Math.min(100000000, Math.round(rawIncome)))
    : 0;

  return {
    occupation,
    employmentType: normalizeEmploymentType(profile.employmentType),
    monthlyIncome,
    primaryNeeds,
    travelPattern,
    onlineShoppingFocus: Boolean(profile.onlineShoppingFocus),
    fuelFocus: Boolean(profile.fuelFocus),
    transitFocus: Boolean(profile.transitFocus),
    internationalFocus: Boolean(profile.internationalFocus),
    lowFeePreference: Boolean(profile.lowFeePreference),
    noIncomeOrPrepaidNeeded: Boolean(profile.noIncomeOrPrepaidNeeded),
    fdBackedOpen: Boolean(profile.fdBackedOpen),
  };
}

function normalizeResponseMetaForFirestore(
  role: 'user' | 'assistant',
  meta?: AdvisorTurnResponse
) {
  if (role === 'user' || !meta) return null;

  const validTypes = ['recommendations', 'clarification', 'card_qa', 'alternatives'] as const;
  const responseType = validTypes.includes(meta.responseType)
    ? meta.responseType
    : 'recommendations';

  const recommendations = Array.isArray(meta.recommendations)
    ? meta.recommendations.slice(0, 3).map((rec) => ({
        rank: rec.rank === 1 || rec.rank === 2 || rec.rank === 3 ? rec.rank : 1,
        cardId: String(rec.cardId || '').slice(0, 128),
        cardName: String(rec.cardName || '').slice(0, 160),
        bankName: String(rec.bankName || '').slice(0, 120),
        category: String(rec.category || 'Credit Cards').slice(0, 60),
        suitabilityScore: Math.max(0, Math.min(100, Number(rec.suitabilityScore) || 0)),
        matchSummary: sanitizeSensitiveInputs(String(rec.matchSummary || '')).sanitizedText.slice(0, 600),
        reasons: Array.isArray(rec.reasons)
          ? rec.reasons.filter((r): r is string => typeof r === 'string').slice(0, 5).map((r) => r.slice(0, 240))
          : [],
        limitations: Array.isArray(rec.limitations)
          ? rec.limitations.filter((l): l is string => typeof l === 'string').slice(0, 5).map((l) => l.slice(0, 240))
          : [],
        unsuitableConditions: Array.isArray(rec.unsuitableConditions)
          ? rec.unsuitableConditions
              .filter((u): u is string => typeof u === 'string')
              .slice(0, 5)
              .map((u) => u.slice(0, 240))
          : [],
      }))
    : [];

  return {
    responseType,
    shouldShowRecommendations: Boolean(meta.shouldShowRecommendations),
    focusedCardId: String(meta.focusedCardId || '').slice(0, 128),
    language: (meta.language === 'te' ? 'te' : 'en') as LanguageCode,
    engineMode:
      meta.engineMode === 'gemini-ai'
        ? ('gemini-ai' as const)
        : ('rule-based-fallback' as const),
    primaryNeeds: Array.isArray(meta.primaryNeeds)
      ? meta.primaryNeeds
          .filter((s): s is string => typeof s === 'string')
          .slice(0, 10)
          .map((s) => s.slice(0, 80))
      : [],
    selectedCategories: Array.isArray(meta.selectedCategories)
      ? meta.selectedCategories
          .filter((s): s is CardCategory => typeof s === 'string')
          .slice(0, 7)
      : [],
    followUpQuestions: Array.isArray(meta.followUpQuestions)
      ? meta.followUpQuestions
          .filter((s): s is string => typeof s === 'string')
          .slice(0, 5)
          .map((s) => s.slice(0, 220))
      : [],
    recommendations,
    privacyNotice: String(meta.privacyNotice || '').slice(0, 300),
  };
}

export function buildConversationTitle(
  messages: ChatMessage[],
  language: LanguageCode
): string {
  const firstUserMsg = messages.find((m) => m.role === 'user');
  if (!firstUserMsg) {
    return language === 'te' ? 'కొత్త AI కార్డ్ చాట్' : 'New AI Card Consultation';
  }
  const clean = sanitizeSensitiveInputs(firstUserMsg.content)
    .sanitizedText.replace(/\s+/g, ' ')
    .trim();
  if (!clean) {
    return language === 'te' ? 'కొత్త AI కార్డ్ చాట్' : 'New AI Card Consultation';
  }
  return clean.length > 68 ? `${clean.slice(0, 65)}...` : clean;
}

export async function ensureUserProfile(
  user: User,
  defaults?: {
    fullName?: string;
    preferredLanguage?: LanguageCode;
  }
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || user.uid),
        fullName: String(data.fullName || user.displayName || 'SmartCard User'),
        email: String(data.email || user.email || ''),
        occupation: String(data.occupation || ''),
        employmentType: normalizeEmploymentType(data.employmentType),
        monthlyIncome: Number(data.monthlyIncome ?? 0),
        preferredLanguage: data.preferredLanguage === 'te' ? 'te' : 'en',
        createdAtMs: toEpochMs(data.createdAt),
        updatedAtMs: toEpochMs(data.updatedAt),
      };
    }

    const email = (user.email || '').trim().slice(0, 254);
    const fallbackName = email.includes('@') ? email.split('@')[0] : 'SmartCard User';
    const fullName = (defaults?.fullName || user.displayName || fallbackName)
      .trim()
      .slice(0, 100) || 'SmartCard User';
    const preferredLanguage: LanguageCode = defaults?.preferredLanguage === 'te' ? 'te' : 'en';

    await setDoc(ref, {
      uid: user.uid,
      fullName,
      email,
      occupation: '',
      employmentType: 'Salaried',
      monthlyIncome: 0,
      preferredLanguage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      uid: user.uid,
      fullName,
      email,
      occupation: '',
      employmentType: 'Salaried',
      monthlyIncome: 0,
      preferredLanguage,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      fullName: String(data.fullName || 'SmartCard User'),
      email: String(data.email || ''),
      occupation: String(data.occupation || ''),
      employmentType: normalizeEmploymentType(data.employmentType),
      monthlyIncome: Number(data.monthlyIncome ?? 0),
      preferredLanguage: data.preferredLanguage === 'te' ? 'te' : 'en',
      createdAtMs: toEpochMs(data.createdAt),
      updatedAtMs: toEpochMs(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  updates: {
    fullName: string;
    occupation: string;
    employmentType: EmploymentType;
    monthlyIncome: number;
    preferredLanguage: LanguageCode;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanFullName = updates.fullName.trim().slice(0, 100) || 'SmartCard User';
    const cleanOccupation = sanitizeSensitiveInputs(updates.occupation).sanitizedText
      .trim()
      .slice(0, 120);
    const cleanIncome = Math.max(0, Math.min(100000000, Math.round(Number(updates.monthlyIncome) || 0)));

    await updateDoc(doc(db, 'users', uid), {
      fullName: cleanFullName,
      occupation: cleanOccupation,
      employmentType: normalizeEmploymentType(updates.employmentType),
      monthlyIncome: cleanIncome,
      preferredLanguage: updates.preferredLanguage === 'te' ? 'te' : 'en',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPreferredLanguage(
  uid: string,
  preferredLanguage: LanguageCode
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return;
    }
    await updateDoc(ref, {
      preferredLanguage: preferredLanguage === 'te' ? 'te' : 'en',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserConversations(uid: string): Promise<ConversationSummaryRecord[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations'),
      where('userId', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    const items: ConversationSummaryRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        title: String(data.title || 'AI Consultation'),
        language: data.language === 'te' ? 'te' : 'en',
        messageCount: Number(data.messageCount ?? 0),
        lastMessagePreview: String(data.lastMessagePreview || ''),
        extractedProfile: (data.extractedProfile as UserFinancialProfile | null) ?? null,
        createdAtMs: toEpochMs(data.createdAt),
        updatedAtMs: toEpochMs(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadConversationMessages(
  uid: string,
  conversationId: string,
  fallbackProfile: UserFinancialProfile | null
): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('userId', '==', uid),
      where('conversationId', '==', conversationId),
      limit(150)
    );
    const snap = await getDocs(q);

    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        sequence: Number(data.sequence ?? 0),
        createdAtMs: toEpochMs(data.createdAt),
        message: {
          id: String(data.id || d.id),
          role: data.role === 'assistant' ? ('assistant' as const) : ('user' as const),
          content: String(data.content || ''),
          timestamp: String(data.timestampLabel || ''),
          responseMeta:
            data.role === 'assistant' && data.responseMeta && typeof data.responseMeta === 'object'
              ? ({
                  ...(data.responseMeta as Omit<AdvisorTurnResponse, 'reply' | 'extractedProfile'>),
                  reply: String(data.content || ''),
                  extractedProfile: fallbackProfile || {
                    occupation: '',
                    employmentType: 'Salaried',
                    monthlyIncome: 0,
                    primaryNeeds: [],
                    travelPattern: '',
                    onlineShoppingFocus: false,
                    fuelFocus: false,
                    transitFocus: false,
                    internationalFocus: false,
                    lowFeePreference: false,
                    noIncomeOrPrepaidNeeded: false,
                  },
                } as AdvisorTurnResponse)
              : undefined,
        },
      };
    });

    rows.sort((a, b) =>
      a.sequence !== b.sequence ? a.sequence - b.sequence : a.createdAtMs - b.createdAtMs
    );

    return rows.map((r) => r.message);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversationWithMessages(
  uid: string,
  params: {
    title: string;
    language: LanguageCode;
    messages: ChatMessage[];
    extractedProfile: UserFinancialProfile | null;
  }
): Promise<string> {
  const conversationId = generateSafeFirestoreId('conv');
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const batch = writeBatch(db);
    const sanitizedMessages = params.messages.map((m) => ({
      ...m,
      id: m.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || generateSafeFirestoreId('msg'),
      content:
        sanitizeSensitiveInputs(m.content).sanitizedText.trim().slice(0, 12000) || '[Message]',
    }));

    const lastMsg = sanitizedMessages[sanitizedMessages.length - 1];
    const lastMessagePreview = lastMsg
      ? lastMsg.content.replace(/\s+/g, ' ').slice(0, 240)
      : '';

    batch.set(doc(db, 'users', uid, 'conversations', conversationId), {
      id: conversationId,
      userId: uid,
      title: sanitizeSensitiveInputs(params.title).sanitizedText.trim().slice(0, 120) || 'AI Consultation',
      language: params.language === 'te' ? 'te' : 'en',
      messageCount: sanitizedMessages.length,
      lastMessagePreview,
      extractedProfile: normalizeProfileForFirestore(params.extractedProfile),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    sanitizedMessages.slice(0, 100).forEach((m, index) => {
      batch.set(
        doc(db, 'users', uid, 'conversations', conversationId, 'messages', m.id),
        {
          id: m.id,
          userId: uid,
          conversationId,
          role: m.role,
          content: m.content,
          timestampLabel: (m.timestamp || 'Just now').slice(0, 40),
          sequence: index,
          responseMeta: normalizeResponseMetaForFirestore(m.role, m.responseMeta),
          createdAt: serverTimestamp(),
        }
      );
    });

    await batch.commit();
    return conversationId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function appendMessagesToConversation(
  uid: string,
  conversationId: string,
  params: {
    language: LanguageCode;
    totalMessageCount: number;
    startingSequence: number;
    newMessages: ChatMessage[];
    extractedProfile: UserFinancialProfile | null;
  }
): Promise<void> {
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const batch = writeBatch(db);
    const sanitizedMessages = params.newMessages.map((m) => ({
      ...m,
      id: m.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || generateSafeFirestoreId('msg'),
      content:
        sanitizeSensitiveInputs(m.content).sanitizedText.trim().slice(0, 12000) || '[Message]',
    }));

    const lastMsg = sanitizedMessages[sanitizedMessages.length - 1];
    const lastMessagePreview = lastMsg
      ? lastMsg.content.replace(/\s+/g, ' ').slice(0, 240)
      : '';

    sanitizedMessages.forEach((m, idx) => {
      batch.set(
        doc(db, 'users', uid, 'conversations', conversationId, 'messages', m.id),
        {
          id: m.id,
          userId: uid,
          conversationId,
          role: m.role,
          content: m.content,
          timestampLabel: (m.timestamp || 'Just now').slice(0, 40),
          sequence: params.startingSequence + idx,
          responseMeta: normalizeResponseMetaForFirestore(m.role, m.responseMeta),
          createdAt: serverTimestamp(),
        }
      );
    });

    batch.update(doc(db, 'users', uid, 'conversations', conversationId), {
      language: params.language === 'te' ? 'te' : 'en',
      messageCount: Math.min(2000, params.totalMessageCount),
      lastMessagePreview,
      extractedProfile: normalizeProfileForFirestore(params.extractedProfile),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }
}

export async function renameUserConversation(
  uid: string,
  conversationId: string,
  newTitle: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const cleanTitle = sanitizeSensitiveInputs(newTitle).sanitizedText.trim().slice(0, 120);
    if (!cleanTitle) return;
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      title: cleanTitle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserConversation(
  uid: string,
  conversationId: string
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('userId', '==', uid),
      where('conversationId', '==', conversationId),
      limit(200)
    );
    const msgSnap = await getDocs(msgQuery);
    const batch = writeBatch(db);
    msgSnap.docs.forEach((d) => {
      batch.delete(d.ref);
    });
    batch.delete(doc(db, 'users', uid, 'conversations', conversationId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserFavourites(uid: string): Promise<string[]> {
  const path = `users/${uid}/favourites`;
  try {
    const q = query(
      collection(db, 'users', uid, 'favourites'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setUserFavourite(
  uid: string,
  cardId: string,
  shouldFavourite: boolean
): Promise<void> {
  const cleanCardId = cardId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${uid}/favourites/${cleanCardId}`;
  try {
    const ref = doc(db, 'users', uid, 'favourites', cleanCardId);
    if (shouldFavourite) {
      await setDoc(ref, {
        cardId: cleanCardId,
        userId: uid,
        savedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      shouldFavourite ? OperationType.CREATE : OperationType.DELETE,
      path
    );
  }
}

export async function listSavedRecommendations(
  uid: string
): Promise<SavedRecommendationRecord[]> {
  const path = `users/${uid}/savedRecommendations`;
  try {
    const q = query(
      collection(db, 'users', uid, 'savedRecommendations'),
      where('userId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: SavedRecommendationRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        cardId: String(data.cardId || ''),
        cardName: String(data.cardName || ''),
        bankName: String(data.bankName || ''),
        category: String(data.category || 'Credit Cards') as CardCategory,
        suitabilityScore: Number(data.suitabilityScore ?? 0),
        matchSummary: String(data.matchSummary || ''),
        reasons: Array.isArray(data.reasons) ? data.reasons.map(String) : [],
        conversationId: String(data.conversationId || ''),
        savedAtMs: toEpochMs(data.savedAt),
      };
    });
    return items.sort((a, b) => b.savedAtMs - a.savedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveRecommendationSnapshot(
  uid: string,
  rec: CardRecommendationItem,
  conversationId: string
): Promise<SavedRecommendationRecord> {
  const recId = `${rec.cardId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80)}-${Date.now()}`;
  const path = `users/${uid}/savedRecommendations/${recId}`;
  try {
    const cleanReasons = Array.isArray(rec.reasons)
      ? rec.reasons.filter((r): r is string => typeof r === 'string').slice(0, 5).map((r) => r.slice(0, 240))
      : [];
    const cleanMatchSummary = sanitizeSensitiveInputs(String(rec.matchSummary || '')).sanitizedText.slice(0, 600);
    const cleanScore = Math.max(0, Math.min(100, Number(rec.suitabilityScore) || 0));
    const cleanConvId = conversationId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);

    await setDoc(doc(db, 'users', uid, 'savedRecommendations', recId), {
      id: recId,
      userId: uid,
      cardId: rec.cardId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
      cardName: rec.cardName.slice(0, 160),
      bankName: rec.bankName.slice(0, 120),
      category: rec.category.slice(0, 60),
      suitabilityScore: cleanScore,
      matchSummary: cleanMatchSummary,
      reasons: cleanReasons,
      conversationId: cleanConvId,
      savedAt: serverTimestamp(),
    });

    return {
      id: recId,
      userId: uid,
      cardId: rec.cardId,
      cardName: rec.cardName,
      bankName: rec.bankName,
      category: rec.category,
      suitabilityScore: cleanScore,
      matchSummary: cleanMatchSummary,
      reasons: cleanReasons,
      conversationId: cleanConvId,
      savedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedRecommendation(uid: string, recId: string): Promise<void> {
  const path = `users/${uid}/savedRecommendations/${recId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedRecommendations', recId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function migrateGuestDataToAccount(
  uid: string,
  guestAdvisorState: PersistedAdvisorState,
  guestFavourites: string[],
  language: LanguageCode
): Promise<GuestMigrationSummary> {
  let migratedMessagesCount = 0;
  let migratedFavouritesCount = 0;
  let newConversationId: string | null = null;

  if (guestFavourites.length > 0) {
    const existingFavs = await listUserFavourites(uid);
    const existingSet = new Set(existingFavs);
    const toAdd = Array.from(new Set(guestFavourites)).filter((id) => !existingSet.has(id));
    if (toAdd.length > 0) {
      const path = `users/${uid}/favourites`;
      try {
        const batch = writeBatch(db);
        toAdd.slice(0, 50).forEach((rawId) => {
          const cleanId = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
          if (cleanId) {
            batch.set(doc(db, 'users', uid, 'favourites', cleanId), {
              cardId: cleanId,
              userId: uid,
              savedAt: serverTimestamp(),
            });
            migratedFavouritesCount += 1;
          }
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    }
  }

  if (guestAdvisorState.messages.length > 0) {
    const title = buildConversationTitle(guestAdvisorState.messages, language);
    newConversationId = await createConversationWithMessages(uid, {
      title,
      language,
      messages: guestAdvisorState.messages,
      extractedProfile: guestAdvisorState.editableProfile,
    });
    migratedMessagesCount = guestAdvisorState.messages.length;
  }

  return {
    migratedMessagesCount,
    migratedFavouritesCount,
    newConversationId,
  };
}
