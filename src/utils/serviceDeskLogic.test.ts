import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultSlaPolicy,
  buildDefaultWebforms,
  calculateSlaDueAt,
  evaluateSlaStatus,
  filterPublicCaseComments,
  generateWebformEmbedSnippet,
  pickWebformAssignee,
  sanitizeSafeRedirectUrl,
  validatePublicWebformSubmission,
} from './serviceDeskLogic';
import type { CaseComment } from '../types/crm';

test('calculateSlaDueAt and evaluateSlaStatus respect priority hours and detect breach', () => {
  const policy = buildDefaultSlaPolicy('owner_1', 'org_1');
  const created = '2026-12-06T10:00:00.000Z';
  const dueUrgent = calculateSlaDueAt(created, 'عاجلة', policy);
  assert.equal(dueUrgent, '2026-12-06T12:00:00.000Z');

  // 40 minutes remaining (10:00 -> 11:20)
  const remainingEval = evaluateSlaStatus(
    { status: 'قيد المعالجة', createdAt: created, sla_due_at: dueUrgent },
    Date.parse('2026-12-06T11:20:00.000Z')
  );
  assert.equal(remainingEval.isBreached, false);
  assert.equal(remainingEval.remainingMinutes, 40);
  assert.match(remainingEval.labelAr, /متبقي/);

  // 35 minutes past deadline (12:35)
  const breachedEval = evaluateSlaStatus(
    { status: 'قيد المعالجة', createdAt: created, sla_due_at: dueUrgent },
    Date.parse('2026-12-06T12:35:00.000Z')
  );
  assert.equal(breachedEval.isBreached, true);
  assert.match(breachedEval.labelAr, /تجاوز SLA/);
});

test('validatePublicWebformSubmission catches honeypot spam and enforces required fields', () => {
  const [leadForm] = buildDefaultWebforms('owner_1', 'org_1', 'مؤسسة رواق');

  // Bot fills hidden honeypot field
  const spam = validatePublicWebformSubmission(
    leadForm,
    { fullName: 'Bot', phone: '0500000000', email: 'bot@spam.test' },
    'https://spam-link.example'
  );
  assert.equal(spam.ok, true);
  assert.equal(spam.isSpam, true);

  // Missing required email
  const missing = validatePublicWebformSubmission(leadForm, {
    fullName: 'فهد القحطاني',
    phone: '+966551112233',
  });
  assert.equal(missing.ok, false);
  assert.match(missing.error || '', /مطلوب/);

  // Valid submission
  const valid = validatePublicWebformSubmission(leadForm, {
    fullName: 'فهد القحطاني',
    phone: '+966551112233',
    email: 'fahad@company.sa',
    company: 'شركة الرواد',
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.isSpam, false);
  assert.equal(valid.sanitizedValues.fullName, 'فهد القحطاني');
});

test('sanitizeSafeRedirectUrl blocks javascript: and protocol-relative URLs', () => {
  assert.equal(sanitizeSafeRedirectUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeSafeRedirectUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeSafeRedirectUrl('//evil.example.com'), undefined);
  assert.equal(sanitizeSafeRedirectUrl('/thank-you'), '/thank-you');
  assert.equal(sanitizeSafeRedirectUrl('https://crm-one-step.sa/thanks'), 'https://crm-one-step.sa/thanks');
});

test('generateWebformEmbedSnippet escapes titles and generates hosted URL', () => {
  const res = generateWebformEmbedSnippet('https://app.crm-onestep.sa/', 'org_riwaq_main', {
    id: 'wf_demo_1',
    name: 'نموذج <script>اختبار</script>',
    form_type: 'web_to_lead',
  });
  assert.equal(res.hostedUrl, 'https://app.crm-onestep.sa/forms/org_riwaq_main/wf_demo_1');
  assert.equal(res.iframeSnippet.includes('<script>'), false);
  assert.equal(res.iframeSnippet.includes('&lt;script&gt;'), true);
});

test('filterPublicCaseComments strictly hides internal_note entries from Customer Portal', () => {
  const comments: CaseComment[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      org_id: 'org_1',
      case_id: 'case_1',
      author_name: 'الوكيل',
      author_role: 'agent',
      visibility: 'public_reply',
      body: 'رد عام للعميل',
      createdAt: '2026-12-06T10:00:00.000Z',
    },
    {
      id: 'c2',
      ownerId: 'u1',
      org_id: 'org_1',
      case_id: 'case_1',
      author_name: 'الوكيل',
      author_role: 'agent',
      visibility: 'internal_note',
      body: 'ملاحظة سرية داخلية لا تظهر للعميل',
      createdAt: '2026-12-06T10:05:00.000Z',
    },
  ];
  const publicOnly = filterPublicCaseComments(comments);
  assert.equal(publicOnly.length, 1);
  assert.equal(publicOnly[0].id, 'c1');
});

test('pickWebformAssignee handles round_robin and specific_owner modes', () => {
  const reps = ['سلمان', 'سارة', 'نورة'];
  const r1 = pickWebformAssignee({ assignment_mode: 'round_robin' }, reps, 0);
  const r2 = pickWebformAssignee({ assignment_mode: 'round_robin' }, reps, r1.nextIndex);
  assert.equal(r1.ownerName, 'سلمان');
  assert.equal(r2.ownerName, 'سارة');

  const fixed = pickWebformAssignee(
    { assignment_mode: 'specific_owner', assigned_owner_name: 'طارق الدوسري' },
    reps,
    0
  );
  assert.equal(fixed.ownerName, 'طارق الدوسري');
});
