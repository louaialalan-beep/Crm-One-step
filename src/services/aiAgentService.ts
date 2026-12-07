import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AiAgentConfig,
  AiConversationSummary,
  AiSentiment,
} from '../types/crm';
import type { AiChatTurn, SmartHandoverDetection } from '../utils/aiSalesAgentLogic';
import { sanitizeConversationKey } from '../utils/aiSalesAgentLogic';

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeAiConfigPayload(config: AiAgentConfig): Record<string, unknown> {
  const safeModes: Record<string, 'manual' | 'ai_agent'> = {};
  const entries = Object.entries(config.conversationModes || {}).slice(-150);
  for (const [k, v] of entries) {
    if (v === 'manual' || v === 'ai_agent') {
      safeModes[sanitizeConversationKey(k)] = v;
    }
  }

  return stripUndefinedDeep({
    ownerId: config.ownerId,
    org_id: config.org_id,
    autoResponderEnabled: Boolean(config.autoResponderEnabled),
    autoResponderScope: config.autoResponderScope,
    enabledChannels: {
      whatsapp: Boolean(config.enabledChannels.whatsapp),
      instagram: Boolean(config.enabledChannels.instagram),
      messenger: Boolean(config.enabledChannels.messenger),
    },
    tone: config.tone,
    companyDescription: config.companyDescription.trim().slice(0, 2000),
    products: config.products.slice(0, 40).map((p, idx) => ({
      id: p.id || `prod_${idx + 1}`,
      name: p.name.trim().slice(0, 120),
      priceLabel: p.priceLabel.trim().slice(0, 80),
      summary: p.summary.trim().slice(0, 350),
    })),
    pricingFaq: config.pricingFaq.slice(0, 40).map((f, idx) => ({
      id: f.id || `faq_${idx + 1}`,
      question: f.question.trim().slice(0, 200),
      answer: f.answer.trim().slice(0, 500),
    })),
    handoverRules: {
      onHighBuyingIntent: Boolean(config.handoverRules.onHighBuyingIntent),
      onDiscountRequest: Boolean(config.handoverRules.onDiscountRequest),
      onExplicitHumanRequest: Boolean(config.handoverRules.onExplicitHumanRequest),
      assignViaRoundRobin: Boolean(config.handoverRules.assignViaRoundRobin),
    },
    conversationModes: safeModes,
  });
}

function sanitizeSummaryPayload(summary: AiConversationSummary): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: summary.ownerId,
    org_id: summary.org_id,
    conversation_key: sanitizeConversationKey(summary.conversation_key),
    entity_type: summary.entity_type,
    entity_id: summary.entity_id ? summary.entity_id.slice(0, 128) : undefined,
    entity_name: summary.entity_name ? summary.entity_name.slice(0, 160) : undefined,
    channel: summary.channel.slice(0, 40),
    requirements: summary.requirements.trim().slice(0, 500),
    budget_or_size: summary.budget_or_size.trim().slice(0, 400),
    next_step: summary.next_step.trim().slice(0, 500),
    sentiment: summary.sentiment,
    source_engine: summary.source_engine,
    message_count: Math.max(0, Math.min(5000, Math.round(summary.message_count || 0))),
    generated_at: summary.generated_at.slice(0, 60),
  });
}

export interface AiReplyApiResponse {
  reply: string;
  engine: 'gemini' | 'local_kb_fallback';
  model?: string;
  handover: SmartHandoverDetection & { assignedRep?: string | null };
  timestamp?: string;
  error?: string;
}

export interface AiSummarizeApiResponse {
  requirements: string;
  budget_or_size: string;
  next_step: string;
  sentiment: AiSentiment;
  engine: 'gemini' | 'local_kb_fallback';
  model?: string;
  message_count: number;
  timestamp?: string;
  error?: string;
}

export const aiAgentService = {
  subscribeConfigs(
    ownerId: string,
    onData: (configs: AiAgentConfig[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'ai_agent_configs'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AiAgentConfig, 'id'>),
        }));
        onData(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'ai_agent_configs');
      }
    );
  },

  subscribeSummaries(
    ownerId: string,
    onData: (summaries: AiConversationSummary[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'ai_conversation_summaries'),
      where('ownerId', '==', ownerId),
      limit(200)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AiConversationSummary, 'id'>),
        }));
        onData(items);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'ai_conversation_summaries');
      }
    );
  },

  async upsertConfig(config: AiAgentConfig, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeAiConfigPayload(config);
      const ref = doc(db, 'ai_agent_configs', config.id);
      if (isCreate) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          ref,
          {
            ...payload,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        isCreate ? OperationType.CREATE : OperationType.UPDATE,
        `ai_agent_configs/${config.id}`
      );
    }
  },

  async upsertSummary(summary: AiConversationSummary, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeSummaryPayload(summary);
      const ref = doc(db, 'ai_conversation_summaries', summary.id);
      if (isCreate) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(
          ref,
          {
            ...payload,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      handleFirestoreError(
        err,
        isCreate ? OperationType.CREATE : OperationType.UPDATE,
        `ai_conversation_summaries/${summary.id}`
      );
    }
  },

  async generateReply(params: {
    org_id: string;
    channel: string;
    customerName?: string;
    lastCustomerMessage: string;
    messages?: AiChatTurn[];
    agentConfig: AiAgentConfig;
  }): Promise<AiReplyApiResponse> {
    const res = await fetch('/api/ai/reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as AiReplyApiResponse;
    if (!res.ok) {
      throw new Error(data.error || 'فشل توليد الرد الذكي.');
    }
    return data;
  },

  async summarizeConversation(params: {
    org_id: string;
    customerName?: string;
    messages: AiChatTurn[];
  }): Promise<AiSummarizeApiResponse> {
    const res = await fetch('/api/ai/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as AiSummarizeApiResponse;
    if (!res.ok) {
      throw new Error(data.error || 'فشل تلخيص المحادثة.');
    }
    return data;
  },
};
