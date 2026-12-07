import React, { useEffect, useState } from 'react';
import { BellRing, Mail, MessageCircle, PhoneCall, X } from 'lucide-react';
import type {
  CadenceStep,
  CadenceStepChannel,
  CadenceStepCondition,
  QuickReplyTemplate,
} from '../../types/crm';
import {
  CADENCE_TEMPLATE_PRESETS,
  formatStepTimingLabel,
} from '../../utils/cadencesLogic';

interface CadenceStepModalProps {
  open: boolean;
  editingStep: CadenceStep | null;
  nextDefaultDay: number;
  quickReplies: QuickReplyTemplate[];
  onClose: () => void;
  onSave: (stepData: Omit<CadenceStep, 'id' | 'order'>) => Promise<void>;
}

const CHANNEL_OPTIONS: Array<{
  id: CadenceStepChannel;
  label: string;
  hint: string;
}> = [
  {
    id: 'whatsapp',
    label: 'رسالة واتساب (Template)',
    hint: 'إرسال قالب واتساب أعمال معتمد تلقائياً',
  },
  {
    id: 'call_task',
    label: 'مهمة اتصال للمسؤول',
    hint: 'إنشاء مهمة مكالمة متابعة لمالك السجل',
  },
  {
    id: 'email',
    label: 'بريد إلكتروني / عرض تجريبي',
    hint: 'إرسال بريد متابعة أو رسالة عرض تجريبي',
  },
  {
    id: 'status_alert',
    label: 'تنبيه وتحديث الحالة',
    hint: 'تنبيه أخير قبل نقل الحالة إلى متابعة لاحقاً',
  },
];

export const CadenceStepModal: React.FC<CadenceStepModalProps> = ({
  open,
  editingStep,
  nextDefaultDay,
  quickReplies,
  onClose,
  onSave,
}) => {
  const [channel, setChannel] = useState<CadenceStepChannel>('whatsapp');
  const [condition, setCondition] = useState<CadenceStepCondition>('if_no_reply');
  const [dayOffset, setDayOffset] = useState<number>(nextDefaultDay);
  const [delayHours, setDelayHours] = useState<number>(nextDefaultDay * 24);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [templateId, setTemplateId] = useState<string>('');
  const [templateName, setTemplateName] = useState<string>('');
  const [messagePreview, setMessagePreview] = useState<string>('');
  const [taskTitle, setTaskTitle] = useState<string>('مكالمة متابعة أولى');
  const [targetStatusOnTrigger, setTargetStatusOnTrigger] = useState<string>('متابعة لاحقاً');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingStep) {
      setChannel(editingStep.channel);
      setCondition(editingStep.condition);
      setDayOffset(editingStep.dayOffset);
      setDelayHours(editingStep.delayHours);
      setTitle(editingStep.title);
      setDescription(editingStep.description ?? '');
      setTemplateId(editingStep.templateId ?? '');
      setTemplateName(editingStep.templateName ?? '');
      setMessagePreview(editingStep.messagePreview ?? '');
      setTaskTitle(editingStep.taskTitle ?? 'مكالمة متابعة أولى');
      setTargetStatusOnTrigger(editingStep.targetStatusOnTrigger ?? 'متابعة لاحقاً');
    } else {
      const defaultDay = Math.max(0, nextDefaultDay);
      setChannel('whatsapp');
      setCondition(defaultDay === 0 ? 'immediate' : 'if_no_reply');
      setDayOffset(defaultDay);
      setDelayHours(defaultDay * 24);
      setTitle(defaultDay === 0 ? 'إرسال رسالة واتساب ترحيبية' : 'متابعة جديدة عبر واتساب');
      setDescription('');
      const firstTpl = CADENCE_TEMPLATE_PRESETS[0];
      setTemplateId(firstTpl.id);
      setTemplateName(firstTpl.name);
      setMessagePreview(firstTpl.body);
      setTaskTitle('مكالمة متابعة أولى');
      setTargetStatusOnTrigger('متابعة لاحقاً');
    }
  }, [editingStep, nextDefaultDay, open]);

  if (!open) return null;

  const allTemplates = [
    ...CADENCE_TEMPLATE_PRESETS,
    ...quickReplies.map((qr) => ({
      id: qr.id,
      name: `${qr.label} (${qr.command})`,
      channel: 'whatsapp' as const,
      category: 'قوالب المؤسسة',
      body: qr.template,
    })),
  ];

  const handleSelectTemplate = (id: string) => {
    setTemplateId(id);
    const matched = allTemplates.find((t) => t.id === id);
    if (matched) {
      setTemplateName(matched.name);
      setMessagePreview(matched.body);
    }
  };

  const handleDayChange = (val: number) => {
    const cleanDay = Math.max(0, Math.min(90, Number.isFinite(val) ? Math.round(val) : 0));
    setDayOffset(cleanDay);
    setDelayHours(cleanDay * 24);
    if (cleanDay === 0) {
      setCondition('immediate');
    } else if (condition === 'immediate') {
      setCondition('if_no_reply');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const computedTiming = formatStepTimingLabel(dayOffset, delayHours, condition);
      await onSave({
        dayOffset,
        delayHours,
        timingLabel: computedTiming,
        condition,
        channel,
        title: title.trim(),
        description: description.trim() || undefined,
        templateId:
          channel === 'whatsapp' || channel === 'email' ? templateId || undefined : undefined,
        templateName:
          channel === 'whatsapp' || channel === 'email' ? templateName || undefined : undefined,
        messagePreview:
          channel === 'whatsapp' || channel === 'email'
            ? messagePreview.trim() || undefined
            : undefined,
        taskTitle: channel === 'call_task' ? taskTitle.trim() || title.trim() : undefined,
        targetStatusOnTrigger:
          channel === 'status_alert' ? targetStatusOnTrigger.trim() || 'متابعة لاحقاً' : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const renderChannelIcon = (ch: CadenceStepChannel) => {
    if (ch === 'whatsapp') return <MessageCircle className="h-4 w-4 text-[#059669]" />;
    if (ch === 'call_task') return <PhoneCall className="h-4 w-4 text-[#D97706]" />;
    if (ch === 'email') return <Mail className="h-4 w-4 text-[#2563EB]" />;
    return <BellRing className="h-4 w-4 text-[#4F46E5]" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadence-step-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <div>
            <h3
              id="cadence-step-modal-title"
              className="text-[15px] font-bold text-[#0F172A]"
            >
              {editingStep ? 'تعديل خطوة المتابعة' : 'إضافة خطوة جديدة إلى التسلسل'}
            </h3>
            <p className="text-[12px] text-[#64748B]">
              حدد التوقيت الشرطي، القناة أو الإجراء، والقالب المستخدم للخطوة.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الخطوة"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Channel Selection */}
          <div className="space-y-2">
            <label className="block text-[12px] font-bold text-[#334155]">
              نوع الإجراء / القناة
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CHANNEL_OPTIONS.map((opt) => {
                const active = channel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setChannel(opt.id);
                      if (!editingStep) {
                        if (opt.id === 'whatsapp') setTitle('إرسال رسالة واتساب متابعة');
                        else if (opt.id === 'call_task') setTitle('إنشاء مهمة اتصال للمسؤول');
                        else if (opt.id === 'email') setTitle('إرسال بريد متابعة بعرض تجريبي');
                        else setTitle('تنبيه أخير قبل نقل الحالة إلى "متابعة لاحقاً"');
                      }
                    }}
                    className={`flex items-start gap-2.5 rounded-lg border p-3 text-right transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">{renderChannelIcon(opt.id)}</span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-[#0F172A]">{opt.label}</p>
                      <p className="text-[11px] text-[#64748B] leading-snug">{opt.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timing & Condition */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="cadence-step-day"
                className="block text-[12px] font-semibold text-[#334155] mb-1"
              >
                اليوم (Day Offset)
              </label>
              <input
                id="cadence-step-day"
                type="number"
                min={0}
                max={90}
                value={dayOffset}
                onChange={(e) => handleDayChange(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cadence-step-hours"
                className="block text-[12px] font-semibold text-[#334155] mb-1"
              >
                المهلة بالساعات
              </label>
              <input
                id="cadence-step-hours"
                type="number"
                min={0}
                max={2160}
                value={delayHours}
                onChange={(e) => setDelayHours(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#0F172A] tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cadence-step-condition"
                className="block text-[12px] font-semibold text-[#334155] mb-1"
              >
                شرط التنفيذ
              </label>
              <select
                id="cadence-step-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as CadenceStepCondition)}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="immediate">تنفيذ فوري</option>
                <option value="if_no_reply">إذا لم يرد العميل</option>
                <option value="always">دائماً في هذا اليوم</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[12px] text-[#475569] flex items-center justify-between">
            <span>معاينة التوقيت في الخط الزمني:</span>
            <span className="font-bold text-[#0F172A]">
              {formatStepTimingLabel(dayOffset, delayHours, condition)}
            </span>
          </div>

          {/* Title & Description */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="cadence-step-title"
                className="block text-[12px] font-semibold text-[#334155] mb-1"
              >
                عنوان الخطوة
              </label>
              <input
                id="cadence-step-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: إرسال رسالة واتساب ترحيبية"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="cadence-step-desc"
                className="block text-[12px] font-semibold text-[#334155] mb-1"
              >
                وصف مختصر (اختياري)
              </label>
              <input
                id="cadence-step-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="توضيح الهدف من هذه الخطوة لفريق المبيعات..."
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Channel-Specific Config */}
          {(channel === 'whatsapp' || channel === 'email') && (
            <div className="space-y-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <label
                  htmlFor="cadence-step-template"
                  className="block text-[12px] font-bold text-[#334155] mb-1"
                >
                  اختيار القالب (Template Picker)
                </label>
                <select
                  id="cadence-step-template"
                  value={templateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-[12px] font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="">— اختر قالباً معتمداً أو اكتب نصاً مخصصاً —</option>
                  {allTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.category})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="cadence-step-preview"
                  className="block text-[11px] font-semibold text-[#64748B] mb-1"
                >
                  نص الرسالة / معاينة القالب
                </label>
                <textarea
                  id="cadence-step-preview"
                  rows={3}
                  value={messagePreview}
                  onChange={(e) => setMessagePreview(e.target.value)}
                  placeholder="أهلاً بك {{الاسم}}..."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-2.5 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          )}

          {channel === 'call_task' && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <label
                htmlFor="cadence-step-task-title"
                className="block text-[12px] font-bold text-[#334155] mb-1"
              >
                عنوان مهمة الاتصال المُنشأة للمسؤول
              </label>
              <input
                id="cadence-step-task-title"
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="مثال: مكالمة متابعة أولى"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          {channel === 'status_alert' && (
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <label
                htmlFor="cadence-step-target-status"
                className="block text-[12px] font-bold text-[#334155] mb-1"
              >
                الحالة المقترحة بعد التنبيه الأخير
              </label>
              <input
                id="cadence-step-target-status"
                type="text"
                value={targetStatusOnTrigger}
                onChange={(e) => setTargetStatusOnTrigger(e.target.value)}
                placeholder="مثال: متابعة لاحقاً"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="h-9 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
            >
              {saving ? 'جاري الحفظ...' : editingStep ? 'حفظ تعديلات الخطوة' : 'إضافة الخطوة للتسلسل'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
