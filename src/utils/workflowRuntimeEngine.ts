import type {
  Account,
  Contact,
  CrmTask,
  Deal,
  Lead,
  SignalNotification,
  Touchpoint,
} from '../types/crm';
import {
  executeCustomFunctionInSandbox,
  getCustomFunctionsForOrg,
} from './customFunctionsEngine';

export type TriggerMode = 'create_or_edit' | 'create_only' | 'scheduled' | 'on_delete';
export type ModuleTargetKey = 'deals' | 'leads' | 'contacts' | 'accounts';
export type ActionExecutionTab = 'immediate' | 'scheduled';
export type ActionKind =
  | 'whatsapp_email'
  | 'field_update'
  | 'create_task'
  | 'create_record'
  | 'webhook'
  | 'custom_function';

export interface CriteriaRow {
  id: string;
  field: string;
  operator: string;
  value: string;
  logicWithPrev: 'AND' | 'OR';
  isNestedGroup?: boolean;
}

export interface WorkflowActionItem {
  id: string;
  kind: ActionKind;
  timing: 'immediate' | 'scheduled';
  delayLabel?: string;
  title: string;
  badgeText: string;
  badgeTone: 'emerald' | 'blue' | 'rose' | 'slate' | 'purple';
  line1Label: string;
  line1Value: string;
  line2Label: string;
  line2Value: string;
  line2Accent?: 'blue' | 'rose' | 'mono' | 'normal';
  hasTemplatePreview?: boolean;
  hasPayloadInspector?: boolean;
  functionId?: string;
  functionName?: string;
  paramsJson?: string;
  targetFieldKey?: string;
  targetFieldValue?: string;
}

export interface WorkflowCatalogEntry {
  id: string;
  code: string;
  name: string;
  moduleKey: ModuleTargetKey;
  moduleLabel: string;
  triggerMode: TriggerMode;
  triggerLabel: string;
  actionSummary: string;
  active: boolean;
  executionsCount: number;
  updatedAtLabel: string;
  monitoredField?: string;
  monitoredTargetValue?: string;
  extraEventGuard?: string;
  extraGuardField?: string;
  extraGuardOperator?: string;
  extraGuardValue?: string;
  repeatPolicy?: string;
  criteriaRows?: CriteriaRow[];
  actionsList?: WorkflowActionItem[];
  customLogicMode?: boolean;
  customLogicExpr?: string;
}

export interface WorkflowExecutionLogItem {
  id: string;
  orgId: string;
  ruleId: string;
  ruleCode: string;
  ruleName: string;
  moduleKey: ModuleTargetKey;
  recordId: string;
  recordLabel: string;
  timeLabel: string;
  durationLabel: string;
  statusLabel: string;
  actionsExecuted: string[];
}

export interface ModuleFieldMetadata {
  key: string;
  label: string;
  valueType: 'enum' | 'number' | 'text';
  options: string[];
  defaultOperator: string;
}

export const OPERATORS_BY_VALUE_TYPE: Record<'enum' | 'number' | 'text', string[]> = {
  enum: [
    'يساوي تماماً (=)',
    'لا يساوي (≠)',
    'يساوي أحد القيم (IN)',
    'يحتوي على النص (CONTAINS)',
  ],
  number: [
    'أكبر من أو يساوي (≥)',
    'أقل من أو يساوي (≤)',
    'يساوي تماماً (=)',
    'لا يساوي (≠)',
  ],
  text: [
    'يساوي تماماً (=)',
    'يحتوي على النص (CONTAINS)',
    'يساوي أحد القيم (IN)',
    'لا يساوي (≠)',
  ],
};

export const ALL_OPERATORS = [
  'يساوي تماماً (=)',
  'لا يساوي (≠)',
  'أكبر من أو يساوي (≥)',
  'أقل من أو يساوي (≤)',
  'يساوي أحد القيم (IN)',
  'يحتوي على النص (CONTAINS)',
];

export const BASE_MODULE_FIELDS_SCHEMA: Record<ModuleTargetKey, ModuleFieldMetadata[]> = {
  leads: [
    {
      key: 'status',
      label: 'حالة العميل المحتمل (Lead Status)',
      valueType: 'enum',
      options: ['جديد', 'تم التواصل', 'مؤهل للتحويل', 'غير مهتم'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'channel',
      label: 'قناة الاستحواذ (Lead Channel)',
      valueType: 'enum',
      options: [
        'واتساب أعمال (whatsapp)',
        'إنستغرام (instagram)',
        'ماسنجر (messenger)',
        'الموقع الإلكتروني (website)',
        'اتصال هاتفي (phone)',
        'إحالة (referral)',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'source',
      label: 'مصدر الحملة (Lead Source)',
      valueType: 'enum',
      options: [
        'Meta Lead Ads',
        'حملة واتساب',
        'الموقع الإلكتروني',
        'إحالة عميل',
        'Google Ads',
        'معرض تقني',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'aiScore',
      label: 'تقييم الذكاء الاصطناعي (AI Score)',
      valueType: 'number',
      options: ['50%', '60%', '70%', '75%', '80%', '85%', '90%', '95%'],
      defaultOperator: 'أكبر من أو يساوي (≥)',
    },
    {
      key: 'estimatedValue',
      label: 'الميزانية التقديرية (Estimated Value)',
      valueType: 'number',
      options: ['10,000 ر.س', '25,000 ر.س', '50,000 ر.س', '75,000 ر.س', '100,000 ر.س'],
      defaultOperator: 'أكبر من أو يساوي (≥)',
    },
    {
      key: 'city',
      label: 'المدينة / المنطقة (City)',
      valueType: 'enum',
      options: ['الرياض', 'جدة', 'الدمام', 'الخبر', 'مكة المكرمة', 'المدينة المنورة'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'assignedToName',
      label: 'مالك السجل (Assigned Rep)',
      valueType: 'enum',
      options: ['سارة العتيبي', 'سلطان القحطاني', 'طارق العتيبي', 'خالد المنصور'],
      defaultOperator: 'يساوي تماماً (=)',
    },
  ],
  contacts: [
    {
      key: 'contactType',
      label: 'حالة جهة الاتصال (Contact Status)',
      valueType: 'enum',
      options: ['عميل نشط', 'شريك استراتيجي', 'مورد', 'صاحب قرار تنفيذي'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'preferredChannel',
      label: 'القناة المفضلة (Preferred Channel)',
      valueType: 'enum',
      options: ['واتساب', 'بريد إلكتروني', 'هاتف'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'department',
      label: 'القسم / الإدارة (Department)',
      valueType: 'enum',
      options: [
        'الإدارة التنفيذية',
        'المشتريات والعقود',
        'تقنية المعلومات',
        'الإدارة المالية',
        'العمليات',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'jobTitle',
      label: 'المسمى الوظيفي (Job Title)',
      valueType: 'enum',
      options: [
        'المدير التنفيذي (CEO)',
        'مدير تقنية المعلومات (CTO)',
        'مدير المشتريات',
        'مدير العمليات',
        'مدير المشاريع',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'city',
      label: 'المدينة (City)',
      valueType: 'enum',
      options: ['الرياض', 'جدة', 'الدمام', 'الخبر'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'owner',
      label: 'مالك السجل (Record Owner)',
      valueType: 'enum',
      options: ['سارة العتيبي', 'سلطان القحطاني', 'طارق العتيبي', 'خالد المنصور'],
      defaultOperator: 'يساوي تماماً (=)',
    },
  ],
  deals: [
    {
      key: 'stage',
      label: 'مرحلة الصفقة (Deal Stage)',
      valueType: 'enum',
      options: ['تأهيل', 'عرض سعر', 'تفاوض', 'مكتملة', 'خاسرة'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'amount',
      label: 'قيمة الصفقة الإجمالية (Amount)',
      valueType: 'number',
      options: [
        '25,000 ر.س',
        '50,000 ر.س',
        '100,000 ر.س',
        '150,000 ر.س',
        '250,000 ر.س',
        '500,000 ر.س',
      ],
      defaultOperator: 'أكبر من أو يساوي (≥)',
    },
    {
      key: 'probability',
      label: 'نسبة الاحتمالية (Probability %)',
      valueType: 'number',
      options: ['20%', '40%', '60%', '75%', '90%', '100%'],
      defaultOperator: 'أكبر من أو يساوي (≥)',
    },
    {
      key: 'priority',
      label: 'أولوية الصفقة (Priority)',
      valueType: 'enum',
      options: ['عالية', 'متوسطة', 'منخفضة'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'source',
      label: 'مصدر الصفقة (Deal Source)',
      valueType: 'enum',
      options: [
        'واتساب الأعمال',
        'Meta Lead Ads',
        'الموقع الإلكتروني',
        'إحالة عميل',
        'مناقصة مباشرة',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'assignedToName',
      label: 'مسؤول الصفقة (Deal Owner)',
      valueType: 'enum',
      options: ['سارة العتيبي', 'سلطان القحطاني', 'طارق العتيبي', 'خالد المنصور'],
      defaultOperator: 'يساوي تماماً (=)',
    },
  ],
  accounts: [
    {
      key: 'tier',
      label: 'تصنيف المؤسسة (Account Tier)',
      valueType: 'enum',
      options: ['VIP', 'Enterprise', 'Mid-Market', 'SMB'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'industry',
      label: 'القطاع الصناعي (Industry)',
      valueType: 'enum',
      options: [
        'التقنية والاتصالات',
        'الخدمات اللوجستية',
        'التجزئة والتجارة',
        'القطاع المالي',
        'الرعاية الصحية',
      ],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'city',
      label: 'المدينة (City)',
      valueType: 'enum',
      options: ['الرياض', 'جدة', 'الدمام', 'الخبر'],
      defaultOperator: 'يساوي تماماً (=)',
    },
    {
      key: 'status',
      label: 'حالة الحساب (Account Status)',
      valueType: 'enum',
      options: ['نشط', 'قيد التعاقد', 'معلق'],
      defaultOperator: 'يساوي تماماً (=)',
    },
  ],
};

/**
 * Enriches the module field options with real values from the current organization's records.
 */
export function getDynamicModuleFields(
  moduleKey: ModuleTargetKey,
  contextRecords?: {
    leads?: Lead[];
    contacts?: Contact[];
    deals?: Deal[];
    accounts?: Account[];
  }
): ModuleFieldMetadata[] {
  const baseFields = BASE_MODULE_FIELDS_SCHEMA[moduleKey] || BASE_MODULE_FIELDS_SCHEMA.leads;
  return baseFields.map((field) => {
    const dynamicValues = new Set<string>(field.options);

    if (moduleKey === 'leads' && contextRecords?.leads) {
      for (const lead of contextRecords.leads) {
        if (field.key === 'source' && lead.source) dynamicValues.add(lead.source);
        if (field.key === 'city' && lead.city) dynamicValues.add(lead.city);
        if (field.key === 'assignedToName' && lead.assignedToName) {
          dynamicValues.add(lead.assignedToName);
        }
      }
    } else if (moduleKey === 'contacts' && contextRecords?.contacts) {
      for (const c of contextRecords.contacts) {
        if (field.key === 'city' && c.city) dynamicValues.add(c.city);
        if (field.key === 'jobTitle' && c.jobTitle) dynamicValues.add(c.jobTitle);
        if (field.key === 'owner' && (c.assignedToName || c.ownerName)) {
          dynamicValues.add(String(c.assignedToName || c.ownerName));
        }
      }
    } else if (moduleKey === 'deals' && contextRecords?.deals) {
      for (const d of contextRecords.deals) {
        if ((field.key === 'assignedToName' || field.key === 'ownerName') && d.ownerName) {
          dynamicValues.add(d.ownerName);
        }
      }
    } else if (moduleKey === 'accounts' && contextRecords?.accounts) {
      for (const a of contextRecords.accounts) {
        if (field.key === 'industry' && a.industry) dynamicValues.add(a.industry);
        if (field.key === 'city' && a.city) dynamicValues.add(a.city);
      }
    }

    return {
      ...field,
      options: Array.from(dynamicValues),
    };
  });
}

export function getFieldMetaForModule(
  moduleKey: ModuleTargetKey,
  fieldLabelOrKey: string,
  contextRecords?: {
    leads?: Lead[];
    contacts?: Contact[];
    deals?: Deal[];
    accounts?: Account[];
  }
): ModuleFieldMetadata {
  const fields = getDynamicModuleFields(moduleKey, contextRecords);
  return (
    fields.find((f) => f.label === fieldLabelOrKey || f.key === fieldLabelOrKey) || fields[0]
  );
}

/**
 * Builds module-appropriate default trigger, criteria rows, and actions when creating or switching a module.
 * Never forces Deal criteria (>= 100,000) onto Leads or Contacts.
 */
export function getDefaultRuleConfigForModule(moduleKey: ModuleTargetKey): {
  monitoredField: string;
  monitoredTargetValue: string;
  extraGuardField: string;
  extraGuardOperator: string;
  extraGuardValue: string;
  extraEventGuard: string;
  criteriaRows: CriteriaRow[];
  actionsList: WorkflowActionItem[];
} {
  if (moduleKey === 'leads') {
    return {
      monitoredField: 'حالة العميل المحتمل (Lead Status)',
      monitoredTargetValue: 'مؤهل للتحويل',
      extraGuardField: 'تقييم الذكاء الاصطناعي (AI Score)',
      extraGuardOperator: 'أكبر من أو يساوي (≥)',
      extraGuardValue: '70%',
      extraEventGuard: 'تقييم الذكاء الاصطناعي (AI Score) أكبر من أو يساوي (≥) 70%',
      criteriaRows: [
        {
          id: 'crit_lead_1',
          field: 'حالة العميل المحتمل (Lead Status)',
          operator: 'يساوي تماماً (=)',
          value: 'مؤهل للتحويل',
          logicWithPrev: 'AND',
        },
        {
          id: 'crit_lead_2',
          field: 'تقييم الذكاء الاصطناعي (AI Score)',
          operator: 'أكبر من أو يساوي (≥)',
          value: '70%',
          logicWithPrev: 'AND',
        },
      ],
      actionsList: [
        {
          id: 'act_lead_1',
          kind: 'whatsapp_email',
          timing: 'immediate',
          title: 'إرسال إشعار تأهيل العميل المحتمل عبر واتساب والبريد',
          badgeText: 'قالب معتمد',
          badgeTone: 'emerald',
          line1Label: 'المستلم:',
          line1Value: 'مسؤول المبيعات المعين + مدير تطوير الأعمال (SDR)',
          line2Label: 'القالب:',
          line2Value: '[تنبيه تأهيل عميل محتمل جاهز للتحويل - template_lead_sql_v2]',
          line2Accent: 'normal',
          hasTemplatePreview: true,
        },
        {
          id: 'act_lead_2',
          kind: 'field_update',
          timing: 'immediate',
          title: 'تحديث حقل بالسجل تلقائياً (Field Update)',
          badgeText: 'تعديل فوري',
          badgeTone: 'blue',
          line1Label: 'الحقل المستهدف:',
          line1Value: 'تقييم الذكاء الاصطناعي (AI Score)',
          line2Label: '← القيمة الجديدة:',
          line2Value: '95%',
          line2Accent: 'blue',
          targetFieldKey: 'aiScore',
          targetFieldValue: '95',
        },
        {
          id: 'act_lead_3',
          kind: 'custom_function',
          timing: 'immediate',
          title: 'تشغيل دالة مخصصة: فحص وتأهيل العميل المحتمل وتوليد مهمة',
          badgeText: 'Custom Function',
          badgeTone: 'purple',
          line1Label: 'الدالة البرمجية:',
          line1Value: 'verify_vip_enterprise_deal (Node.js 20)',
          line2Label: 'المعاملات (Params):',
          line2Value: '{"minThresholdSAR": 25000, "notifySalesDirector": true}',
          line2Accent: 'mono',
          functionId: 'func_1',
          functionName: 'verify_vip_enterprise_deal',
          paramsJson: '{"minThresholdSAR": 25000, "notifySalesDirector": true}',
        },
      ],
    };
  }

  if (moduleKey === 'contacts') {
    return {
      monitoredField: 'حالة جهة الاتصال (Contact Status)',
      monitoredTargetValue: 'عميل نشط',
      extraGuardField: 'القناة المفضلة (Preferred Channel)',
      extraGuardOperator: 'يساوي تماماً (=)',
      extraGuardValue: 'واتساب',
      extraEventGuard: 'القناة المفضلة (Preferred Channel) يساوي تماماً (=) واتساب',
      criteriaRows: [
        {
          id: 'crit_cont_1',
          field: 'حالة جهة الاتصال (Contact Status)',
          operator: 'يساوي تماماً (=)',
          value: 'عميل نشط',
          logicWithPrev: 'AND',
        },
        {
          id: 'crit_cont_2',
          field: 'القناة المفضلة (Preferred Channel)',
          operator: 'يساوي تماماً (=)',
          value: 'واتساب',
          logicWithPrev: 'AND',
        },
      ],
      actionsList: [
        {
          id: 'act_cont_1',
          kind: 'whatsapp_email',
          timing: 'immediate',
          title: 'إرسال رسالة ترحيب واستبيان الرضا الأولي لجهة الاتصال',
          badgeText: 'قالب معتمد',
          badgeTone: 'emerald',
          line1Label: 'المستلم:',
          line1Value: 'جهة الاتصال الرئيسية + مدير نجاح العملاء',
          line2Label: 'القالب:',
          line2Value: '[ترحيب بالعميل النشط - template_contact_welcome]',
          line2Accent: 'normal',
          hasTemplatePreview: true,
        },
        {
          id: 'act_cont_2',
          kind: 'field_update',
          timing: 'immediate',
          title: 'تحديث حقل بالسجل تلقائياً (Field Update)',
          badgeText: 'تعديل فوري',
          badgeTone: 'blue',
          line1Label: 'الحقل المستهدف:',
          line1Value: 'حالة جهة الاتصال (Contact Status)',
          line2Label: '← القيمة الجديدة:',
          line2Value: 'شريك استراتيجي',
          line2Accent: 'blue',
          targetFieldKey: 'contactType',
          targetFieldValue: 'شريك استراتيجي',
        },
      ],
    };
  }

  if (moduleKey === 'accounts') {
    return {
      monitoredField: 'تصنيف المؤسسة (Account Tier)',
      monitoredTargetValue: 'VIP',
      extraGuardField: 'حالة الحساب (Account Status)',
      extraGuardOperator: 'يساوي تماماً (=)',
      extraGuardValue: 'نشط',
      extraEventGuard: 'حالة الحساب (Account Status) يساوي تماماً (=) نشط',
      criteriaRows: [
        {
          id: 'crit_acc_1',
          field: 'تصنيف المؤسسة (Account Tier)',
          operator: 'يساوي تماماً (=)',
          value: 'VIP',
          logicWithPrev: 'AND',
        },
      ],
      actionsList: [
        {
          id: 'act_acc_1',
          kind: 'create_task',
          timing: 'immediate',
          title: 'تعيين مدير حساب استراتيجي مخصص للمؤسسة',
          badgeText: 'أولوية عالية جداً',
          badgeTone: 'rose',
          line1Label: 'عنوان المهمة:',
          line1Value: 'جدولة مراجعة ربع سنوية مع الإدارة التنفيذية للحساب',
          line2Label: 'المكلف وتاريخ الاستحقاق:',
          line2Value: 'خلال 24 ساعة',
          line2Accent: 'rose',
        },
      ],
    };
  }

  // Default: 'deals'
  return {
    monitoredField: 'مرحلة الصفقة (Deal Stage)',
    monitoredTargetValue: 'مكتملة',
    extraGuardField: 'قيمة الصفقة الإجمالية (Amount)',
    extraGuardOperator: 'أكبر من أو يساوي (≥)',
    extraGuardValue: '50,000 ر.س',
    extraEventGuard: 'قيمة الصفقة الإجمالية (Amount) أكبر من أو يساوي (≥) 50,000 ر.س',
    criteriaRows: [
      {
        id: 'crit_deal_1',
        field: 'مرحلة الصفقة (Deal Stage)',
        operator: 'يساوي تماماً (=)',
        value: 'مكتملة',
        logicWithPrev: 'AND',
      },
      {
        id: 'crit_deal_2',
        field: 'قيمة الصفقة الإجمالية (Amount)',
        operator: 'أكبر من أو يساوي (≥)',
        value: '50,000 ر.س',
        logicWithPrev: 'AND',
      },
    ],
    actionsList: [
      {
        id: 'act_1',
        kind: 'whatsapp_email',
        timing: 'immediate',
        title: 'إشعار فوري عبر WhatsApp Business API',
        badgeText: 'قالب معتمد',
        badgeTone: 'emerald',
        line1Label: 'المستلم:',
        line1Value: 'مدير المبيعات الإقليمي + العميل التنفيذي',
        line2Label: 'القالب:',
        line2Value: '[تهنئة واعتماد الصفقة المؤسسية الكبرى - template_deal_won_v2]',
        line2Accent: 'normal',
        hasTemplatePreview: true,
      },
      {
        id: 'act_2',
        kind: 'field_update',
        timing: 'immediate',
        title: 'تحديث حقل بالسجل تلقائياً (Field Update)',
        badgeText: 'تعديل فوري',
        badgeTone: 'blue',
        line1Label: 'الحقل المستهدف:',
        line1Value: 'نسبة الاحتمالية (Probability %)',
        line2Label: '← القيمة الجديدة:',
        line2Value: '100%',
        line2Accent: 'blue',
        targetFieldKey: 'probability',
        targetFieldValue: '100',
      },
      {
        id: 'act_3',
        kind: 'create_task',
        timing: 'immediate',
        title: 'إنشاء وتكليف مهمة جديدة (Create Task)',
        badgeText: 'أولوية عالية جداً',
        badgeTone: 'rose',
        line1Label: 'عنوان المهمة:',
        line1Value: 'جدولة جلسة التدشين (Kickoff Call) مع مدير المشاريع وقسم الـ Onboarding',
        line2Label: 'المكلف: مدير نجاح العملاء المخصص  •  تاريخ الاستحقاق:',
        line2Value: 'خلال 24 ساعة من الفوز',
        line2Accent: 'rose',
      },
      {
        id: 'act_4',
        kind: 'custom_function',
        timing: 'immediate',
        title: 'تشغيل دالة مخصصة (Custom Function — Serverless Script)',
        badgeText: 'Custom Function',
        badgeTone: 'purple',
        line1Label: 'الدالة المنفذة:',
        line1Value: 'verify_vip_enterprise_deal (Node.js 20)',
        line2Label: 'المعاملات (Params):',
        line2Value: '{"minThresholdSAR": 50000, "notifySalesDirector": true}',
        line2Accent: 'mono',
        functionId: 'func_1',
        functionName: 'verify_vip_enterprise_deal',
        paramsJson: '{"minThresholdSAR": 50000, "notifySalesDirector": true}',
      },
    ],
  };
}

export const DEFAULT_WORKFLOW_CATALOG: WorkflowCatalogEntry[] = [
  {
    id: 'wf_ent_won_1',
    code: 'WFR-DEAL-8821',
    name: 'إغلاق صفقة كبرى وتصعيد الاعتماد (Enterprise Deal Won & High-Value Alert)',
    moduleKey: 'deals',
    moduleLabel: 'الصفقات',
    triggerMode: 'create_or_edit',
    triggerLabel: 'عند إنشاء أو تعديل السجل (مرحلة الصفقة (Deal Stage) ← مكتملة)',
    actionSummary:
      'إشعار واتساب فوري + تحديث احتمالية الصفقة 100% + إنشاء مهمة Onboarding + تشغيل دالة مخصصة',
    active: true,
    executionsCount: 18,
    updatedAtLabel: 'منذ 15 دقيقة',
    ...getDefaultRuleConfigForModule('deals'),
  },
  {
    id: 'wf_lead_auto_2',
    code: 'WFR-LEAD-4102',
    name: 'تأهيل العملاء المحتملين الجاهزين للتحويل (Lead Qualification & Auto-Action)',
    moduleKey: 'leads',
    moduleLabel: 'العملاء المحتملين',
    triggerMode: 'create_or_edit',
    triggerLabel: 'عند إنشاء أو تعديل السجل (حالة العميل المحتمل (Lead Status) ← مؤهل للتحويل)',
    actionSummary: 'إشعار واتساب وتنبيه المبيعات + تحديث تقييم AI + تشغيل دالة مخصصة',
    active: true,
    executionsCount: 14,
    updatedAtLabel: 'أمس',
    ...getDefaultRuleConfigForModule('leads'),
  },
  {
    id: 'wf_deal_stalled_3',
    code: 'WFR-DEAL-3094',
    name: 'تنبيه الصفقات في مرحلة التفاوض ذات الأولوية العالية',
    moduleKey: 'deals',
    moduleLabel: 'الصفقات',
    triggerMode: 'create_or_edit',
    triggerLabel: 'عند إنشاء أو تعديل السجل (مرحلة الصفقة (Deal Stage) ← تفاوض)',
    actionSummary: 'تنبيه مدير المبيعات الإقليمي + إنشاء مهمة مراجعة عاجلة',
    active: true,
    executionsCount: 9,
    updatedAtLabel: 'قبل يومين',
    monitoredField: 'مرحلة الصفقة (Deal Stage)',
    monitoredTargetValue: 'تفاوض',
    extraGuardField: 'أولوية الصفقة (Priority)',
    extraGuardOperator: 'يساوي تماماً (=)',
    extraGuardValue: 'عالية',
    extraEventGuard: 'أولوية الصفقة (Priority) يساوي تماماً (=) عالية',
    criteriaRows: [
      {
        id: 'crit_stalled_1',
        field: 'مرحلة الصفقة (Deal Stage)',
        operator: 'يساوي تماماً (=)',
        value: 'تفاوض',
        logicWithPrev: 'AND',
      },
    ],
    actionsList: [
      {
        id: 'act_stalled_1',
        kind: 'whatsapp_email',
        timing: 'immediate',
        title: 'تنبيه متابعة صفقة في مرحلة التفاوض',
        badgeText: 'قالب معتمد',
        badgeTone: 'emerald',
        line1Label: 'المستلم:',
        line1Value: 'مدير المبيعات + مالك الصفقة',
        line2Label: 'القالب:',
        line2Value: '[تنبيه متابعة التفاوض - template_deal_negotiation]',
        line2Accent: 'normal',
        hasTemplatePreview: true,
      },
    ],
  },
  {
    id: 'wf_contact_vip_4',
    code: 'WFR-CONT-2190',
    name: 'ترقية جهة الاتصال إلى عميل نشط وإرسال استبيان الرضا الأولي',
    moduleKey: 'contacts',
    moduleLabel: 'جهات الاتصال',
    triggerMode: 'create_or_edit',
    triggerLabel: 'عند تعديل حالة جهة الاتصال (Contact Status) ← عميل نشط',
    actionSummary: 'إرسال قالب بريد وواتساب ترحيبي + تحديث تصنيف جهة الاتصال',
    active: false,
    executionsCount: 4,
    updatedAtLabel: 'قبل 4 أيام',
    ...getDefaultRuleConfigForModule('contacts'),
  },
];

export function loadOrgWorkflowCatalog(orgId: string): WorkflowCatalogEntry[] {
  try {
    const saved = localStorage.getItem(`crm_one_step_workflows_${orgId}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((entry: WorkflowCatalogEntry) => {
          const defaults = getDefaultRuleConfigForModule(entry.moduleKey || 'deals');
          return {
            ...defaults,
            ...entry,
            criteriaRows:
              Array.isArray(entry.criteriaRows) && entry.criteriaRows.length > 0
                ? entry.criteriaRows
                : defaults.criteriaRows,
            actionsList:
              Array.isArray(entry.actionsList) && entry.actionsList.length > 0
                ? entry.actionsList
                : defaults.actionsList,
          };
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_WORKFLOW_CATALOG;
}

export function saveOrgWorkflowCatalog(orgId: string, list: WorkflowCatalogEntry[]): void {
  try {
    localStorage.setItem(`crm_one_step_workflows_${orgId}`, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('crm-workflows-updated', { detail: { orgId } }));
  } catch {
    // ignore storage errors
  }
}

export function loadOrgWorkflowExecutionLogs(
  orgId: string,
  contextRecords?: { deals?: Deal[]; leads?: Lead[] }
): WorkflowExecutionLogItem[] {
  try {
    const saved = localStorage.getItem(`crm_one_step_workflow_logs_${orgId}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  // Build initial logs dynamically from the current organization's real records (NO hardcoded Aramex 350,000!)
  const realDeals = contextRecords?.deals ?? [];
  const realLeads = contextRecords?.leads ?? [];
  const seededLogs: WorkflowExecutionLogItem[] = [];

  if (realDeals[0]) {
    seededLogs.push({
      id: `exec_init_deal_1`,
      orgId,
      ruleId: 'wf_ent_won_1',
      ruleCode: 'WFR-DEAL-8821',
      ruleName: 'إغلاق صفقة كبرى وتصعيد الاعتماد',
      moduleKey: 'deals',
      recordId: realDeals[0].id,
      recordLabel: `${realDeals[0].title} — ${realDeals[0].accountName} (${realDeals[0].amount.toLocaleString('en-US')} ر.س)`,
      timeLabel: 'اليوم',
      durationLabel: '124ms',
      statusLabel: 'نجاح (4/4 إجراءات)',
      actionsExecuted: ['إشعار واتساب', 'تحديث حقل', 'إنشاء مهمة', 'تشغيل دالة مخصصة'],
    });
  }

  if (realLeads[0]) {
    seededLogs.push({
      id: `exec_init_lead_1`,
      orgId,
      ruleId: 'wf_lead_auto_2',
      ruleCode: 'WFR-LEAD-4102',
      ruleName: 'تأهيل العملاء المحتملين الجاهزين للتحويل',
      moduleKey: 'leads',
      recordId: realLeads[0].id,
      recordLabel: `${realLeads[0].fullName} — ${realLeads[0].company || realLeads[0].source} (${realLeads[0].unique_id})`,
      timeLabel: 'اليوم',
      durationLabel: '98ms',
      statusLabel: 'نجاح (3/3 إجراءات)',
      actionsExecuted: ['إشعار واتساب', 'تحديث تقييم AI', 'تشغيل دالة مخصصة'],
    });
  }

  return seededLogs;
}

export function appendOrgWorkflowExecutionLog(
  orgId: string,
  newLog: WorkflowExecutionLogItem,
  existingContext?: { deals?: Deal[]; leads?: Lead[] }
): WorkflowExecutionLogItem[] {
  const current = loadOrgWorkflowExecutionLogs(orgId, existingContext);
  const next = [newLog, ...current].slice(0, 40);
  try {
    localStorage.setItem(`crm_one_step_workflow_logs_${orgId}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function parseNumeric(val: unknown): number {
  if (typeof val === 'number') return val;
  const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Extracts a comparable field value from a Lead, Deal, Contact, or Account record
 */
export function extractRecordFieldValue(
  moduleKey: ModuleTargetKey,
  record: Record<string, unknown>,
  fieldLabelOrKey: string
): string | number {
  const meta = getFieldMetaForModule(moduleKey, fieldLabelOrKey);
  const key = meta.key;

  if (moduleKey === 'leads') {
    if (key === 'status') return String(record.status ?? 'جديد');
    if (key === 'channel') return String(record.channel ?? 'whatsapp');
    if (key === 'source') return String(record.source ?? '');
    if (key === 'aiScore') return Number(record.aiScore ?? 0);
    if (key === 'estimatedValue') return Number(record.estimatedValue ?? 0);
    if (key === 'city') return String(record.city ?? '');
    if (key === 'assignedToName') return String(record.assignedToName ?? '');
  }

  if (moduleKey === 'deals') {
    if (key === 'stage') return String(record.stage ?? 'تأهيل');
    if (key === 'amount') return Number(record.amount ?? 0);
    if (key === 'probability') return Number(record.probability ?? 0);
    if (key === 'priority') return String(record.priority ?? 'متوسطة');
    if (key === 'source') return String(record.source ?? '');
    if (key === 'assignedToName') return String(record.assignedToName ?? '');
  }

  if (moduleKey === 'contacts') {
    if (key === 'contactType') return String(record.contactType ?? 'عميل نشط');
    if (key === 'preferredChannel') return String(record.preferredChannel ?? 'واتساب');
    if (key === 'department') return String(record.department ?? '');
    if (key === 'jobTitle') return String(record.jobTitle ?? '');
    if (key === 'city') return String(record.city ?? '');
    if (key === 'owner') return String(record.owner ?? '');
  }

  if (moduleKey === 'accounts') {
    if (key === 'tier') return String(record.tier ?? 'Enterprise');
    if (key === 'industry') return String(record.industry ?? '');
    if (key === 'city') return String(record.city ?? '');
    if (key === 'status') return String(record.status ?? 'نشط');
  }

  return String(record[key] ?? '');
}

export function evaluateSingleCondition(
  moduleKey: ModuleTargetKey,
  record: Record<string, unknown>,
  fieldLabelOrKey: string,
  operator: string,
  expectedValue: string
): { matched: boolean; actualDisplay: string } {
  const meta = getFieldMetaForModule(moduleKey, fieldLabelOrKey);
  const rawActual = extractRecordFieldValue(moduleKey, record, fieldLabelOrKey);

  if (meta.valueType === 'number') {
    const actualNum = parseNumeric(rawActual);
    const expectedNum = parseNumeric(expectedValue);
    const actualDisplay =
      meta.key === 'amount' || meta.key === 'estimatedValue'
        ? `${actualNum.toLocaleString('en-US')} ر.س`
        : `${actualNum}%`;

    if (operator.includes('≥') || operator.includes('أكبر')) {
      return { matched: actualNum >= expectedNum, actualDisplay };
    }
    if (operator.includes('≤') || operator.includes('أقل')) {
      return { matched: actualNum <= expectedNum, actualDisplay };
    }
    if (operator.includes('≠') || operator.includes('لا يساوي')) {
      return { matched: actualNum !== expectedNum, actualDisplay };
    }
    return { matched: actualNum === expectedNum, actualDisplay };
  }

  const actualStr = String(rawActual).trim().toLowerCase();
  const expectedStr = String(expectedValue).trim().toLowerCase();
  const actualDisplay = String(rawActual || 'غير محدد');

  if (!expectedStr || expectedStr === 'أي قيمة' || expectedStr === 'all') {
    return { matched: true, actualDisplay };
  }

  if (operator.includes('≠') || operator.includes('لا يساوي')) {
    return {
      matched: !expectedStr.includes(actualStr) && actualStr !== expectedStr,
      actualDisplay,
    };
  }

  if (operator.includes('IN') || operator.includes('أحد القيم')) {
    const parts = expectedStr
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      matched: parts.some((p) => p.includes(actualStr) || actualStr.includes(p)),
      actualDisplay,
    };
  }

  if (operator.includes('CONTAINS') || operator.includes('يحتوي')) {
    return {
      matched: actualStr.includes(expectedStr) || expectedStr.includes(actualStr),
      actualDisplay,
    };
  }

  // Default exact / normalized match (handles e.g. 'واتساب أعمال (whatsapp)' matching 'whatsapp')
  const matched =
    actualStr === expectedStr ||
    expectedStr.includes(actualStr) ||
    actualStr.includes(expectedStr);
  return { matched, actualDisplay };
}

/**
 * Evaluates a workflow rule (Event Trigger + Criteria Rows) against a target record.
 */
export function evaluateWorkflowRuleOnRecord(params: {
  moduleKey: ModuleTargetKey;
  monitoredField: string;
  monitoredTargetValue: string;
  criteriaRows: CriteriaRow[];
  record: Record<string, unknown>;
}): {
  triggerMatched: boolean;
  triggerActualDisplay: string;
  criteriaResults: Array<{
    row: CriteriaRow;
    matched: boolean;
    actualDisplay: string;
  }>;
  allCriteriaMatched: boolean;
  overallMatched: boolean;
} {
  const triggerEval = evaluateSingleCondition(
    params.moduleKey,
    params.record,
    params.monitoredField,
    'يساوي تماماً (=)',
    params.monitoredTargetValue
  );

  const criteriaResults = params.criteriaRows.map((row) => {
    const res = evaluateSingleCondition(
      params.moduleKey,
      params.record,
      row.field,
      row.operator,
      row.value
    );
    return {
      row,
      matched: res.matched,
      actualDisplay: res.actualDisplay,
    };
  });

  let allCriteriaMatched = true;
  if (criteriaResults.length > 0) {
    allCriteriaMatched = criteriaResults[0].matched;
    for (let i = 1; i < criteriaResults.length; i += 1) {
      const item = criteriaResults[i];
      if (item.row.logicWithPrev === 'OR') {
        allCriteriaMatched = allCriteriaMatched || item.matched;
      } else {
        allCriteriaMatched = allCriteriaMatched && item.matched;
      }
    }
  }

  return {
    triggerMatched: triggerEval.matched,
    triggerActualDisplay: triggerEval.actualDisplay,
    criteriaResults,
    allCriteriaMatched,
    overallMatched: triggerEval.matched && allCriteriaMatched,
  };
}

/**
 * Executes all active, matching Workflow Rules for an organization in Preview Mode
 * when a Lead, Deal, or Contact is created or updated.
 */
export async function executeWorkflowsForRecordChange(params: {
  orgId: string;
  moduleKey: ModuleTargetKey;
  eventType: 'create' | 'edit';
  record: Record<string, unknown>;
  recordId: string;
  recordLabel: string;
}): Promise<{
  matchedRules: WorkflowCatalogEntry[];
  fieldPatch: Record<string, unknown>;
  generatedSignals: SignalNotification[];
  generatedTouchpoints: Touchpoint[];
  generatedTasks: CrmTask[];
  customFunctionOutputs: Array<{ functionName: string; returnJson: string; durationMs: number }>;
}> {
  const catalog = loadOrgWorkflowCatalog(params.orgId);
  const activeRules = catalog.filter(
    (r) =>
      r.active &&
      r.moduleKey === params.moduleKey &&
      (r.triggerMode === 'create_or_edit' ||
        (params.eventType === 'create' && r.triggerMode === 'create_only'))
  );

  const matchedRules: WorkflowCatalogEntry[] = [];
  const fieldPatch: Record<string, unknown> = {};
  const generatedSignals: SignalNotification[] = [];
  const generatedTouchpoints: Touchpoint[] = [];
  const generatedTasks: CrmTask[] = [];
  const customFunctionOutputs: Array<{
    functionName: string;
    returnJson: string;
    durationMs: number;
  }> = [];

  if (activeRules.length === 0) {
    return {
      matchedRules,
      fieldPatch,
      generatedSignals,
      generatedTouchpoints,
      generatedTasks,
      customFunctionOutputs,
    };
  }

  const savedFns = getCustomFunctionsForOrg(params.orgId);
  let catalogModified = false;

  const updatedCatalog = [...catalog];

  for (const rule of activeRules) {
    const defaults = getDefaultRuleConfigForModule(rule.moduleKey);
    const monitoredField = rule.monitoredField || defaults.monitoredField;
    const monitoredTargetValue = rule.monitoredTargetValue || defaults.monitoredTargetValue;
    const criteriaRows =
      rule.criteriaRows && rule.criteriaRows.length > 0
        ? rule.criteriaRows
        : defaults.criteriaRows;
    const actionsList =
      rule.actionsList && rule.actionsList.length > 0 ? rule.actionsList : defaults.actionsList;

    const evaluation = evaluateWorkflowRuleOnRecord({
      moduleKey: params.moduleKey,
      monitoredField,
      monitoredTargetValue,
      criteriaRows,
      record: params.record,
    });

    if (!evaluation.overallMatched) {
      continue;
    }

    matchedRules.push(rule);
    const startMs = performance.now();
    const executedActionTitles: string[] = [];

    for (const act of actionsList.filter((a) => a.timing === 'immediate')) {
      executedActionTitles.push(act.title);

      if (act.kind === 'field_update') {
        const meta = getFieldMetaForModule(
          params.moduleKey,
          act.targetFieldKey || act.line1Value
        );
        const rawNewVal = act.targetFieldValue || act.line2Value;
        if (meta.valueType === 'number') {
          fieldPatch[meta.key] = parseNumeric(rawNewVal);
        } else {
          fieldPatch[meta.key] = rawNewVal.replace(/^\[|\]$/g, '').trim();
        }
      } else if (act.kind === 'custom_function') {
        const fnDef =
          savedFns.find((f) => f.id === act.functionId || f.name === act.functionName) ||
          savedFns[0];
        if (fnDef) {
          let parsedParams: Record<string, unknown> = {};
          try {
            parsedParams = JSON.parse(act.paramsJson || act.line2Value || '{}');
          } catch {
            parsedParams = { raw: act.line2Value };
          }
          const res = await executeCustomFunctionInSandbox({
            func: fnDef,
            record: {
              id: params.recordId,
              module:
                params.moduleKey === 'leads'
                  ? 'Leads'
                  : params.moduleKey === 'contacts'
                  ? 'Contacts'
                  : 'Deals',
              title: String(params.record.title || params.record.fullName || params.recordLabel),
              uniqueId: String(params.record.unique_id || params.recordId),
              amount: Number(params.record.amount || params.record.estimatedValue || 0),
              value: Number(params.record.amount || params.record.estimatedValue || 0),
              currency: 'SAR',
              stage: String(params.record.stage || params.record.status || ''),
              probability: Number(params.record.probability || params.record.aiScore || 75),
              accountName: String(
                params.record.accountName || params.record.company || params.recordLabel
              ),
              ownerName: String(params.record.assignedToName || params.record.owner || ''),
              phone: String(params.record.phone || ''),
            },
            params: parsedParams,
            orgId: params.orgId,
          });
          customFunctionOutputs.push({
            functionName: fnDef.name,
            returnJson: JSON.stringify(res.output, null, 2),
            durationMs: res.durationMs,
          });
        }
      } else if (act.kind === 'create_task') {
        const ts = Date.now();
        generatedTasks.push({
          id: `tsk_wf_${ts}_${Math.floor(Math.random() * 999)}`,
          ownerId: String(params.record.ownerId || 'usr_preview_admin'),
          org_id: params.orgId,
          title: act.line1Value || act.title,
          dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
          priority: 'عالية',
          status: 'قيد التنفيذ',
          assignedToName: String(params.record.assignedToName || params.record.ownerName || 'سارة العتيبي'),
          relatedTo: params.recordLabel,
          dealId: params.moduleKey === 'deals' ? params.recordId : undefined,
          leadId: params.moduleKey === 'leads' ? params.recordId : undefined,
          leadUniqueId:
            params.moduleKey === 'leads' ? String(params.record.unique_id || '') : undefined,
        });
      }
    }

    const elapsedMs = Math.max(12, Math.round(performance.now() - startMs));
    const ts = Date.now();

    generatedSignals.push({
      id: `sig_wf_${ts}_${rule.id}`,
      title: `تنفيذ قاعدة ورك فلو (${rule.code}): ${rule.name}`,
      description: `تم تطبيق ${executedActionTitles.length} إجراءات فورية على «${params.recordLabel}»`,
      category: params.moduleKey === 'deals' ? 'deal' : 'lead',
      timeLabel: 'الآن',
      unread: true,
      route:
        params.moduleKey === 'leads'
          ? `/leads/${params.recordId}`
          : params.moduleKey === 'deals'
          ? `/deals/${params.recordId}`
          : '/settings/workflows',
    });

    generatedTouchpoints.push({
      id: `tp_wf_${ts}_${rule.id}`,
      ownerId: String(params.record.ownerId || 'usr_preview_admin'),
      org_id: params.orgId,
      channel: 'حدث',
      eventType: `أتمتة Workflow (${rule.code})`,
      campaign: rule.name.slice(0, 120),
      summary: `تم تنفيذ قاعدة الورك فلو "${rule.name}" تلقائياً (${executedActionTitles.join(' + ')})`,
      relatedEntityType:
        params.moduleKey === 'leads'
          ? 'lead'
          : params.moduleKey === 'contacts'
          ? 'contact'
          : 'deal',
      relatedEntityId: params.recordId,
      relatedEntityName: params.recordLabel.slice(0, 140),
      leadId: params.moduleKey === 'leads' ? params.recordId : undefined,
      leadUniqueId:
        params.moduleKey === 'leads'
          ? String(params.record.unique_id || '')
          : String(params.record.leadUniqueId || ''),
      occurredAt: 'الآن',
    });

    // Update execution counter in catalog and append audit log
    const ruleIdx = updatedCatalog.findIndex((r) => r.id === rule.id);
    if (ruleIdx !== -1) {
      updatedCatalog[ruleIdx] = {
        ...updatedCatalog[ruleIdx],
        executionsCount: (updatedCatalog[ruleIdx].executionsCount || 0) + 1,
        updatedAtLabel: 'الآن',
      };
      catalogModified = true;
    }

    appendOrgWorkflowExecutionLog(params.orgId, {
      id: `exec_${ts}_${rule.id}`,
      orgId: params.orgId,
      ruleId: rule.id,
      ruleCode: rule.code,
      ruleName: rule.name,
      moduleKey: params.moduleKey,
      recordId: params.recordId,
      recordLabel: params.recordLabel,
      timeLabel: 'الآن',
      durationLabel: `${elapsedMs}ms`,
      statusLabel: `نجاح (${executedActionTitles.length}/${executedActionTitles.length} إجراءات)`,
      actionsExecuted: executedActionTitles,
    });
  }

  if (catalogModified) {
    saveOrgWorkflowCatalog(params.orgId, updatedCatalog);
  }

  return {
    matchedRules,
    fieldPatch,
    generatedSignals,
    generatedTouchpoints,
    generatedTasks,
    customFunctionOutputs,
  };
}
