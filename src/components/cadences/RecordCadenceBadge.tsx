import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Pause,
  Play,
  Plus,
  Repeat,
  XCircle,
} from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import type { CadenceTargetModule } from '../../types/crm';
import { getEntityCadenceSummary } from '../../utils/cadencesLogic';

interface RecordCadenceBadgeProps {
  entityType: CadenceTargetModule;
  entityId: string;
  entityName: string;
  entityUniqueId?: string;
  entityPhone?: string;
  entityEmail?: string;
  optOut?: boolean;
  onNotify?: (message: string) => void;
}

export const RecordCadenceBadge: React.FC<RecordCadenceBadgeProps> = ({
  entityType,
  entityId,
  entityName,
  entityUniqueId,
  entityPhone,
  entityEmail,
  optOut,
  onNotify,
}) => {
  const {
    cadences,
    cadenceEnrollments,
    enrollEntitiesInCadence,
    updateEnrollmentStatus,
    exitEntityFromCadence,
  } = useCrm();

  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedCadenceId, setSelectedCadenceId] = useState<string>('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const summary = useMemo(
    () => getEntityCadenceSummary(entityType, entityId, cadenceEnrollments, cadences),
    [cadenceEnrollments, cadences, entityId, entityType]
  );

  const availableCadences = useMemo(
    () => cadences.filter((c) => c.steps.length > 0),
    [cadences]
  );

  useEffect(() => {
    if (!selectedCadenceId && availableCadences.length > 0) {
      const preferred =
        availableCadences.find((c) => c.targetModule === entityType && c.status === 'active') ??
        availableCadences[0];
      setSelectedCadenceId(preferred.id);
    }
  }, [availableCadences, entityType, selectedCadenceId]);

  const { activeEnrollment, latestEnrollment, cadence } = summary;
  const totalSteps = cadence?.steps.length ?? 0;

  const handleEnroll = async () => {
    if (!selectedCadenceId) return;
    const res = await enrollEntitiesInCadence(selectedCadenceId, [
      {
        entity_type: entityType,
        entity_id: entityId,
        entity_name: entityName,
        entity_unique_id: entityUniqueId,
        entity_phone: entityPhone,
        entity_email: entityEmail,
        opt_out: optOut,
      },
    ]);
    setMenuOpen(false);
    if (res.enrolledCount > 0) {
      onNotify?.(`تم إدراج "${entityName}" في تسلسل المتابعة: ${res.cadenceName}`);
    } else if (res.skippedOptOut > 0) {
      onNotify?.('تعذر الإدراج لأن العميل مفعّل لديه خيار عدم الإرسال (opt_out).');
    } else {
      onNotify?.('السجل مدرج بالفعل في هذا التسلسل.');
    }
  };

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label="مسار المتابعة الآلي"
        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
          activeEnrollment
            ? activeEnrollment.status === 'paused'
              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
            : latestEnrollment?.status === 'replied'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
        }`}
      >
        <Repeat className="h-3.5 w-3.5 shrink-0" />
        <span>مسار المتابعة (Cadence):</span>
        {activeEnrollment && cadence ? (
          <span className="font-bold truncate max-w-[180px]">
            {cadence.name} · خطوة {activeEnrollment.current_step_order}/{totalSteps || 1}
          </span>
        ) : latestEnrollment?.status === 'replied' ? (
          <span className="font-bold">تم الرد والخروج الذكي</span>
        ) : latestEnrollment?.status === 'exited' ? (
          <span className="font-bold">خرج من المسار</span>
        ) : (
          <span className="text-[#64748B]">غير مدرج</span>
        )}
        <ChevronDown className="h-3 w-3 opacity-75 shrink-0" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-40 w-80 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 shadow-lg space-y-3 text-right">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
            <span className="text-[12px] font-bold text-[#0F172A]">
              حالة تسلسل المتابعة الآلي
            </span>
            <Link
              to="/cadences"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              <span>إدارة التسلسلات</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          {activeEnrollment && cadence ? (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 space-y-1">
                <p className="text-[12px] font-bold text-[#0F172A]">{cadence.name}</p>
                <p className="text-[11px] text-[#64748B] tabular-nums">
                  الخطوة الحالية: {activeEnrollment.current_step_order} من {totalSteps || 1} ·{' '}
                  {activeEnrollment.status === 'paused' ? 'متوقف مؤقتاً' : 'نشط قيد المتابعة'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const nextStatus =
                      activeEnrollment.status === 'paused' ? 'active' : 'paused';
                    await updateEnrollmentStatus(activeEnrollment.id, nextStatus);
                    onNotify?.(
                      nextStatus === 'paused'
                        ? 'تم إيقاف متابعة العميل في التسلسل مؤقتاً.'
                        : 'تم استئناف متابعة العميل في التسلسل.'
                    );
                    setMenuOpen(false);
                  }}
                  className="flex-1 inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  {activeEnrollment.status === 'paused' ? (
                    <>
                      <Play className="h-3 w-3 text-[#059669]" />
                      <span>استئناف</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3 text-[#D97706]" />
                      <span>إيقاف مؤقت</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await exitEntityFromCadence(
                      activeEnrollment.id,
                      'إخراج يدوي من صفحة تفاصيل السجل'
                    );
                    onNotify?.(`تم إخراج "${entityName}" من تسلسل المتابعة.`);
                    setMenuOpen(false);
                  }}
                  className="flex-1 inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2.5 text-[11px] font-semibold text-[#E11D48] hover:bg-[#FFE4E6] whitespace-nowrap"
                >
                  <XCircle className="h-3 w-3" />
                  <span>إخراج من المسار</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {latestEnrollment && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] text-[#475569] space-y-0.5">
                  <div className="flex items-center gap-1 font-bold text-[#0F172A]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#059669]" />
                    <span>آخر تسلسل: {cadence?.name ?? 'تسلسل سابق'}</span>
                  </div>
                  {latestEnrollment.exit_reason && (
                    <p className="text-[#64748B]">السبب: {latestEnrollment.exit_reason}</p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#475569]">
                  إدراج في تسلسل متابعة:
                </label>
                <select
                  value={selectedCadenceId}
                  onChange={(e) => setSelectedCadenceId(e.target.value)}
                  className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  {availableCadences.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.status === 'active' ? 'نشط' : 'متوقف'})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedCadenceId}
                  onClick={() => void handleEnroll()}
                  className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إدراج في المسار الآن</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
