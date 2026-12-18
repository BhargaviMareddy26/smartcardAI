import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  MessageSquarePlus,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { CardDetailsModal } from '../components/CardDetailsModal';
import { CARDS_DATABASE } from '../data/cardsDatabase';
import { TEST_SCENARIOS, UI_COPY } from '../data/translations';
import {
  AdvisorHistoryTurn,
  AdvisorTurnResponse,
  CardRecord,
  ChatMessage,
  EmploymentType,
  LanguageCode,
  PageId,
  PersistedAdvisorState,
  UserFinancialProfile,
} from '../types/card';
import {
  AFFILIATE_DISCLOSURE,
  formatINR,
  getCardActionLink,
} from '../utils/cardCalculations';
import { sanitizeSensitiveInputs } from '../utils/privacyGuard';

interface AdvisorPageProps {
  language: LanguageCode;
  advisorState: PersistedAdvisorState;
  onUpdateAdvisorState: React.Dispatch<React.SetStateAction<PersistedAdvisorState>>;
  onClearConversation: () => void;
  initialPrompt?: string | null;
  initialFocusedCardId?: string | null;
  onClearInitialPrompt: () => void;
  favourites: string[];
  onToggleFavourite: (cardId: string) => void;
  compareIds: string[];
  onToggleCompare: (cardId: string) => void;
  onOpenCalculator: (cardId: string) => void;
  onNavigate: (page: PageId) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

interface AdvisorErrorState {
  message: string;
  fallbackAvailable: boolean;
  retryPrompt: string;
  retryPriorMessages: ChatMessage[];
  retryOpts?: {
    profileOverride?: Partial<UserFinancialProfile>;
    excludeCardIds?: string[];
    focusedCardId?: string;
    currentUserMessage?: ChatMessage;
  };
}

function generateMessageId(prefix: 'u' | 'a'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildApiHistory(priorMessages: ChatMessage[]): AdvisorHistoryTurn[] {
  return priorMessages.slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
    recommendedCards:
      m.role === 'assistant' && m.responseMeta?.recommendations?.length
        ? m.responseMeta.recommendations.map((r) => ({
            rank: r.rank,
            cardId: r.cardId,
            cardName: r.cardName,
          }))
        : undefined,
  }));
}

export const AdvisorPage: React.FC<AdvisorPageProps> = ({
  language,
  advisorState,
  onUpdateAdvisorState,
  onClearConversation,
  initialPrompt,
  initialFocusedCardId,
  onClearInitialPrompt,
  favourites,
  onToggleFavourite,
  compareIds,
  onToggleCompare,
  onOpenCalculator,
}) => {
  const copy = UI_COPY[language];
  const isTe = language === 'te';

  const { messages, latestResponse, editableProfile } = advisorState;
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState<AdvisorErrorState | null>(null);
  const [showProfileDrawer, setShowProfileDrawer] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [modalCard, setModalCard] = useState<CardRecord | null>(null);
  const [expandedAlternatives, setExpandedAlternatives] = useState<Record<string, boolean>>({});
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastConsumedInitialPromptRef = useRef<string | null>(null);
  const cardLookup = new Map<string, CardRecord>(CARDS_DATABASE.map((c) => [c.id, c]));

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const executeAdvisorRequest = async (
    sanitizedText: string,
    priorMessages: ChatMessage[],
    opts?: {
      profileOverride?: Partial<UserFinancialProfile>;
      excludeCardIds?: string[];
      focusedCardId?: string;
      forceFallback?: boolean;
      currentUserMessage?: ChatMessage;
    }
  ) => {
    setErrorState(null);
    setLoading(true);
    let activeStreamId: string | null = null;

    try {
      const useStream = opts?.forceFallback !== true;
      const response = await fetch('/api/advisor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: sanitizedText,
          language,
          history: buildApiHistory(priorMessages),
          previousProfile: editableProfile || undefined,
          profileOverride: opts?.profileOverride,
          excludeCardIds: opts?.excludeCardIds,
          focusedCardId: opts?.focusedCardId,
          forceFallback: opts?.forceFallback === true,
          stream: useStream,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          error?: string;
          fallbackAvailable?: boolean;
        } | null;
        setErrorState({
          message:
            errPayload?.error || `Advisor request failed (${response.status}). Please retry.`,
          fallbackAvailable: errPayload?.fallbackAvailable ?? true,
          retryPrompt: sanitizedText,
          retryPriorMessages: priorMessages,
          retryOpts: {
            profileOverride: opts?.profileOverride,
            excludeCardIds: opts?.excludeCardIds,
            focusedCardId: opts?.focusedCardId,
            currentUserMessage: opts?.currentUserMessage,
          },
        });
        return;
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && response.body) {
        const streamId = generateMessageId('a');
        activeStreamId = streamId;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = '';

        const handleSseBlock = (block: string) => {
          const lines = block.split('\n');
          let eventName = 'message';
          const dataLines: string[] = [];
          for (const line of lines) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }
          if (dataLines.length === 0) return;
          const payload = JSON.parse(dataLines.join('\n'));

          if (eventName === 'initial') {
            const initialData = payload as AdvisorTurnResponse;
            setStreamingMsgId(streamId);
            const assistantMsg: ChatMessage = {
              id: streamId,
              role: 'assistant',
              content: initialData.reply || '',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              responseMeta: initialData,
            };
            onUpdateAdvisorState((prev) => ({
              messages: prev.messages.some((m) => m.id === streamId)
                ? prev.messages
                : [...prev.messages, assistantMsg],
              latestResponse: initialData,
              editableProfile: initialData.extractedProfile,
            }));
          } else if (eventName === 'delta') {
            const chunk = typeof payload?.text === 'string' ? payload.text : '';
            if (!chunk) return;
            onUpdateAdvisorState((prev) => ({
              ...prev,
              messages: prev.messages.map((m) =>
                m.id === streamId ? { ...m, content: `${m.content}${chunk}` } : m
              ),
            }));
          } else if (eventName === 'done') {
            const finalData = payload as AdvisorTurnResponse;
            setStreamingMsgId(null);
            onUpdateAdvisorState((prev) => ({
              messages: prev.messages.map((m) =>
                m.id === streamId
                  ? { ...m, content: finalData.reply, responseMeta: finalData }
                  : m
              ),
              latestResponse: finalData,
              editableProfile: finalData.extractedProfile,
            }));
          } else if (eventName === 'error') {
            setStreamingMsgId(null);
            onUpdateAdvisorState((prev) => ({
              ...prev,
              messages: prev.messages.filter((m) => m.id !== streamId),
            }));
            setErrorState({
              message:
                typeof payload?.error === 'string'
                  ? payload.error
                  : 'Advisor request failed. Please retry.',
              fallbackAvailable: payload?.fallbackAvailable ?? true,
              retryPrompt: sanitizedText,
              retryPriorMessages: priorMessages,
              retryOpts: {
                profileOverride: opts?.profileOverride,
                excludeCardIds: opts?.excludeCardIds,
                focusedCardId: opts?.focusedCardId,
                currentUserMessage: opts?.currentUserMessage,
              },
            });
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const blocks = sseBuffer.split('\n\n');
          sseBuffer = blocks.pop() || '';
          for (const block of blocks) {
            if (block.trim()) handleSseBlock(block);
          }
        }
        if (sseBuffer.trim()) {
          handleSseBlock(sseBuffer);
        }
        return;
      }

      const data: AdvisorTurnResponse = await response.json();
      const assistantMsg: ChatMessage = {
        id: generateMessageId('a'),
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        responseMeta: data,
      };

      onUpdateAdvisorState((prev) => ({
        messages: prev.messages.some((m) => m.id === assistantMsg.id)
          ? prev.messages
          : [...prev.messages, assistantMsg],
        latestResponse: data,
        editableProfile: data.extractedProfile,
      }));
    } catch (err) {
      if (activeStreamId) {
        onUpdateAdvisorState((prev) => ({
          ...prev,
          messages: prev.messages.filter((m) => m.id !== activeStreamId),
        }));
      }
      setErrorState({
        message:
          err instanceof Error
            ? err.message
            : 'Unable to reach recommendation service. Please retry.',
        fallbackAvailable: true,
        retryPrompt: sanitizedText,
        retryPriorMessages: priorMessages,
        retryOpts: {
          profileOverride: opts?.profileOverride,
          excludeCardIds: opts?.excludeCardIds,
          focusedCardId: opts?.focusedCardId,
          currentUserMessage: opts?.currentUserMessage,
        },
      });
    } finally {
      setStreamingMsgId(null);
      setLoading(false);
    }
  };

  const sendMessage = async (
    rawText: string,
    opts?: {
      profileOverride?: Partial<UserFinancialProfile>;
      excludeCardIds?: string[];
      focusedCardId?: string;
    }
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const sanitized = sanitizeSensitiveInputs(trimmed);
    const userMessage: ChatMessage = {
      id: generateMessageId('u'),
      role: 'user',
      content: sanitized.sanitizedText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const priorMessages = messages;
    onUpdateAdvisorState((prev) => ({
      ...prev,
      messages: [...prev.messages, userMessage],
    }));
    setInputValue('');
    setShowClearConfirm(false);

    await executeAdvisorRequest(sanitized.sanitizedText, priorMessages, {
      ...opts,
      currentUserMessage: userMessage,
    });
  };

  useEffect(() => {
    if (initialPrompt && lastConsumedInitialPromptRef.current !== initialPrompt) {
      lastConsumedInitialPromptRef.current = initialPrompt;
      const focusedId = initialFocusedCardId || undefined;
      onClearInitialPrompt();
      void sendMessage(initialPrompt, focusedId ? { focusedCardId: focusedId } : undefined);
    } else if (!initialPrompt) {
      lastConsumedInitialPromptRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      setVoiceNote(copy.advisor.voiceUnsupported);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = language === 'te' ? 'te-IN' : 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote(copy.advisor.voiceUnsupported);
      };
      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setVoiceNote(null);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setSpeechSupported(false);
      setVoiceNote(copy.advisor.voiceUnsupported);
    }
  };

  const handleApplyEditedProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editableProfile) return;
    setShowProfileDrawer(false);
    const summaryPrompt = isTe
      ? `సవరించిన వివరాలతో అత్యుత్తమ కార్డును సూచించండి: ${editableProfile.occupation}, ఆదాయం ₹${editableProfile.monthlyIncome ?? 0}/నెల, ప్రయాణం: ${editableProfile.travelPattern}.`
      : `Update my best-matching card recommendation using my edited profile: ${editableProfile.occupation} (${editableProfile.employmentType || 'Salaried'}), Monthly Income ₹${editableProfile.monthlyIncome ?? 0}, Travel: ${editableProfile.travelPattern}.`;

    void sendMessage(summaryPrompt, { profileOverride: editableProfile });
  };

  const handleRequestAlternative = () => {
    const shownIds =
      messages
        .flatMap((m) => [
          ...(m.responseMeta?.recommendations || []),
          ...(m.responseMeta?.alternatives || []),
        ])
        .map((r) => r.cardId) || [];
    const altText = isTe
      ? 'వీటికి బదులుగా వేరే ప్రత్యామ్నాయ కార్డును సూచించండి.'
      : 'Suggest an alternative card option different from the previous recommendations.';
    void sendMessage(altText, {
      profileOverride: editableProfile || undefined,
      excludeCardIds: Array.from(new Set(shownIds)),
    });
  };

  const handleAskAboutCard = (card: CardRecord) => {
    const prompt = isTe
      ? `${card.cardName} గురించి పూర్తి వివరాలు, ఫీజులు, ప్రయోజనాలు మరియు ఎవరికి సరిపడదో చెప్పండి.`
      : `Tell me more about ${card.cardName}: its fees, eligibility, key advantages, and limitations for my profile.`;
    void sendMessage(prompt, { focusedCardId: card.id });
  };

  const handleConfirmClear = () => {
    onClearConversation();
    setShowClearConfirm(false);
    setShowProfileDrawer(false);
    setExpandedAlternatives({});
    setErrorState(null);
  };

  const setProfileDraft = (nextProfile: UserFinancialProfile) => {
    onUpdateAdvisorState((prev) => ({
      ...prev,
      editableProfile: nextProfile,
    }));
  };

  return (
    <div className="flex h-[calc(100vh-56px)] w-full flex-col bg-slate-50">
      {/* Full-Width Workspace Header */}
      <div className="border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0A192F] text-white">
              <Sparkles className="h-4.5 w-4.5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold text-[#0A192F] truncate sm:text-lg">
                {copy.advisor.title}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                {isTe
                  ? 'తెలుగు, రోమన్ తెలుగు లేదా ఇంగ్లీషులో సంభాషించి వ్యక్తిగత కార్డ్ సిఫార్సులు పొందండి'
                  : 'Conversational AI assistant · Supports English, తెలుగు & Roman Telugu'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClearConversation();
                setErrorState(null);
                setShowClearConfirm(false);
                setShowProfileDrawer(false);
                setExpandedAlternatives({});
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isTe ? 'కొత్త చాట్' : 'New Chat'}</span>
            </button>

            {editableProfile && (
              <button
                type="button"
                onClick={() => setShowProfileDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showProfileDrawer
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isTe ? 'ప్రొఫైల్ సవరించు' : 'Edit Profile'}</span>
              </button>
            )}

            {latestResponse && (
              <button
                type="button"
                onClick={handleRequestAlternative}
                disabled={loading}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <span>{isTe ? 'ప్రత్యామ్నాయాలు' : 'Alternatives'}</span>
              </button>
            )}

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showClearConfirm
                    ? 'border-red-300 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.advisor.resetChat}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Clear Conversation Confirmation */}
      {showClearConfirm && (
        <div className="border-b border-red-200 bg-red-50/80 px-4 py-3.5 sm:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-red-900">
                {copy.advisor.clearConfirmTitle}
              </div>
              <p className="text-xs text-red-800">{copy.advisor.clearConfirmBody}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copy.advisor.clearCancelAction}
              </button>
              <button
                type="button"
                onClick={handleConfirmClear}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
              >
                {copy.advisor.clearConfirmAction}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Editable Profile Bar (only shown when user clicks Edit Profile) */}
      {showProfileDrawer && editableProfile && (
        <form
          onSubmit={handleApplyEditedProfile}
          className="border-b border-slate-200 bg-blue-50/60 px-4 py-4 sm:px-8"
        >
          <div className="mx-auto w-full max-w-6xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0A192F]">
                {copy.advisor.profileEditorTitle}
              </span>
              <button
                type="button"
                onClick={() => setShowProfileDrawer(false)}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {isTe ? 'మూసివేయి' : 'Close'}
              </button>
            </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {copy.advisor.occupationLabel}
              </label>
              <input
                type="text"
                value={editableProfile.occupation}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, occupation: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {copy.advisor.employmentLabel}
              </label>
              <select
                value={editableProfile.employmentType || 'Salaried'}
                onChange={(e) =>
                  setProfileDraft({
                    ...editableProfile,
                    employmentType: e.target.value as EmploymentType,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="Salaried">Salaried</option>
                <option value="Self-Employed">Self-Employed</option>
                <option value="Student">Student</option>
                <option value="No Regular Income">No Regular Income</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600">
                {copy.advisor.incomeLabel}
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={editableProfile.monthlyIncome ?? 0}
                onChange={(e) =>
                  setProfileDraft({
                    ...editableProfile,
                    monthlyIncome: Number(e.target.value) || 0,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                {copy.advisor.applyChanges}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.transitFocus}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, transitFocus: e.target.checked })
                }
              />
              <span>Bus / Metro</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.onlineShoppingFocus}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, onlineShoppingFocus: e.target.checked })
                }
              />
              <span>Online Shopping</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.fuelFocus}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, fuelFocus: e.target.checked })
                }
              />
              <span>Fuel</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.internationalFocus}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, internationalFocus: e.target.checked })
                }
              />
              <span>International / Forex</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.lowFeePreference}
                onChange={(e) =>
                  setProfileDraft({ ...editableProfile, lowFeePreference: e.target.checked })
                }
              />
              <span>Low / Zero Fee</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editableProfile.noIncomeOrPrepaidNeeded}
                onChange={(e) =>
                  setProfileDraft({
                    ...editableProfile,
                    noIncomeOrPrepaidNeeded: e.target.checked,
                  })
                }
              />
              <span>No Income / Prepaid</span>
            </label>
          </div>
          </div>
        </form>
      )}

      {/* Main Chat Conversation Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto w-full max-w-5xl space-y-5">
        {messages.length === 0 && (
          <div className="mx-auto max-w-3xl space-y-6 py-4">
            {/* Compact Assistant Welcome Message */}
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A192F] text-white mt-0.5">
                <Bot className="h-4 w-4" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 shadow-xs space-y-1.5">
                <p className="font-semibold text-[#0A192F]">
                  {isTe
                    ? 'నమస్కారం! నేను మీ SmartCard AI ఆర్థిక కార్డ్ సహాయకుడిని'
                    : 'Hello! I am your SmartCard AI Financial Card Assistant'}
                </p>
                <p>
                  {isTe
                    ? 'మీ వృత్తి, నెలవారీ ఆదాయం, రోజువారీ ప్రయాణం మరియు ఖర్చు అలవాట్లను తెలుగులో లేదా ఇంగ్లీషులో సహజంగా చెప్పండి. అవసరమైతే తదుపరి ప్రశ్నలు అడిగి, మీకు అత్యుత్తమంగా సరిపోయే ధృవీకరించిన కార్డును ఇక్కడే సంభాషణలో సూచిస్తాను.'
                    : 'Describe your occupation, monthly income, daily travel, and spending habits naturally in English or Telugu. I will ask follow-up questions if needed and recommend the single best-matching verified card right here inside our conversation.'}
                </p>
                <p className="text-xs text-slate-500">{copy.privacyGuardNotice}</p>
              </div>
            </div>

            {/* Scenario Starters */}
            <div>
              <div className="mb-2.5 text-xs font-semibold text-slate-500">
                {isTe ? 'త్వరిత ప్రారంభ ఉదాహరణలు:' : 'Try a scenario to start the conversation:'}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {TEST_SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(isTe ? sc.promptTe : sc.promptEn)}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs hover:border-blue-600 hover:bg-blue-50/40 transition-all cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-blue-700">
                      {isTe ? sc.labelTe : sc.labelEn}
                    </div>
                    <div className="mt-1 text-xs text-slate-600 line-clamp-2">
                      “{isTe ? sc.promptTe : sc.promptEn}”
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Messages Loop */}
        {messages.map((msg, msgIdx) => {
          const isUser = msg.role === 'user';
          const meta = msg.responseMeta;
          const isLatestAssistant = !isUser && msgIdx === messages.length - 1;

          if (isUser) {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="flex max-w-[85%] sm:max-w-[75%] items-end gap-2.5">
                  <div className="space-y-1 text-right">
                    <div className="rounded-2xl rounded-br-sm bg-blue-700 px-4 py-3 text-sm leading-relaxed text-white shadow-sm">
                      <p className="whitespace-pre-line">{msg.content}</p>
                    </div>
                    <div className="text-[11px] text-slate-400">{msg.timestamp}</div>
                  </div>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A192F] text-white">
                    <User className="h-4 w-4" />
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-start">
              <div className="flex w-full max-w-[96%] sm:max-w-[92%] items-start gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A192F] text-white mt-0.5">
                  <Bot className="h-4 w-4" />
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  {/* AI Narrative Bubble */}
                  <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-5 py-4 text-sm leading-relaxed text-slate-800 shadow-xs space-y-3">
                    {msg.content ? (
                      <p className="whitespace-pre-line">{msg.content}</p>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 py-0.5" aria-label="Generating response">
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600 typing-dot" />
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600 typing-dot typing-dot-2" />
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600 typing-dot typing-dot-3" />
                      </span>
                    )}

                    {meta?.privacyNotice && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{meta.privacyNotice}</span>
                      </div>
                    )}

                    {/* Embedded Best Match Recommendation + Optional Hidden Alternatives INSIDE the AI Response */}
                    {meta && meta.shouldShowRecommendations && meta.recommendations.length > 0 && (() => {
                      const bestRec = meta.recommendations[0];
                      const bestDbCard = cardLookup.get(bestRec.cardId);
                      const bestBenefits = bestDbCard
                        ? (isTe ? bestDbCard.te.benefits : bestDbCard.benefits).slice(0, 3)
                        : [];
                      const bestEligibilityText = bestDbCard
                        ? (isTe ? bestDbCard.te.eligibilityNotes : bestDbCard.eligibility.notes) ||
                          'Not disclosed by issuer'
                        : 'Not disclosed by issuer';
                      const bestDescription =
                        bestRec.matchSummary ||
                        (bestDbCard ? (isTe ? bestDbCard.te.summary : bestDbCard.summary) : '');

                      // Combine explicit alternatives (preferred) or any secondary items, strictly deduplicated against bestRec & capped at 2
                      const rawAlts =
                        meta.alternatives && meta.alternatives.length > 0
                          ? meta.alternatives
                          : meta.recommendations.slice(1);
                      const seenAltIds = new Set<string>([bestRec.cardId]);
                      const uniqueAlternatives = rawAlts
                        .filter((alt) => {
                          if (!alt?.cardId || seenAltIds.has(alt.cardId)) return false;
                          seenAltIds.add(alt.cardId);
                          return true;
                        })
                        .slice(0, 2);
                      const showAlts = Boolean(expandedAlternatives[msg.id]);

                      return (
                        <div className="pt-2 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                            <span className="font-semibold text-[#0A192F]">
                              {isTe ? 'మీకు అత్యుత్తమ సరిపోలిక' : 'Best Match for You'}
                            </span>
                            <span>{meta.primaryNeeds.join(' · ')}</span>
                          </div>

                          {/* Primary ONE Best-Matching Card */}
                          <div className="flex flex-col justify-between rounded-xl border border-blue-200 bg-slate-50/80 p-4 shadow-xs transition-colors">
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono-tabular font-bold text-blue-700">
                                  {isTe ? 'ఉత్తమ సరిపోలిక' : 'Best Match'} · {bestRec.suitabilityScore}%{' '}
                                  {isTe ? 'సరిపోలిక' : 'Match'}
                                </span>
                                <span className="font-medium text-emerald-700 truncate">
                                  {bestDbCard?.verificationStatus || 'Verified Official Record'}
                                </span>
                              </div>

                              <div>
                                <h3 className="font-display text-base font-bold text-[#0A192F] leading-snug">
                                  {bestRec.cardName}
                                </h3>
                                <div className="mt-0.5 text-xs font-medium text-slate-600">
                                  {bestRec.bankName}
                                  {bestDbCard?.network ? ` · ${bestDbCard.network}` : ''} ·{' '}
                                  {bestRec.category}
                                </div>
                                {bestDescription && (
                                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                                    {bestDescription}
                                  </p>
                                )}
                              </div>

                              {/* Verified Fees Strip */}
                              {bestDbCard && (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-y border-slate-200/80 py-2 font-mono-tabular text-xs text-slate-700">
                                  <span>
                                    {isTe ? 'జాయినింగ్ ఫీజు' : 'Joining Fee'}:{' '}
                                    {bestDbCard.fees.joiningFee !== null &&
                                    bestDbCard.fees.joiningFee !== undefined
                                      ? formatINR(bestDbCard.fees.joiningFee)
                                      : 'Not disclosed by issuer'}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {isTe ? 'వార్షిక ఫీజు' : 'Annual Fee'}:{' '}
                                    {bestDbCard.fees.annualFee !== null &&
                                    bestDbCard.fees.annualFee !== undefined
                                      ? formatINR(bestDbCard.fees.annualFee)
                                      : 'Not disclosed by issuer'}
                                  </span>
                                  {bestDbCard.fees.annualFeeWaiverSpend ? (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-slate-600">
                                        {isTe ? 'ఫీజు మాఫీ' : 'Waiver'}:{' '}
                                        {formatINR(bestDbCard.fees.annualFeeWaiverSpend)}/yr
                                      </span>
                                    </>
                                  ) : null}
                                </div>
                              )}

                              {/* Why It Matches Your Requirements */}
                              <div>
                                <div className="text-xs font-semibold text-[#0A192F]">
                                  {isTe
                                    ? 'మీ అవసరాలకు ఎందుకు సరిపోతుంది'
                                    : 'Why this card matches your requirements'}
                                </div>
                                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                                  {bestRec.reasons.slice(0, 3).map((r, i) => (
                                    <li key={i} className="flex items-start gap-1.5">
                                      <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 mt-0.5" />
                                      <span>{r}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              {/* Important Verified Benefits */}
                              {bestBenefits.length > 0 && (
                                <div className="text-xs text-slate-700">
                                  <span className="font-semibold text-[#0A192F]">
                                    {isTe ? 'ధృవీకరించిన ప్రయోజనాలు: ' : 'Verified Benefits: '}
                                  </span>
                                  {bestBenefits.join(' · ')}
                                </div>
                              )}

                              {/* Eligibility Information */}
                              {bestEligibilityText && (
                                <div className="text-xs text-slate-700">
                                  <span className="font-semibold text-[#0A192F]">
                                    {isTe ? 'అర్హత వివరాలు: ' : 'Eligibility: '}
                                  </span>
                                  {bestEligibilityText}
                                </div>
                              )}

                              {/* Limitations / Caveats & Non-Guarantee Notice */}
                              <div className="text-[11px] text-amber-900 bg-amber-50/80 rounded-lg p-2.5 border border-amber-200/60 space-y-1">
                                <div className="flex items-center gap-1 font-semibold">
                                  <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" />
                                  <span>
                                    {isTe ? 'పరిమితులు & గమనిక' : 'Caveats & Approval Note'}
                                  </span>
                                </div>
                                {bestRec.limitations[0] && (
                                  <div className="text-slate-700">{bestRec.limitations[0]}</div>
                                )}
                                <div className="text-slate-600">
                                  {isTe
                                    ? 'ఇది బ్యాంక్ ఆమోద హామీ కాదు; తుది నిర్ణయం జారీ చేసే బ్యాంకు నిబంధనలపై ఆధారపడి ఉంటుంది.'
                                    : 'Suitability match based on published issuer terms — final approval rests with the issuing bank.'}
                                </div>
                              </div>
                            </div>

                            {/* Ask AI & View Details Actions */}
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                              {bestDbCard && (
                                <button
                                  type="button"
                                  onClick={() => setModalCard(bestDbCard)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-100 cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>{isTe ? 'వివరాలు చూడండి' : 'View Details'}</span>
                                </button>
                              )}

                              {bestDbCard && (
                                <button
                                  type="button"
                                  onClick={() => handleAskAboutCard(bestDbCard)}
                                  disabled={loading}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                                >
                                  <MessageSquarePlus className="h-3.5 w-3.5" />
                                  <span>{isTe ? 'Ask AI' : 'Ask AI'}</span>
                                </button>
                              )}

                              {bestDbCard && (() => {
                                const actionLink = getCardActionLink(bestDbCard);
                                return (
                                  <a
                                    href={actionLink.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                                  >
                                    <span>{isTe ? actionLink.labelTe : actionLink.labelEn}</span>
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                );
                              })()}
                            </div>
                            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
                              {isTe ? AFFILIATE_DISCLOSURE.te : AFFILIATE_DISCLOSURE.en}
                            </p>
                          </div>

                          {/* Optional Alternatives Toggle Button (Hidden by Default) */}
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAlternatives((prev) => ({
                                  ...prev,
                                  [msg.id]: !prev[msg.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0A192F] hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              {showAlts ? (
                                <>
                                  <ChevronUp className="h-3.5 w-3.5 text-blue-700" />
                                  <span>
                                    {isTe ? 'ప్రత్యామ్నాయాలను దాచండి' : 'Hide Alternatives'}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="h-3.5 w-3.5 text-blue-700" />
                                  <span>
                                    {isTe ? 'ప్రత్యామ్నాయ కార్డులు చూడండి' : 'Show Alternatives'}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* Expanded Optional Alternatives (Up to 2 Non-Duplicate Suitable Cards) */}
                          {showAlts && (
                            <div className="space-y-2.5 pt-1">
                              {uniqueAlternatives.length === 0 ? (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                                  {isTe
                                    ? 'మీ ప్రస్తుత అవసరాలు మరియు అర్హతకు సరిపోయే ఇతర ధృవీకరించిన ప్రత్యామ్నాయ కార్డులు ప్రస్తుతం లేవు.'
                                    : 'No other suitable verified alternative cards match your current requirements and eligibility right now.'}
                                </div>
                              ) : (
                                <div
                                  className={`grid grid-cols-1 gap-3.5 ${
                                    uniqueAlternatives.length > 1 ? 'md:grid-cols-2' : ''
                                  }`}
                                >
                                  {uniqueAlternatives.map((alt) => {
                                    const altDbCard = cardLookup.get(alt.cardId);
                                    const altEligibility = altDbCard
                                      ? isTe
                                        ? altDbCard.te.eligibilityNotes
                                        : altDbCard.eligibility.notes
                                      : '';
                                    const altBenefits = altDbCard
                                      ? (isTe ? altDbCard.te.benefits : altDbCard.benefits).slice(
                                          0,
                                          2
                                        )
                                      : [];

                                    return (
                                      <div
                                        key={alt.cardId}
                                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 shadow-xs hover:border-blue-400 transition-colors"
                                      >
                                        <div className="space-y-2.5">
                                          <div className="flex items-center justify-between gap-2 text-[11px]">
                                            <span className="font-mono-tabular font-bold text-blue-700">
                                              {isTe ? 'ప్రత్యామ్నాయం' : 'Alternative'} ·{' '}
                                              {alt.suitabilityScore}%{' '}
                                              {isTe ? 'సరిపోలిక' : 'Match'}
                                            </span>
                                            <span className="font-medium text-emerald-700 truncate">
                                              {altDbCard?.verificationStatus ||
                                                'Verified Official Record'}
                                            </span>
                                          </div>

                                          <div>
                                            <h4 className="font-display text-sm font-bold text-[#0A192F] leading-snug">
                                              {alt.cardName}
                                            </h4>
                                            <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                                              {alt.bankName}
                                              {altDbCard?.network
                                                ? ` · ${altDbCard.network}`
                                                : ''}{' '}
                                              · {alt.category}
                                            </div>
                                            {alt.matchSummary && (
                                              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">
                                                {alt.matchSummary}
                                              </p>
                                            )}
                                          </div>

                                          {altDbCard && (
                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-slate-200/80 py-1.5 font-mono-tabular text-[11px] text-slate-700">
                                              <span>
                                                {isTe ? 'జాయినింగ్' : 'Join'}:{' '}
                                                {formatINR(altDbCard.fees.joiningFee)}
                                              </span>
                                              <span aria-hidden="true">·</span>
                                              <span>
                                                {isTe ? 'వార్షిక' : 'Annual'}:{' '}
                                                {formatINR(altDbCard.fees.annualFee)}
                                              </span>
                                            </div>
                                          )}

                                          <div>
                                            <div className="text-[11px] font-semibold text-[#0A192F]">
                                              {isTe
                                                ? 'ఎందుకు సరిపోతుంది'
                                                : 'Why it is a suitable alternative'}
                                            </div>
                                            <ul className="mt-1 space-y-1 text-xs text-slate-700">
                                              {alt.reasons.slice(0, 2).map((r, i) => (
                                                <li key={i} className="flex items-start gap-1.5">
                                                  <Check className="h-3.5 w-3.5 shrink-0 text-blue-700 mt-0.5" />
                                                  <span>{r}</span>
                                                </li>
                                              ))}
                                            </ul>
                                          </div>

                                          {altBenefits.length > 0 && (
                                            <div className="text-[11px] text-slate-600">
                                              <span className="font-semibold text-slate-700">
                                                {isTe ? 'ప్రయోజనాలు: ' : 'Benefits: '}
                                              </span>
                                              {altBenefits.join(' · ')}
                                            </div>
                                          )}

                                          {altEligibility && (
                                            <div className="text-[11px] text-slate-600">
                                              <span className="font-semibold text-slate-700">
                                                {isTe ? 'అర్హత: ' : 'Eligibility: '}
                                              </span>
                                              {altEligibility}
                                            </div>
                                          )}
                                        </div>

                                        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                                          {altDbCard && (
                                            <button
                                              type="button"
                                              onClick={() => setModalCard(altDbCard)}
                                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0A192F] hover:bg-slate-100 cursor-pointer"
                                            >
                                              <Eye className="h-3 w-3" />
                                              <span>
                                                {isTe ? 'వివరాలు' : 'View Details'}
                                              </span>
                                            </button>
                                          )}

                                          {altDbCard && (
                                            <button
                                              type="button"
                                              onClick={() => handleAskAboutCard(altDbCard)}
                                              disabled={loading}
                                              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800 cursor-pointer disabled:opacity-50"
                                            >
                                              <MessageSquarePlus className="h-3 w-3" />
                                              <span>{isTe ? 'Ask AI' : 'Ask AI'}</span>
                                            </button>
                                          )}

                                          {altDbCard && (() => {
                                            const altActionLink = getCardActionLink(altDbCard);
                                            return (
                                              <a
                                                href={altActionLink.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="ml-auto inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                              >
                                                <span>
                                                  {isTe
                                                    ? altActionLink.labelTe
                                                    : altActionLink.labelEn}
                                                </span>
                                                <ExternalLink className="h-3 w-3" />
                                              </a>
                                            );
                                          })()}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Follow-up Suggestion Chips */}
                    {isLatestAssistant && meta && meta.followUpQuestions.length > 0 && (
                      <div className="border-t border-slate-100 pt-3">
                        <div className="mb-2 text-[11px] font-semibold text-slate-500">
                          {copy.advisor.followUpsTitle}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {meta.followUpQuestions.map((q, qIdx) => (
                            <button
                              key={qIdx}
                              type="button"
                              disabled={loading}
                              onClick={() => void sendMessage(q)}
                              className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-left text-xs font-medium text-[#0A192F] hover:bg-blue-100/70 transition-colors cursor-pointer"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 px-1 text-[11px] text-slate-400">
                    <span>{msg.timestamp}</span>
                    {meta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {meta.engineMode === 'gemini-ai'
                            ? copy.advisor.aiBadge
                            : copy.advisor.fallbackBadge}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing Indicator */}
        {loading && !streamingMsgId && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A192F] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-blue-600 typing-dot" />
                <span className="h-2 w-2 rounded-full bg-blue-600 typing-dot typing-dot-2" />
                <span className="h-2 w-2 rounded-full bg-blue-600 typing-dot typing-dot-3" />
                <span className="ml-2 text-xs text-slate-500">
                  {isTe ? 'ఆలోచిస్తోంది...' : 'Thinking...'}
                </span>
              </div>
            </div>
          </div>
        )}

        {errorState && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 space-y-2">
            <div className="font-semibold">
              {isTe ? 'AI సేవ లోపం:' : 'Gemini AI Error:'}
            </div>
            <p>{errorState.message}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void executeAdvisorRequest(
                    errorState.retryPrompt,
                    errorState.retryPriorMessages,
                    errorState.retryOpts
                  )
                }
                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer disabled:opacity-50"
              >
                {isTe ? 'మళ్ళీ ప్రయత్నించండి' : 'Retry Gemini AI'}
              </button>
              {errorState.fallbackAvailable && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    void executeAdvisorRequest(
                      errorState.retryPrompt,
                      errorState.retryPriorMessages,
                      { ...errorState.retryOpts, forceFallback: true }
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A192F] hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  {isTe
                    ? 'ఆఫ్‌లైన్ రూల్-బేస్డ్ ఇంజిన్ ఉపయోగించండి'
                    : 'Use Local Rule-Based Engine'}
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
        </div>
      </div>

      {/* Fixed Bottom Chat Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(inputValue);
        }}
        className="border-t border-slate-200 bg-white px-4 py-3 sm:px-8 sm:py-3.5"
      >
        <div className="mx-auto w-full max-w-5xl">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={copy.advisor.inputPlaceholder}
              className="flex-1 rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none transition-colors"
            />

            <button
              type="button"
              onClick={toggleVoiceInput}
              title={speechSupported ? copy.advisor.voiceStart : copy.advisor.voiceUnsupported}
              aria-label={listening ? copy.advisor.voiceStop : copy.advisor.voiceStart}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                listening
                  ? 'border-red-500 bg-red-50 text-red-600'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {listening ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
            </button>

            <button
              type="submit"
              disabled={loading || !inputValue.trim()}
              aria-label={copy.advisor.sendButton}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 sm:px-5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{isTe ? 'పంపు' : 'Send'}</span>
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1">
            <span>{voiceNote || copy.privacyGuardNotice}</span>
            {latestResponse && (
              <button
                type="button"
                onClick={handleRequestAlternative}
                disabled={loading}
                className="font-semibold text-blue-700 hover:underline cursor-pointer sm:hidden"
              >
                {copy.advisor.askAlternative} →
              </button>
            )}
          </div>
        </div>
      </form>

      <CardDetailsModal
        card={modalCard}
        language={language}
        isFavourite={modalCard ? favourites.includes(modalCard.id) : false}
        isCompared={modalCard ? compareIds.includes(modalCard.id) : false}
        onClose={() => setModalCard(null)}
        onToggleFavourite={onToggleFavourite}
        onToggleCompare={onToggleCompare}
        onAskAiAboutCard={handleAskAboutCard}
        onOpenCalculator={onOpenCalculator}
      />
    </div>
  );
};
