import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  Lock,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Radio,
  Save,
  ShieldCheck,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import {
  formatCallDuration,
  TELEPHONY_PROVIDER_META,
} from '../utils/telephonyLogic';
import type { TelephonyProvider } from '../types/crm';

export const TelephonySettingsPage: React.FC = () => {
  const {
    currentOrganization,
    telephonyConfig,
    callLogs,
    saveTelephonyConfig,
    testTelephonyConnection,
    simulateIncomingCall,
    startOutboundCall,
  } = useCrm();

  const [provider, setProvider] = useState<TelephonyProvider>(telephonyConfig.provider);
  const [enabled, setEnabled] = useState<boolean>(telephonyConfig.enabled);
  const [displayName, setDisplayName] = useState<string>(telephonyConfig.display_name);
  const [callerIdNumber, setCallerIdNumber] = useState<string>(telephonyConfig.caller_id_number);
  const [sipDomain, setSipDomain] = useState<string>(telephonyConfig.sip_domain ?? '');
  const [sipUsername, setSipUsername] = useState<string>(telephonyConfig.sip_username ?? '');
  const [accountSid, setAccountSid] = useState<string>(telephonyConfig.account_sid ?? '');
  const [unifonicAppSid, setUnifonicAppSid] = useState<string>(
    telephonyConfig.unifonic_app_sid ?? ''
  );
  const [webhookUrl, setWebhookUrl] = useState<string>(telephonyConfig.webhook_url ?? '');
  const [secretInput, setSecretInput] = useState<string>('');
  const [recordCalls, setRecordCalls] = useState<boolean>(telephonyConfig.record_calls);
  const [autoLogCalls, setAutoLogCalls] = useState<boolean>(telephonyConfig.auto_log_calls);
  const [screenPopEnabled, setScreenPopEnabled] = useState<boolean>(
    telephonyConfig.screen_pop_enabled
  );

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setProvider(telephonyConfig.provider);
    setEnabled(telephonyConfig.enabled);
    setDisplayName(telephonyConfig.display_name);
    setCallerIdNumber(telephonyConfig.caller_id_number);
    setSipDomain(telephonyConfig.sip_domain ?? '');
    setSipUsername(telephonyConfig.sip_username ?? '');
    setAccountSid(telephonyConfig.account_sid ?? '');
    setUnifonicAppSid(telephonyConfig.unifonic_app_sid ?? '');
    setWebhookUrl(telephonyConfig.webhook_url ?? '');
    setRecordCalls(telephonyConfig.record_calls);
    setAutoLogCalls(telephonyConfig.auto_log_calls);
    setScreenPopEnabled(telephonyConfig.screen_pop_enabled);
    setSecretInput('');
  }, [telephonyConfig]);

  const stats = useMemo(() => {
    const total = callLogs.length;
    const outbound = callLogs.filter((l) => l.direction === 'outbound').length;
    const inbound = callLogs.filter((l) => l.direction === 'inbound').length;
    const totalDuration = callLogs.reduce((acc, l) => acc + (l.duration_sec || 0), 0);
    const avgDuration = total > 0 ? Math.round(totalDuration / total) : 0;
    return { total, outbound, inbound, avgDuration };
  }, [callLogs]);

  const currentPayload = () => ({
    provider,
    enabled,
    display_name: displayName.trim() || 'السنترال السحابي المؤسسي',
    caller_id_number: callerIdNumber.trim() || '+966 11 510 8820',
    sip_domain: sipDomain.trim() || undefined,
    sip_username: sipUsername.trim() || undefined,
    account_sid: accountSid.trim() || undefined,
    unifonic_app_sid: unifonicAppSid.trim() || undefined,
    webhook_url: webhookUrl.trim() || undefined,
    secret: secretInput.trim() || undefined,
    record_calls: recordCalls,
    auto_log_calls: autoLogCalls,
    screen_pop_enabled: screenPopEnabled,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await saveTelephonyConfig(currentPayload());
      setSecretInput('');
      setFeedback({
        type: 'success',
        message:
          'تم حفظ إعدادات الهاتف السحابي وتشفير بيانات الاعتماد على الخادم (AES-256-GCM) بنجاح.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await testTelephonyConnection(currentPayload());
      setFeedback({
        type: res.ok ? 'success' : 'error',
        message: res.ok ? `${res.message} (زمن الاستجابة: ${res.latencyMs}ms)` : res.message,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'تعذر الوصول إلى نقطة فحص الاتصال على الخادم.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <Link to="/settings" className="hover:text-[#2563EB] font-medium">
              الإعدادات والنظام
            </Link>
            <ChevronLeft className="h-3 w-3 text-[#94A3B8]" />
            <span className="font-bold text-[#0F172A]">الاتصالات والهاتف السحابي (Cloud Telephony)</span>
          </div>
          <h1 className="text-[19px] font-extrabold text-[#0F172A]">
            إعدادات الهاتف السحابي وClick-to-Call — {currentOrganization.name}
          </h1>
          <p className="text-[12px] text-[#64748B]">
            ربط مزودي SIP / VoIP (Twilio، Unifonic Voice، WebRTC) مع تشفير AES-256-GCM وتوثيق تلقائي لكل مكالمة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => simulateIncomingCall('matched')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-[12px] font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] whitespace-nowrap cursor-pointer"
          >
            <PhoneIncoming className="h-4 w-4 text-[#10B981]" />
            <span>تجربة مكالمة واردة (Screen-Pop)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              startOutboundCall({
                phone: callerIdNumber || '+966 55 842 9104',
                recordName: 'اختبار الاتصال الصادر',
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-extrabold text-white hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer"
          >
            <PhoneCall className="h-4 w-4" />
            <span>فتح الهاتف السحابي</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-bold text-[#64748B]">حالة المزود الحالي</p>
          <p className="mt-1 flex items-center gap-1.5 text-[15px] font-extrabold text-[#059669]">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            <span>{telephonyConfig.status === 'connected' ? 'متصل وجاهز' : 'غير متصل'}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B] truncate">
            {TELEPHONY_PROVIDER_META[telephonyConfig.provider]?.labelEn}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-bold text-[#64748B]">إجمالي المكالمات المسجلة</p>
          <p className="mt-1 font-mono text-[20px] font-extrabold text-[#0F172A] tabular-nums">
            {stats.total}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            صادرة: {stats.outbound} · واردة: {stats.inbound}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-bold text-[#64748B]">متوسط مدة المكالمة</p>
          <p className="mt-1 font-mono text-[20px] font-extrabold text-[#2563EB] tabular-nums" dir="ltr">
            {formatCallDuration(stats.avgDuration)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]">محسوبة بدقة الثواني</p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[11px] font-bold text-[#64748B]">حماية بيانات الاعتماد</p>
          <p className="mt-1 flex items-center gap-1.5 text-[14px] font-extrabold text-[#0F172A]">
            <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
            <span>AES-256-GCM</span>
          </p>
          <p className="mt-0.5 text-[11px] text-[#64748B]" dir="ltr">
            {telephonyConfig.has_credentials
              ? `Key: ${telephonyConfig.credential_hint || '••••••••'}`
              : 'لم يتم إدخال مفتاح بعد'}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-[12px] font-bold ${
            feedback.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={(e) => void handleSave(e)} className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Right 7 Cols: Provider Selection + Credentials */}
        <section className="xl:col-span-7 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
            <div>
              <h2 className="text-[14px] font-extrabold text-[#0F172A]">
                1. اختيار مزود الاتصال السحابي (Provider)
              </h2>
              <p className="text-[11px] text-[#64748B]">
                معزول بالكامل على مستوى المؤسسة (<code className="font-mono">{currentOrganization.org_id}</code>)
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-[12px] font-bold text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
              />
              <span>تفعيل الهاتف السحابي</span>
            </label>
          </div>

          {/* Provider Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(Object.keys(TELEPHONY_PROVIDER_META) as TelephonyProvider[]).map((pid) => {
              const meta = TELEPHONY_PROVIDER_META[pid];
              const active = provider === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setProvider(pid)}
                  className={`rounded-xl border p-3.5 text-right transition-all cursor-pointer ${
                    active
                      ? 'border-2 border-[#2563EB] bg-[#EFF6FF]/60'
                      : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-extrabold text-[#0F172A]">
                      {meta.labelAr}
                    </span>
                    <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold text-[#334155] shrink-0">
                      {meta.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#64748B] leading-relaxed">
                    {meta.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Credentials & Routing Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#F1F5F9]">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                اسم القناة / السنترال
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                رقم المتصل الصادر (Caller ID) *
              </label>
              <input
                type="tel"
                dir="ltr"
                required
                value={callerIdNumber}
                onChange={(e) => setCallerIdNumber(e.target.value)}
                placeholder="+966 11 510 8820"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {provider === 'twilio' && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                  Twilio Account SID
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={accountSid}
                  onChange={(e) => setAccountSid(e.target.value)}
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            )}

            {provider === 'unifonic_voice' && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                  Unifonic App SID
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={unifonicAppSid}
                  onChange={(e) => setUnifonicAppSid(e.target.value)}
                  placeholder="unifonic_app_sid_xxxx"
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            )}

            {provider === 'generic_sip_webrtc' && (
              <>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                    نطاق خادم SIP / WebRTC Domain
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={sipDomain}
                    onChange={(e) => setSipDomain(e.target.value)}
                    placeholder="sip.company.sa"
                    className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                    اسم مستخدم SIP (Extension / Username)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={sipUsername}
                    onChange={(e) => setSipUsername(e.target.value)}
                    placeholder="ext_101"
                    className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#334155]">
                <span className="flex items-center gap-1">
                  <Lock className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>
                    {provider === 'twilio'
                      ? 'Twilio Auth Token (يُشفر فوراً على الخادم)'
                      : provider === 'unifonic_voice'
                        ? 'Unifonic API Secret (يُشفر فوراً على الخادم)'
                        : provider === 'generic_sip_webrtc'
                          ? 'كلمة مرور SIP (تُشفر فوراً على الخادم)'
                          : 'مفتاح اختياري للهاتف السحابي (يُشفر بـ AES-256-GCM)'}
                  </span>
                </span>
                {telephonyConfig.has_credentials && (
                  <span className="font-mono text-[10px] text-[#059669]" dir="ltr">
                    محفوظ ومشفر ({telephonyConfig.credential_hint || '••••••••'})
                  </span>
                )}
              </label>
              <input
                type="password"
                dir="ltr"
                value={secretInput}
                onChange={(e) => setSecretInput(e.target.value)}
                placeholder="اتركه فارغاً للإبقاء على المفتاح المشفر الحالي، أو أدخل مفتاحاً جديداً"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                رابط استقبال إشعارات المكالمات (Voice Webhook URL — اختياري)
              </label>
              <input
                type="url"
                dir="ltr"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://your-domain.sa/api/webhooks/telephony"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#F1F5F9]">
            <button
              type="button"
              disabled={testing}
              onClick={() => void handleTest()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 text-[12px] font-bold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
            >
              <Wifi className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>{testing ? 'جاري الفحص...' : 'اختبار الاتصال'}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-extrabold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'جاري الحفظ والتشفير...' : 'حفظ الإعدادات (تشفير AES-256)'}</span>
            </button>
          </div>
        </section>

        {/* Left 5 Cols: Call Recording & Logging Policies */}
        <section className="xl:col-span-5 rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <div className="border-b border-[#F1F5F9] pb-3">
            <h2 className="text-[14px] font-extrabold text-[#0F172A]">
              2. سياسات التسجيل والتوثيق التلقائي
            </h2>
            <p className="text-[11px] text-[#64748B]">
              تحكم في أرشفة المكالمات وربطها التلقائي بسجلات العملاء والخط الزمني
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 cursor-pointer">
              <div>
                <p className="text-[12.5px] font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <Radio className="h-4 w-4 text-[#DC2626]" />
                  <span>تسجيل المكالمات تلقائياً (Call Recording)</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  أرشفة رابط التسجيل الصوتي داخل سجل المكالمات للمراجعة وضمان الجودة.
                </p>
              </div>
              <input
                type="checkbox"
                checked={recordCalls}
                onChange={(e) => setRecordCalls(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 cursor-pointer">
              <div>
                <p className="text-[12.5px] font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#2563EB]" />
                  <span>توثيق المكالمات في الخط الزمني والأنشطة</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  إنشاء سجل في <code className="font-mono">call_logs</code> ونقطة تماس في ملف العميل والصفقة فور إنهاء المكالمة.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoLogCalls}
                onChange={(e) => setAutoLogCalls(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
              />
            </label>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 cursor-pointer">
              <div>
                <p className="text-[12.5px] font-extrabold text-[#0F172A] flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-[#10B981]" />
                  <span>النافذة المنبثقة للمكالمات الواردة (Screen-Pop)</span>
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  مطابقة رقم المتصل فورياً مع العملاء المحتملين وجهات الاتصال أو اقتراح إنشاء عميل جديد بضغطة واحدة.
                </p>
              </div>
              <input
                type="checkbox"
                checked={screenPopEnabled}
                onChange={(e) => setScreenPopEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
              />
            </label>
          </div>
        </section>
      </form>

      {/* Organization Call Logs Table */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-extrabold text-[#0F172A]">
              سجل المكالمات المؤسسي (Call Logs)
            </h2>
            <p className="text-[11px] text-[#64748B]">
              جميع المكالمات الصادرة والواردة المسجلة لمؤسسة {currentOrganization.name}
            </p>
          </div>
          <span className="font-mono text-[12px] font-bold text-[#475569] tabular-nums">
            {callLogs.length} مكالمة
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-right text-[12px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#475569]">
              <tr>
                <th className="px-4 py-2.5">الاتجاه</th>
                <th className="px-4 py-2.5">العميل / السجل</th>
                <th className="px-4 py-2.5">رقم الهاتف</th>
                <th className="px-4 py-2.5">المدة</th>
                <th className="px-4 py-2.5">النتيجة</th>
                <th className="px-4 py-2.5">الموظف</th>
                <th className="px-4 py-2.5">الملاحظات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {callLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                    لا توجد مكالمات مسجلة بعد. استخدم Click-to-Call أو زر «تجربة مكالمة واردة» أعلاه.
                  </td>
                </tr>
              ) : (
                callLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                          log.direction === 'inbound' ? 'text-[#2563EB]' : 'text-[#059669]'
                        }`}
                      >
                        {log.direction === 'inbound' ? (
                          <PhoneIncoming className="h-3.5 w-3.5" />
                        ) : (
                          <PhoneOutgoing className="h-3.5 w-3.5" />
                        )}
                        <span>{log.direction === 'inbound' ? 'واردة' : 'صادرة'}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#0F172A]">{log.record_name}</span>
                        {log.lead_unique_id && (
                          <span
                            dir="ltr"
                            className="font-mono text-[10px] font-bold text-[#1D4ED8]"
                          >
                            ({log.lead_unique_id})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[#334155]" dir="ltr">
                      {log.phone_number}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-bold tabular-nums text-[#0F172A]" dir="ltr">
                      {formatCallDuration(log.duration_sec)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-semibold text-[#334155]">
                      {log.disposition}
                    </td>
                    <td className="px-4 py-2.5 text-[#475569]">{log.owner_name}</td>
                    <td className="px-4 py-2.5 max-w-[240px] truncate text-[#64748B]">
                      {log.notes || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
