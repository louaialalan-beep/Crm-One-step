import type {
  BusinessCardScanResult,
  CallDisposition,
  CallLog,
  CallRecordType,
  Contact,
  Lead,
  TelephonyConfig,
  TelephonyProvider,
} from '../types/crm';

export const CALL_DISPOSITIONS: CallDisposition[] = [
  'تم الرد - مهتم',
  'لا يوجد رد',
  'مشغول',
  'طلب معاودة الاتصال',
  'رقم خاطئ',
];

export const TELEPHONY_PROVIDER_META: Record<
  TelephonyProvider,
  {
    id: TelephonyProvider;
    labelAr: string;
    labelEn: string;
    description: string;
    badge: string;
  }
> = {
  simulated_softphone: {
    id: 'simulated_softphone',
    labelAr: 'الهاتف السحابي المدمج (وضع المعاينة والاختبار)',
    labelEn: 'Simulated Built-in Softphone',
    description:
      'هاتف سحابي فوري مدمج لتجربة Click-to-Call، محاكاة المكالمات الواردة، وتسجيل المكالمات دون الحاجة لحساب خارجي.',
    badge: 'جاهز فوراً',
  },
  twilio: {
    id: 'twilio',
    labelAr: 'تويليو فويس (Twilio Programmable Voice)',
    labelEn: 'Twilio Voice / WebRTC',
    description:
      'ربط مباشر مع Twilio Account SID وAuth Token مع دعم التسجيل السحابي وWebRTC داخل المتصفح.',
    badge: 'عالمي',
  },
  unifonic_voice: {
    id: 'unifonic_voice',
    labelAr: 'يونيفونيك فويس (Unifonic Cloud Voice)',
    labelEn: 'Unifonic Voice KSA/GCC',
    description:
      'مزود اتصالات سحابي محلي للخليج والسعودية بأرقام موحدة 9200 / +966 مع تشفير AES-256-GCM.',
    badge: 'السعودية والخليج',
  },
  generic_sip_webrtc: {
    id: 'generic_sip_webrtc',
    labelAr: 'بوابة SIP / WebRTC عامة (PBX / Asterisk / 3CX)',
    labelEn: 'Generic SIP / WebRTC Trunk',
    description:
      'ربط سنترال المؤسسة الحالي عبر WSS/SIP Domain واسم مستخدم وكلمة مرور مشفرة على الخادم.',
    badge: 'مخصص',
  },
};

/**
 * Normalizes Arabic/English phone numbers into comparable canonical digits.
 * Handles +966, 00966, 9665xxxxxxxx, 05xxxxxxxx, spaces, dashes, and Arabic-Indic numerals.
 */
export function normalizePhoneDigits(raw?: string | null): string {
  if (!raw) return '';
  const arabicIndicMap: Record<string, string> = {
    '٠': '0',
    '١': '1',
    '٢': '2',
    '٣': '3',
    '٤': '4',
    '٥': '5',
    '٦': '6',
    '٧': '7',
    '٨': '8',
    '٩': '9',
  };
  const converted = String(raw)
    .replace(/[٠-٩]/g, (d) => arabicIndicMap[d] ?? d)
    .replace(/[^\d+]/g, '');

  let digits = converted.replace(/\+/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  // Normalize local Saudi 05xxxxxxxx -> 9665xxxxxxxx
  if (digits.length === 10 && digits.startsWith('05')) {
    digits = `966${digits.slice(1)}`;
  } else if (digits.length === 9 && digits.startsWith('5')) {
    digits = `966${digits}`;
  }
  return digits;
}

/**
 * Compares two phone numbers tolerantly using normalized full digits or last-9-digit suffix.
 */
export function arePhonesMatching(a?: string | null, b?: string | null): boolean {
  const na = normalizePhoneDigits(a);
  const nb = normalizePhoneDigits(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.slice(-9) === nb.slice(-9);
  }
  return false;
}

export interface CallerLookupResult {
  matched: boolean;
  record_type: CallRecordType;
  record_id?: string;
  record_name: string;
  lead_unique_id?: string;
  company_name?: string;
  phone_number: string;
}

/**
 * Matches an incoming or dialed phone number against existing Leads and Contacts
 * strictly within the provided tenant-scoped arrays.
 */
export function matchPhoneToCrmRecord(
  phone: string,
  leads: Lead[],
  contacts: Contact[]
): CallerLookupResult {
  const trimmed = (phone || '').trim();
  const matchedLead = leads.find((l) => arePhonesMatching(l.phone, trimmed));
  if (matchedLead) {
    return {
      matched: true,
      record_type: 'lead',
      record_id: matchedLead.id,
      record_name: matchedLead.fullName,
      lead_unique_id: matchedLead.unique_id,
      company_name: matchedLead.company,
      phone_number: matchedLead.phone || trimmed,
    };
  }

  const matchedContact = contacts.find((c) => arePhonesMatching(c.phone, trimmed));
  if (matchedContact) {
    return {
      matched: true,
      record_type: 'contact',
      record_id: matchedContact.id,
      record_name: matchedContact.fullName,
      lead_unique_id: matchedContact.leadUniqueId,
      company_name: matchedContact.accountName,
      phone_number: matchedContact.phone || trimmed,
    };
  }

  return {
    matched: false,
    record_type: 'unknown',
    record_name: 'متصل غير مسجل',
    phone_number: trimmed || '+966 55 000 0000',
  };
}

/**
 * Formats duration in seconds to MM:SS or HH:MM:SS with tabular-friendly zero padding.
 */
export function formatCallDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function sanitizeTelephonyDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `tel_${Date.now()}`;
}

export function buildDefaultTelephonyConfig(
  ownerId: string,
  orgId: string
): TelephonyConfig {
  const nowIso = new Date().toISOString();
  return {
    id: sanitizeTelephonyDocId(`tel_cfg_${orgId}`),
    ownerId,
    org_id: orgId,
    provider: 'simulated_softphone',
    enabled: true,
    display_name: 'السنترال السحابي المدمج — رواق',
    caller_id_number: '+966 11 510 8820',
    sip_domain: 'sip.crm-onestep.sa',
    sip_username: `agent_${orgId.slice(-6)}`,
    has_credentials: true,
    credential_hint: '•••••••••soft',
    record_calls: true,
    auto_log_calls: true,
    screen_pop_enabled: true,
    status: 'connected',
    last_tested_at: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildSeedCallLogs(
  ownerId: string,
  orgId: string,
  leads: Lead[],
  contacts: Contact[],
  ownerName = 'طارق العتيبي'
): CallLog[] {
  const now = Date.now();
  const lead1 = leads[0];
  const lead2 = leads[1];
  const contact1 = contacts[0];
  const logs: CallLog[] = [];

  if (lead1) {
    const t = new Date(now - 35 * 60 * 1000).toISOString();
    logs.push({
      id: sanitizeTelephonyDocId(`call_${orgId}_1`),
      ownerId,
      org_id: orgId,
      record_id: lead1.id,
      record_type: 'lead',
      record_name: lead1.fullName,
      lead_unique_id: lead1.unique_id,
      phone_number: lead1.phone || '+966 50 482 1900',
      direction: 'outbound',
      duration_sec: 194,
      disposition: 'تم الرد - مهتم',
      notes: 'مكالمة تعريفية حول الباقة المؤسسية وطلب العميل إرسال عرض السعر التفصيلي.',
      recording_url: `https://recordings.crm-onestep.local/${orgId}/call_1.wav`,
      provider: 'simulated_softphone',
      owner_id: ownerId,
      owner_name: ownerName,
      created_at: t,
      createdAt: t,
      updatedAt: t,
    });
  }

  if (contact1) {
    const t = new Date(now - 3 * 60 * 60 * 1000).toISOString();
    logs.push({
      id: sanitizeTelephonyDocId(`call_${orgId}_2`),
      ownerId,
      org_id: orgId,
      record_id: contact1.id,
      record_type: 'contact',
      record_name: contact1.fullName,
      lead_unique_id: contact1.leadUniqueId,
      phone_number: contact1.phone || '+966 55 319 4410',
      direction: 'inbound',
      duration_sec: 265,
      disposition: 'طلب معاودة الاتصال',
      notes: 'استفسار عن جدول التفعيل الفني وطلب معاودة الاتصال غداً الساعة 11 صباحاً.',
      recording_url: `https://recordings.crm-onestep.local/${orgId}/call_2.wav`,
      provider: 'simulated_softphone',
      owner_id: ownerId,
      owner_name: ownerName,
      created_at: t,
      createdAt: t,
      updatedAt: t,
    });
  }

  if (lead2) {
    const t = new Date(now - 22 * 60 * 60 * 1000).toISOString();
    logs.push({
      id: sanitizeTelephonyDocId(`call_${orgId}_3`),
      ownerId,
      org_id: orgId,
      record_id: lead2.id,
      record_type: 'lead',
      record_name: lead2.fullName,
      lead_unique_id: lead2.unique_id,
      phone_number: lead2.phone || '+966 54 902 7731',
      direction: 'outbound',
      duration_sec: 28,
      disposition: 'لا يوجد رد',
      notes: 'لم يتم الرد — سيتم إعادة المحاولة عبر واتساب أو مكالمة مسائية.',
      provider: 'simulated_softphone',
      owner_id: ownerId,
      owner_name: ownerName,
      created_at: t,
      createdAt: t,
      updatedAt: t,
    });
  }

  return logs;
}

export function buildCallLogSummaryLine(log: Pick<CallLog, 'direction' | 'disposition' | 'duration_sec' | 'phone_number' | 'notes'>): string {
  const dirLabel = log.direction === 'inbound' ? 'مكالمة واردة' : 'مكالمة صادرة';
  const durationLabel = formatCallDuration(log.duration_sec);
  const base = `${dirLabel} (${log.phone_number}) · المدة ${durationLabel} · النتيجة: ${log.disposition}`;
  if (log.notes?.trim()) {
    return `${base} — ${log.notes.trim().slice(0, 220)}`;
  }
  return base;
}

export function normalizeBusinessCardScan(
  raw: Record<string, unknown>,
  source: 'gemini_vision' | 'preview_demo_fallback'
): BusinessCardScanResult {
  const str = (key: string, maxLen: number): string => {
    const val = raw[key];
    return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
  };
  const confRaw = Number(raw.confidence);
  const confidence = Number.isFinite(confRaw)
    ? Math.max(0.1, Math.min(1, confRaw))
    : source === 'gemini_vision'
      ? 0.94
      : 0.89;

  return {
    fullName: str('fullName', 160) || str('name', 160),
    phone: str('phone', 40) || str('mobile', 40),
    email: str('email', 254),
    company: str('company', 180) || str('organization', 180),
    jobTitle: str('jobTitle', 140) || str('title', 140),
    city: str('city', 100),
    notes: str('notes', 600),
    confidence,
    source,
  };
}

export const DEMO_BUSINESS_CARD_PRESETS: Array<{
  id: string;
  label: string;
  data: BusinessCardScanResult;
}> = [
  {
    id: 'card_riyadh_exec',
    label: 'بطاقة تنفيذية — الرياض (عربي)',
    data: {
      fullName: 'م. عبدالرحمن بن خالد السديري',
      phone: '+966 55 842 9104',
      email: 'a.alsudairi@mimar-tech.sa',
      company: 'شركة معمار للتقنية والحلول الذكية',
      jobTitle: 'مدير تطوير الأعمال والشراكات',
      city: 'الرياض',
      notes: 'تم مسح البطاقة من معرض ليب الرياض — مهتم بباقة المؤسسات لـ 25 مستخدماً.',
      confidence: 0.96,
      source: 'preview_demo_fallback',
    },
  },
  {
    id: 'card_jeddah_ops',
    label: 'بطاقة مدير عمليات — جدة (ثنائي اللغة)',
    data: {
      fullName: 'نورة فهد القحطاني',
      phone: '+966 50 731 6640',
      email: 'noura.q@redsealogistics.sa',
      company: 'البحر الأحمر للخدمات اللوجستية',
      jobTitle: 'رئيس قسم العمليات والتحول الرقمي',
      city: 'جدة',
      notes: 'تم المسح السريع من بطاقة العمل — تطلب عرضاً لربط واتساب والسنترال السحابي.',
      confidence: 0.93,
      source: 'preview_demo_fallback',
    },
  },
];
