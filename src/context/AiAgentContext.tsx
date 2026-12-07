import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { useSetup } from './SetupContext';
import { aiAgentService, type AiReplyApiResponse } from '../services/aiAgentService';
import type {
  AiAgentConfig,
  AiConversationMode,
  AiConversationSummary,
} from '../types/crm';
import {
  buildAiConfigDocId,
  buildAiSummaryDocId,
  buildDefaultAiAgentConfig,
  pickRoundRobinSalesRep,
  sanitizeConversationKey,
  type AiChatTurn,
} from '../utils/aiSalesAgentLogic';

export interface RequestAiReplyInput {
  conversationKey?: string;
  channel: string;
  customerName?: string;
  lastCustomerMessage: string;
  messages?: AiChatTurn[];
  overrideConfig?: AiAgentConfig;
}

export interface RequestAiSummaryInput {
  conversationKey: string;
  entityType?: 'leads' | 'contacts' | 'deals' | 'inbox';
  entityId?: string;
  entityName?: string;
  channel: string;
  messages: AiChatTurn[];
}

export interface AiAgentContextValue {
  aiAgentConfig: AiAgentConfig;
  aiSummariesByKey: Record<string, AiConversationSummary>;
  saveAiAgentConfig: (patch: Partial<AiAgentConfig>) => Promise<AiAgentConfig>;
  getConversationMode: (conversationKey: string) => AiConversationMode;
  setConversationMode: (conversationKey: string, mode: AiConversationMode) => Promise<void>;
  requestAiDraftReply: (input: RequestAiReplyInput) => Promise<AiReplyApiResponse>;
  requestAiConversationSummary: (
    input: RequestAiSummaryInput
  ) => Promise<AiConversationSummary>;
  getConversationSummary: (conversationKey: string) => AiConversationSummary | null;
  getNextSalesRepName: () => string;
}

const AiAgentContext = createContext<AiAgentContextValue | null>(null);

const CONFIG_LS_PREFIX = 'riwaq_ai_agent_config_v1_';
const SUMMARIES_LS_PREFIX = 'riwaq_ai_conv_summaries_v1_';

function readLocalJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

export function AiAgentProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, currentUser, users, isPreviewMode, setSignals } = useAuth();
  const { currentOrgId, currentOrganization } = useSetup();

  const ownerId = firebaseUser?.uid || currentUser.uid || 'preview_owner';
  const isCloudMode = Boolean(firebaseUser && !isPreviewMode);

  const [allCloudConfigs, setAllCloudConfigs] = useState<AiAgentConfig[]>([]);
  const [allCloudSummaries, setAllCloudSummaries] = useState<AiConversationSummary[]>([]);
  const [localConfig, setLocalConfig] = useState<AiAgentConfig>(() => {
    const cached = readLocalJson<AiAgentConfig>(`${CONFIG_LS_PREFIX}${currentOrgId}`);
    return (
      cached && cached.org_id === currentOrgId
        ? cached
        : buildDefaultAiAgentConfig(ownerId, currentOrgId, currentOrganization.name)
    );
  });
  const [localSummaries, setLocalSummaries] = useState<AiConversationSummary[]>(() => {
    const cached = readLocalJson<AiConversationSummary[]>(`${SUMMARIES_LS_PREFIX}${currentOrgId}`);
    return Array.isArray(cached) ? cached.filter((s) => s.org_id === currentOrgId) : [];
  });

  const rrIndexRef = useRef<number>(0);

  // Sync local storage state whenever organization switches in Preview Mode
  useEffect(() => {
    if (isCloudMode) return;
    const cachedCfg = readLocalJson<AiAgentConfig>(`${CONFIG_LS_PREFIX}${currentOrgId}`);
    if (cachedCfg && cachedCfg.org_id === currentOrgId) {
      setLocalConfig(cachedCfg);
    } else {
      const def = buildDefaultAiAgentConfig(ownerId, currentOrgId, currentOrganization.name);
      setLocalConfig(def);
      writeLocalJson(`${CONFIG_LS_PREFIX}${currentOrgId}`, def);
    }

    const cachedSums = readLocalJson<AiConversationSummary[]>(
      `${SUMMARIES_LS_PREFIX}${currentOrgId}`
    );
    setLocalSummaries(
      Array.isArray(cachedSums) ? cachedSums.filter((s) => s.org_id === currentOrgId) : []
    );
  }, [currentOrgId, currentOrganization.name, isCloudMode, ownerId]);

  // Firestore real-time subscriptions in Cloud Mode
  useEffect(() => {
    if (!isCloudMode || !firebaseUser?.uid) return;
    const unsubCfg = aiAgentService.subscribeConfigs(firebaseUser.uid, (configs) => {
      setAllCloudConfigs(configs);
    });
    const unsubSum = aiAgentService.subscribeSummaries(firebaseUser.uid, (summaries) => {
      setAllCloudSummaries(summaries);
    });
    return () => {
      unsubCfg();
      unsubSum();
    };
  }, [firebaseUser?.uid, isCloudMode]);

  const activeCloudConfig = useMemo(
    () => allCloudConfigs.find((c) => c.org_id === currentOrgId) ?? null,
    [allCloudConfigs, currentOrgId]
  );

  const aiAgentConfig = useMemo<AiAgentConfig>(() => {
    if (isCloudMode) {
      return (
        activeCloudConfig ??
        buildDefaultAiAgentConfig(ownerId, currentOrgId, currentOrganization.name)
      );
    }
    return localConfig;
  }, [activeCloudConfig, currentOrgId, currentOrganization.name, isCloudMode, localConfig, ownerId]);

  const orgSummaries = useMemo(() => {
    const source = isCloudMode ? allCloudSummaries : localSummaries;
    return source.filter((s) => s.org_id === currentOrgId);
  }, [allCloudSummaries, currentOrgId, isCloudMode, localSummaries]);

  const aiSummariesByKey = useMemo<Record<string, AiConversationSummary>>(() => {
    const map: Record<string, AiConversationSummary> = {};
    for (const sum of orgSummaries) {
      map[sanitizeConversationKey(sum.conversation_key)] = sum;
    }
    return map;
  }, [orgSummaries]);

  const activeSalesRepNames = useMemo(() => {
    const active = users
      .filter((u) => u.status === 'active' && (!u.org_id || u.org_id === currentOrgId))
      .map((u) => u.fullName);
    return active.length > 0
      ? active
      : ['سلمان عبد العزيز القحطاني', 'سارة المنصور', 'نورة السبيعي', 'طارق الدوسري'];
  }, [currentOrgId, users]);

  const getNextSalesRepName = useCallback((): string => {
    const picked = pickRoundRobinSalesRep(activeSalesRepNames, rrIndexRef.current);
    rrIndexRef.current = picked.nextIndex;
    return picked.repName;
  }, [activeSalesRepNames]);

  const saveAiAgentConfig = useCallback(
    async (patch: Partial<AiAgentConfig>): Promise<AiAgentConfig> => {
      const now = new Date().toISOString();
      const isCreate = isCloudMode && !activeCloudConfig;
      const merged: AiAgentConfig = {
        ...aiAgentConfig,
        ...patch,
        id: buildAiConfigDocId(currentOrgId),
        ownerId,
        org_id: currentOrgId,
        enabledChannels: {
          ...aiAgentConfig.enabledChannels,
          ...(patch.enabledChannels || {}),
        },
        handoverRules: {
          ...aiAgentConfig.handoverRules,
          ...(patch.handoverRules || {}),
        },
        conversationModes: {
          ...aiAgentConfig.conversationModes,
          ...(patch.conversationModes || {}),
        },
        updatedAt: now,
        createdAt: aiAgentConfig.createdAt || now,
      };

      if (isCloudMode) {
        setAllCloudConfigs((prev) => {
          const exists = prev.some((c) => c.id === merged.id);
          return exists ? prev.map((c) => (c.id === merged.id ? merged : c)) : [merged, ...prev];
        });
        await aiAgentService.upsertConfig(merged, isCreate);
      } else {
        setLocalConfig(merged);
        writeLocalJson(`${CONFIG_LS_PREFIX}${currentOrgId}`, merged);
      }

      return merged;
    },
    [activeCloudConfig, aiAgentConfig, currentOrgId, isCloudMode, ownerId]
  );

  const getConversationMode = useCallback(
    (conversationKey: string): AiConversationMode => {
      const safeKey = sanitizeConversationKey(conversationKey);
      const explicit = aiAgentConfig.conversationModes?.[safeKey];
      if (explicit === 'manual' || explicit === 'ai_agent') {
        return explicit;
      }
      return aiAgentConfig.autoResponderEnabled ? 'ai_agent' : 'manual';
    },
    [aiAgentConfig]
  );

  const setConversationMode = useCallback(
    async (conversationKey: string, mode: AiConversationMode): Promise<void> => {
      const safeKey = sanitizeConversationKey(conversationKey);
      await saveAiAgentConfig({
        conversationModes: {
          ...(aiAgentConfig.conversationModes || {}),
          [safeKey]: mode,
        },
      });
    },
    [aiAgentConfig.conversationModes, saveAiAgentConfig]
  );

  const requestAiDraftReply = useCallback(
    async (input: RequestAiReplyInput): Promise<AiReplyApiResponse> => {
      const effectiveConfig = input.overrideConfig ?? aiAgentConfig;
      const result = await aiAgentService.generateReply({
        org_id: currentOrgId,
        channel: input.channel,
        customerName: input.customerName,
        lastCustomerMessage: input.lastCustomerMessage,
        messages: input.messages,
        agentConfig: effectiveConfig,
      });

      if (result.handover?.shouldHandover) {
        const assignedRep =
          result.handover.assignedRep ||
          (effectiveConfig.handoverRules.assignViaRoundRobin ? getNextSalesRepName() : null);

        if (assignedRep && !result.handover.assignedRep) {
          result.handover.assignedRep = assignedRep;
        }

        // Push a live CRM signal for handover visibility
        setSignals((prev) => [
          {
            id: `sig_ai_handover_${Date.now()}`,
            org_id: currentOrgId,
            title: `تحويل ذكي من وكيل AI (${input.customerName || 'عميل'})`,
            description: `${result.handover.reasonAr || 'رصد فرصة بيعية عالية'}${assignedRep ? ` — تم الإسناد الدوري إلى: ${assignedRep}` : ''}`,
            category: 'lead',
            timeLabel: 'الآن',
            unread: true,
            route: '/whatsapp-inbox',
          },
          ...prev.slice(0, 29),
        ]);
      }

      return result;
    },
    [aiAgentConfig, currentOrgId, getNextSalesRepName, setSignals]
  );

  const requestAiConversationSummary = useCallback(
    async (input: RequestAiSummaryInput): Promise<AiConversationSummary> => {
      const safeKey = sanitizeConversationKey(input.conversationKey);
      const response = await aiAgentService.summarizeConversation({
        org_id: currentOrgId,
        customerName: input.entityName,
        messages: input.messages,
      });

      const now = new Date().toISOString();
      const docId = buildAiSummaryDocId(currentOrgId, safeKey);
      const existingSummary = aiSummariesByKey[safeKey];

      const summaryDoc: AiConversationSummary = {
        id: docId,
        ownerId,
        org_id: currentOrgId,
        conversation_key: safeKey,
        entity_type: input.entityType ?? 'inbox',
        entity_id: input.entityId,
        entity_name: input.entityName,
        channel: input.channel || 'whatsapp',
        requirements: response.requirements,
        budget_or_size: response.budget_or_size,
        next_step: response.next_step,
        sentiment: response.sentiment,
        source_engine: response.engine,
        message_count: response.message_count,
        generated_at: now,
        createdAt: existingSummary?.createdAt || now,
        updatedAt: now,
      };

      if (isCloudMode) {
        setAllCloudSummaries((prev) => {
          const exists = prev.some((s) => s.id === docId);
          return exists
            ? prev.map((s) => (s.id === docId ? summaryDoc : s))
            : [summaryDoc, ...prev];
        });
        await aiAgentService.upsertSummary(summaryDoc, !existingSummary);
      } else {
        setLocalSummaries((prev) => {
          const next = prev.some((s) => s.id === docId)
            ? prev.map((s) => (s.id === docId ? summaryDoc : s))
            : [summaryDoc, ...prev];
          writeLocalJson(`${SUMMARIES_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }

      return summaryDoc;
    },
    [aiSummariesByKey, currentOrgId, isCloudMode, ownerId]
  );

  const getConversationSummary = useCallback(
    (conversationKey: string): AiConversationSummary | null => {
      const safeKey = sanitizeConversationKey(conversationKey);
      return aiSummariesByKey[safeKey] ?? null;
    },
    [aiSummariesByKey]
  );

  const value = useMemo<AiAgentContextValue>(
    () => ({
      aiAgentConfig,
      aiSummariesByKey,
      saveAiAgentConfig,
      getConversationMode,
      setConversationMode,
      requestAiDraftReply,
      requestAiConversationSummary,
      getConversationSummary,
      getNextSalesRepName,
    }),
    [
      aiAgentConfig,
      aiSummariesByKey,
      saveAiAgentConfig,
      getConversationMode,
      setConversationMode,
      requestAiDraftReply,
      requestAiConversationSummary,
      getConversationSummary,
      getNextSalesRepName,
    ]
  );

  return <AiAgentContext.Provider value={value}>{children}</AiAgentContext.Provider>;
}

export function useAiAgent(): AiAgentContextValue {
  const ctx = useContext(AiAgentContext);
  if (!ctx) {
    throw new Error('useAiAgent must be used inside AiAgentProvider');
  }
  return ctx;
}
