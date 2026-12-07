import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  Columns3,
  ExternalLink,
  Kanban,
  LifeBuoy,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Table2,
  User,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import { ClickToCallButton } from '../components/telephony/ClickToCallButton';
import { RecordCallLogsPanel } from '../components/telephony/RecordCallLogsPanel';
import type {
  CaseCommentVisibility,
  CaseOrigin,
  CasePriority,
  CaseStatus,
  SlaPolicyTargets,
  SupportCase,
} from '../types/crm';
import {
  CASE_PRIORITIES,
  CASE_STATUSES,
  evaluateSlaStatus,
} from '../utils/serviceDeskLogic';
import { QuickCreateCaseModal } from '../components/cases/QuickCreateCaseModal';

type CasesViewMode = 'split' | 'table' | 'kanban';

const ORIGIN_LABELS: Record<CaseOrigin, string> = {
  webform: 'نموذج الويب',
  portal: 'بوابة العملاء',
  whatsapp: 'واتساب',
  meta_chat: 'ميتا / إنستغرام',
  email: 'البريد الإلكتروني',
  phone: 'هاتف',
  manual: 'يدوي',
};

const PRIORITY_STYLES: Record<CasePriority, string> = {
  عاجلة: 'bg-rose-100 text-rose-800 border-rose-200',
  عالية: 'bg-amber-100 text-amber-800 border-amber-200',
  متوسطة: 'bg-blue-100 text-blue-800 border-blue-200',
  منخفضة: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_STYLES: Record<CaseStatus, string> = {
  جديدة: 'bg-blue-50 text-blue-700 border-blue-200',
  'قيد المعالجة': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'بانتظار العميل': 'bg-amber-50 text-amber-700 border-amber-200',
  'تم الحل': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  مغلقة: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const CasesPage: React.FC = () => {
  const {
    cases,
    slaPolicy,
    users,
    currentOrgId,
    updateSupportCase,
    addCaseComment,
    getCaseComments,
    saveSlaPolicy,
  } = useCrm();

  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<CasesViewMode>('split');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<CasePriority | 'all'>('all');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    searchParams.get('caseId') || cases[0]?.id || ''
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [slaModalOpen, setSlaModalOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Composer state for 3-Pane Split View
  const [composerVisibility, setComposerVisibility] = useState<CaseCommentVisibility>('public_reply');
  const [composerBody, setComposerBody] = useState('');
  const [sendingComment, setSendingComment] = useState(false);

  // SLA Policy Editor Modal draft
  const [slaDraftName, setSlaDraftName] = useState(slaPolicy.name);
  const [slaDraftTargets, setSlaDraftTargets] = useState<SlaPolicyTargets>({
    ...slaPolicy.targets_hours,
  });
  const [slaDraftAutoEscalate, setSlaDraftAutoEscalate] = useState(
    slaPolicy.auto_escalate_on_breach
  );
  const [slaDraftOwner, setSlaDraftOwner] = useState(slaPolicy.escalation_owner_name);
  const [slaDraftWarning, setSlaDraftWarning] = useState(slaPolicy.warning_threshold_percent);
  const [toast, setToast] = useState<string | null>(null);

  // Live SLA timer refresh every 30 seconds
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const paramId = searchParams.get('caseId');
    if (paramId && cases.some((c) => c.id === paramId)) {
      setSelectedCaseId(paramId);
      setViewMode('split');
    }
  }, [searchParams, cases]);

  useEffect(() => {
    setSlaDraftName(slaPolicy.name);
    setSlaDraftTargets({ ...slaPolicy.targets_hours });
    setSlaDraftAutoEscalate(slaPolicy.auto_escalate_on_breach);
    setSlaDraftOwner(slaPolicy.escalation_owner_name);
    setSlaDraftWarning(slaPolicy.warning_threshold_percent);
  }, [slaPolicy]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        c.case_number.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.contact_name.toLowerCase().includes(q) ||
        (c.account_name || '').toLowerCase().includes(q) ||
        c.owner_name.toLowerCase().includes(q)
      );
    });
  }, [cases, searchQuery, statusFilter, priorityFilter]);

  const activeCase: SupportCase | null = useMemo(() => {
    return (
      filteredCases.find((c) => c.id === selectedCaseId) ||
      cases.find((c) => c.id === selectedCaseId) ||
      filteredCases[0] ||
      null
    );
  }, [filteredCases, cases, selectedCaseId]);

  const activeCaseComments = useMemo(
    () => (activeCase ? getCaseComments(activeCase.id) : []),
    [activeCase, getCaseComments]
  );

  // KPI summary metrics
  const kpis = useMemo(() => {
    let openCount = 0;
    let atRiskCount = 0;
    let breachedCount = 0;
    for (const c of cases) {
      const ev = evaluateSlaStatus(c, nowTick, slaPolicy.warning_threshold_percent);
      if (!ev.isClosed) {
        openCount += 1;
        if (ev.isBreached) breachedCount += 1;
        else if (ev.isAtRisk) atRiskCount += 1;
      }
    }
    return {
      total: cases.length,
      openCount,
      atRiskCount,
      breachedCount,
    };
  }, [cases, nowTick, slaPolicy.warning_threshold_percent]);

  const handleSelectCase = (caseId: string, switchToSplit = false) => {
    setSelectedCaseId(caseId);
    setSearchParams({ caseId }, { replace: true });
    if (switchToSplit) setViewMode('split');
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCase || !composerBody.trim()) return;
    setSendingComment(true);
    try {
      await addCaseComment({
        case_id: activeCase.id,
        visibility: composerVisibility,
        body: composerBody,
      });
      setComposerBody('');
      showToast(
        composerVisibility === 'internal_note'
          ? 'تمت إضافة ملاحظة داخلية (مخفية عن العميل في البوابة).'
          : 'تم إرسال الرد العام للعميل ومزامنته مع بوابة العملاء.'
      );
    } finally {
      setSendingComment(false);
    }
  };

  const handleSaveSla = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSlaPolicy({
      name: slaDraftName,
      active: true,
      targets_hours: slaDraftTargets,
      auto_escalate_on_breach: slaDraftAutoEscalate,
      escalation_owner_name: slaDraftOwner,
      warning_threshold_percent: slaDraftWarning,
    });
    setSlaModalOpen(false);
    showToast('تم حفظ سياسة SLA وقواعد التصعيد بنجاح.');
  };

  const renderSlaBadge = (sc: SupportCase) => {
    const sla = evaluateSlaStatus(sc, nowTick, slaPolicy.warning_threshold_percent);
    if (sla.isClosed) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap tabular-nums">
          <CheckCircle2 className="w-3 h-3" />
          <span>{sla.labelAr}</span>
        </span>
      );
    }
    if (sla.isBreached) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300 whitespace-nowrap tabular-nums">
          <AlertTriangle className="w-3 h-3" />
          <span>{sla.labelAr}</span>
        </span>
      );
    }
    if (sla.isAtRisk) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 whitespace-nowrap tabular-nums">
          <Clock className="w-3 h-3" />
          <span>{sla.labelAr}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap tabular-nums">
        <Clock className="w-3 h-3 text-blue-600" />
        <span>{sla.labelAr}</span>
      </span>
    );
  };

  const portalUrl = `/portal/${encodeURIComponent(currentOrgId)}`;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Header & KPI Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                الدعم والتذاكر وإدارة SLA (Support Cases)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                متابعة تذاكر العملاء ومؤقتات مستوى الخدمة والتصعيد الآلي والردود المتزامنة مع بوابة العملاء.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Switcher */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                <span>كانبان</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'split'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>عرض ثلاثي</span>
              </button>
            </div>

            <Link
              to={portalUrl}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-teal-600" />
              <span>بوابة العملاء</span>
            </Link>

            <button
              type="button"
              onClick={() => setSlaModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Settings2 className="w-3.5 h-3.5 text-slate-500" />
              <span>إعدادات SLA</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 text-xs font-bold whitespace-nowrap shadow-xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>تذكرة جديدة</span>
            </button>
          </div>
        </div>

        {/* KPI Cards + Filter Bar */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-slate-500">إجمالي التذاكر</p>
            <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">{kpis.total}</p>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-blue-700">تذاكر مفتوحة حالياً</p>
            <p className="text-xl font-extrabold text-blue-900 tabular-nums mt-0.5">{kpis.openCount}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-amber-800">قريبة من انتهاء SLA</p>
            <p className="text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">{kpis.atRiskCount}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-rose-700">تذاكر متجاوزة SLA</p>
            <p className="text-xl font-extrabold text-rose-900 tabular-nums mt-0.5">{kpis.breachedCount}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث برقم التذكرة CS-xxxx، الموضوع، العميل، أو الشركة..."
              className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CaseStatus | 'all')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">جميع الحالات</option>
            {CASE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as CasePriority | 'all')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">جميع الأولويات</option>
            {CASE_PRIORITIES.map((pr) => (
              <option key={pr} value={pr}>
                {pr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* VIEW 1: TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">رقم التذكرة</th>
                  <th className="py-3 px-4">الموضوع</th>
                  <th className="py-3 px-4 whitespace-nowrap">العميل / الحساب</th>
                  <th className="py-3 px-4 whitespace-nowrap">الأولوية</th>
                  <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-4 whitespace-nowrap">مؤقت SLA</th>
                  <th className="py-3 px-4 whitespace-nowrap">المصدر</th>
                  <th className="py-3 px-4 whitespace-nowrap">المسؤول</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCases.map((sc) => (
                  <tr
                    key={sc.id}
                    onClick={() => handleSelectCase(sc.id, true)}
                    className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap" dir="ltr">
                      {sc.case_number}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900 line-clamp-1">{sc.subject}</p>
                      {sc.category && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{sc.category}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-semibold text-slate-800">{sc.contact_name}</p>
                      {sc.account_name && (
                        <p className="text-[11px] text-slate-500">{sc.account_name}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-bold ${PRIORITY_STYLES[sc.priority]}`}
                      >
                        {sc.priority}
                      </span>
                    </td>
                    <td
                      className="py-3 px-4 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={sc.status}
                        onChange={(e) =>
                          void updateSupportCase(sc.id, { status: e.target.value as CaseStatus })
                        }
                        className={`px-2 py-1 rounded-md border text-[11px] font-bold bg-white ${STATUS_STYLES[sc.status]}`}
                      >
                        {CASE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderSlaBadge(sc)}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                      {ORIGIN_LABELS[sc.origin] || sc.origin}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                      {sc.owner_name}
                    </td>
                  </tr>
                ))}
                {filteredCases.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400 text-xs">
                      لا توجد تذاكر مطابقة لمعايير البحث الحالية.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: KANBAN VIEW (5 Status Columns) */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 items-start">
          {CASE_STATUSES.map((status) => {
            const colCases = filteredCases.filter((c) => c.status === status);
            return (
              <div
                key={status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const draggedId = e.dataTransfer.getData('text/plain');
                  if (draggedId) {
                    void updateSupportCase(draggedId, { status });
                  }
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5 min-h-[340px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${STATUS_STYLES[status]}`}
                  >
                    {status}
                  </span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {colCases.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colCases.map((sc) => (
                    <div
                      key={sc.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', sc.id)}
                      onClick={() => handleSelectCase(sc.id, true)}
                      className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs hover:border-blue-300 cursor-pointer space-y-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-blue-700" dir="ltr">
                          {sc.case_number}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${PRIORITY_STYLES[sc.priority]}`}
                        >
                          {sc.priority}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                        {sc.subject}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {sc.contact_name}
                        {sc.account_name ? ` · ${sc.account_name}` : ''}
                      </p>
                      <div className="pt-1 flex items-center justify-between gap-1">
                        {renderSlaBadge(sc)}
                      </div>
                    </div>
                  ))}
                  {colCases.length === 0 && (
                    <p className="text-[11px] text-slate-400 text-center py-6">لا توجد تذاكر</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: 3-PANE SPLIT VIEW (Queue | Details & Replies | SLA & Activity Timeline) */}
      {viewMode === 'split' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* PANE 1 (Right, 3 cols): Cases Queue */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-3.5 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">قائمة الانتظار (Queue)</span>
              <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                {filteredCases.length}
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {filteredCases.map((sc) => {
                const selected = activeCase?.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectCase(sc.id, false)}
                    className={`w-full text-right p-3.5 transition-colors space-y-1.5 ${
                      selected
                        ? 'bg-blue-50/70 border-r-4 border-r-blue-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-blue-700" dir="ltr">
                        {sc.case_number}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${PRIORITY_STYLES[sc.priority]}`}
                      >
                        {sc.priority}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                      {sc.subject}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">{sc.contact_name}</p>
                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      {renderSlaBadge(sc)}
                      <span className="text-[10px] text-slate-400">{sc.status}</span>
                    </div>
                  </button>
                );
              })}
              {filteredCases.length === 0 && (
                <p className="p-6 text-center text-xs text-slate-400">لا توجد تذاكر مطابقة.</p>
              )}
            </div>
          </div>

          {/* PANE 2 (Center, 6 cols): Case Details, Linked Records & Internal/Public Thread */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            {activeCase ? (
              <div className="divide-y divide-slate-200">
                {/* Case Header & Quick Controls */}
                <div className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200"
                          dir="ltr"
                        >
                          {activeCase.case_number}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          المصدر: {ORIGIN_LABELS[activeCase.origin]}
                        </span>
                        {activeCase.lead_unique_id && (
                          <span
                            className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded"
                            dir="ltr"
                          >
                            {activeCase.lead_unique_id}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-slate-900">{activeCase.subject}</h2>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="حالة التذكرة"
                        value={activeCase.status}
                        onChange={(e) =>
                          void updateSupportCase(activeCase.id, {
                            status: e.target.value as CaseStatus,
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold bg-white ${STATUS_STYLES[activeCase.status]}`}
                      >
                        {CASE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="أولوية التذكرة"
                        value={activeCase.priority}
                        onChange={(e) =>
                          void updateSupportCase(activeCase.id, {
                            priority: e.target.value as CasePriority,
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold bg-white ${PRIORITY_STYLES[activeCase.priority]}`}
                      >
                        {CASE_PRIORITIES.map((pr) => (
                          <option key={pr} value={pr}>
                            {pr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {activeCase.description && (
                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3">
                      {activeCase.description}
                    </p>
                  )}

                  {/* Linked Contact / Account / Deal Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 min-w-0">
                      <User className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-500">جهة الاتصال</p>
                        {activeCase.contact_id ? (
                          <Link
                            to={`/contacts/${activeCase.contact_id}`}
                            className="text-xs font-bold text-blue-700 hover:underline truncate block"
                          >
                            {activeCase.contact_name}
                          </Link>
                        ) : (
                          <p className="text-xs font-bold text-slate-800 truncate">
                            {activeCase.contact_name}
                          </p>
                        )}
                        {activeCase.contact_phone && (
                          <ClickToCallButton
                            phone={activeCase.contact_phone}
                            recordId={activeCase.id}
                            recordType="case"
                            recordName={activeCase.contact_name}
                            leadUniqueId={activeCase.lead_unique_id}
                            companyName={activeCase.account_name}
                            className="mt-0.5 px-0 text-[10.5px]"
                          />
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 min-w-0">
                      <Building2 className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-500">الشركة / الحساب</p>
                        {activeCase.account_id ? (
                          <Link
                            to={`/accounts/${activeCase.account_id}`}
                            className="text-xs font-bold text-indigo-700 hover:underline truncate block"
                          >
                            {activeCase.account_name || 'عرض الحساب'}
                          </Link>
                        ) : (
                          <p className="text-xs font-semibold text-slate-600 truncate">
                            {activeCase.account_name || 'غير مرتبط'}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60 min-w-0">
                      <Briefcase className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-slate-500">الصفقة المرتبطة</p>
                        {activeCase.deal_id ? (
                          <Link
                            to={`/deals/${activeCase.deal_id}`}
                            className="text-xs font-bold text-emerald-700 hover:underline truncate block"
                          >
                            {activeCase.deal_title || 'عرض الصفقة'}
                          </Link>
                        ) : (
                          <p className="text-xs font-semibold text-slate-600 truncate">
                            {activeCase.deal_title || 'غير مرتبط'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Conversation Thread (Public Replies + Internal Notes) */}
                <div className="p-4 space-y-3 max-h-[340px] overflow-y-auto bg-slate-50/40">
                  {activeCaseComments.map((cm) => {
                    const isInternal = cm.visibility === 'internal_note';
                    const isCustomer = cm.author_role === 'customer';
                    return (
                      <div
                        key={cm.id}
                        className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                          isInternal
                            ? 'bg-amber-50 border-amber-200'
                            : isCustomer
                              ? 'bg-white border-blue-200'
                              : 'bg-blue-50/60 border-blue-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            {isInternal ? (
                              <Lock className="w-3.5 h-3.5 text-amber-700" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            <span className="font-bold text-slate-900">{cm.author_name}</span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                isInternal
                                  ? 'bg-amber-200/70 text-amber-900'
                                  : isCustomer
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-blue-100 text-blue-800'
                              }`}
                            >
                              {isInternal
                                ? 'ملاحظة داخلية للفريق فقط'
                                : isCustomer
                                  ? 'رد العميل (البوابة)'
                                  : 'رد عام للعميل'}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {new Date(cm.createdAt).toLocaleTimeString('ar-SA', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {cm.body}
                        </p>
                      </div>
                    );
                  })}
                  {activeCaseComments.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-8">
                      لا توجد ردود أو ملاحظات بعد على هذه التذكرة.
                    </p>
                  )}
                </div>

                {/* Tabbed Composer (Public Reply vs Internal Note) */}
                <form onSubmit={(e) => void handleSendComment(e)} className="p-4 space-y-3 bg-white">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComposerVisibility('public_reply')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        composerVisibility === 'public_reply'
                          ? 'bg-blue-50 border-blue-300 text-blue-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>رد عام للعميل (بوابة العملاء)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerVisibility('internal_note')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        composerVisibility === 'internal_note'
                          ? 'bg-amber-50 border-amber-300 text-amber-900'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>ملاحظة داخلية (مخفية عن العميل)</span>
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    value={composerBody}
                    onChange={(e) => setComposerBody(e.target.value)}
                    placeholder={
                      composerVisibility === 'internal_note'
                        ? 'اكتب ملاحظة داخلية لفريق الدعم والتكامل (لن تظهر للعميل في بوابة العملاء أبداً)...'
                        : 'اكتب ردك للعميل — سيظهر فوراً داخل تذكرته في بوابة العملاء...'
                    }
                    className={`w-full px-3 py-2 text-xs border rounded-xl focus:outline-none focus:ring-2 ${
                      composerVisibility === 'internal_note'
                        ? 'bg-amber-50/50 border-amber-300 focus:ring-amber-500/20'
                        : 'border-slate-200 focus:ring-blue-500/20'
                    }`}
                  />

                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">
                      {composerVisibility === 'internal_note'
                        ? 'محمية بقواعد Firestore — لا تُعرض في بوابة العملاء.'
                        : 'مرئية للعميل المسجل عبر بوابة العملاء.'}
                    </span>
                    <button
                      type="submit"
                      disabled={sendingComment || !composerBody.trim()}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white disabled:opacity-50 ${
                        composerVisibility === 'internal_note'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {composerVisibility === 'internal_note' ? 'حفظ ملاحظة داخلية' : 'إرسال رد للعميل'}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="p-12 text-center text-slate-400 text-xs">
                اختر تذكرة من القائمة لعرض تفاصيلها والرد عليها.
              </div>
            )}
          </div>

          {/* PANE 3 (Left, 3 cols): SLA Live Countdown & Activity Timeline */}
          <div className="lg:col-span-3 space-y-3">
            {activeCase && (() => {
              const sla = evaluateSlaStatus(activeCase, nowTick, slaPolicy.warning_threshold_percent);
              return (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">مؤقت مستوى الخدمة (SLA)</span>
                      <Clock className="w-4 h-4 text-blue-600" />
                    </div>

                    <div
                      className={`p-3 rounded-xl border text-center space-y-1 ${
                        sla.isBreached
                          ? 'bg-rose-50 border-rose-200'
                          : sla.isAtRisk
                            ? 'bg-amber-50 border-amber-200'
                            : sla.isClosed
                              ? 'bg-emerald-50 border-emerald-200'
                              : 'bg-blue-50 border-blue-200'
                      }`}
                    >
                      <p className="text-sm font-extrabold tabular-nums text-slate-900">
                        {sla.labelAr}
                      </p>
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        الهدف: {slaPolicy.targets_hours[activeCase.priority]} ساعة (أولوية {activeCase.priority})
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>استهلاك المهلة</span>
                        <span className="font-bold tabular-nums">{sla.progressPercent}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            sla.isBreached
                              ? 'bg-rose-600'
                              : sla.isAtRisk
                                ? 'bg-amber-500'
                                : 'bg-blue-600'
                          }`}
                          style={{ width: `${sla.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    {activeCase.sla_escalated_at ? (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>تم التصعيد إلى {slaPolicy.escalation_owner_name}</span>
                      </div>
                    ) : (
                      !sla.isClosed && (
                        <button
                          type="button"
                          onClick={() => {
                            void updateSupportCase(activeCase.id, {
                              sla_escalated_at: new Date().toISOString(),
                            });
                            showToast(`تم تصعيد التذكرة ${activeCase.case_number} إلى ${slaPolicy.escalation_owner_name}.`);
                          }}
                          className="w-full py-2 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 text-xs font-bold transition-colors"
                        >
                          تصعيد فوري لمدير الدعم
                        </button>
                      )
                    )}
                  </div>

                  {/* Call Logs for this Support Case */}
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                    <RecordCallLogsPanel
                      recordId={activeCase.id}
                      recordType="case"
                      recordName={activeCase.contact_name}
                      leadUniqueId={activeCase.lead_unique_id}
                      phone={activeCase.contact_phone}
                      companyName={activeCase.account_name}
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
                    <h3 className="text-xs font-bold text-slate-900">تفاصيل التذكرة والجدول الزمني</h3>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">المسؤول</span>
                        <select
                          aria-label="المسؤول عن التذكرة"
                          value={activeCase.owner_name}
                          onChange={(e) =>
                            void updateSupportCase(activeCase.id, { owner_name: e.target.value })
                          }
                          className="px-2 py-1 text-[11px] font-semibold border border-slate-200 rounded-md bg-white max-w-[155px]"
                        >
                          {Array.from(new Set([activeCase.owner_name, ...users.map((u) => u.fullName)])).map(
                            (name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">البريد</span>
                        <span className="font-mono text-[11px] text-slate-700 truncate max-w-[160px]" dir="ltr">
                          {activeCase.contact_email || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">تاريخ الفتح</span>
                        <span className="text-[11px] text-slate-700 tabular-nums">
                          {new Date(activeCase.createdAt).toLocaleDateString('ar-SA')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">موعد الاستحقاق</span>
                        <span className="text-[11px] text-slate-700 tabular-nums">
                          {new Date(activeCase.sla_due_at).toLocaleTimeString('ar-SA', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <p className="text-[11px] font-bold text-slate-600">سجل الأحداث</p>
                      <div className="space-y-2 border-r-2 border-slate-200 pr-3 text-[11px]">
                        <div>
                          <p className="font-semibold text-slate-800">إنشاء التذكرة ({ORIGIN_LABELS[activeCase.origin]})</p>
                          <p className="text-slate-400 tabular-nums">
                            {new Date(activeCase.createdAt).toLocaleString('ar-SA')}
                          </p>
                        </div>
                        {activeCase.sla_escalated_at && (
                          <div>
                            <p className="font-semibold text-rose-700">تصعيد SLA تلقائي / فوري</p>
                            <p className="text-slate-400 tabular-nums">
                              {new Date(activeCase.sla_escalated_at).toLocaleString('ar-SA')}
                            </p>
                          </div>
                        )}
                        {activeCase.resolved_at && (
                          <div>
                            <p className="font-semibold text-emerald-700">إغلاق / حل التذكرة</p>
                            <p className="text-slate-400 tabular-nums">
                              {new Date(activeCase.resolved_at).toLocaleString('ar-SA')}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Quick Create Case Modal */}
      <QuickCreateCaseModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          handleSelectCase(created.id, true);
          showToast(`تم فتح التذكرة ${created.case_number} وبدء مؤقت SLA بنجاح.`);
        }}
      />

      {/* SLA Policy Configuration Modal */}
      {slaModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="إعدادات سياسة SLA والتصعيد"
        >
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  إعدادات سياسة SLA وقواعد التصعيد التلقائي
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSlaModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveSla(e)} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم السياسة</label>
                <input
                  type="text"
                  value={slaDraftName}
                  onChange={(e) => setSlaDraftName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">
                  الأهداف الزمنية (بالساعات) حسب أولوية التذكرة:
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {CASE_PRIORITIES.map((pr) => (
                    <div
                      key={pr}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 bg-slate-50/60"
                    >
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-bold ${PRIORITY_STYLES[pr]}`}
                      >
                        {pr}
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0.5}
                          max={720}
                          step={0.5}
                          value={slaDraftTargets[pr]}
                          onChange={(e) =>
                            setSlaDraftTargets((prev) => ({
                              ...prev,
                              [pr]: Math.max(0.5, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-16 px-2 py-1 text-xs text-center font-bold border border-slate-200 rounded-md bg-white tabular-nums"
                        />
                        <span className="text-[11px] text-slate-500">ساعة</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    مسؤول التصعيد عند التجاوز
                  </label>
                  <input
                    type="text"
                    value={slaDraftOwner}
                    onChange={(e) => setSlaDraftOwner(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نسبة التحذير قبل الانتهاء (%)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={99}
                    value={slaDraftWarning}
                    onChange={(e) => setSlaDraftWarning(Number(e.target.value) || 75)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-rose-50/60 border border-rose-200 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-rose-900">
                    التصعيد التلقائي وإرسال تنبيه فوري في مركز الإشارات عند تجاوز SLA
                  </p>
                  <p className="text-[11px] text-rose-700">
                    يضيف تنبيهاً عاجلاً في SignalsDrawer ويُعلّم التذكرة كـ «متجاوزة ومصعّدة».
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={slaDraftAutoEscalate}
                  onChange={(e) => setSlaDraftAutoEscalate(e.target.checked)}
                  className="rounded border-rose-300 text-rose-600"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSlaModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
                >
                  حفظ سياسة SLA
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
