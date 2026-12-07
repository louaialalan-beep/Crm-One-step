import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
  UserCheck,
  UserRound,
  Zap,
  AlertTriangle,
  X,
} from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import type { AiConversationMode } from '../../types/crm';
import {
  AI_SENTIMENT_META,
  type AiChatTurn,
  type SmartHandoverDetection,
} from '../../utils/aiSalesAgentLogic';

export interface InChatAiCopilotProps {
  conversationKey: string;
  entityType: 'leads' | 'contacts' | 'deals' | 'inbox';
  entityId?: string;
  entityName?: string;
  channel: string;
  messages: AiChatTurn[];
  fallbackSnippet?: string;
  onInsertDraft: (draftText: string) => void;
  compact?: boolean;
}

export const InChatAiCopilot: React.FC<InChatAiCopilotProps> = ({
  conversationKey,
  entityType,
  entityId,
  entityName,
  channel,
  messages,
  fallbackSnippet,
  onInsertDraft,
  compact = false,
}) => {
  const {
    getConversationMode,
    setConversationMode,
    getConversationSummary,
    requestAiConversationSummary,
    requestAiDraftReply,
  } = useCrm();

  const [summarizing, setSummarizing] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [modeBusy, setModeBusy] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(true);
  const [handoverNotice, setHandoverNotice] = useState<
    (SmartHandoverDetection & { assignedRep?: string | null }) | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mode = getConversationMode(conversationKey);
  const summary = getConversationSummary(conversationKey);

  // Reset transient notices when switching to a different conversation
  useEffect(() => {
    setHandoverNotice(null);
    setErrorMsg(null);
  }, [conversationKey]);

  const effectiveMessages = useMemo<AiChatTurn[]>(() => {
    const cleaned = messages
      .filter((m) => m && typeof m.body === 'string' && m.body.trim().length > 0)
      .map((m) => ({
        direction: m.direction === 'outbound' ? ('outbound' as const) : ('inbound' as const),
        body: m.body.trim(),
        senderName: m.senderName,
        timestampLabel: m.timestampLabel,
      }));
    if (cleaned.length > 0) return cleaned;
    if (fallbackSnippet && fallbackSnippet.trim().length > 0) {
      return [
        {
          direction: 'inbound',
          body: fallbackSnippet.trim(),
          senderName: entityName || 'العميل',
          timestampLabel: 'الآن',
        },
      ];
    }
    return [];
  }, [entityName, fallbackSnippet, messages]);

  const lastCustomerMessage = useMemo(() => {
    for (let i = effectiveMessages.length - 1; i >= 0; i -= 1) {
      if (effectiveMessages[i].direction === 'inbound') {
        return effectiveMessages[i].body;
      }
    }
    if (effectiveMessages.length > 0) {
      return effectiveMessages[effectiveMessages.length - 1].body;
    }
    return 'مرحباً، أرغب بمعرفة تفاصيل الباقات والخدمات والأسعار المتاحة لديكم.';
  }, [effectiveMessages]);

  const handleSummarize = async () => {
    if (summarizing) return;
    setSummarizing(true);
    setErrorMsg(null);
    try {
      await requestAiConversationSummary({
        conversationKey,
        entityType,
        entityId,
        entityName,
        channel,
        messages: effectiveMessages,
      });
      setSummaryExpanded(true);
    } catch {
      setErrorMsg('تعذر توليد ملخص المحادثة حالياً، يرجى المحاولة مجدداً.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleDraftReply = async () => {
    if (drafting) return;
    setDrafting(true);
    setErrorMsg(null);
    try {
      const response = await requestAiDraftReply({
        conversationKey,
        channel,
        customerName: entityName,
        lastCustomerMessage,
        messages: effectiveMessages,
      });
      if (response.reply) {
        onInsertDraft(response.reply);
      }
      if (response.handover?.shouldHandover) {
        setHandoverNotice(response.handover);
      } else {
        setHandoverNotice(null);
      }
    } catch {
      setErrorMsg('تعذر اقتراح رد ذكي حالياً، يرجى المحاولة مجدداً.');
    } finally {
      setDrafting(false);
    }
  };

  const handleToggleMode = async (nextMode: AiConversationMode) => {
    if (modeBusy || mode === nextMode) return;
    setModeBusy(true);
    try {
      await setConversationMode(conversationKey, nextMode);
    } finally {
      setModeBusy(false);
    }
  };

  const sentimentMeta = summary ? AI_SENTIMENT_META[summary.sentiment] : null;

  return (
    <div
      data-ai-copilot="true"
      className="space-y-1.5"
    >
      {/* AI Conversation Summary Card */}
      {summary && sentimentMeta && (
        <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/75 px-2.5 py-2 text-[11px] text-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
              <span className="font-bold text-[#1E3A8A] truncate">
                ملخص المحادثة (AI)
              </span>
              <span
                className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${sentimentMeta.badgeClass}`}
              >
                {sentimentMeta.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              aria-expanded={summaryExpanded}
              aria-label={summaryExpanded ? 'طي ملخص الذكاء الاصطناعي' : 'توسيع ملخص الذكاء الاصطناعي'}
              className="inline-flex h-5 w-5 items-center justify-center rounded text-[#475569] hover:bg-[#DBEAFE] hover:text-[#1E3A8A] shrink-0"
            >
              {summaryExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {summaryExpanded && (
            <ul className="mt-1.5 space-y-1 pr-3 list-disc text-[11px] leading-relaxed text-[#334155]">
              <li>
                <strong className="text-[#0F172A]">متطلبات العميل:</strong> {summary.requirements}
              </li>
              <li>
                <strong className="text-[#0F172A]">الميزانية/الحجم:</strong>{' '}
                {summary.budget_or_size}
              </li>
              <li>
                <strong className="text-[#0F172A]">الخطوة المقترحة:</strong> {summary.next_step}
              </li>
            </ul>
          )}
        </div>
      )}

      {/* Smart Handover Alert Banner */}
      {handoverNotice?.shouldHandover && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-[11px] text-[#92400E]">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
            <span className="truncate">
              <strong>تحويل ذكي:</strong> {handoverNotice.reasonAr}
              {handoverNotice.assignedRep ? ` · إسناد: ${handoverNotice.assignedRep}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {mode === 'ai_agent' && (
              <button
                type="button"
                onClick={() => {
                  void handleToggleMode('manual');
                  setHandoverNotice(null);
                }}
                className="inline-flex items-center gap-1 rounded bg-[#D97706] px-2 py-0.5 text-[10px] font-bold text-[#FFFFFF] hover:bg-[#B45309]"
              >
                <UserCheck className="h-3 w-3" />
                <span>استلام يدوي</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setHandoverNotice(null)}
              aria-label="إغلاق تنبيه التحويل"
              className="rounded p-0.5 text-[#92400E] hover:bg-[#FEF3C7]"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Error Notice */}
      {errorMsg && (
        <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Sleek Copilot Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleSummarize()}
            disabled={summarizing}
            aria-label="تلخيص المحادثة (AI Summary)"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#FFFFFF] px-2 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
          >
            {summarizing ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Sparkles className="h-3 w-3" />
            )}
            <span>{summarizing ? 'جاري التلخيص...' : '✨ تلخيص المحادثة'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDraftReply()}
            disabled={drafting}
            aria-label="اقتراح رد ذكي (AI Draft Reply)"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 text-[11px] font-semibold text-[#047857] hover:bg-[#D1FAE5] disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
          >
            {drafting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Zap className="h-3 w-3" />
            )}
            <span>{drafting ? 'جاري الصياغة...' : '⚡ اقتراح رد ذكي'}</span>
          </button>
        </div>

        {/* Per-Conversation Mode Toggle: [يدوي | وكيل AI] */}
        <div
          className="inline-flex items-center gap-1.5 shrink-0"
          role="group"
          aria-label="وضع الرد للمحادثة"
        >
          {!compact && (
            <span className="text-[10.5px] font-semibold text-[#64748B] whitespace-nowrap">
              وضع الرد:
            </span>
          )}
          <div className="inline-flex items-center rounded-md border border-[#CBD5E1] bg-[#FFFFFF] p-0.5">
            <button
              type="button"
              disabled={modeBusy}
              aria-pressed={mode === 'manual'}
              aria-label="وضع الرد: يدوي"
              onClick={() => void handleToggleMode('manual')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                mode === 'manual'
                  ? 'bg-[#0F172A] text-[#FFFFFF]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <UserRound className="h-3 w-3" />
              <span>يدوي</span>
            </button>
            <button
              type="button"
              disabled={modeBusy}
              aria-pressed={mode === 'ai_agent'}
              aria-label="وضع الرد: وكيل AI"
              onClick={() => void handleToggleMode('ai_agent')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold transition-colors whitespace-nowrap ${
                mode === 'ai_agent'
                  ? 'bg-[#2563EB] text-[#FFFFFF]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Bot className="h-3 w-3" />
              <span>وكيل AI</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
