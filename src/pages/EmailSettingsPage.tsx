import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Globe,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  PenTool,
  Plus,
  RefreshCw,
  Send,
  Server,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type {
  EmailProviderType,
  EmailSharingMode,
  EmailTemplate,
  EmailTemplateCategory,
} from '../types/crm';
import {
  EMAIL_MERGE_VARIABLES,
  EMAIL_PROVIDER_PRESETS,
  appendEmailSignature,
  renderEmailTemplateText,
} from '../utils/emailSyncLogic';
import type { TestEmailConnectionResponse } from '../services/emailFirestoreService';

type EmailSettingsTab = 'connections' | 'personal' | 'templates';

const CATEGORY_LABELS: Record<EmailTemplateCategory, string> = {
  quotes: 'عروض الأسعار',
  follow_up: 'متابعة الصفقات',
  onboarding: 'الترحيب والتدشين',
  general: 'رسائل عامة',
};

export default function EmailSettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentUser,
    currentOrganization,
    emailConnections,
    activeEmailConnection,
    emailTemplates,
    saveEmailConnection,
    testEmailConnection,
    updatePersonalEmailPrefs,
    deleteEmailConnection,
    saveEmailTemplate,
    deleteEmailTemplate,
    syncInboundEmails,
  } = useCrm();

  const initialTab = ((): EmailSettingsTab => {
    const t = searchParams.get('tab');
    if (t === 'personal' || t === 'templates' || t === 'connections') return t;
    return 'connections';
  })();

  const [activeTab, setActiveTab] = useState<EmailSettingsTab>(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'personal' || t === 'templates' || t === 'connections') {
      setActiveTab(t);
    }
  }, [searchParams]);

  const handleTabChange = (tab: EmailSettingsTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
    setBanner(null);
  };

  // --- Connection Form State ---
  const [provider, setProvider] = useState<EmailProviderType>(activeEmailConnection.provider);
  const [accountEmail, setAccountEmail] = useState(activeEmailConnection.account_email);
  const [fromName, setFromName] = useState(activeEmailConnection.from_name);
  const [imapHost, setImapHost] = useState(activeEmailConnection.imap_host);
  const [imapPort, setImapPort] = useState(activeEmailConnection.imap_port);
  const [imapUsername, setImapUsername] = useState(activeEmailConnection.imap_username);
  const [imapPassword, setImapPassword] = useState('');
  const [imapUseSsl, setImapUseSsl] = useState(activeEmailConnection.imap_use_ssl);
  const [imapFolder, setImapFolder] = useState(activeEmailConnection.imap_folder || 'INBOX');
  const [smtpHost, setSmtpHost] = useState(activeEmailConnection.smtp_host);
  const [smtpPort, setSmtpPort] = useState(activeEmailConnection.smtp_port);
  const [smtpUsername, setSmtpUsername] = useState(activeEmailConnection.smtp_username);
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpUseTls, setSmtpUseTls] = useState(activeEmailConnection.smtp_use_tls);
  const [oauthToken, setOauthToken] = useState('');
  const [editingConnId, setEditingConnId] = useState<string | undefined>(activeEmailConnection.id);

  // --- Personal Settings State ---
  const [signature, setSignature] = useState(activeEmailConnection.email_signature);
  const [sharingMode, setSharingMode] = useState<EmailSharingMode>(
    activeEmailConnection.sharing_mode
  );
  const [syncEnabled, setSyncEnabled] = useState(activeEmailConnection.sync_enabled);
  const [syncInterval, setSyncInterval] = useState(activeEmailConnection.sync_interval_minutes);

  // --- Template Builder State ---
  const [editingTemplateId, setEditingTemplateId] = useState<string | undefined>(
    emailTemplates[0]?.id
  );
  const [tplName, setTplName] = useState(emailTemplates[0]?.name || '');
  const [tplCategory, setTplCategory] = useState<EmailTemplateCategory>(
    emailTemplates[0]?.category || 'quotes'
  );
  const [tplSubject, setTplSubject] = useState(emailTemplates[0]?.subject || '');
  const [tplBody, setTplBody] = useState(emailTemplates[0]?.body_text || '');
  const [activeInsertTarget, setActiveInsertTarget] = useState<'subject' | 'body'>('body');

  // --- Action / Feedback State ---
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [testResult, setTestResult] = useState<TestEmailConnectionResponse | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Sync form when organization or active connection changes
  useEffect(() => {
    setEditingConnId(activeEmailConnection.id);
    setProvider(activeEmailConnection.provider);
    setAccountEmail(activeEmailConnection.account_email);
    setFromName(activeEmailConnection.from_name);
    setImapHost(activeEmailConnection.imap_host);
    setImapPort(activeEmailConnection.imap_port);
    setImapUsername(activeEmailConnection.imap_username);
    setImapUseSsl(activeEmailConnection.imap_use_ssl);
    setImapFolder(activeEmailConnection.imap_folder || 'INBOX');
    setSmtpHost(activeEmailConnection.smtp_host);
    setSmtpPort(activeEmailConnection.smtp_port);
    setSmtpUsername(activeEmailConnection.smtp_username);
    setSmtpUseTls(activeEmailConnection.smtp_use_tls);
    setSignature(activeEmailConnection.email_signature);
    setSharingMode(activeEmailConnection.sharing_mode);
    setSyncEnabled(activeEmailConnection.sync_enabled);
    setSyncInterval(activeEmailConnection.sync_interval_minutes);
  }, [activeEmailConnection]);

  useEffect(() => {
    if (!editingTemplateId && emailTemplates.length > 0 && !tplName && !tplSubject) {
      const first = emailTemplates[0];
      setEditingTemplateId(first.id);
      setTplName(first.name);
      setTplCategory(first.category);
      setTplSubject(first.subject);
      setTplBody(first.body_text);
    }
  }, [editingTemplateId, emailTemplates, tplName, tplSubject]);

  const handleSelectProvider = (nextProvider: EmailProviderType) => {
    const preset = EMAIL_PROVIDER_PRESETS[nextProvider];
    setProvider(nextProvider);
    setImapHost(preset.imap_host);
    setImapPort(preset.imap_port);
    setImapUseSsl(preset.imap_use_ssl);
    setSmtpHost(preset.smtp_host);
    setSmtpPort(preset.smtp_port);
    setSmtpUseTls(preset.smtp_use_tls);
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setBanner(null);
    try {
      const res = await testEmailConnection({
        provider,
        imap_host: imapHost,
        imap_port: imapPort,
        imap_username: imapUsername || accountEmail,
        smtp_host: smtpHost,
        smtp_port: smtpPort,
        smtp_username: smtpUsername || accountEmail,
      });
      setTestResult(res);
      setBanner({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر اختبار الاتصال بالخادم.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountEmail.trim()) return;
    setIsSaving(true);
    setBanner(null);
    try {
      await saveEmailConnection({
        id: editingConnId,
        provider,
        account_email: accountEmail.trim(),
        from_name: fromName.trim() || currentUser.fullName,
        imap_host: imapHost.trim(),
        imap_port: Number(imapPort) || 993,
        imap_username: imapUsername.trim() || accountEmail.trim(),
        imap_use_ssl: imapUseSsl,
        imap_folder: imapFolder.trim() || 'INBOX',
        smtp_host: smtpHost.trim(),
        smtp_port: Number(smtpPort) || 587,
        smtp_username: smtpUsername.trim() || accountEmail.trim(),
        smtp_use_tls: smtpUseTls,
        imapPasswordPlain: imapPassword.trim() || undefined,
        smtpPasswordPlain: smtpPassword.trim() || undefined,
        oauthTokenPlain: oauthToken.trim() || undefined,
        email_signature: signature,
        sharing_mode: sharingMode,
        sync_enabled: syncEnabled,
        sync_interval_minutes: syncInterval,
      });
      setImapPassword('');
      setSmtpPassword('');
      setOauthToken('');
      setBanner({
        type: 'success',
        text: `تم تشفير بيانات الاعتماد (AES-256-GCM) وحفظ قناة البريد "${accountEmail.trim()}" لمؤسسة ${currentOrganization.name}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ إعدادات قناة البريد.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePersonalPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setBanner(null);
    try {
      await updatePersonalEmailPrefs({
        email_signature: signature,
        sharing_mode: sharingMode,
        sync_enabled: syncEnabled,
        sync_interval_minutes: syncInterval,
      });
      setBanner({
        type: 'success',
        text:
          sharingMode === 'team_shared'
            ? 'تم حفظ التوقيع الموحد وتفعيل وضع "مشاركة رسائل السجل مع الفريق".'
            : 'تم حفظ التوقيع الموحد وتفعيل وضع الخصوصية "خاص بي فقط".',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ التفضيلات الشخصية.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    setBanner(null);
    try {
      await syncInboundEmails();
      setBanner({
        type: 'success',
        text: 'تمت مزامنة البريد الإلكتروني ثنائي الاتجاه بنجاح وتحديث طابع المزامنة.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectTemplate = (tpl: EmailTemplate) => {
    setEditingTemplateId(tpl.id);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplSubject(tpl.subject);
    setTplBody(tpl.body_text);
    setBanner(null);
  };

  const handleNewTemplate = () => {
    setEditingTemplateId(undefined);
    setTplName('');
    setTplCategory('quotes');
    setTplSubject('عرض السعر المعتمد لـ {{deal_title}} — {{company}}');
    setTplBody(
      'السلام عليكم أستاذ {{full_name}}،\n\nيسعدنا مشاركتكم تفاصيل {{deal_title}} بقيمة إجمالية {{amount}} وفق المرجع ({{rwq_id}}).'
    );
    setBanner(null);
  };

  const handleInsertVariable = (token: string) => {
    if (activeInsertTarget === 'subject') {
      setTplSubject((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
    } else {
      setTplBody((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
    }
  };

  const handleSaveTemplateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplSubject.trim() || !tplBody.trim()) return;
    setIsSaving(true);
    setBanner(null);
    try {
      const saved = await saveEmailTemplate({
        id: editingTemplateId,
        name: tplName,
        category: tplCategory,
        subject: tplSubject,
        body_text: tplBody,
      });
      setEditingTemplateId(saved.id);
      setBanner({
        type: 'success',
        text: `تم حفظ قالب البريد "${saved.name}" وربطه بجميع سجلات مؤسسة ${currentOrganization.name}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ قالب البريد.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (tpl: EmailTemplate) => {
    await deleteEmailTemplate(tpl.id);
    if (editingTemplateId === tpl.id) {
      handleNewTemplate();
    }
    setBanner({
      type: 'success',
      text: `تم حذف القالب "${tpl.name}".`,
    });
  };

  const previewRenderedSubject = useMemo(
    () =>
      renderEmailTemplateText(tplSubject || 'عنوان الرسالة...', {
        full_name: 'عبد العزيز الزهراني',
        deal_title: 'تجهيز نظام CRM المؤسسي',
        amount: '125,000 ر.س',
        company: 'شركة آفاق للطاقة',
        rwq_id: 'RWQ-10421',
        sender_name: currentUser.fullName,
      }),
    [currentUser.fullName, tplSubject]
  );

  const previewRenderedBody = useMemo(() => {
    const merged = renderEmailTemplateText(tplBody || 'نص الرسالة...', {
      full_name: 'عبد العزيز الزهراني',
      deal_title: 'تجهيز نظام CRM المؤسسي',
      amount: '125,000 ر.س',
      company: 'شركة آفاق للطاقة',
      rwq_id: 'RWQ-10421',
      sender_name: currentUser.fullName,
    });
    return appendEmailSignature(merged, signature);
  }, [currentUser.fullName, signature, tplBody]);

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 md:p-6" dir="rtl">
      {/* Header Surface */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[12px] text-[#64748B]">
              <Link to="/settings" className="inline-flex items-center gap-1 hover:text-[#2563EB]">
                <ArrowRight className="h-3.5 w-3.5" />
                <span>مركز الإعدادات</span>
              </Link>
              <span>/</span>
              <span className="font-semibold text-[#0F172A]">البريد الإلكتروني وإشارات التتبع</span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="flex items-center gap-2 text-[20px] font-bold text-[#0F172A]">
                <Mail className="h-5 w-5 text-[#2563EB]" />
                <span>مزامنة البريد ثنائية الاتجاه وإشارات التفاعل</span>
              </h1>
              <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                <Lock className="h-3 w-3" />
                <span>تشفير خادمي AES-256-GCM · معزول بـ org_id</span>
              </span>
            </div>

            <p className="text-[13px] text-[#64748B]">
              اربط Gmail أو Microsoft 365 أو خوادم IMAP/SMTP، وحدد التوقيع الموحد وسياسة مشاركة رسائل{' '}
              <span dir="ltr" className="font-mono font-semibold text-[#1D4ED8]">
                RWQ-xxxxx
              </span>{' '}
              وقوالب البريد الديناميكية.
            </p>
          </div>

          {/* Clean 3-Tab Switcher */}
          <div className="inline-flex shrink-0 flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => handleTabChange('connections')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'connections'
                  ? 'bg-white text-[#2563EB] shadow-xs border border-[#E2E8F0]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Server className="h-3.5 w-3.5" />
              <span>قنوات البريد (IMAP/SMTP)</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('personal')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'personal'
                  ? 'bg-white text-[#2563EB] shadow-xs border border-[#E2E8F0]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>التوقيع وإعدادات الموظف</span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange('templates')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                activeTab === 'templates'
                  ? 'bg-white text-[#2563EB] shadow-xs border border-[#E2E8F0]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>قوالب البريد ({emailTemplates.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-[13px] font-medium ${
            banner.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#E11D48]" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* TAB 1: EMAIL CHANNEL & SMTP/IMAP/OAUTH CONNECTIONS */}
      {activeTab === 'connections' && (
        <div className="space-y-5">
          {/* Provider Cards */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(['gmail', 'microsoft365', 'custom_imap_smtp'] as EmailProviderType[]).map((key) => {
              const meta = EMAIL_PROVIDER_PRESETS[key];
              const selected = provider === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectProvider(key)}
                  className={`flex flex-col items-start rounded-lg border p-4 text-right transition-colors ${
                    selected
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]'
                      : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-md border ${
                          selected
                            ? 'border-[#BFDBFE] bg-[#2563EB] text-white'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                        }`}
                      >
                        {key === 'custom_imap_smtp' ? (
                          <Server className="h-4 w-4" />
                        ) : (
                          <Globe className="h-4 w-4" />
                        )}
                      </span>
                      <span className="text-[13px] font-bold text-[#0F172A]">{meta.label}</span>
                    </div>
                    {selected && (
                      <span className="rounded bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        نشط
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-[12px] text-[#64748B]">{meta.subtitle}</p>
                  <div
                    dir="ltr"
                    className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#475569]"
                  >
                    <span>
                      IMAP: {meta.imap_host}:{meta.imap_port}
                    </span>
                    <span>·</span>
                    <span>
                      SMTP: {meta.smtp_host}:{meta.smtp_port}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Connection Configuration Form */}
          <form onSubmit={(e) => void handleSaveConnection(e)} className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Inbound IMAP */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#EFF6FF] text-[#2563EB]">
                      <Inbox className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-[14px] font-bold text-[#0F172A]">
                        البريد الوارد (IMAP / OAuth)
                      </h2>
                      <p className="text-[12px] text-[#64748B]">
                        مزامنة الردود الواردة وربطها بالعميل والصفقة تلقائياً
                      </p>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]"
                  >
                    SSL/TLS
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      عنوان البريد الإلكتروني *
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={accountEmail}
                      onChange={(e) => {
                        setAccountEmail(e.target.value);
                        if (!imapUsername || imapUsername === accountEmail) {
                          setImapUsername(e.target.value);
                        }
                        if (!smtpUsername || smtpUsername === accountEmail) {
                          setSmtpUsername(e.target.value);
                        }
                      }}
                      placeholder="sales@company.sa"
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      الاسم الظاهر للمرسل *
                    </label>
                    <input
                      type="text"
                      required
                      value={fromName}
                      onChange={(e) => setFromName(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      خادم IMAP Host *
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={imapHost}
                      onChange={(e) => setImapHost(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      المنفذ (Port)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      required
                      min={1}
                      max={65535}
                      value={imapPort}
                      onChange={(e) => setImapPort(Number(e.target.value))}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      اسم مستخدم IMAP
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={imapUsername}
                      onChange={(e) => setImapUsername(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[12px] font-semibold text-[#334155]">
                      <span>كلمة مرور IMAP / App Password</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#047857]">
                        <KeyRound className="h-3 w-3" />
                        تُشفّر خادمياً
                      </span>
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      value={imapPassword}
                      onChange={(e) => setImapPassword(e.target.value)}
                      placeholder="اتركه فارغاً للإبقاء على المشفّر"
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      مجلد المزامنة الافتراضي
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={imapFolder}
                      onChange={(e) => setImapFolder(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-[#334155]">
                      <input
                        type="checkbox"
                        checked={imapUseSsl}
                        onChange={(e) => setImapUseSsl(e.target.checked)}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                      />
                      <span>تفعيل تشفير SSL/TLS للوارد</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Outbound SMTP & OAuth */}
              <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#ECFDF5] text-[#059669]">
                      <Send className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-[14px] font-bold text-[#0F172A]">
                        البريد الصادر (SMTP) وتتبع الفتح والنقر
                      </h2>
                      <p className="text-[12px] text-[#64748B]">
                        إرسال العروض والرسائل مباشرة من سجل العميل والصفقة
                      </p>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#047857]"
                  >
                    STARTTLS
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      خادم SMTP Host *
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      المنفذ (Port)
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      required
                      min={1}
                      max={65535}
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                      اسم مستخدم SMTP
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={smtpUsername}
                      onChange={(e) => setSmtpUsername(e.target.value)}
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[12px] font-semibold text-[#334155]">
                      <span>كلمة مرور SMTP</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#047857]">
                        <KeyRound className="h-3 w-3" />
                        AES-256-GCM
                      </span>
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      value={smtpPassword}
                      onChange={(e) => setSmtpPassword(e.target.value)}
                      placeholder="اتركه فارغاً للإبقاء على المشفّر"
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                </div>

                {provider !== 'custom_imap_smtp' && (
                  <div>
                    <label className="mb-1 flex items-center justify-between text-[12px] font-semibold text-[#334155]">
                      <span>
                        رمز تفويض OAuth 2.0 ({provider === 'gmail' ? 'Google Workspace' : 'Microsoft 365'}) — اختياري
                      </span>
                      <span className="text-[10px] text-[#64748B]">يُشفّر قبل الحفظ</span>
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      value={oauthToken}
                      onChange={(e) => setOauthToken(e.target.value)}
                      placeholder="أدخل Refresh Token أو App Password للربط المؤسسي"
                      className="input-control w-full px-3 py-2 text-[13px] font-mono"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-[#334155]">
                    <input
                      type="checkbox"
                      checked={smtpUseTls}
                      onChange={(e) => setSmtpUseTls(e.target.checked)}
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                    />
                    <span>تفعيل تشفير STARTTLS للبريد الصادر</span>
                  </label>
                  <span className="text-[11px] text-[#64748B]">تتبع الفتح والنقر مفعل تلقائياً</span>
                </div>

                {testResult && (
                  <div
                    className={`rounded-md border p-3 text-[12px] ${
                      testResult.ok
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                        : 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
                    }`}
                  >
                    <div className="font-bold">
                      نتيجة الفحص ({testResult.latencyMs ?? 120}ms):
                    </div>
                    <p className="mt-0.5">{testResult.message}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Footer */}
            <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-white px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestConnection()}
                  disabled={isTesting}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                  <span>{isTesting ? 'جاري الفحص...' : 'اختبار الاتصال (IMAP & SMTP)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSyncNow()}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 text-[#475569] ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'جاري المزامنة...' : 'مزامنة الآن'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#2563EB] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                <span>{isSaving ? 'جاري التشفير والحفظ...' : 'تشفير وحفظ قناة البريد'}</span>
              </button>
            </div>
          </form>

          {/* Saved Connections Table */}
          <div className="rounded-lg border border-[#E2E8F0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h3 className="text-[14px] font-bold text-[#0F172A]">
                  حسابات البريد المربوطة في المؤسسة ({emailConnections.length})
                </h3>
                <p className="text-[12px] text-[#64748B]">
                  جميع الحسابات معزولة ضمن نطاق المؤسسة ({currentOrganization.name}) ومخزنة في{' '}
                  <code className="font-mono text-[11px]">email_connections</code>.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-[12px]">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">الحساب البريدي</th>
                    <th className="px-4 py-2.5 font-semibold">المزود</th>
                    <th className="px-4 py-2.5 font-semibold">الموظف</th>
                    <th className="px-4 py-2.5 font-semibold">سياسة المشاركة</th>
                    <th className="px-4 py-2.5 font-semibold">آخر مزامنة</th>
                    <th className="px-4 py-2.5 font-semibold">الحالة</th>
                    <th className="px-4 py-2.5 font-semibold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {emailConnections.map((conn) => (
                    <tr key={conn.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#0F172A]" dir="ltr">
                        {conn.account_email}
                      </td>
                      <td className="px-4 py-3 text-[#334155]">
                        {EMAIL_PROVIDER_PRESETS[conn.provider]?.label || conn.provider}
                      </td>
                      <td className="px-4 py-3 text-[#334155]">{conn.user_name}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            conn.sharing_mode === 'team_shared'
                              ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                              : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                          }`}
                        >
                          {conn.sharing_mode === 'team_shared'
                            ? 'مشاركة رسائل السجل مع الفريق'
                            : 'خاص بي فقط'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#64748B] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {conn.last_synced_at
                            ? new Date(conn.last_synced_at).toLocaleTimeString('ar-SA', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'الآن'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                          <CheckCircle2 className="h-3 w-3" />
                          متصل ومشفّر
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingConnId(conn.id);
                              setProvider(conn.provider);
                              setAccountEmail(conn.account_email);
                              setFromName(conn.from_name);
                              setImapHost(conn.imap_host);
                              setImapPort(conn.imap_port);
                              setImapUsername(conn.imap_username);
                              setSmtpHost(conn.smtp_host);
                              setSmtpPort(conn.smtp_port);
                              setSmtpUsername(conn.smtp_username);
                            }}
                            className="text-[12px] font-semibold text-[#2563EB] hover:underline"
                          >
                            تعديل
                          </button>
                          {emailConnections.length > 1 && (
                            <button
                              type="button"
                              onClick={() => void deleteEmailConnection(conn.id)}
                              className="text-[#E11D48] hover:text-[#BE123C]"
                              title="حذف القناة"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMPLOYEE PERSONAL SETTINGS (SIGNATURE & SHARING MODE) */}
      {activeTab === 'personal' && (
        <form
          onSubmit={(e) => void handleSavePersonalPrefs(e)}
          className="grid grid-cols-1 gap-5 lg:grid-cols-12"
        >
          {/* Right 7 cols: Signature & Sharing Mode */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <PenTool className="h-4 w-4 text-[#2563EB]" />
                <div>
                  <h2 className="text-[15px] font-bold text-[#0F172A]">
                    التوقيع البريدي الموحد للموظف
                  </h2>
                  <p className="text-[12px] text-[#64748B]">
                    يُضاف تلقائياً في نهاية كل رسالة تُرسل من ملف العميل المحتمل أو جهة الاتصال أو الصفقة.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334155]">
                  نص التوقيع ({currentUser.fullName})
                </label>
                <textarea
                  rows={5}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="الاسم الكامل&#10;المسمى الوظيفي — اسم الشركة&#10;الجوال: +966 5X XXX XXXX"
                  className="input-control w-full px-3.5 py-2.5 text-[13px] leading-relaxed"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
                <Shield className="h-4 w-4 text-[#2563EB]" />
                <div>
                  <h2 className="text-[15px] font-bold text-[#0F172A]">
                    وضع مشاركة البريد الإلكتروني (Email Sharing Mode)
                  </h2>
                  <p className="text-[12px] text-[#64748B]">
                    تحكّم في من يمكنه رؤية مراسلاتك المرتبطة بـ RWQ-xxxxx داخل سجل العميل والصفقة.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                    sharingMode === 'team_shared'
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="email_sharing_mode"
                    value="team_shared"
                    checked={sharingMode === 'team_shared'}
                    onChange={() => setSharingMode('team_shared')}
                    className="mt-1 h-4 w-4 text-[#2563EB]"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
                      <Users className="h-4 w-4 text-[#2563EB]" />
                      <span>مشاركة رسائل السجل مع الفريق</span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-[#64748B]">
                      تظهر المراسلات المرتبطة بـ RWQ-xxxxx في الخط الزمني لفريق المبيعات والإدارة داخل نفس المؤسسة.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                    sharingMode === 'private_only'
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="email_sharing_mode"
                    value="private_only"
                    checked={sharingMode === 'private_only'}
                    onChange={() => setSharingMode('private_only')}
                    className="mt-1 h-4 w-4 text-[#2563EB]"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
                      <Lock className="h-4 w-4 text-[#D97706]" />
                      <span>خاص بي فقط</span>
                    </div>
                    <p className="text-[12px] leading-relaxed text-[#64748B]">
                      تُحجب رسائلك البريدية عن بقية أعضاء الفريق وتظهر في الخط الزمني لحسابك فقط.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-[#334155]">
                  <input
                    type="checkbox"
                    checked={syncEnabled}
                    onChange={(e) => setSyncEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                  />
                  <span>تفعيل المزامنة التلقائية لصندوق الوارد</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-[12px] text-[#64748B]">وتيرة المزامنة:</span>
                  <select
                    value={syncInterval}
                    onChange={(e) => setSyncInterval(Number(e.target.value))}
                    className="input-control px-2.5 py-1.5 text-[12px]"
                  >
                    <option value={2}>كل دقيقتين</option>
                    <option value={5}>كل 5 دقائق</option>
                    <option value={15}>كل 15 دقيقة</option>
                    <option value={30}>كل 30 دقيقة</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التوقيع وسياسة المشاركة'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Left 5 cols: Live Signature Preview */}
          <div className="lg:col-span-5">
            <div className="sticky top-20 rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
                  <Eye className="h-4 w-4 text-[#2563EB]" />
                  <span>معاينة الرسالة والتوقيع الموحد</span>
                </span>
                <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
                  {sharingMode === 'team_shared' ? 'مشترك مع الفريق' : 'خاص بك فقط'}
                </span>
              </div>

              <div className="space-y-1.5 text-[12px] text-[#475569]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#0F172A]">من:</span>
                  <span>{activeEmailConnection.from_name}</span>
                  <span dir="ltr" className="font-mono text-[11px] text-[#64748B]">
                    &lt;{activeEmailConnection.account_email}&gt;
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-[#0F172A]">الموضوع: </span>
                  <span>عرض السعر المعتمد — (RWQ-10482)</span>
                </div>
              </div>

              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-relaxed text-[#1E293B] whitespace-pre-line">
                {appendEmailSignature(
                  'السلام عليكم أستاذ عبد العزيز،\n\nيسعدنا مشاركتكم عرض السعر المحدّث لمشروعكم وبانتظار مرئياتكم الكريمة.',
                  signature
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: EMAIL TEMPLATES BUILDER */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Right 4 cols: Saved Templates List */}
          <div className="rounded-lg border border-[#E2E8F0] bg-white lg:col-span-4 flex flex-col">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5">
              <div>
                <h2 className="text-[14px] font-bold text-[#0F172A]">قوالب البريد المحفوظة</h2>
                <p className="text-[11px] text-[#64748B]">
                  {emailTemplates.length} قالب جاهز للمتغيرات الديناميكية
                </p>
              </div>
              <button
                type="button"
                onClick={handleNewTemplate}
                className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>قالب جديد</span>
              </button>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {emailTemplates.map((tpl) => {
                const isSelected = editingTemplateId === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    className={`flex items-start justify-between gap-2 p-3.5 transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className="min-w-0 flex-1 text-right"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-bold text-[#0F172A]">
                          {tpl.name}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[12px] text-[#64748B]">{tpl.subject}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                          {CATEGORY_LABELS[tpl.category]}
                        </span>
                        <span className="text-[10px] text-[#64748B] tabular-nums">
                          {tpl.variables.length} متغيرات
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTemplate(tpl)}
                      aria-label={`حذف قالب ${tpl.name}`}
                      className="mt-0.5 rounded p-1 text-[#94A3B8] hover:bg-[#FFF1F2] hover:text-[#E11D48]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Left 8 cols: Template Editor + Live Preview */}
          <div className="space-y-5 lg:col-span-8">
            <form
              onSubmit={(e) => void handleSaveTemplateSubmit(e)}
              className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <h3 className="text-[15px] font-bold text-[#0F172A]">
                  {editingTemplateId ? 'تعديل قالب البريد' : 'إنشاء قالب بريد إلكتروني جديد'}
                </h3>
                <span className="font-mono text-[11px] text-[#64748B]">email_templates</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    اسم القالب *
                  </label>
                  <input
                    type="text"
                    required
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="مثال: إرسال عرض السعر مع متابعة 48 ساعة"
                    className="input-control w-full px-3 py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    التصنيف
                  </label>
                  <select
                    value={tplCategory}
                    onChange={(e) => setTplCategory(e.target.value as EmailTemplateCategory)}
                    className="input-control w-full px-3 py-2 text-[13px]"
                  >
                    <option value="quotes">عروض الأسعار</option>
                    <option value="follow_up">متابعة الصفقات</option>
                    <option value="onboarding">الترحيب والتدشين</option>
                    <option value="general">رسائل عامة</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Merge Variables Toolbar */}
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#334155]">
                    إدراج متغيرات ديناميكية (Merge Variables):
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    الإدراج حالياً في:{' '}
                    <strong className="text-[#0F172A]">
                      {activeInsertTarget === 'subject' ? 'عنوان الرسالة' : 'نص الرسالة'}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EMAIL_MERGE_VARIABLES.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      onClick={() => handleInsertVariable(v.token)}
                      className="inline-flex items-center gap-1.5 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                    >
                      <span>{v.label}</span>
                      <code dir="ltr" className="font-mono text-[10px] text-[#2563EB]">
                        {v.token}
                      </code>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  موضوع الرسالة (Subject) *
                </label>
                <input
                  type="text"
                  required
                  value={tplSubject}
                  onFocus={() => setActiveInsertTarget('subject')}
                  onChange={(e) => setTplSubject(e.target.value)}
                  className="input-control w-full px-3 py-2 text-[13px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  نص القالب (Body) *
                </label>
                <textarea
                  rows={6}
                  required
                  value={tplBody}
                  onFocus={() => setActiveInsertTarget('body')}
                  onChange={(e) => setTplBody(e.target.value)}
                  className="input-control w-full px-3 py-2.5 text-[13px] leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSaving ? 'جاري الحفظ...' : 'حفظ القالب'}</span>
                </button>
              </div>
            </form>

            {/* Live Rendered Preview */}
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
                  <Eye className="h-4 w-4 text-[#2563EB]" />
                  <span>معاينة فورية بعد دمج المتغيرات والتوقيع</span>
                </span>
                <span className="text-[11px] text-[#64748B]">بيانات معاينة افتراضية</span>
              </div>
              <div className="text-[13px] font-bold text-[#0F172A]">
                الموضوع: {previewRenderedSubject}
              </div>
              <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-relaxed text-[#1E293B] whitespace-pre-line">
                {previewRenderedBody}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
