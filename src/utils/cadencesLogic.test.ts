import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSeedCadences,
  computeCadenceMetrics,
  evaluateSmartExit,
  formatStepTimingLabel,
  matchesCadenceTriggerForLead,
  planBulkCadenceEnrollments,
  reorderCadenceStep,
} from './cadencesLogic.ts';
import type { CadenceEnrollment, Lead } from '../types/crm.ts';

test('buildSeedCadences creates 3 org-scoped cadences with 4 steps for Meta 14-day cadence', () => {
  const cadences = buildSeedCadences('owner_1', 'org_alpha');
  assert.equal(cadences.length, 3);
  assert.ok(cadences.every((c) => c.org_id === 'org_alpha' && c.ownerId === 'owner_1'));

  const meta = cadences[0];
  assert.equal(meta.name, 'متابعة عملاء إعلانات ميتا - 14 يوماً');
  assert.equal(meta.steps.length, 4);
  assert.equal(meta.steps[0].channel, 'whatsapp');
  assert.equal(meta.steps[1].channel, 'call_task');
  assert.equal(meta.steps[2].channel, 'email');
  assert.equal(meta.steps[3].channel, 'status_alert');
});

test('computeCadenceMetrics computes enrolled count and reply rate accurately', () => {
  const enrollments: CadenceEnrollment[] = [
    {
      id: 'e1',
      ownerId: 'u1',
      org_id: 'org_1',
      cadence_id: 'cad_1',
      entity_type: 'leads',
      entity_id: 'l1',
      entity_name: 'عميل 1',
      status: 'active',
      current_step_order: 1,
      enrolled_at: '2026-11-18T10:00:00Z',
      replied: false,
    },
    {
      id: 'e2',
      ownerId: 'u1',
      org_id: 'org_1',
      cadence_id: 'cad_1',
      entity_type: 'leads',
      entity_id: 'l2',
      entity_name: 'عميل 2',
      status: 'replied',
      current_step_order: 2,
      enrolled_at: '2026-11-18T10:00:00Z',
      replied: true,
      replied_channel: 'whatsapp',
    },
    {
      id: 'e3',
      ownerId: 'u1',
      org_id: 'org_1',
      cadence_id: 'cad_1',
      entity_type: 'leads',
      entity_id: 'l3',
      entity_name: 'عميل 3',
      status: 'exited',
      current_step_order: 2,
      enrolled_at: '2026-11-18T10:00:00Z',
      replied: false,
    },
    {
      id: 'e4',
      ownerId: 'u1',
      org_id: 'org_1',
      cadence_id: 'cad_other',
      entity_type: 'leads',
      entity_id: 'l4',
      entity_name: 'عميل 4',
      status: 'replied',
      current_step_order: 1,
      enrolled_at: '2026-11-18T10:00:00Z',
      replied: true,
    },
  ];

  const metrics = computeCadenceMetrics('cad_1', enrollments);
  assert.equal(metrics.enrolledCount, 3);
  assert.equal(metrics.activeCount, 1);
  assert.equal(metrics.repliedCount, 1);
  assert.equal(metrics.replyRatePct, 33);
});

test('matchesCadenceTriggerForLead respects active status, Lead Stage == جديد, and opt_out', () => {
  const [metaCadence] = buildSeedCadences('u1', 'org_1');
  const baseLead: Lead = {
    id: 'lead_1',
    ownerId: 'u1',
    org_id: 'org_1',
    unique_id: 'RWQ-10001',
    fullName: 'عبدالله السديري',
    status: 'جديد',
    aiScore: 80,
    estimatedValue: 50000,
    assignedToName: 'طارق الدوسري',
  };

  assert.equal(matchesCadenceTriggerForLead(metaCadence, baseLead), true);
  assert.equal(
    matchesCadenceTriggerForLead(metaCadence, { ...baseLead, status: 'تم التواصل' }),
    false
  );
  assert.equal(
    matchesCadenceTriggerForLead(metaCadence, { ...baseLead, opt_out: true }),
    false
  );
  assert.equal(
    matchesCadenceTriggerForLead({ ...metaCadence, status: 'paused' }, baseLead),
    false
  );
});

test('evaluateSmartExit handles WhatsApp/Instagram reply, qualified/closed stage, and opt_out', () => {
  const enrollment: CadenceEnrollment = {
    id: 'e1',
    ownerId: 'u1',
    org_id: 'org_1',
    cadence_id: 'cad_1',
    entity_type: 'leads',
    entity_id: 'l1',
    entity_name: 'عميل تجريبي',
    status: 'active',
    current_step_order: 1,
    enrolled_at: '2026-11-18T10:00:00Z',
    replied: false,
  };
  const rules = {
    exitOnWhatsappOrInstagramReply: true,
    exitOnStageQualifiedOrClosed: true,
    exitOnOptOut: true,
  };

  const replyDecision = evaluateSmartExit(enrollment, rules, {
    type: 'inbound_reply',
    channel: 'whatsapp',
  });
  assert.equal(replyDecision.shouldExit, true);
  assert.equal(replyDecision.nextStatus, 'replied');
  assert.equal(replyDecision.replied, true);

  const stageDecision = evaluateSmartExit(enrollment, rules, {
    type: 'stage_changed',
    newStageOrStatus: 'مؤهل للتحويل',
  });
  assert.equal(stageDecision.shouldExit, true);
  assert.equal(stageDecision.nextStatus, 'exited');

  const optOutDecision = evaluateSmartExit(enrollment, rules, {
    type: 'opt_out',
    optOut: true,
  });
  assert.equal(optOutDecision.shouldExit, true);
  assert.equal(optOutDecision.nextStatus, 'exited');

  const disabledRuleDecision = evaluateSmartExit(
    enrollment,
    { ...rules, exitOnWhatsappOrInstagramReply: false },
    { type: 'inbound_reply', channel: 'instagram' }
  );
  assert.equal(disabledRuleDecision.shouldExit, false);
});

test('planBulkCadenceEnrollments deduplicates active enrollments and skips opt_out', () => {
  const [metaCadence] = buildSeedCadences('u1', 'org_1');
  const existing: CadenceEnrollment[] = [
    {
      id: 'existing_1',
      ownerId: 'u1',
      org_id: 'org_1',
      cadence_id: metaCadence.id,
      entity_type: 'leads',
      entity_id: 'l_already',
      entity_name: 'موجود مسبقاً',
      status: 'active',
      current_step_order: 1,
      enrolled_at: '2026-11-17T08:00:00Z',
      replied: false,
    },
  ];

  const plan = planBulkCadenceEnrollments({
    ownerId: 'u1',
    orgId: 'org_1',
    cadence: metaCadence,
    existingEnrollments: existing,
    enrolledBy: 'سلمان القحطاني',
    entities: [
      { entity_type: 'leads', entity_id: 'l_already', entity_name: 'موجود مسبقاً' },
      { entity_type: 'leads', entity_id: 'l_optout', entity_name: 'ملغي', opt_out: true },
      {
        entity_type: 'leads',
        entity_id: 'l_new_1',
        entity_name: 'عميل جديد 1',
        entity_unique_id: 'RWQ-90001',
      },
      {
        entity_type: 'leads',
        entity_id: 'l_new_1',
        entity_name: 'عميل جديد 1 مكرر بنفس الدفعة',
      },
    ],
  });

  assert.equal(plan.toCreate.length, 1);
  assert.equal(plan.toCreate[0].entity_id, 'l_new_1');
  assert.equal(plan.toCreate[0].org_id, 'org_1');
  assert.equal(plan.skippedAlreadyActive, 1);
  assert.equal(plan.skippedOptOut, 1);
});

test('reorderCadenceStep and formatStepTimingLabel work deterministically', () => {
  const [metaCadence] = buildSeedCadences('u1', 'org_1');
  const movedUp = reorderCadenceStep(metaCadence.steps, 'step_meta_2', 'up');
  assert.equal(movedUp[0].id, 'step_meta_2');
  assert.equal(movedUp[0].order, 1);
  assert.equal(movedUp[1].id, 'step_meta_1');
  assert.equal(movedUp[1].order, 2);

  assert.equal(formatStepTimingLabel(0, 0, 'immediate'), 'فوري — اليوم 0');
  assert.equal(formatStepTimingLabel(1, 24, 'if_no_reply'), 'إذا لم يرد بعد 24 ساعة');
  assert.equal(formatStepTimingLabel(3, 72, 'if_no_reply'), 'إذا لم يرد بعد 3 أيام');
  assert.equal(formatStepTimingLabel(7, 168, 'always'), 'اليوم 7');
});
