import type {
  AiAgentChannel,
  AiAgentConfig,
  AiAgentTone,
  AiHandoverRules,
  AiSentiment,
} from '../types/crm';

export const AI_TONE_OPTIONS: Array<{
  id: AiAgentTone;
  label: string;
  subtitle: string;
  sampleLine: string;
}> = [
  {
    id: 'gulf_professional',
    label: 'خليجي احترافي',
    subtitle: 'ترحيب سعودي/خليجي راقٍ ومباشر مناسب للمبيعات المؤسسية',
    sampleLine: 'يا هلا ومرحباً بك أستاذنا، أبشر نفصّل لك الباقة الأنسب لفريقك ونرتب عرض حي اليوم.',
  },
  {
    id: 'formal_arabic',
    label: 'عربي رسمي',
    subtitle: 'لغة عربية فصحى مهنية مناسبة للجهات الحكومية والشركات الكبرى',
    sampleLine: 'أهلاً وسهلاً بكم، يسعدنا تزويدكم بكافة تفاصيل الباقات والعروض الفنية المعتمدة.',
  },
  {
    id: 'friendly_concise',
    label: 'ودي مختصر',
    subtitle: 'ردود سريعة ومختصرة بروح ودودة لقنوات واتساب وإنستغرام',
    sampleLine: 'أهلاً بك! باقتنا تبدأ من 1,490 ر.س شهرياً شاملة الربط مع واتساب. تحب نحجز عرض سريع؟',
  },
];

export const AI_SENTIMENT_META: Record<
  AiSentiment,
  { label: string; badgeClass: string; dotClass: string }
> = {
  hot: {
    label: 'ساخن',
    badgeClass: 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
    dotClass: 'bg-[#E11D48]',
  },
  interested: {
    label: 'مهتم',
    badgeClass: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
    dotClass: 'bg-[#059669]',
  },
  hesitant: {
    label: 'متردد',
    badgeClass: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
    dotClass: 'bg-[#D97706]',
  },
};

export interface AiChatTurn {
  direction: 'inbound' | 'outbound';
  senderName?: string;
  body: string;
  timestampLabel?: string;
}

export interface SmartHandoverDetection {
  shouldHandover: boolean;
  triggerType?: 'high_buying_intent' | 'discount_request' | 'explicit_human_request';
  reasonAr?: string;
}

export interface GeneratedSummaryPayload {
  requirements: string;
  budget_or_size: string;
  next_step: string;
  sentiment: AiSentiment;
}

export function sanitizeConversationKey(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 72);
  return cleaned || 'general_chat';
}

export function buildAiConfigDocId(orgId: string): string {
  const safeOrg = sanitizeConversationKey(orgId);
  return `${safeOrg}_ai_agent_config`.slice(0, 120);
}

export function buildAiSummaryDocId(orgId: string, conversationKey: string): string {
  const safeOrg = sanitizeConversationKey(orgId).slice(0, 40);
  const safeKey = sanitizeConversationKey(conversationKey).slice(0, 64);
  return `${safeOrg}_aisum_${safeKey}`.slice(0, 120);
}

export function buildDefaultAiAgentConfig(
  ownerId: string,
  orgId: string,
  orgName = 'مؤسسة رواق الرئيسية'
): AiAgentConfig {
  const now = new Date().toISOString();
  return {
    id: buildAiConfigDocId(orgId),
    ownerId,
    org_id: orgId,
    autoResponderEnabled: true,
    autoResponderScope: 'after_hours',
    enabledChannels: {
      whatsapp: true,
      instagram: true,
      messenger: true,
    },
    tone: 'gulf_professional',
    companyDescription: `${orgName} تقدم منصة CRM عربية سحابية متكاملة لإدارة المبيعات، ربط واتساب الأعمال الرسمي (WhatsApp Cloud API)، تتبع إعلانات ميتا وCAPI، وإصدار عروض الأسعار والفواتير المتوافقة مع هيئة الزكاة والضريبة والجمارك (ZATCA المرحلة الثانية).`,
    products: [
      {
        id: 'prod_growth',
        name: 'باقة النمو (Growth CRM)',
        priceLabel: '1,490 ر.س / شهرياً',
        summary: 'حتى 10 مستخدمين، ربط واتساب وإنستغرام، إدارة العملاء المحتملين والصفقات والتقارير.',
      },
      {
        id: 'prod_enterprise',
        name: 'باقة المؤسسات (Enterprise Suite)',
        priceLabel: '3,900 ر.س / شهرياً',
        summary: 'حتى 50 مستخدماً، بلوبرينت المراحل، قواعد الورك فلو، تسلسلات المتابعة، وربط Meta CAPI والفوترة ZATCA Phase 2.',
      },
      {
        id: 'prod_onboarding',
        name: 'خدمة التأسيس والترحيل السحابي',
        priceLabel: '4,500 ر.س (مرة واحدة)',
        summary: 'ترحيل بيانات العملاء، تفعيل رقم واتساب الأعمال، وتدريب فريق المبيعات خلال 5 أيام عمل.',
      },
    ],
    pricingFaq: [
      {
        id: 'faq_trial',
        question: 'هل يتوفر عرض تجريبي أو فترة تجربة؟',
        answer: 'نعم، نوفر جلسة عرض حي (Demo) مجانية لمدة 20 دقيقة مع تفعيل بيئة تجريبية كاملة لمدة 14 يوماً بدون التزام.',
      },
      {
        id: 'faq_discount',
        question: 'هل يوجد خصم عند الدفع السنوي؟',
        answer: 'نعم، الاشتراك السنوي يشمل خصماً مباشراً بنسبة 15% مع التأسيس المجاني لباقة المؤسسات، ويمكن لمستشار المبيعات إعداد عرض سعر مخصص للشركات التي تتجاوز 25 مستخدماً.',
      },
      {
        id: 'faq_zatca',
        question: 'هل النظام متوافق مع الفوترة الإلكترونية السعودية ZATCA؟',
        answer: 'نعم، يدعم النظام إصدار عروض الأسعار والفواتير بضريبة 15% ورمز QR المشفّر المتوافق مع متطلبات ZATCA المرحلة الثانية.',
      },
    ],
    handoverRules: {
      onHighBuyingIntent: true,
      onDiscountRequest: true,
      onExplicitHumanRequest: true,
      assignViaRoundRobin: true,
    },
    conversationModes: {},
    createdAt: now,
    updatedAt: now,
  };
}

export function detectSmartHandover(
  customerMessage: string,
  rules: AiHandoverRules
): SmartHandoverDetection {
  const normalized = customerMessage.trim().toLowerCase();
  if (!normalized) return { shouldHandover: false };

  const explicitHumanPatterns = [
    /موظف/,
    /مندوب/,
    /شخص\s*حقيقي/,
    /بشري/,
    /إنسان/,
    /انسان/,
    /أكلم\s*(أحد|احد|موظف|شخص|مدير)/,
    /اكلم\s*(أحد|احد|موظف|شخص|مدير)/,
    /حولني/,
    /حوّلني/,
    /تواصل\s*مباشر/,
    /اتصلوا\s*بي/,
    /كلموني/,
    /\b(human|agent|representative|call me|real person)\b/,
  ];

  if (rules.onExplicitHumanRequest && explicitHumanPatterns.some((re) => re.test(normalized))) {
    return {
      shouldHandover: true,
      triggerType: 'explicit_human_request',
      reasonAr: 'طلب العميل التحدث مباشرةً مع مندوب مبيعات بشري',
    };
  }

  const discountPatterns = [
    /خصم/,
    /تخفيض/,
    /مراعاة/,
    /عرض\s*خاص/,
    /السعر\s*(غالي|مرتفع|عالي)/,
    /تقدرون\s*تراعونا/,
    /كم\s*آخر/,
    /نزلوا\s*السعر/,
    /\b(discount|cheaper|lower price|special offer|negotiate)\b/,
  ];

  if (rules.onDiscountRequest && discountPatterns.some((re) => re.test(normalized))) {
    return {
      shouldHandover: true,
      triggerType: 'discount_request',
      reasonAr: 'طلب خصم أو تفاوض تجاري على السعر',
    };
  }

  const highIntentPatterns = [
    /أبغى\s*(أشترك|اشترك|أفعل|افعل|أشتري|اشتري)/,
    /ابغى\s*(اشترك|أشترك|افعل|أفعل|اشتري)/,
    /نرغب\s*(بالاشتراك|في\s*الاشتراك|بعرض\s*سعر|في\s*عرض\s*سعر|بالتعاقد)/,
    /جاهز(ين)?\s*(للتوقيع|للدفع|للبدء|للتفعيل)/,
    /أرسل(وا)?\s*(لنا\s*)?(عرض\s*سعر|الفاتورة|العقد)/,
    /ارسل(وا)?\s*(لنا\s*)?(عرض\s*سعر|الفاتورة|العقد)/,
    /عرض\s*سعر\s*(رسمي|معتمد|فوري)/,
    /حجز\s*(ديمو|عرض|اجتماع)/,
    /نعتمد\s*(العرض|الباقة)/,
    /بدنا\s*نشترك/,
    /\b(sign up|subscribe|ready to buy|send quote|official quote|book demo)\b/,
  ];

  if (rules.onHighBuyingIntent && highIntentPatterns.some((re) => re.test(normalized))) {
    return {
      shouldHandover: true,
      triggerType: 'high_buying_intent',
      reasonAr: 'رصد نية شراء عالية وطلب اشتراك أو عرض سعر رسمي',
    };
  }

  return { shouldHandover: false };
}

export function pickRoundRobinSalesRep(
  reps: string[],
  currentIndex: number
): { repName: string; nextIndex: number } {
  const validReps = reps.filter((r) => r.trim().length > 0);
  if (validReps.length === 0) {
    return { repName: 'سلمان عبد العزيز القحطاني', nextIndex: 0 };
  }
  const safeIndex = Math.abs(Math.floor(currentIndex)) % validReps.length;
  return {
    repName: validReps[safeIndex],
    nextIndex: (safeIndex + 1) % validReps.length,
  };
}

function getToneGreeting(tone: AiAgentTone, customerName?: string): string {
  const firstName = customerName?.trim().split(/\s+/)[0] || '';
  if (tone === 'gulf_professional') {
    return firstName ? `يا هلا ومرحباً أستاذ ${firstName}،` : 'يا هلا ومرحباً بك،';
  }
  if (tone === 'formal_arabic') {
    return firstName ? `أهلاً وسهلاً أستاذ ${firstName}،` : 'أهلاً وسهلاً بكم،';
  }
  return firstName ? `أهلاً ${firstName}!` : 'أهلاً بك!';
}

export function buildLocalKbDraftReply(params: {
  customerName?: string;
  lastCustomerMessage: string;
  config: AiAgentConfig;
  channel?: AiAgentChannel | string;
  assignedRepName?: string;
}): { reply: string; handover: SmartHandoverDetection } {
  const { customerName, lastCustomerMessage, config, assignedRepName } = params;
  const text = lastCustomerMessage.trim();
  const normalized = text.toLowerCase();
  const greeting = getToneGreeting(config.tone, customerName);
  const handover = detectSmartHandover(text, config.handoverRules);

  // Check matching FAQ first
  const matchedFaq = config.pricingFaq.find((faq) => {
    const qTokens = faq.question
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return qTokens.some((tok) => normalized.includes(tok));
  });

  // Check matching product
  const matchedProduct = config.products.find((prod) => {
    const pTokens = `${prod.name} ${prod.summary}`
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return pTokens.some((tok) => normalized.includes(tok));
  });

  const mentionsPrice = /سعر|اسعار|أسعار|باقة|باقات|تكلفة|اشتراك|ريال|ر\.س|price|cost|plan/.test(
    normalized
  );
  const mentionsDemo = /ديمو|عرض\s*حي|تجربة|تجريبي|اجتماع|demo|trial/.test(normalized);

  const bodyParts: string[] = [greeting];

  if (handover.shouldHandover) {
    const repLabel = assignedRepName || 'مستشار المبيعات المختص';
    if (handover.triggerType === 'discount_request') {
      const discountFaq = config.pricingFaq.find((f) => /خصم|سنوي/.test(f.question + f.answer));
      if (discountFaq) {
        bodyParts.push(discountFaq.answer);
      }
      bodyParts.push(
        config.tone === 'gulf_professional'
          ? `وأبشر تم تحويل طلبك مباشرةً للأستاذ ${repLabel} ليجهز لك أفضل عرض مخصص واعتماد الخصم المناسب لفريقك خلال دقائق.`
          : config.tone === 'formal_arabic'
            ? `تم تحويل استفساركم فوراً إلى مستشار المبيعات (${repLabel}) لإعداد عرض سعر مخصص ومراجعة نسبة الخصم المتاحة.`
            : `حوّلت طلبك مباشرة إلى ${repLabel} ليرتب لك أفضل عرض وخصم مناسب بأسرع وقت.`
      );
    } else if (handover.triggerType === 'explicit_human_request') {
      bodyParts.push(
        config.tone === 'gulf_professional'
          ? `أبشر ولا يهمك، حولت المحادثة الآن مباشرةً إلى ${repLabel} وسيتواصل معك فوراً لخدمتك بكل تفاصيل طلبك.`
          : config.tone === 'formal_arabic'
            ? `بكل سرور، تم إسناد المحادثة فوراً إلى ممثل المبيعات (${repLabel}) للتواصل المباشر معكم والإجابة على جميع استفساراتكم.`
            : `تم تحويلك فوراً إلى ${repLabel}، سيتابع معك مباشرة خلال لحظات.`
      );
    } else {
      const topProduct = matchedProduct || config.products[1] || config.products[0];
      if (topProduct) {
        bodyParts.push(
          `بخصوص ${topProduct.name} (${topProduct.priceLabel}): ${topProduct.summary}`
        );
      }
      bodyParts.push(
        config.tone === 'gulf_professional'
          ? `تم إسناد طلبك مباشرةً للأستاذ ${repLabel} لإصدار عرض السعر الرسمي وتفعيل حسابكم بأسرع وقت. هل نعتمد التواصل معك اليوم الساعة 2 ظهراً؟`
          : config.tone === 'formal_arabic'
            ? `تم تحويل طلبكم إلى مستشار المبيعات (${repLabel}) لإصدار عرض السعر الرسمي واستكمال إجراءات التفعيل. نرجو تأكيد الوقت المناسب للتواصل.`
            : `حوّلت طلبك الآن إلى ${repLabel} لإرسال عرض السعر الرسمي فوراً. ما هو الوقت الأنسب لاتصال سريع؟`
      );
    }
    return { reply: bodyParts.join(' '), handover };
  }

  if (matchedProduct && (mentionsPrice || normalized.length > 0)) {
    bodyParts.push(`${matchedProduct.name} متوفرة بسعر ${matchedProduct.priceLabel} وتشمل: ${matchedProduct.summary}`);
  } else if (mentionsPrice && config.products.length > 0) {
    const summaryList = config.products
      .slice(0, 2)
      .map((p) => `${p.name} (${p.priceLabel})`)
      .join('، و');
    bodyParts.push(`تتوفر لدينا ${summaryList}.`);
  } else if (matchedFaq) {
    bodyParts.push(matchedFaq.answer);
  } else if (mentionsDemo) {
    bodyParts.push(
      'يسعدنا ترتيب جلسة عرض حي (Demo) لمدة 20 دقيقة نستعرض فيها ربط واتساب وإدارة المبيعات بشكل عملي.'
    );
  } else {
    const briefDesc = config.companyDescription.split('.')[0] || config.companyDescription;
    bodyParts.push(`شكراً لتواصلك معنا. ${briefDesc}.`);
  }

  if (config.tone === 'gulf_professional') {
    bodyParts.push('كم عدد المستخدمين المتوقع في فريقكم حالياً عشان نرشح لك الباقة الأنسب؟');
  } else if (config.tone === 'formal_arabic') {
    bodyParts.push('نرجو إفادتنا بعدد المستخدمين المتوقع حتى يتسنى لنا ترشيح الباقة الأنسب وإعداد العرض الفني.');
  } else {
    bodyParts.push('كم عدد أفراد فريقك؟ وبنرشح لك الأنسب فوراً.');
  }

  return { reply: bodyParts.join(' '), handover };
}

export function buildLocalConversationSummary(
  messages: AiChatTurn[],
  customerName?: string
): GeneratedSummaryPayload {
  const inboundMessages = messages.filter((m) => m.direction === 'inbound');
  const fullText = messages.map((m) => m.body).join(' ');
  const inboundText = inboundMessages.map((m) => m.body).join(' ') || fullText;
  const normalized = inboundText.toLowerCase();

  // Extract budget / team size signals
  const usersMatch = inboundText.match(/(\d+)\s*(مستخدم|موظف|مندوب|رخصة|حساب|user|seat)/i);
  const amountMatch = inboundText.match(
    /(\d[\d,\.]*)\s*(ألف|الف|ر\.س|ريال|sar|usd|\$)/i
  );

  let budgetOrSize = 'لم يُذكر رقم محدد بعد — يُنصح بتأكيد عدد المستخدمين والميزانية المتوقعة.';
  if (amountMatch && usersMatch) {
    budgetOrSize = `فريق من ${usersMatch[1]} ${usersMatch[2]} بميزانية تقريبية ${amountMatch[0]}.`;
  } else if (usersMatch) {
    budgetOrSize = `حجم الفريق المطلوب نحو ${usersMatch[1]} ${usersMatch[2]} (باقة النمو أو المؤسسات).`;
  } else if (amountMatch) {
    budgetOrSize = `الميزانية أو القيمة المطروحة حوالي ${amountMatch[0]}.`;
  } else if (/مؤسس|شركة\s*كبرى|enterprise|فروع/.test(normalized)) {
    budgetOrSize = 'عميل قطاع مؤسسات متعدد الفروع (فئة Enterprise).';
  }

  // Extract requirements
  const reqSignals: string[] = [];
  if (/واتساب|whatsapp/.test(normalized)) reqSignals.push('ربط واتساب الأعمال');
  if (/إنستغرام|انستغرام|ميتا|إعلان|اعلان|meta/.test(normalized)) reqSignals.push('تتبع إعلانات ميتا وإنستغرام');
  if (/فاتورة|فواتير|زكاة|ضريبة|zatca|عرض\s*سعر/.test(normalized)) reqSignals.push('إصدار عروض الأسعار والفوترة ZATCA');
  if (/ديمو|عرض\s*حي|تجربة|جلسة/.test(normalized)) reqSignals.push('حجز جلسة عرض تجريبي (Demo)');
  if (/تقرير|تحليل|أتمتة|ورك فلو|crm/.test(normalized)) reqSignals.push('أتمتة المبيعات والتقارير');

  const lastInbound = inboundMessages[inboundMessages.length - 1]?.body || messages[messages.length - 1]?.body || '';
  const requirements =
    reqSignals.length > 0
      ? `يهتم ${customerName || 'العميل'} بـ: ${reqSignals.join('، ')}.`
      : lastInbound
        ? `استفسار العميل يتركز حول: "${lastInbound.slice(0, 110)}${lastInbound.length > 110 ? '...' : ''}".`
        : 'محادثة افتتاحية للتعرف على باقات وخدمات المنصة.';

  // Determine sentiment
  let sentiment: AiSentiment = 'interested';
  const hotPattern = /جاهز|أبغى\s*أشترك|ابغى\s*اشترك|عرض\s*سعر|توقيع|تفعيل|الفاتورة|عاجل|اليوم|نعتمد|40|35|30|50|enterprise/i;
  const hesitantPattern = /غالي|مرتفع|لاحق|أفكر|افكر|متردد|أجل|بعدين|لا\s*أعلم|مجرد\s*استفسار|مو\s*الآن/i;

  if (hotPattern.test(inboundText)) {
    sentiment = 'hot';
  } else if (hesitantPattern.test(inboundText) || inboundMessages.length === 0) {
    sentiment = 'hesitant';
  }

  // Next step recommendation
  let nextStep = 'إرسال ملخص الباقات المقترحة وتحديد موعد عرض حي مدته 15 دقيقة.';
  if (sentiment === 'hot') {
    nextStep = 'إرسال عرض السعر الرسمي (PDF) اليوم والمتابعة بمكالمة سريعة لتأكيد التفعيل وإغلاق الصفقة.';
  } else if (sentiment === 'hesitant') {
    nextStep = 'مشاركة دراسة حالة مماثلة وتقديم فترة تجربة مجانية لمدة 14 يوماً لتقليل التردد.';
  } else if (/ديمو|عرض\s*حي|جلسة/.test(normalized)) {
    nextStep = 'تأكيد رابط وموعد جلسة العرض التجريبي (Demo) وإرسال تذكير قبل الموعد بساعة.';
  }

  return {
    requirements,
    budget_or_size: budgetOrSize,
    next_step: nextStep,
    sentiment,
  };
}
