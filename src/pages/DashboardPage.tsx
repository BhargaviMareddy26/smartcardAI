import React, { useEffect, useState } from 'react';
import {
  BookmarkCheck,
  Calculator,
  Check,
  Edit3,
  ExternalLink,
  Heart,
  KeyRound,
  LogOut,
  MessageSquareText,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { CardDetailsModal } from '../components/CardDetailsModal';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { formatFirebaseAuthError, useAuth } from '../context/AuthContext';
import {
  CardRecord,
  ConversationSummaryRecord,
  EmploymentType,
  LanguageCode,
  PageId,
  SavedRecommendationRecord,
} from '../types/card';
import { formatINR } from '../utils/cardCalculations';

type DashboardTab =
  | 'overview'
  | 'conversations'
  | 'favourites'
  | 'saved_recommendations'
  | 'profile'
  | 'settings';

interface DashboardPageProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  conversations: ConversationSummaryRecord[];
  favourites: string[];
  savedRecommendations: SavedRecommendationRecord[];
  compareIds: string[];
  onToggleFavourite: (cardId: string) => void;
  onToggleCompare: (cardId: string) => void;
  onOpenCalculator: (cardId: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onStartNewConversation: () => void;
  onRenameConversation: (conversationId: string, newTitle: string) => Promise<void>;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  onRemoveSavedRecommendation: (recId: string) => Promise<void>;
  onAskAiAboutCard: (card: CardRecord) => void;
  onNavigate: (page: PageId) => void;
  onLogout: () => Promise<void>;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  language,
  onLanguageChange,
  conversations,
  favourites,
  savedRecommendations,
  compareIds,
  onToggleFavourite,
  onToggleCompare,
  onOpenCalculator,
  onOpenConversation,
  onStartNewConversation,
  onRenameConversation,
  onDeleteConversation,
  onRemoveSavedRecommendation,
  onAskAiAboutCard,
  onNavigate,
  onLogout,
}) => {
  const isTe = language === 'te';
  const {
    firebaseUser,
    userProfile,
    isEmailPasswordProvider,
    saveProfileDetails,
    changePassword,
    sendResetEmail,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [modalCard, setModalCard] = useState<CardRecord | null>(null);

  // Conversation inline rename/delete
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteConvId, setConfirmDeleteConvId] = useState<string | null>(null);

  // Profile form
  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [occupation, setOccupation] = useState(userProfile?.occupation || '');
  const [employmentType, setEmploymentType] = useState<EmploymentType>(
    userProfile?.employmentType || 'Salaried'
  );
  const [monthlyIncome, setMonthlyIncome] = useState<number>(userProfile?.monthlyIncome ?? 0);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  // Settings / Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [passwordUpdating, setPasswordUpdating] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName);
      setOccupation(userProfile.occupation);
      setEmploymentType(userProfile.employmentType);
      setMonthlyIncome(userProfile.monthlyIncome);
    }
  }, [userProfile]);

  const cardLookup = new Map<string, CardRecord>(CARDS_DATABASE.map((c) => [c.id, c]));
  const favouriteCards = CARDS_DATABASE.filter((c) => favourites.includes(c.id));
  const displayName =
    userProfile?.fullName || firebaseUser?.displayName || firebaseUser?.email || 'User';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);
    if (fullName.trim().length < 2) {
      setProfileStatus(isTe ? 'దయచేసి సరైన పేరు నమోదు చేయండి.' : 'Full name must be at least 2 characters.');
      return;
    }
    setProfileSaving(true);
    try {
      await saveProfileDetails({
        fullName: fullName.trim(),
        occupation: occupation.trim(),
        employmentType,
        monthlyIncome: Math.max(0, Number(monthlyIncome) || 0),
        preferredLanguage: language,
      });
      setProfileStatus(isTe ? 'ప్రొఫైల్ విజయవంతంగా సేవ్ చేయబడింది.' : 'Profile updated successfully.');
    } catch (err) {
      setProfileStatus(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMsg(null);
    if (!currentPassword) {
      setSettingsMsg({
        type: 'err',
        text: isTe ? 'ప్రస్తుత పాస్‌వర్డ్ నమోదు చేయండి.' : 'Please enter your current password.',
      });
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      setSettingsMsg({
        type: 'err',
        text: isTe
          ? 'కొత్త పాస్‌వర్డ్‌లో కనీసం 8 అక్షరాలు, పెద్ద అక్షరం, చిన్న అక్షరం మరియు సంఖ్య ఉండాలి.'
          : 'New password must be 8+ chars with uppercase, lowercase, and a number.',
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setSettingsMsg({
        type: 'err',
        text: isTe ? 'కొత్త పాస్‌వర్డ్లు సరిపోలడం లేదు.' : 'New passwords do not match.',
      });
      return;
    }

    setPasswordUpdating(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSettingsMsg({
        type: 'ok',
        text: isTe ? 'పాస్‌వర్డ్ విజయవంతంగా మార్చబడింది.' : 'Password updated successfully.',
      });
    } catch (err) {
      setSettingsMsg({ type: 'err', text: formatFirebaseAuthError(err, language) });
    } finally {
      setPasswordUpdating(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!firebaseUser?.email) return;
    setSettingsMsg(null);
    setPasswordUpdating(true);
    try {
      await sendResetEmail(firebaseUser.email);
      setSettingsMsg({
        type: 'ok',
        text: isTe
          ? `${firebaseUser.email} కు పాస్‌వర్డ్ రీసెట్ లింక్ పంపబడింది.`
          : `Password reset email sent to ${firebaseUser.email}.`,
      });
    } catch (err) {
      setSettingsMsg({ type: 'err', text: formatFirebaseAuthError(err, language) });
    } finally {
      setPasswordUpdating(false);
    }
  };

  const handleRenameSubmit = async (convId: string) => {
    if (!editingTitle.trim()) return;
    await onRenameConversation(convId, editingTitle.trim());
    setEditingConvId(null);
    setEditingTitle('');
  };

  const tabs: Array<{ id: DashboardTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: isTe ? 'సారాంశం' : 'Overview', icon: Sparkles },
    {
      id: 'conversations',
      label: isTe ? `నా సంభాషణలు (${conversations.length})` : `My Previous Conversations (${conversations.length})`,
      icon: MessageSquareText,
    },
    {
      id: 'favourites',
      label: isTe ? `ఇష్టమైన కార్డులు (${favouriteCards.length})` : `My Favourite Cards (${favouriteCards.length})`,
      icon: Heart,
    },
    {
      id: 'saved_recommendations',
      label: isTe
        ? `సేవ్ చేసిన సిఫార్సులు (${savedRecommendations.length})`
        : `My Saved Recommendations (${savedRecommendations.length})`,
      icon: BookmarkCheck,
    },
    { id: 'profile', label: isTe ? 'నా ప్రొఫైల్' : 'My Profile', icon: UserIcon },
    { id: 'settings', label: isTe ? 'ఖాతా సెట్టింగ్స్' : 'Account Settings', icon: Settings },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <ShieldCheck className="h-4 w-4" />
            <span>{isTe ? 'వ్యక్తిగత డాష్‌బోర్డ్' : 'Personal Account Dashboard'}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0A192F] sm:text-3xl">
            {isTe ? `స్వాగతం, ${displayName}` : `Welcome back, ${displayName}`}
          </h1>
          <p className="text-xs text-slate-500">
            {firebaseUser?.email}
            {userProfile?.occupation ? ` · ${userProfile.occupation}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isTe ? 'AI సలహాదారుని తెరవండి' : 'Open AI Advisor'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{isTe ? 'లాగ్ అవుట్' : 'Logout'}</span>
          </button>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0A192F] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0A192F]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setActiveTab('conversations')}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs hover:border-blue-500 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">
                {isTe ? 'సేవ్ చేసిన సంభాషణలు' : 'Saved Conversations'}
              </div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0A192F]">
                {conversations.length}
              </div>
              <div className="mt-2 text-xs font-semibold text-blue-700">
                {isTe ? 'చాట్ చరిత్ర చూడండి →' : 'View & continue chats →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('favourites')}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs hover:border-blue-500 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">
                {isTe ? 'ఇష్టమైన కార్డులు' : 'Favourite Cards'}
              </div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0A192F]">
                {favouriteCards.length}
              </div>
              <div className="mt-2 text-xs font-semibold text-blue-700">
                {isTe ? 'కార్డులను చూడండి →' : 'Manage favourite cards →'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('saved_recommendations')}
              className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs hover:border-blue-500 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-slate-500">
                {isTe ? 'సేవ్ చేసిన AI సిఫార్సులు' : 'Saved AI Recommendations'}
              </div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0A192F]">
                {savedRecommendations.length}
              </div>
              <div className="mt-2 text-xs font-semibold text-blue-700">
                {isTe ? 'సిఫార్సులు చూడండి →' : 'Review bookmarked cards →'}
              </div>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                {isTe ? 'ఇటీవలి AI సంభాషణలు' : 'Recent AI Conversations'}
              </h2>
              <button
                type="button"
                onClick={onStartNewConversation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isTe ? 'కొత్త చాట్' : 'New Consultation'}</span>
              </button>
            </div>

            {conversations.length === 0 ? (
              <p className="text-sm text-slate-600">
                {isTe
                  ? 'మీరు ఇంకా ఏ AI సంభాషణను సేవ్ చేయలేదు. AI కార్డ్ సలహాదారుతో ప్రారంభించండి!'
                  : 'No saved conversations yet. Start chatting with the AI Card Advisor to save your personalized card consultations automatically.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {conversations.slice(0, 4).map((conv) => (
                  <div
                    key={conv.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0A192F] truncate">
                        {conv.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {conv.lastMessagePreview}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenConversation(conv.id)}
                      className="shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
                    >
                      {isTe ? 'చాట్ కొనసాగించండి' : 'Continue Chat'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Previous Conversations */}
      {activeTab === 'conversations' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A192F]">
                {isTe ? 'నా మునుపటి సంభాషణలు' : 'My Previous Conversations'}
              </h2>
              <p className="text-xs text-slate-500">
                {isTe
                  ? 'ఏదైనా పాత చాట్‌ను తెరిచి కొనసాగించండి, పేరు మార్చండి లేదా తొలగించండి.'
                  : 'Reopen any past consultation with full card context, rename it, or delete it.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onStartNewConversation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isTe ? 'కొత్త సంభాషణ' : 'Start New Conversation'}</span>
            </button>
          </div>

          {conversations.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {isTe ? 'ఇంకా సంభాషణలు లేవు.' : 'No saved conversations yet.'}
            </p>
          ) : (
            <div className="space-y-3">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {editingConvId === conv.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={120}
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="flex-1 rounded-lg border border-blue-400 bg-white px-2.5 py-1 text-sm text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRenameSubmit(conv.id)}
                            className="rounded-lg bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            {isTe ? 'సేవ్' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingConvId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            {isTe ? 'రద్దు' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <h3 className="font-display text-sm font-bold text-[#0A192F] truncate">
                          {conv.title}
                        </h3>
                      )}

                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                        {conv.lastMessagePreview}
                      </p>
                      <div className="mt-1.5 text-[11px] text-slate-400">
                        {conv.messageCount} {isTe ? 'సందేశాలు' : 'messages'} ·{' '}
                        {new Date(conv.updatedAtMs).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                      >
                        {isTe ? 'తెరవండి' : 'Open Chat'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingConvId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        aria-label="Rename conversation"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{isTe ? 'పేరు మార్చు' : 'Rename'}</span>
                      </button>

                      {confirmDeleteConvId === conv.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteConversation(conv.id);
                              setConfirmDeleteConvId(null);
                            }}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                          >
                            {isTe ? 'నిర్ధారించు' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteConvId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                          >
                            {isTe ? 'వద్దు' : 'No'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteConvId(conv.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{isTe ? 'తొలగించు' : 'Delete'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Favourite Cards */}
      {activeTab === 'favourites' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-[#0A192F]">
              {isTe ? 'నా ఇష్టమైన కార్డులు' : 'My Favourite Cards'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {isTe ? 'మరిన్ని కార్డులు చూడండి →' : 'Browse More Cards →'}
            </button>
          </div>

          {favouriteCards.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {isTe ? 'ఇంకా ఇష్టమైన కార్డులు సేవ్ చేయలేదు.' : 'No favourite cards saved yet.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {favouriteCards.map((card) => (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>{card.category}</span>
                      <span className="font-medium text-amber-800">{card.verificationStatus}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-[#0A192F]">
                      {card.cardName}
                    </h3>
                    <div className="mt-1 text-xs text-slate-600">{card.bankName}</div>
                    <div className="mt-2 font-mono-tabular text-xs text-slate-700">
                      Join: {formatINR(card.fees.joiningFee)} · Annual: {formatINR(card.fees.annualFee)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                    <button
                      type="button"
                      onClick={() => setModalCard(card)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-100 cursor-pointer"
                    >
                      {isTe ? 'వివరాలు' : 'Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCalculator(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      <span>{isTe ? 'ఆదా లెక్కించు' : 'Savings'}</span>
                    </button>
                    {card.isDemoRecord ? (
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                        Demo Only
                      </span>
                    ) : (
                      <a
                        href={card.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <span>Apply Now</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFavourite(card.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isTe ? 'తొలగించు' : 'Remove'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Saved Recommendations */}
      {activeTab === 'saved_recommendations' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="font-display text-lg font-bold text-[#0A192F]">
              {isTe ? 'సేవ్ చేసిన AI సిఫార్సులు' : 'My Saved Recommendations'}
            </h2>
            <p className="text-xs text-slate-500">
              {isTe
                ? 'AI కార్డ్ సలహాదారు నుండి మీరు బుక్‌మార్క్ చేసిన కార్డ్ సిఫార్సులు.'
                : 'AI card recommendations you bookmarked from advisor chats for quick follow-up.'}
            </p>
          </div>

          {savedRecommendations.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {isTe
                ? 'ఇంకా ఏ AI సిఫార్సులను బుక్‌మార్క్ చేయలేదు. AI చాట్‌లోని కార్డ్‌పై Bookmark బటన్ నొక్కండి.'
                : 'No saved AI recommendations yet. Click "Save Rec" on any recommended card in AI Card Advisor.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {savedRecommendations.map((rec) => {
                const dbCard = cardLookup.get(rec.cardId);
                return (
                  <div
                    key={rec.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-tabular font-bold text-blue-700">
                          {rec.suitabilityScore}% {isTe ? 'సరిపోలిక' : 'Match'}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(rec.savedAtMs).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0A192F]">
                        {rec.cardName}
                      </h3>
                      <div className="text-xs text-slate-500">
                        {rec.bankName} · {rec.category}
                      </div>
                      {rec.matchSummary && (
                        <p className="text-xs text-slate-700">{rec.matchSummary}</p>
                      )}
                      {rec.reasons.length > 0 && (
                        <ul className="space-y-1 text-xs text-slate-700">
                          {rec.reasons.slice(0, 3).map((r, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 mt-0.5" />
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                      {dbCard && (
                        <button
                          type="button"
                          onClick={() => setModalCard(dbCard)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-100 cursor-pointer"
                        >
                          {isTe ? 'వివరాలు' : 'Details'}
                        </button>
                      )}
                      {rec.conversationId && (
                        <button
                          type="button"
                          onClick={() => onOpenConversation(rec.conversationId)}
                          className="rounded-lg bg-blue-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                        >
                          {isTe ? 'సంభాషణ తెరవండి' : 'Open Chat'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onRemoveSavedRecommendation(rec.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isTe ? 'తొలగించు' : 'Remove'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: My Profile */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5 max-w-2xl"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <Edit3 className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-lg font-bold text-[#0A192F]">
              {isTe ? 'నా ప్రొఫైల్ వివరాలు' : 'My Profile'}
            </h2>
          </div>

          {profileStatus && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
              {profileStatus}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#0A192F]">
                {isTe ? 'పూర్తి పేరు' : 'Full Name'}
              </label>
              <input
                type="text"
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A192F]">
                {isTe ? 'ఇమెయిల్ (మార్చలేరు)' : 'Email Address'}
              </label>
              <input
                type="email"
                disabled
                value={firebaseUser?.email || ''}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A192F]">
                {isTe ? 'వృత్తి / ఉద్యోగం' : 'Occupation'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder={isTe ? 'ఉదా: సాఫ్ట్‌వేర్ ఇంజనీర్' : 'e.g., Software Engineer'}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A192F]">
                {isTe ? 'ఉపాధి రకం' : 'Employment Type'}
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="Salaried">Salaried</option>
                <option value="Self-Employed">Self-Employed</option>
                <option value="Student">Student</option>
                <option value="No Regular Income">No Regular Income</option>
                <option value="Retired">Retired</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0A192F]">
                {isTe ? 'నెలవారీ ఆదాయం (₹)' : 'Monthly Income (₹)'}
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(Number(e.target.value) || 0)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
          >
            {profileSaving
              ? isTe
                ? 'సేవ్ అవుతోంది...'
                : 'Saving...'
              : isTe
                ? 'ప్రొఫైల్ సేవ్ చేయండి'
                : 'Save Profile'}
          </button>
        </form>
      )}

      {/* TAB 6: Account Settings */}
      {activeTab === 'settings' && (
        <div className="space-y-6 max-w-2xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <h2 className="font-display text-base font-bold text-[#0A192F]">
              {isTe ? 'భాషా ప్రాధాన్యత' : 'Preferred Language'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                  language === 'en'
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('te')}
                className={`rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                  language === 'te'
                    ? 'bg-blue-700 text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                తెలుగు (Telugu)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-base font-bold text-[#0A192F]">
                {isTe ? 'భద్రత & పాస్‌వర్డ్ సెట్టింగ్స్' : 'Password & Security'}
              </h2>
            </div>

            {settingsMsg && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  settingsMsg.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {settingsMsg.text}
              </div>
            )}

            {isEmailPasswordProvider ? (
              <form onSubmit={handleChangePasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0A192F]">
                    {isTe ? 'ప్రస్తుత పాస్‌వర్డ్' : 'Current Password'}
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0A192F]">
                    {isTe ? 'కొత్త పాస్‌వర్డ్' : 'New Password'}
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0A192F]">
                    {isTe ? 'కొత్త పాస్‌వర్డ్ నిర్ధారించండి' : 'Confirm New Password'}
                  </label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={passwordUpdating}
                    className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                  >
                    {passwordUpdating
                      ? isTe
                        ? 'నవీకరిస్తోంది...'
                        : 'Updating...'
                      : isTe
                        ? 'పాస్‌వర్డ్ మార్చండి'
                        : 'Update Password'}
                  </button>
                  <button
                    type="button"
                    disabled={passwordUpdating}
                    onClick={() => void handleSendResetEmail()}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    {isTe ? 'పాస్‌వర్డ్ రీసెట్ ఇమెయిల్ పంపండి' : 'Send Reset Email Instead'}
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-slate-600">
                {isTe
                  ? 'మీరు Google ఖాతా ద్వారా సైన్ ఇన్ చేశారు. పాస్‌వర్డ్ మరియు 2FA సెట్టింగ్‌లు మీ Google ఖాతాలో నిర్వహించబడతాయి.'
                  : 'You signed in with Google. Password and 2-step security settings are managed directly in your Google Account.'}
              </p>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              {isTe
                ? 'గోప్యతా రక్షణ: మీ సంభాషణలు మరియు ఇష్టమైనవి మీ ప్రత్యేక ఖాతాకు మాత్రమే పరిమితం చేయబడ్డాయి. PAN, కార్డ్ నంబర్లు, CVV, PIN, OTP మరియు పాస్‌వర్డ్‌లు ఎప్పటికీ చాట్‌లో సేవ్ చేయబడవు.'
                : 'Privacy & Isolation: Your conversations, favourites, and saved recommendations are strictly isolated to your account UID. Full PAN, card numbers, CVV, PIN, OTP, and passwords are automatically stripped before saving.'}
            </div>
          </div>
        </div>
      )}

      <CardDetailsModal
        card={modalCard}
        language={language}
        isFavourite={modalCard ? favourites.includes(modalCard.id) : false}
        isCompared={modalCard ? compareIds.includes(modalCard.id) : false}
        onClose={() => setModalCard(null)}
        onToggleFavourite={onToggleFavourite}
        onToggleCompare={onToggleCompare}
        onAskAiAboutCard={onAskAiAboutCard}
        onOpenCalculator={onOpenCalculator}
      />
    </div>
  );
};
