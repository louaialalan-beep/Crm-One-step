import React, { useMemo, useState } from 'react';
import { Check, Search, UserPlus, X } from 'lucide-react';
import type {
  Cadence,
  CadenceEnrollment,
  CadenceTargetModule,
  Contact,
  Deal,
  Lead,
} from '../../types/crm';
import type { EnrollableEntityInput } from '../../utils/cadencesLogic';

interface CadenceEnrollModalProps {
  open: boolean;
  cadence: Cadence | null;
  leads: Lead[];
  contacts: Contact[];
  deals: Deal[];
  existingEnrollments: CadenceEnrollment[];
  onClose: () => void;
  onConfirmEnroll: (entities: EnrollableEntityInput[]) => Promise<void>;
}

export const CadenceEnrollModal: React.FC<CadenceEnrollModalProps> = ({
  open,
  cadence,
  leads,
  contacts,
  deals,
  existingEnrollments,
  onClose,
  onConfirmEnroll,
}) => {
  const [moduleTab, setModuleTab] = useState<CadenceTargetModule>(
    cadence?.targetModule ?? 'leads'
  );
  const [search, setSearch] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const activeSet = useMemo(() => {
    if (!cadence) return new Set<string>();
    return new Set(
      existingEnrollments
        .filter(
          (e) =>
            e.cadence_id === cadence.id &&
            (e.status === 'active' || e.status === 'paused')
        )
        .map((e) => `${e.entity_type}:${e.entity_id}`)
    );
  }, [cadence, existingEnrollments]);

  const candidates = useMemo<EnrollableEntityInput[]>(() => {
    const q = search.trim().toLowerCase();
    if (moduleTab === 'leads') {
      return leads
        .filter((l) => !l.converted)
        .filter(
          (l) =>
            !q ||
            l.fullName.toLowerCase().includes(q) ||
            l.unique_id.toLowerCase().includes(q) ||
            (l.phone ?? '').includes(q)
        )
        .map((l) => ({
          entity_type: 'leads' as const,
          entity_id: l.id,
          entity_name: l.fullName,
          entity_unique_id: l.unique_id,
          entity_phone: l.phone,
          entity_email: l.email,
          opt_out: l.opt_out,
        }));
    }
    if (moduleTab === 'contacts') {
      return contacts
        .filter(
          (c) =>
            !q ||
            c.fullName.toLowerCase().includes(q) ||
            (c.leadUniqueId ?? '').toLowerCase().includes(q) ||
            (c.phone ?? '').includes(q)
        )
        .map((c) => ({
          entity_type: 'contacts' as const,
          entity_id: c.id,
          entity_name: c.fullName,
          entity_unique_id: c.leadUniqueId,
          entity_phone: c.phone,
          entity_email: c.email,
          opt_out: c.opt_out,
        }));
    }
    return deals
      .filter((d) => d.stage !== 'مكتملة' && d.stage !== 'خسارة')
      .filter(
        (d) =>
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.accountName.toLowerCase().includes(q) ||
          (d.leadUniqueId ?? '').toLowerCase().includes(q)
      )
      .map((d) => ({
        entity_type: 'deals' as const,
        entity_id: d.id,
        entity_name: `${d.title} — ${d.accountName}`,
        entity_unique_id: d.leadUniqueId,
      }));
  }, [contacts, deals, leads, moduleTab, search]);

  if (!open || !cadence) return null;

  const toggleKey = (key: string) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleConfirm = async () => {
    const allPool: EnrollableEntityInput[] = [
      ...leads.map((l) => ({
        entity_type: 'leads' as const,
        entity_id: l.id,
        entity_name: l.fullName,
        entity_unique_id: l.unique_id,
        entity_phone: l.phone,
        entity_email: l.email,
        opt_out: l.opt_out,
      })),
      ...contacts.map((c) => ({
        entity_type: 'contacts' as const,
        entity_id: c.id,
        entity_name: c.fullName,
        entity_unique_id: c.leadUniqueId,
        entity_phone: c.phone,
        entity_email: c.email,
        opt_out: c.opt_out,
      })),
      ...deals.map((d) => ({
        entity_type: 'deals' as const,
        entity_id: d.id,
        entity_name: `${d.title} — ${d.accountName}`,
        entity_unique_id: d.leadUniqueId,
      })),
    ];

    const selectedSet = new Set(selectedKeys);
    const chosen = allPool.filter((item) =>
      selectedSet.has(`${item.entity_type}:${item.entity_id}`)
    );
    if (chosen.length === 0) return;

    setSubmitting(true);
    try {
      await onConfirmEnroll(chosen);
      setSelectedKeys([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cadence-enroll-modal-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
          <div>
            <h3
              id="cadence-enroll-modal-title"
              className="text-[15px] font-bold text-[#0F172A]"
            >
              إدراج سجلات في التسلسل: {cadence.name}
            </h3>
            <p className="text-[12px] text-[#64748B]">
              اختر العملاء المحتملين أو جهات الاتصال أو الصفقات لإدراجها فوراً في الخطوة الأولى.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الإدراج"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
              {(
                [
                  { id: 'leads', label: 'العملاء المحتملون' },
                  { id: 'contacts', label: 'جهات الاتصال' },
                  { id: 'deals', label: 'الصفقات' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModuleTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    moduleTab === tab.id
                      ? 'bg-[#FFFFFF] text-[#2563EB] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو RWQ-ID..."
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] pr-8 pl-3 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
            {candidates.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-[#64748B]">
                لا توجد سجلات مطابقة في هذا الموديول حالياً.
              </div>
            ) : (
              candidates.map((item) => {
                const key = `${item.entity_type}:${item.entity_id}`;
                const alreadyActive = activeSet.has(key);
                const checked = selectedKeys.includes(key);
                const disabled = alreadyActive || Boolean(item.opt_out);

                return (
                  <label
                    key={key}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12px] ${
                      disabled
                        ? 'bg-[#F8FAFC] opacity-65 cursor-not-allowed'
                        : 'hover:bg-[#F8FAFC] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggleKey(key)}
                        className="h-4 w-4 rounded border-[#CBD5E1] text-[#2563EB] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">
                          {item.entity_name}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-[#64748B] tabular-nums">
                          {item.entity_unique_id && (
                            <span className="font-mono" dir="ltr">
                              {item.entity_unique_id}
                            </span>
                          )}
                          {item.entity_phone && (
                            <span className="font-mono" dir="ltr">
                              {item.entity_phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {alreadyActive ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] shrink-0">
                        <Check className="h-3 w-3" />
                        <span>مدرج حالياً</span>
                      </span>
                    ) : item.opt_out ? (
                      <span className="rounded-md bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-semibold text-[#E11D48] shrink-0">
                        ملغي الاشتراك (opt_out)
                      </span>
                    ) : null}
                  </label>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
            <span className="text-[12px] font-semibold text-[#475569] tabular-nums">
              المحدد للإدراج: {selectedKeys.length} سجل
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[12px] font-semibold text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submitting || selectedKeys.length === 0}
                onClick={() => void handleConfirm()}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>
                  {submitting
                    ? 'جاري الإدراج...'
                    : `إدراج (${selectedKeys.length}) في التسلسل`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
