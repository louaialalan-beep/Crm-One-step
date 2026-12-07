import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  MoreVertical,
  Phone,
  Plus,
  Send,
  Tag,
  Trash2,
  User,
  XCircle,
  Zap,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type {
  CrmTask,
  InboxMessage,
  Lead,
  LeadChannel,
  LeadStatus,
  TouchpointChannel,
} from '../types/crm';
import { ConvertLeadModal } from '../components/leads/ConvertLeadModal';
import { getArabicInitials } from '../components/leads/LeadChannelIcon';
import { CHANNEL_LABELS, LEAD_OWNERS, LEAD_STAGES } from '../utils/leadsLogic';
import EntityEmailTimelineTab from '../components/email/EntityEmailTimelineTab';
import { ClickToCallButton } from '../components/telephony/ClickToCallButton';
import { RecordCallLogsPanel } from '../components/telephony/RecordCallLogsPanel';
import { InChatAiCopilot } from '../components/ai/InChatAiCopilot';
import {
  getEntityEmailMessages,
  sendEntityEmailReply,
  type EmailMessageItem,
} from '../services/emailService';
import {
  getActiveLeadBlueprintForOrg,
  mapBlueprintStageToLeadPatch,
  resolveCurrentBlueprintStageForLead,
  validateLeadBlueprintTransition,
  type BlueprintStageNode,
  type BlueprintTransitionConfig,
} from '../utils/leadsBlueprintEngine';
import { LeadBlueprintTransitionModal } from '../components/leads/LeadBlueprintTransitionModal';
import { RecordCadenceBadge } from '../components/cadences/RecordCadenceBadge';

const QUICK_REPLIES: Array<{ command: string; label: string; template: string }> = [
  {
    command: '/عرض_سعر',
    label: 'عرض سعر مخصص',
    template:
      'أهلاً بكم، مرفق تفاصيل باقة رواق CRM المؤسسية شاملة ربط قنوات واتساب الأعمال وتكامل API. هل يناسبكم اعتماد العرض غداً؟',
  },
  {
    command: '/حجز_موعد',
    label: 'حجز موعد عرض حي (Demo)',
    template:
      'يسعدنا ترتيب جلسة عرض حي لمنصة رواق مع فريقكم المختص. يرجى تزويدنا بالوقت المناسب لكم غداً بين 10:00 صباحاً و 04:00 عصراً.',
  },
  {
    command: '/ترحيب',
    label: 'ترحيب مخصص وجمع المتطلبات',
    template:
      'مرحباً بكم في رواق CRM، شكراً لتواصلكم معنا. لتقديم أفضل توصية فنية، كم عدد المستخدمين المتوقعين وما القنوات الأساسية التي ترغبون بربطها؟',
  },
];

const TOUCHPOINT_CHANNELS: TouchpointChannel[] = [
  'واتساب',
  'إنستغرام',
  'موقع ويب',
  'مكالمة',
  'اجتماع',
  'بريد إلكتروني',
  'حدث',
];

const TOUCHPOINT_BADGE_STYLE: Record<TouchpointChannel, string> = {
  واتساب: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]',
  إنستغرام: 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]',
  'موقع ويب': 'border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]',
  مكالمة: 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]',
  اجتماع: 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]',
  'بريد إلكتروني': 'border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]',
  حدث: 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA]',
};

export const LeadDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    leads,
    users,
    blueprints,
    quickReplies,
    customFields,
    touchpoints,
    messages,
    tasks,
    activeProfile,
    getFieldAccess,
    updateLeadFields,
    addLeadTouchpoint,
    addLeadTask,
    toggleTaskStatus,
    sendInboxReply,
    openInboxForLead,
    softDeleteLeads,
    currentOrgId,
    getCallLogsForRecord,
  } = useCrm();

  const [activeTimelineTab, setActiveTimelineTab] = useState<'touchpoints' | 'email' | 'calls'>('touchpoints');

  const lead = useMemo(
    () => leads.find((l) => l.id === id || l.unique_id === id) ?? null,
    [id, leads]
  );

  const activeLeadOwners = useMemo(() => {
    const activeNames = users.filter((u) => u.status === 'active').map((u) => u.fullName);
    const list = activeNames.length > 0 ? activeNames : LEAD_OWNERS;
    return lead?.assignedToName ? Array.from(new Set([lead.assignedToName, ...list])) : list;
  }, [lead?.assignedToName, users]);

  const [blueprintVersionTick, setBlueprintVersionTick] = useState(0);

  useEffect(() => {
    const handleBpUpdated = () => setBlueprintVersionTick((prev) => prev + 1);
    window.addEventListener('riwaq-blueprints-updated', handleBpUpdated);
    return () => window.removeEventListener('riwaq-blueprints-updated', handleBpUpdated);
  }, []);

  // Load the organization's active Lead Blueprint (if active in /settings/blueprints)
  const activeLeadBlueprint = useMemo(
    () => getActiveLeadBlueprintForOrg(currentOrgId, blueprints),
    [blueprints, currentOrgId, blueprintVersionTick]
  );

  const isLockedByCustomBlueprint = Boolean(activeLeadBlueprint);

  const activeBlueprintStages = useMemo<BlueprintStageNode[]>(() => {
    if (!activeLeadBlueprint) return [];
    const onCanvas = activeLeadBlueprint.stages.filter((s) => s.onCanvas);
    return onCanvas.length > 0 ? onCanvas : activeLeadBlueprint.stages;
  }, [activeLeadBlueprint]);

  const currentBlueprintStage = useMemo<BlueprintStageNode | null>(() => {
    if (!lead || !activeLeadBlueprint) return null;
    return resolveCurrentBlueprintStageForLead(lead, activeLeadBlueprint);
  }, [lead, activeLeadBlueprint]);

  const outgoingBlueprintTransitions = useMemo<BlueprintTransitionConfig[]>(() => {
    if (!activeLeadBlueprint || !currentBlueprintStage) return [];
    return activeLeadBlueprint.transitions.filter(
      (t) => t.enabled && t.fromStageId === currentBlueprintStage.id
    );
  }, [activeLeadBlueprint, currentBlueprintStage]);

  const [blueprintErrorBanner, setBlueprintErrorBanner] = useState<string | null>(null);
  const [pendingTransitionGate, setPendingTransitionGate] = useState<{
    transition: BlueprintTransitionConfig;
    fromStage: BlueprintStageNode;
    toStage: BlueprintStageNode;
  } | null>(null);

  const activeQuickReplies = useMemo(() => {
    const filtered = (quickReplies ?? []).filter(
      (qr) => !qr.module || qr.module === 'all' || qr.module === 'leads'
    );
    return filtered.length > 0 ? filtered : QUICK_REPLIES;
  }, [quickReplies]);

  const canUpdateLead = activeProfile?.modulePermissions?.leads?.update ?? true;
  const canDeleteLead = activeProfile?.modulePermissions?.leads?.delete ?? true;

  const [copiedId, setCopiedId] = useState(false);
  const [autoSavedAt, setAutoSavedAt] = useState(false);
  const [addingTag, setAddingTag] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  const [tpFormOpen, setTpFormOpen] = useState(false);
  const [tpChannel, setTpChannel] = useState<TouchpointChannel>('واتساب');
  const [tpCampaign, setTpCampaign] = useState('');
  const [tpAdId, setTpAdId] = useState('');
  const [tpUtmSource, setTpUtmSource] = useState('');
  const [tpSummary, setTpSummary] = useState('');

  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<CrmTask['priority']>('عالية');
  const [taskDueDate, setTaskDueDate] = useState('2026-11-18');

  const [chatText, setChatText] = useState('');
  const [chatChannel, setChatChannel] = useState<InboxMessage['channel']>('whatsapp');
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const [emailMessages, setEmailMessages] = useState<EmailMessageItem[]>([]);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const taskInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActionsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!lead) return;
    if (
      lead.channel === 'whatsapp' ||
      lead.channel === 'instagram' ||
      lead.channel === 'messenger'
    ) {
      setChatChannel(lead.channel);
    }
    const targetEmail = (lead.email || 'client@enterprise-sa.com').trim();
    setEmailTo(targetEmail);
    setEmailSubject(`متابعة عرض السعر والخدمات — (${lead.unique_id})`);
    void getEntityEmailMessages({
      orgId: currentOrgId,
      leadUid: lead.unique_id,
      leadId: lead.id,
      customerEmail: targetEmail,
      customerName: lead.fullName,
    }).then((list) => setEmailMessages(list));
  }, [currentOrgId, lead]);

  const leadCustomFields = useMemo(
    () =>
      customFields
        .filter((cf) => cf.module === 'leads')
        .sort((a, b) => a.order - b.order),
    [customFields]
  );

  const leadTouchpoints = useMemo(() => {
    if (!lead) return [];
    return touchpoints.filter(
      (tp) =>
        tp.leadId === lead.id ||
        (Boolean(tp.leadUniqueId) && tp.leadUniqueId === lead.unique_id) ||
        (tp.relatedEntityType === 'lead' && tp.relatedEntityId === lead.id)
    );
  }, [lead, touchpoints]);

  const leadTasks = useMemo(() => {
    if (!lead) return [];
    return tasks.filter(
      (t) =>
        t.leadId === lead.id ||
        (Boolean(t.leadUniqueId) && t.leadUniqueId === lead.unique_id)
    );
  }, [lead, tasks]);

  const leadMessages = useMemo(() => {
    if (!lead) return [];
    return messages.filter(
      (m) =>
        m.leadId === lead.id ||
        (Boolean(m.leadUniqueId) && m.leadUniqueId === lead.unique_id) ||
        m.senderName === lead.fullName
    );
  }, [lead, messages]);

  if (!lead) {
    return (
      <div className="card-surface rounded-lg bg-[#FFFFFF] p-10 text-center space-y-3">
        <p className="text-[16px] font-bold text-[#0F172A]">لم يتم العثور على ملف العميل المحتمل</p>
        <p className="text-[13px] text-[#64748B]">
          قد يكون تم نقله إلى سلة المحذوفات أو حذفه نهائياً.
        </p>
        <Link
          to="/leads"
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#2563EB] px-4 text-[13px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة إلى قائمة العملاء المحتملين</span>
        </Link>
      </div>
    );
  }

  const openTasksCount = leadTasks.filter((t) => t.status !== 'مكتملة').length;

  const triggerAutoSaveIndicator = () => {
    setAutoSavedAt(true);
    window.setTimeout(() => setAutoSavedAt(false), 2000);
  };

  const handleFieldSave = (patch: Partial<Lead>) => {
    if (!canUpdateLead) return;
    void updateLeadFields(lead.id, patch);
    triggerAutoSaveIndicator();
  };

  const handleRequestBlueprintTransition = (targetStage: BlueprintStageNode) => {
    if (!canUpdateLead || !activeLeadBlueprint || !currentBlueprintStage) return;
    if (targetStage.id === currentBlueprintStage.id) return;

    const validation = validateLeadBlueprintTransition({
      lead,
      blueprint: activeLeadBlueprint,
      fromStage: currentBlueprintStage,
      toStage: targetStage,
      currentUserRoleLabel: activeProfile?.name,
    });

    if (!validation.allowed || !validation.transition) {
      setBlueprintErrorBanner(
        validation.reason ||
          `انتقال غير مصرح به: لا يوجد مسار انتقال مباشر من "${currentBlueprintStage.title}" إلى "${targetStage.title}" في البلوبرينت النشط.`
      );
      return;
    }

    setBlueprintErrorBanner(null);

    if (validation.requiresDuringGate) {
      setPendingTransitionGate({
        transition: validation.transition,
        fromStage: currentBlueprintStage,
        toStage: targetStage,
      });
      return;
    }

    const patch = mapBlueprintStageToLeadPatch(lead, targetStage);
    handleFieldSave(patch);
    setToastBanner(
      `تم تنفيذ الانتقال "${validation.transition.name}" وتحديث المرحلة إلى "${targetStage.title}".`
    );
  };

  const handleCustomFieldChange = (fieldKey: string, value: string | number | boolean) => {
    if (!canUpdateLead) return;
    void updateLeadFields(lead.id, {
      customValues: {
        ...(lead.customValues ?? {}),
        [fieldKey]: value,
      },
    });
    triggerAutoSaveIndicator();
  };

  const handleCopyUniqueId = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(lead.unique_id);
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1800);
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTagText.trim().replace(/^#/, '');
    if (!clean || !canUpdateLead) return;
    const nextTags = Array.from(new Set([...(lead.tags ?? []), clean])).slice(0, 20);
    handleFieldSave({ tags: nextTags });
    setNewTagText('');
    setAddingTag(false);
  };

  const handleAddTouchpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tpCampaign.trim() && !tpSummary.trim()) return;
    await addLeadTouchpoint(lead.id, {
      channel: tpChannel,
      eventType: 'دخول إعلان / تفاعل',
      campaign: tpCampaign.trim() || lead.source || 'حملة مباشرة',
      adId: tpAdId.trim() || undefined,
      utmSource: tpUtmSource.trim() || undefined,
      summary: tpSummary.trim() || `تسجيل نقطة دخول عبر ${tpChannel}`,
    });
    setTpCampaign('');
    setTpAdId('');
    setTpUtmSource('');
    setTpSummary('');
    setTpFormOpen(false);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await addLeadTask(lead.id, {
      title: taskTitle.trim(),
      priority: taskPriority,
      dueDate: taskDueDate,
      assignedToName: lead.assignedToName,
    });
    setTaskTitle('');
    setTaskFormOpen(false);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    await sendInboxReply(chatChannel, lead.fullName, chatText, {
      leadId: lead.id,
      leadUniqueId: lead.unique_id,
      companyName: lead.city || lead.source,
    });
    setChatText('');
  };

  const handleSendWidgetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTo.trim() || !emailSubject.trim() || !emailBody.trim()) return;
    setEmailSending(true);
    try {
      const created = await sendEntityEmailReply({
        orgId: currentOrgId,
        leadUid: lead.unique_id,
        leadId: lead.id,
        toEmail: emailTo.trim(),
        subject: emailSubject.trim(),
        bodyText: emailBody.trim(),
      });
      setEmailMessages((prev) => [created, ...prev]);
      await addLeadTouchpoint(lead.id, {
        channel: 'بريد إلكتروني',
        eventType: 'رسالة بريد صادرة (SMTP)',
        campaign: emailSubject.trim(),
        summary: `إرسال بريد إلى ${emailTo.trim()}: ${emailSubject.trim()}`,
      });
      setEmailBody('');
      setToastBanner(`تم إرسال البريد الإلكتروني إلى ${emailTo.trim()} وتوثيقه في سجل العميل.`);
    } finally {
      setEmailSending(false);
    }
  };

  const showSlashPalette = chatText.trim().startsWith('/');

  return (
    <div className="space-y-4 pb-10">
      {toastBanner && (
        <div className="flex items-center justify-between rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-[13px] font-medium text-[#065F46]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#059669]" />
            <span>{toastBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastBanner(null)}
            className="text-[12px] font-semibold hover:underline"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* TOP FLUSH HEADER CARD */}
      <header className="card-surface rounded-lg bg-[#FFFFFF] px-5 py-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          {/* Right Side (RTL start): Back breadcrumb, Initials, Name, Copyable ID, AI Score, Tags */}
          <div className="space-y-2 min-w-0">
            <Link
              to="/leads"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B] hover:text-[#2563EB]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>العملاء المحتملين</span>
            </Link>

            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-[15px] font-bold text-[#FFFFFF]">
                {getArabicInitials(lead.fullName)}
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[22px] font-bold text-[#0F172A] leading-tight">
                    {lead.fullName}
                  </h1>

                  <button
                    type="button"
                    onClick={handleCopyUniqueId}
                    title="اضغط لنسخ المعرف الفريد"
                    aria-label={`نسخ معرف العميل ${lead.unique_id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#334155] hover:bg-[#EFF6FF] hover:text-[#2563EB] tabular-nums"
                  >
                    <span>ID: {lead.unique_id}</span>
                    {copiedId ? (
                      <Check className="h-3 w-3 text-[#059669]" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#64748B]" />
                    )}
                  </button>

                  <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#059669] tabular-nums">
                    <Flame className="h-3 w-3 text-[#F59E0B]" />
                    <span>{lead.aiScore}% ساخن</span>
                  </span>

                  {lead.converted && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#059669]">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>تم التحويل بنجاح</span>
                    </span>
                  )}

                  <RecordCadenceBadge
                    entityType="leads"
                    entityId={lead.id}
                    entityName={lead.fullName}
                    entityUniqueId={lead.unique_id}
                    entityPhone={lead.phone}
                    entityEmail={lead.email}
                    optOut={lead.opt_out}
                    onNotify={(msg) => setToastBanner(msg)}
                  />
                </div>

                {/* Tags Row Directly Below Name */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(lead.tags ?? []).map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#4F46E5]"
                    >
                      #{t}
                      {canUpdateLead && (
                        <button
                          type="button"
                          onClick={() =>
                            handleFieldSave({
                              tags: (lead.tags ?? []).filter((item) => item !== t),
                            })
                          }
                          aria-label={`إزالة وسم ${t}`}
                          className="text-[#6366F1] hover:text-[#E11D48]"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}

                  {canUpdateLead && !addingTag && (
                    <button
                      type="button"
                      onClick={() => setAddingTag(true)}
                      className="inline-flex items-center gap-1 rounded border border-dashed border-[#CBD5E1] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#64748B] hover:border-[#2563EB] hover:text-[#2563EB]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>إضافة وسم</span>
                    </button>
                  )}

                  {canUpdateLead && addingTag && (
                    <form onSubmit={handleAddTag} className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        value={newTagText}
                        onChange={(e) => setNewTagText(e.target.value)}
                        onBlur={() => {
                          if (!newTagText.trim()) setAddingTag(false);
                        }}
                        placeholder="اسم الوسم..."
                        className="input-control h-6 w-28 px-2 text-[11px]"
                      />
                      <button
                        type="submit"
                        className="h-6 rounded bg-[#2563EB] px-2 text-[11px] font-semibold text-[#FFFFFF]"
                      >
                        حفظ
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Left Side (RTL end): Primary Convert CTA, Full Chat, Quick Task, Overflow Menu */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {!lead.converted && (
                <button
                  type="button"
                  onClick={() => setConvertOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#2563EB] px-4 text-[13px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] whitespace-nowrap"
                >
                  <Zap className="h-4 w-4" />
                  <span>تحويل العميل (Convert Lead)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openInboxForLead(lead.id)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#059669] px-3.5 text-[13px] font-semibold text-[#FFFFFF] hover:bg-[#047857] whitespace-nowrap"
              >
                <MessageSquare className="h-4 w-4" />
                <span>محادثة كاملة</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTaskFormOpen(true);
                  window.setTimeout(() => taskInputRef.current?.focus(), 60);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-[#64748B]" />
                <span>مهمة / اتصال</span>
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setActionsMenuOpen((prev) => !prev)}
                  aria-label="خيارات إضافية لملف العميل"
                  aria-expanded={actionsMenuOpen}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#CBD5E1] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
                {actionsMenuOpen && (
                  <div className="flyout-surface absolute left-0 top-9 z-30 w-48 rounded-lg py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        handleCopyUniqueId();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-right text-[12px] text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      <Copy className="h-3.5 w-3.5 text-[#2563EB]" />
                      <span>نسخ المعرف {lead.unique_id}</span>
                    </button>
                    {canDeleteLead && (
                      <button
                        type="button"
                        onClick={async () => {
                          setActionsMenuOpen(false);
                          await softDeleteLeads([lead.id]);
                          navigate('/leads');
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-right text-[12px] text-[#E11D48] hover:bg-[#FFF1F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>نقل إلى سلة المحذوفات</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Direct Status Dropdown Bar (when Blueprint is disabled) OR Active Organization Blueprint Bar & Conditions */}
        {!isLockedByCustomBlueprint || !activeLeadBlueprint ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="lead-header-status-select"
                className="text-[12px] font-bold text-[#334155]"
              >
                الحالة (Lead Status):
              </label>
              <div className="relative inline-flex items-center">
                <select
                  id="lead-header-status-select"
                  aria-label="الحالة"
                  value={lead.status}
                  disabled={!canUpdateLead || getFieldAccess('leads', 'status') === 'read_only'}
                  onChange={(e) => handleFieldSave({ status: e.target.value as LeadStatus })}
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] pr-3 pl-8 text-[13px] font-bold text-[#0F172A] shadow-2xs focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15 disabled:opacity-60 cursor-pointer"
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                <CheckCircle2 className="h-3 w-3" />
                <span>قابلة للتغيير المباشر (غير مقفلة بـ Blueprint)</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {LEAD_STAGES.map((st) => {
                const isCurrent = lead.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={!canUpdateLead || getFieldAccess('leads', 'status') === 'read_only'}
                    onClick={() => handleFieldSave({ status: st })}
                    className={`inline-flex h-7 items-center gap-1 rounded-md border px-2.5 text-[11px] font-semibold transition-colors ${
                      isCurrent
                        ? st === 'غير مهتم'
                          ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
                          : 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <span>{st}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/65 p-3.5 space-y-3">
            {/* Row 1: Active Blueprint Header & Full Dynamic Stage Pipeline */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-[#FFFFFF]">
                  <Lock className="h-3 w-3" />
                  <span>Blueprint نشط: {activeLeadBlueprint.name}</span>
                </span>
                <span className="rounded-md border border-[#BFDBFE] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                  المرحلة الحالية: {currentBlueprintStage?.title ?? lead.status} (SLA:{' '}
                  {currentBlueprintStage?.slaBadge ?? '24 ساعة'})
                </span>
              </div>

              <Link
                to="/settings/blueprints"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:underline"
              >
                <span>إدارة مراحل وشروط البلوبرينت</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            {/* Dynamic Stage Nodes from Active Blueprint */}
            <div className="flex flex-wrap items-center gap-1.5">
              {activeBlueprintStages.map((stage, idx) => {
                const currentIdx = activeBlueprintStages.findIndex(
                  (s) => s.id === currentBlueprintStage?.id
                );
                const isCurrent = stage.id === currentBlueprintStage?.id;
                const isDone =
                  currentIdx > idx && stage.category !== 'lost' && currentBlueprintStage?.category !== 'lost';
                const outgoingMatch = outgoingBlueprintTransitions.find(
                  (t) => t.toStageId === stage.id
                );
                const isAuthorizedNext = Boolean(outgoingMatch);

                return (
                  <React.Fragment key={stage.id}>
                    <button
                      type="button"
                      disabled={!canUpdateLead}
                      onClick={() => handleRequestBlueprintTransition(stage)}
                      title={
                        isCurrent
                          ? `المرحلة الحالية: ${stage.title}`
                          : isAuthorizedNext
                          ? `انتقال مصرح به عبر: ${outgoingMatch?.name}`
                          : `انتقال غير مصرح به مباشرة من المرحلة الحالية (${currentBlueprintStage?.title})`
                      }
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition-all cursor-pointer ${
                        isCurrent
                          ? stage.category === 'lost'
                            ? 'border-[#E11D48] bg-[#E11D48] text-white shadow-xs'
                            : stage.category === 'won'
                            ? 'border-[#059669] bg-[#059669] text-white shadow-xs'
                            : 'border-[#2563EB] bg-[#2563EB] text-white shadow-xs'
                          : isAuthorizedNext
                          ? stage.category === 'lost'
                            ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48] hover:bg-[#FFE4E6]'
                            : stage.category === 'won'
                            ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                            : 'border-[#93C5FD] bg-white text-[#1D4ED8] hover:bg-[#DBEAFE]'
                          : isDone
                          ? 'border-[#A7F3D0] bg-white/80 text-[#059669]'
                          : 'border-[#E2E8F0] bg-white/60 text-[#64748B] opacity-80 hover:border-[#FECDD3]'
                      }`}
                    >
                      {isCurrent ? (
                        <span className="h-2 w-2 rounded-full bg-white" />
                      ) : isAuthorizedNext ? (
                        <Zap className="h-3.5 w-3.5" />
                      ) : isDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                      ) : (
                        <Lock className="h-3 w-3 text-[#94A3B8]" />
                      )}
                      <span className="tabular-nums">{idx + 1}.</span>
                      <span>{stage.title}</span>
                      <span className="text-[10px] font-normal opacity-80">({stage.slaBadge})</span>
                    </button>
                    {idx < activeBlueprintStages.length - 1 && (
                      <span className="text-[#94A3B8] text-[12px]" aria-hidden="true">
                        ‹
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {/* Row 2: Authorized Outgoing Transitions & Active Conditions (Before / During / After) */}
            <div className="rounded-lg border border-[#DBEAFE] bg-white p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#0F172A]">
                  الانتقالات المصرح بها من مرحلة &quot;{currentBlueprintStage?.title}&quot; وشروطها:
                </span>
                <span className="text-[10px] font-semibold text-[#64748B]">
                  المسؤول: {currentBlueprintStage?.ownersLabel}
                </span>
              </div>

              {outgoingBlueprintTransitions.length === 0 ? (
                <div className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-[12px] font-semibold text-[#065F46]">
                  وصل العميل إلى مرحلة نهائية ({currentBlueprintStage?.title}) ولا توجد انتقالات لاحقة.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {outgoingBlueprintTransitions.map((tr) => {
                    const targetStage = activeLeadBlueprint.stages.find(
                      (s) => s.id === tr.toStageId
                    );
                    if (!targetStage) return null;
                    const activeConditions = tr.beforeConditions.filter((c) => c.enabled);
                    const requiredFields = tr.mandatoryFields.filter((f) => f.required);
                    const requiredChecks = tr.checklist.filter((c) => c.required);
                    const enabledAfter = tr.afterActions.filter((a) => a.enabled);

                    return (
                      <div
                        key={tr.id}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[12px] font-bold text-[#0F172A]">
                                {tr.name}
                              </span>
                              <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                ← {targetStage.title}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[10px] text-[#64748B]">
                              الأدوار المصرحة: {tr.roles.join(' ، ') || 'جميع الأدوار'} • SLA:{' '}
                              {tr.slaDurationLabel}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!canUpdateLead}
                            onClick={() => handleRequestBlueprintTransition(targetStage)}
                            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-3 text-[11px] font-bold text-white shadow-2xs transition cursor-pointer ${
                              tr.tone === 'lost'
                                ? 'bg-[#E11D48] hover:bg-[#BE123C]'
                                : tr.tone === 'won'
                                ? 'bg-[#059669] hover:bg-[#047857]'
                                : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                            }`}
                          >
                            <Zap className="h-3.5 w-3.5" />
                            <span>تنفيذ الانتقال</span>
                          </button>
                        </div>

                        {/* Blueprint Conditions Summary Pills (Before / During / After) */}
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E2E8F0] pt-2 text-[10px]">
                          {activeConditions.map((cond) => (
                            <span
                              key={cond.id}
                              className="inline-flex items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#065F46]"
                            >
                              <span>شرط (Before):</span>
                              <span>
                                {cond.fieldLabel} {cond.operatorLabel} {cond.valueLabel}
                              </span>
                            </span>
                          ))}

                          {requiredFields.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-semibold text-[#1E40AF]">
                              <span>حقول إلزامية (During):</span>
                              <span>{requiredFields.map((f) => f.fieldName).join(' + ')}</span>
                            </span>
                          )}

                          {requiredChecks.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 font-semibold text-[#B45309]">
                              <span>قائمة تحقق ({requiredChecks.length})</span>
                            </span>
                          )}

                          {tr.requireNotes && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-white px-2 py-0.5 font-semibold text-[#334155]">
                              <span>ملاحظة إلزامية</span>
                            </span>
                          )}

                          {enabledAfter.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 font-semibold text-[#4338CA]">
                              <span>أتمتة (After): {enabledAfter[0].label}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Unauthorized Transition Blocked Alert */}
            {blueprintErrorBanner && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-bold text-[#BE123C]"
              >
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-[#E11D48]" />
                  <span>{blueprintErrorBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBlueprintErrorBanner(null)}
                  className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold hover:bg-[#FFE4E6]"
                >
                  إغلاق
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {/* MAIN 2-COLUMN BODY (65% Right Main / 35% Left Action) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
        {/* RIGHT MAIN COLUMN (65% -> 8 cols in 12-col RTL grid) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Card 1: Basic Info & Contact Fields */}
          <section className="card-surface rounded-lg bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
                  <User className="h-4 w-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  البيانات الأساسية ومعلومات التواصل
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
                <Check className="h-3.5 w-3.5" />
                <span>{autoSavedAt ? 'تم الحفظ تلقائياً الآن' : 'حفظ تلقائي'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Full Name */}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  الاسم الكامل
                </label>
                <input
                  key={`${lead.id}-fullName`}
                  type="text"
                  defaultValue={lead.fullName}
                  disabled={!canUpdateLead}
                  onBlur={(e) => {
                    if (e.target.value.trim() && e.target.value !== lead.fullName) {
                      handleFieldSave({ fullName: e.target.value.trim() });
                    }
                  }}
                  className="input-control h-10 w-full bg-[#F8FAFC] px-3 text-[13px] font-semibold text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                />
              </div>

              {/* Direct Mobile Phone */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] font-semibold text-[#64748B]">
                    رقم الجوال المباشر
                  </label>
                  {lead.phone && (
                    <ClickToCallButton
                      phone={lead.phone}
                      recordId={lead.id}
                      recordType="lead"
                      recordName={lead.fullName}
                      leadUniqueId={lead.unique_id}
                      companyName={lead.company}
                      variant="button"
                      label="اتصال فوري"
                      className="h-6 px-2 text-[10.5px]"
                    />
                  )}
                </div>
                <div className="relative flex items-center">
                  <Phone className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    key={`${lead.id}-phone`}
                    type="text"
                    dir="ltr"
                    defaultValue={lead.phone ?? ''}
                    disabled={!canUpdateLead}
                    onBlur={(e) => {
                      if (e.target.value !== (lead.phone ?? '')) {
                        handleFieldSave({ phone: e.target.value.trim() });
                      }
                    }}
                    className="input-control h-10 w-full bg-[#F8FAFC] pr-9 pl-3 text-[13px] font-medium text-[#0F172A] tabular-nums focus:bg-[#FFFFFF] disabled:opacity-70"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  البريد الإلكتروني المهني
                </label>
                <div className="relative flex items-center">
                  <Mail className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    key={`${lead.id}-email`}
                    type="email"
                    dir="ltr"
                    defaultValue={lead.email ?? ''}
                    disabled={!canUpdateLead}
                    onBlur={(e) => {
                      if (e.target.value !== (lead.email ?? '')) {
                        handleFieldSave({ email: e.target.value.trim() });
                      }
                    }}
                    className="input-control h-10 w-full bg-[#F8FAFC] pr-9 pl-3 text-[13px] text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                  />
                </div>
              </div>

              {/* Preferred Channel */}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  القناة المفضلة للتواصل
                </label>
                <div className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 h-10">
                  <select
                    value={lead.channel ?? 'whatsapp'}
                    disabled={!canUpdateLead}
                    onChange={(e) => handleFieldSave({ channel: e.target.value as LeadChannel })}
                    className="flex-1 bg-transparent text-[13px] font-medium text-[#0F172A] focus:outline-none"
                  >
                    {(Object.keys(CHANNEL_LABELS) as LeadChannel[]).map((ch) => (
                      <option key={ch} value={ch}>
                        {CHANNEL_LABELS[ch]}
                      </option>
                    ))}
                  </select>
                  <span className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#059669]">
                    مباشر
                  </span>
                </div>
              </div>

              {/* Lead Status (الحالة - Dropdown directly editable by default unless locked by an active custom Blueprint) */}
              {getFieldAccess('leads', 'status') !== 'hidden' && (
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <span>الحالة (Lead Status)</span>
                      {(getFieldAccess('leads', 'status') === 'read_only' ||
                        isLockedByCustomBlueprint) && (
                        <Lock className="h-3 w-3 text-[#D97706]" />
                      )}
                    </span>
                    {isLockedByCustomBlueprint ? (
                      <span className="text-[10px] font-bold text-[#2563EB]">
                        مقفل بـ Blueprint نشط
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-[#059669]">
                        تغيير مباشر
                      </span>
                    )}
                  </label>
                  <div className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 h-10 focus-within:border-[#2563EB] focus-within:bg-[#FFFFFF]">
                    {isLockedByCustomBlueprint && activeLeadBlueprint ? (
                      <select
                        aria-label="حقل الحالة"
                        value={currentBlueprintStage?.id ?? ''}
                        disabled={!canUpdateLead || getFieldAccess('leads', 'status') === 'read_only'}
                        onChange={(e) => {
                          const target = activeBlueprintStages.find((s) => s.id === e.target.value);
                          if (target) {
                            handleRequestBlueprintTransition(target);
                          }
                        }}
                        className="flex-1 bg-transparent text-[13px] font-bold text-[#0F172A] focus:outline-none disabled:opacity-65 cursor-pointer"
                      >
                        {activeBlueprintStages.map((st) => {
                          const isCurrent = st.id === currentBlueprintStage?.id;
                          const isOut = outgoingBlueprintTransitions.some(
                            (t) => t.toStageId === st.id
                          );
                          return (
                            <option key={st.id} value={st.id}>
                              {st.title}{' '}
                              {isCurrent
                                ? '(المرحلة الحالية)'
                                : isOut
                                ? '← (انتقال مصرح)'
                                : '🔒 (يتطلب انتقال البلوبرينت)'}
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <select
                        aria-label="حقل الحالة"
                        value={lead.status}
                        disabled={
                          !canUpdateLead || getFieldAccess('leads', 'status') === 'read_only'
                        }
                        onChange={(e) => handleFieldSave({ status: e.target.value as LeadStatus })}
                        className="flex-1 bg-transparent text-[13px] font-bold text-[#0F172A] focus:outline-none disabled:opacity-65 cursor-pointer"
                      >
                        {LEAD_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )}

              {/* City / Country */}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  المدينة / الدولة
                </label>
                <div className="relative flex items-center">
                  <MapPin className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#64748B]" />
                  <input
                    key={`${lead.id}-city`}
                    type="text"
                    defaultValue={lead.city ?? ''}
                    disabled={!canUpdateLead}
                    onBlur={(e) => {
                      if (e.target.value !== (lead.city ?? '')) {
                        handleFieldSave({ city: e.target.value.trim() });
                      }
                    }}
                    className="input-control h-10 w-full bg-[#F8FAFC] pr-9 pl-3 text-[13px] text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                  />
                </div>
              </div>

              {/* Record Owner */}
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  مالك السجل
                </label>
                <div className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 h-10">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[11px] font-bold text-[#FFFFFF]">
                    {lead.assignedToName.trim()[0] ?? 'س'}
                  </span>
                  <select
                    value={lead.assignedToName}
                    disabled={!canUpdateLead}
                    onChange={(e) => handleFieldSave({ assignedToName: e.target.value })}
                    className="flex-1 bg-transparent text-[13px] font-semibold text-[#0F172A] focus:outline-none"
                  >
                    {activeLeadOwners.map((owner) => (
                      <option key={owner} value={owner}>
                        {owner}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </div>
              </div>

              {/* Primary Acquisition Source */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  مصدر الاستقطاب الأساسي
                </label>
                <div className="relative flex items-center">
                  <Megaphone className="pointer-events-none absolute right-3 h-3.5 w-3.5 text-[#2563EB]" />
                  <input
                    key={`${lead.id}-source`}
                    type="text"
                    defaultValue={lead.source ?? ''}
                    disabled={!canUpdateLead}
                    onBlur={(e) => {
                      if (e.target.value !== (lead.source ?? '')) {
                        handleFieldSave({ source: e.target.value.trim() });
                      }
                    }}
                    className="input-control h-10 w-full bg-[#F8FAFC] pr-9 pl-3 text-[13px] text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                  />
                </div>
              </div>

              {/* Tenant Custom Fields (FLS-aware) */}
              {leadCustomFields.map((cf) => {
                const access = getFieldAccess('leads', cf.fieldKey);
                if (access === 'hidden') return null;
                const currentVal = lead.customValues?.[cf.fieldKey] ?? '';
                const disabled = !canUpdateLead || access !== 'read_write';

                return (
                  <div key={cf.id}>
                    <label className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] mb-1">
                      <span>
                        {cf.label}
                        {cf.required && <span className="text-[#F43F5E]"> *</span>}
                      </span>
                      {access === 'read_only' && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[#D97706]">
                          <Lock className="h-2.5 w-2.5" /> للقراءة فقط
                        </span>
                      )}
                    </label>
                    {cf.fieldType === 'select' && cf.options ? (
                      <select
                        value={String(currentVal)}
                        disabled={disabled}
                        onChange={(e) => handleCustomFieldChange(cf.fieldKey, e.target.value)}
                        className="input-control h-10 w-full bg-[#F8FAFC] px-3 text-[13px] text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                      >
                        <option value="">اختر...</option>
                        {cf.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        key={`${lead.id}-${cf.fieldKey}`}
                        type={cf.fieldType === 'number' ? 'number' : 'text'}
                        defaultValue={String(currentVal)}
                        disabled={disabled}
                        onBlur={(e) => handleCustomFieldChange(cf.fieldKey, e.target.value)}
                        className="input-control h-10 w-full bg-[#F8FAFC] px-3 text-[13px] text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                      />
                    )}
                  </div>
                );
              })}

              {/* Internal Notes */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  الملاحظات والتوجيهات الداخلية
                </label>
                <textarea
                  key={`${lead.id}-notes`}
                  rows={3}
                  defaultValue={lead.notes ?? ''}
                  disabled={!canUpdateLead}
                  onBlur={(e) => {
                    if (e.target.value !== (lead.notes ?? '')) {
                      handleFieldSave({ notes: e.target.value.trim() });
                    }
                  }}
                  placeholder="أضف ملاحظات المتابعة والتوجيهات الداخلية للفريق..."
                  className="input-control w-full bg-[#F8FAFC] p-3 text-[13px] leading-relaxed text-[#0F172A] focus:bg-[#FFFFFF] disabled:opacity-70"
                />
              </div>
            </div>
          </section>

          {/* Card 2: Touchpoints & Email Timeline Tabs */}
          <section className="card-surface rounded-lg bg-[#FFFFFF] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTimelineTab('touchpoints')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors ${
                    activeTimelineTab === 'touchpoints'
                      ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  <Tag className="h-4 w-4" />
                  <span>نقاط الدخول والحملات ({leadTouchpoints.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTimelineTab('email')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors ${
                    activeTimelineTab === 'email'
                      ? 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  <Mail className="h-4 w-4" />
                  <span>البريد الإلكتروني ({emailMessages.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTimelineTab('calls')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-bold transition-colors ${
                    activeTimelineTab === 'calls'
                      ? 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                      : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                  }`}
                >
                  <Phone className="h-4 w-4" />
                  <span>
                    المكالمات (
                    {
                      getCallLogsForRecord({
                        recordId: lead.id,
                        leadUniqueId: lead.unique_id,
                        phone: lead.phone,
                      }).length
                    }
                    )
                  </span>
                </button>
              </div>

              {activeTimelineTab === 'touchpoints' && (
                <button
                  type="button"
                  onClick={() => setTpFormOpen((prev) => !prev)}
                  className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[12px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>تسجيل دخول جديد</span>
                </button>
              )}
            </div>

            {activeTimelineTab === 'email' ? (
              <div className="p-4">
                <EntityEmailTimelineTab
                  orgId={currentOrgId}
                  leadUid={lead.unique_id}
                  leadId={lead.id}
                  customerName={lead.fullName}
                  customerEmail={lead.email}
                  companyName={lead.company}
                />
              </div>
            ) : activeTimelineTab === 'calls' ? (
              <div className="p-4">
                <RecordCallLogsPanel
                  recordId={lead.id}
                  recordType="lead"
                  recordName={lead.fullName}
                  leadUniqueId={lead.unique_id}
                  phone={lead.phone}
                  companyName={lead.company}
                />
              </div>
            ) : (
              <>
                {tpFormOpen && (
                  <form
                    onSubmit={handleAddTouchpoint}
                    className="border-b border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                      <select
                        value={tpChannel}
                        onChange={(e) => setTpChannel(e.target.value as TouchpointChannel)}
                        className="input-control h-8 px-2 text-[12px]"
                      >
                        {TOUCHPOINT_CHANNELS.map((ch) => (
                          <option key={ch} value={ch}>
                            {ch}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={tpCampaign}
                        onChange={(e) => setTpCampaign(e.target.value)}
                        placeholder="اسم الحملة الإعلانية"
                        className="input-control h-8 px-2.5 text-[12px]"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={tpAdId}
                        onChange={(e) => setTpAdId(e.target.value)}
                        placeholder="Ad ID (ad_89214)"
                        className="input-control h-8 px-2.5 text-[12px] tabular-nums"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={tpUtmSource}
                        onChange={(e) => setTpUtmSource(e.target.value)}
                        placeholder="مصدر UTM (meta_lead_ad)"
                        className="input-control h-8 px-2.5 text-[12px]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={tpSummary}
                        onChange={(e) => setTpSummary(e.target.value)}
                        placeholder="ملخص التفاعل أو رابط الصفحة..."
                        className="input-control h-8 flex-1 min-w-[200px] px-2.5 text-[12px]"
                      />
                      <button
                        type="button"
                        onClick={() => setTpFormOpen(false)}
                        className="h-8 rounded border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#475569]"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={!tpCampaign.trim() && !tpSummary.trim()}
                        className="h-8 rounded bg-[#2563EB] px-3 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                      >
                        حفظ نقطة الدخول
                      </button>
                    </div>
                  </form>
                )}

                {leadTouchpoints.length === 0 ? (
                  <div className="p-6 text-center text-[13px] text-[#64748B]">
                    لا توجد نقاط دخول مسجلة بعد لهذا العميل.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-right text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-semibold text-[#64748B]">
                          <th className="px-4 py-2.5 whitespace-nowrap">التاريخ والوقت</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">القناة</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">اسم الحملة الإعلانية</th>
                          <th className="px-3 py-2.5 whitespace-nowrap">معرف الإعلان (Ad ID)</th>
                          <th className="px-4 py-2.5 whitespace-nowrap">مصدر UTM</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {leadTouchpoints.map((tp) => {
                          const badgeCls =
                            TOUCHPOINT_BADGE_STYLE[tp.channel] ??
                            'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155]';
                          return (
                            <tr key={tp.id} className="hover:bg-[#F8FAFC]">
                              <td className="px-4 py-3 whitespace-nowrap text-[#475569] tabular-nums">
                                {tp.occurredAt}
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  <span>{tp.channel}</span>
                                </span>
                              </td>
                              <td className="px-3 py-3 font-semibold text-[#0F172A]">
                                {tp.campaign || tp.summary}
                              </td>
                              <td
                                className="px-3 py-3 font-mono text-[12px] text-[#64748B] tabular-nums"
                                dir="ltr"
                              >
                                {tp.adId || '—'}
                              </td>
                              <td className="px-4 py-3 font-mono text-[12px] text-[#64748B]" dir="ltr">
                                {tp.utmSource || 'direct'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* LEFT ACTION COLUMN (35% -> 4 cols): Tasks TOP + WhatsApp/Meta Live Chat BELOW */}
        <div className="lg:col-span-4 space-y-4">
          {/* TOP CARD: Upcoming Tasks & Activities */}
          <section className="card-surface rounded-lg bg-[#FFFFFF] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-bold text-[#0F172A]">المهام والأنشطة القادمة</h2>
                <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 text-[11px] font-bold text-[#2563EB] tabular-nums">
                  {openTasksCount} نشطة
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTaskFormOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة مهمة</span>
              </button>
            </div>

            {taskFormOpen && (
              <form
                onSubmit={handleAddTask}
                className="rounded-md border border-[#BFDBFE] bg-[#F8FAFC] p-3 space-y-2"
              >
                <input
                  ref={taskInputRef}
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="عنوان مهمة المتابعة..."
                  className="input-control h-8 w-full px-2.5 text-[12px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as CrmTask['priority'])}
                    className="input-control h-8 px-2 text-[12px]"
                  >
                    <option value="عالية">أولوية عالية</option>
                    <option value="متوسطة">أولوية متوسطة</option>
                    <option value="منخفضة">أولوية منخفضة</option>
                  </select>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="input-control h-8 px-2 text-[12px] tabular-nums"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskFormOpen(false)}
                    className="h-7 rounded border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-[11px] font-medium text-[#475569]"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={!taskTitle.trim()}
                    className="h-7 rounded bg-[#2563EB] px-3 text-[11px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                  >
                    حفظ المهمة
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2.5">
              {leadTasks.length === 0 ? (
                <p className="rounded-md border border-dashed border-[#E2E8F0] p-4 text-center text-[12px] text-[#64748B]">
                  لا توجد مهام مجدولة لهذا العميل حالياً.
                </p>
              ) : (
                leadTasks.map((task) => {
                  const done = task.status === 'مكتملة';
                  const priorityBadge =
                    task.priority === 'عالية'
                      ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#E11D48]'
                      : task.priority === 'متوسطة'
                      ? 'border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]'
                      : 'border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]';

                  return (
                    <div
                      key={task.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC]/70 p-3 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => void toggleTaskStatus(task.id)}
                          aria-label={`تحديد المهمة ${task.title}`}
                          className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p
                            className={`text-[13px] font-semibold leading-snug ${
                              done ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                              <Clock className="h-3 w-3" />
                              {task.dueDate}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${priorityBadge}`}
                            >
                              أولوية {task.priority}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => void toggleTaskStatus(task.id)}
                          className={`inline-flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-semibold transition-colors ${
                            done
                              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                              : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]'
                          }`}
                        >
                          <span>{done ? 'مكتملة ✓' : 'إكمال بنقرة ✓'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* BOTTOM CARD: Unified Omnichannel Conversation (WhatsApp / Meta / Email) */}
          <section className="card-surface rounded-lg bg-[#FFFFFF] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                    chatChannel === 'email' ? 'bg-[#2563EB]' : 'bg-[#10B981]'
                  }`}
                />
                <h2 className="text-[13px] font-bold text-[#0F172A] truncate">
                  {chatChannel === 'email'
                    ? 'سجل رسائل البريد الإلكتروني (IMAP/SMTP)'
                    : 'المحادثة المباشرة الموحدة'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  value={chatChannel}
                  onChange={(e) => setChatChannel(e.target.value as InboxMessage['channel'])}
                  aria-label="قناة المحادثة الموحدة"
                  className="h-7 rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-2 text-[11px] font-semibold text-[#334155]"
                >
                  <option value="whatsapp">واتساب</option>
                  <option value="instagram">إنستغرام</option>
                  <option value="messenger">ماسنجر</option>
                  <option value="email">بريد</option>
                </select>
                <button
                  type="button"
                  onClick={() => openInboxForLead(lead.id)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] shrink-0"
                >
                  <span>المحادثة الكاملة</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </div>

            {chatChannel === 'email' ? (
              <>
                {/* Email Messages Stream */}
                <div className="max-h-[340px] min-h-[210px] overflow-y-auto p-3.5 space-y-2.5 bg-[#F8FAFC]/60">
                  {emailMessages.length === 0 ? (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 text-[12px] text-[#475569]">
                      لا توجد رسائل بريد إلكتروني مسجلة بعد — استخدم نموذج الإرسال بالأسفل لإرسال رسالة عبر SMTP.
                    </div>
                  ) : (
                    emailMessages.map((em) => {
                      const isOutbound = em.direction === 'outbound';
                      return (
                        <div
                          key={em.id}
                          className={`rounded-xl border p-3 text-[12px] space-y-1.5 ${
                            isOutbound
                              ? 'border-[#BFDBFE] bg-[#EFF6FF]/60'
                              : 'border-[#E2E8F0] bg-[#FFFFFF]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                isOutbound
                                  ? 'bg-[#2563EB] text-[#FFFFFF]'
                                  : 'bg-[#F1F5F9] text-[#334155]'
                              }`}
                            >
                              {isOutbound ? 'صادر (SMTP)' : 'وارد (IMAP)'}
                            </span>
                            <span className="text-[10px] text-[#64748B] tabular-nums" dir="ltr">
                              {new Date(em.created_at).toLocaleString('ar-SA', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="font-bold text-[#0F172A]">{em.subject}</p>
                          <p className="text-[11px] text-[#64748B]">
                            <span>من: </span>
                            <span className="font-mono" dir="ltr">
                              {em.from_email}
                            </span>
                            {' • '}
                            <span>إلى: </span>
                            <span className="font-mono" dir="ltr">
                              {em.to_email}
                            </span>
                          </p>
                          <p className="text-[#334155] whitespace-pre-line leading-relaxed border-t border-[#E2E8F0]/70 pt-1.5">
                            {em.body_text}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Email Send Form (إلى، الموضوع، النص) */}
                <form
                  onSubmit={handleSendWidgetEmail}
                  className="border-t border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2"
                >
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-0.5">
                      إلى (البريد الإلكتروني)
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      placeholder="client@company.sa"
                      aria-label="إلى"
                      className="input-control h-8 w-full px-2.5 text-[12px] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-0.5">
                      الموضوع
                    </label>
                    <input
                      type="text"
                      required
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="موضوع الرسالة..."
                      aria-label="الموضوع"
                      className="input-control h-8 w-full px-2.5 text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#475569] mb-0.5">
                      النص
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder="اكتب نص رسالة البريد الإلكتروني..."
                      aria-label="النص"
                      className="input-control w-full p-2 text-[12px] leading-relaxed"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <select
                      value={chatChannel}
                      onChange={(e) => setChatChannel(e.target.value as InboxMessage['channel'])}
                      aria-label="قناة الرد المباشر"
                      className="input-control h-8 px-2 text-[11px] shrink-0"
                    >
                      <option value="whatsapp">واتساب</option>
                      <option value="instagram">إنستغرام</option>
                      <option value="messenger">ماسنجر</option>
                      <option value="email">بريد</option>
                    </select>
                    <button
                      type="submit"
                      disabled={emailSending || !emailTo.trim() || !emailSubject.trim() || !emailBody.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#2563EB] px-3 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{emailSending ? 'جاري الإرسال...' : 'إرسال البريد'}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                {/* Conversation Stream */}
                <div className="max-h-[340px] min-h-[210px] overflow-y-auto p-3.5 space-y-3 bg-[#F8FAFC]/60">
                  {leadMessages.length === 0 ? (
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 text-[12px] text-[#475569]">
                      {lead.lastMessageSnippet ||
                        'لا توجد رسائل مسجلة بعد — أرسل ردك الأول من الأسفل أو اختر أحد قوالب "/".'}
                    </div>
                  ) : (
                    [...leadMessages].reverse().map((msg) => {
                      const outbound = msg.direction === 'outbound';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${outbound ? 'items-start' : 'items-end'}`}
                        >
                          <div
                            className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-[12px] leading-relaxed ${
                              outbound
                                ? 'bg-[#2563EB] text-[#FFFFFF]'
                                : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]'
                            }`}
                          >
                            <p>{msg.body}</p>
                          </div>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#64748B] tabular-nums">
                            {outbound && <CheckCheck className="h-3 w-3 text-[#2563EB]" />}
                            <span>{msg.timestampLabel}</span>
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Quick Reply Chips + Composer */}
                <div className="border-t border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                  {showSlashPalette && (
                    <div className="flyout-surface rounded-md p-1.5 space-y-1">
                      {activeQuickReplies.map((qr) => (
                        <button
                          key={qr.command}
                          type="button"
                          onClick={() => setChatText(qr.template)}
                          className="flex w-full items-center justify-between rounded px-2 py-1 text-right text-[11px] hover:bg-[#EFF6FF]"
                        >
                          <span className="font-bold text-[#2563EB]">{qr.command}</span>
                          <span className="text-[#475569]">{qr.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeQuickReplies.map((qr) => (
                      <button
                        key={qr.command}
                        type="button"
                        onClick={() => setChatText(qr.template)}
                        className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]"
                      >
                        {qr.command}
                      </button>
                    ))}
                  </div>

                  <InChatAiCopilot
                    conversationKey={lead.unique_id || lead.id}
                    entityType="leads"
                    entityId={lead.id}
                    entityName={lead.fullName}
                    channel={chatChannel}
                    messages={[...leadMessages].reverse().map((m) => ({
                      direction: m.direction,
                      body: m.body,
                      senderName: m.senderName,
                      timestampLabel: m.timestampLabel,
                    }))}
                    fallbackSnippet={lead.lastMessageSnippet}
                    onInsertDraft={(draft) => setChatText(draft)}
                    compact
                  />

                  <form onSubmit={handleSendChat} className="flex items-center gap-2">
                    <select
                      value={chatChannel}
                      onChange={(e) => setChatChannel(e.target.value as InboxMessage['channel'])}
                      aria-label="قناة الرد المباشر"
                      className="input-control h-9 px-2 text-[11px] shrink-0"
                    >
                      <option value="whatsapp">واتساب</option>
                      <option value="instagram">إنستغرام</option>
                      <option value="messenger">ماسنجر</option>
                      <option value="email">بريد</option>
                    </select>
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="اكتب رداً سريعاً ومباشراً عبر واتساب..."
                      aria-label="اكتب رداً سريعاً"
                      className="input-control h-9 flex-1 min-w-0 px-3 text-[12px]"
                    />
                    <button
                      type="submit"
                      disabled={!chatText.trim()}
                      aria-label="إرسال الرد"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-[#059669] text-[#FFFFFF] hover:bg-[#047857] disabled:opacity-50 shrink-0"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Convert Lead Modal */}
      <ConvertLeadModal
        lead={convertOpen ? lead : null}
        onClose={() => setConvertOpen(false)}
        onConverted={({ lead: convertedLead, dealId }) => {
          setToastBanner(
            dealId
              ? `تم تحويل العميل (${convertedLead.unique_id}) إلى جهة اتصال وحساب وصفقة جديدة مع ترحيل كافة نقاط التماس.`
              : `تم تحويل العميل (${convertedLead.unique_id}) إلى جهة اتصال مع ترحيل كافة نقاط التماس.`
          );
        }}
      />

      {/* Active Blueprint Governance Gate Modal (During Requirements) */}
      <LeadBlueprintTransitionModal
        open={Boolean(pendingTransitionGate)}
        lead={lead}
        blueprint={activeLeadBlueprint}
        transition={pendingTransitionGate?.transition ?? null}
        fromStage={pendingTransitionGate?.fromStage ?? null}
        toStage={pendingTransitionGate?.toStage ?? null}
        onClose={() => setPendingTransitionGate(null)}
        onConfirmTransition={({ fieldValues, notes, checklistCompleted }) => {
          if (!pendingTransitionGate) return;
          const basePatch = mapBlueprintStageToLeadPatch(lead, pendingTransitionGate.toStage);
          const mergedCustomValues = {
            ...(lead.customValues ?? {}),
            ...(basePatch.customValues ?? {}),
            ...fieldValues,
          };
          handleFieldSave({
            ...basePatch,
            customValues: mergedCustomValues,
          });
          const summaryParts = [
            `تنفيذ انتقال: ${pendingTransitionGate.transition.name} (${pendingTransitionGate.fromStage.title} ← ${pendingTransitionGate.toStage.title})`,
            notes ? `ملاحظة: ${notes}` : '',
            checklistCompleted.length > 0 ? `بنود التحقق: ${checklistCompleted.join(' ، ')}` : '',
          ].filter(Boolean);
          void addLeadTouchpoint(lead.id, {
            channel: 'موقع ويب',
            eventType: `انتقال بلوبرينت: ${pendingTransitionGate.transition.name}`,
            campaign: activeLeadBlueprint?.name || 'مسار البلوبرينت',
            summary: summaryParts.join(' — '),
          });
          if (pendingTransitionGate.toStage.category === 'won' && !lead.converted) {
            setConvertOpen(true);
          }
          setToastBanner(
            `تم استيفاء شروط البلوبرينت وتنفيذ "${pendingTransitionGate.transition.name}" إلى مرحلة "${pendingTransitionGate.toStage.title}".`
          );
          setPendingTransitionGate(null);
        }}
      />
    </div>
  );
};
