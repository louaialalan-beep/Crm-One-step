import React from 'react';
import { PhoneCall, PhoneIncoming, PhoneOutgoing, Radio } from 'lucide-react';
import { useTelephony } from '../../context/TelephonyContext';
import { formatCallDuration } from '../../utils/telephonyLogic';
import type { CallRecordType } from '../../types/crm';

interface RecordCallLogsPanelProps {
  recordId?: string;
  recordType: CallRecordType;
  recordName: string;
  leadUniqueId?: string;
  phone?: string;
  companyName?: string;
}

export const RecordCallLogsPanel: React.FC<RecordCallLogsPanelProps> = ({
  recordId,
  recordType,
  recordName,
  leadUniqueId,
  phone,
  companyName,
}) => {
  const { getCallLogsForRecord, startOutboundCall } = useTelephony();
  const logs = getCallLogsForRecord({ recordId, leadUniqueId, phone });

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] font-bold text-[#334155]">
          سجل المكالمات الصوتية ({logs.length})
        </div>
        {phone && (
          <button
            type="button"
            onClick={() =>
              startOutboundCall({
                phone,
                recordId,
                recordType,
                recordName,
                leadUniqueId,
                companyName,
              })
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#10B981] px-3 text-[11px] font-extrabold text-white hover:bg-[#059669] transition-colors cursor-pointer"
          >
            <PhoneCall className="h-3.5 w-3.5" />
            <span>بدء مكالمة الآن</span>
          </button>
        )}
      </div>

      {logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center text-[12px] text-[#64748B]">
          لا توجد مكالمات مسجلة لهذا السجل بعد. اضغط على رقم الهاتف أو زر «بدء مكالمة الآن» لتوثيق المكالمة تلقائياً.
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-extrabold ${
                      log.direction === 'inbound' ? 'text-[#2563EB]' : 'text-[#059669]'
                    }`}
                  >
                    {log.direction === 'inbound' ? (
                      <PhoneIncoming className="h-3.5 w-3.5" />
                    ) : (
                      <PhoneOutgoing className="h-3.5 w-3.5" />
                    )}
                    <span>{log.direction === 'inbound' ? 'مكالمة واردة' : 'مكالمة صادرة'}</span>
                  </span>
                  <span className="text-[#CBD5E1]">•</span>
                  <span className="text-[11px] font-bold text-[#0F172A]">{log.disposition}</span>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                  <span className="font-mono font-bold text-[#0F172A] tabular-nums" dir="ltr">
                    {formatCallDuration(log.duration_sec)}
                  </span>
                  {log.recording_url && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#DC2626]">
                      <Radio className="h-3 w-3" />
                      <span>مسجلة</span>
                    </span>
                  )}
                </div>
              </div>

              {log.notes && (
                <p className="text-[12px] text-[#334155] leading-relaxed">{log.notes}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[10.5px] text-[#64748B]">
                <span>بواسطة: {log.owner_name}</span>
                <span className="font-mono tabular-nums" dir="ltr">
                  {log.phone_number}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
