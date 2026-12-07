import type {
  CaseComment,
  CasePriority,
  CaseStatus,
  SignalNotification,
  SlaPolicy,
  SlaPolicyTargets,
  SupportCase,
  WebformDefinition,
  WebformFieldConfig,
} from '../types/crm';

export const CASE_STATUSES: CaseStatus[] = [
  'جديدة',
  'قيد المعالجة',
  'بانتظار العميل',
  'تم الحل',
  'مغلقة',
];

export const CASE_PRIORITIES: CasePriority[] = ['عاجلة', 'عالية', 'متوسطة', 'منخفضة'];

export const DEFAULT_SLA_HOURS: SlaPolicyTargets = {
  عاجلة: 2,
  عالية: 4,
  متوسطة: 24,
  منخفضة: 48,
};

export interface StandardFieldOption {
  api_name: string;
  label: string;
  field_type: WebformFieldConfig['field_type'];
  placeholder: string;
  options?: string[];
}

export const STANDARD_LEAD_FIELD_OPTIONS: StandardFieldOption[] = [
  { api_name: 'fullName', label: 'الاسم الكامل', field_type: 'text', placeholder: 'مثال: عبد الله الحربي' },
  { api_name: 'phone', label: 'رقم الجوال / واتساب', field_type: 'phone', placeholder: '+966 5X XXX XXXX' },
  { api_name: 'email', label: 'البريد الإلكتروني', field_type: 'email', placeholder: 'name@company.sa' },
  { api_name: 'company', label: 'اسم الشركة / الجهة', field_type: 'text', placeholder: 'شركة النخبة التجارية' },
  {
    api_name: 'source',
    label: 'مصدر الطلب',
    field_type: 'select',
    placeholder: 'اختر المصدر',
    options: ['نموذج الموقع', 'إعلانات ميتا', 'جوجل', 'واتساب', 'إحالة'],
  },
  { api_name: 'city', label: 'المدينة', field_type: 'text', placeholder: 'الرياض' },
  { api_name: 'notes', label: 'ملاحظات وتفاصيل الطلب', field_type: 'textarea', placeholder: 'اشرح احتياجك بإيجاز...' },
];

export const STANDARD_CASE_FIELD_OPTIONS: StandardFieldOption[] = [
  { api_name: 'contact_name', label: 'اسم العميل', field_type: 'text', placeholder: 'مثال: م. فيصل العتيبي' },
  { api_name: 'contact_email', label: 'البريد الإلكتروني', field_type: 'email', placeholder: 'client@company.sa' },
  { api_name: 'contact_phone', label: 'رقم الجوال / واتساب', field_type: 'phone', placeholder: '+966 5X XXX XXXX' },
  { api_name: 'account_name', label: 'اسم الشركة / الحساب', field_type: 'text', placeholder: 'شركة المدار التقني' },
  { api_name: 'subject', label: 'عنوان التذكرة', field_type: 'text', placeholder: 'مشكلة في الربط أو استفسار فني' },
  {
    api_name: 'priority',
    label: 'الأولوية',
    field_type: 'select',
    placeholder: 'اختر الأولوية',
    options: ['عاجلة', 'عالية', 'متوسطة', 'منخفضة'],
  },
  {
    api_name: 'category',
    label: 'تصنيف التذكرة',
    field_type: 'select',
    placeholder: 'اختر التصنيف',
    options: ['دعم فني', 'الفوترة وZATCA', 'ربط ميتا وواتساب', 'طلب تدريب', 'أخرى'],
  },
  { api_name: 'description', label: 'وصف المشكلة أو الطلب', field_type: 'textarea', placeholder: 'يرجى تزويدنا بتفاصيل الطلب...' },
];

export function sanitizeServiceDocId(raw: string, fallback = 'item'): string {
  const cleaned = (raw || fallback)
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 96);
  return cleaned || fallback;
}

/**
 * Allows only safe relative paths ('/...') or explicit https:// / http:// URLs.
 * Blocks javascript:, data:, vbscript:, and protocol-relative // redirects.
 */
export function sanitizeSafeRedirectUrl(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed.slice(0, 512);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 512);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function generateCaseNumber(seed?: number): string {
  const num = seed ?? Math.floor(10000 + Math.random() * 89999);
  return `CS-${String(num).slice(0, 5)}`;
}

export function generateWebformRwqId(seed?: number): string {
  const num = seed ?? Math.floor(10000 + Math.random() * 89999);
  return `RWQ-${String(num).slice(0, 5)}`;
}

export function normalizeCasePriority(raw: unknown): CasePriority {
  if (raw === 'عاجلة' || raw === 'عالية' || raw === 'متوسطة' || raw === 'منخفضة') {
    return raw;
  }
  const lower = String(raw || '').toLowerCase();
  if (lower.includes('urgent') || lower.includes('critical')) return 'عاجلة';
  if (lower.includes('high')) return 'عالية';
  if (lower.includes('low')) return 'منخفضة';
  return 'متوسطة';
}

export function calculateSlaDueAt(
  createdAtIso: string,
  priority: CasePriority,
  policy?: SlaPolicy | null
): string {
  const createdMs = Date.parse(createdAtIso);
  const baseMs = Number.isFinite(createdMs) ? createdMs : Date.now();
  const hours = policy?.targets_hours?.[priority] ?? DEFAULT_SLA_HOURS[priority] ?? 24;
  return new Date(baseMs + hours * 60 * 60 * 1000).toISOString();
}

export interface SlaEvaluation {
  isClosed: boolean;
  isBreached: boolean;
  isAtRisk: boolean;
  remainingMinutes: number;
  labelAr: string;
  progressPercent: number;
}

export function formatDurationAr(totalMinutes: number): string {
  const abs = Math.max(0, Math.round(Math.abs(totalMinutes)));
  const days = Math.floor(abs / (60 * 24));
  const hours = Math.floor((abs % (60 * 24)) / 60);
  const mins = abs % 60;
  if (days > 0) {
    return hours > 0 ? `${days}ي ${hours}س` : `${days}ي`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours}س ${mins}د` : `${hours}س`;
  }
  return `${Math.max(1, mins)}د`;
}

export function evaluateSlaStatus(
  caseItem: Pick<SupportCase, 'status' | 'createdAt' | 'sla_due_at' | 'resolved_at'>,
  nowMs = Date.now(),
  warningThresholdPercent = 75
): SlaEvaluation {
  const isClosed = caseItem.status === 'تم الحل' || caseItem.status === 'مغلقة';
  const createdMs = Date.parse(caseItem.createdAt);
  const dueMs = Date.parse(caseItem.sla_due_at);
  const safeCreated = Number.isFinite(createdMs) ? createdMs : nowMs;
  const safeDue = Number.isFinite(dueMs) ? dueMs : safeCreated + 24 * 60 * 60 * 1000;
  const totalWindowMs = Math.max(60_000, safeDue - safeCreated);

  if (isClosed) {
    const resolvedMs = caseItem.resolved_at ? Date.parse(caseItem.resolved_at) : nowMs;
    const breachedOnClose = Number.isFinite(resolvedMs) && resolvedMs > safeDue;
    return {
      isClosed: true,
      isBreached: breachedOnClose,
      isAtRisk: false,
      remainingMinutes: 0,
      labelAr: breachedOnClose ? 'أُغلقت بعد تجاوز SLA' : 'تم الحل ضمن SLA',
      progressPercent: 100,
    };
  }

  const diffMs = safeDue - nowMs;
  const remainingMinutes = Math.round(diffMs / 60_000);
  const elapsedMs = Math.max(0, nowMs - safeCreated);
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsedMs / totalWindowMs) * 100)));

  if (diffMs <= 0) {
    return {
      isClosed: false,
      isBreached: true,
      isAtRisk: false,
      remainingMinutes,
      labelAr: `تجاوز SLA (${formatDurationAr(remainingMinutes)})`,
      progressPercent: 100,
    };
  }

  const isAtRisk = progressPercent >= warningThresholdPercent || remainingMinutes <= 30;
  return {
    isClosed: false,
    isBreached: false,
    isAtRisk,
    remainingMinutes,
    labelAr: `متبقي ${formatDurationAr(remainingMinutes)}`,
    progressPercent,
  };
}

export function buildDefaultSlaPolicy(ownerId: string, orgId: string): SlaPolicy {
  const now = new Date().toISOString();
  return {
    id: `sla_${sanitizeServiceDocId(orgId)}`,
    ownerId,
    org_id: orgId,
    name: 'سياسة SLA القياسية لمستوى الخدمة المؤسسية',
    active: true,
    targets_hours: { ...DEFAULT_SLA_HOURS },
    auto_escalate_on_breach: true,
    escalation_owner_name: 'سلمان عبد العزيز القحطاني',
    warning_threshold_percent: 75,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildDefaultWebforms(
  ownerId: string,
  orgId: string,
  orgName: string,
  defaultOwnerName = 'سلمان عبد العزيز القحطاني'
): WebformDefinition[] {
  const now = new Date().toISOString();
  const safeOrg = sanitizeServiceDocId(orgId);
  return [
    {
      id: `wf_${safeOrg}_lead_demo`,
      ownerId,
      org_id: orgId,
      name: 'نموذج طلب عرض تجريبي وتسعيرة (Web-to-Lead)',
      form_type: 'web_to_lead',
      description: `التقاط عملاء الموقع وصفحات الهبوط مباشرة في ${orgName} مع إنشاء معرف RWQ-xxxxx تلقائياً.`,
      active: true,
      fields: [
        {
          id: 'f_fullName',
          label: 'الاسم الكامل',
          api_name: 'fullName',
          field_type: 'text',
          required: true,
          placeholder: 'مثال: عبد الله السبيعي',
        },
        {
          id: 'f_phone',
          label: 'رقم الجوال / واتساب',
          api_name: 'phone',
          field_type: 'phone',
          required: true,
          placeholder: '+966 5X XXX XXXX',
        },
        {
          id: 'f_email',
          label: 'البريد الإلكتروني الرسمي',
          api_name: 'email',
          field_type: 'email',
          required: true,
          placeholder: 'name@company.sa',
        },
        {
          id: 'f_company',
          label: 'اسم الشركة / المنشأة',
          api_name: 'company',
          field_type: 'text',
          required: false,
          placeholder: 'شركة آفاق الحديثة',
        },
        {
          id: 'f_notes',
          label: 'تفاصيل الاحتياج أو عدد المستخدمين',
          api_name: 'notes',
          field_type: 'textarea',
          required: false,
          placeholder: 'اذكر متطلبات فريقك والباقة المناسبة...',
        },
      ],
      assignment_mode: 'round_robin',
      assigned_owner_name: defaultOwnerName,
      auto_response_email: true,
      auto_response_whatsapp: true,
      auto_response_message: 'شكراً لتواصلك معنا! تم تسجيل طلبك برقم متابعة فوري وسيتواصل معك مستشار المبيعات خلال 15 دقيقة.',
      thank_you_message: 'تم استلام طلبك بنجاح! سيتواصل معك فريق المبيعات قريباً.',
      redirect_url: '',
      honeypot_enabled: true,
      primary_color: '#2563EB',
      submissions_count: 14,
      last_submitted_at: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `wf_${safeOrg}_support_case`,
      ownerId,
      org_id: orgId,
      name: 'نموذج فتح تذكرة دعم فني (Web-to-Case)',
      form_type: 'web_to_case',
      description: 'استقبال بلاغات وتذاكر الدعم الفني من الموقع وربطها بمؤقت SLA تلقائياً حسب الأولوية.',
      active: true,
      fields: [
        {
          id: 'fc_name',
          label: 'اسم العميل',
          api_name: 'contact_name',
          field_type: 'text',
          required: true,
          placeholder: 'م. فيصل العتيبي',
        },
        {
          id: 'fc_email',
          label: 'البريد الإلكتروني',
          api_name: 'contact_email',
          field_type: 'email',
          required: true,
          placeholder: 'client@company.sa',
        },
        {
          id: 'fc_subject',
          label: 'عنوان التذكرة',
          api_name: 'subject',
          field_type: 'text',
          required: true,
          placeholder: 'مثال: استفسار حول ربط الفوترة الإلكترونية ZATCA',
        },
        {
          id: 'fc_priority',
          label: 'درجة الأولوية',
          api_name: 'priority',
          field_type: 'select',
          required: true,
          options: ['عاجلة', 'عالية', 'متوسطة', 'منخفضة'],
        },
        {
          id: 'fc_desc',
          label: 'تفاصيل المشكلة',
          api_name: 'description',
          field_type: 'textarea',
          required: true,
          placeholder: 'اشرح المشكلة والخطوات التي قمت بها...',
        },
      ],
      assignment_mode: 'specific_owner',
      assigned_owner_name: 'سارة المنصور',
      auto_response_email: true,
      auto_response_whatsapp: false,
      auto_response_message: 'تم استلام تذكرتك وفتح ملف متابعة في مركز الدعم الفني مع تفعيل اتفاقية SLA.',
      thank_you_message: 'تم تسجيل تذكرة الدعم الفني بنجاح! يمكنك متابعتها من بوابة العملاء.',
      redirect_url: '',
      honeypot_enabled: true,
      primary_color: '#2563EB',
      submissions_count: 9,
      last_submitted_at: now,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function buildSeedSupportCases(
  ownerId: string,
  orgId: string,
  slaPolicy?: SlaPolicy | null
): SupportCase[] {
  const now = Date.now();
  const safeOrg = sanitizeServiceDocId(orgId);
  const hourMs = 60 * 60 * 1000;

  const c1Created = new Date(now - 2.6 * hourMs).toISOString(); // Urgent 2h -> already breached SLA!
  const c2Created = new Date(now - 2.5 * hourMs).toISOString(); // High 4h -> ~1h 30m left
  const c3Created = new Date(now - 6 * hourMs).toISOString(); // Medium 24h -> ~18h left
  const c4Created = new Date(now - 14 * hourMs).toISOString(); // Resolved within SLA

  return [
    {
      id: `case_${safeOrg}_1`,
      ownerId,
      org_id: orgId,
      case_number: 'CS-20481',
      subject: 'تأخر مزامنة فواتير ZATCA Phase 2 للمقر الرئيسي',
      description:
        'تظهر رسالة انتظار عند اعتماد فاتورة أمر البيع المرتبط بصفقة منظومة رواق السحابية، نرجو المراجعة العاجلة قبل الإقفال الشهري.',
      status: 'قيد المعالجة',
      priority: 'عاجلة',
      origin: 'portal',
      category: 'الفوترة وZATCA',
      contact_id: 'contact_1',
      contact_name: 'م. فيصل عبد الله العتيبي',
      contact_email: 'f.alotaibi@madar-tech.sa',
      contact_phone: '+966 55 412 8890',
      account_id: 'acc_1',
      account_name: 'شركة المدار التقني القابضة',
      deal_id: 'deal_1',
      deal_title: 'منظومة رواق السحابية — المقر الرئيسي',
      lead_unique_id: 'RWQ-10482',
      owner_name: 'سلمان عبد العزيز القحطاني',
      sla_due_at: calculateSlaDueAt(c1Created, 'عاجلة', slaPolicy),
      sla_breached: true,
      sla_escalated_at: new Date(now - 0.5 * hourMs).toISOString(),
      createdAt: c1Created,
      updatedAt: new Date(now - 0.3 * hourMs).toISOString(),
    },
    {
      id: `case_${safeOrg}_2`,
      ownerId,
      org_id: orgId,
      case_number: 'CS-20482',
      subject: 'تفعيل ربط رقم واتساب الأعمال الثاني لفريق جدة',
      description:
        'نرغب في إضافة رقم واتساب فرع جدة إلى صندوق المحادثات الموحد مع توزيع المحادثات دورياً على 4 موظفين.',
      status: 'جديدة',
      priority: 'عالية',
      origin: 'whatsapp',
      category: 'ربط ميتا وواتساب',
      contact_id: 'contact_1',
      contact_name: 'م. فيصل عبد الله العتيبي',
      contact_email: 'f.alotaibi@madar-tech.sa',
      contact_phone: '+966 55 412 8890',
      account_id: 'acc_1',
      account_name: 'شركة المدار التقني القابضة',
      deal_id: 'deal_1',
      deal_title: 'منظومة رواق السحابية — المقر الرئيسي',
      lead_unique_id: 'RWQ-10482',
      owner_name: 'سارة المنصور',
      sla_due_at: calculateSlaDueAt(c2Created, 'عالية', slaPolicy),
      sla_breached: false,
      createdAt: c2Created,
      updatedAt: c2Created,
    },
    {
      id: `case_${safeOrg}_3`,
      ownerId,
      org_id: orgId,
      case_number: 'CS-20483',
      subject: 'طلب جلسة تدريبية لفريق المبيعات على تسلسلات المتابعة',
      description:
        'نحتاج جدولة ورشة عمل لمدة ساعة لتدريب المندوبين الجدد على إنشاء Cadences واستيراد قوائم العملاء.',
      status: 'بانتظار العميل',
      priority: 'متوسطة',
      origin: 'webform',
      category: 'طلب تدريب',
      contact_id: 'contact_2',
      contact_name: 'نورة سلمان الدوسري',
      contact_email: 'n.aldosari@nakheel-log.sa',
      contact_phone: '+966 50 982 1140',
      account_id: 'acc_2',
      account_name: 'مجموعة النخيل اللوجستية',
      owner_name: 'نورة السبيعي',
      sla_due_at: calculateSlaDueAt(c3Created, 'متوسطة', slaPolicy),
      sla_breached: false,
      createdAt: c3Created,
      updatedAt: new Date(now - 2 * hourMs).toISOString(),
    },
    {
      id: `case_${safeOrg}_4`,
      ownerId,
      org_id: orgId,
      case_number: 'CS-20484',
      subject: 'تعديل شعار المنشأة وترويسة عروض الأسعار PDF',
      description: 'تم تزويدكم بالشعار الرسمي الجديد والرقم الضريبي لتحديث قالب عروض الأسعار.',
      status: 'تم الحل',
      priority: 'منخفضة',
      origin: 'email',
      category: 'دعم فني',
      contact_id: 'contact_2',
      contact_name: 'نورة سلمان الدوسري',
      contact_email: 'n.aldosari@nakheel-log.sa',
      contact_phone: '+966 50 982 1140',
      account_id: 'acc_2',
      account_name: 'مجموعة النخيل اللوجستية',
      owner_name: 'طارق الدوسري',
      sla_due_at: calculateSlaDueAt(c4Created, 'منخفضة', slaPolicy),
      sla_breached: false,
      resolved_at: new Date(now - 3 * hourMs).toISOString(),
      createdAt: c4Created,
      updatedAt: new Date(now - 3 * hourMs).toISOString(),
    },
  ];
}

export function buildSeedCaseComments(ownerId: string, orgId: string): CaseComment[] {
  const now = Date.now();
  const safeOrg = sanitizeServiceDocId(orgId);
  const minMs = 60 * 1000;
  return [
    {
      id: `cc_${safeOrg}_1`,
      ownerId,
      org_id: orgId,
      case_id: `case_${safeOrg}_1`,
      customer_email: 'f.alotaibi@madar-tech.sa',
      author_name: 'سلمان عبد العزيز القحطاني',
      author_role: 'agent',
      visibility: 'public_reply',
      body: 'أهلاً م. فيصل، تم استلام البلاغ وجارٍ التحقق من شهادة التوقيع الإلكتروني CSID الخاصة بالفرع الرئيسي وسنوافيكم بالتحديث خلال دقائق.',
      createdAt: new Date(now - 95 * minMs).toISOString(),
      updatedAt: new Date(now - 95 * minMs).toISOString(),
    },
    {
      id: `cc_${safeOrg}_2`,
      ownerId,
      org_id: orgId,
      case_id: `case_${safeOrg}_1`,
      customer_email: 'f.alotaibi@madar-tech.sa',
      author_name: 'سلمان عبد العزيز القحطاني',
      author_role: 'agent',
      visibility: 'internal_note',
      body: 'ملاحظة داخلية للفريق: تم تصعيد الطلب لفريق التكامل — الرقم الضريبي سليم ولكن شهادة البوابة التجريبية تحتاج تجديد OTP.',
      createdAt: new Date(now - 60 * minMs).toISOString(),
      updatedAt: new Date(now - 60 * minMs).toISOString(),
    },
    {
      id: `cc_${safeOrg}_3`,
      ownerId,
      org_id: orgId,
      case_id: `case_${safeOrg}_1`,
      customer_email: 'f.alotaibi@madar-tech.sa',
      author_name: 'م. فيصل عبد الله العتيبي',
      author_role: 'customer',
      visibility: 'public_reply',
      body: 'شكراً لمتابعتكم السريعة، أرسلنا رمز التفعيل الجديد من بوابة فاتورة الآن.',
      createdAt: new Date(now - 25 * minMs).toISOString(),
      updatedAt: new Date(now - 25 * minMs).toISOString(),
    },
  ];
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function generateWebformEmbedSnippet(
  origin: string,
  orgId: string,
  form: Pick<WebformDefinition, 'id' | 'name' | 'form_type'>
): { hostedUrl: string; iframeSnippet: string; jsSnippet: string } {
  const safeBase = origin.replace(/\/+$/, '');
  const encodedOrg = encodeURIComponent(orgId);
  const encodedForm = encodeURIComponent(form.id);
  const hostedUrl = `${safeBase}/forms/${encodedOrg}/${encodedForm}`;
  const safeTitle = escapeHtmlAttr(form.name);
  const safeContainerId = `crm_onestep_form_${sanitizeServiceDocId(form.id)}`;

  const iframeSnippet = `<iframe\n  src="${hostedUrl}?embed=1"\n  title="${safeTitle}"\n  width="100%"\n  height="640"\n  style="border:1px solid #E2E8F0;border-radius:12px;background:#FFFFFF;"\n  loading="lazy"\n></iframe>`;

  const jsSnippet = `<div id="${safeContainerId}"></div>\n<script>\n(function() {\n  var mount = document.getElementById(${JSON.stringify(safeContainerId)});\n  if (!mount) return;\n  var frame = document.createElement('iframe');\n  frame.src = ${JSON.stringify(`${hostedUrl}?embed=1`)};\n  frame.title = ${JSON.stringify(form.name)};\n  frame.style.width = '100%';\n  frame.style.minHeight = '640px';\n  frame.style.border = '1px solid #E2E8F0';\n  frame.style.borderRadius = '12px';\n  mount.appendChild(frame);\n})();\n</script>`;

  return { hostedUrl, iframeSnippet, jsSnippet };
}

export interface WebformValidationResult {
  ok: boolean;
  isSpam: boolean;
  error?: string;
  sanitizedValues: Record<string, string>;
}

export function validatePublicWebformSubmission(
  form: Pick<WebformDefinition, 'fields' | 'honeypot_enabled'>,
  rawValues: Record<string, unknown>,
  honeypotValue?: unknown
): WebformValidationResult {
  if (form.honeypot_enabled && typeof honeypotValue === 'string' && honeypotValue.trim().length > 0) {
    return { ok: true, isSpam: true, sanitizedValues: {} };
  }

  const sanitizedValues: Record<string, string> = {};
  for (const field of form.fields) {
    const raw = rawValues[field.api_name];
    const str = typeof raw === 'string' ? raw.trim().slice(0, field.field_type === 'textarea' ? 2000 : 250) : '';
    if (field.required && !str) {
      return {
        ok: false,
        isSpam: false,
        error: `الحقل "${field.label}" مطلوب لإرسال النموذج.`,
        sanitizedValues: {},
      };
    }
    if (str && field.field_type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) {
      return {
        ok: false,
        isSpam: false,
        error: `يرجى إدخال بريد إلكتروني صحيح في حقل "${field.label}".`,
        sanitizedValues: {},
      };
    }
    if (str) {
      sanitizedValues[field.api_name] = str;
    }
  }

  return { ok: true, isSpam: false, sanitizedValues };
}

export function pickWebformAssignee(
  form: Pick<WebformDefinition, 'assignment_mode' | 'assigned_owner_name'>,
  activeRepNames: string[],
  rrIndex: number
): { ownerName: string; nextIndex: number } {
  if (form.assignment_mode === 'specific_owner' && form.assigned_owner_name?.trim()) {
    return { ownerName: form.assigned_owner_name.trim(), nextIndex: rrIndex };
  }
  const pool =
    activeRepNames.length > 0
      ? activeRepNames
      : ['سلمان عبد العزيز القحطاني', 'سارة المنصور', 'نورة السبيعي', 'طارق الدوسري'];
  const idx = ((rrIndex % pool.length) + pool.length) % pool.length;
  return {
    ownerName: pool[idx],
    nextIndex: (idx + 1) % pool.length,
  };
}

/**
 * Strictly removes agent internal notes before returning comments to Customer Portal.
 */
export function filterPublicCaseComments(comments: CaseComment[]): CaseComment[] {
  return comments
    .filter((c) => c.visibility === 'public_reply')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export function buildSlaBreachSignal(caseItem: SupportCase): SignalNotification {
  return {
    id: `sig_sla_${caseItem.id}_${Date.now()}`,
    org_id: caseItem.org_id,
    title: `تصعيد SLA: تجاوز مهلة التذكرة ${caseItem.case_number}`,
    description: `${caseItem.subject} — العميل: ${caseItem.contact_name} (أولوية ${caseItem.priority})`,
    category: 'case',
    timeLabel: 'الآن',
    unread: true,
    route: `/cases?caseId=${encodeURIComponent(caseItem.id)}`,
  };
}

export function buildWebformSubmissionSignal(params: {
  orgId: string;
  formName: string;
  formType: WebformDefinition['form_type'];
  recordLabel: string;
  referenceCode: string;
  ownerName: string;
  route: string;
}): SignalNotification {
  const isLead = params.formType === 'web_to_lead';
  return {
    id: `sig_wf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    org_id: params.orgId,
    title: isLead
      ? `عميل محتمل جديد من نموذج الويب (${params.referenceCode})`
      : `تذكرة دعم جديدة من نموذج الويب (${params.referenceCode})`,
    description: `${params.recordLabel} عبر «${params.formName}» · تم الإسناد إلى ${params.ownerName}`,
    category: isLead ? 'webform' : 'case',
    timeLabel: 'الآن',
    unread: true,
    route: params.route,
  };
}
