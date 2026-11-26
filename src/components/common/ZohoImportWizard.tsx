import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import type {
  ImportActionMode,
  ImportMatchBy,
  ImportWizardResult,
  WizardContactRowInput,
  WizardLeadRowInput,
} from '../../context/LeadsContactsContext';
import type { ContactStatus, CustomField, LeadChannel, LeadStatus } from '../../types/crm';
import {
  CHANNEL_LABELS,
  LEAD_OWNERS,
  normalizeEmail,
  normalizePhone,
  pickRoundRobinOwner,
} from '../../utils/leadsLogic';
import {
  CONTACT_OWNERS,
  CONTACT_STATUSES,
  pickRoundRobinContactOwner,
} from '../../utils/contactsLogic';

export interface ZohoImportWizardProps {
  module: 'leads' | 'contacts';
  open?: boolean;
  embedded?: boolean;
  onClose: () => void;
  onCompleted?: (result: ImportWizardResult) => void;
}

interface StandardFieldDef {
  key: string;
  label: string;
  required?: boolean;
  isCustom?: boolean;
}

const LEAD_STANDARD_FIELDS: StandardFieldDef[] = [
  { key: 'fullName', label: 'الاسم الكامل للعميل', required: true },
  { key: 'phone', label: 'رقم الجوال (واتساب)', required: true },
  { key: 'email', label: 'البريد الإلكتروني' },
  { key: 'company', label: 'اسم الشركة / المنشأة' },
  { key: 'jobTitle', label: 'المسمى الوظيفي' },
  { key: 'channel', label: 'القناة المفضلة' },
  { key: 'source', label: 'المصدر / الحملة الإعلانية' },
  { key: 'status', label: 'الحالة / المرحلة' },
  { key: 'aiScore', label: 'درجة التأهيل AI (%)' },
  { key: 'estimatedValue', label: 'القيمة المتوقعة (ر.س)' },
  { key: 'city', label: 'المدينة / الدولة' },
  { key: 'assignedToName', label: 'مالك السجل (المسؤول)' },
  { key: 'unique_id', label: 'المعرف الفريد (RWQ-ID)' },
  { key: 'campaign', label: 'اسم الحملة (Campaign)' },
  { key: 'adId', label: 'معرف الإعلان (AD-ID)' },
  { key: 'tags', label: 'الوسوم (Tags)' },
  { key: 'notes', label: 'الملاحظات' },
];

const CONTACT_STANDARD_FIELDS: StandardFieldDef[] = [
  { key: 'fullName', label: 'الاسم الكامل لجهة الاتصال', required: true },
  { key: 'phone', label: 'رقم الجوال', required: true },
  { key: 'email', label: 'البريد الإلكتروني' },
  { key: 'accountName', label: 'اسم الشركة / الحساب المرتبط' },
  { key: 'jobTitle', label: 'المسمى الوظيفي' },
  { key: 'channel', label: 'القناة المفضلة' },
  { key: 'primarySource', label: 'المصدر الأساسي' },
  { key: 'contactStatus', label: 'حالة جهة الاتصال' },
  { key: 'city', label: 'المدينة / الدولة' },
  { key: 'assignedToName', label: 'مالك السجل (المسؤول)' },
  { key: 'leadUniqueId', label: 'المعرف الفريد (RWQ-ID)' },
  { key: 'tags', label: 'الوسوم (Tags)' },
  { key: 'notes', label: 'الملاحظات' },
];

const SAMPLE_LEADS_CSV = `الاسم الكامل,اسم الشركة,الجوال,البريد الإلكتروني,القناة المفضلة,المدينة / الدولة,مصدر الاستقطاب الأساسي,المرحلة,درجة التأهيل AI,القيمة المتوقعة,مالك السجل,الوسوم,الملاحظات
ياسر عبد الله الفوزان,شركة نجد للحلول التقنية,+966 55 812 9044,y.alfozan@najd-tech.sa,واتساب,"الرياض، السعودية",إعلان ميتا - السحابة Q4,مؤهل,92%,145000,سلمان القحطاني,ساخن | طلب_فوري,مهتم بالربط المباشر مع واتساب الأعمال
ريم محمد العتيبي,مجموعة مدار للخدمات اللوجستية,+966 50 944 1180,r.alotaibi@madar-srv.sa,إنستغرام,"جدة، السعودية",حملة إنستغرام الممولة,تحت المتابعة,81%,85000,نورة السبيعي,عرض_حي,تطلب حجز جلسة عرض حي الأسبوع القادم
فهد عبد العزيز الدوسري,مؤسسة آفاق الرقمية,+966 54 320 7741,f.aldosari@afaq-digital.sa,مكالمة,"الدمام، السعودية",اتصال مبيعات مباشر,جديد,68%,60000,طارق العتيبي,متابعة_سريعة,استفسار عن باقة المؤسسات`;

const SAMPLE_CONTACTS_CSV = `الاسم الكامل,المنشأة / الشركة,المسمى الوظيفي,رقم الجوال,البريد الإلكتروني,القناة,المدينة,المصدر الأساسي,الحالة,مالك السجل,الوسوم,الملاحظات
أ. ماجد عبد العزيز الدوسري,شركة الأفق السحابي,مدير المشتريات,+966 55 820 3311,m.aldosari@ofoq-cloud.sa,واتساب,"الرياض، السعودية",حملة الأعمال B2B,عميل نشط,سلمان القحطاني,B2B | باقة_مؤسسات,طلب ربط فوري لفروع الرياض وجدة
أ. سارة خالد الحربي,مؤسسة النخبة للتسويق,مستشارة تسويق,+966 50 712 8840,sara.harbi@nukhba.sa,إنستغرام,"جدة، السعودية",حملة إنستغرام,بانتظار عرض سعر,نورة السبيعي,عرض_سعر,استفسار عن الباقة السنوية
م. عبد الإله الشمري,شركة رواسي العقارية,مدير التحول الرقمي,+966 56 410 9920,a.alshammari@rawasi.sa,مكالمة,"الخبر، السعودية",توصية شريك,عميل متكرر (VIP),طارق العتيبي,VIP,توسعة عدد المقاعد للربع القادم`;

function splitCsvRow(line: string, delimiter = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(headerLine: string): string {
  const commas = (headerLine.match(/,/g) ?? []).length;
  const semicolons = (headerLine.match(/;/g) ?? []).length;
  const tabs = (headerLine.match(/\t/g) ?? []).length;
  if (tabs > commas && tabs > semicolons) return '\t';
  if (semicolons > commas) return ';';
  return ',';
}

function parseRawTabularText(rawText: string): {
  headers: string[];
  rows: Record<string, string>[];
  delimiterLabel: string;
} {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  if (!clean) return { headers: [], rows: [], delimiterLabel: 'Comma (,)' };

  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [], delimiterLabel: 'Comma (,)' };

  const delimiter = detectDelimiter(lines[0]);
  const delimiterLabel =
    delimiter === '\t' ? 'Tab (TSV/XLSX)' : delimiter === ';' ? 'Semicolon (;)' : 'Comma (,)';

  const rawHeaders = splitCsvRow(lines[0], delimiter);
  const headers = rawHeaders.map((h, i) => h.trim() || `عمود_${i + 1}`);

  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvRow(lines[i], delimiter);
    const hasAnyValue = cells.some((c) => c.trim().length > 0);
    if (!hasAnyValue) continue;
    const rowObj: Record<string, string> = {};
    headers.forEach((h, colIdx) => {
      rowObj[h] = (cells[colIdx] ?? '').trim();
    });
    rows.push(rowObj);
  }

  return { headers, rows, delimiterLabel };
}

function autoGuessFieldForColumn(
  header: string,
  module: 'leads' | 'contacts',
  customFields: CustomField[]
): string {
  const h = header.toLowerCase().trim();

  // Check custom fields first by exact label or fieldKey
  for (const cf of customFields) {
    if (
      cf.label.toLowerCase().trim() === h ||
      cf.fieldKey.toLowerCase().trim() === h ||
      (cf.api_name && cf.api_name.toLowerCase().trim() === h)
    ) {
      return `custom:${cf.fieldKey}`;
    }
  }

  if (h.includes('معرف') || h.includes('rwq') || h === 'unique_id' || h === 'id') {
    return module === 'leads' ? 'unique_id' : 'leadUniqueId';
  }
  if (h.includes('الاسم') || h.includes('اسم العميل') || h.includes('name') || h.includes('fullname')) {
    return 'fullName';
  }
  if (
    h.includes('شركة') ||
    h.includes('منشأة') ||
    h.includes('جهة العمل') ||
    h.includes('company') ||
    h.includes('account') ||
    h.includes('organization')
  ) {
    return module === 'leads' ? 'company' : 'accountName';
  }
  if (h.includes('مسمى') || h.includes('وظيف') || h.includes('منصب') || h.includes('job') || h.includes('title')) {
    return 'jobTitle';
  }
  if (h.includes('جوال') || h.includes('هاتف') || h.includes('phone') || h.includes('mobile') || h.includes('رقم')) {
    return 'phone';
  }
  if (h.includes('بريد') || h.includes('إيميل') || h.includes('ايميل') || h.includes('email')) {
    return 'email';
  }
  if (h.includes('قناة') || h.includes('channel')) {
    return 'channel';
  }
  if (h.includes('مصدر') || h.includes('استقطاب') || h.includes('source')) {
    return module === 'leads' ? 'source' : 'primarySource';
  }
  if (h.includes('مرحلة') || h.includes('حالة') || h.includes('status') || h.includes('stage')) {
    return module === 'leads' ? 'status' : 'contactStatus';
  }
  if (
    module === 'leads' &&
    (h.includes('ai') || h.includes('تأهيل') || h.includes('تقييم') || h.includes('score'))
  ) {
    return 'aiScore';
  }
  if (
    module === 'leads' &&
    (h.includes('قيمة') || h.includes('ميزانية') || h.includes('value') || h.includes('budget') || h.includes('amount'))
  ) {
    return 'estimatedValue';
  }
  if (h.includes('مدينة') || h.includes('دولة') || h.includes('منطقة') || h.includes('city')) {
    return 'city';
  }
  if (h.includes('مالك') || h.includes('مسؤول') || h.includes('مندوب') || h.includes('owner') || h.includes('assigned')) {
    return 'assignedToName';
  }
  if (h.includes('وسوم') || h.includes('وسم') || h.includes('tag')) {
    return 'tags';
  }
  if (h.includes('ملاحظ') || h.includes('note') || h.includes('comment')) {
    return 'notes';
  }
  if (module === 'leads' && (h.includes('حملة') || h.includes('campaign'))) {
    return 'campaign';
  }
  if (module === 'leads' && (h.includes('إعلان') || h.includes('ad_id') || h.includes('adid'))) {
    return 'adId';
  }

  return '';
}

function normalizeLeadStatusFromRaw(raw?: string): { status: LeadStatus; preserveRawTag?: string } {
  const clean = (raw ?? '').trim();
  if (!clean) return { status: 'جديد' };
  if (
    clean === 'جديد' ||
    clean === 'تم التواصل' ||
    clean === 'مؤهل للتحويل' ||
    clean === 'غير مهتم'
  ) {
    return { status: clean };
  }
  const lower = clean.toLowerCase();
  if (
    (lower.includes('مؤهل') && !lower.includes('غير')) ||
    (lower.includes('qualified') && !lower.includes('unqualified')) ||
    lower.includes('جاهز') ||
    lower.includes('ساخن')
  ) {
    return { status: 'مؤهل للتحويل', preserveRawTag: clean };
  }
  if (
    lower.includes('متابعة') ||
    lower.includes('تواصل') ||
    lower.includes('تم الرد') ||
    (lower.includes('مهتم') && !lower.includes('غير')) ||
    lower.includes('contacted') ||
    lower.includes('قيد') ||
    lower.includes('تحت')
  ) {
    return { status: 'تم التواصل', preserveRawTag: clean };
  }
  if (
    lower.includes('غير مهتم') ||
    lower.includes('غير مؤهل') ||
    lower.includes('مستبعد') ||
    lower.includes('مرفوض') ||
    lower.includes('خسارة') ||
    lower.includes('lost')
  ) {
    return { status: 'غير مهتم', preserveRawTag: clean };
  }
  return { status: 'جديد', preserveRawTag: clean !== 'جديد' ? clean : undefined };
}

function normalizeContactStatusFromRaw(raw?: string): ContactStatus {
  const clean = (raw ?? '').trim();
  if (
    clean === 'عميل نشط' ||
    clean === 'بانتظار عرض سعر' ||
    clean === 'عميل متكرر (VIP)' ||
    clean === 'متوقف / غير نشط'
  ) {
    return clean;
  }
  const lower = clean.toLowerCase();
  if (lower.includes('vip') || lower.includes('متكرر')) return 'عميل متكرر (VIP)';
  if (lower.includes('عرض') || lower.includes('بانتظار') || lower.includes('quote')) {
    return 'بانتظار عرض سعر';
  }
  if (lower.includes('متوقف') || lower.includes('غير نشط') || lower.includes('inactive')) {
    return 'متوقف / غير نشط';
  }
  return 'عميل نشط';
}

function normalizeChannelAndSourceFromRaw(
  rawChannel?: string,
  rawSource?: string
): { channel: LeadChannel; source: string } {
  const cleanChannel = (rawChannel ?? '').trim();
  const cleanSource = (rawSource ?? '').trim();
  const combined = `${cleanChannel} ${cleanSource}`.toLowerCase();

  let channel: LeadChannel = 'website';
  if (
    combined.includes('whats') ||
    combined.includes('واتساب') ||
    combined.includes('واتس') ||
    combined.includes('ctwa')
  ) {
    channel = 'whatsapp';
  } else if (
    combined.includes('insta') ||
    combined.includes('إنستغرام') ||
    combined.includes('انستغرام') ||
    combined.includes('انستا')
  ) {
    channel = 'instagram';
  } else if (
    combined.includes('mess') ||
    combined.includes('ماسنجر') ||
    combined.includes('فيسبوك') ||
    combined.includes('facebook') ||
    combined.includes('ميتا') ||
    combined.includes('meta')
  ) {
    channel = 'messenger';
  } else if (
    combined.includes('phone') ||
    combined.includes('مكالمة') ||
    combined.includes('هاتف') ||
    combined.includes('اتصال') ||
    combined.includes('call')
  ) {
    channel = 'phone';
  } else if (
    combined.includes('ref') ||
    combined.includes('إحالة') ||
    combined.includes('توصية') ||
    combined.includes('شريك') ||
    combined.includes('معرض')
  ) {
    channel = 'referral';
  }

  const defaultSourceByChannel: Record<LeadChannel, string> = {
    whatsapp: 'إعلانات واتساب (CTWA)',
    instagram: 'إنستغرام Direct',
    messenger: 'فيسبوك ماسنجر',
    website: 'نموذج الموقع الإلكتروني',
    phone: 'مكالمة هاتفية مباشرة',
    referral: 'توصية عميل / شريك',
  };

  const source =
    cleanSource ||
    (cleanChannel &&
    !['whatsapp', 'instagram', 'messenger', 'website', 'phone', 'referral'].includes(
      cleanChannel.toLowerCase()
    )
      ? cleanChannel
      : defaultSourceByChannel[channel]);

  return { channel, source };
}

function parseAiScoreFromRaw(rawScore?: string, status: LeadStatus = 'جديد'): number {
  const clean = (rawScore ?? '').trim();
  if (clean) {
    const cleanedNumStr = clean.replace(/[%٪,\s]/g, '');
    const parsed = Number(cleanedNumStr);
    if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
      const normalized =
        parsed > 0 && parsed <= 1 && clean.includes('.')
          ? Math.round(parsed * 100)
          : Math.round(parsed);
      return Math.max(0, Math.min(100, normalized));
    }
  }
  const fallbackByStatus: Record<LeadStatus, number> = {
    'مؤهل للتحويل': 88,
    'تم التواصل': 76,
    'جديد': 65,
    'غير مهتم': 35,
  };
  return fallbackByStatus[status] ?? 65;
}

export const ZohoImportWizard: React.FC<ZohoImportWizardProps> = ({
  module,
  open = true,
  embedded = false,
  onClose,
  onCompleted,
}) => {
  const {
    leads,
    contacts,
    customFields,
    currentUser,
    currentOrgId,
    importLeadsWizard,
    importContactsWizard,
    createCustomField,
  } = useCrm();

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Upload & Encoding
  const [fileName, setFileName] = useState<string>('');
  const [detectedEncoding, setDetectedEncoding] = useState<string>('UTF-8 (دعم كامل للعربية)');
  const [rawText, setRawText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Step 2: Actions & Duplicate Handling
  const [actionMode, setActionMode] = useState<ImportActionMode>('add_only');
  const [matchBy, setMatchBy] = useState<ImportMatchBy>('phone');

  // Step 3: Field Mapping, Filter Sidebar, Default Values & Create New Field
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [mappingSidebarFilter, setMappingSidebarFilter] = useState<'all' | 'mapped' | 'unmapped'>(
    'all'
  );
  const [defaultValues, setDefaultValues] = useState<Record<string, string>>({});
  const [showDefaultValuePanel, setShowDefaultValuePanel] = useState(false);
  const [newDefaultFieldKey, setNewDefaultFieldKey] = useState<string>('source');
  const [newDefaultFieldValue, setNewDefaultFieldValue] = useState<string>('');

  const [showCreateFieldModal, setShowCreateFieldModal] = useState(false);
  const [newCustomFieldLabel, setNewCustomFieldLabel] = useState('');
  const [newCustomFieldType, setNewCustomFieldType] = useState<CustomField['fieldType']>('text');
  const [newCustomFieldRequired, setNewCustomFieldRequired] = useState(false);
  const [newCustomFieldTargetCol, setNewCustomFieldTargetCol] = useState<string>('');
  const [creatingCustomField, setCreatingCustomField] = useState(false);

  // Step 4: Owner Assignment & Rules
  const [ownerMode, setOwnerMode] = useState<'file_or_default' | 'single_owner' | 'round_robin'>(
    'file_or_default'
  );
  const [selectedSingleOwner, setSelectedSingleOwner] = useState<string>(
    module === 'leads' ? LEAD_OWNERS[0] : CONTACT_OWNERS[0]
  );
  const [triggerWorkflows, setTriggerWorkflows] = useState(true);
  const [createInitialTouchpoint, setCreateInitialTouchpoint] = useState(true);

  // Step 5: Execution & Progress Bar
  const [executing, setExecuting] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [finalResult, setFinalResult] = useState<ImportWizardResult | null>(null);

  const moduleCustomFields = useMemo(
    () =>
      customFields
        .filter((cf) => cf.module === module)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [customFields, module]
  );

  const allSystemFields = useMemo<StandardFieldDef[]>(() => {
    const base = module === 'leads' ? LEAD_STANDARD_FIELDS : CONTACT_STANDARD_FIELDS;
    const customDefs: StandardFieldDef[] = moduleCustomFields.map((cf) => ({
      key: `custom:${cf.fieldKey}`,
      label: `${cf.label} (حقل مخصص)`,
      required: cf.required,
      isCustom: true,
    }));
    return [...base, ...customDefs];
  }, [module, moduleCustomFields]);

  const parsedTable = useMemo(() => parseRawTabularText(rawText), [rawText]);

  // Auto-map columns whenever headers change
  useEffect(() => {
    if (parsedTable.headers.length === 0) {
      setColumnMap({});
      return;
    }
    setColumnMap((prev) => {
      const next: Record<string, string> = {};
      const usedFields = new Set<string>();
      for (const h of parsedTable.headers) {
        if (prev[h]) {
          next[h] = prev[h];
          usedFields.add(prev[h]);
          continue;
        }
        const guessed = autoGuessFieldForColumn(h, module, moduleCustomFields);
        if (guessed && !usedFields.has(guessed)) {
          next[h] = guessed;
          usedFields.add(guessed);
        } else {
          next[h] = '';
        }
      }
      return next;
    });
  }, [module, moduleCustomFields, parsedTable.headers]);

  // Reset wizard when opened
  useEffect(() => {
    if (open) {
      setErrorMsg('');
    }
  }, [open]);

  const mappedColumnsCount = useMemo(
    () => parsedTable.headers.filter((h) => Boolean(columnMap[h])).length,
    [columnMap, parsedTable.headers]
  );

  const unmappedColumnsCount = useMemo(
    () => parsedTable.headers.length - mappedColumnsCount,
    [mappedColumnsCount, parsedTable.headers.length]
  );

  const filteredHeadersForStep3 = useMemo(() => {
    if (mappingSidebarFilter === 'mapped') {
      return parsedTable.headers.filter((h) => Boolean(columnMap[h]));
    }
    if (mappingSidebarFilter === 'unmapped') {
      return parsedTable.headers.filter((h) => !columnMap[h]);
    }
    return parsedTable.headers;
  }, [columnMap, mappingSidebarFilter, parsedTable.headers]);

  const unmappedRequiredFields = useMemo(() => {
    const mappedFieldKeys = new Set(Object.values(columnMap).filter(Boolean));
    for (const defKey of Object.keys(defaultValues)) {
      if (defaultValues[defKey]?.trim()) mappedFieldKeys.add(defKey);
    }
    return allSystemFields.filter((f) => f.required && !mappedFieldKeys.has(f.key));
  }, [allSystemFields, columnMap, defaultValues]);

  // Pre-calculate simulation counts for Step 4/5 preview
  const simulationPreview = useMemo(() => {
    const totalRows = parsedTable.rows.length;
    if (totalRows === 0) {
      return { totalRows: 0, estimatedAdd: 0, estimatedUpdate: 0, estimatedSkip: 0 };
    }

    const getCellByField = (row: Record<string, string>, fieldKey: string): string => {
      const col = Object.keys(columnMap).find((c) => columnMap[c] === fieldKey);
      if (col && row[col]?.trim()) return row[col].trim();
      if (defaultValues[fieldKey]?.trim()) return defaultValues[fieldKey].trim();
      return '';
    };

    const existingEmails = new Set<string>();
    const existingPhones = new Set<string>();
    const existingRwqIds = new Set<string>();

    if (module === 'leads') {
      for (const l of leads) {
        const e = normalizeEmail(l.email);
        if (e) existingEmails.add(e);
        const p = normalizePhone(l.phone);
        if (p.length >= 7) existingPhones.add(p);
        if (l.unique_id) existingRwqIds.add(l.unique_id.trim().toUpperCase());
      }
    } else {
      for (const c of contacts) {
        const e = normalizeEmail(c.email);
        if (e) existingEmails.add(e);
        const p = normalizePhone(c.phone);
        if (p.length >= 7) existingPhones.add(p);
        if (c.leadUniqueId) existingRwqIds.add(c.leadUniqueId.trim().toUpperCase());
      }
    }

    const batchSeen = new Set<string>();
    let estimatedAdd = 0;
    let estimatedUpdate = 0;
    let estimatedSkip = 0;

    for (const row of parsedTable.rows) {
      let isMatched = false;
      if (matchBy === 'email') {
        const val = normalizeEmail(getCellByField(row, 'email'));
        if (val) {
          isMatched = existingEmails.has(val) || batchSeen.has(`e:${val}`);
          batchSeen.add(`e:${val}`);
        }
      } else if (matchBy === 'phone') {
        const val = normalizePhone(getCellByField(row, 'phone'));
        if (val.length >= 7) {
          isMatched = existingPhones.has(val) || batchSeen.has(`p:${val}`);
          batchSeen.add(`p:${val}`);
        }
      } else if (matchBy === 'rwq_id') {
        const rwqField = module === 'leads' ? 'unique_id' : 'leadUniqueId';
        const val = getCellByField(row, rwqField).toUpperCase();
        if (val) {
          isMatched = existingRwqIds.has(val) || batchSeen.has(`r:${val}`);
          batchSeen.add(`r:${val}`);
        }
      }

      if (actionMode === 'add_only') {
        if (isMatched) estimatedSkip += 1;
        else estimatedAdd += 1;
      } else if (actionMode === 'update_only') {
        if (isMatched) estimatedUpdate += 1;
        else estimatedSkip += 1;
      } else {
        if (isMatched) estimatedUpdate += 1;
        else estimatedAdd += 1;
      }
    }

    return { totalRows, estimatedAdd, estimatedUpdate, estimatedSkip };
  }, [actionMode, columnMap, contacts, defaultValues, leads, matchBy, module, parsedTable.rows]);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setErrorMsg('');

    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let encodingLabel = 'UTF-8 (تلقائي — يدعم العربية)';
      let decoded = '';

      if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
        encodingLabel = 'UTF-8 with BOM (مكتشف تلقائياً)';
        decoded = new TextDecoder('utf-8').decode(buffer);
      } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        encodingLabel = 'UTF-16 LE (مكتشف تلقائياً)';
        decoded = new TextDecoder('utf-16le').decode(buffer);
      } else {
        const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
        decoded = utf8Decoder.decode(buffer);
        if (decoded.includes('\uFFFD')) {
          try {
            decoded = new TextDecoder('windows-1256').decode(buffer);
            encodingLabel = 'Windows-1256 Arabic (تم التحويل إلى UTF-8)';
          } catch {
            encodingLabel = 'UTF-8';
          }
        }
      }

      setDetectedEncoding(encodingLabel);
      setRawText(decoded);
    } catch {
      setErrorMsg('تعذر قراءة الملف المرفوع. يرجى التأكد من صيغة CSV/XLSX.');
    }
  };

  const handleLoadSample = () => {
    setFileName(
      module === 'leads' ? 'riwaq_leads_sample_utf8.csv' : 'riwaq_contacts_sample_utf8.csv'
    );
    setDetectedEncoding('UTF-8 with BOM (دعم كامل للعربية)');
    setRawText(module === 'leads' ? SAMPLE_LEADS_CSV : SAMPLE_CONTACTS_CSV);
    setErrorMsg('');
  };

  const handleAddDefaultValue = () => {
    if (!newDefaultFieldKey || !newDefaultFieldValue.trim()) return;
    setDefaultValues((prev) => ({
      ...prev,
      [newDefaultFieldKey]: newDefaultFieldValue.trim(),
    }));
    setNewDefaultFieldValue('');
  };

  const handleRemoveDefaultValue = (fieldKey: string) => {
    setDefaultValues((prev) => {
      const copy = { ...prev };
      delete copy[fieldKey];
      return copy;
    });
  };

  const handleCreateCustomFieldInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomFieldLabel.trim()) return;
    setCreatingCustomField(true);
    try {
      const created = await createCustomField({
        module,
        label: newCustomFieldLabel.trim(),
        fieldType: newCustomFieldType,
        required: newCustomFieldRequired,
      });
      const mappedKey = `custom:${created.fieldKey}`;
      if (newCustomFieldTargetCol) {
        setColumnMap((prev) => ({
          ...prev,
          [newCustomFieldTargetCol]: mappedKey,
        }));
      }
      setNewCustomFieldLabel('');
      setNewCustomFieldRequired(false);
      setShowCreateFieldModal(false);
    } finally {
      setCreatingCustomField(false);
    }
  };

  const buildMappedRowsAndExecute = async () => {
    setErrorMsg('');
    setExecuting(true);
    setProgressPercent(15);

    const timer1 = window.setTimeout(() => setProgressPercent(48), 140);
    const timer2 = window.setTimeout(() => setProgressPercent(78), 280);

    try {
      const getVal = (row: Record<string, string>, targetFieldKey: string): string => {
        const colName = Object.keys(columnMap).find((col) => columnMap[col] === targetFieldKey);
        const fromFile = colName ? (row[colName] ?? '').trim() : '';
        if (fromFile) return fromFile;
        return (defaultValues[targetFieldKey] ?? '').trim();
      };

      const ownerPool = module === 'leads' ? [...LEAD_OWNERS] : [...CONTACT_OWNERS];
      const defaultRoundRobinOwner =
        module === 'leads'
          ? pickRoundRobinOwner(leads, ownerPool)
          : pickRoundRobinContactOwner(contacts, ownerPool);

      if (module === 'leads') {
        const mappedLeadRows: WizardLeadRowInput[] = parsedTable.rows.map((row, idx) => {
          const rawStatus = getVal(row, 'status');
          const { status, preserveRawTag } = normalizeLeadStatusFromRaw(rawStatus);

          const rawChannel = getVal(row, 'channel');
          const rawSource = getVal(row, 'source');
          const { channel, source } = normalizeChannelAndSourceFromRaw(rawChannel, rawSource);

          const rawAiScore = getVal(row, 'aiScore');
          const aiScore = parseAiScoreFromRaw(rawAiScore, status);

          const rawEstVal = getVal(row, 'estimatedValue').replace(/[^\d.-]/g, '');
          const estimatedValue =
            rawEstVal && Number.isFinite(Number(rawEstVal))
              ? Math.max(0, Math.round(Number(rawEstVal)))
              : 0;

          const fileOwner = getVal(row, 'assignedToName');
          const resolvedOwner =
            ownerMode === 'single_owner'
              ? selectedSingleOwner
              : ownerMode === 'round_robin'
              ? ownerPool[idx % ownerPool.length] || defaultRoundRobinOwner
              : fileOwner || currentUser.fullName;

          const rawTags = getVal(row, 'tags');
          const tags = rawTags
            ? rawTags
                .split(/[|،,]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : [];
          if (preserveRawTag && !tags.includes(preserveRawTag)) {
            tags.unshift(preserveRawTag);
          }

          const customValues: Record<string, string | number | boolean> = {};
          for (const cf of moduleCustomFields) {
            const cVal = getVal(row, `custom:${cf.fieldKey}`);
            if (cVal) {
              customValues[cf.fieldKey] =
                cf.fieldType === 'number' || cf.fieldType === 'currency'
                  ? Number(cVal.replace(/[^\d.-]/g, '')) || 0
                  : cVal;
            }
          }

          return {
            unique_id: getVal(row, 'unique_id') || undefined,
            fullName: getVal(row, 'fullName') || getVal(row, 'company') || `عميل مستورد #${idx + 1}`,
            company: getVal(row, 'company') || undefined,
            jobTitle: getVal(row, 'jobTitle') || undefined,
            phone: getVal(row, 'phone') || undefined,
            email: getVal(row, 'email') || undefined,
            city: getVal(row, 'city') || 'الرياض، السعودية',
            source,
            channel,
            status,
            aiScore,
            estimatedValue,
            assignedToName: resolvedOwner,
            campaign: getVal(row, 'campaign') || undefined,
            adId: getVal(row, 'adId') || undefined,
            tags: tags.length > 0 ? tags : ['استيراد_CSV'],
            notes: getVal(row, 'notes') || undefined,
            customValues: Object.keys(customValues).length > 0 ? customValues : undefined,
            rawStatus: rawStatus || undefined,
            rawChannelOrSource: rawChannel || rawSource || undefined,
            rawAiScore: rawAiScore || undefined,
            normalizationNotes: [],
          };
        });

        const res = await importLeadsWizard(mappedLeadRows, {
          actionMode,
          matchBy: actionMode !== 'add_only' && matchBy === 'none' ? 'phone' : matchBy,
        });
        window.clearTimeout(timer1);
        window.clearTimeout(timer2);
        setProgressPercent(100);
        setFinalResult(res);
        onCompleted?.(res);
      } else {
        const mappedContactRows: WizardContactRowInput[] = parsedTable.rows.map((row, idx) => {
          const rawStatus = getVal(row, 'contactStatus');
          const contactStatus = normalizeContactStatusFromRaw(rawStatus);

          const rawChannel = getVal(row, 'channel');
          const rawSource = getVal(row, 'primarySource');
          const { channel, source } = normalizeChannelAndSourceFromRaw(rawChannel, rawSource);

          const fileOwner = getVal(row, 'assignedToName');
          const resolvedOwner =
            ownerMode === 'single_owner'
              ? selectedSingleOwner
              : ownerMode === 'round_robin'
              ? ownerPool[idx % ownerPool.length] || defaultRoundRobinOwner
              : fileOwner || currentUser.fullName;

          const rawTags = getVal(row, 'tags');
          const tags = rawTags
            ? rawTags
                .split(/[|،,]/)
                .map((t) => t.trim())
                .filter(Boolean)
            : ['استيراد_CSV'];

          const customValues: Record<string, string | number | boolean> = {};
          for (const cf of moduleCustomFields) {
            const cVal = getVal(row, `custom:${cf.fieldKey}`);
            if (cVal) {
              customValues[cf.fieldKey] =
                cf.fieldType === 'number' || cf.fieldType === 'currency'
                  ? Number(cVal.replace(/[^\d.-]/g, '')) || 0
                  : cVal;
            }
          }

          return {
            leadUniqueId: getVal(row, 'leadUniqueId') || undefined,
            fullName:
              getVal(row, 'fullName') ||
              getVal(row, 'accountName') ||
              `جهة اتصال مستوردة #${idx + 1}`,
            accountName: getVal(row, 'accountName') || 'عميل فردي B2C',
            jobTitle: getVal(row, 'jobTitle') || undefined,
            phone: getVal(row, 'phone') || undefined,
            email: getVal(row, 'email') || undefined,
            city: getVal(row, 'city') || 'الرياض، السعودية',
            primarySource: source,
            channel,
            contactStatus,
            assignedToName: resolvedOwner,
            tags,
            notes: getVal(row, 'notes') || undefined,
            customValues: Object.keys(customValues).length > 0 ? customValues : undefined,
          };
        });

        const res = await importContactsWizard(mappedContactRows, {
          actionMode,
          matchBy: actionMode !== 'add_only' && matchBy === 'none' ? 'phone' : matchBy,
        });
        window.clearTimeout(timer1);
        window.clearTimeout(timer2);
        setProgressPercent(100);
        setFinalResult(res);
        onCompleted?.(res);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء تنفيذ الاستيراد.');
    } finally {
      setExecuting(false);
    }
  };

  const canProceedFromStep1 = parsedTable.headers.length > 0 && parsedTable.rows.length > 0;
  const canProceedFromStep2 = actionMode === 'add_only' || matchBy !== 'none';
  const canProceedFromStep3 = mappedColumnsCount > 0;

  const STEPS: Array<{ num: 1 | 2 | 3 | 4 | 5; title: string; subtitle: string }> = [
    { num: 1, title: '1. رفع الملف (Upload)', subtitle: 'CSV / XLSX وترميز UTF-8' },
    { num: 2, title: '2. الإجراء والتكرار (Actions)', subtitle: 'إضافة / تحديث / Upsert' },
    { num: 3, title: '3. ربط الحقول (Field Mapping)', subtitle: 'ربط الأعمدة والبيانات' },
    { num: 4, title: '4. الإسناد (Assign Owner)', subtitle: 'المالك وقواعد التوزيع' },
    { num: 5, title: '5. التنفيذ (Finish)', subtitle: 'الاستيراد ونتائج المعالجة' },
  ];

  const wizardBody = (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#FFFFFF]">
      {/* Stepper Header */}
      <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const isActive = step === s.num;
            const isCompleted = step > s.num || (s.num === 5 && Boolean(finalResult));
            return (
              <button
                key={s.num}
                type="button"
                disabled={s.num > step && !canProceedFromStep1}
                onClick={() => {
                  if (s.num <= step || canProceedFromStep1) {
                    setStep(s.num);
                  }
                }}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-right transition-colors ${
                  isActive
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1E40AF]'
                    : isCompleted
                    ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B]'
                }`}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                    isActive
                      ? 'bg-[#2563EB] text-[#FFFFFF]'
                      : isCompleted
                      ? 'bg-[#059669] text-[#FFFFFF]'
                      : 'bg-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : s.num}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-bold">{s.title}</div>
                  <div className="truncate text-[10px] opacity-80">{s.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Content */}
      <div className="flex-1 overflow-y-auto p-5">
        {errorMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-semibold text-[#E11D48]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 1: UPLOAD */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669]">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    ارفع ملف CSV / XLSX أو الصق البيانات الجدولية
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    يتم اكتشاف الترميز تلقائياً (UTF-8 / Windows-1256 لدعم اللغة العربية) وقراءة الصف الأول كرؤوس أعمدة.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-bold text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  تحميل ملف نموذجي ({module === 'leads' ? 'عملاء محتملين' : 'جهات اتصال'})
                </button>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-bold text-[#FFFFFF] hover:bg-[#1D4ED8]">
                  <Upload className="h-3.5 w-3.5" />
                  <span>اختيار ملف CSV / XLSX</span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                <div className="text-[11px] text-[#64748B]">الملف المحدد</div>
                <div className="text-xs font-bold text-[#0F172A] truncate mt-0.5">
                  {fileName || 'إدخال نصي مباشر'}
                </div>
              </div>
              <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5">
                <div className="text-[11px] text-[#047857]">الترميز المكتشف تلقائياً</div>
                <div className="text-xs font-bold text-[#065F46] mt-0.5">{detectedEncoding}</div>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                <div className="text-[11px] text-[#64748B]">فاصل الأعمدة & الرؤوس</div>
                <div className="text-xs font-bold text-[#0F172A] mt-0.5 tabular-nums">
                  {parsedTable.delimiterLabel} · ({parsedTable.headers.length} عمود)
                </div>
              </div>
              <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5">
                <div className="text-[11px] text-[#1D4ED8]">عدد السجلات المقروءة</div>
                <div className="text-xs font-bold text-[#1E40AF] mt-0.5 tabular-nums">
                  {parsedTable.rows.length} صف بيانات
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#0F172A]">
                محتوى الملف (الصف الأول يمثل رؤوس الأعمدة):
              </label>
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="الاسم الكامل,اسم الشركة,الجوال,البريد الإلكتروني,القناة,المصدر,المرحلة,درجة التأهيل AI..."
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-3 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {parsedTable.headers.length > 0 && (
              <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                <div className="flex items-center justify-between bg-[#F8FAFC] px-4 py-2.5 border-b border-[#E2E8F0]">
                  <span className="text-xs font-bold text-[#0F172A]">
                    رؤوس الأعمدة المكتشفة من الصف الأول ({parsedTable.headers.length}) — معاينة أول 5 صفوف
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    عزل المؤسسة النشط: <strong className="font-mono">{currentOrgId}</strong>
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#F1F5F9] text-[11px] font-bold text-[#475569] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        {parsedTable.headers.slice(0, 8).map((h) => (
                          <th key={h} className="px-3 py-2 whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {parsedTable.rows.slice(0, 5).map((row, idx) => (
                        <tr key={idx} className="hover:bg-[#F8FAFC]">
                          <td className="px-3 py-2 font-mono text-[11px] text-[#64748B]">
                            {idx + 1}
                          </td>
                          {parsedTable.headers.slice(0, 8).map((h) => (
                            <td
                              key={h}
                              className="px-3 py-2 text-[#0F172A] max-w-[160px] truncate"
                            >
                              {row[h] || <span className="text-[#94A3B8]">—</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: ACTIONS & DUPLICATE HANDLING */}
        {step === 2 && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                اختر آلية معالجة السجلات والتعامل مع التكرار (Zoho CRM Duplicate Handling)
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                يتم فحص التكرارات حصرياً داخل بيانات المؤسسة الحالية ({currentOrgId}) مع الحفاظ على معرفات RWQ-xxxxx.
              </p>
            </div>

            <div className="space-y-3">
              {/* Option 1: Add as new */}
              <div
                onClick={() => setActionMode('add_only')}
                className={`cursor-pointer rounded-xl border p-4 transition-all ${
                  actionMode === 'add_only'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 shadow-xs'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="importActionMode"
                    checked={actionMode === 'add_only'}
                    onChange={() => setActionMode('add_only')}
                    className="mt-1 h-4 w-4 accent-[#2563EB]"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A]">
                        1. إضافة كسجلات جديدة فقط (Add as new records)
                      </span>
                      <span className="rounded bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                        موصى به للاستيراد الأولي
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      إنشاء سجلات جديدة مع توليد معرفات RWQ-xxxxx ونقاط تماس جديدة، وتخطي أي سجل مطابق في النظام.
                    </p>
                    {actionMode === 'add_only' && (
                      <div
                        className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#BFDBFE]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs font-bold text-[#1E3A8A]">
                          تخطي المكرر بناءً على (Skip existing records based on):
                        </span>
                        <select
                          value={matchBy}
                          onChange={(e) => setMatchBy(e.target.value as ImportMatchBy)}
                          className="h-8 rounded-lg border border-[#93C5FD] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="none">لا شيء (استيراد كل الصفوف دون فحص تكرار)</option>
                          <option value="phone">رقم الجوال (Phone Number)</option>
                          <option value="email">البريد الإلكتروني (Email)</option>
                          <option value="rwq_id">المعرف الفريد (RWQ-ID)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </label>
              </div>

              {/* Option 2: Update existing only */}
              <div
                onClick={() => {
                  setActionMode('update_only');
                  if (matchBy === 'none') setMatchBy('phone');
                }}
                className={`cursor-pointer rounded-xl border p-4 transition-all ${
                  actionMode === 'update_only'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 shadow-xs'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="importActionMode"
                    checked={actionMode === 'update_only'}
                    onChange={() => {
                      setActionMode('update_only');
                      if (matchBy === 'none') setMatchBy('phone');
                    }}
                    className="mt-1 h-4 w-4 accent-[#2563EB]"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="text-xs font-bold text-[#0F172A]">
                      2. تحديث السجلات الحالية فقط (Update existing records only)
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      تحديث بيانات السجلات الموجودة مسبقاً في المؤسسة وتخطي أي صف غير موجود في قاعدة البيانات.
                    </p>
                    {actionMode === 'update_only' && (
                      <div
                        className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#BFDBFE]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs font-bold text-[#1E3A8A]">
                          حقل المطابقة للبحث عن السجل (Find existing records based on):
                        </span>
                        <select
                          value={matchBy === 'none' ? 'phone' : matchBy}
                          onChange={(e) => setMatchBy(e.target.value as ImportMatchBy)}
                          className="h-8 rounded-lg border border-[#93C5FD] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="phone">رقم الجوال (Phone Number)</option>
                          <option value="email">البريد الإلكتروني (Email)</option>
                          <option value="rwq_id">المعرف الفريد (RWQ-ID)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </label>
              </div>

              {/* Option 3: Both / Upsert */}
              <div
                onClick={() => {
                  setActionMode('upsert');
                  if (matchBy === 'none') setMatchBy('phone');
                }}
                className={`cursor-pointer rounded-xl border p-4 transition-all ${
                  actionMode === 'upsert'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60 shadow-xs'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="importActionMode"
                    checked={actionMode === 'upsert'}
                    onChange={() => {
                      setActionMode('upsert');
                      if (matchBy === 'none') setMatchBy('phone');
                    }}
                    className="mt-1 h-4 w-4 accent-[#2563EB]"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F172A]">
                        3. كلاهما: إضافة الجديد وتحديث الموجود (Both / Upsert)
                      </span>
                      <span className="rounded bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                        دمج ذكي (Upsert)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      إذا وُجد السجل يتم تحديث حقوله وتسجيل نقطة تماس، وإذا لم يوجد يتم إنشاؤه بمعرف RWQ-xxxxx جديد.
                    </p>
                    {actionMode === 'upsert' && (
                      <div
                        className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#BFDBFE]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs font-bold text-[#1E3A8A]">
                          حقل المطابقة (Match existing records by):
                        </span>
                        <select
                          value={matchBy === 'none' ? 'phone' : matchBy}
                          onChange={(e) => setMatchBy(e.target.value as ImportMatchBy)}
                          className="h-8 rounded-lg border border-[#93C5FD] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="phone">رقم الجوال (Phone Number)</option>
                          <option value="email">البريد الإلكتروني (Email)</option>
                          <option value="rwq_id">المعرف الفريد (RWQ-ID)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            </div>

            {/* Live Impact Summary */}
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <div className="text-[11px] text-[#64748B]">سيتم إضافتها كجديد</div>
                <div className="text-base font-bold text-[#059669] tabular-nums">
                  {simulationPreview.estimatedAdd} سجل
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#64748B]">سيتم تحديثها</div>
                <div className="text-base font-bold text-[#2563EB] tabular-nums">
                  {simulationPreview.estimatedUpdate} سجل
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#64748B]">سيتم تخطيها</div>
                <div className="text-base font-bold text-[#D97706] tabular-nums">
                  {simulationPreview.estimatedSkip} سجل
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: FIELD MAPPING */}
        {step === 3 && (
          <div className="space-y-4">
            {/* Top Action Bar above Mapping Table */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {unmappedRequiredFields.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-1 text-xs font-bold text-[#B45309]">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>
                      حقول إلزامية غير مربوطة:{' '}
                      {unmappedRequiredFields.map((f) => f.label).join('، ')}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#047857]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>جميع الحقول الإلزامية مربوطة وجاهزة</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDefaultValuePanel((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>تعيين قيمة افتراضية (Assign Default Value)</span>
                  {Object.keys(defaultValues).length > 0 && (
                    <span className="rounded-full bg-[#2563EB] px-1.5 py-0.2 text-[10px] text-[#FFFFFF]">
                      {Object.keys(defaultValues).length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNewCustomFieldTargetCol(
                      parsedTable.headers.find((h) => !columnMap[h]) ?? ''
                    );
                    setShowCreateFieldModal(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-xs font-bold text-[#FFFFFF] hover:bg-[#1D4ED8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إنشاء حقل جديد (Create New Field)</span>
                </button>
              </div>
            </div>

            {/* Assign Default Value Drawer/Panel */}
            {showDefaultValuePanel && (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E3A8A]">
                    تعيين قيمة افتراضية موحدة لأي حقل غير موجود أو فارغ في الملف (مثل المصدر أو المالك أو المرحلة):
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDefaultValuePanel(false)}
                    className="text-xs text-[#64748B] hover:text-[#0F172A]"
                  >
                    إغلاق
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={newDefaultFieldKey}
                    onChange={(e) => setNewDefaultFieldKey(e.target.value)}
                    className="h-8 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A]"
                  >
                    {allSystemFields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newDefaultFieldValue}
                    onChange={(e) => setNewDefaultFieldValue(e.target.value)}
                    placeholder="القيمة الافتراضية (مثال: معرض جايتكس / مؤهل)..."
                    className="h-8 flex-1 min-w-[200px] rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs text-[#0F172A]"
                  />
                  <button
                    type="button"
                    onClick={handleAddDefaultValue}
                    className="h-8 rounded-lg bg-[#2563EB] px-3 text-xs font-bold text-[#FFFFFF] hover:bg-[#1D4ED8]"
                  >
                    إضافة القيمة الافتراضية
                  </button>
                </div>

                {Object.keys(defaultValues).length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {Object.entries(defaultValues).map(([fKey, fVal]) => {
                      const fDef = allSystemFields.find((f) => f.key === fKey);
                      return (
                        <span
                          key={fKey}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#93C5FD] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#1E3A8A]"
                        >
                          <span>
                            {fDef?.label ?? fKey}: <strong>{fVal}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDefaultValue(fKey)}
                            className="text-[#EF4444] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Create New Custom Field Inline Modal */}
            {showCreateFieldModal && (
              <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 shadow-md space-y-3">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      إنشاء حقل مخصص جديد في موديول ({module === 'leads' ? 'العملاء المحتملين' : 'جهات الاتصال'}) وربطه فوراً
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateFieldModal(false)}
                    className="text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form
                  onSubmit={handleCreateCustomFieldInline}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#475569]">
                      اسم الحقل المخصص *
                    </label>
                    <input
                      type="text"
                      required
                      value={newCustomFieldLabel}
                      onChange={(e) => setNewCustomFieldLabel(e.target.value)}
                      placeholder="مثال: رقم السجل التجاري / الفرع"
                      className="h-8 w-full rounded-lg border border-[#CBD5E1] px-2.5 text-xs text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#475569]">
                      نوع البيانات
                    </label>
                    <select
                      value={newCustomFieldType}
                      onChange={(e) =>
                        setNewCustomFieldType(e.target.value as CustomField['fieldType'])
                      }
                      className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A]"
                    >
                      <option value="text">نص (Text)</option>
                      <option value="number">رقم (Number)</option>
                      <option value="currency">عملة مالية (Currency)</option>
                      <option value="date">تاريخ (Date)</option>
                      <option value="phone">هاتف (Phone)</option>
                      <option value="email">بريد إلكتروني (Email)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#475569]">
                      ربط مباشر بعمود الملف
                    </label>
                    <select
                      value={newCustomFieldTargetCol}
                      onChange={(e) => setNewCustomFieldTargetCol(e.target.value)}
                      className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-xs text-[#0F172A]"
                    >
                      <option value="">-- بدون ربط تلقائي --</option>
                      {parsedTable.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
                      <input
                        type="checkbox"
                        checked={newCustomFieldRequired}
                        onChange={(e) => setNewCustomFieldRequired(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#2563EB]"
                      />
                      <span>إلزامي</span>
                    </label>
                    <button
                      type="submit"
                      disabled={creatingCustomField || !newCustomFieldLabel.trim()}
                      className="h-8 flex-1 rounded-lg bg-[#059669] px-3 text-xs font-bold text-[#FFFFFF] hover:bg-[#047857] disabled:opacity-50"
                    >
                      {creatingCustomField ? 'جاري الإنشاء...' : 'حفظ وربط الحقل'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Layout: Mini Sidebar (Live Counters) + 3-Column Mapping Table */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Mini Sidebar */}
              <div className="md:col-span-3 space-y-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#64748B] px-1 mb-1">
                    تصفية أعمدة الملف (Live Counters)
                  </div>

                  <button
                    type="button"
                    onClick={() => setMappingSidebarFilter('all')}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      mappingSidebarFilter === 'all'
                        ? 'bg-[#2563EB] text-[#FFFFFF]'
                        : 'text-[#0F172A] hover:bg-[#E2E8F0]/60'
                    }`}
                  >
                    <span>كل الأعمدة (All Columns)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                        mappingSidebarFilter === 'all'
                          ? 'bg-[#1D4ED8] text-[#FFFFFF]'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {parsedTable.headers.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMappingSidebarFilter('mapped')}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      mappingSidebarFilter === 'mapped'
                        ? 'bg-[#059669] text-[#FFFFFF]'
                        : 'text-[#0F172A] hover:bg-[#E2E8F0]/60'
                    }`}
                  >
                    <span>الأعمدة المربوطة (Mapped)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                        mappingSidebarFilter === 'mapped'
                          ? 'bg-[#047857] text-[#FFFFFF]'
                          : 'bg-[#ECFDF5] text-[#059669]'
                      }`}
                    >
                      {mappedColumnsCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMappingSidebarFilter('unmapped')}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      mappingSidebarFilter === 'unmapped'
                        ? 'bg-[#D97706] text-[#FFFFFF]'
                        : 'text-[#0F172A] hover:bg-[#E2E8F0]/60'
                    }`}
                  >
                    <span>غير المربوطة (Unmapped)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${
                        mappingSidebarFilter === 'unmapped'
                          ? 'bg-[#B45309] text-[#FFFFFF]'
                          : 'bg-[#FEF3C7] text-[#B45309]'
                      }`}
                    >
                      {unmappedColumnsCount}
                    </span>
                  </button>
                </div>

                {/* Required Fields Checklist in Sidebar */}
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[#0F172A]">
                    حالة الحقول الإلزامية في النظام:
                  </div>
                  {allSystemFields
                    .filter((f) => f.required)
                    .map((reqField) => {
                      const isMapped =
                        Object.values(columnMap).includes(reqField.key) ||
                        Boolean(defaultValues[reqField.key]?.trim());
                      return (
                        <div
                          key={reqField.key}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="font-semibold text-[#334155]">{reqField.label}</span>
                          {isMapped ? (
                            <span className="inline-flex items-center gap-1 text-[#059669] font-bold">
                              <Check className="h-3.5 w-3.5" />
                              مربوط
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#D97706] font-bold">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              غير مربوط
                            </span>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* 3-Column Field Mapping Table */}
              <div className="md:col-span-9 rounded-xl border border-[#E2E8F0] overflow-hidden">
                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-right text-xs">
                    <thead className="sticky top-0 z-10 bg-[#F1F5F9] text-[11px] font-bold text-[#475569] border-b border-[#E2E8F0]">
                      <tr>
                        <th className="px-4 py-2.5 w-1/3">1. العمود في الملف (Columns in File)</th>
                        <th className="px-4 py-2.5 w-1/3">
                          2. الحقل المقابل في النظام (CRM Field)
                        </th>
                        <th className="px-4 py-2.5 w-1/3">
                          3. بيانات عينة من الملف (Sample Data — أول قيمتين)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] bg-[#FFFFFF]">
                      {filteredHeadersForStep3.map((header) => {
                        const selectedFieldKey = columnMap[header] ?? '';
                        const sample1 = parsedTable.rows[0]?.[header] ?? '';
                        const sample2 = parsedTable.rows[1]?.[header] ?? '';

                        return (
                          <tr
                            key={header}
                            className={
                              selectedFieldKey ? 'bg-[#FFFFFF]' : 'bg-[#FFFBEB]/40 hover:bg-[#FFFBEB]'
                            }
                          >
                            <td className="px-4 py-2.5 font-bold text-[#0F172A]">
                              <div className="flex items-center gap-2">
                                <Layers className="h-3.5 w-3.5 text-[#64748B] shrink-0" />
                                <span>{header}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <select
                                  value={selectedFieldKey}
                                  onChange={(e) =>
                                    setColumnMap((prev) => ({
                                      ...prev,
                                      [header]: e.target.value,
                                    }))
                                  }
                                  className={`h-8 w-full rounded-lg border px-2.5 text-xs font-semibold focus:outline-none ${
                                    selectedFieldKey
                                      ? 'border-[#93C5FD] bg-[#EFF6FF]/50 text-[#1E3A8A]'
                                      : 'border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]'
                                  }`}
                                >
                                  <option value="">-- تجاهل هذا العمود (Unmapped) --</option>
                                  <optgroup label="الحقول القياسية">
                                    {allSystemFields
                                      .filter((f) => !f.isCustom)
                                      .map((f) => (
                                        <option key={f.key} value={f.key}>
                                          {f.label} {f.required ? '(*)' : ''}
                                        </option>
                                      ))}
                                  </optgroup>
                                  {moduleCustomFields.length > 0 && (
                                    <optgroup label="الحقول المخصصة للمؤسسة (/settings/custom-fields)">
                                      {allSystemFields
                                        .filter((f) => f.isCustom)
                                        .map((f) => (
                                          <option key={f.key} value={f.key}>
                                            {f.label} {f.required ? '(*)' : ''}
                                          </option>
                                        ))}
                                    </optgroup>
                                  )}
                                </select>
                                {!selectedFieldKey && (
                                  <span title="عمود غير مربوط بأي حقل في النظام">
                                    <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0" />
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {sample1 ? (
                                  <span className="inline-block max-w-[150px] truncate rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#334155]">
                                    {sample1}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#94A3B8]">فارغ</span>
                                )}
                                {sample2 && (
                                  <span className="inline-block max-w-[150px] truncate rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-[#334155]">
                                    {sample2}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: ASSIGN OWNER & WORKFLOWS */}
        {step === 4 && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                إسناد السجلات المستوردة وقواعد التوزيع (Assign Owner & Automation)
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                حدد كيفية تعيين مالك السجل (Owner) وتفعيل قواعد الأتمتة ونقاط التماس.
              </p>
            </div>

            <div className="space-y-3">
              <label
                onClick={() => setOwnerMode('file_or_default')}
                className={`flex items-start gap-3 cursor-pointer rounded-xl border p-4 ${
                  ownerMode === 'file_or_default'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
                }`}
              >
                <input
                  type="radio"
                  name="wizardOwnerMode"
                  checked={ownerMode === 'file_or_default'}
                  onChange={() => setOwnerMode('file_or_default')}
                  className="mt-1 h-4 w-4 accent-[#2563EB]"
                />
                <div>
                  <div className="text-xs font-bold text-[#0F172A]">
                    1. استخدام المالك المحدد في عمود الملف (أو المستخدم الحالي:{' '}
                    {currentUser.fullName})
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    يقرأ اسم المسؤول من عمود &quot;مالك السجل&quot; المربوط في الخطوة السابقة.
                  </p>
                </div>
              </label>

              <label
                onClick={() => setOwnerMode('round_robin')}
                className={`flex items-start gap-3 cursor-pointer rounded-xl border p-4 ${
                  ownerMode === 'round_robin'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
                }`}
              >
                <input
                  type="radio"
                  name="wizardOwnerMode"
                  checked={ownerMode === 'round_robin'}
                  onChange={() => setOwnerMode('round_robin')}
                  className="mt-1 h-4 w-4 accent-[#2563EB]"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span className="text-xs font-bold text-[#0F172A]">
                      2. تطبيق قاعدة التوزيع بالتناوب المتساوي (Round-Robin Assignment Rule)
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    توزيع السجلات المستوردة بالتساوي على فريق المبيعات النشط في المؤسسة.
                  </p>
                </div>
              </label>

              <div
                onClick={() => setOwnerMode('single_owner')}
                className={`cursor-pointer rounded-xl border p-4 ${
                  ownerMode === 'single_owner'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] bg-[#FFFFFF]'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="wizardOwnerMode"
                    checked={ownerMode === 'single_owner'}
                    onChange={() => setOwnerMode('single_owner')}
                    className="mt-1 h-4 w-4 accent-[#2563EB]"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span className="text-xs font-bold text-[#0F172A]">
                        3. إسناد جميع السجلات لمندوب محدد (Assign all to specific owner)
                      </span>
                    </div>
                    {ownerMode === 'single_owner' && (
                      <select
                        value={selectedSingleOwner}
                        onChange={(e) => setSelectedSingleOwner(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="h-8 w-full max-w-xs rounded-lg border border-[#93C5FD] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F172A]"
                      >
                        {(module === 'leads' ? LEAD_OWNERS : CONTACT_OWNERS).map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="text-xs font-bold text-[#0F172A]">خيارات الأتمتة ونقاط التماس:</div>
              <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={createInitialTouchpoint}
                  onChange={(e) => setCreateInitialTouchpoint(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>
                  توليد معرّف <strong className="font-mono">RWQ-xxxxx</strong> وتسجيل نقطة تماس أولية (
                  <strong>Touchpoint</strong>) بالقناة والمصدر الفعلي لكل سجل مستورد
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={triggerWorkflows}
                  onChange={(e) => setTriggerWorkflows(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>تفعيل قواعد سير العمل (Workflow Rules) والإشعارات للسجلات المستوردة</span>
              </label>
            </div>
          </div>
        )}

        {/* STEP 5: FINISH & PROGRESS */}
        {step === 5 && (
          <div className="space-y-5 max-w-3xl mx-auto">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    ملخص المراجعة النهائية وتنفيذ الاستيراد
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    المؤسسة المعزولة: <strong className="font-mono">{currentOrgId}</strong> · الموديول:{' '}
                    <strong>{module === 'leads' ? 'العملاء المحتملين' : 'جهات الاتصال'}</strong>
                  </p>
                </div>
                <span className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-xs font-bold text-[#1D4ED8]">
                  {actionMode === 'add_only'
                    ? 'إضافة جديد فقط'
                    : actionMode === 'update_only'
                    ? 'تحديث الحالي فقط'
                    : 'إضافة وتحديث (Upsert)'}
                </span>
              </div>

              {/* Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#334155]">
                    {executing
                      ? 'جاري استيراد السجلات وفحص التكرارات...'
                      : finalResult
                      ? 'اكتملت عملية الاستيراد بنجاح!'
                      : 'جاهز لبدء الاستيراد'}
                  </span>
                  <span className="text-[#2563EB] tabular-nums">{progressPercent}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#059669] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Live / Final Counters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5">
                  <div className="text-xs font-semibold text-[#047857]">
                    عدد السجلات المضافة (Added)
                  </div>
                  <div className="text-2xl font-bold text-[#065F46] tabular-nums mt-1">
                    {finalResult ? finalResult.addedCount : simulationPreview.estimatedAdd}
                  </div>
                </div>

                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
                  <div className="text-xs font-semibold text-[#1D4ED8]">
                    عدد السجلات المحدّثة (Updated)
                  </div>
                  <div className="text-2xl font-bold text-[#1E3A8A] tabular-nums mt-1">
                    {finalResult ? finalResult.updatedCount : simulationPreview.estimatedUpdate}
                  </div>
                </div>

                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                  <div className="text-xs font-semibold text-[#B45309]">
                    عدد السجلات المتخطاة (Skipped)
                  </div>
                  <div className="text-2xl font-bold text-[#92400E] tabular-nums mt-1">
                    {finalResult ? finalResult.skippedCount : simulationPreview.estimatedSkip}
                  </div>
                </div>
              </div>

              {finalResult && (
                <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0] bg-[#FFFFFF] px-4 py-3 text-xs text-[#065F46]">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="h-5 w-5 text-[#059669] shrink-0" />
                    <span>
                      تم اعتماد الاستيراد: أُضيف ({finalResult.addedCount}) سجل، وحُدّث (
                      {finalResult.updatedCount}) سجل، وتُخطي ({finalResult.skippedCount}) سجل — مع
                      توليد RWQ-xxxxx ونقاط التماس في ({finalResult.orgId}).
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Wizard Footer Controls */}
      <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
        <div className="text-[11px] text-[#64748B]">
          الخطوة <strong className="text-[#0F172A]">{step}</strong> من <strong>5</strong> · الأعمدة
          المربوطة: <strong className="text-[#059669]">{mappedColumnsCount}</strong> /{' '}
          {parsedTable.headers.length}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-xs font-bold text-[#475569] hover:bg-[#F1F5F9]"
          >
            {finalResult ? 'إغلاق' : 'إلغاء'}
          </button>

          {step > 1 && !finalResult && (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4 | 5) : prev))}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>السابق</span>
            </button>
          )}

          {step < 5 && (
            <button
              type="button"
              disabled={
                (step === 1 && !canProceedFromStep1) ||
                (step === 2 && !canProceedFromStep2) ||
                (step === 3 && !canProceedFromStep3)
              }
              onClick={() => setStep((prev) => (prev < 5 ? ((prev + 1) as 1 | 2 | 3 | 4 | 5) : prev))}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-xs font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <span>التالي</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}

          {step === 5 && !finalResult && (
            <button
              type="button"
              disabled={executing || parsedTable.rows.length === 0}
              onClick={buildMappedRowsAndExecute}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#059669] px-5 text-xs font-bold text-[#FFFFFF] hover:bg-[#047857] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              <span>
                {executing
                  ? 'جاري التنفيذ...'
                  : `بدء الاستيراد الآن (${parsedTable.rows.length} صف)`}
              </span>
            </button>
          )}

          {step === 5 && finalResult && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-5 text-xs font-bold text-[#FFFFFF] hover:bg-[#1D4ED8]"
            >
              <Check className="h-4 w-4" />
              <span>تم والعودة للقائمة</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return wizardBody;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="معالج استيراد البيانات الاحترافي"
    >
      <div className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 flex w-full max-w-5xl flex-col rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl max-h-[92vh] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5 bg-[#FFFFFF]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#059669]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                معالج الاستيراد المتقدم (Zoho CRM 5-Step Import Wizard) —{' '}
                {module === 'leads' ? 'العملاء المحتملين (/leads)' : 'جهات الاتصال (/contacts)'}
              </h2>
              <p className="text-[11px] text-[#64748B]">
                حفظ القيم الفعلية للحالة والقناة والشركة ودرجة AI · توليد RWQ-xxxxx ونقاط التماس · عزل المؤسسة ({currentOrgId})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق معالج الاستيراد"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {wizardBody}
      </div>
    </div>
  );
};
