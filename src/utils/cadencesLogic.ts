import type {
  Cadence,
  CadenceEnrollment,
  CadenceExitRules,
  CadenceStep,
  CadenceStepChannel,
  CadenceStepCondition,
  CadenceTargetModule,
  Contact,
  Deal,
  Lead,
} from '../types/crm';

export interface CadenceMetrics {
  enrolledCount: number;
  activeCount: number;
  repliedCount: number;
  completedCount: number;
  exitedCount: number;
  pausedCount: number;
  replyRatePct: number;
}

export interface CadenceTemplatePreset {
  id: string;
  name: string;
  channel: 'whatsapp' | 'email';
  category: string;
  body: string;
}

export const CADENCE_TEMPLATE_PRESETS: CadenceTemplatePreset[] = [
  {
    id: 'tpl_wa_welcome_meta',
    name: 'قالب ترحيب عملاء إعلانات ميتا',
    channel: 'whatsapp',
    category: 'ترحيب فوري',
    body: 'أهلاً بك {{الاسم}}، شكراً لتسجيلك عبر إعلاننا في رواق CRM. فريق الحلول جاهز لمساعدتك — ما الوقت الأنسب لمكالمة سريعة مدتها 10 دقائق؟',
  },
  {
    id: 'tpl_wa_demo_offer',
    name: 'قالب عرض تجريبي مباشر (Demo)',
    channel: 'whatsapp',
    category: 'عرض تجريبي',
    body: 'مرحباً {{الاسم}}، نود دعوتك لجلسة عرض حي (Demo) مخصصة لاحتياج شركتك مع ربط واتساب الأعمال والتقارير الفورية. هل يناسبك غداً؟',
  },
  {
    id: 'tpl_email_demo_followup',
    name: 'بريد متابعة وعرض تجريبي مخصص',
    channel: 'email',
    category: 'متابعة بريدية',
    body: 'تحية طيبة {{الاسم}}، نرفق لكم ملف التعريف التنفيذي وتفاصيل الباقة المؤسسية مع رابط حجز العرض الحي لنظام المبيعات الموحد.',
  },
  {
    id: 'tpl_wa_deal_revive',
    name: 'قالب تنشيط صفقة متوقفة',
    channel: 'whatsapp',
    category: 'تنشيط الصفقات',
    body: 'أهلاً {{الاسم}}، نتابع معكم عرض السعر المرسل مؤخراً. هل هناك أي تعديلات مطلوبة على الباقة أو شروط التنفيذ لاعتمادها هذا الأسبوع؟',
  },
  {
    id: 'tpl_wa_onboarding',
    name: 'قالب ترحيب وتفعيل العميل الجديد',
    channel: 'whatsapp',
    category: 'ترحيب العملاء',
    body: 'مبارك انضمامكم لعائلة رواق CRM {{الاسم}}! تم تعيين مدير حساب مخصص لكم لبدء جلسة الإعداد والتدريب.',
  },
];

export const CADENCE_CHANNEL_LABELS: Record<CadenceStepChannel, string> = {
  whatsapp: 'رسالة واتساب (Template)',
  call_task: 'مهمة اتصال للمسؤول',
  email: 'بريد إلكتروني متابعة',
  status_alert: 'تنبيه وتحديث الحالة',
};

export const CADENCE_MODULE_LABELS: Record<CadenceTargetModule, string> = {
  leads: 'العملاء المحتملون (Leads)',
  contacts: 'جهات الاتصال (Contacts)',
  deals: 'الصفقات (Deals)',
};

export function formatStepTimingLabel(
  dayOffset: number,
  delayHours: number,
  condition: CadenceStepCondition
): string {
  if (dayOffset === 0 && delayHours === 0) {
    return 'فوري — اليوم 0';
  }
  const prefix = condition === 'if_no_reply' ? 'إذا لم يرد بعد ' : '';
  if (delayHours > 0 && delayHours < 48 && dayOffset <= 1) {
    return `${prefix}${delayHours} ساعة`;
  }
  if (dayOffset === 1) {
    return condition === 'if_no_reply' ? 'إذا لم يرد بعد 24 ساعة' : 'اليوم 1';
  }
  if (dayOffset === 2) {
    return condition === 'if_no_reply' ? 'إذا لم يرد بعد يومين' : 'اليوم 2';
  }
  if (dayOffset >= 3 && dayOffset <= 10) {
    return condition === 'if_no_reply'
      ? `إذا لم يرد بعد ${dayOffset} أيام`
      : `اليوم ${dayOffset}`;
  }
  return condition === 'if_no_reply'
    ? `إذا لم يرد بعد ${dayOffset} يوماً`
    : `اليوم ${dayOffset}`;
}

export function buildSeedCadences(ownerId: string, orgId: string): Cadence[] {
  const now = '2026-11-18T09:00:00.000Z';
  return [
    {
      id: `${orgId}_cad_meta_14d`,
      ownerId,
      org_id: orgId,
      name: 'متابعة عملاء إعلانات ميتا - 14 يوماً',
      description:
        'تسلسل متابعة متعدد القنوات مخصص لعملاء نماذج ميتا وإنستغرام لتسريع الاستجابة الأولى وتحويل العميل إلى عرض تجريبي.',
      targetModule: 'leads',
      status: 'active',
      triggerRule: {
        mode: 'auto_and_manual',
        targetModule: 'leads',
        field: 'status',
        operator: 'equals',
        value: 'جديد',
        label: 'Lead Stage == جديد',
      },
      steps: [
        {
          id: 'step_meta_1',
          order: 1,
          dayOffset: 0,
          delayHours: 0,
          timingLabel: 'فوري — اليوم 0',
          condition: 'immediate',
          channel: 'whatsapp',
          title: 'إرسال رسالة واتساب ترحيبية',
          description: 'تأكيد استلام الطلب فور دخول العميل من إعلان ميتا بقالب معتمد.',
          templateId: 'tpl_wa_welcome_meta',
          templateName: 'قالب ترحيب عملاء إعلانات ميتا',
          messagePreview:
            'أهلاً بك {{الاسم}}، شكراً لتسجيلك عبر إعلاننا في رواق CRM. ما الوقت الأنسب لمكالمة سريعة مدتها 10 دقائق؟',
        },
        {
          id: 'step_meta_2',
          order: 2,
          dayOffset: 1,
          delayHours: 24,
          timingLabel: 'إذا لم يرد بعد 24 ساعة',
          condition: 'if_no_reply',
          channel: 'call_task',
          title: 'إنشاء مهمة اتصال للمسؤول',
          description: 'جدولة مكالمة هاتفية أولوية عالية لمالك السجل لتأهيل الاحتياج.',
          taskTitle: 'مكالمة متابعة أولى',
        },
        {
          id: 'step_meta_3',
          order: 3,
          dayOffset: 3,
          delayHours: 72,
          timingLabel: 'إذا لم يرد بعد 3 أيام',
          condition: 'if_no_reply',
          channel: 'email',
          title: 'إرسال بريد متابعة أو رسالة واتساب بقالب عرض تجريبي',
          description: 'مشاركة عرض تجريبي مخصص ودراسة حالة مماثلة لقطاع العميل.',
          templateId: 'tpl_wa_demo_offer',
          templateName: 'قالب عرض تجريبي مباشر (Demo)',
          messagePreview:
            'مرحباً {{الاسم}}، نود دعوتك لجلسة عرض حي (Demo) مخصصة لاحتياج شركتك مع ربط واتساب الأعمال.',
        },
        {
          id: 'step_meta_4',
          order: 4,
          dayOffset: 7,
          delayHours: 168,
          timingLabel: 'اليوم 7',
          condition: 'if_no_reply',
          channel: 'status_alert',
          title: 'تنبيه أخير قبل نقل الحالة إلى "متابعة لاحقاً"',
          description:
            'إرسال تذكير نهائي للمسؤول وتجهيز نقل العميل تلقائياً لقائمة المتابعة المؤجلة عند عدم التفاعل.',
          targetStatusOnTrigger: 'متابعة لاحقاً',
        },
      ],
      exitRules: {
        exitOnWhatsappOrInstagramReply: true,
        exitOnStageQualifiedOrClosed: true,
        exitOnOptOut: true,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `${orgId}_cad_stalled_deals`,
      ownerId,
      org_id: orgId,
      name: 'تنشيط الصفقات المتوقفة',
      description:
        'إعادة تنشيط الصفقات والعملاء في مرحلة عرض السعر والتفاوض دون رد لأكثر من 5 أيام.',
      targetModule: 'deals',
      status: 'active',
      triggerRule: {
        mode: 'auto_and_manual',
        targetModule: 'deals',
        field: 'stage',
        operator: 'equals',
        value: 'عرض سعر',
        label: 'Deal Stage == عرض سعر',
      },
      steps: [
        {
          id: 'step_deal_1',
          order: 1,
          dayOffset: 0,
          delayHours: 0,
          timingLabel: 'فوري — اليوم 0',
          condition: 'immediate',
          channel: 'whatsapp',
          title: 'رسالة واتساب لمراجعة العرض المالي',
          description: 'التحقق من وصول عرض السعر ومعرفة إن كانت هناك استفسارات فنية أو مالية.',
          templateId: 'tpl_wa_deal_revive',
          templateName: 'قالب تنشيط صفقة متوقفة',
          messagePreview:
            'أهلاً {{الاسم}}، نتابع معكم عرض السعر المرسل مؤخراً. هل هناك أي تعديلات مطلوبة لاعتمادها هذا الأسبوع؟',
        },
        {
          id: 'step_deal_2',
          order: 2,
          dayOffset: 2,
          delayHours: 48,
          timingLabel: 'إذا لم يرد بعد يومين',
          condition: 'if_no_reply',
          channel: 'call_task',
          title: 'مكالمة متابعة صانع القرار',
          description: 'اتصال مباشر من مدير الحساب لمعالجة الاعتراضات وتثبيت تاريخ الإغلاق.',
          taskTitle: 'مكالمة تنشيط عرض السعر',
        },
        {
          id: 'step_deal_3',
          order: 3,
          dayOffset: 5,
          delayHours: 120,
          timingLabel: 'اليوم 5',
          condition: 'if_no_reply',
          channel: 'email',
          title: 'إرسال ملخص القيمة المضافة والخصم المؤقت',
          description: 'بريد تنفيذي يوضح العائد الاستثماري وخيارات الدفع المرنة.',
          templateId: 'tpl_email_demo_followup',
          templateName: 'بريد متابعة وعرض تجريبي مخصص',
        },
      ],
      exitRules: {
        exitOnWhatsappOrInstagramReply: true,
        exitOnStageQualifiedOrClosed: true,
        exitOnOptOut: true,
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `${orgId}_cad_welcome_new`,
      ownerId,
      org_id: orgId,
      name: 'ترحيب العملاء الجدد',
      description:
        'برنامج ترحيب وإعداد منظم لجهات الاتصال الجديدة لضمان التفعيل السريع ورفع رضا العميل.',
      targetModule: 'contacts',
      status: 'paused',
      triggerRule: {
        mode: 'manual_only',
        targetModule: 'contacts',
        field: 'contactStatus',
        operator: 'equals',
        value: 'عميل نشط',
        label: 'إدراج يدوي — جهات الاتصال النشطة',
      },
      steps: [
        {
          id: 'step_wel_1',
          order: 1,
          dayOffset: 0,
          delayHours: 0,
          timingLabel: 'فوري — اليوم 0',
          condition: 'immediate',
          channel: 'whatsapp',
          title: 'رسالة ترحيب وتعريف بمدير الحساب',
          description: 'إرسال بيانات التواصل المباشر ورابط حجز جلسة الإعداد الأولى.',
          templateId: 'tpl_wa_onboarding',
          templateName: 'قالب ترحيب وتفعيل العميل الجديد',
          messagePreview:
            'مبارك انضمامكم لعائلة رواق CRM {{الاسم}}! تم تعيين مدير حساب مخصص لكم لبدء جلسة الإعداد.',
        },
        {
          id: 'step_wel_2',
          order: 2,
          dayOffset: 3,
          delayHours: 72,
          timingLabel: 'اليوم 3',
          condition: 'always',
          channel: 'call_task',
          title: 'مكالمة مراجعة التفعيل والتدريب',
          description: 'التأكد من جاهزية فريق العميل وربط القنوات بنجاح.',
          taskTitle: 'مكالمة متابعة تفعيل الحساب',
        },
      ],
      exitRules: {
        exitOnWhatsappOrInstagramReply: false,
        exitOnStageQualifiedOrClosed: true,
        exitOnOptOut: true,
      },
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function buildSeedCadenceEnrollments(
  ownerId: string,
  orgId: string,
  leads: Lead[],
  contacts: Contact[],
  deals: Deal[]
): CadenceEnrollment[] {
  const enrollments: CadenceEnrollment[] = [];
  const metaCadenceId = `${orgId}_cad_meta_14d`;
  const dealCadenceId = `${orgId}_cad_stalled_deals`;
  const welcomeCadenceId = `${orgId}_cad_welcome_new`;

  const scopedLeads = leads.filter((l) => !l.org_id || l.org_id === orgId);
  const scopedContacts = contacts.filter((c) => !c.org_id || c.org_id === orgId);
  const scopedDeals = deals.filter((d) => !d.org_id || d.org_id === orgId);

  const activeStageLeads = scopedLeads.filter(
    (l) => l.status === 'جديد' || l.status === 'تم التواصل'
  );
  const qualifiedLeads = scopedLeads.filter((l) => l.status === 'مؤهل للتحويل');

  const selectedMetaLeads: Array<{
    lead: Lead;
    mode: 'active' | 'replied' | 'exited';
    stepOrder: number;
  }> = [];

  if (activeStageLeads[0]) {
    selectedMetaLeads.push({ lead: activeStageLeads[0], mode: 'active', stepOrder: 1 });
  }
  if (activeStageLeads[1]) {
    selectedMetaLeads.push({ lead: activeStageLeads[1], mode: 'replied', stepOrder: 2 });
  }
  if (activeStageLeads[2]) {
    selectedMetaLeads.push({ lead: activeStageLeads[2], mode: 'active', stepOrder: 2 });
  }
  if (qualifiedLeads[0]) {
    selectedMetaLeads.push({ lead: qualifiedLeads[0], mode: 'exited', stepOrder: 2 });
  }

  // Fallback if org has fewer leads than expected
  if (selectedMetaLeads.length === 0) {
    scopedLeads.slice(0, 4).forEach((lead, idx) => {
      selectedMetaLeads.push({
        lead,
        mode: idx === 1 ? 'replied' : 'active',
        stepOrder: idx === 0 ? 1 : 2,
      });
    });
  }

  selectedMetaLeads.forEach(({ lead, mode, stepOrder }) => {
    const isReplied = mode === 'replied';
    const isExited = mode === 'exited';
    enrollments.push({
      id: `${orgId}_enr_lead_${lead.id}`,
      ownerId,
      org_id: orgId,
      cadence_id: metaCadenceId,
      entity_type: 'leads',
      entity_id: lead.id,
      entity_name: lead.fullName,
      entity_unique_id: lead.unique_id,
      entity_phone: lead.phone,
      entity_email: lead.email,
      status: isReplied ? 'replied' : isExited ? 'exited' : 'active',
      current_step_order: stepOrder,
      enrolled_at: '2026-11-16T10:15:00.000Z',
      last_step_at: '2026-11-17T10:15:00.000Z',
      next_step_due_at: isReplied || isExited ? undefined : '2026-11-19T10:15:00.000Z',
      replied: isReplied,
      replied_channel: isReplied ? 'whatsapp' : undefined,
      exit_reason: isReplied
        ? 'رد العميل على واتساب/إنستغرام'
        : isExited
          ? 'تغيير المرحلة إلى مؤهل/مغلق'
          : undefined,
      exited_at: isReplied || isExited ? '2026-11-17T14:20:00.000Z' : undefined,
      enrolled_by: 'قاعدة الإدراج التلقائي',
    });
  });

  scopedDeals.slice(0, 3).forEach((deal, idx) => {
    const isReplied = idx === 0;
    enrollments.push({
      id: `${orgId}_enr_deal_${deal.id}`,
      ownerId,
      org_id: orgId,
      cadence_id: dealCadenceId,
      entity_type: 'deals',
      entity_id: deal.id,
      entity_name: deal.title,
      entity_unique_id: deal.leadUniqueId,
      status: isReplied ? 'replied' : 'active',
      current_step_order: isReplied ? 1 : 2,
      enrolled_at: '2026-11-15T12:00:00.000Z',
      last_step_at: '2026-11-17T09:00:00.000Z',
      next_step_due_at: isReplied ? undefined : '2026-11-20T09:00:00.000Z',
      replied: isReplied,
      replied_channel: isReplied ? 'whatsapp' : undefined,
      exit_reason: isReplied ? 'رد العميل على واتساب/إنستغرام' : undefined,
      exited_at: isReplied ? '2026-11-16T11:30:00.000Z' : undefined,
      enrolled_by: 'سلمان عبد العزيز القحطاني',
    });
  });

  scopedContacts.slice(0, 2).forEach((contact, idx) => {
    enrollments.push({
      id: `${orgId}_enr_contact_${contact.id}`,
      ownerId,
      org_id: orgId,
      cadence_id: welcomeCadenceId,
      entity_type: 'contacts',
      entity_id: contact.id,
      entity_name: contact.fullName,
      entity_unique_id: contact.leadUniqueId,
      entity_phone: contact.phone,
      entity_email: contact.email,
      status: idx === 0 ? 'active' : 'completed',
      current_step_order: idx === 0 ? 1 : 2,
      enrolled_at: '2026-11-14T08:00:00.000Z',
      last_step_at: '2026-11-17T08:00:00.000Z',
      next_step_due_at: idx === 0 ? '2026-11-19T08:00:00.000Z' : undefined,
      replied: idx === 1,
      replied_channel: idx === 1 ? 'whatsapp' : undefined,
      enrolled_by: 'سلمان عبد العزيز القحطاني',
    });
  });

  return enrollments;
}

export function computeCadenceMetrics(
  cadenceId: string,
  enrollments: CadenceEnrollment[]
): CadenceMetrics {
  const list = enrollments.filter((e) => e.cadence_id === cadenceId);
  const enrolledCount = list.length;
  let activeCount = 0;
  let repliedCount = 0;
  let completedCount = 0;
  let exitedCount = 0;
  let pausedCount = 0;

  for (const e of list) {
    if (e.replied || e.status === 'replied') {
      repliedCount += 1;
    }
    if (e.status === 'active') activeCount += 1;
    else if (e.status === 'completed') completedCount += 1;
    else if (e.status === 'exited' || e.status === 'replied') exitedCount += 1;
    else if (e.status === 'paused') pausedCount += 1;
  }

  const replyRatePct =
    enrolledCount > 0 ? Math.round((repliedCount / enrolledCount) * 100) : 0;

  return {
    enrolledCount,
    activeCount,
    repliedCount,
    completedCount,
    exitedCount,
    pausedCount,
    replyRatePct,
  };
}

export function matchesCadenceTriggerForLead(cadence: Cadence, lead: Lead): boolean {
  if (cadence.status !== 'active') return false;
  if (cadence.triggerRule.mode !== 'auto_and_manual') return false;
  if (cadence.triggerRule.targetModule !== 'leads') return false;
  if (lead.opt_out) return false;
  if (lead.converted) return false;

  const { field, operator, value } = cadence.triggerRule;
  const targetVal = value.trim().toLowerCase();
  if (!targetVal) return false;

  let actualVal = '';
  if (field === 'status') actualVal = String(lead.status ?? '');
  else if (field === 'source') actualVal = String(lead.source ?? '');
  else if (field === 'channel') actualVal = String(lead.channel ?? '');
  else if (field === 'city') actualVal = String(lead.city ?? '');
  else actualVal = String(lead.status ?? '');

  const normActual = actualVal.trim().toLowerCase();
  if (operator === 'contains') {
    return normActual.includes(targetVal);
  }
  return normActual === targetVal;
}

export interface SmartExitEvent {
  type: 'inbound_reply' | 'stage_changed' | 'opt_out';
  channel?: 'whatsapp' | 'instagram' | 'email' | 'phone';
  newStageOrStatus?: string;
  optOut?: boolean;
}

export interface SmartExitDecision {
  shouldExit: boolean;
  nextStatus?: 'replied' | 'exited';
  replied?: boolean;
  exitReason?: string;
}

const QUALIFIED_OR_CLOSED_STAGES = new Set([
  'مؤهل للتحويل',
  'مؤهل',
  'مغلق',
  'مكتملة',
  'خسارة',
  'غير مهتم',
  'متوقف / غير نشط',
  'converted',
  'closed',
  'won',
  'lost',
]);

export function evaluateSmartExit(
  enrollment: CadenceEnrollment,
  exitRules: CadenceExitRules,
  event: SmartExitEvent
): SmartExitDecision {
  if (enrollment.status !== 'active' && enrollment.status !== 'paused') {
    return { shouldExit: false };
  }

  if (event.type === 'opt_out' || event.optOut === true) {
    if (exitRules.exitOnOptOut) {
      return {
        shouldExit: true,
        nextStatus: 'exited',
        replied: enrollment.replied,
        exitReason: 'إلغاء الاشتراك (opt_out === true)',
      };
    }
    return { shouldExit: false };
  }

  if (event.type === 'inbound_reply') {
    const isSocialMessaging =
      event.channel === 'whatsapp' || event.channel === 'instagram';
    if (exitRules.exitOnWhatsappOrInstagramReply && isSocialMessaging) {
      return {
        shouldExit: true,
        nextStatus: 'replied',
        replied: true,
        exitReason:
          event.channel === 'instagram'
            ? 'رد العميل على إنستغرام'
            : 'رد العميل على واتساب',
      };
    }
    return { shouldExit: false };
  }

  if (event.type === 'stage_changed' && event.newStageOrStatus) {
    const norm = event.newStageOrStatus.trim().toLowerCase();
    const isQualifiedOrClosed =
      QUALIFIED_OR_CLOSED_STAGES.has(event.newStageOrStatus.trim()) ||
      QUALIFIED_OR_CLOSED_STAGES.has(norm) ||
      norm.includes('مؤهل') ||
      norm.includes('مغلق');

    if (exitRules.exitOnStageQualifiedOrClosed && isQualifiedOrClosed) {
      return {
        shouldExit: true,
        nextStatus: 'exited',
        replied: enrollment.replied,
        exitReason: `تغيّر المرحلة إلى "${event.newStageOrStatus.trim()}"`,
      };
    }
  }

  return { shouldExit: false };
}

export interface EnrollableEntityInput {
  entity_type: CadenceTargetModule;
  entity_id: string;
  entity_name: string;
  entity_unique_id?: string;
  entity_phone?: string;
  entity_email?: string;
  opt_out?: boolean;
}

export function planBulkCadenceEnrollments(params: {
  ownerId: string;
  orgId: string;
  cadence: Cadence;
  entities: EnrollableEntityInput[];
  existingEnrollments: CadenceEnrollment[];
  enrolledBy: string;
  nowIso?: string;
}): {
  toCreate: CadenceEnrollment[];
  skippedAlreadyActive: number;
  skippedOptOut: number;
} {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const activeSet = new Set(
    params.existingEnrollments
      .filter(
        (e) =>
          e.org_id === params.orgId &&
          e.cadence_id === params.cadence.id &&
          (e.status === 'active' || e.status === 'paused')
      )
      .map((e) => `${e.entity_type}:${e.entity_id}`)
  );

  const toCreate: CadenceEnrollment[] = [];
  let skippedAlreadyActive = 0;
  let skippedOptOut = 0;

  const firstStep = [...params.cadence.steps].sort((a, b) => a.order - b.order)[0];
  const nextDueMs =
    new Date(nowIso).getTime() + ((firstStep?.delayHours ?? 0) * 60 * 60 * 1000);
  const nextDueIso = new Date(nextDueMs).toISOString();

  const seenInBatch = new Set<string>();

  for (const ent of params.entities) {
    const key = `${ent.entity_type}:${ent.entity_id}`;
    if (seenInBatch.has(key)) continue;
    seenInBatch.add(key);

    if (ent.opt_out && params.cadence.exitRules.exitOnOptOut) {
      skippedOptOut += 1;
      continue;
    }

    if (activeSet.has(key)) {
      skippedAlreadyActive += 1;
      continue;
    }

    toCreate.push({
      id: `enr_${params.orgId}_${params.cadence.id.slice(-8)}_${ent.entity_id}_${Date.now()}_${toCreate.length}`,
      ownerId: params.ownerId,
      org_id: params.orgId,
      cadence_id: params.cadence.id,
      entity_type: ent.entity_type,
      entity_id: ent.entity_id,
      entity_name: ent.entity_name,
      entity_unique_id: ent.entity_unique_id,
      entity_phone: ent.entity_phone,
      entity_email: ent.entity_email,
      status: 'active',
      current_step_order: firstStep?.order ?? 1,
      enrolled_at: nowIso,
      last_step_at: nowIso,
      next_step_due_at: nextDueIso,
      replied: false,
      enrolled_by: params.enrolledBy,
    });
  }

  return { toCreate, skippedAlreadyActive, skippedOptOut };
}

export function normalizeOrderedSteps(steps: CadenceStep[]): CadenceStep[] {
  return [...steps]
    .sort((a, b) => a.order - b.order)
    .map((step, index) => ({
      ...step,
      order: index + 1,
    }));
}

export function reorderCadenceStep(
  steps: CadenceStep[],
  stepId: string,
  direction: 'up' | 'down'
): CadenceStep[] {
  const ordered = normalizeOrderedSteps(steps);
  const idx = ordered.findIndex((s) => s.id === stepId);
  if (idx === -1) return ordered;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= ordered.length) return ordered;

  const copy = [...ordered];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return copy.map((s, i) => ({ ...s, order: i + 1 }));
}

export function getEntityCadenceSummary(
  entityType: CadenceTargetModule,
  entityId: string,
  enrollments: CadenceEnrollment[],
  cadences: Cadence[]
): {
  activeEnrollment: CadenceEnrollment | null;
  latestEnrollment: CadenceEnrollment | null;
  cadence: Cadence | null;
} {
  const matching = enrollments
    .filter((e) => e.entity_type === entityType && e.entity_id === entityId)
    .sort((a, b) => b.enrolled_at.localeCompare(a.enrolled_at));

  const activeEnrollment =
    matching.find((e) => e.status === 'active' || e.status === 'paused') ?? null;
  const latestEnrollment = activeEnrollment ?? matching[0] ?? null;
  const cadence = latestEnrollment
    ? cadences.find((c) => c.id === latestEnrollment.cadence_id) ?? null
    : null;

  return { activeEnrollment, latestEnrollment, cadence };
}
