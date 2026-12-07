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
import { useLeadsContacts } from './LeadsContactsContext';
import { useDealsFinancial } from './DealsFinancialContext';
import {
  emailFirestoreService,
  type TestEmailConnectionResponse,
} from '../services/emailFirestoreService';
import type {
  EmailConnection,
  EmailProviderType,
  EmailSharingMode,
  EmailTemplate,
  EmailTemplateCategory,
  EmailTrackingEvent,
  TrackedEmailMessage,
} from '../types/crm';
import {
  appendEmailSignature,
  buildDefaultEmailConnection,
  buildDefaultEmailTemplates,
  buildEmailSignalNotification,
  buildTrackingUrls,
  calculateEmailScoreBoost,
  extractTemplateVariables,
  filterVisibleEmailsBySharingMode,
  normalizeSharingMode,
  sanitizeEmailDocId,
} from '../utils/emailSyncLogic';

export interface SaveEmailConnectionInput {
  id?: string;
  provider: EmailProviderType;
  account_email: string;
  from_name: string;
  imap_host: string;
  imap_port: number;
  imap_username: string;
  imap_use_ssl: boolean;
  imap_folder?: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username: string;
  smtp_use_tls: boolean;
  imapPasswordPlain?: string;
  smtpPasswordPlain?: string;
  oauthTokenPlain?: string;
  email_signature?: string;
  sharing_mode?: EmailSharingMode;
  sync_enabled?: boolean;
  sync_interval_minutes?: number;
}

export interface SaveEmailTemplateInput {
  id?: string;
  name: string;
  category: EmailTemplateCategory;
  subject: string;
  body_text: string;
}

export interface SendTrackedEmailInput {
  leadUid: string;
  leadId?: string;
  contactId?: string;
  dealId?: string;
  customerName?: string;
  toEmail: string;
  ccEmail?: string;
  bccEmail?: string;
  subject: string;
  bodyText: string;
  attachedQuoteId?: string;
  attachedQuoteNumber?: string;
  attachedQuoteAmount?: number;
  trackingEnabled?: boolean;
  includeSignature?: boolean;
  sharingModeOverride?: EmailSharingMode;
}

export interface EmailSyncContextValue {
  emailConnections: EmailConnection[];
  activeEmailConnection: EmailConnection;
  emailTemplates: EmailTemplate[];
  emailMessages: TrackedEmailMessage[];
  saveEmailConnection: (input: SaveEmailConnectionInput) => Promise<EmailConnection>;
  testEmailConnection: (
    input: Pick<
      SaveEmailConnectionInput,
      'provider' | 'imap_host' | 'imap_port' | 'imap_username' | 'smtp_host' | 'smtp_port' | 'smtp_username'
    >
  ) => Promise<TestEmailConnectionResponse>;
  updatePersonalEmailPrefs: (patch: {
    email_signature?: string;
    sharing_mode?: EmailSharingMode;
    sync_enabled?: boolean;
    sync_interval_minutes?: number;
  }) => Promise<EmailConnection>;
  deleteEmailConnection: (connectionId: string) => Promise<void>;
  saveEmailTemplate: (input: SaveEmailTemplateInput) => Promise<EmailTemplate>;
  deleteEmailTemplate: (templateId: string) => Promise<void>;
  sendTrackedEmail: (input: SendTrackedEmailInput) => Promise<TrackedEmailMessage>;
  syncInboundEmails: (entityContext?: {
    leadUid?: string;
    leadId?: string;
    contactId?: string;
    dealId?: string;
    customerName?: string;
    customerEmail?: string;
  }) => Promise<number>;
  triggerEmailTrackOpen: (emailId: string) => Promise<EmailTrackingEvent | null>;
  triggerEmailTrackClick: (emailId: string, targetPath?: string) => Promise<EmailTrackingEvent | null>;
  getEmailsForEntity: (params: {
    leadUid?: string;
    leadId?: string;
    contactId?: string;
    dealId?: string;
    customerEmail?: string;
  }) => TrackedEmailMessage[];
}

const EmailSyncContext = createContext<EmailSyncContextValue | null>(null);

const CONN_LS_PREFIX = 'riwaq_email_connections_v2_';
const TPL_LS_PREFIX = 'riwaq_email_templates_v2_';
const MSG_LS_PREFIX = 'riwaq_email_messages_v2_';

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
    // ignore quota issues
  }
}

function buildSeedEmailsForOrg(
  ownerId: string,
  orgId: string,
  userId: string,
  fromEmail: string
): TrackedEmailMessage[] {
  const now = Date.now();
  const safeOrg = sanitizeEmailDocId(orgId);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const msg1Id = `emsg_${safeOrg}_seed_1`;
  const msg2Id = `emsg_${safeOrg}_seed_2`;
  const urls1 = buildTrackingUrls(origin, msg1Id, '/quotes');

  return [
    {
      id: msg1Id,
      ownerId,
      org_id: orgId,
      lead_uid: 'RWQ-10482',
      deal_id: 'deal_1',
      customer_name: 'م. فيصل عبد الله العتيبي',
      direction: 'outbound',
      from_email: fromEmail,
      to_email: 'f.alotaibi@madar-tech.sa',
      subject: 'عرض السعر المعتمد لمنظومة رواق السحابية — (RWQ-10482)',
      body_text:
        'السلام عليكم م. فيصل،\n\nمرفق لكم عرض السعر الفني والمالي المعتمد متوافقاً مع الفوترة الإلكترونية ZATCA Phase 2. نسعد بمراجعتكم والرد بأي ملاحظات.',
      attached_quote_id: 'q_1',
      attached_quote_number: 'QT-2026-084',
      attached_quote_amount: 640000,
      tracking_enabled: true,
      tracking_pixel_url: urls1.pixelUrl,
      tracked_link_url: urls1.clickUrl,
      open_count: 2,
      click_count: 1,
      last_opened_at: new Date(now - 28 * 60 * 1000).toISOString(),
      last_clicked_at: new Date(now - 24 * 60 * 1000).toISOString(),
      sharing_mode: 'team_shared',
      sender_user_id: userId,
      folder: 'SENT',
      status: 'sent',
      createdAt: new Date(now - 1000 * 60 * 60 * 5).toISOString(),
      updatedAt: new Date(now - 24 * 60 * 1000).toISOString(),
    },
    {
      id: msg2Id,
      ownerId,
      org_id: orgId,
      lead_uid: 'RWQ-10482',
      deal_id: 'deal_1',
      customer_name: 'م. فيصل عبد الله العتيبي',
      direction: 'inbound',
      from_email: 'f.alotaibi@madar-tech.sa',
      to_email: fromEmail,
      subject: 'Re: عرض السعر المعتمد لمنظومة رواق السحابية — (RWQ-10482)',
      body_text:
        'وعليكم السلام، تم استلام عرض السعر ومراجعته مع الإدارة المالية. نرجو تأكيد جدول التدشين وتدريب الفريق خلال هذا الأسبوع.',
      tracking_enabled: false,
      open_count: 0,
      click_count: 0,
      sharing_mode: 'team_shared',
      sender_user_id: userId,
      folder: 'INBOX',
      status: 'received',
      in_reply_to: msg1Id,
      createdAt: new Date(now - 1000 * 60 * 60 * 2).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 2).toISOString(),
    },
  ];
}

export function EmailSyncProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, currentUser, isPreviewMode, setSignals } = useAuth();
  const { currentOrgId, currentOrganization } = useSetup();
  const { leads, updateLeadFields } = useLeadsContacts();
  const { deals, updateDealFields } = useDealsFinancial();

  const ownerId = firebaseUser?.uid || currentUser.uid || 'preview_owner';
  const currentUserId = currentUser.uid || ownerId;
  const isCloudMode = Boolean(firebaseUser && !isPreviewMode);

  const [cloudConnections, setCloudConnections] = useState<EmailConnection[]>([]);
  const [cloudTemplates, setCloudTemplates] = useState<EmailTemplate[]>([]);
  const [cloudMessages, setCloudMessages] = useState<TrackedEmailMessage[]>([]);

  const [localConnections, setLocalConnections] = useState<EmailConnection[]>(() => {
    const cached = readLocalJson<EmailConnection[]>(`${CONN_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cached) && cached.length > 0) {
      return cached.filter((c) => c.org_id === currentOrgId);
    }
    return [
      buildDefaultEmailConnection(
        ownerId,
        currentOrgId,
        currentUserId,
        currentUser.fullName,
        currentOrganization.name
      ),
    ];
  });

  const [localTemplates, setLocalTemplates] = useState<EmailTemplate[]>(() => {
    const cached = readLocalJson<EmailTemplate[]>(`${TPL_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cached) && cached.length > 0) {
      return cached.filter((t) => t.org_id === currentOrgId);
    }
    return buildDefaultEmailTemplates(ownerId, currentOrgId, currentUser.fullName);
  });

  const [localMessages, setLocalMessages] = useState<TrackedEmailMessage[]>(() => {
    const cached = readLocalJson<TrackedEmailMessage[]>(`${MSG_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cached) && cached.length > 0) {
      return cached.filter((m) => m.org_id === currentOrgId);
    }
    return buildSeedEmailsForOrg(ownerId, currentOrgId, currentUserId, 'sales@crm-one-step.sa');
  });

  const processedEventIdsRef = useRef<Set<string>>(new Set());
  const messagesRef = useRef<TrackedEmailMessage[]>([]);
  const leadsRef = useRef(leads);
  const dealsRef = useRef(deals);
  leadsRef.current = leads;
  dealsRef.current = deals;

  // Sync local storage when switching organization in Preview Mode
  useEffect(() => {
    if (isCloudMode) return;

    const cachedConns = readLocalJson<EmailConnection[]>(`${CONN_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cachedConns) && cachedConns.length > 0) {
      setLocalConnections(cachedConns.filter((c) => c.org_id === currentOrgId));
    } else {
      const defaults = [
        buildDefaultEmailConnection(
          ownerId,
          currentOrgId,
          currentUserId,
          currentUser.fullName,
          currentOrganization.name
        ),
      ];
      setLocalConnections(defaults);
      writeLocalJson(`${CONN_LS_PREFIX}${currentOrgId}`, defaults);
    }

    const cachedTpls = readLocalJson<EmailTemplate[]>(`${TPL_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cachedTpls) && cachedTpls.length > 0) {
      setLocalTemplates(cachedTpls.filter((t) => t.org_id === currentOrgId));
    } else {
      const defaults = buildDefaultEmailTemplates(ownerId, currentOrgId, currentUser.fullName);
      setLocalTemplates(defaults);
      writeLocalJson(`${TPL_LS_PREFIX}${currentOrgId}`, defaults);
    }

    const cachedMsgs = readLocalJson<TrackedEmailMessage[]>(`${MSG_LS_PREFIX}${currentOrgId}`);
    if (Array.isArray(cachedMsgs) && cachedMsgs.length > 0) {
      setLocalMessages(cachedMsgs.filter((m) => m.org_id === currentOrgId));
    } else {
      const seeded = buildSeedEmailsForOrg(
        ownerId,
        currentOrgId,
        currentUserId,
        'sales@crm-one-step.sa'
      );
      setLocalMessages(seeded);
      writeLocalJson(`${MSG_LS_PREFIX}${currentOrgId}`, seeded);
    }
  }, [currentOrgId, currentOrganization.name, currentUser.fullName, currentUserId, isCloudMode, ownerId]);

  // Firestore real-time subscriptions in Cloud Mode
  useEffect(() => {
    if (!isCloudMode || !firebaseUser?.uid) return;
    const unsubConn = emailFirestoreService.subscribeConnections(firebaseUser.uid, setCloudConnections);
    const unsubTpl = emailFirestoreService.subscribeTemplates(firebaseUser.uid, setCloudTemplates);
    const unsubMsg = emailFirestoreService.subscribeMessages(firebaseUser.uid, setCloudMessages);
    return () => {
      unsubConn();
      unsubTpl();
      unsubMsg();
    };
  }, [firebaseUser?.uid, isCloudMode]);

  const orgConnections = useMemo(() => {
    const source = isCloudMode ? cloudConnections : localConnections;
    return source.filter((c) => c.org_id === currentOrgId);
  }, [cloudConnections, currentOrgId, isCloudMode, localConnections]);

  const activeEmailConnection = useMemo<EmailConnection>(() => {
    const own = orgConnections.find((c) => c.user_id === currentUserId);
    if (own) return own;
    if (orgConnections.length > 0) return orgConnections[0];
    return buildDefaultEmailConnection(
      ownerId,
      currentOrgId,
      currentUserId,
      currentUser.fullName,
      currentOrganization.name
    );
  }, [
    currentOrgId,
    currentOrganization.name,
    currentUser.fullName,
    currentUserId,
    orgConnections,
    ownerId,
  ]);

  const orgTemplates = useMemo(() => {
    const source = isCloudMode ? cloudTemplates : localTemplates;
    const scoped = source.filter((t) => t.org_id === currentOrgId);
    if (scoped.length > 0) return scoped;
    return buildDefaultEmailTemplates(ownerId, currentOrgId, currentUser.fullName);
  }, [cloudTemplates, currentOrgId, currentUser.fullName, isCloudMode, localTemplates, ownerId]);

  const orgMessages = useMemo(() => {
    const source = isCloudMode ? cloudMessages : localMessages;
    return source
      .filter((m) => m.org_id === currentOrgId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [cloudMessages, currentOrgId, isCloudMode, localMessages]);

  messagesRef.current = orgMessages;

  // Apply real-time tracking event (open/click) -> update Firestore/local counts, boost Lead/Deal score, push SignalsDrawer alert
  const applyTrackingEvent = useCallback(
    async (event: EmailTrackingEvent) => {
      if (!event || !event.eventId) return;
      if (processedEventIdsRef.current.has(event.eventId)) return;
      processedEventIdsRef.current.add(event.eventId);

      // Keep set bounded
      if (processedEventIdsRef.current.size > 400) {
        const recent = Array.from(processedEventIdsRef.current).slice(-200);
        processedEventIdsRef.current = new Set(recent);
      }

      const existingMsg = messagesRef.current.find((m) => m.id === event.emailId);
      const nowIso = event.occurredAt || new Date().toISOString();
      const nextOpenCount = Math.max(
        event.open_count || 0,
        (existingMsg?.open_count || 0) + (event.eventType === 'open' ? 1 : 0)
      );
      const nextClickCount = Math.max(
        event.click_count || 0,
        (existingMsg?.click_count || 0) + (event.eventType === 'click' ? 1 : 0)
      );

      let updatedMsg: TrackedEmailMessage | null = null;
      if (existingMsg) {
        updatedMsg = {
          ...existingMsg,
          open_count: nextOpenCount,
          click_count: nextClickCount,
          last_opened_at: event.eventType === 'open' ? nowIso : existingMsg.last_opened_at,
          last_clicked_at: event.eventType === 'click' ? nowIso : existingMsg.last_clicked_at,
          updatedAt: nowIso,
        };

        if (isCloudMode) {
          setCloudMessages((prev) =>
            prev.map((m) => (m.id === updatedMsg!.id ? updatedMsg! : m))
          );
          await emailFirestoreService.upsertMessage(updatedMsg, false);
        } else {
          setLocalMessages((prev) => {
            const next = prev.map((m) => (m.id === updatedMsg!.id ? updatedMsg! : m));
            writeLocalJson(`${MSG_LS_PREFIX}${currentOrgId}`, next);
            return next;
          });
        }
      }

      const targetLeadId = event.lead_id || updatedMsg?.lead_id;
      const targetLeadUid = event.lead_uid || updatedMsg?.lead_uid;
      const targetDealId = event.deal_id || updatedMsg?.deal_id;
      const hasQuote = Boolean(
        event.has_quote_attachment || updatedMsg?.attached_quote_id || updatedMsg?.attached_quote_number
      );

      let scoreDelta = 0;

      // Boost linked Lead AI Score
      const matchedLead = leadsRef.current.find(
        (l) =>
          (targetLeadId && l.id === targetLeadId) ||
          (targetLeadUid && (l.unique_id === targetLeadUid || l.leadUniqueId === targetLeadUid))
      );
      if (matchedLead) {
        const boost = calculateEmailScoreBoost(matchedLead.aiScore ?? 65, event.eventType, hasQuote);
        if (boost.delta > 0) {
          scoreDelta = Math.max(scoreDelta, boost.delta);
          void updateLeadFields(matchedLead.id, { aiScore: boost.nextScore });
        }
      }

      // Boost linked Deal probability
      const matchedDeal = dealsRef.current.find(
        (d) =>
          (targetDealId && d.id === targetDealId) ||
          (targetLeadUid && d.leadUniqueId === targetLeadUid)
      );
      if (matchedDeal) {
        const boost = calculateEmailScoreBoost(
          matchedDeal.probability ?? 50,
          event.eventType,
          hasQuote
        );
        if (boost.delta > 0) {
          scoreDelta = Math.max(scoreDelta, boost.delta);
          void updateDealFields(matchedDeal.id, { probability: boost.nextScore });
        }
      }

      const enrichedEvent: EmailTrackingEvent = {
        ...event,
        org_id: event.org_id || currentOrgId,
        lead_uid: targetLeadUid,
        lead_id: matchedLead?.id || targetLeadId,
        contact_id: event.contact_id || updatedMsg?.contact_id,
        deal_id: matchedDeal?.id || targetDealId,
        customer_name:
          event.customer_name ||
          updatedMsg?.customer_name ||
          matchedLead?.fullName ||
          matchedDeal?.accountName ||
          'العميل',
        subject: event.subject || updatedMsg?.subject,
        has_quote_attachment: hasQuote,
        quote_number: event.quote_number || updatedMsg?.attached_quote_number,
        open_count: nextOpenCount,
        click_count: nextClickCount,
      };

      const signal = buildEmailSignalNotification(enrichedEvent, scoreDelta);
      setSignals((prev) => [signal, ...prev.slice(0, 39)]);
    },
    [currentOrgId, isCloudMode, setSignals, updateDealFields, updateLeadFields]
  );

  // Subscribe to real-time SSE tracking stream from server.ts for this org_id
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    let closed = false;
    let source: EventSource | null = null;

    try {
      source = new EventSource(
        `/api/email/tracking/stream?org_id=${encodeURIComponent(currentOrgId)}`
      );
      source.addEventListener('email_signal', (evt) => {
        if (closed) return;
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as EmailTrackingEvent;
          if (!parsed.org_id || parsed.org_id === currentOrgId) {
            void applyTrackingEvent(parsed);
          }
        } catch {
          // ignore malformed event
        }
      });
    } catch {
      // ignore if SSE unavailable
    }

    return () => {
      closed = true;
      source?.close();
    };
  }, [applyTrackingEvent, currentOrgId]);

  const saveEmailConnection = useCallback(
    async (input: SaveEmailConnectionInput): Promise<EmailConnection> => {
      const now = new Date().toISOString();
      const targetId =
        input.id ||
        `econn_${sanitizeEmailDocId(currentOrgId)}_${sanitizeEmailDocId(currentUserId)}_${sanitizeEmailDocId(input.provider)}`;
      const existing = orgConnections.find((c) => c.id === targetId);

      let encryptedImap = existing?.encrypted_imap_secret;
      let encryptedSmtp = existing?.encrypted_smtp_secret;
      let encryptedOauth = existing?.encrypted_oauth_token;

      if (input.imapPasswordPlain || input.smtpPasswordPlain || input.oauthTokenPlain) {
        const enc = await emailFirestoreService.encryptCredentials({
          imapPassword: input.imapPasswordPlain,
          smtpPassword: input.smtpPasswordPlain,
          oauthToken: input.oauthTokenPlain,
        });
        if (enc.encrypted_imap_secret) encryptedImap = enc.encrypted_imap_secret;
        if (enc.encrypted_smtp_secret) encryptedSmtp = enc.encrypted_smtp_secret;
        if (enc.encrypted_oauth_token) encryptedOauth = enc.encrypted_oauth_token;
      }

      const nextConn: EmailConnection = {
        id: targetId,
        ownerId,
        org_id: currentOrgId,
        user_id: existing?.user_id || currentUserId,
        user_name: existing?.user_name || currentUser.fullName,
        provider: input.provider,
        account_email: input.account_email.trim(),
        from_name: input.from_name.trim() || currentUser.fullName,
        imap_host: input.imap_host.trim(),
        imap_port: Number(input.imap_port) || 993,
        imap_username: input.imap_username.trim() || input.account_email.trim(),
        imap_use_ssl: Boolean(input.imap_use_ssl),
        imap_folder: (input.imap_folder || 'INBOX').trim(),
        smtp_host: input.smtp_host.trim(),
        smtp_port: Number(input.smtp_port) || 587,
        smtp_username: input.smtp_username.trim() || input.account_email.trim(),
        smtp_use_tls: Boolean(input.smtp_use_tls),
        encrypted_imap_secret: encryptedImap,
        encrypted_smtp_secret: encryptedSmtp,
        encrypted_oauth_token: encryptedOauth,
        has_credentials: Boolean(
          encryptedImap || encryptedSmtp || encryptedOauth || existing?.has_credentials
        ),
        email_signature:
          input.email_signature !== undefined
            ? input.email_signature
            : existing?.email_signature ?? activeEmailConnection.email_signature,
        sharing_mode: normalizeSharingMode(
          input.sharing_mode ?? existing?.sharing_mode ?? activeEmailConnection.sharing_mode
        ),
        sync_enabled: input.sync_enabled ?? existing?.sync_enabled ?? true,
        sync_interval_minutes: input.sync_interval_minutes ?? existing?.sync_interval_minutes ?? 5,
        status: 'connected',
        last_synced_at: now,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      if (isCloudMode) {
        setCloudConnections((prev) => {
          const has = prev.some((c) => c.id === nextConn.id);
          return has ? prev.map((c) => (c.id === nextConn.id ? nextConn : c)) : [nextConn, ...prev];
        });
        await emailFirestoreService.upsertConnection(nextConn, !existing);
      } else {
        setLocalConnections((prev) => {
          const has = prev.some((c) => c.id === nextConn.id);
          const next = has
            ? prev.map((c) => (c.id === nextConn.id ? nextConn : c))
            : [nextConn, ...prev];
          writeLocalJson(`${CONN_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }

      return nextConn;
    },
    [
      activeEmailConnection.email_signature,
      activeEmailConnection.sharing_mode,
      currentOrgId,
      currentUser.fullName,
      currentUserId,
      isCloudMode,
      orgConnections,
      ownerId,
    ]
  );

  const testEmailConnection = useCallback(
    async (
      input: Pick<
        SaveEmailConnectionInput,
        'provider' | 'imap_host' | 'imap_port' | 'imap_username' | 'smtp_host' | 'smtp_port' | 'smtp_username'
      >
    ) => {
      return emailFirestoreService.testConnection(input);
    },
    []
  );

  const updatePersonalEmailPrefs = useCallback(
    async (patch: {
      email_signature?: string;
      sharing_mode?: EmailSharingMode;
      sync_enabled?: boolean;
      sync_interval_minutes?: number;
    }): Promise<EmailConnection> => {
      const target = activeEmailConnection;
      return saveEmailConnection({
        id: target.id,
        provider: target.provider,
        account_email: target.account_email,
        from_name: target.from_name,
        imap_host: target.imap_host,
        imap_port: target.imap_port,
        imap_username: target.imap_username,
        imap_use_ssl: target.imap_use_ssl,
        imap_folder: target.imap_folder,
        smtp_host: target.smtp_host,
        smtp_port: target.smtp_port,
        smtp_username: target.smtp_username,
        smtp_use_tls: target.smtp_use_tls,
        email_signature: patch.email_signature ?? target.email_signature,
        sharing_mode: patch.sharing_mode ?? target.sharing_mode,
        sync_enabled: patch.sync_enabled ?? target.sync_enabled,
        sync_interval_minutes: patch.sync_interval_minutes ?? target.sync_interval_minutes,
      });
    },
    [activeEmailConnection, saveEmailConnection]
  );

  const deleteEmailConnection = useCallback(
    async (connectionId: string): Promise<void> => {
      if (isCloudMode) {
        setCloudConnections((prev) => prev.filter((c) => c.id !== connectionId));
        await emailFirestoreService.deleteConnection(connectionId);
      } else {
        setLocalConnections((prev) => {
          const next = prev.filter((c) => c.id !== connectionId);
          writeLocalJson(`${CONN_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }
    },
    [currentOrgId, isCloudMode]
  );

  const saveEmailTemplate = useCallback(
    async (input: SaveEmailTemplateInput): Promise<EmailTemplate> => {
      const now = new Date().toISOString();
      const targetId =
        input.id || `etpl_${sanitizeEmailDocId(currentOrgId)}_${Date.now()}`;
      const existing = orgTemplates.find((t) => t.id === targetId);
      const isCreate = !existing || (isCloudMode && !cloudTemplates.some((t) => t.id === targetId));

      const nextTpl: EmailTemplate = {
        id: targetId,
        ownerId,
        org_id: currentOrgId,
        name: input.name.trim(),
        category: input.category,
        subject: input.subject.trim(),
        body_text: input.body_text.trim(),
        variables: extractTemplateVariables(`${input.subject} ${input.body_text}`),
        created_by_name: existing?.created_by_name || currentUser.fullName,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      if (isCloudMode) {
        setCloudTemplates((prev) => {
          const has = prev.some((t) => t.id === nextTpl.id);
          return has ? prev.map((t) => (t.id === nextTpl.id ? nextTpl : t)) : [nextTpl, ...prev];
        });
        await emailFirestoreService.upsertTemplate(nextTpl, isCreate);
      } else {
        setLocalTemplates((prev) => {
          const base = prev.length > 0 ? prev : orgTemplates;
          const has = base.some((t) => t.id === nextTpl.id);
          const next = has
            ? base.map((t) => (t.id === nextTpl.id ? nextTpl : t))
            : [nextTpl, ...base];
          writeLocalJson(`${TPL_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }

      return nextTpl;
    },
    [cloudTemplates, currentOrgId, currentUser.fullName, isCloudMode, orgTemplates, ownerId]
  );

  const deleteEmailTemplate = useCallback(
    async (templateId: string): Promise<void> => {
      if (isCloudMode) {
        setCloudTemplates((prev) => prev.filter((t) => t.id !== templateId));
        await emailFirestoreService.deleteTemplate(templateId);
      } else {
        setLocalTemplates((prev) => {
          const next = prev.filter((t) => t.id !== templateId);
          writeLocalJson(`${TPL_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }
    },
    [currentOrgId, isCloudMode]
  );

  const sendTrackedEmail = useCallback(
    async (input: SendTrackedEmailInput): Promise<TrackedEmailMessage> => {
      const now = new Date().toISOString();
      const emailId = `emsg_${sanitizeEmailDocId(currentOrgId)}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const trackingEnabled = input.trackingEnabled !== false;
      const targetQuotePath = input.attachedQuoteId
        ? `/quotes?highlight=${encodeURIComponent(input.attachedQuoteId)}`
        : input.dealId
          ? `/deals/${encodeURIComponent(input.dealId)}`
          : '/quotes';

      const trackingUrls = trackingEnabled
        ? buildTrackingUrls(origin, emailId, targetQuotePath)
        : null;

      const finalBody =
        input.includeSignature !== false
          ? appendEmailSignature(input.bodyText, activeEmailConnection.email_signature)
          : input.bodyText.trim();

      const msg: TrackedEmailMessage = {
        id: emailId,
        ownerId,
        org_id: currentOrgId,
        lead_uid: input.leadUid || 'RWQ-00000',
        lead_id: input.leadId,
        contact_id: input.contactId,
        deal_id: input.dealId,
        customer_name: input.customerName,
        direction: 'outbound',
        from_email: activeEmailConnection.account_email,
        to_email: input.toEmail.trim(),
        cc_email: input.ccEmail?.trim() || undefined,
        bcc_email: input.bccEmail?.trim() || undefined,
        subject: input.subject.trim(),
        body_text: finalBody,
        attached_quote_id: input.attachedQuoteId,
        attached_quote_number: input.attachedQuoteNumber,
        attached_quote_amount: input.attachedQuoteAmount,
        tracking_enabled: trackingEnabled,
        tracking_pixel_url: trackingUrls?.pixelUrl,
        tracked_link_url: trackingUrls?.clickUrl,
        open_count: 0,
        click_count: 0,
        sharing_mode: normalizeSharingMode(
          input.sharingModeOverride ?? activeEmailConnection.sharing_mode
        ),
        sender_user_id: currentUserId,
        folder: 'SENT',
        status: 'sent',
        message_id_header: `<${emailId}@riwaq.crm>`,
        createdAt: now,
        updatedAt: now,
      };

      if (isCloudMode) {
        setCloudMessages((prev) => [msg, ...prev]);
        await emailFirestoreService.upsertMessage(msg, true);
      } else {
        setLocalMessages((prev) => {
          const next = [msg, ...prev];
          writeLocalJson(`${MSG_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }

      if (trackingEnabled) {
        await emailFirestoreService.registerTracking({
          emailId: msg.id,
          org_id: currentOrgId,
          lead_uid: msg.lead_uid,
          lead_id: msg.lead_id,
          contact_id: msg.contact_id,
          deal_id: msg.deal_id,
          customer_name: msg.customer_name,
          subject: msg.subject,
          has_quote_attachment: Boolean(msg.attached_quote_id || msg.attached_quote_number),
          quote_number: msg.attached_quote_number,
        });
      }

      return msg;
    },
    [activeEmailConnection, currentOrgId, currentUserId, isCloudMode, ownerId]
  );

  const syncInboundEmails = useCallback(
    async (entityContext?: {
      leadUid?: string;
      leadId?: string;
      contactId?: string;
      dealId?: string;
      customerName?: string;
      customerEmail?: string;
    }): Promise<number> => {
      const now = new Date().toISOString();
      await updatePersonalEmailPrefs({
        sync_enabled: activeEmailConnection.sync_enabled,
      });

      if (!entityContext?.customerEmail) {
        return 0;
      }

      const inboundId = `emsg_${sanitizeEmailDocId(currentOrgId)}_in_${Date.now()}`;
      const inboundMsg: TrackedEmailMessage = {
        id: inboundId,
        ownerId,
        org_id: currentOrgId,
        lead_uid: entityContext.leadUid || 'RWQ-00000',
        lead_id: entityContext.leadId,
        contact_id: entityContext.contactId,
        deal_id: entityContext.dealId,
        customer_name: entityContext.customerName,
        direction: 'inbound',
        from_email: entityContext.customerEmail,
        to_email: activeEmailConnection.account_email,
        subject: `رد وارد بخصوص ملف (${entityContext.leadUid || 'CRM'})`,
        body_text:
          'شكراً لتواصلكم السريع، تم استلام الرسالة وسنقوم بمراجعة البنود مع الفريق واعتماد الخطوة التالية غداً.',
        tracking_enabled: false,
        open_count: 0,
        click_count: 0,
        sharing_mode: activeEmailConnection.sharing_mode,
        sender_user_id: currentUserId,
        folder: 'INBOX',
        status: 'received',
        createdAt: now,
        updatedAt: now,
      };

      if (isCloudMode) {
        setCloudMessages((prev) => [inboundMsg, ...prev]);
        await emailFirestoreService.upsertMessage(inboundMsg, true);
      } else {
        setLocalMessages((prev) => {
          const next = [inboundMsg, ...prev];
          writeLocalJson(`${MSG_LS_PREFIX}${currentOrgId}`, next);
          return next;
        });
      }

      return 1;
    },
    [
      activeEmailConnection,
      currentOrgId,
      currentUserId,
      isCloudMode,
      ownerId,
      updatePersonalEmailPrefs,
    ]
  );

  const triggerEmailTrackOpen = useCallback(
    async (emailId: string): Promise<EmailTrackingEvent | null> => {
      const targetMsg = messagesRef.current.find((m) => m.id === emailId);
      if (targetMsg) {
        await emailFirestoreService.registerTracking({
          emailId: targetMsg.id,
          org_id: currentOrgId,
          lead_uid: targetMsg.lead_uid,
          lead_id: targetMsg.lead_id,
          contact_id: targetMsg.contact_id,
          deal_id: targetMsg.deal_id,
          customer_name: targetMsg.customer_name,
          subject: targetMsg.subject,
          has_quote_attachment: Boolean(
            targetMsg.attached_quote_id || targetMsg.attached_quote_number
          ),
          quote_number: targetMsg.attached_quote_number,
        });
      }
      const event = await emailFirestoreService.triggerTrackOpen(emailId, currentOrgId);
      if (event) {
        await applyTrackingEvent(event);
      }
      return event;
    },
    [applyTrackingEvent, currentOrgId]
  );

  const triggerEmailTrackClick = useCallback(
    async (emailId: string, targetPath = '/quotes'): Promise<EmailTrackingEvent | null> => {
      const targetMsg = messagesRef.current.find((m) => m.id === emailId);
      if (targetMsg) {
        await emailFirestoreService.registerTracking({
          emailId: targetMsg.id,
          org_id: currentOrgId,
          lead_uid: targetMsg.lead_uid,
          lead_id: targetMsg.lead_id,
          contact_id: targetMsg.contact_id,
          deal_id: targetMsg.deal_id,
          customer_name: targetMsg.customer_name,
          subject: targetMsg.subject,
          has_quote_attachment: Boolean(
            targetMsg.attached_quote_id || targetMsg.attached_quote_number
          ),
          quote_number: targetMsg.attached_quote_number,
        });
      }
      const event = await emailFirestoreService.triggerTrackClick(
        emailId,
        currentOrgId,
        targetPath
      );
      if (event) {
        await applyTrackingEvent(event);
      }
      return event;
    },
    [applyTrackingEvent, currentOrgId]
  );

  const getEmailsForEntity = useCallback(
    (params: {
      leadUid?: string;
      leadId?: string;
      contactId?: string;
      dealId?: string;
      customerEmail?: string;
    }): TrackedEmailMessage[] => {
      const normalizedEmail = params.customerEmail?.trim().toLowerCase();
      const matched = orgMessages.filter((msg) => {
        if (params.leadUid && msg.lead_uid === params.leadUid) return true;
        if (params.leadId && msg.lead_id === params.leadId) return true;
        if (params.contactId && msg.contact_id === params.contactId) return true;
        if (params.dealId && msg.deal_id === params.dealId) return true;
        if (
          normalizedEmail &&
          (msg.from_email.toLowerCase() === normalizedEmail ||
            msg.to_email.toLowerCase() === normalizedEmail)
        ) {
          return true;
        }
        return false;
      });

      return filterVisibleEmailsBySharingMode(matched, currentUserId);
    },
    [currentUserId, orgMessages]
  );

  const value = useMemo<EmailSyncContextValue>(
    () => ({
      emailConnections: orgConnections.length > 0 ? orgConnections : [activeEmailConnection],
      activeEmailConnection,
      emailTemplates: orgTemplates,
      emailMessages: orgMessages,
      saveEmailConnection,
      testEmailConnection,
      updatePersonalEmailPrefs,
      deleteEmailConnection,
      saveEmailTemplate,
      deleteEmailTemplate,
      sendTrackedEmail,
      syncInboundEmails,
      triggerEmailTrackOpen,
      triggerEmailTrackClick,
      getEmailsForEntity,
    }),
    [
      activeEmailConnection,
      deleteEmailConnection,
      deleteEmailTemplate,
      getEmailsForEntity,
      orgConnections,
      orgMessages,
      orgTemplates,
      saveEmailConnection,
      saveEmailTemplate,
      sendTrackedEmail,
      syncInboundEmails,
      testEmailConnection,
      triggerEmailTrackClick,
      triggerEmailTrackOpen,
      updatePersonalEmailPrefs,
    ]
  );

  return <EmailSyncContext.Provider value={value}>{children}</EmailSyncContext.Provider>;
}

export function useEmailSync(): EmailSyncContextValue {
  const ctx = useContext(EmailSyncContext);
  if (!ctx) {
    throw new Error('useEmailSync must be used inside EmailSyncProvider');
  }
  return ctx;
}
