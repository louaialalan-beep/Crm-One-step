import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PREVIEW_OWNER_ID, stripUndefined, useAuth } from './AuthContext';
import { useLeadsContacts } from './LeadsContactsContext';
import { telephonyFirestoreService } from '../services/telephonyFirestoreService';
import type {
  ActiveCallSession,
  CallDisposition,
  CallLog,
  CallRecordType,
  CrmTask,
  TelephonyConfig,
  TelephonyProvider as TelephonyProviderType,
  Touchpoint,
} from '../types/crm';
import {
  buildCallLogSummaryLine,
  buildDefaultTelephonyConfig,
  buildSeedCallLogs,
  matchPhoneToCrmRecord,
  sanitizeTelephonyDocId,
} from '../utils/telephonyLogic';

export interface StartCallInput {
  phone: string;
  recordId?: string;
  recordType?: CallRecordType;
  recordName?: string;
  leadUniqueId?: string;
  companyName?: string;
}

export interface SaveTelephonyConfigInput {
  provider: TelephonyProviderType;
  enabled: boolean;
  display_name: string;
  caller_id_number: string;
  sip_domain?: string;
  sip_username?: string;
  account_sid?: string;
  unifonic_app_sid?: string;
  webhook_url?: string;
  secret?: string;
  record_calls: boolean;
  auto_log_calls: boolean;
  screen_pop_enabled: boolean;
}

export interface TestTelephonyResult {
  ok: boolean;
  provider: string;
  latencyMs: number;
  testedAt: string;
  message: string;
}

export interface TelephonyContextValue {
  telephonyConfig: TelephonyConfig;
  callLogs: CallLog[];
  activeCall: ActiveCallSession | null;
  softphoneOpen: boolean;
  setSoftphoneOpen: (open: boolean) => void;

  saveTelephonyConfig: (input: SaveTelephonyConfigInput) => Promise<TelephonyConfig>;
  testTelephonyConnection: (input: SaveTelephonyConfigInput) => Promise<TestTelephonyResult>;

  startOutboundCall: (input: StartCallInput) => void;
  simulateIncomingCall: (mode?: 'matched' | 'unknown' | 'auto', customPhone?: string) => void;
  answerIncomingCall: () => void;
  rejectIncomingCall: () => Promise<void>;
  toggleMute: () => void;
  toggleHold: () => void;
  updateActiveCallDraft: (patch: { disposition?: CallDisposition; notes?: string }) => void;
  endCallAndLog: () => Promise<CallLog | null>;
  createFollowUpTaskFromActiveCall: () => Promise<CrmTask | null>;
  createLeadFromUnknownCaller: () => Promise<string | null>;

  getCallLogsForRecord: (params: {
    recordId?: string;
    leadUniqueId?: string;
    phone?: string;
  }) => CallLog[];

  cardScannerOpen: boolean;
  cardScannerDefaultTarget: 'lead' | 'contact';
  openCardScanner: (target?: 'lead' | 'contact') => void;
  closeCardScanner: () => void;
}

const TelephonyContext = createContext<TelephonyContextValue | null>(null);

const STORAGE_CONFIGS_KEY = 'riwaq_telephony_configs_v1';
const STORAGE_CALL_LOGS_KEY = 'riwaq_telephony_call_logs_v1';

function loadLocalMap<T>(key: string): Record<string, T> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, T>;
  } catch {
    return {};
  }
}

function saveLocalMap<T>(key: string, map: Record<string, T>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function TelephonyProvider({ children }: { children: React.ReactNode }) {
  const {
    firebaseUser,
    currentUser,
    currentOrgId,
    setData,
    setSignals,
  } = useAuth();
  const { leads, contacts, createLead } = useLeadsContacts();

  const ownerId = firebaseUser?.uid ?? PREVIEW_OWNER_ID;

  const [configsByOrg, setConfigsByOrg] = useState<Record<string, TelephonyConfig>>(() =>
    loadLocalMap<TelephonyConfig>(STORAGE_CONFIGS_KEY)
  );
  const [logsByOrg, setLogsByOrg] = useState<Record<string, CallLog[]>>(() =>
    loadLocalMap<CallLog[]>(STORAGE_CALL_LOGS_KEY)
  );
  const [firestoreConfigs, setFirestoreConfigs] = useState<TelephonyConfig[]>([]);
  const [firestoreCallLogs, setFirestoreCallLogs] = useState<CallLog[]>([]);

  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [softphoneOpen, setSoftphoneOpen] = useState(false);
  const [cardScannerOpen, setCardScannerOpen] = useState(false);
  const [cardScannerDefaultTarget, setCardScannerDefaultTarget] = useState<'lead' | 'contact'>('lead');

  const incomingToggleRef = useRef(0);

  // Subscribe to Firestore when authenticated
  useEffect(() => {
    if (!firebaseUser?.uid) {
      setFirestoreConfigs([]);
      setFirestoreCallLogs([]);
      return;
    }
    const unsubCfg = telephonyFirestoreService.subscribeConfigs(firebaseUser.uid, (list) => {
      setFirestoreConfigs(list);
    });
    const unsubLogs = telephonyFirestoreService.subscribeCallLogs(firebaseUser.uid, (list) => {
      setFirestoreCallLogs(list);
    });
    return () => {
      unsubCfg();
      unsubLogs();
    };
  }, [firebaseUser?.uid]);

  // Seed default config & call logs for current org in Preview Mode if absent
  useEffect(() => {
    if (firebaseUser?.uid) return;
    setConfigsByOrg((prev) => {
      if (prev[currentOrgId]) return prev;
      const next = {
        ...prev,
        [currentOrgId]: buildDefaultTelephonyConfig(ownerId, currentOrgId),
      };
      saveLocalMap(STORAGE_CONFIGS_KEY, next);
      return next;
    });
  }, [currentOrgId, firebaseUser?.uid, ownerId]);

  useEffect(() => {
    if (firebaseUser?.uid) return;
    setLogsByOrg((prev) => {
      if (prev[currentOrgId] && prev[currentOrgId].length > 0) return prev;
      const seeded = buildSeedCallLogs(
        ownerId,
        currentOrgId,
        leads,
        contacts,
        currentUser.fullName
      );
      if (seeded.length === 0 && prev[currentOrgId]) return prev;
      const next = {
        ...prev,
        [currentOrgId]: seeded,
      };
      saveLocalMap(STORAGE_CALL_LOGS_KEY, next);
      return next;
    });
  }, [contacts, currentOrgId, currentUser.fullName, firebaseUser?.uid, leads, ownerId]);

  // Live 1-second duration timer while call is active
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'active') return;
    const interval = window.setInterval(() => {
      setActiveCall((prev) => {
        if (!prev || prev.status !== 'active') return prev;
        const baseMs = prev.connectedAtMs ?? prev.startedAtMs;
        const elapsed = Math.max(prev.durationSec + 1, Math.floor((Date.now() - baseMs) / 1000));
        return { ...prev, durationSec: elapsed };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeCall?.callId, activeCall?.status]);

  const telephonyConfig = useMemo<TelephonyConfig>(() => {
    if (firebaseUser?.uid) {
      const matched = firestoreConfigs.find((c) => c.org_id === currentOrgId);
      if (matched) return matched;
    }
    return configsByOrg[currentOrgId] ?? buildDefaultTelephonyConfig(ownerId, currentOrgId);
  }, [configsByOrg, currentOrgId, firebaseUser?.uid, firestoreConfigs, ownerId]);

  const callLogs = useMemo<CallLog[]>(() => {
    const raw = firebaseUser?.uid
      ? firestoreCallLogs.filter((l) => l.org_id === currentOrgId)
      : logsByOrg[currentOrgId] ?? [];
    return [...raw].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }, [currentOrgId, firebaseUser?.uid, firestoreCallLogs, logsByOrg]);

  const saveTelephonyConfig = useCallback(
    async (input: SaveTelephonyConfigInput): Promise<TelephonyConfig> => {
      const nowIso = new Date().toISOString();
      const resp = await fetch('/api/telephony/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          org_id: currentOrgId,
          ...input,
        }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        config?: Partial<TelephonyConfig>;
      };
      if (!resp.ok || !json.ok || !json.config) {
        throw new Error(json.error || 'تعذر حفظ إعدادات الهاتف السحابي.');
      }

      const existing = telephonyConfig;
      const isNew = !firestoreConfigs.some((c) => c.id === existing.id);
      const nextCfg: TelephonyConfig = {
        id: existing.id || sanitizeTelephonyDocId(`tel_cfg_${currentOrgId}`),
        ownerId,
        org_id: currentOrgId,
        provider: (json.config.provider as TelephonyProviderType) ?? input.provider,
        enabled: Boolean(json.config.enabled),
        display_name: json.config.display_name || input.display_name,
        caller_id_number: json.config.caller_id_number || input.caller_id_number,
        sip_domain: json.config.sip_domain,
        sip_username: json.config.sip_username,
        account_sid: json.config.account_sid,
        unifonic_app_sid: json.config.unifonic_app_sid,
        webhook_url: json.config.webhook_url,
        has_credentials: Boolean(json.config.has_credentials),
        credential_hint: json.config.credential_hint,
        encrypted_secret_blob: json.config.encrypted_secret_blob,
        record_calls: Boolean(json.config.record_calls),
        auto_log_calls: Boolean(json.config.auto_log_calls),
        screen_pop_enabled: Boolean(json.config.screen_pop_enabled),
        status: json.config.status || 'connected',
        last_tested_at: json.config.last_tested_at || nowIso,
        createdAt: existing.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setConfigsByOrg((prev) => {
        const updated = { ...prev, [currentOrgId]: nextCfg };
        saveLocalMap(STORAGE_CONFIGS_KEY, updated);
        return updated;
      });

      if (firebaseUser?.uid) {
        await telephonyFirestoreService.saveConfig(nextCfg, isNew);
      }

      return nextCfg;
    },
    [currentOrgId, firebaseUser?.uid, firestoreConfigs, ownerId, telephonyConfig]
  );

  const testTelephonyConnection = useCallback(
    async (input: SaveTelephonyConfigInput): Promise<TestTelephonyResult> => {
      const resp = await fetch('/api/telephony/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          has_credentials: telephonyConfig.has_credentials,
        }),
      });
      return (await resp.json()) as TestTelephonyResult;
    },
    [telephonyConfig.has_credentials]
  );

  const startOutboundCall = useCallback(
    (input: StartCallInput) => {
      const lookup = matchPhoneToCrmRecord(input.phone, leads, contacts);
      const now = Date.now();
      const session: ActiveCallSession = {
        callId: sanitizeTelephonyDocId(`call_${currentOrgId}_${now}`),
        direction: 'outbound',
        status: 'active',
        phone_number: (input.phone || lookup.phone_number || '+966 50 000 0000').trim(),
        record_id: input.recordId ?? lookup.record_id,
        record_type: input.recordType ?? lookup.record_type,
        record_name: input.recordName?.trim() || lookup.record_name,
        lead_unique_id: input.leadUniqueId ?? lookup.lead_unique_id,
        company_name: input.companyName ?? lookup.company_name,
        startedAtMs: now,
        connectedAtMs: now,
        durationSec: 0,
        isMuted: false,
        isOnHold: false,
        disposition: 'تم الرد - مهتم',
        notes: '',
        recordingEnabled: telephonyConfig.record_calls,
        followUpTaskCreated: false,
      };
      setActiveCall(session);
      setSoftphoneOpen(true);
    },
    [contacts, currentOrgId, leads, telephonyConfig.record_calls]
  );

  const simulateIncomingCall = useCallback(
    (mode: 'matched' | 'unknown' | 'auto' = 'auto', customPhone?: string) => {
      let chosenPhone = customPhone?.trim() || '';
      if (!chosenPhone) {
        const useMatched =
          mode === 'matched' ||
          (mode === 'auto' && incomingToggleRef.current % 2 === 0);
        incomingToggleRef.current += 1;

        if (useMatched) {
          const candidateLead = leads.find((l) => l.phone && l.phone.trim().length >= 7);
          const candidateContact = contacts.find((c) => c.phone && c.phone.trim().length >= 7);
          chosenPhone =
            candidateLead?.phone || candidateContact?.phone || '+966 55 881 4420';
        } else {
          chosenPhone = `+966 59 ${String(Math.floor(100 + Math.random() * 899))} ${String(
            Math.floor(1000 + Math.random() * 8999)
          )}`;
        }
      }

      const lookup = matchPhoneToCrmRecord(chosenPhone, leads, contacts);
      const now = Date.now();
      const session: ActiveCallSession = {
        callId: sanitizeTelephonyDocId(`call_in_${currentOrgId}_${now}`),
        direction: 'inbound',
        status: 'ringing',
        phone_number: lookup.phone_number,
        record_id: lookup.record_id,
        record_type: lookup.record_type,
        record_name: lookup.record_name,
        lead_unique_id: lookup.lead_unique_id,
        company_name: lookup.company_name,
        startedAtMs: now,
        durationSec: 0,
        isMuted: false,
        isOnHold: false,
        disposition: 'تم الرد - مهتم',
        notes: '',
        recordingEnabled: telephonyConfig.record_calls,
        followUpTaskCreated: false,
      };
      setActiveCall(session);
      setSoftphoneOpen(true);
    },
    [contacts, currentOrgId, leads, telephonyConfig.record_calls]
  );

  const answerIncomingCall = useCallback(() => {
    setActiveCall((prev) => {
      if (!prev || prev.status !== 'ringing') return prev;
      return {
        ...prev,
        status: 'active',
        connectedAtMs: Date.now(),
        durationSec: 0,
      };
    });
  }, []);

  const persistCallLogAndTouchpoint = useCallback(
    async (
      session: ActiveCallSession,
      overrideDisposition?: CallDisposition
    ): Promise<CallLog> => {
      const nowIso = new Date().toISOString();
      const disposition = overrideDisposition ?? session.disposition;
      const finalDuration =
        session.status === 'ringing'
          ? 0
          : Math.max(
              session.durationSec,
              session.connectedAtMs
                ? Math.floor((Date.now() - session.connectedAtMs) / 1000)
                : session.durationSec
            );

      const newLog: CallLog = {
        id: sanitizeTelephonyDocId(session.callId || `call_${Date.now()}`),
        ownerId,
        org_id: currentOrgId,
        record_id: session.record_id,
        record_type: session.record_type,
        record_name: session.record_name || 'متصل',
        lead_unique_id: session.lead_unique_id,
        phone_number: session.phone_number,
        direction: session.direction,
        duration_sec: finalDuration,
        disposition,
        notes: session.notes.trim() || undefined,
        recording_url:
          session.recordingEnabled && finalDuration > 0
            ? `https://recordings.crm-onestep.local/${currentOrgId}/${session.callId}.wav`
            : undefined,
        provider: telephonyConfig.provider,
        owner_id: ownerId,
        owner_name: currentUser.fullName,
        created_at: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setLogsByOrg((prev) => {
        const existingList = prev[currentOrgId] ?? [];
        const updated = {
          ...prev,
          [currentOrgId]: [newLog, ...existingList.filter((l) => l.id !== newLog.id)],
        };
        saveLocalMap(STORAGE_CALL_LOGS_KEY, updated);
        return updated;
      });

      if (firebaseUser?.uid) {
        await telephonyFirestoreService.saveCallLog(newLog, true);
      }

      // Auto-append a Touchpoint into the CRM timeline when auto_log_calls is enabled
      if (telephonyConfig.auto_log_calls) {
        const tpId = `tp_call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const entityType: Touchpoint['relatedEntityType'] =
          session.record_type === 'contact'
            ? 'contact'
            : session.record_type === 'deal'
              ? 'deal'
              : session.record_type === 'account'
                ? 'account'
                : 'lead';

        const summary = buildCallLogSummaryLine(newLog);
        const touchpoint: Touchpoint = {
          id: tpId,
          ownerId,
          org_id: currentOrgId,
          channel: 'مكالمة',
          relatedEntityType: entityType,
          relatedEntityId: session.record_id || newLog.id,
          relatedEntityName: session.record_name,
          leadId: session.record_type === 'lead' ? session.record_id : undefined,
          leadUniqueId: session.lead_unique_id,
          summary,
          occurredAt: new Date().toISOString(),
          eventType: session.direction === 'inbound' ? 'مكالمة واردة' : 'مكالمة صادرة',
        };

        setData((prev) => ({
          ...prev,
          touchpoints: [touchpoint, ...prev.touchpoints],
        }));

        if (firebaseUser?.uid) {
          try {
            await setDoc(
              doc(db, 'touchpoints', tpId),
              stripUndefined({
                ...touchpoint,
                ownerId: firebaseUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              })
            );
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `touchpoints/${tpId}`);
          }
        }
      }

      setSignals((prev) => [
        {
          id: `sig_call_${Date.now()}`,
          org_id: currentOrgId,
          title:
            session.direction === 'inbound'
              ? `مكالمة واردة من ${session.record_name}`
              : `تم تسجيل مكالمة صادرة مع ${session.record_name}`,
          description: buildCallLogSummaryLine(newLog),
          category: 'lead',
          timeLabel: 'الآن',
          unread: true,
          route:
            session.record_type === 'lead' && session.record_id
              ? `/leads/${session.record_id}`
              : '/activities',
        },
        ...prev,
      ]);

      return newLog;
    },
    [
      currentOrgId,
      currentUser.fullName,
      firebaseUser?.uid,
      ownerId,
      setData,
      setSignals,
      telephonyConfig.auto_log_calls,
      telephonyConfig.provider,
    ]
  );

  const rejectIncomingCall = useCallback(async () => {
    if (!activeCall) return;
    const snapshot = activeCall;
    setActiveCall(null);
    await persistCallLogAndTouchpoint(snapshot, 'لا يوجد رد');
  }, [activeCall, persistCallLogAndTouchpoint]);

  const toggleMute = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, isMuted: !prev.isMuted } : null));
  }, []);

  const toggleHold = useCallback(() => {
    setActiveCall((prev) => (prev ? { ...prev, isOnHold: !prev.isOnHold } : null));
  }, []);

  const updateActiveCallDraft = useCallback(
    (patch: { disposition?: CallDisposition; notes?: string }) => {
      setActiveCall((prev) => (prev ? { ...prev, ...patch } : null));
    },
    []
  );

  const endCallAndLog = useCallback(async (): Promise<CallLog | null> => {
    if (!activeCall) return null;
    const snapshot = activeCall;
    setActiveCall(null);
    return persistCallLogAndTouchpoint(snapshot);
  }, [activeCall, persistCallLogAndTouchpoint]);

  const createFollowUpTaskFromActiveCall = useCallback(async (): Promise<CrmTask | null> => {
    if (!activeCall) return null;
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const taskId = `tsk_call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newTask: CrmTask = {
      id: taskId,
      ownerId,
      org_id: currentOrgId,
      title: `متابعة مكالمة مع ${activeCall.record_name} (${activeCall.disposition})`,
      priority: 'عالية',
      status: 'قيد التنفيذ',
      dueDate: tomorrow,
      relatedTo: `${activeCall.record_name}${
        activeCall.lead_unique_id ? ` (${activeCall.lead_unique_id})` : ''
      }`,
      assignedToName: currentUser.fullName,
      leadId: activeCall.record_type === 'lead' ? activeCall.record_id : undefined,
      leadUniqueId: activeCall.lead_unique_id,
    };

    setData((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));

    setActiveCall((prev) => (prev ? { ...prev, followUpTaskCreated: true } : null));

    if (firebaseUser?.uid) {
      try {
        await setDoc(
          doc(db, 'tasks', taskId),
          stripUndefined({
            ...newTask,
            ownerId: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `tasks/${taskId}`);
      }
    }

    return newTask;
  }, [activeCall, currentOrgId, currentUser.fullName, firebaseUser?.uid, ownerId, setData]);

  const createLeadFromUnknownCaller = useCallback(async (): Promise<string | null> => {
    if (!activeCall) return null;
    const created = await createLead({
      fullName:
        activeCall.record_name && activeCall.record_name !== 'متصل غير مسجل'
          ? activeCall.record_name
          : `عميل متصل (${activeCall.phone_number})`,
      company: activeCall.company_name || 'عميل وارد عبر الهاتف السحابي',
      phone: activeCall.phone_number,
      source: 'اتصال هاتفي وارد',
      channel: 'phone',
      status: 'جديد',
      assignedToName: currentUser.fullName,
      notes: activeCall.notes || 'تم الإنشاء تلقائياً من شاشة المكالمة الواردة (Screen-Pop).',
      estimatedValue: 25000,
    });
    if (!created) return null;

    setActiveCall((prev) =>
      prev
        ? {
            ...prev,
            record_id: created.id,
            record_type: 'lead',
            record_name: created.fullName,
            lead_unique_id: created.unique_id,
            company_name: created.company,
          }
        : null
    );
    return created.id;
  }, [activeCall, createLead]);

  const getCallLogsForRecord = useCallback(
    ({
      recordId,
      leadUniqueId,
      phone,
    }: {
      recordId?: string;
      leadUniqueId?: string;
      phone?: string;
    }): CallLog[] => {
      const normalizedTarget = (phone || '').replace(/\D/g, '').slice(-9);
      return callLogs.filter((log) => {
        if (recordId && log.record_id === recordId) return true;
        if (leadUniqueId && log.lead_unique_id && log.lead_unique_id === leadUniqueId) return true;
        if (normalizedTarget.length >= 9) {
          const logNorm = (log.phone_number || '').replace(/\D/g, '').slice(-9);
          if (logNorm === normalizedTarget) return true;
        }
        return false;
      });
    },
    [callLogs]
  );

  const openCardScanner = useCallback((target: 'lead' | 'contact' = 'lead') => {
    setCardScannerDefaultTarget(target);
    setCardScannerOpen(true);
  }, []);

  const closeCardScanner = useCallback(() => {
    setCardScannerOpen(false);
  }, []);

  const value = useMemo<TelephonyContextValue>(
    () => ({
      telephonyConfig,
      callLogs,
      activeCall,
      softphoneOpen,
      setSoftphoneOpen,
      saveTelephonyConfig,
      testTelephonyConnection,
      startOutboundCall,
      simulateIncomingCall,
      answerIncomingCall,
      rejectIncomingCall,
      toggleMute,
      toggleHold,
      updateActiveCallDraft,
      endCallAndLog,
      createFollowUpTaskFromActiveCall,
      createLeadFromUnknownCaller,
      getCallLogsForRecord,
      cardScannerOpen,
      cardScannerDefaultTarget,
      openCardScanner,
      closeCardScanner,
    }),
    [
      activeCall,
      answerIncomingCall,
      callLogs,
      cardScannerDefaultTarget,
      cardScannerOpen,
      closeCardScanner,
      createFollowUpTaskFromActiveCall,
      createLeadFromUnknownCaller,
      endCallAndLog,
      getCallLogsForRecord,
      openCardScanner,
      rejectIncomingCall,
      saveTelephonyConfig,
      simulateIncomingCall,
      softphoneOpen,
      startOutboundCall,
      telephonyConfig,
      testTelephonyConnection,
      toggleHold,
      toggleMute,
      updateActiveCallDraft,
    ]
  );

  return <TelephonyContext.Provider value={value}>{children}</TelephonyContext.Provider>;
}

export function useTelephony(): TelephonyContextValue {
  const ctx = useContext(TelephonyContext);
  if (!ctx) {
    throw new Error('useTelephony must be used inside TelephonyProvider');
  }
  return ctx;
}
