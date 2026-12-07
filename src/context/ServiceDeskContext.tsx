import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PREVIEW_OWNER_ID, useAuth } from './AuthContext';
import { useSetup } from './SetupContext';
import { useLeadsContacts } from './LeadsContactsContext';
import { useDealsFinancial } from './DealsFinancialContext';
import { serviceDeskFirestoreService } from '../services/serviceDeskFirestoreService';
import type {
  CaseComment,
  CaseCommentVisibility,
  CaseOrigin,
  CasePriority,
  CaseStatus,
  SlaPolicy,
  SlaPolicyTargets,
  SupportCase,
  WebformAssignmentMode,
  WebformDefinition,
  WebformFieldConfig,
  WebformType,
} from '../types/crm';
import {
  buildDefaultSlaPolicy,
  buildDefaultWebforms,
  buildSeedCaseComments,
  buildSeedSupportCases,
  buildSlaBreachSignal,
  buildWebformSubmissionSignal,
  calculateSlaDueAt,
  evaluateSlaStatus,
  generateCaseNumber,
  sanitizeSafeRedirectUrl,
  sanitizeServiceDocId,
} from '../utils/serviceDeskLogic';

export interface SaveWebformInput {
  id?: string;
  name: string;
  description?: string;
  form_type: WebformType;
  active: boolean;
  fields: WebformFieldConfig[];
  assignment_mode: WebformAssignmentMode;
  assigned_owner_name?: string;
  auto_response_email: boolean;
  auto_response_whatsapp: boolean;
  auto_response_message?: string;
  thank_you_message: string;
  redirect_url?: string;
  honeypot_enabled: boolean;
  primary_color?: string;
}

export interface CreateSupportCaseInput {
  subject: string;
  description?: string;
  priority: CasePriority;
  status?: CaseStatus;
  origin?: CaseOrigin;
  category?: string;
  owner_name?: string;
  contact_id?: string;
  contact_name: string;
  contact_email?: string;
  contact_phone?: string;
  account_id?: string;
  account_name?: string;
  deal_id?: string;
  deal_title?: string;
  lead_unique_id?: string;
}

export interface AddCaseCommentInput {
  case_id: string;
  visibility: CaseCommentVisibility;
  body: string;
  author_role?: 'agent' | 'customer' | 'system';
  author_name?: string;
}

export interface SaveSlaPolicyInput {
  name: string;
  active: boolean;
  targets_hours: SlaPolicyTargets;
  auto_escalate_on_breach: boolean;
  escalation_owner_name: string;
  warning_threshold_percent: number;
}

export interface ServiceDeskContextValue {
  webforms: WebformDefinition[];
  cases: SupportCase[];
  caseComments: CaseComment[];
  slaPolicy: SlaPolicy;
  saveWebform: (input: SaveWebformInput) => Promise<WebformDefinition>;
  deleteWebform: (formId: string) => Promise<void>;
  toggleWebformActive: (formId: string, active: boolean) => Promise<void>;
  createSupportCase: (input: CreateSupportCaseInput) => Promise<SupportCase>;
  updateSupportCase: (
    caseId: string,
    patch: Partial<
      Pick<
        SupportCase,
        'subject' | 'description' | 'status' | 'priority' | 'owner_name' | 'category' | 'sla_escalated_at'
      >
    >
  ) => Promise<void>;
  deleteSupportCase: (caseId: string) => Promise<void>;
  addCaseComment: (input: AddCaseCommentInput) => Promise<CaseComment>;
  saveSlaPolicy: (input: SaveSlaPolicyInput) => Promise<SlaPolicy>;
  getCaseComments: (caseId: string) => CaseComment[];
  getCasesForContact: (contactId?: string, email?: string) => SupportCase[];
  getCasesForAccount: (accountId?: string) => SupportCase[];
  getCasesForDeal: (dealId?: string) => SupportCase[];
}

const ServiceDeskContext = createContext<ServiceDeskContextValue | null>(null);
const LOCAL_STORAGE_PREFIX = 'riwaq_service_desk_v2_';

interface PreviewServiceDeskStorage {
  webforms: WebformDefinition[];
  cases: SupportCase[];
  comments: CaseComment[];
  slaPolicy: SlaPolicy;
}

function loadPreviewServiceDesk(
  ownerId: string,
  orgId: string,
  orgName: string
): PreviewServiceDeskStorage {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${orgId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PreviewServiceDeskStorage>;
      if (
        Array.isArray(parsed.webforms) &&
        Array.isArray(parsed.cases) &&
        Array.isArray(parsed.comments) &&
        parsed.slaPolicy
      ) {
        return {
          webforms: parsed.webforms,
          cases: parsed.cases,
          comments: parsed.comments,
          slaPolicy: parsed.slaPolicy,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const slaPolicy = buildDefaultSlaPolicy(ownerId, orgId);
  return {
    webforms: buildDefaultWebforms(ownerId, orgId, orgName),
    cases: buildSeedSupportCases(ownerId, orgId, slaPolicy),
    comments: buildSeedCaseComments(ownerId, orgId),
    slaPolicy,
  };
}

function savePreviewServiceDesk(orgId: string, state: PreviewServiceDeskStorage): void {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${orgId}`, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function ServiceDeskProvider({ children }: { children: React.ReactNode }) {
  const { firebaseUser, currentUser, isPreviewMode, users, setSignals } = useAuth();
  const { currentOrgId, currentOrganization } = useSetup();
  const { contacts, createLead } = useLeadsContacts();
  const { quotes, invoices } = useDealsFinancial();

  const ownerId = firebaseUser?.uid || PREVIEW_OWNER_ID;
  const orgName = currentOrganization?.name || 'شركة رواق للتقنية';
  const isLiveFirestore = Boolean(firebaseUser) && !isPreviewMode;

  const [allWebforms, setAllWebforms] = useState<WebformDefinition[]>(() =>
    loadPreviewServiceDesk(ownerId, currentOrgId, orgName).webforms
  );
  const [allCases, setAllCases] = useState<SupportCase[]>(() =>
    loadPreviewServiceDesk(ownerId, currentOrgId, orgName).cases
  );
  const [allComments, setAllComments] = useState<CaseComment[]>(() =>
    loadPreviewServiceDesk(ownerId, currentOrgId, orgName).comments
  );
  const [allSlaPolicies, setAllSlaPolicies] = useState<SlaPolicy[]>(() => [
    loadPreviewServiceDesk(ownerId, currentOrgId, orgName).slaPolicy,
  ]);

  const seededLiveOrgsRef = useRef<Set<string>>(new Set());
  const processedEventIdsRef = useRef<Set<string>>(new Set());
  const escalatedSignalCaseIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isLiveFirestore) {
      const loaded = loadPreviewServiceDesk(ownerId, currentOrgId, orgName);
      setAllWebforms(loaded.webforms);
      setAllCases(loaded.cases);
      setAllComments(loaded.comments);
      setAllSlaPolicies([loaded.slaPolicy]);
      return;
    }

    const unsubForms = serviceDeskFirestoreService.subscribeWebforms(ownerId, (forms) => {
      setAllWebforms(forms);
    });
    const unsubCases = serviceDeskFirestoreService.subscribeCases(ownerId, (items) => {
      setAllCases(items);
    });
    const unsubComments = serviceDeskFirestoreService.subscribeCaseComments(ownerId, (items) => {
      setAllComments(items);
    });
    const unsubPolicies = serviceDeskFirestoreService.subscribeSlaPolicies(ownerId, (items) => {
      setAllSlaPolicies(items);
    });

    return () => {
      unsubForms();
      unsubCases();
      unsubComments();
      unsubPolicies();
    };
  }, [isLiveFirestore, ownerId, currentOrgId, orgName]);

  useEffect(() => {
    if (!isLiveFirestore) return;
    if (seededLiveOrgsRef.current.has(currentOrgId)) return;

    const timer = window.setTimeout(() => {
      if (seededLiveOrgsRef.current.has(currentOrgId)) return;
      seededLiveOrgsRef.current.add(currentOrgId);

      const hasOrgForms = allWebforms.some((wf) => wf.org_id === currentOrgId);
      const hasOrgPolicy = allSlaPolicies.some((p) => p.org_id === currentOrgId);
      const hasOrgCases = allCases.some((c) => c.org_id === currentOrgId);

      const defPolicy = buildDefaultSlaPolicy(ownerId, currentOrgId);
      if (!hasOrgPolicy) {
        void serviceDeskFirestoreService.upsertSlaPolicy(defPolicy, true);
      }
      if (!hasOrgForms) {
        for (const wf of buildDefaultWebforms(ownerId, currentOrgId, orgName)) {
          void serviceDeskFirestoreService.upsertWebform(wf, true);
        }
      }
      if (!hasOrgCases) {
        for (const sc of buildSeedSupportCases(ownerId, currentOrgId, defPolicy)) {
          void serviceDeskFirestoreService.upsertSupportCase(sc, true);
        }
        for (const cm of buildSeedCaseComments(ownerId, currentOrgId)) {
          void serviceDeskFirestoreService.createCaseComment(cm);
        }
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [isLiveFirestore, currentOrgId, ownerId, orgName, allWebforms, allSlaPolicies, allCases]);

  const webforms = useMemo(
    () =>
      allWebforms
        .filter((wf) => wf.org_id === currentOrgId)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
    [allWebforms, currentOrgId]
  );

  const cases = useMemo(
    () =>
      allCases
        .filter((c) => c.org_id === currentOrgId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [allCases, currentOrgId]
  );

  const caseComments = useMemo(
    () =>
      allComments
        .filter((cm) => cm.org_id === currentOrgId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [allComments, currentOrgId]
  );

  const slaPolicy = useMemo<SlaPolicy>(() => {
    const found = allSlaPolicies.find((p) => p.org_id === currentOrgId);
    return found || buildDefaultSlaPolicy(ownerId, currentOrgId);
  }, [allSlaPolicies, currentOrgId, ownerId]);

  useEffect(() => {
    if (isLiveFirestore) return;
    savePreviewServiceDesk(currentOrgId, {
      webforms,
      cases,
      comments: caseComments,
      slaPolicy,
    });
  }, [isLiveFirestore, currentOrgId, webforms, cases, caseComments, slaPolicy]);

  // Sync org catalog to backend so public /forms/:orgId/:formId and /portal/:orgId reflect live org state
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const contactEmailByAccountId = new Map<string, string>();
      const contactEmailById = new Map<string, string>();
      for (const ct of contacts) {
        if (ct.email) {
          contactEmailById.set(ct.id, ct.email.toLowerCase());
          if (ct.accountId && !contactEmailByAccountId.has(ct.accountId)) {
            contactEmailByAccountId.set(ct.accountId, ct.email.toLowerCase());
          }
        }
      }

      const activeReps = users
        .filter((u) => u.status === 'active')
        .map((u) => u.fullName)
        .filter(Boolean);

      const portalQuotes = quotes.map((q) => ({
        id: q.id,
        quoteNumber: q.quoteNumber,
        subject: q.subject || q.dealTitle || q.quoteNumber,
        accountName: q.accountName || q.contactName || 'عميل',
        validUntil: q.validUntil,
        totalAmount: q.totalAmount,
        currency: q.currency || 'SAR',
        status: q.status,
        contact_id: q.contactId,
        contact_email:
          (q.contactId ? contactEmailById.get(q.contactId) : undefined) ||
          (q.accountId ? contactEmailByAccountId.get(q.accountId) : undefined),
        account_id: q.accountId,
      }));

      const portalInvoices = invoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        accountName: inv.accountName || inv.contactName || 'عميل',
        issueDate: inv.issueDate || inv.dueDate,
        dueDate: inv.dueDate,
        totalAmount: inv.totalAmount,
        paidAmount: inv.paidAmount ?? (inv.status === 'مدفوعة' ? inv.totalAmount : 0),
        currency: inv.currency || 'SAR',
        status: inv.status,
        contact_id: inv.contactId,
        contact_email:
          (inv.contactId ? contactEmailById.get(inv.contactId) : undefined) ||
          (inv.accountId ? contactEmailByAccountId.get(inv.accountId) : undefined),
        account_id: inv.accountId,
      }));

      void fetch('/api/service-desk/sync-public-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: currentOrgId,
          org_name: orgName,
          webforms,
          slaPolicy,
          cases,
          comments: caseComments,
          contacts: contacts.map((ct) => ({
            id: ct.id,
            full_name: ct.fullName,
            email: ct.email || '',
            phone: ct.phone,
            account_id: ct.accountId,
            account_name: ct.accountName,
            lead_uid: ct.leadUniqueId,
          })),
          quotes: portalQuotes,
          invoices: portalInvoices,
          activeReps: activeReps.length > 0 ? activeReps : [currentUser?.fullName || 'فريق المبيعات'],
        }),
      }).catch(() => {
        // Non-blocking background sync
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    currentOrgId,
    orgName,
    webforms,
    slaPolicy,
    cases,
    caseComments,
    contacts,
    quotes,
    invoices,
    users,
    currentUser?.fullName,
  ]);

  // SLA Breach Auto-Escalation Monitor -> alerts in SignalsDrawer
  useEffect(() => {
    const checkBreaches = () => {
      const nowMs = Date.now();
      const newlyBreached: SupportCase[] = [];

      for (const sc of cases) {
        const sla = evaluateSlaStatus(sc, nowMs, slaPolicy.warning_threshold_percent);
        if (sla.isBreached && !sla.isClosed && !escalatedSignalCaseIdsRef.current.has(sc.id)) {
          escalatedSignalCaseIdsRef.current.add(sc.id);
          newlyBreached.push(sc);
        }
      }

      if (newlyBreached.length === 0) return;
      const nowIso = new Date().toISOString();

      for (const sc of newlyBreached) {
        const signal = buildSlaBreachSignal(sc);
        setSignals((prev) => [signal, ...prev.filter((s) => s.id !== signal.id)].slice(0, 60));

        if (!sc.sla_breached || (slaPolicy.auto_escalate_on_breach && !sc.sla_escalated_at)) {
          const updated: SupportCase = {
            ...sc,
            sla_breached: true,
            sla_escalated_at:
              slaPolicy.auto_escalate_on_breach && !sc.sla_escalated_at
                ? nowIso
                : sc.sla_escalated_at,
            updatedAt: nowIso,
          };
          setAllCases((prev) => prev.map((item) => (item.id === sc.id ? updated : item)));
          if (isLiveFirestore) {
            void serviceDeskFirestoreService.upsertSupportCase(updated, false);
          }
        }
      }
    };

    checkBreaches();
    const interval = window.setInterval(checkBreaches, 30_000);
    return () => window.clearInterval(interval);
  }, [cases, slaPolicy.auto_escalate_on_breach, slaPolicy.warning_threshold_percent, setSignals, isLiveFirestore]);

  // Listen to SSE events from public Webforms & Customer Portal and persist into CRM state / Firestore
  useEffect(() => {
    const handleRealtimeEvent = async (ev: {
      eventId: string;
      org_id: string;
      eventType: string;
      createdAt: string;
      payload: Record<string, unknown>;
    }) => {
      if (!ev || ev.org_id !== currentOrgId) return;
      if (processedEventIdsRef.current.has(ev.eventId)) return;
      processedEventIdsRef.current.add(ev.eventId);

      const p = ev.payload || {};

      if (ev.eventType === 'webform_lead_submitted') {
        const leadUid = String(p.lead_uid || '');
        const fullName = String(p.fullName || p.full_name || 'عميل ويب جديد');
        const formName = String(p.formName || 'نموذج الويب');
        const formId = String(p.formId || '');
        const assignedOwner = String(p.owner || currentUser?.fullName || 'سارة المنصور');
        const customFields =
          p.customFields && typeof p.customFields === 'object'
            ? (p.customFields as Record<string, string>)
            : undefined;

        try {
          await createLead({
            unique_id: leadUid || undefined,
            fullName,
            company: typeof p.company === 'string' ? p.company : undefined,
            phone: typeof p.phone === 'string' ? p.phone : undefined,
            email: typeof p.email === 'string' ? p.email : undefined,
            city: typeof p.city === 'string' ? p.city : 'الرياض',
            source: typeof p.source === 'string' ? p.source : `نموذج الويب — ${formName}`,
            channel: 'website',
            status: 'جديد',
            assignedToName: assignedOwner,
            estimatedValue: typeof p.expected_value === 'number' ? p.expected_value : 0,
            notes: typeof p.notes === 'string' ? p.notes : undefined,
            tags: ['نموذج الويب'],
            customValues: customFields,
          });
        } catch {
          // Non-fatal
        }

        if (formId) {
          setAllWebforms((prev) =>
            prev.map((wf) =>
              wf.id === formId
                ? {
                    ...wf,
                    submissions_count: (wf.submissions_count || 0) + 1,
                    last_submitted_at: ev.createdAt,
                  }
                : wf
            )
          );
        }

        const sig = buildWebformSubmissionSignal({
          orgId: currentOrgId,
          formName,
          formType: 'web_to_lead',
          recordLabel: fullName,
          referenceCode: leadUid || 'RWQ',
          ownerName: assignedOwner,
          route: '/leads',
        });
        setSignals((prev) => [sig, ...prev].slice(0, 60));
        return;
      }

      if (ev.eventType === 'webform_case_submitted' || ev.eventType === 'portal_case_created') {
        const rawCase = p.supportCase as SupportCase | undefined;
        if (!rawCase) return;
        const normalizedCase: SupportCase = {
          ...rawCase,
          ownerId,
          org_id: currentOrgId,
        };
        setAllCases((prev) =>
          prev.some((c) => c.id === normalizedCase.id) ? prev : [normalizedCase, ...prev]
        );
        if (isLiveFirestore) {
          void serviceDeskFirestoreService.upsertSupportCase(normalizedCase, true);
        }

        if (ev.eventType === 'webform_case_submitted') {
          const sig = buildWebformSubmissionSignal({
            orgId: currentOrgId,
            formName: String(p.formName || 'نموذج الدعم'),
            formType: 'web_to_case',
            recordLabel: `${normalizedCase.subject} — ${normalizedCase.contact_name}`,
            referenceCode: normalizedCase.case_number,
            ownerName: normalizedCase.owner_name,
            route: `/cases?caseId=${encodeURIComponent(normalizedCase.id)}`,
          });
          setSignals((prev) => [sig, ...prev].slice(0, 60));
        } else {
          setSignals((prev) =>
            [
              {
                id: `sig_portal_case_${normalizedCase.id}`,
                org_id: currentOrgId,
                title: `تذكرة جديدة من بوابة العملاء (${normalizedCase.case_number})`,
                description: `فتح العميل ${normalizedCase.contact_name} تذكرة: ${normalizedCase.subject}`,
                timeLabel: 'الآن',
                unread: true,
                category: 'case' as const,
                route: `/cases?caseId=${encodeURIComponent(normalizedCase.id)}`,
              },
              ...prev,
            ].slice(0, 60)
          );
        }
        return;
      }

      if (ev.eventType === 'portal_case_replied') {
        const rawComment = p.comment as CaseComment | undefined;
        if (!rawComment) return;
        const normalizedComment: CaseComment = {
          ...rawComment,
          ownerId,
          org_id: currentOrgId,
        };
        setAllComments((prev) =>
          prev.some((c) => c.id === normalizedComment.id) ? prev : [...prev, normalizedComment]
        );
        if (isLiveFirestore) {
          void serviceDeskFirestoreService.createCaseComment(normalizedComment);
        }

        setSignals((prev) =>
          [
            {
              id: `sig_portal_reply_${normalizedComment.id}`,
              org_id: currentOrgId,
              title: `رد جديد من العميل على التذكرة ${String(p.caseNumber || '')}`,
              description: `${normalizedComment.author_name}: ${normalizedComment.body.slice(0, 120)}`,
              timeLabel: 'الآن',
              unread: true,
              category: 'case' as const,
              route: `/cases?caseId=${encodeURIComponent(String(p.caseId || ''))}`,
            },
            ...prev,
          ].slice(0, 60)
        );
      }
    };

    void fetch(`/api/service-desk/pending-events?org_id=${encodeURIComponent(currentOrgId)}`)
      .then((res) => (res.ok ? res.json() : { events: [] }))
      .then(
        (data: {
          events?: Array<{
            eventId: string;
            org_id: string;
            eventType: string;
            createdAt: string;
            payload: Record<string, unknown>;
          }>;
        }) => {
          for (const ev of (data.events || []).slice().reverse()) {
            void handleRealtimeEvent(ev);
          }
        }
      )
      .catch(() => {
        // Ignore
      });

    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(`/api/service-desk/stream?org_id=${encodeURIComponent(currentOrgId)}`);
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        void handleRealtimeEvent(parsed);
      } catch {
        // Ignore
      }
    };
    return () => {
      es.close();
    };
  }, [currentOrgId, ownerId, isLiveFirestore, createLead, currentUser?.fullName, setSignals]);

  const saveWebform = useCallback(
    async (input: SaveWebformInput): Promise<WebformDefinition> => {
      const nowIso = new Date().toISOString();
      const existing = input.id ? allWebforms.find((wf) => wf.id === input.id) : undefined;
      const isNew = !existing;
      const formId = existing
        ? existing.id
        : sanitizeServiceDocId(`wf_${currentOrgId}_${Date.now()}`, `wf_${Date.now()}`);

      const record: WebformDefinition = {
        id: formId,
        ownerId,
        org_id: currentOrgId,
        name: input.name.trim() || 'نموذج ويب جديد',
        description: input.description?.trim(),
        form_type: input.form_type,
        active: Boolean(input.active),
        fields: input.fields,
        assignment_mode: input.assignment_mode,
        assigned_owner_name:
          input.assignment_mode === 'specific_owner' ? input.assigned_owner_name : undefined,
        auto_response_email: Boolean(input.auto_response_email),
        auto_response_whatsapp: Boolean(input.auto_response_whatsapp),
        auto_response_message: input.auto_response_message?.trim(),
        thank_you_message: input.thank_you_message.trim() || 'شكراً لتواصلك معنا.',
        redirect_url: sanitizeSafeRedirectUrl(input.redirect_url) || undefined,
        honeypot_enabled: Boolean(input.honeypot_enabled),
        primary_color: input.primary_color || '#2563EB',
        submissions_count: existing?.submissions_count || 0,
        last_submitted_at: existing?.last_submitted_at,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setAllWebforms((prev) =>
        isNew ? [record, ...prev] : prev.map((wf) => (wf.id === record.id ? record : wf))
      );

      if (isLiveFirestore) {
        await serviceDeskFirestoreService.upsertWebform(record, isNew);
      }
      return record;
    },
    [allWebforms, currentOrgId, ownerId, isLiveFirestore]
  );

  const deleteWebform = useCallback(
    async (formId: string): Promise<void> => {
      setAllWebforms((prev) => prev.filter((wf) => wf.id !== formId));
      if (isLiveFirestore) {
        await serviceDeskFirestoreService.deleteWebform(formId);
      }
    },
    [isLiveFirestore]
  );

  const toggleWebformActive = useCallback(
    async (formId: string, active: boolean): Promise<void> => {
      const target = allWebforms.find((wf) => wf.id === formId);
      if (!target) return;
      const updated: WebformDefinition = {
        ...target,
        active,
        updatedAt: new Date().toISOString(),
      };
      setAllWebforms((prev) => prev.map((wf) => (wf.id === formId ? updated : wf)));
      if (isLiveFirestore) {
        await serviceDeskFirestoreService.upsertWebform(updated, false);
      }
    },
    [allWebforms, isLiveFirestore]
  );

  const createSupportCase = useCallback(
    async (input: CreateSupportCaseInput): Promise<SupportCase> => {
      const nowIso = new Date().toISOString();
      const caseNumber = generateCaseNumber();
      const dueAt = calculateSlaDueAt(nowIso, input.priority, slaPolicy);

      const newCase: SupportCase = {
        id: sanitizeServiceDocId(`case_${currentOrgId}_${Date.now()}`, `case_${Date.now()}`),
        ownerId,
        org_id: currentOrgId,
        case_number: caseNumber,
        subject: input.subject.trim(),
        description: (input.description || '').trim(),
        status: input.status || 'جديدة',
        priority: input.priority,
        origin: input.origin || 'manual',
        category: input.category?.trim() || 'دعم فني',
        owner_name: input.owner_name?.trim() || currentUser?.fullName || 'فريق الدعم الفني',
        contact_id: input.contact_id,
        contact_name: input.contact_name.trim() || 'عميل',
        contact_email: (input.contact_email || '').trim().toLowerCase(),
        contact_phone: input.contact_phone?.trim(),
        account_id: input.account_id,
        account_name: input.account_name?.trim(),
        deal_id: input.deal_id,
        deal_title: input.deal_title?.trim(),
        lead_unique_id: input.lead_unique_id?.trim(),
        sla_due_at: dueAt,
        sla_breached: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setAllCases((prev) => [newCase, ...prev]);

      if (isLiveFirestore) {
        await serviceDeskFirestoreService.upsertSupportCase(newCase, true);
      }

      setSignals((prev) =>
        [
          {
            id: `sig_case_new_${newCase.id}`,
            org_id: currentOrgId,
            title: `تذكرة دعم جديدة (${newCase.case_number})`,
            description: `${newCase.subject} — العميل: ${newCase.contact_name} (أولوية ${newCase.priority})`,
            timeLabel: 'الآن',
            unread: true,
            category: 'case' as const,
            route: `/cases?caseId=${encodeURIComponent(newCase.id)}`,
          },
          ...prev,
        ].slice(0, 60)
      );

      return newCase;
    },
    [slaPolicy, currentOrgId, ownerId, currentUser?.fullName, isLiveFirestore, setSignals]
  );

  const updateSupportCase = useCallback(
    async (
      caseId: string,
      patch: Partial<
        Pick<
          SupportCase,
          'subject' | 'description' | 'status' | 'priority' | 'owner_name' | 'category' | 'sla_escalated_at'
        >
      >
    ): Promise<void> => {
      const existing = allCases.find((c) => c.id === caseId);
      if (!existing) return;

      const nowIso = new Date().toISOString();
      const nextPriority = patch.priority || existing.priority;
      const priorityChanged = patch.priority && patch.priority !== existing.priority;
      const nextDueAt = priorityChanged
        ? calculateSlaDueAt(existing.createdAt, nextPriority, slaPolicy)
        : existing.sla_due_at;
      const nextStatus = patch.status || existing.status;

      const updated: SupportCase = {
        ...existing,
        ...patch,
        priority: nextPriority,
        status: nextStatus,
        sla_due_at: nextDueAt,
        resolved_at:
          (nextStatus === 'تم الحل' || nextStatus === 'مغلقة') && !existing.resolved_at
            ? nowIso
            : existing.resolved_at,
        updatedAt: nowIso,
      };

      setAllCases((prev) => prev.map((c) => (c.id === caseId ? updated : c)));

      if (isLiveFirestore) {
        await serviceDeskFirestoreService.upsertSupportCase(updated, false);
      }
    },
    [allCases, slaPolicy, isLiveFirestore]
  );

  const deleteSupportCase = useCallback(
    async (caseId: string): Promise<void> => {
      setAllCases((prev) => prev.filter((c) => c.id !== caseId));
      setAllComments((prev) => prev.filter((cm) => cm.case_id !== caseId));
      if (isLiveFirestore) {
        await serviceDeskFirestoreService.deleteSupportCase(caseId);
      }
    },
    [isLiveFirestore]
  );

  const addCaseComment = useCallback(
    async (input: AddCaseCommentInput): Promise<CaseComment> => {
      const targetCase = allCases.find((c) => c.id === input.case_id);
      const nowIso = new Date().toISOString();
      const comment: CaseComment = {
        id: sanitizeServiceDocId(`cmt_${currentOrgId}_${Date.now()}`, `cmt_${Date.now()}`),
        ownerId,
        org_id: currentOrgId,
        case_id: input.case_id,
        customer_email: targetCase?.contact_email?.toLowerCase(),
        visibility: input.visibility,
        author_role: input.author_role || 'agent',
        author_name: input.author_name?.trim() || currentUser?.fullName || 'فريق الدعم الفني',
        body: input.body.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setAllComments((prev) => [...prev, comment]);

      if (targetCase && comment.author_role === 'agent' && comment.visibility === 'public_reply') {
        const updatedCase: SupportCase = {
          ...targetCase,
          status: targetCase.status === 'جديدة' ? 'قيد المعالجة' : targetCase.status,
          updatedAt: nowIso,
        };
        setAllCases((prev) => prev.map((c) => (c.id === targetCase.id ? updatedCase : c)));
        if (isLiveFirestore) {
          void serviceDeskFirestoreService.upsertSupportCase(updatedCase, false);
        }
      }

      if (isLiveFirestore) {
        await serviceDeskFirestoreService.createCaseComment(comment);
      }
      return comment;
    },
    [allCases, currentOrgId, ownerId, currentUser?.fullName, isLiveFirestore]
  );

  const saveSlaPolicy = useCallback(
    async (input: SaveSlaPolicyInput): Promise<SlaPolicy> => {
      const nowIso = new Date().toISOString();
      const existing = allSlaPolicies.find((p) => p.org_id === currentOrgId);
      const isNew = !existing;
      const policy: SlaPolicy = {
        id: existing?.id || sanitizeServiceDocId(`sla_${currentOrgId}`, 'sla_default'),
        ownerId,
        org_id: currentOrgId,
        name: input.name.trim() || 'سياسة SLA القياسية',
        active: Boolean(input.active),
        targets_hours: input.targets_hours,
        auto_escalate_on_breach: Boolean(input.auto_escalate_on_breach),
        escalation_owner_name: input.escalation_owner_name.trim() || 'مشرف الدعم الفني',
        warning_threshold_percent: Math.max(
          10,
          Math.min(99, Math.round(input.warning_threshold_percent || 75))
        ),
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setAllSlaPolicies((prev) =>
        isNew ? [...prev, policy] : prev.map((p) => (p.id === policy.id ? policy : p))
      );

      if (isLiveFirestore) {
        await serviceDeskFirestoreService.upsertSlaPolicy(policy, isNew);
      }
      return policy;
    },
    [allSlaPolicies, currentOrgId, ownerId, isLiveFirestore]
  );

  const getCaseComments = useCallback(
    (caseId: string) => caseComments.filter((cm) => cm.case_id === caseId),
    [caseComments]
  );

  const getCasesForContact = useCallback(
    (contactId?: string, email?: string) => {
      const normalizedEmail = email?.trim().toLowerCase();
      return cases.filter(
        (c) =>
          (contactId && c.contact_id === contactId) ||
          (normalizedEmail && (c.contact_email || '').toLowerCase() === normalizedEmail)
      );
    },
    [cases]
  );

  const getCasesForAccount = useCallback(
    (accountId?: string) => (accountId ? cases.filter((c) => c.account_id === accountId) : []),
    [cases]
  );

  const getCasesForDeal = useCallback(
    (dealId?: string) => (dealId ? cases.filter((c) => c.deal_id === dealId) : []),
    [cases]
  );

  const value = useMemo<ServiceDeskContextValue>(
    () => ({
      webforms,
      cases,
      caseComments,
      slaPolicy,
      saveWebform,
      deleteWebform,
      toggleWebformActive,
      createSupportCase,
      updateSupportCase,
      deleteSupportCase,
      addCaseComment,
      saveSlaPolicy,
      getCaseComments,
      getCasesForContact,
      getCasesForAccount,
      getCasesForDeal,
    }),
    [
      webforms,
      cases,
      caseComments,
      slaPolicy,
      saveWebform,
      deleteWebform,
      toggleWebformActive,
      createSupportCase,
      updateSupportCase,
      deleteSupportCase,
      addCaseComment,
      saveSlaPolicy,
      getCaseComments,
      getCasesForContact,
      getCasesForAccount,
      getCasesForDeal,
    ]
  );

  return <ServiceDeskContext.Provider value={value}>{children}</ServiceDeskContext.Provider>;
}

export function useServiceDesk(): ServiceDeskContextValue {
  const ctx = useContext(ServiceDeskContext);
  if (!ctx) {
    throw new Error('useServiceDesk must be used inside ServiceDeskProvider');
  }
  return ctx;
}
