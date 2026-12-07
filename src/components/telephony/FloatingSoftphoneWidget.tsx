import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
  Play,
  Radio,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import { useTelephony } from '../../context/TelephonyContext';
import { CALL_DISPOSITIONS, formatCallDuration } from '../../utils/telephonyLogic';
import type { CallDisposition } from '../../types/crm';

export const FloatingSoftphoneWidget: React.FC = () => {
  const navigate = useNavigate();
  const {
    telephonyConfig,
    callLogs,
    activeCall,
    softphoneOpen,
    setSoftphoneOpen,
    startOutboundCall,
    simulateIncomingCall,
    answerIncomingCall,
    rejectIncomingCall,
    toggleMute,
    toggleHold,
    updateActiveCallDraft,
    endCallAndLog,
    createFollowUpTaskFromActiveCall,
    createLeadFromUnknownCaller,
  } = useTelephony();

  const [dialInput, setDialInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const handleManualDial = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = dialInput.trim();
    if (!cleaned) return;
    setStatusFeedback(null);
    startOutboundCall({ phone: cleaned });
    setDialInput('');
  };

  const handleEndCall = async () => {
    setBusyAction('ending');
    try {
      const saved = await endCallAndLog();
      if (saved) {
        setStatusFeedback(
          `تم تسجيل المكالمة (${formatCallDuration(saved.duration_sec)}) — ${saved.disposition}`
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateTask = async () => {
    setBusyAction('task');
    try {
      const task = await createFollowUpTaskFromActiveCall();
      if (task) {
        setStatusFeedback('تم إنشاء مهمة المتابعة وربطها بالسجل بنجاح.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateLeadFromCaller = async () => {
    setBusyAction('lead');
    try {
      const id = await createLeadFromUnknownCaller();
      if (id) {
        setStatusFeedback('تم إنشاء عميل محتمل جديد (RWQ-ID) وربطه بالمكالمة.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenRecord = () => {
    if (!activeCall?.record_id) return;
    if (activeCall.record_type === 'lead') navigate(`/leads/${activeCall.record_id}`);
    else if (activeCall.record_type === 'contact') navigate(`/contacts/${activeCall.record_id}`);
    else if (activeCall.record_type === 'deal') navigate(`/deals/${activeCall.record_id}`);
    else if (activeCall.record_type === 'account') navigate(`/accounts/${activeCall.record_id}`);
    else if (activeCall.record_type === 'case') navigate('/cases');
  };

  // Collapsed floating dock button (bottom-left RTL) when no active call and drawer closed
  if (!softphoneOpen && !activeCall) {
    return (
      <div className="fixed bottom-4 left-4 z-40" dir="rtl">
        <button
          type="button"
          onClick={() => setSoftphoneOpen(true)}
          aria-label="فتح الهاتف السحابي (Softphone)"
          className="flex h-11 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[12px] font-bold text-[#0F172A] shadow-lg hover:border-[#2563EB] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
            <PhoneCall className="h-4 w-4" />
          </span>
          <span className="hidden sm:inline whitespace-nowrap">الهاتف السحابي</span>
          <span className="h-2 w-2 rounded-full bg-[#10B981]" />
        </button>
      </div>
    );
  }

  return (
    <aside
      dir="rtl"
      aria-label="الهاتف السحابي ومكالمة العملاء"
      className="fixed bottom-3 left-3 right-3 sm:right-auto sm:bottom-4 sm:left-4 sm:w-[376px] z-50 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl"
    >
      {/* Softphone Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#0F172A] px-3.5 py-2.5 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              activeCall?.status === 'ringing'
                ? 'bg-[#F59E0B] text-white animate-pulse'
                : activeCall?.status === 'active'
                  ? 'bg-[#10B981] text-white'
                  : 'bg-[#2563EB] text-white'
            }`}
          >
            {activeCall?.direction === 'inbound' ? (
              <PhoneIncoming className="h-4 w-4" />
            ) : (
              <PhoneCall className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-extrabold truncate leading-tight">
              {activeCall
                ? activeCall.status === 'ringing'
                  ? 'مكالمة واردة — Screen-Pop'
                  : activeCall.isOnHold
                    ? 'المكالمة قيد الانتظار'
                    : 'مكالمة نشطة الآن'
                : 'الهاتف السحابي'}
            </p>
            <p className="text-[10px] text-[#94A3B8] truncate" dir="ltr">
              {telephonyConfig.caller_id_number}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!activeCall && (
            <button
              type="button"
              onClick={() => {
                setStatusFeedback(null);
                simulateIncomingCall('auto');
              }}
              title="محاكاة مكالمة واردة لاختبار Screen-Pop"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 text-[10px] font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap cursor-pointer"
            >
              <PhoneIncoming className="h-3 w-3 text-[#34D399]" />
              <span>محاكاة واردة</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSoftphoneOpen(false);
              navigate('/settings/telephony');
            }}
            title="إعدادات الهاتف السحابي"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          {!activeCall && (
            <button
              type="button"
              onClick={() => setSoftphoneOpen(false)}
              aria-label="تصغير الهاتف السحابي"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#CBD5E1] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {statusFeedback && (
        <div className="flex items-center justify-between gap-2 border-b border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-[11px] font-bold text-[#065F46]">
          <span className="flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
            <span className="truncate">{statusFeedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="text-[#047857] hover:text-[#065F46] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* ACTIVE OR INCOMING CALL BODY */}
      {activeCall ? (
        <div className="p-4 space-y-3.5">
          {/* Caller Identity Card */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-[14px] font-extrabold text-[#0F172A] truncate">
                    {activeCall.record_name}
                  </h3>
                  {activeCall.lead_unique_id && (
                    <span
                      dir="ltr"
                      className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8]"
                    >
                      {activeCall.lead_unique_id}
                    </span>
                  )}
                </div>
                {activeCall.company_name && (
                  <p className="mt-0.5 text-[11px] text-[#475569] truncate">
                    {activeCall.company_name}
                  </p>
                )}
                <p
                  dir="ltr"
                  className="mt-1 font-mono text-[12px] font-bold text-[#334155] tabular-nums text-right"
                >
                  {activeCall.phone_number}
                </p>
              </div>

              {/* Live Timer & Recording Badge */}
              <div className="text-left shrink-0">
                <div
                  dir="ltr"
                  className={`rounded-lg px-2.5 py-1 font-mono text-[15px] font-extrabold tabular-nums ${
                    activeCall.status === 'ringing'
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : activeCall.isOnHold
                        ? 'bg-[#F1F5F9] text-[#475569]'
                        : 'bg-[#ECFDF5] text-[#047857]'
                  }`}
                >
                  {activeCall.status === 'ringing'
                    ? 'يرن الآن...'
                    : formatCallDuration(activeCall.durationSec)}
                </div>
                {activeCall.recordingEnabled && activeCall.status === 'active' && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#DC2626]">
                    <Radio className="h-3 w-3 animate-pulse" />
                    <span>جاري التسجيل</span>
                  </span>
                )}
              </div>
            </div>

            {/* Record Link or 1-Click Create Lead for Unknown Caller */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E2E8F0]">
              {activeCall.record_id ? (
                <button
                  type="button"
                  onClick={handleOpenRecord}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>فتح ملف العميل في CRM</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === 'lead'}
                  onClick={() => void handleCreateLeadFromCaller()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>
                    {busyAction === 'lead' ? 'جاري الإنشاء...' : 'إنشاء عميل محتمل جديد'}
                  </span>
                </button>
              )}

              <span className="text-[10px] font-semibold text-[#64748B]">
                {activeCall.direction === 'inbound' ? 'مكالمة واردة' : 'مكالمة صادرة'}
              </span>
            </div>
          </div>

          {/* INCOMING RINGING ACTIONS */}
          {activeCall.status === 'ringing' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={answerIncomingCall}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#10B981] px-4 text-[13px] font-extrabold text-white hover:bg-[#059669] transition-colors cursor-pointer"
              >
                <Phone className="h-4 w-4" />
                <span>الرد على المكالمة</span>
              </button>
              <button
                type="button"
                onClick={() => void rejectIncomingCall()}
                className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#EF4444] px-4 text-[13px] font-extrabold text-white hover:bg-[#DC2626] transition-colors cursor-pointer"
              >
                <PhoneOff className="h-4 w-4" />
                <span>رفض</span>
              </button>
            </div>
          ) : (
            <>
              {/* ACTIVE CALL CONTROLS: MUTE / HOLD / END */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[12px] font-bold transition-colors cursor-pointer ${
                    activeCall.isMuted
                      ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#DC2626]'
                      : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {activeCall.isMuted ? (
                    <MicOff className="h-3.5 w-3.5" />
                  ) : (
                    <Mic className="h-3.5 w-3.5" />
                  )}
                  <span>{activeCall.isMuted ? 'مكتوم' : 'كتم'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleHold}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[12px] font-bold transition-colors cursor-pointer ${
                    activeCall.isOnHold
                      ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]'
                      : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {activeCall.isOnHold ? (
                    <Play className="h-3.5 w-3.5" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                  <span>{activeCall.isOnHold ? 'استئناف' : 'انتظار'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction === 'ending'}
                  onClick={() => void handleEndCall()}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#EF4444] text-[12px] font-extrabold text-white hover:bg-[#DC2626] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>إنهاء وحفظ</span>
                </button>
              </div>

              {/* CALL DISPOSITION SELECTOR */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-[#334155]">
                  نتيجة المكالمة (Call Disposition)
                </label>
                <select
                  value={activeCall.disposition}
                  onChange={(e) =>
                    updateActiveCallDraft({
                      disposition: e.target.value as CallDisposition,
                    })
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  {CALL_DISPOSITIONS.map((disp) => (
                    <option key={disp} value={disp}>
                      {disp}
                    </option>
                  ))}
                </select>
              </div>

              {/* CALL NOTES */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-[#334155]">
                  ملاحظات المكالمة (تُحفظ تلقائياً في الخط الزمني)
                </label>
                <textarea
                  rows={2}
                  value={activeCall.notes}
                  onChange={(e) => updateActiveCallDraft({ notes: e.target.value })}
                  placeholder="اكتب ملخص ما تم الاتفاق عليه مع العميل..."
                  className="w-full resize-none rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-2 text-[12px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              {/* ONE-CLICK FOLLOW-UP TASK */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  disabled={activeCall.followUpTaskCreated || busyAction === 'task'}
                  onClick={() => void handleCreateTask()}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-bold transition-colors cursor-pointer ${
                    activeCall.followUpTaskCreated
                      ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
                  }`}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>
                    {activeCall.followUpTaskCreated
                      ? 'تم إنشاء مهمة المتابعة ✓'
                      : 'إنشاء مهمة متابعة'}
                  </span>
                </button>

                <span className="text-[10px] text-[#64748B]">
                  {telephonyConfig.auto_log_calls ? 'توثيق تلقائي مفعل' : 'توثيق يدوي'}
                </span>
              </div>
            </>
          )}
        </div>
      ) : (
        /* IDLE SOFTPHONE DIALER + RECENT CALLS */
        <div className="p-3.5 space-y-3.5">
          <form onSubmit={handleManualDial} className="flex items-center gap-2">
            <input
              type="tel"
              dir="ltr"
              value={dialInput}
              onChange={(e) => setDialInput(e.target.value)}
              placeholder="+966 5X XXX XXXX"
              className="h-9 flex-1 min-w-0 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!dialInput.trim()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 text-[12px] font-extrabold text-white hover:bg-[#059669] disabled:opacity-40 cursor-pointer"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>اتصال</span>
            </button>
          </form>

          {/* Quick Incoming Simulation Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setStatusFeedback(null);
                simulateIncomingCall('matched');
              }}
              className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-[11px] font-bold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer"
            >
              <PhoneIncoming className="h-3.5 w-3.5 text-[#10B981]" />
              <span>واردة (عميل مسجل)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFeedback(null);
                simulateIncomingCall('unknown');
              }}
              className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-[11px] font-bold text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>واردة (رقم جديد)</span>
            </button>
          </div>

          {/* Recent Org Call Logs */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-extrabold text-[#334155]">أحدث المكالمات المسجلة</span>
              <span className="font-mono text-[#64748B] tabular-nums">{callLogs.length} سجل</span>
            </div>

            {callLogs.length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#E2E8F0] py-4 text-center text-[11px] text-[#64748B]">
                لا توجد مكالمات مسجلة بعد في هذه المؤسسة.
              </p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {callLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {log.direction === 'inbound' ? (
                          <PhoneIncoming className="h-3 w-3 shrink-0 text-[#2563EB]" />
                        ) : (
                          <PhoneOutgoing className="h-3 w-3 shrink-0 text-[#10B981]" />
                        )}
                        <span className="text-[12px] font-bold text-[#0F172A] truncate">
                          {log.record_name}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#64748B]">
                        <span className="truncate">{log.disposition}</span>
                        <span>•</span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          {formatCallDuration(log.duration_sec)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        startOutboundCall({
                          phone: log.phone_number,
                          recordId: log.record_id,
                          recordType: log.record_type,
                          recordName: log.record_name,
                          leadUniqueId: log.lead_unique_id,
                        })
                      }
                      title="إعادة الاتصال"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#10B981] hover:bg-[#ECFDF5] cursor-pointer"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
