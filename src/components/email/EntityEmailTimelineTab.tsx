import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpLeft,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Inbox,
  Lock,
  Mail,
  MousePointerClick,
  Paperclip,
  Plus,
  Radio,
  RefreshCw,
  Reply,
  Send,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCrm } from '../../context/CrmContext';
import type { TrackedEmailMessage } from '../../types/crm';
import { renderEmailTemplateText } from '../../utils/emailSyncLogic';

interface EntityEmailTimelineTabProps {
  orgId: string;
  leadUid: string;
  leadId?: string;
  contactId?: string;
  dealId?: string;
  customerName: string;
  customerEmail?: string;
  companyName?: string;
  dealTitle?: string;
  dealAmount?: number;
}

export default function EntityEmailTimelineTab({
  leadUid,
  leadId,
  contactId,
  dealId,
  customerName,
  customerEmail,
  companyName,
  dealTitle,
  dealAmount,
}: EntityEmailTimelineTabProps) {
  const {
    currentUser,
    activeEmailConnection,
    emailTemplates,
    quotes,
    getEmailsForEntity,
    sendTrackedEmail,
    syncInboundEmails,
    triggerEmailTrackOpen,
    triggerEmailTrackClick,
  } = useCrm();

  const resolvedEmail = (customerEmail || 'client@enterprise-sa.com').trim();

  const messages = useMemo(
    () =>
      getEmailsForEntity({
        leadUid,
        leadId,
        contactId,
        dealId,
        customerEmail: resolvedEmail,
      }),
    [contactId, dealId, getEmailsForEntity, leadId, leadUid, resolvedEmail]
  );

  // Prioritize quotes linked to this deal/customer
  const availableQuotes = useMemo(() => {
    const linked = quotes.filter(
      (q) =>
        (dealId && q.dealId === dealId) ||
        (leadUid && q.leadUniqueId === leadUid) ||
        (companyName && q.accountName?.includes(companyName))
    );
    const others = quotes.filter((q) => !linked.some((l) => l.id === q.id));
    return [...linked, ...others].slice(0, 20);
  }, [companyName, dealId, leadUid, quotes]);

  const [composerOpen, setComposerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [trackingBusyId, setTrackingBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Composer Fields
  const [toEmail, setToEmail] = useState(resolvedEmail);
  const [ccEmail, setCcEmail] = useState('');
  const [bccEmail, setBccEmail] = useState('');
  const [showBcc, setShowBcc] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [subject, setSubject] = useState(`متابعة بخصوص (${leadUid}) — ${customerName}`);
  const [bodyText, setBodyText] = useState('');
  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [includeSignature, setIncludeSignature] = useState(true);

  const selectedQuote = useMemo(
    () => availableQuotes.find((q) => q.id === selectedQuoteId) ?? null,
    [availableQuotes, selectedQuoteId]
  );

  const totalOpens = useMemo(
    () => messages.reduce((sum, m) => sum + (m.open_count || 0), 0),
    [messages]
  );
  const totalClicks = useMemo(
    () => messages.reduce((sum, m) => sum + (m.click_count || 0), 0),
    [messages]
  );

  const openNewComposer = () => {
    setToEmail(resolvedEmail);
    setCcEmail('');
    setBccEmail('');
    setShowBcc(false);
    setSelectedTemplateId('');
    setSelectedQuoteId('');
    setSubject(
      dealTitle
        ? `متابعة عرض ${dealTitle} — (${leadUid})`
        : `متابعة بخصوص (${leadUid}) — ${customerName}`
    );
    setBodyText('');
    setTrackingEnabled(true);
    setIncludeSignature(true);
    setComposerOpen(true);
  };

  const handleReplyClick = (msg: TrackedEmailMessage) => {
    setToEmail(msg.direction === 'inbound' ? msg.from_email : msg.to_email);
    setSubject(msg.subject.startsWith('رد:') ? msg.subject : `رد: ${msg.subject}`);
    setBodyText(
      `\n\n--- في ${new Date(msg.createdAt).toLocaleString('ar-SA')} كتب ${msg.from_email} ---\n${msg.body_text}`
    );
    setSelectedTemplateId('');
    setSelectedQuoteId('');
    setTrackingEnabled(true);
    setComposerOpen(true);
  };

  const handleApplyTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = emailTemplates.find((t) => t.id === templateId);
    if (!tpl) return;

    const formattedAmount =
      selectedQuote?.totalAmount ?? dealAmount
        ? `${Number(selectedQuote?.totalAmount ?? dealAmount ?? 0).toLocaleString('en-US')} ر.س`
        : 'حسب العرض المرفق';

    const ctx = {
      full_name: customerName,
      deal_title: dealTitle || selectedQuote?.dealTitle || 'العرض التجاري المعتمد',
      amount: formattedAmount,
      company: companyName || customerName,
      rwq_id: leadUid,
      sender_name: currentUser.fullName,
    };

    setSubject(renderEmailTemplateText(tpl.subject, ctx));
    setBodyText(renderEmailTemplateText(tpl.body_text, ctx));
  };

  const handleSyncImap = async () => {
    setIsSyncing(true);
    setFeedback(null);
    try {
      const count = await syncInboundEmails({
        leadUid,
        leadId,
        contactId,
        dealId,
        customerName,
        customerEmail: resolvedEmail,
      });
      setFeedback(
        count > 0
          ? `تمت مزامنة البريد الوارد وربط ${count} رسالة جديدة بسجل ${leadUid}.`
          : 'اكتملت مزامنة البريد بنجاح — السجل محدّث.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toEmail.trim() || !subject.trim() || !bodyText.trim()) return;
    setIsSending(true);
    setFeedback(null);
    try {
      await sendTrackedEmail({
        leadUid,
        leadId,
        contactId,
        dealId,
        customerName,
        toEmail,
        ccEmail: ccEmail.trim() || undefined,
        bccEmail: bccEmail.trim() || undefined,
        subject,
        bodyText,
        attachedQuoteId: selectedQuote?.id,
        attachedQuoteNumber: selectedQuote?.quoteNumber,
        attachedQuoteAmount: selectedQuote?.totalAmount,
        trackingEnabled,
        includeSignature,
      });
      setComposerOpen(false);
      setBodyText('');
      setSelectedQuoteId('');
      setFeedback(
        trackingEnabled
          ? 'تم إرسال الرسالة مع تفعيل بكسل تتبع الفتح وتتبع نقرات الروابط في الوقت الفعلي.'
          : 'تم إرسال البريد الإلكتروني وحفظه في الخط الزمني بنجاح.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSimulateOpen = async (msg: TrackedEmailMessage) => {
    setTrackingBusyId(`open_${msg.id}`);
    try {
      await triggerEmailTrackOpen(msg.id);
      setFeedback(
        msg.attached_quote_number
          ? `تم تسجيل إشارة فتح عرض السعر (${msg.attached_quote_number}) الآن — تم تحديث الدرجة وإرسال تنبيه فوري إلى مركز الإشارات.`
          : 'تم تسجيل إشارة فتح العميل للرسالة عبر بكسل التتبع — تم تحديث الدرجة وإرسال تنبيه فوري.'
      );
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleSimulateClick = async (msg: TrackedEmailMessage) => {
    setTrackingBusyId(`click_${msg.id}`);
    try {
      const targetPath = msg.attached_quote_id
        ? `/quotes?highlight=${encodeURIComponent(msg.attached_quote_id)}`
        : '/quotes';
      await triggerEmailTrackClick(msg.id, targetPath);
      setFeedback(
        msg.attached_quote_number
          ? `تم تسجيل نقر العميل على رابط عرض السعر (${msg.attached_quote_number}) الآن — تم تعزيز درجة الاهتمام وإشعار المندوب.`
          : 'تم تسجيل نقر العميل على الرابط المتتبع الآن وإرسال تنبيه فوري إلى مركز الإشارات.'
      );
    } finally {
      setTrackingBusyId(null);
    }
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Toolbar + Tracking Metrics Strip */}
      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Mail className="h-4 w-4 text-[#2563EB]" />
              <h3 className="text-[14px] font-bold text-[#0F172A]">
                سجل البريد الإلكتروني وإشارات التفاعل (Email)
              </h3>
              <span
                dir="ltr"
                className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1D4ED8]"
              >
                {leadUid}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                  activeEmailConnection.sharing_mode === 'team_shared'
                    ? 'border-[#E2E8F0] bg-white text-[#475569]'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                }`}
              >
                {activeEmailConnection.sharing_mode === 'team_shared' ? (
                  <>
                    <Users className="h-3 w-3" />
                    <span>مشاركة مع الفريق</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>خاص بي فقط</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[12px] text-[#64748B]">
              البريد المرتبط:{' '}
              <span dir="ltr" className="font-mono font-semibold text-[#334155]">
                {resolvedEmail}
              </span>{' '}
              ·{' '}
              <Link to="/settings/email" className="font-semibold text-[#2563EB] hover:underline">
                إعدادات القناة والقوالب والتوقيع
              </Link>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncImap()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-[#2563EB]' : ''}`} />
              <span>{isSyncing ? 'جاري الجلب...' : 'مزامنة الوارد'}</span>
            </button>

            <button
              type="button"
              onClick={openNewComposer}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>إنشاء بريد جديد</span>
            </button>
          </div>
        </div>

        {/* Compact Metrics Row */}
        <div className="grid grid-cols-3 gap-2.5 border-t border-[#E2E8F0] pt-3">
          <div className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2">
            <p className="text-[11px] font-medium text-[#64748B]">إجمالي الرسائل</p>
            <p className="mt-0.5 text-[16px] font-bold text-[#0F172A] tabular-nums">
              {messages.length}
            </p>
          </div>
          <div className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2">
            <p className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
              <Eye className="h-3 w-3 text-[#2563EB]" />
              <span>مرات الفتح (Opens)</span>
            </p>
            <p className="mt-0.5 text-[16px] font-bold text-[#1D4ED8] tabular-nums">{totalOpens}</p>
          </div>
          <div className="rounded-md border border-[#E2E8F0] bg-white px-3 py-2">
            <p className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
              <MousePointerClick className="h-3 w-3 text-[#059669]" />
              <span>نقرات العروض (Clicks)</span>
            </p>
            <p className="mt-0.5 text-[16px] font-bold text-[#047857] tabular-nums">
              {totalClicks}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-[12px] font-semibold text-[#065F46]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Email Thread List */}
      {messages.length === 0 ? (
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-8 text-center space-y-2">
          <Inbox className="mx-auto h-8 w-8 text-[#94A3B8]" />
          <p className="text-[14px] font-bold text-[#0F172A]">
            لا توجد رسائل بريد إلكتروني مرتبطة بهذا السجل بعد
          </p>
          <p className="text-[12px] text-[#64748B]">
            ابدأ بإرسال بريد مع قالب جاهز ومرفق عرض سعر PDF لتفعيل تتبع الفتح والنقر تلقائياً.
          </p>
          <button
            type="button"
            onClick={openNewComposer}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>إرسال أول بريد مع تتبع الفتح</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => {
            const isInbound = msg.direction === 'inbound';
            return (
              <div
                key={msg.id}
                className={`rounded-lg border p-4 ${
                  isInbound
                    ? 'border-[#E2E8F0] bg-white'
                    : 'border-[#BFDBFE] bg-[#F8FAFC]'
                }`}
              >
                <div className="flex flex-col gap-2 border-b border-[#E2E8F0] pb-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${
                        isInbound
                          ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                          : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                      }`}
                    >
                      {isInbound ? (
                        <>
                          <ArrowDownRight className="h-3 w-3" />
                          <span>وارد (IMAP)</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpLeft className="h-3 w-3" />
                          <span>صادر (SMTP)</span>
                        </>
                      )}
                    </span>
                    <h4 className="text-[13px] font-bold text-[#0F172A]">{msg.subject}</h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] tabular-nums">
                      <Clock className="h-3 w-3" />
                      {new Date(msg.createdAt).toLocaleString('ar-SA', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleReplyClick(msg)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                    >
                      <Reply className="h-3 w-3" />
                      <span>رد</span>
                    </button>
                  </div>
                </div>

                {/* Metadata + Attached Quote PDF + Tracking Counters */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-[11px] text-[#64748B]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      <strong className="text-[#334155]">من: </strong>
                      <span dir="ltr" className="font-mono text-[#0F172A]">
                        {msg.from_email}
                      </span>
                    </span>
                    <span>
                      <strong className="text-[#334155]">إلى: </strong>
                      <span dir="ltr" className="font-mono text-[#0F172A]">
                        {msg.to_email}
                      </span>
                    </span>
                    {msg.cc_email && (
                      <span>
                        <strong className="text-[#334155]">CC: </strong>
                        <span dir="ltr" className="font-mono">
                          {msg.cc_email}
                        </span>
                      </span>
                    )}
                  </div>

                  {!isInbound && msg.tracking_enabled && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-semibold text-[#1D4ED8] tabular-nums">
                        <Eye className="h-3 w-3" />
                        <span>فتح: {msg.open_count}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#047857] tabular-nums">
                        <MousePointerClick className="h-3 w-3" />
                        <span>نقر: {msg.click_count}</span>
                      </span>
                    </div>
                  )}
                </div>

                {msg.attached_quote_number && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DBEAFE] bg-[#EFF6FF]/60 px-3 py-2 text-[12px]">
                    <div className="flex items-center gap-2 text-[#1E3A8A]">
                      <Paperclip className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span className="font-bold">
                        مرفق عرض سعر PDF: {msg.attached_quote_number}
                      </span>
                      {typeof msg.attached_quote_amount === 'number' && (
                        <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                          ({msg.attached_quote_amount.toLocaleString('en-US')} ر.س)
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium text-[#2563EB]">
                      رابط عرض السعر متتبع تلقائياً
                    </span>
                  </div>
                )}

                <div className="rounded-md border border-[#E2E8F0] bg-white p-3 text-[12px] leading-relaxed text-[#1E293B] whitespace-pre-line">
                  {msg.body_text}
                </div>

                {/* Real-time Tracking Verification Bar for Outbound Tracked Emails */}
                {!isInbound && msg.tracking_enabled && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <Radio className="h-3.5 w-3.5 text-[#059669]" />
                      <span>بكسل التتبع نشط · يرفع درجة العميل ويرسل تنبيهاً فورياً عند الفتح أو النقر</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={trackingBusyId !== null}
                        onClick={() => void handleSimulateOpen(msg)}
                        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
                      >
                        <Eye className="h-3 w-3" />
                        <span>
                          {trackingBusyId === `open_${msg.id}`
                            ? 'جاري التسجيل...'
                            : 'اختبار فتح العميل'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={trackingBusyId !== null}
                        onClick={() => void handleSimulateClick(msg)}
                        className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#059669] hover:text-[#047857] disabled:opacity-50"
                      >
                        <MousePointerClick className="h-3 w-3" />
                        <span>
                          {trackingBusyId === `click_${msg.id}`
                            ? 'جاري التسجيل...'
                            : 'اختبار نقر رابط العرض'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Email Composer Modal / Drawer */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="محرر البريد الإلكتروني"
          dir="rtl"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-[#2563EB]" />
                <div>
                  <h3 className="text-[14px] font-bold text-[#0F172A]">
                    إنشاء رسالة بريد إلكتروني — {customerName}
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    الإرسال عبر:{' '}
                    <span dir="ltr" className="font-mono font-semibold text-[#334155]">
                      {activeEmailConnection.account_email}
                    </span>{' '}
                    · مرتبط بـ{' '}
                    <span dir="ltr" className="font-mono font-semibold text-[#2563EB]">
                      {leadUid}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="إغلاق محرر البريد"
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form
              onSubmit={(e) => void handleSendSubmit(e)}
              className="flex-1 space-y-3.5 overflow-y-auto p-5"
            >
              {/* Template Picker & Attach Quote PDF Row */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#334155]">
                    <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>اختيار قالب جاهز (مع دمج المتغيرات)</span>
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => handleApplyTemplate(e.target.value)}
                    className="input-control w-full px-2.5 py-1.5 text-[12px]"
                  >
                    <option value="">— كتابة رسالة حرة —</option>
                    {emailTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#334155]">
                    <Paperclip className="h-3.5 w-3.5 text-[#059669]" />
                    <span>إرفاق عرض سعر PDF (Attach Quote PDF)</span>
                  </label>
                  <select
                    value={selectedQuoteId}
                    onChange={(e) => setSelectedQuoteId(e.target.value)}
                    className="input-control w-full px-2.5 py-1.5 text-[12px]"
                  >
                    <option value="">— بدون مرفق عرض سعر —</option>
                    {availableQuotes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.quoteNumber} — {q.accountName} ({q.totalAmount.toLocaleString('en-US')} ر.س)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* To / CC / BCC */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    إلى (To) *
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    required
                    value={toEmail}
                    onChange={(e) => setToEmail(e.target.value)}
                    className="input-control w-full px-3 py-2 text-[13px] font-mono"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[12px] font-semibold text-[#334155]">
                      نسخة (CC)
                    </label>
                    {!showBcc && (
                      <button
                        type="button"
                        onClick={() => setShowBcc(true)}
                        className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                      >
                        + إضافة BCC
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    value={ccEmail}
                    onChange={(e) => setCcEmail(e.target.value)}
                    placeholder="manager@company.sa"
                    className="input-control w-full px-3 py-2 text-[13px] font-mono"
                  />
                </div>
              </div>

              {showBcc && (
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                    نسخة مخفية (BCC)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={bccEmail}
                    onChange={(e) => setBccEmail(e.target.value)}
                    placeholder="audit@company.sa"
                    className="input-control w-full px-3 py-2 text-[13px] font-mono"
                  />
                </div>
              )}

              {/* Subject */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  الموضوع (Subject) *
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="input-control w-full px-3 py-2 text-[13px]"
                />
              </div>

              {/* Body */}
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#334155]">
                  نص الرسالة *
                </label>
                <textarea
                  rows={6}
                  required
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  placeholder={`السلام عليكم أستاذ ${customerName}،\nاكتب رسالتك هنا أو اختر قالباً جاهزاً من الأعلى...`}
                  className="input-control w-full px-3 py-2.5 text-[13px] leading-relaxed"
                />
              </div>

              {selectedQuote && (
                <div className="flex items-center justify-between rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[12px] text-[#1E3A8A]">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Paperclip className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>
                      سيُرفق ملف PDF لعرض السعر {selectedQuote.quoteNumber} (
                      {selectedQuote.totalAmount.toLocaleString('en-US')} ر.س) مع رابط تتبع فوري
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId('')}
                    className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                  >
                    إزالة
                  </button>
                </div>
              )}

              {/* Tracking & Signature Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[12px]">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={trackingEnabled}
                    onChange={(e) => setTrackingEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                  />
                  <span>تفعيل تتبع الفتح والنقر + إشعار فوري عند القراءة</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#475569]">
                  <input
                    type="checkbox"
                    checked={includeSignature}
                    onChange={(e) => setIncludeSignature(e.target.checked)}
                    className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                  />
                  <span>إرفاق التوقيع الموحد</span>
                </label>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3.5">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-md border border-[#CBD5E1] bg-white px-4 py-2 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {isSending
                      ? 'جاري الإرسال...'
                      : trackingEnabled
                        ? 'إرسال مع تتبع الفتح'
                        : 'إرسال البريد الآن'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
