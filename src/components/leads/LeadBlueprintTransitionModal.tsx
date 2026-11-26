import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  FileText,
  Lock,
  MessageSquare,
  Paperclip,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import type { Lead } from '../../types/crm';
import type {
  BlueprintDefinition,
  BlueprintStageNode,
  BlueprintTransitionConfig,
} from '../../utils/leadsBlueprintEngine';

interface LeadBlueprintTransitionModalProps {
  open: boolean;
  lead: Lead | null;
  blueprint: BlueprintDefinition | null;
  fromStage: BlueprintStageNode | null;
  toStage: BlueprintStageNode | null;
  transition: BlueprintTransitionConfig | null;
  onClose: () => void;
  onConfirmTransition: (payload: {
    fieldValues: Record<string, string>;
    notes: string;
    checklistCompleted: string[];
  }) => Promise<void> | void;
}

export const LeadBlueprintTransitionModal: React.FC<LeadBlueprintTransitionModalProps> = ({
  open,
  lead,
  blueprint,
  fromStage,
  toStage,
  transition,
  onClose,
  onConfirmTransition,
}) => {
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');
  const [attachmentUploaded, setAttachmentUploaded] = useState(false);
  const [signatureApproved, setSignatureApproved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && transition) {
      setFieldValues({});
      setChecklistState({});
      setNotes('');
      setAttachmentUploaded(false);
      setSignatureApproved(false);
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [open, transition]);

  if (!open || !lead || !blueprint || !fromStage || !toStage || !transition) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    for (const mf of transition.mandatoryFields) {
      if (mf.required && !fieldValues[mf.id]?.trim()) {
        setErrorMsg(`يرجى تعبئة الحقل الإلزامي المطلوب للانتقال: "${mf.fieldName}"`);
        return;
      }
    }

    if (transition.requireNotes && !notes.trim()) {
      setErrorMsg('كتابة ملاحظات المندوب إلزامية في هذا الانتقال بموجب البلوبرينت النشط.');
      return;
    }

    if (transition.requireAttachment && !attachmentUploaded) {
      setErrorMsg('يرجى إرفاق المستند المطلوب قبل اعتماد الانتقال.');
      return;
    }

    if (transition.requireDigitalSignature && !signatureApproved) {
      setErrorMsg('يرجى التأشير على التوقيع الإلكتروني المعتمد قبل التنفيذ.');
      return;
    }

    for (const chk of transition.checklist) {
      if (chk.required && !checklistState[chk.id]) {
        setErrorMsg(`يرجى استيفاء بند التحقق الإلزامي: "${chk.title}"`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await onConfirmTransition({
        fieldValues,
        notes: notes.trim(),
        checklistCompleted: transition.checklist
          .filter((c) => checklistState[c.id])
          .map((c) => c.title),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white">
                <Lock className="h-3 w-3" />
                <span>بوابة حوكمة البلوبرينت النشط</span>
              </span>
              <span className="text-[11px] font-semibold text-[#64748B] truncate">
                {blueprint.name}
              </span>
            </div>
            <h3 className="text-sm font-bold text-[#0F172A]">
              تنفيذ الانتقال: {transition.name} ({lead.fullName} — {lead.unique_id})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#E2E8F0]/50 hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stage Path Strip */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#EFF6FF]/60 px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#64748B]">من المرحلة:</span>
            <span className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-0.5 font-bold text-[#334155]">
              {fromStage.title}
            </span>
          </div>
          <ArrowLeft className="h-4 w-4 text-[#2563EB] shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-[#64748B]">إلى المرحلة:</span>
            <span className="rounded-md border border-[#93C5FD] bg-[#2563EB] px-2.5 py-0.5 font-bold text-white">
              {toStage.title}
            </span>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-xs font-bold text-[#E11D48]">
              {errorMsg}
            </div>
          )}

          {/* Pre-conditions verified badge */}
          {transition.beforeConditions.filter((c) => c.enabled).length > 0 && (
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/70 px-3.5 py-2 text-[11px] text-[#047857] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                <span>تم استيفاء الشروط المسبقة (Before Conditions):</span>
              </div>
              <ul className="list-disc pr-4 space-y-0.5">
                {transition.beforeConditions
                  .filter((c) => c.enabled)
                  .map((c) => (
                    <li key={c.id}>
                      {c.fieldLabel}: <b>{c.operatorLabel}</b> ({c.valueLabel})
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* 1. Mandatory Fields (During) */}
          {transition.mandatoryFields.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>الحقول الإلزامية لإتمام الانتقال (During Mandatory Fields)</span>
              </h4>
              {transition.mandatoryFields.map((mf) => (
                <div key={mf.id} className="space-y-1">
                  <label className="block text-xs font-semibold text-[#334155]">
                    {mf.fieldName}{' '}
                    {mf.required && <span className="text-[#E11D48]">*</span>}
                    <span className="mr-1 text-[10px] text-[#64748B]">({mf.fieldType})</span>
                  </label>
                  <input
                    type="text"
                    value={fieldValues[mf.id] ?? ''}
                    onChange={(e) =>
                      setFieldValues((prev) => ({ ...prev, [mf.id]: e.target.value }))
                    }
                    placeholder={`أدخل ${mf.fieldName}...`}
                    className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 2. Checklist Items */}
          {transition.checklist.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <CheckSquare className="h-3.5 w-3.5 text-[#10B981]" />
                <span>قائمة التحقق الإلزامية (Checklist)</span>
              </h4>
              <div className="space-y-1.5">
                {transition.checklist.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer hover:border-[#CBD5E1]"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checklistState[item.id])}
                      onChange={(e) =>
                        setChecklistState((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB]"
                    />
                    <span>{item.title}</span>
                    {item.required && (
                      <span className="mr-auto text-[10px] font-bold text-[#E11D48]">
                        إلزامي *
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 3. Notes */}
          {transition.requireNotes && (
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <MessageSquare className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>ملاحظات وتوثيق الانتقال</span>
                <span className="text-[#E11D48]">*</span>
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="وثّق تفاصيل التواصل أو مبررات الانتقال للمرحلة التالية..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white p-2.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          {/* 4. Attachment & Digital Signature */}
          {transition.requireAttachment && (
            <label className="flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
              <span className="flex items-center gap-2">
                <Paperclip className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>تأكيد إرفاق المستند الرسمي المطلوب للانتقال *</span>
              </span>
              <input
                type="checkbox"
                checked={attachmentUploaded}
                onChange={(e) => setAttachmentUploaded(e.target.checked)}
                className="h-4 w-4 rounded text-[#2563EB]"
              />
            </label>
          )}

          {transition.requireDigitalSignature && (
            <label className="flex items-center justify-between rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] cursor-pointer">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                <span>اعتماد التوقيع الإلكتروني الرسمي على الانتقال *</span>
              </span>
              <input
                type="checkbox"
                checked={signatureApproved}
                onChange={(e) => setSignatureApproved(e.target.checked)}
                className="h-4 w-4 rounded text-[#2563EB]"
              />
            </label>
          )}

          {/* 5. Post Actions Preview (After) */}
          {transition.afterActions.filter((a) => a.enabled).length > 0 && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] text-[#92400E] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#D97706]" />
                <span>إجراءات ستُنفذ تلقائياً بعد الانتقال (After Actions):</span>
              </div>
              <ul className="list-disc pr-4 space-y-0.5">
                {transition.afterActions
                  .filter((a) => a.enabled)
                  .map((a) => (
                    <li key={a.id}>
                      {a.label} <span className="text-[10px] opacity-80">({a.systemTag})</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-5 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              <span>{submitting ? 'جاري التنفيذ...' : `اعتماد وتنفيذ (${transition.name})`}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
