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
import type {
  CaseComment,
  SlaPolicy,
  SupportCase,
  WebformDefinition,
} from '../types/crm';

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

function sanitizeWebformPayload(wf: WebformDefinition): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: wf.ownerId,
    org_id: wf.org_id,
    name: wf.name.trim().slice(0, 160),
    description: wf.description?.trim() ? wf.description.trim().slice(0, 600) : undefined,
    form_type: wf.form_type === 'web_to_case' ? 'web_to_case' : 'web_to_lead',
    active: Boolean(wf.active),
    fields: (wf.fields || []).slice(0, 40).map((f) =>
      stripUndefinedDeep({
        id: f.id.slice(0, 80),
        api_name: f.api_name.slice(0, 80),
        label: f.label.trim().slice(0, 140),
        field_type: f.field_type,
        required: Boolean(f.required),
        placeholder: f.placeholder?.trim().slice(0, 200),
        options: Array.isArray(f.options) ? f.options.slice(0, 30) : undefined,
      })
    ),
    assignment_mode: wf.assignment_mode === 'specific_owner' ? 'specific_owner' : 'round_robin',
    assigned_owner_name: wf.assigned_owner_name?.trim() ? wf.assigned_owner_name.trim().slice(0, 160) : undefined,
    auto_response_email: Boolean(wf.auto_response_email),
    auto_response_whatsapp: Boolean(wf.auto_response_whatsapp),
    auto_response_message: wf.auto_response_message?.trim()
      ? wf.auto_response_message.trim().slice(0, 2000)
      : undefined,
    thank_you_message: wf.thank_you_message.trim().slice(0, 600) || 'شكراً لتواصلك معنا.',
    redirect_url: wf.redirect_url?.trim() ? wf.redirect_url.trim().slice(0, 512) : undefined,
    honeypot_enabled: Boolean(wf.honeypot_enabled),
    primary_color: wf.primary_color?.trim() ? wf.primary_color.trim().slice(0, 32) : '#2563EB',
    submissions_count: Math.max(0, Math.min(10000000, Math.round(Number(wf.submissions_count) || 0))),
    last_submitted_at: wf.last_submitted_at?.slice(0, 80),
  });
}

function sanitizeSupportCasePayload(c: SupportCase): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: c.ownerId,
    org_id: c.org_id,
    case_number: c.case_number.trim().slice(0, 40),
    subject: c.subject.trim().slice(0, 240),
    description: (c.description || '').trim().slice(0, 8000),
    status: c.status,
    priority: c.priority,
    origin: c.origin,
    category: c.category?.trim() ? c.category.trim().slice(0, 120) : undefined,
    owner_name: c.owner_name.trim().slice(0, 160) || 'فريق الدعم الفني',
    contact_id: c.contact_id?.slice(0, 128),
    contact_name: c.contact_name.trim().slice(0, 180) || 'عميل',
    contact_email: (c.contact_email || '').trim().slice(0, 254),
    contact_phone: c.contact_phone?.trim() ? c.contact_phone.trim().slice(0, 40) : undefined,
    account_id: c.account_id?.slice(0, 128),
    account_name: c.account_name?.trim() ? c.account_name.trim().slice(0, 180) : undefined,
    deal_id: c.deal_id?.slice(0, 128),
    deal_title: c.deal_title?.trim() ? c.deal_title.trim().slice(0, 200) : undefined,
    lead_unique_id: c.lead_unique_id?.trim() ? c.lead_unique_id.trim().slice(0, 64) : undefined,
    sla_due_at: c.sla_due_at.slice(0, 80),
    sla_breached: Boolean(c.sla_breached),
    sla_escalated_at: c.sla_escalated_at?.slice(0, 80),
    resolved_at: c.resolved_at?.slice(0, 80),
  });
}

function sanitizeCaseCommentPayload(cm: CaseComment): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: cm.ownerId,
    org_id: cm.org_id,
    case_id: cm.case_id.slice(0, 128),
    customer_email: cm.customer_email?.trim() ? cm.customer_email.trim().slice(0, 254) : undefined,
    visibility: cm.visibility === 'internal_note' ? 'internal_note' : 'public_reply',
    author_role: cm.author_role,
    author_name: cm.author_name.trim().slice(0, 180) || 'عضو الفريق',
    body: cm.body.trim().slice(0, 6000),
  });
}

function sanitizeSlaPolicyPayload(policy: SlaPolicy): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: policy.ownerId,
    org_id: policy.org_id,
    name: policy.name.trim().slice(0, 160),
    active: Boolean(policy.active),
    targets_hours: {
      عاجلة: Math.max(0.5, Math.min(720, Number(policy.targets_hours['عاجلة']) || 2)),
      عالية: Math.max(0.5, Math.min(720, Number(policy.targets_hours['عالية']) || 4)),
      متوسطة: Math.max(0.5, Math.min(720, Number(policy.targets_hours['متوسطة']) || 24)),
      منخفضة: Math.max(0.5, Math.min(720, Number(policy.targets_hours['منخفضة']) || 48)),
    },
    auto_escalate_on_breach: Boolean(policy.auto_escalate_on_breach),
    escalation_owner_name: policy.escalation_owner_name?.trim().slice(0, 160) || 'مشرف الدعم الفني',
    warning_threshold_percent: Math.max(
      10,
      Math.min(99, Math.round(Number(policy.warning_threshold_percent) || 75))
    ),
  });
}

export const serviceDeskFirestoreService = {
  subscribeWebforms(
    ownerId: string,
    onData: (forms: WebformDefinition[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(collection(db, 'webforms'), where('ownerId', '==', ownerId), limit(100));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as WebformDefinition),
            id: d.id,
            createdAt: normalizeTimestampString(data.createdAt),
            updatedAt: normalizeTimestampString(data.updatedAt),
          };
        });
        onData(items);
      },
      (err) => {
        onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'webforms');
      }
    );
  },

  subscribeCases(
    ownerId: string,
    onData: (cases: SupportCase[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(collection(db, 'cases'), where('ownerId', '==', ownerId), limit(300));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as SupportCase),
            id: d.id,
            createdAt: normalizeTimestampString(data.createdAt),
            updatedAt: normalizeTimestampString(data.updatedAt),
          };
        });
        onData(items);
      },
      (err) => {
        onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'cases');
      }
    );
  },

  subscribeCaseComments(
    ownerId: string,
    onData: (comments: CaseComment[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(collection(db, 'case_comments'), where('ownerId', '==', ownerId), limit(600));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as CaseComment),
            id: d.id,
            createdAt: normalizeTimestampString(data.createdAt),
            updatedAt: data.updatedAt ? normalizeTimestampString(data.updatedAt) : undefined,
          };
        });
        onData(items);
      },
      (err) => {
        onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'case_comments');
      }
    );
  },

  subscribeSlaPolicies(
    ownerId: string,
    onData: (policies: SlaPolicy[]) => void,
    onError?: (err: unknown) => void
  ): Unsubscribe {
    const q = query(collection(db, 'sla_policies'), where('ownerId', '==', ownerId), limit(50));
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as SlaPolicy),
            id: d.id,
            createdAt: normalizeTimestampString(data.createdAt),
            updatedAt: normalizeTimestampString(data.updatedAt),
          };
        });
        onData(items);
      },
      (err) => {
        onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'sla_policies');
      }
    );
  },

  async upsertWebform(wf: WebformDefinition, isNew: boolean): Promise<void> {
    const payload = sanitizeWebformPayload(wf);
    try {
      await setDoc(
        doc(db, 'webforms', wf.id),
        isNew
          ? { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
          : { ...payload, updatedAt: serverTimestamp() },
        { merge: !isNew }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `webforms/${wf.id}`);
    }
  },

  async deleteWebform(formId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'webforms', formId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `webforms/${formId}`);
    }
  },

  async upsertSupportCase(supportCase: SupportCase, isNew: boolean): Promise<void> {
    const payload = sanitizeSupportCasePayload(supportCase);
    try {
      await setDoc(
        doc(db, 'cases', supportCase.id),
        isNew
          ? { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
          : { ...payload, updatedAt: serverTimestamp() },
        { merge: !isNew }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `cases/${supportCase.id}`);
    }
  },

  async deleteSupportCase(caseId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'cases', caseId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cases/${caseId}`);
    }
  },

  async createCaseComment(comment: CaseComment): Promise<void> {
    const payload = sanitizeCaseCommentPayload(comment);
    try {
      await setDoc(doc(db, 'case_comments', comment.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `case_comments/${comment.id}`);
    }
  },

  async upsertSlaPolicy(policy: SlaPolicy, isNew: boolean): Promise<void> {
    const payload = sanitizeSlaPolicyPayload(policy);
    try {
      await setDoc(
        doc(db, 'sla_policies', policy.id),
        isNew
          ? { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }
          : { ...payload, updatedAt: serverTimestamp() },
        { merge: !isNew }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sla_policies/${policy.id}`);
    }
  },
};
