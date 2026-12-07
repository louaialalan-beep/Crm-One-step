import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  CheckCircle2,
  Clock,
  Edit3,
  Mail,
  MessageCircle,
  Pause,
  PhoneCall,
  Play,
  Plus,
  Repeat,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type {
  Cadence,
  CadenceStep,
  CadenceStepChannel,
  CadenceTargetModule,
  CadenceTriggerRule,
} from '../types/crm';
import {
  CADENCE_CHANNEL_LABELS,
  CADENCE_MODULE_LABELS,
  computeCadenceMetrics,
} from '../utils/cadencesLogic';
import { CadenceStepModal } from '../components/cadences/CadenceStepModal';
import { CadenceEnrollModal } from '../components/cadences/CadenceEnrollModal';

const TRIGGER_VALUE_SUGGESTIONS: Record<CadenceTargetModule, string[]> = {
  leads: ['جديد', 'تم التواصل', 'مؤهل للتحويل'],
  contacts: ['عميل نشط', 'بانتظار عرض سعر', 'عميل متكرر (VIP)'],
  deals: ['تأهيل مبدئي', 'تحديد الاحتياج', 'عرض سعر', 'تفاوض'],
};

export const CadencesPage: React.FC = () => {
  const {
    cadences,
    cadenceEnrollments,
    leads,
    contacts,
    deals,
    quickReplies,
    currentOrganization,
    createCadence,
    toggleCadenceStatus,
    deleteCadence,
    addCadenceStep,
    updateCadenceStep,
    deleteCadenceStep,
    moveCadenceStep,
    updateCadenceTrigger,
    updateCadenceExitRules,
    enrollEntitiesInCadence,
    updateEnrollmentStatus,
    advanceEnrollmentStep,
    simulateEnrollmentReply,
    exitEntityFromCadence,
  } = useCrm();

  const [selectedCadenceId, setSelectedCadenceId] = useState<string>(cadences[0]?.id ?? '');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [detailTab, setDetailTab] = useState<'timeline' | 'enrollments'>('timeline');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals & Inline Editors
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newModule, setNewModule] = useState<CadenceTargetModule>('leads');

  const [stepModalOpen, setStepModalOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<CadenceStep | null>(null);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);

  const [editingTrigger, setEditingTrigger] = useState(false);
  const [draftTrigger, setDraftTrigger] = useState<CadenceTriggerRule | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3800);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    if (cadences.length > 0 && !cadences.some((c) => c.id === selectedCadenceId)) {
      setSelectedCadenceId(cadences[0].id);
    }
  }, [cadences, selectedCadenceId]);

  const filteredCadences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cadences.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q) ||
        CADENCE_MODULE_LABELS[c.targetModule].toLowerCase().includes(q)
      );
    });
  }, [cadences, searchQuery, statusFilter]);

  const selectedCadence: Cadence | null = useMemo(
    () => cadences.find((c) => c.id === selectedCadenceId) ?? cadences[0] ?? null,
    [cadences, selectedCadenceId]
  );

  const globalStats = useMemo(() => {
    const activeCadences = cadences.filter((c) => c.status === 'active').length;
    const totalEnrolled = cadenceEnrollments.length;
    const totalReplied = cadenceEnrollments.filter(
      (e) => e.replied || e.status === 'replied'
    ).length;
    const avgReplyRate =
      totalEnrolled > 0 ? Math.round((totalReplied / totalEnrolled) * 100) : 0;
    return { activeCadences, totalEnrolled, avgReplyRate };
  }, [cadenceEnrollments, cadences]);

  const selectedMetrics = useMemo(
    () =>
      selectedCadence
        ? computeCadenceMetrics(selectedCadence.id, cadenceEnrollments)
        : null,
    [cadenceEnrollments, selectedCadence]
  );

  const selectedEnrollments = useMemo(() => {
    if (!selectedCadence) return [];
    return cadenceEnrollments
      .filter((e) => e.cadence_id === selectedCadence.id)
      .sort((a, b) => b.enrolled_at.localeCompare(a.enrolled_at));
  }, [cadenceEnrollments, selectedCadence]);

  const orderedSteps = useMemo(() => {
    if (!selectedCadence) return [];
    return [...selectedCadence.steps].sort((a, b) => a.order - b.order);
  }, [selectedCadence]);

  const nextDefaultDay = useMemo(() => {
    if (orderedSteps.length === 0) return 0;
    const lastDay = orderedSteps[orderedSteps.length - 1]?.dayOffset ?? 0;
    return lastDay === 0 ? 1 : lastDay + 2;
  }, [orderedSteps]);

  const handleCreateCadence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = await createCadence({
      name: newName.trim(),
      description: newDesc.trim() || undefined,
      targetModule: newModule,
    });
    setSelectedCadenceId(created.id);
    setNewName('');
    setNewDesc('');
    setCreateModalOpen(false);
    setToastMessage(`تم إنشاء تسلسل المتابعة "${created.name}" بنجاح.`);
  };

  const handleOpenEditTrigger = () => {
    if (!selectedCadence) return;
    setDraftTrigger({ ...selectedCadence.triggerRule });
    setEditingTrigger(true);
  };

  const handleSaveTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCadence || !draftTrigger) return;
    const fieldLabel =
      draftTrigger.targetModule === 'leads'
        ? 'Lead Stage'
        : draftTrigger.targetModule === 'deals'
          ? 'Deal Stage'
          : 'Contact Status';
    const computedLabel =
      draftTrigger.mode === 'manual_only'
        ? `إدراج يدوي — ${CADENCE_MODULE_LABELS[draftTrigger.targetModule]}`
        : `${fieldLabel} == ${draftTrigger.value}`;

    await updateCadenceTrigger(selectedCadence.id, {
      ...draftTrigger,
      label: computedLabel,
    });
    setEditingTrigger(false);
    setToastMessage('تم تحديث قاعدة الدخول والتشغيل التلقائي بنجاح.');
  };

  const renderStepChannelBadge = (channel: CadenceStepChannel) => {
    if (channel === 'whatsapp') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857] whitespace-nowrap">
          <MessageCircle className="h-3 w-3" />
          <span>{CADENCE_CHANNEL_LABELS[channel]}</span>
        </span>
      );
    }
    if (channel === 'call_task') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B45309] whitespace-nowrap">
          <PhoneCall className="h-3 w-3" />
          <span>{CADENCE_CHANNEL_LABELS[channel]}</span>
        </span>
      );
    }
    if (channel === 'email') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap">
          <Mail className="h-3 w-3" />
          <span>{CADENCE_CHANNEL_LABELS[channel]}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-[#C7D2FE] bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#4338CA] whitespace-nowrap">
        <BellRing className="h-3 w-3" />
        <span>{CADENCE_CHANNEL_LABELS[channel]}</span>
      </span>
    );
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Flush Header Strip */}
      <header className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
              <Repeat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[20px] font-bold text-[#0F172A] leading-tight">
                  تسلسلات المتابعة الآلية
                </h1>
                <span
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-[#475569]"
                  dir="ltr"
                >
                  Sales Cadences
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#64748B]">
                أتمتة متابعة العملاء عبر واتساب، المكالمات، والبريد الإلكتروني مع قواعد خروج ذكي معزولة لمؤسسة{' '}
                <strong className="text-[#334155]">{currentOrganization.name}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Compact KPI Strip */}
            <div className="hidden sm:flex items-center divide-x divide-x-reverse divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12px]">
              <div className="pl-3">
                <span className="text-[#64748B] ml-1">النشطة:</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {globalStats.activeCadences}/{cadences.length}
                </span>
              </div>
              <div className="px-3">
                <span className="text-[#64748B] ml-1">المسجلون:</span>
                <span className="font-bold text-[#0F172A] tabular-nums">
                  {globalStats.totalEnrolled}
                </span>
              </div>
              <div className="pr-3">
                <span className="text-[#64748B] ml-1">معدل الرد:</span>
                <span className="font-bold text-[#059669] tabular-nums">
                  {globalStats.avgReplyRate}%
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>تسلسل جديد</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-[13px] font-medium text-[#065F46]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="إغلاق الإشعار"
            className="text-[#059669] hover:text-[#065F46]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* MAIN 2-COLUMN WORKSPACE: Right Column (30%) Cadences List | Left Column (70%) Sequence Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* RIGHT COLUMN (30% -> 4 cols in 12-col RTL grid) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-4 lg:self-start rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
          <div className="border-b border-[#E2E8F0] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-bold text-[#0F172A]">
                قائمة التسلسلات ({filteredCadences.length})
              </h2>
              <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-[11px]">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'active', label: 'نشط' },
                    { id: 'paused', label: 'متوقف' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded px-2 py-0.5 font-semibold whitespace-nowrap transition-colors ${
                      statusFilter === tab.id
                        ? 'bg-[#FFFFFF] text-[#2563EB] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في تسلسلات المتابعة..."
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pr-8 pl-3 text-[12px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-[#F1F5F9]">
            {filteredCadences.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-[#64748B]">
                لا توجد تسلسلات مطابقة لخيارات البحث الحالية.
              </div>
            ) : (
              filteredCadences.map((cadence) => {
                const isSelected = selectedCadence?.id === cadence.id;
                const m = computeCadenceMetrics(cadence.id, cadenceEnrollments);
                const isActive = cadence.status === 'active';

                return (
                  <div
                    key={cadence.id}
                    onClick={() => {
                      setSelectedCadenceId(cadence.id);
                      setEditingTrigger(false);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedCadenceId(cadence.id);
                        setEditingTrigger(false);
                      }
                    }}
                    className={`p-3.5 transition-colors cursor-pointer space-y-2.5 ${
                      isSelected
                        ? 'bg-[#EFF6FF]/75'
                        : 'bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <p
                          className={`text-[13px] font-bold leading-snug ${
                            isSelected ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                          }`}
                        >
                          {cadence.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#64748B]">
                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-medium text-[#475569]">
                            {CADENCE_MODULE_LABELS[cadence.targetModule]}
                          </span>
                          <span className="tabular-nums">{cadence.steps.length} خطوات</span>
                        </div>
                      </div>

                      {/* Accessible Status Toggle Switch */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isActive}
                        aria-label={`تبديل حالة ${cadence.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleCadenceStatus(cadence.id);
                          setToastMessage(
                            isActive
                              ? `تم إيقاف تسلسل "${cadence.name}" مؤقتاً.`
                              : `تم تفعيل تسلسل "${cadence.name}".`
                          );
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          isActive ? 'bg-[#059669]' : 'bg-[#CBD5E1]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-[#FFFFFF] shadow-2xs transition-transform ${
                            isActive ? '-translate-x-4.5' : '-translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Enrolled Count & Reply Rate % */}
                    <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-[#475569] tabular-nums">
                          <Users className="h-3.5 w-3.5 text-[#64748B]" />
                          <span>المسجلون:</span>
                          <strong className="text-[#0F172A]">{m.enrolledCount}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#475569] tabular-nums">
                          <span>معدل الرد:</span>
                          <strong className="text-[#059669]">{m.replyRatePct}%</strong>
                        </span>
                      </div>

                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-[#ECFDF5] text-[#047857]'
                            : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        {isActive ? 'نشط' : 'متوقف'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* LEFT COLUMN (70% -> 8 cols in 12-col RTL grid) */}
        <main className="lg:col-span-8 space-y-4 min-w-0">
          {!selectedCadence || !selectedMetrics ? (
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center space-y-3">
              <p className="text-[15px] font-bold text-[#0F172A]">
                اختر تسلسلاً من القائمة أو أنشئ تسلسل متابعة جديد
              </p>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
              >
                <Plus className="h-4 w-4" />
                <span>إنشاء تسلسل متابعة</span>
              </button>
            </section>
          ) : (
            <>
              {/* Selected Cadence Overview & Tabs Header */}
              <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[18px] font-bold text-[#0F172A]">
                        {selectedCadence.name}
                      </h2>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          selectedCadence.status === 'active'
                            ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                        }`}
                      >
                        {selectedCadence.status === 'active' ? 'يعمل تلقائياً' : 'متوقف مؤقتاً'}
                      </span>
                    </div>
                    {selectedCadence.description && (
                      <p className="text-[12px] text-[#64748B] leading-relaxed">
                        {selectedCadence.description}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEnrollModalOpen(true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>إدراج سجلات يدوياً</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingStep(null);
                        setStepModalOpen(true);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة خطوة</span>
                    </button>

                    {cadences.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const removedName = selectedCadence.name;
                          await deleteCadence(selectedCadence.id);
                          setToastMessage(`تم حذف التسلسل "${removedName}".`);
                        }}
                        title="حذف التسلسل"
                        aria-label={`حذف تسلسل ${selectedCadence.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Single-Row Metrics + Sub-Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
                  <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                    <button
                      type="button"
                      onClick={() => setDetailTab('timeline')}
                      className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        detailTab === 'timeline'
                          ? 'bg-[#FFFFFF] text-[#2563EB] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      المسار والخطوات ({orderedSteps.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab('enrollments')}
                      className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        detailTab === 'enrollments'
                          ? 'bg-[#FFFFFF] text-[#2563EB] shadow-2xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      المسجلون في التسلسل ({selectedMetrics.enrolledCount})
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[12px] tabular-nums">
                    <span className="text-[#475569]">
                      قيد المتابعة:{' '}
                      <strong className="text-[#2563EB]">{selectedMetrics.activeCount}</strong>
                    </span>
                    <span className="text-[#475569]">
                      ردّوا بنجاح:{' '}
                      <strong className="text-[#059669]">{selectedMetrics.repliedCount}</strong>
                    </span>
                    <span className="text-[#475569]">
                      معدل الرد:{' '}
                      <strong className="text-[#059669]">{selectedMetrics.replyRatePct}%</strong>
                    </span>
                  </div>
                </div>
              </section>

              {detailTab === 'timeline' ? (
                <div className="space-y-4">
                  {/* 1. TRIGGER / ENTRY RULE CARD */}
                  <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
                          <Zap className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-[14px] font-bold text-[#0F172A]">
                            قاعدة الدخول والإدراج (Trigger / Entry Rule)
                          </h3>
                          <p className="text-[11px] text-[#64748B]">
                            تحديد متى يدخل العميل تلقائياً أو عبر الإدراج اليدوي الجماعي من الجداول
                          </p>
                        </div>
                      </div>

                      {!editingTrigger && (
                        <button
                          type="button"
                          onClick={handleOpenEditTrigger}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-[12px] font-semibold text-[#334155] hover:bg-[#F1F5F9] whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>تعديل القاعدة</span>
                        </button>
                      )}
                    </div>

                    {editingTrigger && draftTrigger ? (
                      <form
                        onSubmit={handleSaveTrigger}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                              آلية الإدراج
                            </label>
                            <select
                              value={draftTrigger.mode}
                              onChange={(e) =>
                                setDraftTrigger({
                                  ...draftTrigger,
                                  mode: e.target.value as CadenceTriggerRule['mode'],
                                })
                              }
                              className="h-8 w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2 text-[12px] text-[#0F172A]"
                            >
                              <option value="auto_and_manual">تلقائي + يدوي جماعي</option>
                              <option value="manual_only">إدراج يدوي فقط</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                              الموديول المستهدف
                            </label>
                            <select
                              value={draftTrigger.targetModule}
                              onChange={(e) => {
                                const mod = e.target.value as CadenceTargetModule;
                                setDraftTrigger({
                                  ...draftTrigger,
                                  targetModule: mod,
                                  field:
                                    mod === 'leads'
                                      ? 'status'
                                      : mod === 'deals'
                                        ? 'stage'
                                        : 'contactStatus',
                                  value: TRIGGER_VALUE_SUGGESTIONS[mod][0],
                                });
                              }}
                              className="h-8 w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2 text-[12px] text-[#0F172A]"
                            >
                              <option value="leads">العملاء المحتملون (Leads)</option>
                              <option value="contacts">جهات الاتصال (Contacts)</option>
                              <option value="deals">الصفقات (Deals)</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                              القيمة المطلوبة للشرط
                            </label>
                            <select
                              value={draftTrigger.value}
                              disabled={draftTrigger.mode === 'manual_only'}
                              onChange={(e) =>
                                setDraftTrigger({ ...draftTrigger, value: e.target.value })
                              }
                              className="h-8 w-full rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-2 text-[12px] text-[#0F172A] disabled:opacity-50"
                            >
                              {TRIGGER_VALUE_SUGGESTIONS[draftTrigger.targetModule].map((v) => (
                                <option key={v} value={v}>
                                  {v}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTrigger(false)}
                            className="h-8 rounded-md border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#475569]"
                          >
                            إلغاء
                          </button>
                          <button
                            type="submit"
                            className="h-8 rounded-md bg-[#2563EB] px-3.5 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8]"
                          >
                            حفظ القاعدة
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[12px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-bold text-[#1D4ED8]">
                            {selectedCadence.triggerRule.mode === 'auto_and_manual'
                              ? `إدراج تلقائي: ${selectedCadence.triggerRule.label}`
                              : selectedCadence.triggerRule.label}
                          </span>
                          <span className="text-[#64748B]">
                            أو إدراج يدوي جماعي من جدول العملاء المحتملين وجهات الاتصال
                          </span>
                        </div>
                        <Link
                          to={
                            selectedCadence.targetModule === 'contacts'
                              ? '/contacts'
                              : selectedCadence.targetModule === 'deals'
                                ? '/deals'
                                : '/leads'
                          }
                          className="font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                        >
                          فتح جدول السجلات ←
                        </Link>
                      </div>
                    )}
                  </section>

                  {/* 2. ORDERED STEP-BY-STEP VISUAL SEQUENCE TIMELINE */}
                  <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-bold text-[#0F172A]">
                          الخط الزمني للخطوات المتسلسلة (Sequence Timeline)
                        </h3>
                        <p className="text-[11px] text-[#64748B]">
                          تُنفذ الخطوات بالترتيب المحدد مع توقف فوري عند تحقق أي قاعدة من قواعد الخروج الذكي
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStep(null);
                          setStepModalOpen(true);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-[12px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>+ إضافة خطوة</span>
                      </button>
                    </div>

                    {orderedSteps.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center space-y-2">
                        <p className="text-[13px] font-semibold text-[#334155]">
                          لا توجد خطوات مضافة بعد في هذا التسلسل
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStep(null);
                            setStepModalOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-[#FFFFFF]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>إضافة الخطوة الأولى</span>
                        </button>
                      </div>
                    ) : (
                      <div className="relative pr-5 space-y-3 before:absolute before:right-[15px] before:top-4 before:bottom-4 before:w-px before:bg-[#CBD5E1]">
                        {orderedSteps.map((step, idx) => (
                          <div key={step.id} className="relative">
                            {/* Step Number Node on Spine */}
                            <div
                              className="absolute -right-5 top-4 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#2563EB] text-[11px] font-bold text-[#FFFFFF] tabular-nums shadow-2xs"
                              aria-hidden="true"
                            >
                              {idx + 1}
                            </div>

                            <div className="mr-4 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 hover:border-[#CBD5E1] transition-colors space-y-2.5">
                              {/* Step Header Row */}
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1.5 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#0F172A] tabular-nums">
                                      <Clock className="h-3 w-3 text-[#2563EB]" />
                                      <span>
                                        الخطوة {idx + 1} ({step.timingLabel})
                                      </span>
                                    </span>
                                    {renderStepChannelBadge(step.channel)}
                                  </div>

                                  <h4 className="text-[14px] font-bold text-[#0F172A]">
                                    {step.title}
                                  </h4>
                                  {step.description && (
                                    <p className="text-[12px] text-[#64748B]">
                                      {step.description}
                                    </p>
                                  )}
                                </div>

                                {/* Step Actions */}
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() =>
                                      void moveCadenceStep(selectedCadence.id, step.id, 'up')
                                    }
                                    title="نقل للأعلى"
                                    aria-label={`نقل الخطوة ${idx + 1} للأعلى`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === orderedSteps.length - 1}
                                    onClick={() =>
                                      void moveCadenceStep(selectedCadence.id, step.id, 'down')
                                    }
                                    title="نقل للأسفل"
                                    aria-label={`نقل الخطوة ${idx + 1} للأسفل`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-35 cursor-pointer"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingStep(step);
                                      setStepModalOpen(true);
                                    }}
                                    title="تعديل الخطوة"
                                    aria-label={`تعديل الخطوة ${idx + 1}`}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E2E8F0] px-2 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                                  >
                                    <Edit3 className="h-3 w-3" />
                                    <span>تعديل</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteCadenceStep(selectedCadence.id, step.id);
                                      setToastMessage(`تم حذف الخطوة "${step.title}".`);
                                    }}
                                    title="حذف الخطوة"
                                    aria-label={`حذف الخطوة ${idx + 1}`}
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#64748B] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Step Detail Preview Strip */}
                              {step.templateName && (
                                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-bold text-[#334155]">
                                      القالب المحدد: {step.templateName}
                                    </span>
                                    <span className="text-[#64748B]">جاهز للإرسال الآلي</span>
                                  </div>
                                  {step.messagePreview && (
                                    <p className="text-[11.5px] text-[#475569] leading-relaxed">
                                      «{step.messagePreview}»
                                    </p>
                                  )}
                                </div>
                              )}

                              {step.channel === 'call_task' && step.taskTitle && (
                                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/70 px-3 py-2 text-[12px] text-[#92400E] flex items-center gap-2">
                                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    مهمة اتصال تلقائية للمسؤول:{' '}
                                    <strong>«{step.taskTitle}»</strong>
                                  </span>
                                </div>
                              )}

                              {step.channel === 'status_alert' && step.targetStatusOnTrigger && (
                                <div className="rounded-lg border border-[#C7D2FE] bg-[#EEF2FF]/70 px-3 py-2 text-[12px] text-[#3730A3] flex items-center gap-2">
                                  <BellRing className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    تحديث الحالة المقترح عند عدم الاستجابة:{' '}
                                    <strong>«{step.targetStatusOnTrigger}»</strong>
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* 3. SMART EXIT RULES CARD */}
                  <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-[14px] font-bold text-[#0F172A]">
                          قواعد الخروج الذكي التلقائي (Smart Exit Rules)
                        </h3>
                        <p className="text-[11px] text-[#64748B]">
                          إخراج العميل فوراً من تسلسل المتابعة لمنع الإزعاج وحماية سمعة الرقم عند تحقق أي شرط
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
                      {(
                        [
                          {
                            key: 'exitOnWhatsappOrInstagramReply' as const,
                            title: 'العميل يرد على واتساب/إنستغرام',
                            desc: 'إيقاف كافة الرسائل المجدولة فوراً وتسجيل الاستجابة لرفع معدل الرد %. ',
                          },
                          {
                            key: 'exitOnStageQualifiedOrClosed' as const,
                            title: 'تتغير المرحلة إلى مؤهل/مغلق',
                            desc: 'إخراج السجل تلقائياً فور تأهيل العميل المحتمل للتحويل أو إغلاق الصفقة.',
                          },
                          {
                            key: 'exitOnOptOut' as const,
                            title: 'تفعيل إلغاء الاشتراك (opt_out === true)',
                            desc: 'امتثال فوري لطلب العميل ومنع أي خطوات متابعة مستقبلية تلقائياً.',
                          },
                        ] as const
                      ).map((rule) => {
                        const checked = selectedCadence.exitRules[rule.key];
                        return (
                          <div
                            key={rule.key}
                            className="flex items-center justify-between gap-4 px-4 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-bold text-[#0F172A]">
                                {rule.title}
                              </p>
                              <p className="text-[11.5px] text-[#64748B]">{rule.desc}</p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={checked}
                              aria-label={rule.title}
                              onClick={async () => {
                                await updateCadenceExitRules(selectedCadence.id, {
                                  ...selectedCadence.exitRules,
                                  [rule.key]: !checked,
                                });
                                setToastMessage('تم تحديث قواعد الخروج الذكي للتسلسل.');
                              }}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                checked ? 'bg-[#059669]' : 'bg-[#CBD5E1]'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 rounded-full bg-[#FFFFFF] shadow-2xs transition-transform ${
                                  checked ? '-translate-x-4.5' : '-translate-x-1'
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              ) : (
                /* ENROLLMENTS TAB */
                <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3.5">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#0F172A]">
                        السجلات المدرجة في «{selectedCadence.name}»
                      </h3>
                      <p className="text-[11px] text-[#64748B]">
                        تتبع حي لحالة كل عميل، الخطوة الحالية، وسبب الخروج الذكي
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEnrollModalOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>إدراج سجلات</span>
                    </button>
                  </div>

                  {selectedEnrollments.length === 0 ? (
                    <div className="p-10 text-center space-y-2">
                      <p className="text-[13px] font-semibold text-[#334155]">
                        لا توجد سجلات مدرجة في هذا التسلسل حالياً
                      </p>
                      <p className="text-[12px] text-[#64748B]">
                        يمكنك إدراج سجلات يدوياً الآن أو تحديد صفوف من جدول العملاء المحتملين واختيار «إدراج في تسلسل متابعة».
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-[12px]">
                        <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">السجل</th>
                            <th className="py-2.5 px-3 font-semibold">الخطوة</th>
                            <th className="py-2.5 px-3 font-semibold">الحالة</th>
                            <th className="py-2.5 px-3 font-semibold">تفاصيل / سبب الخروج</th>
                            <th className="py-2.5 px-4 font-semibold text-left">إجراءات</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {selectedEnrollments.map((enr) => {
                            const detailHref =
                              enr.entity_type === 'leads'
                                ? `/leads/${enr.entity_id}`
                                : enr.entity_type === 'contacts'
                                  ? `/contacts/${enr.entity_id}`
                                  : '/deals';

                            return (
                              <tr key={enr.id} className="hover:bg-[#F8FAFC]/80">
                                <td className="py-3 px-4">
                                  <Link
                                    to={detailHref}
                                    className="font-bold text-[#0F172A] hover:text-[#2563EB] block"
                                  >
                                    {enr.entity_name}
                                  </Link>
                                  <span
                                    className="text-[11px] font-mono text-[#64748B] tabular-nums"
                                    dir="ltr"
                                  >
                                    {enr.entity_unique_id || enr.entity_phone || enr.entity_type}
                                  </span>
                                </td>
                                <td className="py-3 px-3 tabular-nums font-semibold text-[#334155]">
                                  الخطوة {enr.current_step_order} / {orderedSteps.length || 1}
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                                      enr.status === 'active'
                                        ? 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                                        : enr.status === 'replied'
                                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                                          : enr.status === 'paused'
                                            ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]'
                                    }`}
                                  >
                                    {enr.status === 'active'
                                      ? 'نشط'
                                      : enr.status === 'replied'
                                        ? 'ردّ العميل (خروج ذكي)'
                                        : enr.status === 'paused'
                                          ? 'متوقف مؤقتاً'
                                          : enr.status === 'completed'
                                            ? 'مكتمل'
                                            : 'خرج من المسار'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-[#64748B]">
                                  {enr.exit_reason || 'بانتظار تنفيذ الخطوة التالية'}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center justify-end gap-1.5">
                                    {enr.status === 'active' && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await advanceEnrollmentStep(enr.id);
                                            setToastMessage(
                                              `تم تنفيذ الخطوة وتقدم "${enr.entity_name}" للخطوة التالية.`
                                            );
                                          }}
                                          className="rounded-md border border-[#E2E8F0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap cursor-pointer"
                                        >
                                          تنفيذ الخطوة
                                        </button>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await simulateEnrollmentReply(enr.id, 'whatsapp');
                                            setToastMessage(
                                              `تم تسجيل رد واتساب من "${enr.entity_name}" وتطبيق الخروج الذكي تلقائياً.`
                                            );
                                          }}
                                          className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-[11px] font-semibold text-[#047857] hover:bg-[#D1FAE5] whitespace-nowrap cursor-pointer"
                                        >
                                          تسجيل رد
                                        </button>
                                      </>
                                    )}
                                    {(enr.status === 'active' || enr.status === 'paused') && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void updateEnrollmentStatus(
                                              enr.id,
                                              enr.status === 'paused' ? 'active' : 'paused'
                                            )
                                          }
                                          title={enr.status === 'paused' ? 'استئناف' : 'إيقاف مؤقت'}
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
                                        >
                                          {enr.status === 'paused' ? (
                                            <Play className="h-3.5 w-3.5 text-[#059669]" />
                                          ) : (
                                            <Pause className="h-3.5 w-3.5 text-[#D97706]" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void exitEntityFromCadence(enr.id)}
                                          title="إخراج من التسلسل"
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#FECDD3] text-[#E11D48] hover:bg-[#FFF1F2] cursor-pointer"
                                        >
                                          <XCircle className="h-3.5 w-3.5" />
                                        </button>
                                      </>
                                    )}
                                    {enr.status !== 'active' && enr.status !== 'paused' && (
                                      <Link
                                        to={detailHref}
                                        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#475569] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#2563EB] whitespace-nowrap transition-colors"
                                      >
                                        عرض السجل
                                      </Link>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {/* Create New Cadence Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-cadence-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 id="create-cadence-title" className="text-[15px] font-bold text-[#0F172A]">
                إنشاء تسلسل متابعة آلي جديد
              </h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="إغلاق"
                className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCadence} className="p-5 space-y-3.5">
              <div>
                <label
                  htmlFor="new-cadence-name"
                  className="block text-[12px] font-semibold text-[#334155] mb-1"
                >
                  اسم تسلسل المتابعة
                </label>
                <input
                  id="new-cadence-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثال: متابعة عروض الأسعار للربع الرابع"
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="new-cadence-module"
                  className="block text-[12px] font-semibold text-[#334155] mb-1"
                >
                  الموديول المستهدف
                </label>
                <select
                  id="new-cadence-module"
                  value={newModule}
                  onChange={(e) => setNewModule(e.target.value as CadenceTargetModule)}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="leads">العملاء المحتملون (Leads)</option>
                  <option value="contacts">جهات الاتصال (Contacts)</option>
                  <option value="deals">الصفقات (Deals)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-cadence-desc"
                  className="block text-[12px] font-semibold text-[#334155] mb-1"
                >
                  وصف مختصر (اختياري)
                </label>
                <textarea
                  id="new-cadence-desc"
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="الهدف من التسلسل والفئة المستهدفة..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-2.5 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[12px] font-semibold text-[#334155]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim()}
                  className="h-9 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  إنشاء التسلسل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Step Add / Edit Modal */}
      <CadenceStepModal
        open={stepModalOpen}
        editingStep={editingStep}
        nextDefaultDay={nextDefaultDay}
        quickReplies={quickReplies}
        onClose={() => {
          setStepModalOpen(false);
          setEditingStep(null);
        }}
        onSave={async (stepData) => {
          if (!selectedCadence) return;
          if (editingStep) {
            await updateCadenceStep(selectedCadence.id, editingStep.id, stepData);
            setToastMessage(`تم تحديث الخطوة "${stepData.title}" بنجاح.`);
          } else {
            await addCadenceStep(selectedCadence.id, stepData);
            setToastMessage(`تمت إضافة الخطوة "${stepData.title}" إلى التسلسل.`);
          }
        }}
      />

      {/* Manual Enroll Modal */}
      <CadenceEnrollModal
        open={enrollModalOpen}
        cadence={selectedCadence}
        leads={leads}
        contacts={contacts}
        deals={deals}
        existingEnrollments={cadenceEnrollments}
        onClose={() => setEnrollModalOpen(false)}
        onConfirmEnroll={async (entities) => {
          if (!selectedCadence) return;
          const res = await enrollEntitiesInCadence(selectedCadence.id, entities);
          setDetailTab('enrollments');
          setToastMessage(
            `تم إدراج ${res.enrolledCount} سجل بنجاح في "${res.cadenceName}"${
              res.skippedAlreadyActive > 0
                ? ` (تم تخطي ${res.skippedAlreadyActive} مدرج مسبقاً)`
                : ''
            }.`
          );
        }}
      />
    </div>
  );
};
