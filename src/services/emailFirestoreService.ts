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
  EmailConnection,
  EmailTemplate,
  EmailTrackingEvent,
  TrackedEmailMessage,
} from '../types/crm';
import { extractTemplateVariables } from '../utils/emailSyncLogic';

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
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function sanitizeEmailConnectionPayload(conn: EmailConnection): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: conn.ownerId,
    org_id: conn.org_id,
    user_id: conn.user_id.slice(0, 128),
    user_name: conn.user_name.trim().slice(0, 160) || 'مستخدم',
    provider: conn.provider,
    account_email: conn.account_email.trim().slice(0, 254),
    from_name: conn.from_name.trim().slice(0, 200) || conn.user_name.slice(0, 160),
    imap_host: conn.imap_host.trim().slice(0, 200),
    imap_port: Math.max(1, Math.min(65535, Math.round(Number(conn.imap_port) || 993))),
    imap_username: conn.imap_username.trim().slice(0, 254),
    imap_use_ssl: Boolean(conn.imap_use_ssl),
    imap_folder: (conn.imap_folder || 'INBOX').trim().slice(0, 120),
    smtp_host: conn.smtp_host.trim().slice(0, 200),
    smtp_port: Math.max(1, Math.min(65535, Math.round(Number(conn.smtp_port) || 587))),
    smtp_username: conn.smtp_username.trim().slice(0, 254),
    smtp_use_tls: Boolean(conn.smtp_use_tls),
    encrypted_imap_secret: conn.encrypted_imap_secret?.slice(0, 2000),
    encrypted_smtp_secret: conn.encrypted_smtp_secret?.slice(0, 2000),
    encrypted_oauth_token: conn.encrypted_oauth_token?.slice(0, 4000),
    has_credentials: Boolean(conn.has_credentials),
    email_signature: (conn.email_signature || '').slice(0, 2000),
    sharing_mode: conn.sharing_mode === 'private_only' ? 'private_only' : 'team_shared',
    sync_enabled: Boolean(conn.sync_enabled),
    sync_interval_minutes: Math.max(1, Math.min(120, Math.round(Number(conn.sync_interval_minutes) || 5))),
    status: conn.status,
    last_synced_at: conn.last_synced_at?.slice(0, 80),
  });
}

function sanitizeEmailTemplatePayload(tpl: EmailTemplate): Record<string, unknown> {
  const vars = Array.from(
    new Set([...(tpl.variables || []), ...extractTemplateVariables(`${tpl.subject} ${tpl.body_text}`)])
  ).slice(0, 20);

  return stripUndefinedDeep({
    ownerId: tpl.ownerId,
    org_id: tpl.org_id,
    name: tpl.name.trim().slice(0, 160),
    category: tpl.category,
    subject: tpl.subject.trim().slice(0, 260),
    body_text: tpl.body_text.trim().slice(0, 6000),
    variables: vars,
    created_by_name: tpl.created_by_name?.trim().slice(0, 160),
  });
}

function sanitizeEmailMessagePayload(msg: TrackedEmailMessage): Record<string, unknown> {
  return stripUndefinedDeep({
    ownerId: msg.ownerId,
    org_id: msg.org_id,
    lead_uid: msg.lead_uid.trim().slice(0, 64),
    lead_id: msg.lead_id?.slice(0, 128),
    contact_id: msg.contact_id?.slice(0, 128),
    deal_id: msg.deal_id?.slice(0, 128),
    customer_name: msg.customer_name?.trim().slice(0, 180),
    direction: msg.direction,
    from_email: msg.from_email.trim().slice(0, 254),
    to_email: msg.to_email.trim().slice(0, 254),
    cc_email: msg.cc_email?.trim() ? msg.cc_email.trim().slice(0, 500) : undefined,
    bcc_email: msg.bcc_email?.trim() ? msg.bcc_email.trim().slice(0, 500) : undefined,
    subject: msg.subject.trim().slice(0, 300),
    body_text: msg.body_text.slice(0, 12000),
    body_html: msg.body_html?.slice(0, 20000),
    attached_quote_id: msg.attached_quote_id?.slice(0, 128),
    attached_quote_number: msg.attached_quote_number?.slice(0, 80),
    attached_quote_amount:
      typeof msg.attached_quote_amount === 'number' && Number.isFinite(msg.attached_quote_amount)
        ? Math.max(0, Math.min(1000000000, msg.attached_quote_amount))
        : undefined,
    tracking_enabled: Boolean(msg.tracking_enabled),
    tracking_pixel_url: msg.tracking_pixel_url?.slice(0, 600),
    tracked_link_url: msg.tracked_link_url?.slice(0, 800),
    open_count: Math.max(0, Math.min(100000, Math.round(msg.open_count || 0))),
    click_count: Math.max(0, Math.min(100000, Math.round(msg.click_count || 0))),
    last_opened_at: msg.last_opened_at?.slice(0, 80),
    last_clicked_at: msg.last_clicked_at?.slice(0, 80),
    sharing_mode: msg.sharing_mode === 'private_only' ? 'private_only' : 'team_shared',
    sender_user_id: msg.sender_user_id.slice(0, 128),
    folder: (msg.folder || 'SENT').slice(0, 80),
    status: msg.status,
    message_id_header: msg.message_id_header?.slice(0, 200),
    in_reply_to: msg.in_reply_to?.slice(0, 200),
  });
}

export interface EncryptEmailCredentialsResponse {
  ok: boolean;
  encrypted_imap_secret?: string;
  encrypted_smtp_secret?: string;
  encrypted_oauth_token?: string;
  algorithm?: string;
  error?: string;
}

export interface TestEmailConnectionResponse {
  ok: boolean;
  imapVerified: boolean;
  smtpVerified: boolean;
  latencyMs?: number;
  message: string;
}

export const emailFirestoreService = {
  subscribeConnections(
    ownerId: string,
    onData: (items: EmailConnection[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'email_connections'),
      where('ownerId', '==', ownerId),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as unknown as Omit<EmailConnection, 'id'>),
            id: d.id,
            createdAt: normalizeTimestampString(raw.createdAt),
            updatedAt: normalizeTimestampString(raw.updatedAt),
          };
        });
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'email_connections')
    );
  },

  subscribeTemplates(
    ownerId: string,
    onData: (items: EmailTemplate[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'email_templates'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as unknown as Omit<EmailTemplate, 'id'>),
            id: d.id,
            createdAt: normalizeTimestampString(raw.createdAt),
            updatedAt: normalizeTimestampString(raw.updatedAt),
          };
        });
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'email_templates')
    );
  },

  subscribeMessages(
    ownerId: string,
    onData: (items: TrackedEmailMessage[]) => void
  ): Unsubscribe {
    const q = query(
      collection(db, 'email_messages'),
      where('ownerId', '==', ownerId),
      limit(250)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          return {
            ...(raw as unknown as Omit<TrackedEmailMessage, 'id'>),
            id: d.id,
            createdAt: normalizeTimestampString(raw.createdAt),
            updatedAt: normalizeTimestampString(raw.updatedAt),
          };
        });
        onData(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'email_messages')
    );
  },

  async upsertConnection(conn: EmailConnection, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeEmailConnectionPayload(conn);
      const ref = doc(db, 'email_connections', conn.id);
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
        `email_connections/${conn.id}`
      );
    }
  },

  async deleteConnection(connectionId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'email_connections', connectionId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `email_connections/${connectionId}`);
    }
  },

  async upsertTemplate(tpl: EmailTemplate, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeEmailTemplatePayload(tpl);
      const ref = doc(db, 'email_templates', tpl.id);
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
        `email_templates/${tpl.id}`
      );
    }
  },

  async deleteTemplate(templateId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'email_templates', templateId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `email_templates/${templateId}`);
    }
  },

  async upsertMessage(msg: TrackedEmailMessage, isCreate: boolean): Promise<void> {
    try {
      const payload = sanitizeEmailMessagePayload(msg);
      const ref = doc(db, 'email_messages', msg.id);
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
        `email_messages/${msg.id}`
      );
    }
  },

  async encryptCredentials(params: {
    imapPassword?: string;
    smtpPassword?: string;
    oauthToken?: string;
  }): Promise<EncryptEmailCredentialsResponse> {
    const res = await fetch('/api/email/encrypt-credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as EncryptEmailCredentialsResponse;
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'فشل تشفير بيانات اعتماد البريد على الخادم.');
    }
    return data;
  },

  async testConnection(params: {
    provider: string;
    imap_host: string;
    imap_port: number;
    imap_username: string;
    smtp_host: string;
    smtp_port: number;
    smtp_username: string;
  }): Promise<TestEmailConnectionResponse> {
    const res = await fetch('/api/email/test-connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as TestEmailConnectionResponse;
    return data;
  },

  async registerTracking(params: {
    emailId: string;
    org_id: string;
    lead_uid?: string;
    lead_id?: string;
    contact_id?: string;
    deal_id?: string;
    customer_name?: string;
    subject?: string;
    has_quote_attachment?: boolean;
    quote_number?: string;
  }): Promise<void> {
    try {
      await fetch('/api/email/register-tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch {
      // Ignore network hiccup so email send succeeds smoothly
    }
  },

  async triggerTrackOpen(emailId: string, orgId: string): Promise<EmailTrackingEvent | null> {
    const res = await fetch(
      `/api/email/track/open/${encodeURIComponent(emailId)}?mode=json&org_id=${encodeURIComponent(orgId)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { ok: boolean; event?: EmailTrackingEvent };
    return data.event ?? null;
  },

  async triggerTrackClick(
    emailId: string,
    orgId: string,
    targetPath = '/quotes'
  ): Promise<EmailTrackingEvent | null> {
    const res = await fetch(
      `/api/email/track/click/${encodeURIComponent(emailId)}?mode=json&org_id=${encodeURIComponent(orgId)}&url=${encodeURIComponent(targetPath)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { ok: boolean; event?: EmailTrackingEvent };
    return data.event ?? null;
  },
};
