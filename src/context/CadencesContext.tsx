import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  Cadence,
  CadenceEnrollment,
  CadenceEnrollmentStatus,
  CadenceExitRules,
  CadenceStep,
  CadenceTargetModule,
  CadenceTriggerRule,
} from '../types/crm';
import {
  buildSeedCadenceEnrollments,
  buildSeedCadences,
  evaluateSmartExit,
  matchesCadenceTriggerForLead,
  normalizeOrderedSteps,
  planBulkCadenceEnrollments,
  reorderCadenceStep,
  type EnrollableEntityInput,
} from '../utils/cadencesLogic';
import { cadencesService } from '../services/cadencesService';
import { PREVIEW_OWNER_ID, useAuth } from './AuthContext';
import { useLeadsContacts } from './LeadsContactsContext';
import { useDealsFinancial } from './DealsFinancialContext';
import { useCommsActivities } from './CommsActivitiesContext';

export interface CreateCadenceInput {
  name: string;
  description?: string;
  targetModule: CadenceTargetModule;
  triggerRule?: CadenceTriggerRule;
  status?: 'active' | 'paused';
}

export interface EnrollCadenceResult {
  enrolledCount: number;
  skippedAlreadyActive: number;
  skippedOptOut: number;
  cadenceName: string;
}

export interface CadencesContextValue {
  cadences: Cadence[];
  cadenceEnrollments: CadenceEnrollment[];
  createCadence: (input: CreateCadenceInput) => Promise<Cadence>;
  updateCadence: (cadenceId: string, patch: Partial<Cadence>) => Promise<void>;
  toggleCadenceStatus: (cadenceId: string) => Promise<void>;
  deleteCadence: (cadenceId: string) => Promise<void>;
  addCadenceStep: (
    cadenceId: string,
    stepInput: Omit<CadenceStep, 'id' | 'order'>
  ) => Promise<void>;
  updateCadenceStep: (
    cadenceId: string,
    stepId: string,
    patch: Partial<CadenceStep>
  ) => Promise<void>;
  deleteCadenceStep: (cadenceId: string, stepId: string) => Promise<void>;
  moveCadenceStep: (
    cadenceId: string,
    stepId: string,
    direction: 'up' | 'down'
  ) => Promise<void>;
  updateCadenceTrigger: (
    cadenceId: string,
    triggerRule: CadenceTriggerRule
  ) => Promise<void>;
  updateCadenceExitRules: (
    cadenceId: string,
    exitRules: CadenceExitRules
  ) => Promise<void>;
  enrollEntitiesInCadence: (
    cadenceId: string,
    entities: EnrollableEntityInput[]
  ) => Promise<EnrollCadenceResult>;
  updateEnrollmentStatus: (
    enrollmentId: string,
    status: CadenceEnrollmentStatus,
    extra?: { exit_reason?: string; replied?: boolean; replied_channel?: CadenceEnrollment['replied_channel'] }
  ) => Promise<void>;
  advanceEnrollmentStep: (enrollmentId: string) => Promise<void>;
  simulateEnrollmentReply: (
    enrollmentId: string,
    channel: 'whatsapp' | 'instagram'
  ) => Promise<void>;
  exitEntityFromCadence: (enrollmentId: string, reason?: string) => Promise<void>;
}

const CadencesContext = createContext<CadencesContextValue | null>(null);

const storageCadencesKey = (orgId: string) => `riwaq_cadences_v1_${orgId}`;
const storageEnrollmentsKey = (orgId: string) => `riwaq_cadence_enrollments_v1_${orgId}`;

function readLocalArray<T>(key: string): T[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
}

export function CadencesProvider({ children }: { children: React.ReactNode }) {
  const { authReady, firebaseUser, isPreviewMode, currentUser, currentOrgId } = useAuth();
  const { leads, contacts } = useLeadsContacts();
  const { deals } = useDealsFinancial();
  const { messages } = useCommsActivities();

  const ownerId = firebaseUser?.uid ?? PREVIEW_OWNER_ID;
  const isCloudMode = Boolean(authReady && firebaseUser && !isPreviewMode);

  const [allCadences, setAllCadences] = useState<Cadence[]>(() => {
    const stored = readLocalArray<Cadence>(storageCadencesKey(currentOrgId));
    if (stored && stored.length > 0) return stored;
    return buildSeedCadences(PREVIEW_OWNER_ID, currentOrgId);
  });

  const [allEnrollments, setAllEnrollments] = useState<CadenceEnrollment[]>(() => {
    const stored = readLocalArray<CadenceEnrollment>(storageEnrollmentsKey(currentOrgId));
    if (stored) return stored;
    return buildSeedCadenceEnrollments(
      PREVIEW_OWNER_ID,
      currentOrgId,
      leads,
      contacts,
      deals
    );
  });

  const seededOrgInCloudRef = useRef<Set<string>>(new Set());
  const seenLeadIdsRef = useRef<Set<string>>(new Set(leads.map((l) => l.id)));
  const seenInboundMsgIdsRef = useRef<Set<string>>(
    new Set(messages.filter((m) => m.direction === 'inbound').map((m) => m.id))
  );

  // Sync local preview state whenever organization switches in Preview Mode
  useEffect(() => {
    if (isCloudMode) return;
    const storedCadences = readLocalArray<Cadence>(storageCadencesKey(currentOrgId));
    const nextCadences =
      storedCadences && storedCadences.length > 0
        ? storedCadences
        : buildSeedCadences(ownerId, currentOrgId);

    const storedEnrollments = readLocalArray<CadenceEnrollment>(
      storageEnrollmentsKey(currentOrgId)
    );
    const nextEnrollments =
      storedEnrollments !== null
        ? storedEnrollments
        : buildSeedCadenceEnrollments(ownerId, currentOrgId, leads, contacts, deals);

    setAllCadences(nextCadences);
    setAllEnrollments(nextEnrollments);
    seenLeadIdsRef.current = new Set(leads.map((l) => l.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOrgId, isCloudMode]);

  // Subscribe to Firestore cadences & cadence_enrollments when authenticated
  useEffect(() => {
    if (!isCloudMode || !firebaseUser) return;
    let cadencesLoaded = false;
    let latestCloudCadences: Cadence[] = [];

    const unsubCadences = cadencesService.subscribeCadences(firebaseUser.uid, (items) => {
      cadencesLoaded = true;
      latestCloudCadences = items;
      const orgItems = items.filter((c) => c.org_id === currentOrgId);
      if (orgItems.length === 0 && !seededOrgInCloudRef.current.has(currentOrgId)) {
        seededOrgInCloudRef.current.add(currentOrgId);
        const seedCads = buildSeedCadences(firebaseUser.uid, currentOrgId);
        const seedEnrs = buildSeedCadenceEnrollments(
          firebaseUser.uid,
          currentOrgId,
          leads,
          contacts,
          deals
        );
        void cadencesService.seedCadencesAndEnrollments(seedCads, seedEnrs);
        return;
      }
      setAllCadences(items);
    });

    const unsubEnrollments = cadencesService.subscribeEnrollments(
      firebaseUser.uid,
      (items) => {
        setAllEnrollments(items);
        if (cadencesLoaded && latestCloudCadences.length === 0) {
          // handled by cadence seeding above
        }
      }
    );

    return () => {
      unsubCadences();
      unsubEnrollments();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloudMode, firebaseUser?.uid, currentOrgId]);

  const cadences = useMemo(
    () => allCadences.filter((c) => c.org_id === currentOrgId),
    [allCadences, currentOrgId]
  );

  const cadenceEnrollments = useMemo(
    () => allEnrollments.filter((e) => e.org_id === currentOrgId),
    [allEnrollments, currentOrgId]
  );

  const persistLocalCadences = useCallback(
    (nextOrgCadences: Cadence[]) => {
      if (!isCloudMode) {
        writeLocalArray(storageCadencesKey(currentOrgId), nextOrgCadences);
      }
    },
    [currentOrgId, isCloudMode]
  );

  const persistLocalEnrollments = useCallback(
    (nextOrgEnrollments: CadenceEnrollment[]) => {
      if (!isCloudMode) {
        writeLocalArray(storageEnrollmentsKey(currentOrgId), nextOrgEnrollments);
      }
    },
    [currentOrgId, isCloudMode]
  );

  const createCadence = useCallback(
    async (input: CreateCadenceInput): Promise<Cadence> => {
      const nowIso = new Date().toISOString();
      const defaultTrigger: CadenceTriggerRule =
        input.triggerRule ??
        (input.targetModule === 'leads'
          ? {
              mode: 'auto_and_manual',
              targetModule: 'leads',
              field: 'status',
              operator: 'equals',
              value: 'جديد',
              label: 'Lead Stage == جديد',
            }
          : input.targetModule === 'deals'
            ? {
                mode: 'auto_and_manual',
                targetModule: 'deals',
                field: 'stage',
                operator: 'equals',
                value: 'عرض سعر',
                label: 'Deal Stage == عرض سعر',
              }
            : {
                mode: 'manual_only',
                targetModule: 'contacts',
                field: 'contactStatus',
                operator: 'equals',
                value: 'عميل نشط',
                label: 'إدراج يدوي — جهات الاتصال',
              });

      const newCadence: Cadence = {
        id: `${currentOrgId}_cad_${Date.now()}`,
        ownerId,
        org_id: currentOrgId,
        name: input.name.trim() || 'تسلسل متابعة جديد',
        description:
          input.description?.trim() || 'تسلسل متابعة آلي متعدد القنوات مخصص لفريق المبيعات.',
        targetModule: input.targetModule,
        status: input.status ?? 'active',
        triggerRule: defaultTrigger,
        steps: [
          {
            id: `step_${Date.now()}_1`,
            order: 1,
            dayOffset: 0,
            delayHours: 0,
            timingLabel: 'فوري — اليوم 0',
            condition: 'immediate',
            channel: 'whatsapp',
            title: 'إرسال رسالة واتساب ترحيبية',
            templateId: 'tpl_wa_welcome_meta',
            templateName: 'قالب ترحيب عملاء إعلانات ميتا',
            messagePreview:
              'أهلاً بك {{الاسم}}، شكراً لتواصلكم معنا في رواق CRM. كيف يمكننا مساعدتكم اليوم؟',
          },
        ],
        exitRules: {
          exitOnWhatsappOrInstagramReply: true,
          exitOnStageQualifiedOrClosed: true,
          exitOnOptOut: true,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setAllCadences((prev) => {
        const next = [newCadence, ...prev];
        persistLocalCadences(next.filter((c) => c.org_id === currentOrgId));
        return next;
      });

      if (isCloudMode) {
        await cadencesService.upsertCadence(newCadence, true);
      }

      return newCadence;
    },
    [currentOrgId, isCloudMode, ownerId, persistLocalCadences]
  );

  const updateCadence = useCallback(
    async (cadenceId: string, patch: Partial<Cadence>) => {
      let updatedDoc: Cadence | null = null;
      const nowIso = new Date().toISOString();

      setAllCadences((prev) => {
        const next = prev.map((c) => {
          if (c.id !== cadenceId) return c;
          updatedDoc = {
            ...c,
            ...patch,
            org_id: c.org_id,
            ownerId: c.ownerId,
            updatedAt: nowIso,
          };
          return updatedDoc;
        });
        persistLocalCadences(next.filter((c) => c.org_id === currentOrgId));
        return next;
      });

      if (isCloudMode && updatedDoc) {
        await cadencesService.upsertCadence(updatedDoc, false);
      }
    },
    [currentOrgId, isCloudMode, persistLocalCadences]
  );

  const toggleCadenceStatus = useCallback(
    async (cadenceId: string) => {
      const target = cadences.find((c) => c.id === cadenceId);
      if (!target) return;
      const nextStatus = target.status === 'active' ? 'paused' : 'active';
      await updateCadence(cadenceId, { status: nextStatus });
    },
    [cadences, updateCadence]
  );

  const deleteCadence = useCallback(
    async (cadenceId: string) => {
      setAllCadences((prev) => {
        const next = prev.filter((c) => c.id !== cadenceId);
        persistLocalCadences(next.filter((c) => c.org_id === currentOrgId));
        return next;
      });
      if (isCloudMode) {
        await cadencesService.deleteCadence(cadenceId);
      }
    },
    [currentOrgId, isCloudMode, persistLocalCadences]
  );

  const addCadenceStep = useCallback(
    async (cadenceId: string, stepInput: Omit<CadenceStep, 'id' | 'order'>) => {
      const target = cadences.find((c) => c.id === cadenceId);
      if (!target) return;
      const nextStep: CadenceStep = {
        ...stepInput,
        id: `step_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        order: target.steps.length + 1,
      };
      const nextSteps = normalizeOrderedSteps([...target.steps, nextStep]);
      await updateCadence(cadenceId, { steps: nextSteps });
    },
    [cadences, updateCadence]
  );

  const updateCadenceStep = useCallback(
    async (cadenceId: string, stepId: string, patch: Partial<CadenceStep>) => {
      const target = cadences.find((c) => c.id === cadenceId);
      if (!target) return;
      const nextSteps = normalizeOrderedSteps(
        target.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s))
      );
      await updateCadence(cadenceId, { steps: nextSteps });
    },
    [cadences, updateCadence]
  );

  const deleteCadenceStep = useCallback(
    async (cadenceId: string, stepId: string) => {
      const target = cadences.find((c) => c.id === cadenceId);
      if (!target) return;
      const nextSteps = normalizeOrderedSteps(
        target.steps.filter((s) => s.id !== stepId)
      );
      await updateCadence(cadenceId, { steps: nextSteps });
    },
    [cadences, updateCadence]
  );

  const moveCadenceStep = useCallback(
    async (cadenceId: string, stepId: string, direction: 'up' | 'down') => {
      const target = cadences.find((c) => c.id === cadenceId);
      if (!target) return;
      const nextSteps = reorderCadenceStep(target.steps, stepId, direction);
      await updateCadence(cadenceId, { steps: nextSteps });
    },
    [cadences, updateCadence]
  );

  const updateCadenceTrigger = useCallback(
    async (cadenceId: string, triggerRule: CadenceTriggerRule) => {
      await updateCadence(cadenceId, {
        triggerRule,
        targetModule: triggerRule.targetModule,
      });
    },
    [updateCadence]
  );

  const updateCadenceExitRules = useCallback(
    async (cadenceId: string, exitRules: CadenceExitRules) => {
      await updateCadence(cadenceId, { exitRules });
    },
    [updateCadence]
  );

  const enrollEntitiesInCadence = useCallback(
    async (
      cadenceId: string,
      entities: EnrollableEntityInput[]
    ): Promise<EnrollCadenceResult> => {
      const targetCadence = cadences.find((c) => c.id === cadenceId);
      if (!targetCadence) {
        return {
          enrolledCount: 0,
          skippedAlreadyActive: 0,
          skippedOptOut: 0,
          cadenceName: '',
        };
      }

      const plan = planBulkCadenceEnrollments({
        ownerId,
        orgId: currentOrgId,
        cadence: targetCadence,
        entities,
        existingEnrollments: cadenceEnrollments,
        enrolledBy: currentUser.fullName || 'مدير المبيعات',
      });

      if (plan.toCreate.length > 0) {
        setAllEnrollments((prev) => {
          const next = [...plan.toCreate, ...prev];
          persistLocalEnrollments(next.filter((e) => e.org_id === currentOrgId));
          return next;
        });

        if (isCloudMode) {
          await cadencesService.createEnrollmentsBatch(plan.toCreate);
        }
      }

      return {
        enrolledCount: plan.toCreate.length,
        skippedAlreadyActive: plan.skippedAlreadyActive,
        skippedOptOut: plan.skippedOptOut,
        cadenceName: targetCadence.name,
      };
    },
    [
      cadenceEnrollments,
      cadences,
      currentOrgId,
      currentUser.fullName,
      isCloudMode,
      ownerId,
      persistLocalEnrollments,
    ]
  );

  const updateEnrollmentStatus = useCallback(
    async (
      enrollmentId: string,
      status: CadenceEnrollmentStatus,
      extra?: {
        exit_reason?: string;
        replied?: boolean;
        replied_channel?: CadenceEnrollment['replied_channel'];
      }
    ) => {
      let updated: CadenceEnrollment | null = null;
      const nowIso = new Date().toISOString();

      setAllEnrollments((prev) => {
        const next = prev.map((e) => {
          if (e.id !== enrollmentId) return e;
          const isTerminal =
            status === 'exited' || status === 'replied' || status === 'completed';
          updated = {
            ...e,
            status,
            replied: extra?.replied !== undefined ? extra.replied : e.replied,
            replied_channel: extra?.replied_channel ?? e.replied_channel,
            exit_reason:
              extra?.exit_reason !== undefined
                ? extra.exit_reason
                : isTerminal
                  ? e.exit_reason
                  : undefined,
            exited_at: isTerminal ? nowIso : undefined,
            next_step_due_at: isTerminal ? undefined : e.next_step_due_at,
          };
          return updated;
        });
        persistLocalEnrollments(next.filter((e) => e.org_id === currentOrgId));
        return next;
      });

      if (isCloudMode && updated) {
        await cadencesService.updateEnrollment(updated);
      }
    },
    [currentOrgId, isCloudMode, persistLocalEnrollments]
  );

  const advanceEnrollmentStep = useCallback(
    async (enrollmentId: string) => {
      const target = cadenceEnrollments.find((e) => e.id === enrollmentId);
      if (!target || target.status !== 'active') return;
      const cadence = cadences.find((c) => c.id === target.cadence_id);
      const maxSteps = cadence?.steps.length ?? 1;
      const nowIso = new Date().toISOString();

      let updated: CadenceEnrollment | null = null;
      setAllEnrollments((prev) => {
        const next = prev.map((e) => {
          if (e.id !== enrollmentId) return e;
          const nextStepOrder = e.current_step_order + 1;
          const isCompleted = nextStepOrder > maxSteps;
          updated = {
            ...e,
            current_step_order: isCompleted ? maxSteps : nextStepOrder,
            status: isCompleted ? 'completed' : 'active',
            last_step_at: nowIso,
            next_step_due_at: isCompleted ? undefined : nowIso,
            exited_at: isCompleted ? nowIso : undefined,
            exit_reason: isCompleted ? 'اكتمال جميع خطوات التسلسل' : undefined,
          };
          return updated;
        });
        persistLocalEnrollments(next.filter((e) => e.org_id === currentOrgId));
        return next;
      });

      if (isCloudMode && updated) {
        await cadencesService.updateEnrollment(updated);
      }
    },
    [cadenceEnrollments, cadences, currentOrgId, isCloudMode, persistLocalEnrollments]
  );

  const simulateEnrollmentReply = useCallback(
    async (enrollmentId: string, channel: 'whatsapp' | 'instagram') => {
      const target = cadenceEnrollments.find((e) => e.id === enrollmentId);
      if (!target) return;
      const cadence = cadences.find((c) => c.id === target.cadence_id);
      if (!cadence) return;

      const decision = evaluateSmartExit(target, cadence.exitRules, {
        type: 'inbound_reply',
        channel,
      });

      if (decision.shouldExit && decision.nextStatus) {
        await updateEnrollmentStatus(enrollmentId, decision.nextStatus, {
          replied: true,
          replied_channel: channel,
          exit_reason: decision.exitReason,
        });
      } else {
        await updateEnrollmentStatus(enrollmentId, target.status, {
          replied: true,
          replied_channel: channel,
        });
      }
    },
    [cadenceEnrollments, cadences, updateEnrollmentStatus]
  );

  const exitEntityFromCadence = useCallback(
    async (enrollmentId: string, reason = 'إخراج يدوي من مسار المتابعة') => {
      await updateEnrollmentStatus(enrollmentId, 'exited', {
        exit_reason: reason,
      });
    },
    [updateEnrollmentStatus]
  );

  // Automatic Trigger Rule watcher: auto-enroll newly created leads matching active cadence criteria (e.g., Lead Stage == جديد)
  useEffect(() => {
    const newLeads = leads.filter((l) => !seenLeadIdsRef.current.has(l.id));
    if (newLeads.length === 0) return;

    for (const l of newLeads) {
      seenLeadIdsRef.current.add(l.id);
    }

    const activeLeadCadences = cadences.filter(
      (c) =>
        c.status === 'active' &&
        c.triggerRule.mode === 'auto_and_manual' &&
        c.triggerRule.targetModule === 'leads'
    );
    if (activeLeadCadences.length === 0) return;

    for (const cadence of activeLeadCadences) {
      const matchingLeads = newLeads.filter((lead) =>
        matchesCadenceTriggerForLead(cadence, lead)
      );
      if (matchingLeads.length > 0) {
        void enrollEntitiesInCadence(
          cadence.id,
          matchingLeads.map((l) => ({
            entity_type: 'leads',
            entity_id: l.id,
            entity_name: l.fullName,
            entity_unique_id: l.unique_id,
            entity_phone: l.phone,
            entity_email: l.email,
            opt_out: l.opt_out,
          }))
        );
      }
    }
  }, [cadences, enrollEntitiesInCadence, leads]);

  // Smart Exit Rules watcher: auto-exit active enrollments when stage becomes qualified/closed or opt_out === true
  useEffect(() => {
    const activeEnrollments = cadenceEnrollments.filter(
      (e) => e.status === 'active' || e.status === 'paused'
    );
    if (activeEnrollments.length === 0) return;

    for (const enrollment of activeEnrollments) {
      const cadence = cadences.find((c) => c.id === enrollment.cadence_id);
      if (!cadence) continue;

      if (enrollment.entity_type === 'leads') {
        const lead = leads.find((l) => l.id === enrollment.entity_id);
        if (!lead) continue;
        if (lead.opt_out) {
          const decision = evaluateSmartExit(enrollment, cadence.exitRules, {
            type: 'opt_out',
            optOut: true,
          });
          if (decision.shouldExit && decision.nextStatus) {
            void updateEnrollmentStatus(enrollment.id, decision.nextStatus, {
              exit_reason: decision.exitReason,
            });
            continue;
          }
        }
        const stageVal = lead.converted ? 'مؤهل للتحويل' : lead.status;
        const stageDecision = evaluateSmartExit(enrollment, cadence.exitRules, {
          type: 'stage_changed',
          newStageOrStatus: stageVal,
        });
        if (stageDecision.shouldExit && stageDecision.nextStatus) {
          void updateEnrollmentStatus(enrollment.id, stageDecision.nextStatus, {
            exit_reason: stageDecision.exitReason,
          });
        }
      } else if (enrollment.entity_type === 'contacts') {
        const contact = contacts.find((c) => c.id === enrollment.entity_id);
        if (!contact) continue;
        if (contact.opt_out) {
          const decision = evaluateSmartExit(enrollment, cadence.exitRules, {
            type: 'opt_out',
            optOut: true,
          });
          if (decision.shouldExit && decision.nextStatus) {
            void updateEnrollmentStatus(enrollment.id, decision.nextStatus, {
              exit_reason: decision.exitReason,
            });
          }
        }
      } else if (enrollment.entity_type === 'deals') {
        const deal = deals.find((d) => d.id === enrollment.entity_id);
        if (!deal) continue;
        const stageDecision = evaluateSmartExit(enrollment, cadence.exitRules, {
          type: 'stage_changed',
          newStageOrStatus: deal.stage,
        });
        if (stageDecision.shouldExit && stageDecision.nextStatus) {
          void updateEnrollmentStatus(enrollment.id, stageDecision.nextStatus, {
            exit_reason: stageDecision.exitReason,
          });
        }
      }
    }
  }, [cadenceEnrollments, cadences, contacts, deals, leads, updateEnrollmentStatus]);

  // Smart Exit Rules watcher: inbound WhatsApp/Instagram message triggers immediate reply exit
  useEffect(() => {
    const newInbound = messages.filter(
      (m) =>
        m.direction === 'inbound' &&
        (m.channel === 'whatsapp' || m.channel === 'instagram') &&
        !seenInboundMsgIdsRef.current.has(m.id)
    );
    if (newInbound.length === 0) return;

    for (const msg of newInbound) {
      seenInboundMsgIdsRef.current.add(msg.id);
      const matchingEnrollments = cadenceEnrollments.filter(
        (e) =>
          (e.status === 'active' || e.status === 'paused') &&
          ((msg.leadId && e.entity_id === msg.leadId) ||
            (msg.leadUniqueId && e.entity_unique_id === msg.leadUniqueId) ||
            e.entity_name === msg.senderName)
      );
      for (const enr of matchingEnrollments) {
        const cadence = cadences.find((c) => c.id === enr.cadence_id);
        if (!cadence) continue;
        const channel = msg.channel === 'instagram' ? 'instagram' : 'whatsapp';
        const decision = evaluateSmartExit(enr, cadence.exitRules, {
          type: 'inbound_reply',
          channel,
        });
        if (decision.shouldExit && decision.nextStatus) {
          void updateEnrollmentStatus(enr.id, decision.nextStatus, {
            replied: true,
            replied_channel: channel,
            exit_reason: decision.exitReason,
          });
        }
      }
    }
  }, [cadenceEnrollments, cadences, messages, updateEnrollmentStatus]);

  const value = useMemo<CadencesContextValue>(
    () => ({
      cadences,
      cadenceEnrollments,
      createCadence,
      updateCadence,
      toggleCadenceStatus,
      deleteCadence,
      addCadenceStep,
      updateCadenceStep,
      deleteCadenceStep,
      moveCadenceStep,
      updateCadenceTrigger,
      updateCadenceExitRules,
      enrollEntitiesInCadence,
      updateEnrollmentStatus,
      advanceEnrollmentStep,
      simulateEnrollmentReply,
      exitEntityFromCadence,
    }),
    [
      cadences,
      cadenceEnrollments,
      createCadence,
      updateCadence,
      toggleCadenceStatus,
      deleteCadence,
      addCadenceStep,
      updateCadenceStep,
      deleteCadenceStep,
      moveCadenceStep,
      updateCadenceTrigger,
      updateCadenceExitRules,
      enrollEntitiesInCadence,
      updateEnrollmentStatus,
      advanceEnrollmentStep,
      simulateEnrollmentReply,
      exitEntityFromCadence,
    ]
  );

  return <CadencesContext.Provider value={value}>{children}</CadencesContext.Provider>;
}

export function useCadences(): CadencesContextValue {
  const ctx = useContext(CadencesContext);
  if (!ctx) {
    throw new Error('useCadences must be used inside CadencesProvider');
  }
  return ctx;
}
