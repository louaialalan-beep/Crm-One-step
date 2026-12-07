import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendEmailSignature,
  buildEmailSignalNotification,
  buildTrackingUrls,
  calculateEmailScoreBoost,
  extractTemplateVariables,
  filterVisibleEmailsBySharingMode,
  renderEmailTemplateText,
  sanitizeClickRedirectUrl,
} from './emailSyncLogic';
import type { TrackedEmailMessage } from '../types/crm';

test('renderEmailTemplateText substitutes dynamic merge variables cleanly', () => {
  const rendered = renderEmailTemplateText(
    'مرحباً {{full_name}}، مرفق عرض {{deal_title}} بقيمة {{amount}} ({{rwq_id}}).',
    {
      full_name: 'فهد القحطاني',
      deal_title: 'ترخيص 80 مستخدم',
      amount: '95,000 ر.س',
      rwq_id: 'RWQ-20411',
    }
  );
  assert.equal(
    rendered,
    'مرحباً فهد القحطاني، مرفق عرض ترخيص 80 مستخدم بقيمة 95,000 ر.س (RWQ-20411).'
  );
  const vars = extractTemplateVariables('مرحباً {{full_name}} — {{deal_title}} {{amount}}');
  assert.deepEqual(vars, ['{{full_name}}', '{{deal_title}}', '{{amount}}']);
});

test('appendEmailSignature appends signature once without duplication', () => {
  const sig = 'سلمان القحطاني\nمدير المبيعات';
  const once = appendEmailSignature('مرحباً بكم،', sig);
  assert.ok(once.includes('--\nسلمان القحطاني'));
  const twice = appendEmailSignature(once, sig);
  assert.equal(twice, once);
});

test('calculateEmailScoreBoost boosts score appropriately and caps at 99', () => {
  const openRegular = calculateEmailScoreBoost(70, 'open', false);
  assert.equal(openRegular.nextScore, 75);
  assert.equal(openRegular.delta, 5);

  const clickQuote = calculateEmailScoreBoost(80, 'click', true);
  assert.equal(clickQuote.nextScore, 92);
  assert.equal(clickQuote.delta, 12);

  const capped = calculateEmailScoreBoost(95, 'click', true);
  assert.equal(capped.nextScore, 99);
  assert.equal(capped.delta, 4);
});

test('filterVisibleEmailsBySharingMode isolates private emails to sender only', () => {
  const base: TrackedEmailMessage = {
    id: 'em_1',
    ownerId: 'u_owner',
    org_id: 'org_1',
    lead_uid: 'RWQ-1',
    direction: 'outbound',
    from_email: 'a@b.com',
    to_email: 'c@d.com',
    subject: 'test',
    body_text: 'hello',
    tracking_enabled: true,
    open_count: 0,
    click_count: 0,
    sharing_mode: 'team_shared',
    sender_user_id: 'u_1',
    folder: 'SENT',
    status: 'sent',
    createdAt: new Date().toISOString(),
  };

  const privateMsg: TrackedEmailMessage = {
    ...base,
    id: 'em_2',
    sharing_mode: 'private_only',
    sender_user_id: 'u_1',
    ownerId: 'u_1',
  };

  assert.equal(filterVisibleEmailsBySharingMode([base, privateMsg], 'u_1').length, 2);
  assert.equal(filterVisibleEmailsBySharingMode([base, privateMsg], 'u_other').length, 1);
});

test('sanitizeClickRedirectUrl blocks external/javascript open redirects and allows relative paths', () => {
  assert.equal(sanitizeClickRedirectUrl('/quotes?id=q_1'), '/quotes?id=q_1');
  assert.equal(sanitizeClickRedirectUrl('https://evil.example/phish'), '/quotes');
  assert.equal(sanitizeClickRedirectUrl('//evil.example/phish'), '/quotes');
  assert.equal(sanitizeClickRedirectUrl('javascript:alert(1)'), '/quotes');
});

test('buildTrackingUrls and buildEmailSignalNotification produce valid endpoints and Arabic alert', () => {
  const urls = buildTrackingUrls('http://localhost:3000', 'em_quote_99', '/deals/deal_1');
  assert.equal(urls.pixelUrl, 'http://localhost:3000/api/email/track/open/em_quote_99');
  assert.ok(urls.clickUrl.startsWith('http://localhost:3000/api/email/track/click/em_quote_99?url='));

  const signal = buildEmailSignalNotification(
    {
      eventId: 'ev_1',
      emailId: 'em_quote_99',
      org_id: 'org_1',
      eventType: 'open',
      lead_uid: 'RWQ-10421',
      deal_id: 'deal_1',
      customer_name: 'عبد العزيز الزهراني',
      subject: 'عرض السعر الرسمي',
      has_quote_attachment: true,
      quote_number: 'QT-2026-001',
      open_count: 1,
      click_count: 0,
      occurredAt: new Date().toISOString(),
    },
    8
  );
  assert.equal(signal.category, 'email');
  assert.ok(signal.title.includes('فتح العميل عرض السعر الآن'));
  assert.equal(signal.route, '/deals/deal_1');
  assert.ok(signal.description.includes('+8%'));
});
