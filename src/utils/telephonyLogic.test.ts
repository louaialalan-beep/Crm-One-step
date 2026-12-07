import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arePhonesMatching,
  buildCallLogSummaryLine,
  buildDefaultTelephonyConfig,
  formatCallDuration,
  matchPhoneToCrmRecord,
  normalizeBusinessCardScan,
  normalizePhoneDigits,
} from './telephonyLogic';
import type { Contact, Lead } from '../types/crm';

test('normalizePhoneDigits normalizes Saudi formats and Arabic-Indic digits', () => {
  assert.equal(normalizePhoneDigits('+966 55 842 9104'), '966558429104');
  assert.equal(normalizePhoneDigits('0558429104'), '966558429104');
  assert.equal(normalizePhoneDigits('00966-55-842-9104'), '966558429104');
  assert.equal(normalizePhoneDigits('٠٥٥٨٤٢٩١٠٤'), '966558429104');
  assert.equal(normalizePhoneDigits(''), '');
});

test('arePhonesMatching matches equivalent formats and rejects mismatches', () => {
  assert.equal(arePhonesMatching('+966 50 123 4567', '0501234567'), true);
  assert.equal(arePhonesMatching('966501234567', '501234567'), true);
  assert.equal(arePhonesMatching('+966 50 123 4567', '+966 55 999 8888'), false);
  assert.equal(arePhonesMatching('', '0501234567'), false);
});

test('matchPhoneToCrmRecord resolves Lead first, then Contact, then unknown', () => {
  const leads: Lead[] = [
    {
      id: 'lead_1',
      ownerId: 'usr_1',
      unique_id: 'RWQ-10001',
      org_id: 'org_test',
      fullName: 'فهد الشمري',
      company: 'مدار التقنية',
      phone: '+966 55 111 2233',
      source: 'إعلان واتساب',
      status: 'جديد',
      aiScore: 84,
      estimatedValue: 45000,
      assignedToName: 'طارق العتيبي',
      createdAt: '2026-01-01',
      lastActivityLabel: 'اليوم',
    },
  ];
  const contacts: Contact[] = [
    {
      id: 'cnt_1',
      ownerId: 'usr_1',
      org_id: 'org_test',
      fullName: 'سارة الحربي',
      accountId: 'acc_1',
      accountName: 'شركة النخبة',
      jobTitle: 'مديرة المشتريات',
      email: 'sara@nokhba.sa',
      phone: '0549998877',
      leadUniqueId: 'RWQ-10099',
      isPrimary: true,
    },
  ];

  const leadMatch = matchPhoneToCrmRecord('0551112233', leads, contacts);
  assert.equal(leadMatch.matched, true);
  assert.equal(leadMatch.record_type, 'lead');
  assert.equal(leadMatch.record_id, 'lead_1');
  assert.equal(leadMatch.lead_unique_id, 'RWQ-10001');

  const contactMatch = matchPhoneToCrmRecord('+966 54 999 8877', leads, contacts);
  assert.equal(contactMatch.matched, true);
  assert.equal(contactMatch.record_type, 'contact');
  assert.equal(contactMatch.record_id, 'cnt_1');

  const unknown = matchPhoneToCrmRecord('+966 59 000 1234', leads, contacts);
  assert.equal(unknown.matched, false);
  assert.equal(unknown.record_type, 'unknown');
});

test('formatCallDuration handles seconds, minutes, hours, and invalid inputs', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(3661), '01:01:01');
  assert.equal(formatCallDuration(-15), '00:00');
});

test('buildDefaultTelephonyConfig scopes strictly by org_id', () => {
  const cfgA = buildDefaultTelephonyConfig('owner_1', 'org_alpha');
  const cfgB = buildDefaultTelephonyConfig('owner_1', 'org_beta');
  assert.equal(cfgA.org_id, 'org_alpha');
  assert.equal(cfgB.org_id, 'org_beta');
  assert.notEqual(cfgA.id, cfgB.id);
  assert.equal(cfgA.provider, 'simulated_softphone');
});

test('buildCallLogSummaryLine and normalizeBusinessCardScan sanitize values cleanly', () => {
  const summary = buildCallLogSummaryLine({
    direction: 'outbound',
    disposition: 'تم الرد - مهتم',
    duration_sec: 125,
    phone_number: '+966 55 111 2233',
    notes: 'يرغب في عرض سعر خلال يومين',
  });
  assert.match(summary, /مكالمة صادرة/);
  assert.match(summary, /02:05/);
  assert.match(summary, /تم الرد - مهتم/);

  const card = normalizeBusinessCardScan(
    {
      fullName: '  خالد الدوسري  ',
      phone: '+966 50 222 3344',
      email: 'khaled@example.sa',
      company: 'مجموعة المدار',
      jobTitle: 'المدير التنفيذي',
      city: 'الرياض',
      confidence: 1.5,
    },
    'gemini_vision'
  );
  assert.equal(card.fullName, 'خالد الدوسري');
  assert.equal(card.confidence, 1);
  assert.equal(card.source, 'gemini_vision');
});
