import type { Blueprint, Lead, LeadStatus } from '../types/crm';

export type BlueprintStageCategory = 'normal' | 'active' | 'won' | 'lost';
export type BlueprintTransitionTone = 'normal' | 'won' | 'lost' | 'loop';
export type BlueprintAfterActionType =
  | 'field_update'
  | 'whatsapp_email'
  | 'create_task'
  | 'webhook'
  | 'custom_function';

export interface BlueprintStageNode {
  id: string;
  title: string;
  englishSubtitle: string;
  slaBadge: string;
  category: BlueprintStageCategory;
  ownersLabel: string;
  onCanvas: boolean;
  x: number;
  y: number;
}

export interface BlueprintBeforeCondition {
  id: string;
  fieldLabel: string;
  operatorLabel: string;
  valueLabel: string;
  enabled: boolean;
}

export interface BlueprintMandatoryField {
  id: string;
  fieldName: string;
  fieldType: string;
  required: boolean;
}

export interface BlueprintChecklistItem {
  id: string;
  title: string;
  required: boolean;
}

export interface BlueprintAfterAction {
  id: string;
  type: BlueprintAfterActionType;
  label: string;
  targetDetail: string;
  systemTag: string;
  enabled: boolean;
  functionId?: string;
  functionName?: string;
  paramsJson?: string;
}

export interface BlueprintTransitionConfig {
  id: string;
  name: string;
  englishName: string;
  fromStageId: string;
  toStageId: string;
  tone: BlueprintTransitionTone;
  slaDurationLabel: string;
  enabled: boolean;
  roles: string[];
  beforeConditions: BlueprintBeforeCondition[];
  mandatoryFields: BlueprintMandatoryField[];
  requireNotes: boolean;
  requireAttachment: boolean;
  requireDigitalSignature: boolean;
  checklist: BlueprintChecklistItem[];
  afterActions: BlueprintAfterAction[];
}

export interface BlueprintDefinition {
  id: string;
  orgId: string;
  name: string;
  description: string;
  module: string;
  linkedField: string;
  criteria: string;
  active: boolean;
  updatedAt: string;
  createdBy: string;
  stages: BlueprintStageNode[];
  transitions: BlueprintTransitionConfig[];
}

export const AVAILABLE_ROLES = [
  'مدير النظام (System Admin)',
  'مدير المبيعات (Sales Director)',
  'مندوب مبيعات أول (Senior AE)',
  'مندوب المبيعات (Sales Rep)',
  'المدير المالي (CFO)',
  'المستشار القانوني (Legal Counsel)',
  'مهندس ما قبل البيع (Pre-Sales)',
  'أخصائي تطوير الأعمال (SDR)',
];

export function createSeedBlueprints(orgId: string): BlueprintDefinition[] {
  return [
    {
      id: 'bp_enterprise_deals',
      orgId,
      name: 'مسار صفقات الشركات الكبرى (B2B Enterprise)',
      description:
        'حوكمة مراحل البيع المؤسسي من التأهيل والعرض التقني وحتى التفاوض القانوني والإغلاق.',
      module: 'الصفقات والمبيعات',
      linkedField: 'المرحلة (Stage)',
      criteria: 'قيمة الصفقة >= 50,000 ر.س أو نوع العميل = قطاع أعمال',
      active: true,
      updatedAt: 'منذ 15 دقيقة',
      createdBy: 'سلطان القحطاني',
      stages: [
        {
          id: 'st_lead_qual',
          title: 'تأهيل أولي',
          englishSubtitle: 'INITIAL QUALIFICATION',
          slaBadge: '24 ساعة',
          category: 'normal',
          ownersLabel: 'مندوب المبيعات',
          onCanvas: true,
          x: 50,
          y: 70,
        },
        {
          id: 'st_needs_analysis',
          title: 'تحليل الاحتياجات',
          englishSubtitle: 'NEEDS & DISCOVERY',
          slaBadge: '48 ساعة',
          category: 'normal',
          ownersLabel: 'مندوب مبيعات أول',
          onCanvas: true,
          x: 330,
          y: 70,
        },
        {
          id: 'st_tech_demo',
          title: 'عرض تقني وتجريبي',
          englishSubtitle: 'TECHNICAL DEMO',
          slaBadge: '3 أيام',
          category: 'active',
          ownersLabel: 'مهندس ما قبل البيع',
          onCanvas: true,
          x: 610,
          y: 70,
        },
        {
          id: 'st_quote_sent',
          title: 'إرسال عرض السعر',
          englishSubtitle: 'COMMERCIAL PROPOSAL',
          slaBadge: '48 ساعة',
          category: 'normal',
          ownersLabel: 'مدير الحسابات',
          onCanvas: true,
          x: 50,
          y: 250,
        },
        {
          id: 'st_negotiation',
          title: 'مفاوضات ومراجعة العقود',
          englishSubtitle: 'LEGAL & NEGOTIATION',
          slaBadge: '5 أيام',
          category: 'normal',
          ownersLabel: 'مدير المبيعات + القانونية',
          onCanvas: true,
          x: 330,
          y: 250,
        },
        {
          id: 'st_closed_won',
          title: 'إغلاق ناجح (Won)',
          englishSubtitle: 'CLOSED WON',
          slaBadge: 'مرحلة نهائية',
          category: 'won',
          ownersLabel: 'النظام المالي ERP',
          onCanvas: true,
          x: 610,
          y: 200,
        },
        {
          id: 'st_closed_lost',
          title: 'إغلاق خاسر (Lost)',
          englishSubtitle: 'CLOSED LOST',
          slaBadge: 'أرشفة وتحليل',
          category: 'lost',
          ownersLabel: 'مدير المبيعات',
          onCanvas: true,
          x: 610,
          y: 335,
        },
      ],
      transitions: [
        {
          id: 'tr_qual_to_needs',
          name: 'اعتماد التأهيل',
          englishName: 'QUALIFY DEAL',
          fromStageId: 'st_lead_qual',
          toStageId: 'st_needs_analysis',
          tone: 'normal',
          slaDurationLabel: 'خلال 24 ساعة',
          enabled: true,
          roles: [
            'مندوب المبيعات (Sales Rep)',
            'مندوب مبيعات أول (Senior AE)',
            'مدير المبيعات (Sales Director)',
          ],
          beforeConditions: [
            {
              id: 'c1',
              fieldLabel: 'الميزانية التقديرية',
              operatorLabel: 'أكبر من',
              valueLabel: '0 ر.س',
              enabled: true,
            },
            {
              id: 'c2',
              fieldLabel: 'صاحب القرار الرئيسي',
              operatorLabel: 'غير فارغ',
              valueLabel: 'محدد',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf1',
              fieldName: 'الميزانية التقديرية للعميل (Budget)',
              fieldType: 'عملة (SAR)',
              required: true,
            },
            {
              id: 'mf2',
              fieldName: 'عدد المستخدمين المتوقع',
              fieldType: 'رقم',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk1',
              title: 'التحقق من السجل التجاري والنشاط المؤسسي',
              required: true,
            },
            {
              id: 'chk2',
              title: 'تحديد صانع القرار الفعلي في الشركة',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act1',
              type: 'create_task',
              label: 'إنشاء مهمة: جلسة تحليل الاحتياجات التفصيلية',
              targetDetail: 'تُسند لمندوب المبيعات خلال 24 ساعة',
              systemTag: 'Auto Task',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_needs_to_demo',
          name: 'جدولة العرض التقني',
          englishName: 'SCHEDULE DEMO',
          fromStageId: 'st_needs_analysis',
          toStageId: 'st_tech_demo',
          tone: 'normal',
          slaDurationLabel: 'خلال 48 ساعة',
          enabled: true,
          roles: [
            'مندوب مبيعات أول (Senior AE)',
            'مهندس ما قبل البيع (Pre-Sales)',
            'مدير المبيعات (Sales Director)',
          ],
          beforeConditions: [
            {
              id: 'c3',
              fieldLabel: 'نطاق المشروع الفني',
              operatorLabel: 'غير فارغ',
              valueLabel: 'موثق',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf3',
              fieldName: 'تاريخ وموعد العرض التقني',
              fieldType: 'تاريخ ووقت',
              required: true,
            },
            {
              id: 'mf4',
              fieldName: 'قائمة الأنظمة المطلوبة للتكامل',
              fieldType: 'نص متعدد',
              required: true,
            },
          ],
          requireNotes: false,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk3',
              title: 'إرسال دعوة التقويم للفريق التقني للعميل',
              required: true,
            },
            {
              id: 'chk4',
              title: 'تجهيز بيئة العرض التجريبية (Sandbox)',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act2',
              type: 'whatsapp_email',
              label: 'إرسال رسالة تأكيد موعد العرض عبر واتساب والبريد',
              targetDetail: 'قالب: تأكيد جلسة العرض التقني',
              systemTag: 'Omnichannel',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_demo_to_quote',
          name: 'إصدار عرض السعر',
          englishName: 'ISSUE PROPOSAL',
          fromStageId: 'st_tech_demo',
          toStageId: 'st_quote_sent',
          tone: 'normal',
          slaDurationLabel: 'خلال 48 ساعة',
          enabled: true,
          roles: ['مندوب مبيعات أول (Senior AE)', 'مدير المبيعات (Sales Director)'],
          beforeConditions: [
            {
              id: 'c4',
              fieldLabel: 'نتيجة العرض التقني',
              operatorLabel: 'يساوي',
              valueLabel: 'ناجح ومعتمد فنياً',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf5',
              fieldName: 'ملف عرض السعر المعتمد (PDF)',
              fieldType: 'مرفق',
              required: true,
            },
            {
              id: 'mf6',
              fieldName: 'قيمة العرض الإجمالية شاملة الضريبة',
              fieldType: 'عملة (SAR)',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: true,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk5',
              title: 'مراجعة بنود التسعير والخصم المسموح به',
              required: true,
            },
            {
              id: 'chk6',
              title: 'التأكد من تضمين الرقم الضريبي (15%)',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act3',
              type: 'field_update',
              label: 'تحديث احتمالية الإغلاق إلى 65%',
              targetDetail: 'حقل: احتمالية الفوز (Probability)',
              systemTag: 'Field Update',
              enabled: true,
            },
            {
              id: 'act4',
              type: 'whatsapp_email',
              label: 'إشعار العميل برابط عرض السعر الرسمي',
              targetDetail: 'قالب: عرض سعر رسمي - رواق',
              systemTag: 'WhatsApp API',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_quote_to_negotiation',
          name: 'بدء التفاوض التعاقدي',
          englishName: 'START NEGOTIATION',
          fromStageId: 'st_quote_sent',
          toStageId: 'st_negotiation',
          tone: 'normal',
          slaDurationLabel: 'خلال 72 ساعة',
          enabled: true,
          roles: [
            'مدير المبيعات (Sales Director)',
            'المستشار القانوني (Legal Counsel)',
            'مندوب مبيعات أول (Senior AE)',
          ],
          beforeConditions: [
            {
              id: 'c5',
              fieldLabel: 'رد العميل المبدئي على العرض',
              operatorLabel: 'يساوي',
              valueLabel: 'موافق مبدئياً للتفاوض',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf7',
              fieldName: 'مسودة العقد القانوني',
              fieldType: 'مرفق PDF/Docx',
              required: true,
            },
            {
              id: 'mf8',
              fieldName: 'شروط الدفع المتفق عليها',
              fieldType: 'قائمة منسدلة',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: true,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk7',
              title: 'مراجعة شروط اتفاقية مستوى الخدمة (SLA)',
              required: true,
            },
            {
              id: 'chk8',
              title: 'اعتماد نسبة الخصم النهائية من مدير المبيعات',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act5',
              type: 'create_task',
              label: 'مهمة مراجعة قانونية لبنود العقد',
              targetDetail: 'تُسند للمستشار القانوني',
              systemTag: 'Legal SLA',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_neg_loop_quote',
          name: 'إعادة تسعير العرض',
          englishName: 'REVISE QUOTE',
          fromStageId: 'st_negotiation',
          toStageId: 'st_quote_sent',
          tone: 'loop',
          slaDurationLabel: 'مسار رجوع (24 ساعة)',
          enabled: true,
          roles: ['مدير المبيعات (Sales Director)', 'المدير المالي (CFO)'],
          beforeConditions: [
            {
              id: 'c6',
              fieldLabel: 'طلب تعديل النطاق أو السعر',
              operatorLabel: 'يساوي',
              valueLabel: 'مطلوب مراجعة مالية',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf9',
              fieldName: 'سبب إعادة التسعير والخصم الإضافي',
              fieldType: 'نص طويل',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk9',
              title: 'توثيق ملاحظات العميل المالية بدقة',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act6',
              type: 'field_update',
              label: 'تحديث حالة العرض إلى "قيد التعديل"',
              targetDetail: 'وحدة عروض الأسعار',
              systemTag: 'Field Update',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_neg_to_won',
          name: 'تعميد وإغلاق ناجح',
          englishName: 'CLOSE WON',
          fromStageId: 'st_negotiation',
          toStageId: 'st_closed_won',
          tone: 'won',
          slaDurationLabel: 'اعتماد فوري',
          enabled: true,
          roles: [
            'مدير المبيعات (Sales Director)',
            'المدير المالي (CFO)',
            'مدير النظام (System Admin)',
          ],
          beforeConditions: [
            {
              id: 'c7',
              fieldLabel: 'حالة العقد القانوني',
              operatorLabel: 'يساوي',
              valueLabel: 'موقع ومختوم',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'mf10',
              fieldName: 'نسخة العقد الموقعة نهائياً (PDF)',
              fieldType: 'مرفق إلزامي',
              required: true,
            },
            {
              id: 'mf11',
              fieldName: 'رقم أمر الشراء (PO Number)',
              fieldType: 'نص',
              required: true,
            },
            {
              id: 'mf12',
              fieldName: 'تاريخ بدء التفعيل الفعلي',
              fieldType: 'تاريخ',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: true,
          requireDigitalSignature: true,
          checklist: [
            {
              id: 'chk10',
              title: 'التحقق من مطابقة مبلغ التعميد مع الفاتورة الضريبية',
              required: true,
            },
            {
              id: 'chk11',
              title: 'تأكيد استلام الدفعة الأولى أو ضمان الدفع',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act7',
              type: 'webhook',
              label: 'إنشاء فاتورة ضريبية تلقائية في نظام الحسابات ERP',
              targetDetail: 'POST /api/v1/erp/invoices',
              systemTag: 'ERP Webhook',
              enabled: true,
            },
            {
              id: 'act8',
              type: 'whatsapp_email',
              label: 'إرسال رسالة ترحيبية وتفعيل حساب العميل',
              targetDetail: 'قالب: ترحيب بالعملاء الجدد',
              systemTag: 'Onboarding',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_neg_to_lost',
          name: 'تسجيل خسارة الصفقة',
          englishName: 'CLOSE LOST',
          fromStageId: 'st_negotiation',
          toStageId: 'st_closed_lost',
          tone: 'lost',
          slaDurationLabel: 'توثيق إلزامي',
          enabled: true,
          roles: ['مندوب مبيعات أول (Senior AE)', 'مدير المبيعات (Sales Director)'],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'mf13',
              fieldName: 'السبب الرئيسي لخسارة الصفقة',
              fieldType: 'قائمة أسباب الخسارة',
              required: true,
            },
            {
              id: 'mf14',
              fieldName: 'اسم المنافس الفائز (إن وجد)',
              fieldType: 'نص',
              required: false,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'chk12',
              title: 'توثيق الدروس المستفادة وتاريخ إعادة التواصل المستقبلي',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'act9',
              type: 'create_task',
              label: 'جدولة تذكير لإعادة التواصل بعد 90 يوماً',
              targetDetail: 'حملة استعادة العملاء',
              systemTag: 'Win-back Task',
              enabled: true,
            },
          ],
        },
      ],
    },
    {
      id: 'bp_lead_qualification',
      orgId,
      name: 'مسار تأهيل العملاء المحتملين (SDR Lead Qualification)',
      description:
        'تنظيم عملية استلام العملاء المحتملين، الاتصال السريع خلال ساعتين، وتأهيلهم قبل تحويلهم لفريق المبيعات.',
      module: 'العملاء المحتملين',
      linkedField: 'حالة العميل (Lead Status)',
      criteria: 'جميع العملاء المحتملين الواردين من الحملات والموقع',
      active: true,
      updatedAt: 'أمس',
      createdBy: 'سارة العتيبي',
      stages: [
        {
          id: 'ld_new',
          title: 'عميل محتمل جديد',
          englishSubtitle: 'NEW INBOUND LEAD',
          slaBadge: 'ساعتان',
          category: 'normal',
          ownersLabel: 'فريق الاستقبال SDR',
          onCanvas: true,
          x: 50,
          y: 120,
        },
        {
          id: 'ld_contacted',
          title: 'تم التواصل الأولي',
          englishSubtitle: 'FIRST CONTACT MADE',
          slaBadge: '24 ساعة',
          category: 'active',
          ownersLabel: 'أخصائي تطوير الأعمال',
          onCanvas: true,
          x: 330,
          y: 120,
        },
        {
          id: 'ld_qualified',
          title: 'مؤهل مبيعياً (SQL)',
          englishSubtitle: 'SALES QUALIFIED',
          slaBadge: '48 ساعة',
          category: 'normal',
          ownersLabel: 'تنفيذي المبيعات',
          onCanvas: true,
          x: 610,
          y: 120,
        },
        {
          id: 'ld_converted',
          title: 'تم التحويل لصفقة',
          englishSubtitle: 'CONVERTED TO DEAL',
          slaBadge: 'مكتمل',
          category: 'won',
          ownersLabel: 'مدير المبيعات',
          onCanvas: true,
          x: 610,
          y: 285,
        },
        {
          id: 'ld_disqualified',
          title: 'غير مؤهل / مستبعد',
          englishSubtitle: 'DISQUALIFIED',
          slaBadge: 'مغلق',
          category: 'lost',
          ownersLabel: 'فريق SDR',
          onCanvas: true,
          x: 330,
          y: 285,
        },
        {
          id: 'ld_nurturing',
          title: 'رعاية ومتابعة لاحقة',
          englishSubtitle: 'LEAD NURTURING',
          slaBadge: '7 أيام',
          category: 'normal',
          ownersLabel: 'التسويق الرقمي',
          onCanvas: false,
          x: 50,
          y: 285,
        },
      ],
      transitions: [
        {
          id: 'tr_ld_call',
          name: 'تسجيل مكالمة أولى',
          englishName: 'LOG FIRST CALL',
          fromStageId: 'ld_new',
          toStageId: 'ld_contacted',
          tone: 'normal',
          slaDurationLabel: 'خلال ساعتين',
          enabled: true,
          roles: [
            'مدير النظام (System Admin)',
            'مدير المبيعات (Sales Director)',
            'مندوب مبيعات أول (Senior AE)',
            'مندوب المبيعات (Sales Rep)',
            'أخصائي تطوير الأعمال (SDR)',
          ],
          beforeConditions: [
            {
              id: 'lc1',
              fieldLabel: 'رقم الجوال أو البريد',
              operatorLabel: 'غير فارغ',
              valueLabel: 'متوفر',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'lmf1',
              fieldName: 'نتيجة الاتصال الأول',
              fieldType: 'قائمة منسدلة',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'lchk1',
              title: 'التأكد من صحة اسم الشركة والمنصب الوظيفي',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'lact1',
              type: 'whatsapp_email',
              label: 'إرسال الكتيب التعريفي للشركة عبر واتساب',
              targetDetail: 'قالب: تعريف بخدمات رواق',
              systemTag: 'WhatsApp',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_ld_qualify',
          name: 'اعتماد التأهيل (BANT)',
          englishName: 'QUALIFY BANT',
          fromStageId: 'ld_contacted',
          toStageId: 'ld_qualified',
          tone: 'normal',
          slaDurationLabel: 'خلال 24 ساعة',
          enabled: true,
          roles: [
            'مدير النظام (System Admin)',
            'مدير المبيعات (Sales Director)',
            'مندوب مبيعات أول (Senior AE)',
            'مندوب المبيعات (Sales Rep)',
            'أخصائي تطوير الأعمال (SDR)',
          ],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'lmf2',
              fieldName: 'حجم الشركة (عدد الموظفين)',
              fieldType: 'رقم',
              required: true,
            },
            {
              id: 'lmf3',
              fieldName: 'الخدمة المطلوبة',
              fieldType: 'قائمة',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'lchk2',
              title: 'تأكيد وجود ميزانية واحتياج فعلي خلال الربع الحالي',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'lact2',
              type: 'field_update',
              label: 'رفع تقييم العميل إلى "ساخن (Hot)"',
              targetDetail: 'حقل: درجة الاهتمام',
              systemTag: 'Field Update',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_ld_convert',
          name: 'تحويل إلى صفقة وحساب',
          englishName: 'CONVERT TO DEAL',
          fromStageId: 'ld_qualified',
          toStageId: 'ld_converted',
          tone: 'won',
          slaDurationLabel: 'فوري',
          enabled: true,
          roles: [
            'مدير النظام (System Admin)',
            'مدير المبيعات (Sales Director)',
            'مندوب مبيعات أول (Senior AE)',
            'مندوب المبيعات (Sales Rep)',
          ],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'lmf4',
              fieldName: 'القيمة المتوقعة للصفقة الجديدة',
              fieldType: 'عملة (SAR)',
              required: true,
            },
          ],
          requireNotes: false,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'lchk3',
              title: 'تعيين مسؤول الحساب (Account Owner)',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'lact3',
              type: 'create_task',
              label: 'إنشاء مهمة ترحيب وجلسة استكشاف للمندوب',
              targetDetail: 'وحدة الصفقات',
              systemTag: 'Auto Deal Task',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_ld_disqualify',
          name: 'استبعاد العميل المحتمل',
          englishName: 'DISQUALIFY LEAD',
          fromStageId: 'ld_contacted',
          toStageId: 'ld_disqualified',
          tone: 'lost',
          slaDurationLabel: 'توثيق السبب',
          enabled: true,
          roles: [
            'مدير النظام (System Admin)',
            'مدير المبيعات (Sales Director)',
            'مندوب مبيعات أول (Senior AE)',
            'مندوب المبيعات (Sales Rep)',
            'أخصائي تطوير الأعمال (SDR)',
          ],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'lmf5',
              fieldName: 'سبب الاستبعاد',
              fieldType: 'قائمة',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [],
          afterActions: [],
        },
      ],
    },
    {
      id: 'bp_quote_approval',
      orgId,
      name: 'مسار اعتماد عروض الأسعار والخصومات (Quote Approval)',
      description:
        'ضبط صلاحيات الخصم ومراجعة الإدارة المالية قبل إرسال عروض الأسعار للعملاء أو تحويلها لأوامر بيع.',
      module: 'عروض الأسعار',
      linkedField: 'حالة العرض (Quote Status)',
      criteria: 'نسبة الخصم > 10% أو إجمالي العرض > 25,000 ر.س',
      active: true,
      updatedAt: 'منذ 3 أيام',
      createdBy: 'سلطان القحطاني',
      stages: [
        {
          id: 'qt_draft',
          title: 'مسودة عرض سعر',
          englishSubtitle: 'DRAFT QUOTE',
          slaBadge: '4 ساعات',
          category: 'normal',
          ownersLabel: 'مندوب المبيعات',
          onCanvas: true,
          x: 50,
          y: 110,
        },
        {
          id: 'qt_mgr_review',
          title: 'مراجعة مدير المبيعات',
          englishSubtitle: 'MANAGER APPROVAL',
          slaBadge: '12 ساعة',
          category: 'active',
          ownersLabel: 'مدير المبيعات',
          onCanvas: true,
          x: 330,
          y: 110,
        },
        {
          id: 'qt_fin_review',
          title: 'اعتماد الإدارة المالية',
          englishSubtitle: 'FINANCE GOVERNANCE',
          slaBadge: '24 ساعة',
          category: 'normal',
          ownersLabel: 'المدير المالي CFO',
          onCanvas: true,
          x: 610,
          y: 110,
        },
        {
          id: 'qt_sent_client',
          title: 'مرسل للعميل لاعتماده',
          englishSubtitle: 'SENT TO CUSTOMER',
          slaBadge: '3 أيام',
          category: 'normal',
          ownersLabel: 'مندوب المبيعات',
          onCanvas: true,
          x: 330,
          y: 280,
        },
        {
          id: 'qt_accepted',
          title: 'معتمد ومحول لأمر بيع',
          englishSubtitle: 'ACCEPTED & CONVERTED',
          slaBadge: 'معتمد',
          category: 'won',
          ownersLabel: 'النظام المالي',
          onCanvas: true,
          x: 610,
          y: 280,
        },
      ],
      transitions: [
        {
          id: 'tr_qt_submit_mgr',
          name: 'رفع لمدير المبيعات',
          englishName: 'SUBMIT TO MANAGER',
          fromStageId: 'qt_draft',
          toStageId: 'qt_mgr_review',
          tone: 'normal',
          slaDurationLabel: 'خلال 4 ساعات',
          enabled: true,
          roles: ['مندوب المبيعات (Sales Rep)', 'مندوب مبيعات أول (Senior AE)'],
          beforeConditions: [
            {
              id: 'qc1',
              fieldLabel: 'بنود العرض والأسعار',
              operatorLabel: 'غير فارغ',
              valueLabel: 'مكتمل',
              enabled: true,
            },
          ],
          mandatoryFields: [
            {
              id: 'qmf1',
              fieldName: 'مبررات الخصم الممنوح للعميل',
              fieldType: 'نص',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'qchk1',
              title: 'مراجعة هامش الربح الأدنى المسموح به',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'qact1',
              type: 'create_task',
              label: 'إشعار مدير المبيعات بمراجعة العرض',
              targetDetail: 'مهمة اعتماد سريعة',
              systemTag: 'Approval Task',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_qt_mgr_to_fin',
          name: 'تحويل للاعتماد المالي',
          englishName: 'ESCALATE TO CFO',
          fromStageId: 'qt_mgr_review',
          toStageId: 'qt_fin_review',
          tone: 'normal',
          slaDurationLabel: 'خلال 12 ساعة',
          enabled: true,
          roles: ['مدير المبيعات (Sales Director)', 'مدير النظام (System Admin)'],
          beforeConditions: [],
          mandatoryFields: [],
          requireNotes: true,
          requireAttachment: false,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'qchk2',
              title: 'الموافقة المبدئية على شروط السداد',
              required: true,
            },
          ],
          afterActions: [],
        },
        {
          id: 'tr_qt_fin_to_send',
          name: 'اعتماد وإرسال للعميل',
          englishName: 'APPROVE & SEND',
          fromStageId: 'qt_fin_review',
          toStageId: 'qt_sent_client',
          tone: 'normal',
          slaDurationLabel: 'خلال 24 ساعة',
          enabled: true,
          roles: ['المدير المالي (CFO)', 'مدير النظام (System Admin)'],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'qmf2',
              fieldName: 'تاريخ انتهاء صلاحية العرض',
              fieldType: 'تاريخ',
              required: true,
            },
          ],
          requireNotes: false,
          requireAttachment: false,
          requireDigitalSignature: true,
          checklist: [
            {
              id: 'qchk3',
              title: 'ختم العرض إلكترونياً بختم الإدارة المالية',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'qact2',
              type: 'whatsapp_email',
              label: 'إرسال PDF عرض السعر المعتمد للعميل',
              targetDetail: 'بريد + واتساب',
              systemTag: 'Auto Send',
              enabled: true,
            },
          ],
        },
        {
          id: 'tr_qt_client_accept',
          name: 'تعميد العميل وتحويل لأمر بيع',
          englishName: 'CLIENT ACCEPTED',
          fromStageId: 'qt_sent_client',
          toStageId: 'qt_accepted',
          tone: 'won',
          slaDurationLabel: 'فوري',
          enabled: true,
          roles: [
            'مندوب مبيعات أول (Senior AE)',
            'مدير المبيعات (Sales Director)',
            'المدير المالي (CFO)',
          ],
          beforeConditions: [],
          mandatoryFields: [
            {
              id: 'qmf3',
              fieldName: 'تعميد العميل أو أمر الشراء الموقع',
              fieldType: 'مرفق PDF',
              required: true,
            },
          ],
          requireNotes: true,
          requireAttachment: true,
          requireDigitalSignature: false,
          checklist: [
            {
              id: 'qchk4',
              title: 'إنشاء أمر بيع تلقائي في قسم المبيعات',
              required: true,
            },
          ],
          afterActions: [
            {
              id: 'qact3',
              type: 'webhook',
              label: 'توليد أمر بيع تلقائي وربطه بالصفقة',
              targetDetail: 'وحدة أوامر البيع',
              systemTag: 'Sales Order Sync',
              enabled: true,
            },
          ],
        },
      ],
    },
  ];
}

/**
 * Ensures any blueprint loaded from storage has valid stages on the canvas and valid coordinates.
 */
export function normalizeBlueprintDefinition(
  bp: BlueprintDefinition,
  orgId: string
): BlueprintDefinition {
  const seeds = createSeedBlueprints(orgId);
  const matchingSeed =
    seeds.find((s) => s.id === bp.id || s.module === bp.module) ?? seeds[0];

  const rawStages =
    Array.isArray(bp.stages) && bp.stages.length > 0
      ? bp.stages
      : matchingSeed.stages;

  const hasCanvasStage = rawStages.some((s) => s.onCanvas);
  const normalizedStages = rawStages.map((s, idx) => ({
    ...s,
    onCanvas: hasCanvasStage ? Boolean(s.onCanvas) : idx < 5,
    x: Number.isFinite(s.x) ? s.x : 50 + (idx % 3) * 280,
    y: Number.isFinite(s.y) ? s.y : 100 + Math.floor(idx / 3) * 175,
  }));

  const normalizedTransitions =
    Array.isArray(bp.transitions) && bp.transitions.length > 0
      ? bp.transitions
      : matchingSeed.transitions;

  return {
    ...bp,
    orgId: bp.orgId || orgId,
    stages: normalizedStages,
    transitions: normalizedTransitions,
  };
}

export function getOrgBlueprintsList(orgId: string): BlueprintDefinition[] {
  const key = `riwaq_zoho_blueprints_v2_${orgId}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((b: BlueprintDefinition) =>
          normalizeBlueprintDefinition(b, orgId)
        );
      }
    }
  } catch {
    // ignore storage errors
  }
  return createSeedBlueprints(orgId);
}

export function notifyBlueprintsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('riwaq-blueprints-updated'));
  }
}

/**
 * Returns the active Lead Blueprint for the organization if one is enabled (`active === true`).
 * Returns `null` when all Lead Blueprints are disabled (`active === false`).
 */
export function getActiveLeadBlueprintForOrg(
  orgId: string,
  _contextBlueprints?: Blueprint[]
): BlueprintDefinition | null {
  const list = getOrgBlueprintsList(orgId);
  const activeLeadBp = list.find(
    (b) =>
      b.active &&
      (b.module.includes('العملاء') || b.module.toLowerCase().includes('lead'))
  );
  return activeLeadBp ?? null;
}

/**
 * Maps a Lead record to its current stage node inside the active Lead Blueprint.
 */
export function resolveCurrentBlueprintStageForLead(
  lead: Lead,
  bp: BlueprintDefinition
): BlueprintStageNode {
  const canvasStages = bp.stages.filter((s) => s.onCanvas);
  const pool = canvasStages.length > 0 ? canvasStages : bp.stages;

  const customStageId = lead.customValues?.blueprintStageId;
  if (typeof customStageId === 'string' && customStageId) {
    const byId = pool.find((s) => s.id === customStageId);
    if (byId) return byId;
  }

  const customStageTitle = lead.customValues?.blueprintStageTitle;
  if (typeof customStageTitle === 'string' && customStageTitle) {
    const byCustomTitle = pool.find((s) => s.title === customStageTitle);
    if (byCustomTitle) return byCustomTitle;
  }

  const byExactTitle = pool.find((s) => s.title === lead.status);
  if (byExactTitle) return byExactTitle;

  if (lead.converted) {
    const wonStage = pool.find(
      (s) =>
        s.id === 'ld_converted' ||
        s.category === 'won' ||
        s.title.includes('التحويل')
    );
    if (wonStage) return wonStage;
  }

  if (lead.status === 'جديد') {
    const matched = pool.find(
      (s) => s.id === 'ld_new' || s.title.includes('جديد')
    );
    if (matched) return matched;
  }

  if (lead.status === 'تم التواصل') {
    const matched = pool.find(
      (s) => s.id === 'ld_contacted' || s.title.includes('التواصل')
    );
    if (matched) return matched;
  }

  if (lead.status === 'مؤهل للتحويل') {
    const matched = pool.find(
      (s) =>
        s.id === 'ld_qualified' ||
        s.title.includes('مؤهل مبيعياً') ||
        (s.title.includes('مؤهل') && !s.title.includes('غير'))
    );
    if (matched) return matched;
  }

  if (lead.status === 'غير مهتم') {
    const matched = pool.find(
      (s) =>
        s.id === 'ld_disqualified' ||
        s.category === 'lost' ||
        s.title.includes('غير مؤهل') ||
        s.title.includes('مستبعد')
    );
    if (matched) return matched;
  }

  return pool[0];
}

/**
 * Maps a BlueprintStageNode back to a LeadStatus value and customValues metadata.
 */
export function mapBlueprintStageToLeadPatch(
  lead: Lead,
  stage: BlueprintStageNode
): Partial<Lead> {
  let status: LeadStatus = lead.status;

  if (
    stage.id === 'ld_new' ||
    stage.title === 'جديد' ||
    stage.title.includes('جديد')
  ) {
    status = 'جديد';
  } else if (
    stage.id === 'ld_contacted' ||
    stage.title === 'تم التواصل' ||
    stage.title.includes('التواصل')
  ) {
    status = 'تم التواصل';
  } else if (
    stage.id === 'ld_disqualified' ||
    stage.category === 'lost' ||
    stage.title === 'غير مهتم' ||
    stage.title.includes('غير مؤهل') ||
    stage.title.includes('مستبعد')
  ) {
    status = 'غير مهتم';
  } else if (
    stage.id === 'ld_qualified' ||
    stage.id === 'ld_converted' ||
    stage.category === 'won' ||
    stage.title === 'مؤهل للتحويل' ||
    stage.title.includes('مؤهل') ||
    stage.title.includes('التحويل')
  ) {
    status = 'مؤهل للتحويل';
  }

  return {
    status,
    customValues: {
      ...(lead.customValues ?? {}),
      blueprintStageId: stage.id,
      blueprintStageTitle: stage.title,
    },
  };
}

export interface BlueprintTransitionValidationResult {
  allowed: boolean;
  transition: BlueprintTransitionConfig | null;
  reason?: string;
  failedConditions: string[];
  requiresDuringGate: boolean;
}

/**
 * Validates whether a lead is allowed to transition from `fromStage` to `toStage`
 * under the active Lead Blueprint's transitions, roles, and pre-conditions.
 */
export function validateLeadBlueprintTransition(params: {
  lead: Lead;
  blueprint: BlueprintDefinition;
  fromStage: BlueprintStageNode;
  toStage: BlueprintStageNode;
  currentUserRoleLabel?: string;
}): BlueprintTransitionValidationResult {
  const { lead, blueprint, fromStage, toStage, currentUserRoleLabel } = params;

  if (fromStage.id === toStage.id) {
    return {
      allowed: true,
      transition: null,
      failedConditions: [],
      requiresDuringGate: false,
    };
  }

  // 1. Check if an enabled transition edge exists from fromStage to toStage
  const matchingTransition = blueprint.transitions.find(
    (t) =>
      t.enabled &&
      t.fromStageId === fromStage.id &&
      t.toStageId === toStage.id
  );

  if (!matchingTransition) {
    const outgoingNames = blueprint.transitions
      .filter((t) => t.enabled && t.fromStageId === fromStage.id)
      .map((t) => {
        const target = blueprint.stages.find((s) => s.id === t.toStageId);
        return target ? `"${target.title}" (عبر: ${t.name})` : t.name;
      });

    const allowedHint =
      outgoingNames.length > 0
        ? `المسارات المسموحة حالياً من "${fromStage.title}": ${outgoingNames.join('، ')}.`
        : `لا توجد انتقالات خارجة مفعّلة من مرحلة "${fromStage.title}".`;

    return {
      allowed: false,
      transition: null,
      reason: `تم منع الانتقال غير المصرح به: لا يسمح البلوبرينت النشط (${blueprint.name}) بالقفز المباشر من "${fromStage.title}" إلى "${toStage.title}". ${allowedHint}`,
      failedConditions: [
        `مسار غير مصرح: لا يوجد انتقال مفعّل من "${fromStage.title}" إلى "${toStage.title}"`,
      ],
      requiresDuringGate: false,
    };
  }

  // 2. Check Role Authorization (if roles are restricted and currentUserRoleLabel is provided)
  if (
    matchingTransition.roles.length > 0 &&
    currentUserRoleLabel &&
    !matchingTransition.roles.some(
      (r) =>
        r.includes(currentUserRoleLabel) ||
        currentUserRoleLabel.includes(r.split('(')[0].trim())
    )
  ) {
    return {
      allowed: false,
      transition: matchingTransition,
      reason: `تم منع الانتقال غير المصرح به: دورك الحالي (${currentUserRoleLabel}) غير مدرج ضمن الأدوار المصرح لها بتنفيذ انتقال "${matchingTransition.name}". الأدوار المصرحة: ${matchingTransition.roles.join('، ')}.`,
      failedConditions: [
        `صلاحية الدور مطلوبة: ${matchingTransition.roles.join(' أو ')}`,
      ],
      requiresDuringGate: false,
    };
  }

  // 3. Check Before Pre-Conditions
  const failedConditions: string[] = [];
  for (const cond of matchingTransition.beforeConditions) {
    if (!cond.enabled) continue;
    const field = cond.fieldLabel.trim();

    if (field.includes('الجوال') || field.includes('البريد')) {
      const hasContact = Boolean(lead.phone?.trim() || lead.email?.trim());
      if (!hasContact) {
        failedConditions.push(
          `شرط مسبق غير مستوفى: ${cond.fieldLabel} (${cond.operatorLabel} — ${cond.valueLabel})`
        );
      }
    } else if (field.includes('الشركة')) {
      if (!lead.company?.trim()) {
        failedConditions.push(
          `شرط مسبق غير مستوفى: ${cond.fieldLabel} (${cond.operatorLabel})`
        );
      }
    } else if (field.includes('الميزانية') || field.includes('القيمة')) {
      if ((lead.estimatedValue ?? 0) <= 0 && (lead.approvedBudget ?? 0) <= 0) {
        failedConditions.push(
          `شرط مسبق غير مستوفى: ${cond.fieldLabel} (${cond.operatorLabel} ${cond.valueLabel})`
        );
      }
    }
  }

  if (failedConditions.length > 0) {
    return {
      allowed: false,
      transition: matchingTransition,
      reason: `تم منع الانتقال بموجب شروط البلوبرينت المسبقة (Before): ${failedConditions.join(' • ')}`,
      failedConditions,
      requiresDuringGate: false,
    };
  }

  // 4. Determine if During Gate Modal is needed
  const requiresDuringGate =
    matchingTransition.mandatoryFields.some((f) => f.required) ||
    matchingTransition.requireNotes ||
    matchingTransition.requireAttachment ||
    matchingTransition.requireDigitalSignature ||
    matchingTransition.checklist.some((c) => c.required);

  return {
    allowed: true,
    transition: matchingTransition,
    failedConditions: [],
    requiresDuringGate,
  };
}
