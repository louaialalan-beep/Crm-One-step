import {
  collection,
  deleteDoc,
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
import type { CallLog, TelephonyConfig } from '../types/crm';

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

function normalizeTimestampString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function sanitizeTelephonyConfigPayload(cfg: TelephonyConfig): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: cfg.ownerId,
    org_id: cfg.org_id,
    provider: cfg.provider,
    enabled: Boolean(cfg.enabled),
    display_name: (cfg.display_name || 'السنترال السحابي').trim().slice(0, 160),
    caller_id_number: (cfg.caller_id_number || '+966 11 510 8820').trim().slice(0, 40),
    sip_domain: cfg.sip_domain?.trim() ? cfg.sip_domain.trim().slice(0, 200) : undefined,
    sip_username: cfg.sip_username?.trim() ? cfg.sip_username.trim().slice(0, 160) : undefined,
    account_sid: cfg.account_sid?.trim() ? cfg.account_sid.trim().slice(0, 160) : undefined,
    unifonic_app_sid: cfg.unifonic_app_sid?.trim()
      ? cfg.unifonic_app_sid.trim().slice(0, 160)
      : undefined,
    webhook_url: cfg.webhook_url?.trim() ? cfg.webhook_url.trim().slice(0, 512) : undefined,
    has_credentials: Boolean(cfg.has_credentials),
    credential_hint: cfg.credential_hint?.trim() ? cfg.credential_hint.trim().slice(0, 64) : undefined,
    encrypted_secret_blob: cfg.encrypted_secret_blob?.trim()
      ? cfg.encrypted_secret_blob.trim().slice(0, 4000)
      : undefined,
    record_calls: Boolean(cfg.record_calls),
    auto_log_calls: Boolean(cfg.auto_log_calls),
    screen_pop_enabled: Boolean(cfg.screen_pop_enabled),
    status: cfg.status || 'connected',
    last_tested_at: cfg.last_tested_at?.slice(0, 80),
  });
}

function sanitizeCallLogPayload(log: CallLog): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: log.ownerId,
    org_id: log.org_id,
    record_id: log.record_id?.trim() ? log.record_id.trim().slice(0, 128) : undefined,
    record_type: log.record_type || 'unknown',
    record_name: (log.record_name || 'متصل').trim().slice(0, 180),
    lead_unique_id: log.lead_unique_id?.trim() ? log.lead_unique_id.trim().slice(0, 64) : undefined,
    phone_number: (log.phone_number || '').trim().slice(0, 40) || '+966 50 000 0000',
    direction: log.direction === 'inbound' ? 'inbound' : 'outbound',
    duration_sec: Math.max(0, Math.min(86400, Math.round(Number(log.duration_sec) || 0))),
    disposition: log.disposition,
    notes: log.notes?.trim() ? log.notes.trim().slice(0, 4000) : undefined,
    recording_url: log.recording_url?.trim() ? log.recording_url.trim().slice(0, 600) : undefined,
    provider: log.provider || 'simulated_softphone',
    owner_id: log.owner_id,
    owner_name: (log.owner_name || 'عضو الفريق').trim().slice(0, 160),
    follow_up_task_id: log.follow_up_task_id?.trim()
      ? log.follow_up_task_id.trim().slice(0, 128)
      : undefined,
    created_at: (log.created_at || new Date().toISOString()).slice(0, 80),
  });
}

export const telephonyFirestoreService = {
  subscribeConfigs(
    ownerId: string,
    onData: (configs: TelephonyConfig[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'telephony_configs'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: TelephonyConfig[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as Omit<TelephonyConfig, 'id' | 'createdAt' | 'updatedAt'>),
            id: d.id,
            createdAt: normalizeTimestampString(data.createdAt),
            updatedAt: normalizeTimestampString(data.updatedAt),
          };
        });
        onData(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'telephony_configs');
        onError?.(err);
      }
    );
  },

  subscribeCallLogs(
    ownerId: string,
    onData: (logs: CallLog[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'call_logs'),
      where('ownerId', '==', ownerId),
      limit(200)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: CallLog[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              ...(data as Omit<CallLog, 'id' | 'createdAt' | 'updatedAt'>),
              id: d.id,
              createdAt: normalizeTimestampString(data.createdAt),
              updatedAt: normalizeTimestampString(data.updatedAt),
            };
          })
          .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
        onData(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'call_logs');
        onError?.(err);
      }
    );
  },

  async saveConfig(cfg: TelephonyConfig, isNew: boolean): Promise<void> {
    const ref = doc(db, 'telephony_configs', cfg.id);
    const payload = sanitizeTelephonyConfigPayload(cfg);
    try {
      await setDoc(
        ref,
        {
          ...payload,
          ...(isNew ? { createdAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: !isNew }
      );
    } catch (err) {
      handleFirestoreError(
        err,
        isNew ? OperationType.CREATE : OperationType.UPDATE,
        `telephony_configs/${cfg.id}`
      );
    }
  },

  async saveCallLog(log: CallLog, isNew: boolean): Promise<void> {
    const ref = doc(db, 'call_logs', log.id);
    const payload = sanitizeCallLogPayload(log);
    try {
      await setDoc(
        ref,
        {
          ...payload,
          ...(isNew ? { createdAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: !isNew }
      );
    } catch (err) {
      handleFirestoreError(
        err,
        isNew ? OperationType.CREATE : OperationType.UPDATE,
        `call_logs/${log.id}`
      );
    }
  },

  async deleteCallLog(logId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'call_logs', logId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `call_logs/${logId}`);
    }
  },
};
