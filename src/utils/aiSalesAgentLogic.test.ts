import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultAiAgentConfig,
  buildLocalConversationSummary,
  buildLocalKbDraftReply,
  detectSmartHandover,
  pickRoundRobinSalesRep,
  sanitizeConversationKey,
} from './aiSalesAgentLogic';

test('buildDefaultAiAgentConfig produces org-scoped config with KB products and FAQ', () => {
  const cfg = buildDefaultAiAgentConfig('uid_1', 'org_riwaq_main', 'مؤسسة رواق');
  assert.equal(cfg.org_id, 'org_riwaq_main');
  assert.equal(cfg.id, 'org_riwaq_main_ai_agent_config');
  assert.equal(cfg.tone, 'gulf_professional');
  assert.equal(cfg.enabledChannels.whatsapp, true);
  assert.equal(cfg.enabledChannels.instagram, true);
  assert.equal(cfg.enabledChannels.messenger, true);
  assert.ok(cfg.products.length >= 3);
  assert.ok(cfg.pricingFaq.length >= 3);
});

test('detectSmartHandover detects explicit human request, discount request, and buying intent', () => {
  const rules = {
    onHighBuyingIntent: true,
    onDiscountRequest: true,
    onExplicitHumanRequest: true,
    assignViaRoundRobin: true,
  };

  const humanRes = detectSmartHandover('لو سمحت أبغى أكلم موظف مبيعات مباشرة', rules);
  assert.equal(humanRes.shouldHandover, true);
  assert.equal(humanRes.triggerType, 'explicit_human_request');

  const discountRes = detectSmartHandover('هل يوجد خصم خاص إذا اشتركنا سنوياً؟', rules);
  assert.equal(discountRes.shouldHandover, true);
  assert.equal(discountRes.triggerType, 'discount_request');

  const intentRes = detectSmartHandover('نرغب بعرض سعر رسمي لـ 40 مستخدم وجاهزين للتوقيع', rules);
  assert.equal(intentRes.shouldHandover, true);
  assert.equal(intentRes.triggerType, 'high_buying_intent');

  const neutralRes = detectSmartHandover('السلام عليكم، ما هي ساعات العمل لديكم؟', rules);
  assert.equal(neutralRes.shouldHandover, false);
});

test('detectSmartHandover respects disabled handover rules', () => {
  const disabledRules = {
    onHighBuyingIntent: false,
    onDiscountRequest: false,
    onExplicitHumanRequest: false,
    assignViaRoundRobin: false,
  };
  const res = detectSmartHandover('أبغى خصم وأكلم موظف الآن', disabledRules);
  assert.equal(res.shouldHandover, false);
});

test('buildLocalKbDraftReply adapts to tone and includes handover rep when triggered', () => {
  const cfg = buildDefaultAiAgentConfig('uid_1', 'org_riwaq_main');
  cfg.tone = 'formal_arabic';

  const res = buildLocalKbDraftReply({
    customerName: 'عبد العزيز الزهراني',
    lastCustomerMessage: 'نرغب في خصم على باقة المؤسسات',
    config: cfg,
    assignedRepName: 'سارة المنصور',
  });

  assert.equal(res.handover.shouldHandover, true);
  assert.ok(res.reply.includes('أهلاً وسهلاً'));
  assert.ok(res.reply.includes('سارة المنصور'));
});

test('buildLocalConversationSummary extracts 3 crisp fields and accurate sentiment', () => {
  const hotSummary = buildLocalConversationSummary(
    [
      {
        direction: 'inbound',
        senderName: 'ماجد الرشيد',
        body: 'السلام عليكم، نحتاج ربط واتساب الأعمال وإصدار فواتير ZATCA لـ 35 مستخدم، ونرغب بعرض سعر رسمي اليوم.',
      },
    ],
    'ماجد الرشيد'
  );

  assert.equal(hotSummary.sentiment, 'hot');
  assert.ok(hotSummary.requirements.includes('واتساب'));
  assert.ok(hotSummary.budget_or_size.includes('35'));
  assert.ok(hotSummary.next_step.length > 10);

  const hesitantSummary = buildLocalConversationSummary(
    [
      {
        direction: 'inbound',
        body: 'السعر مرتفع حالياً وسأفكر بالموضوع لاحقاً',
      },
    ],
    'خالد'
  );
  assert.equal(hesitantSummary.sentiment, 'hesitant');
});

test('pickRoundRobinSalesRep rotates deterministically and sanitizeConversationKey strips unsafe chars', () => {
  const reps = ['سارة', 'خالد', 'نورة'];
  const r0 = pickRoundRobinSalesRep(reps, 0);
  const r1 = pickRoundRobinSalesRep(reps, r0.nextIndex);
  const r2 = pickRoundRobinSalesRep(reps, r1.nextIndex);
  const r3 = pickRoundRobinSalesRep(reps, r2.nextIndex);

  assert.equal(r0.repName, 'سارة');
  assert.equal(r1.repName, 'خالد');
  assert.equal(r2.repName, 'نورة');
  assert.equal(r3.repName, 'سارة');

  assert.equal(sanitizeConversationKey('lead:RWQ-10423 / whatsapp'), 'lead_RWQ-10423_whatsapp');
});
