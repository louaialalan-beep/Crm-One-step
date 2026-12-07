import type {
  EmailConnection,
  EmailProviderType,
  EmailSharingMode,
  EmailTemplate,
  EmailTrackingEvent,
  SignalNotification,
  TrackedEmailMessage,
} from '../types/crm';

export interface EmailMergeVariableMeta {
  token: string;
  key: keyof EmailMergeContext;
  label: string;
  sample: string;
}

export interface EmailMergeContext {
  full_name?: string;
  deal_title?: string;
  amount?: string;
  company?: string;
  rwq_id?: string;
  sender_name?: string;
}

export const EMAIL_MERGE_VARIABLES: EmailMergeVariableMeta[] = [
  { token: '{{full_name}}', key: 'full_name', label: 'اسم العميل', sample: 'عبد العزيز الزهراني' },
  { token: '{{deal_title}}', key: 'deal_title', label: 'عنوان الصفقة', sample: 'تجهيز نظام CRM المؤسسي' },
  { token: '{{amount}}', key: 'amount', label: 'قيمة الصفقة / العرض', sample: '125,000 ر.س' },
  { token: '{{company}}', key: 'company', label: 'الشركة / الجهة', sample: 'شركة آفاق للطاقة' },
  { token: '{{rwq_id}}', key: 'rwq_id', label: 'معرّف RWQ', sample: 'RWQ-10421' },
  { token: '{{sender_name}}', key: 'sender_name', label: 'اسم المندوب', sample: 'سلمان القحطاني' },
];

export const EMAIL_PROVIDER_PRESETS: Record<
  EmailProviderType,
  {
    label: string;
    subtitle: string;
    imap_host: string;
    imap_port: number;
    imap_use_ssl: boolean;
    smtp_host: string;
    smtp_port: number;
    smtp_use_tls: boolean;
  }
> = {
  gmail: {
    label: 'Gmail / Google Workspace',
    subtitle: 'مزامنة ثنائية عبر OAuth 2.0 أو App Password',
    imap_host: 'imap.gmail.com',
    imap_port: 993,
    imap_use_ssl: true,
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_use_tls: true,
  },
  microsoft365: {
    label: 'Microsoft 365 / Outlook',
    subtitle: 'بريد الأعمال المؤسسي عبر Exchange / Graph IMAP & SMTP',
    imap_host: 'outlook.office365.com',
    imap_port: 993,
    imap_use_ssl: true,
    smtp_host: 'smtp.office365.com',
    smtp_port: 587,
    smtp_use_tls: true,
  },
  custom_imap_smtp: {
    label: 'خادم IMAP & SMTP مخصص',
    subtitle: 'استضافة Hostinger / cPanel / Zoho Mail / خادم خاص',
    imap_host: 'imap.hostinger.com',
    imap_port: 993,
    imap_use_ssl: true,
    smtp_host: 'smtp.hostinger.com',
    smtp_port: 587,
    smtp_use_tls: true,
  },
};

export function sanitizeEmailDocId(raw: string): string {
  const cleaned = (raw || 'item')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 96);
  return cleaned || 'item';
}

export function extractTemplateVariables(text: string): string[] {
  const found = new Set<string>();
  const matches = text.match(/\{\{[a-zA-Z0-9_]+\}\}/g) || [];
  for (const token of matches) {
    found.add(token);
    if (found.size >= 20) break;
  }
  return Array.from(found);
}

/**
 * Safely renders dynamic merge variables (`{{full_name}}`, `{{deal_title}}`, `{{amount}}`, etc.)
 * into plain text templates without executing or injecting raw HTML.
 */
export function renderEmailTemplateText(
  templateText: string,
  context: EmailMergeContext
): string {
  const map: Record<string, string> = {
    '{{full_name}}': (context.full_name || 'عميلنا الكريم').trim(),
    '{{deal_title}}': (context.deal_title || 'العرض التجاري').trim(),
    '{{amount}}': (context.amount || 'حسب الباقة المعتمدة').trim(),
    '{{company}}': (context.company || 'منشأتكم الموقرة').trim(),
    '{{rwq_id}}': (context.rwq_id || 'RWQ-00000').trim(),
    '{{sender_name}}': (context.sender_name || 'فريق المبيعات').trim(),
  };

  return templateText.replace(/\{\{[a-zA-Z0-9_]+\}\}/g, (match) => {
    return Object.prototype.hasOwnProperty.call(map, match) ? map[match] : match;
  });
}

export function appendEmailSignature(bodyText: string, signature?: string): string {
  const cleanBody = bodyText.trimEnd();
  const cleanSig = (signature || '').trim();
  if (!cleanSig) return cleanBody;
  if (cleanBody.includes(cleanSig)) return cleanBody;
  return `${cleanBody}\n\n--\n${cleanSig}`;
}

export function buildDefaultEmailConnection(
  ownerId: string,
  orgId: string,
  userId: string,
  userName: string,
  orgName: string
): EmailConnection {
  const now = new Date().toISOString();
  const safeId = `econn_${sanitizeEmailDocId(orgId)}_${sanitizeEmailDocId(userId)}`;
  return {
    id: safeId,
    ownerId,
    org_id: orgId,
    user_id: userId,
    user_name: userName,
    provider: 'gmail',
    account_email: 'sales@crm-one-step.sa',
    from_name: `${userName} — ${orgName}`,
    imap_host: 'imap.gmail.com',
    imap_port: 993,
    imap_username: 'sales@crm-one-step.sa',
    imap_use_ssl: true,
    imap_folder: 'INBOX',
    smtp_host: 'smtp.gmail.com',
    smtp_port: 587,
    smtp_username: 'sales@crm-one-step.sa',
    smtp_use_tls: true,
    has_credentials: true,
    email_signature: `${userName}\nمستشار المبيعات المؤسسية — ${orgName}\nهاتف: +966 55 901 3340`,
    sharing_mode: 'team_shared',
    sync_enabled: true,
    sync_interval_minutes: 5,
    status: 'connected',
    last_synced_at: now,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildDefaultEmailTemplates(
  ownerId: string,
  orgId: string,
  creatorName: string
): EmailTemplate[] {
  const now = new Date().toISOString();
  const prefix = sanitizeEmailDocId(orgId);
  return [
    {
      id: `etpl_${prefix}_quote`,
      ownerId,
      org_id: orgId,
      name: 'إرسال عرض السعر الرسمي PDF',
      category: 'quotes',
      subject: 'عرض السعر المعتمد لمشروع {{deal_title}} — ({{rwq_id}})',
      body_text:
        'السلام عليكم أستاذ {{full_name}}،\n\nيسعدنا مشاركتكم عرض السعر الفني والمالي المعتمد لـ {{deal_title}} بقيمة إجمالية {{amount}} شاملة كافة البنود والضريبة (15% متوافقة مع ZATCA).\n\nيمكنكم الاطلاع على تفاصيل العرض مباشرة من المرفق أدناه، ونسعد بتحديد مكالمة سريعة لأي استفسار أو تعديل.',
      variables: ['{{full_name}}', '{{deal_title}}', '{{amount}}', '{{rwq_id}}'],
      created_by_name: creatorName,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `etpl_${prefix}_followup`,
      ownerId,
      org_id: orgId,
      name: 'متابعة ما بعد العرض التجاري',
      category: 'follow_up',
      subject: 'متابعة سريعة بخصوص {{deal_title}} — {{company}}',
      body_text:
        'أهلاً بك أستاذ {{full_name}}،\n\nأود الاطمئنان على مراجعتكم للعرض المرسل بخصوص {{deal_title}} (القيمة: {{amount}}). هل توجد أي ملاحظات فنية أو مالية يمكننا توضيحها لفريق {{company}} هذا الأسبوع؟',
      variables: ['{{full_name}}', '{{deal_title}}', '{{amount}}', '{{company}}'],
      created_by_name: creatorName,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `etpl_${prefix}_welcome`,
      ownerId,
      org_id: orgId,
      name: 'ترحيب وتدشين حساب عميل جديد',
      category: 'onboarding',
      subject: 'مرحباً بكم في منصة رواق — خطة التدشين لـ {{company}}',
      body_text:
        'أستاذ {{full_name}} المحترم،\n\nنرحب بانضمام {{company}} معنا. تم فتح ملف المتابعة الموحد برقم ({{rwq_id}}) وسيتواصل معكم فريق التدشين خلال 24 ساعة لترتيب جلسة التفعيل.',
      variables: ['{{full_name}}', '{{company}}', '{{rwq_id}}'],
      created_by_name: creatorName,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function buildTrackingUrls(
  origin: string,
  emailId: string,
  targetPath: string
): { pixelUrl: string; clickUrl: string } {
  const safeBase = origin.replace(/\/+$/, '');
  const safeId = sanitizeEmailDocId(emailId);
  const safePath = targetPath.startsWith('/') && !targetPath.startsWith('//')
    ? targetPath
    : '/quotes';
  return {
    pixelUrl: `${safeBase}/api/email/track/open/${encodeURIComponent(safeId)}`,
    clickUrl: `${safeBase}/api/email/track/click/${encodeURIComponent(safeId)}?url=${encodeURIComponent(safePath)}`,
  };
}

/**
 * Computes bounded Lead AI Score or Deal Probability boost when customer opens/clicks an email.
 */
export function calculateEmailScoreBoost(
  currentScore: number,
  eventType: 'open' | 'click',
  hasQuoteAttachment: boolean
): { nextScore: number; delta: number } {
  const base = Number.isFinite(currentScore) ? currentScore : 50;
  const rawDelta =
    eventType === 'click'
      ? hasQuoteAttachment
        ? 12
        : 8
      : hasQuoteAttachment
        ? 8
        : 5;
  const nextScore = Math.min(99, Math.max(base, Math.round(base + rawDelta)));
  return {
    nextScore,
    delta: Math.max(0, nextScore - Math.round(base)),
  };
}

/**
 * Enforces Email Sharing Mode ("مشاركة رسائل السجل مع الفريق" vs "خاص بي فقط").
 */
export function filterVisibleEmailsBySharingMode(
  messages: TrackedEmailMessage[],
  currentUserId: string
): TrackedEmailMessage[] {
  return messages.filter((msg) => {
    if (msg.sharing_mode === 'team_shared') return true;
    return msg.sender_user_id === currentUserId || msg.ownerId === currentUserId;
  });
}

export function buildEmailSignalNotification(
  event: EmailTrackingEvent,
  scoreDelta: number
): SignalNotification {
  const customer = event.customer_name || 'العميل';
  const quoteLabel = event.quote_number ? ` (${event.quote_number})` : '';
  const isQuote = Boolean(event.has_quote_attachment || event.quote_number);

  const title =
    event.eventType === 'click'
      ? isQuote
        ? `نقر العميل على رابط عرض السعر الآن${quoteLabel}`
        : `نقر ${customer} على رابط في رسالتك البريدية`
      : isQuote
        ? `فتح العميل عرض السعر الآن${quoteLabel}`
        : `فتح ${customer} رسالتك البريدية الآن`;

  const route = event.deal_id
    ? `/deals/${event.deal_id}`
    : event.lead_id
      ? `/leads/${event.lead_id}`
      : event.contact_id
        ? `/contacts/${event.contact_id}`
        : '/leads';

  const statsLabel =
    event.eventType === 'click'
      ? `إجمالي النقرات: ${event.click_count}`
      : `إجمالي مرات الفتح: ${event.open_count}`;

  const boostSuffix = scoreDelta > 0 ? ` · تم رفع درجة الاهتمام +${scoreDelta}%` : '';
  const subjectPart = event.subject ? `«${event.subject}» — ` : '';

  return {
    id: `sig_email_${event.eventType}_${event.emailId}_${Date.now()}`,
    org_id: event.org_id,
    title,
    description: `${subjectPart}${customer}${event.lead_uid ? ` (${event.lead_uid})` : ''} · ${statsLabel}${boostSuffix}`,
    category: 'email',
    timeLabel: 'الآن',
    unread: true,
    route,
  };
}

export function sanitizeClickRedirectUrl(rawUrl: unknown, fallbackPath = '/quotes'): string {
  if (typeof rawUrl !== 'string') return fallbackPath;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallbackPath;
  // Strictly allow only same-origin relative paths starting with a single '/'
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed.slice(0, 512);
  }
  return fallbackPath;
}

export function normalizeSharingMode(mode: unknown): EmailSharingMode {
  return mode === 'private_only' ? 'private_only' : 'team_shared';
}
