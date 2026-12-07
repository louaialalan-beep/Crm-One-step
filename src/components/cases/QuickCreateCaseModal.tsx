import React, { useEffect, useState } from 'react';
import { LifeBuoy, X } from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import type { CaseOrigin, CasePriority, SupportCase } from '../../types/crm';
import { CASE_PRIORITIES } from '../../utils/serviceDeskLogic';

export interface QuickCreateCaseModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (created: SupportCase) => void;
  prefill?: {
    subject?: string;
    description?: string;
    priority?: CasePriority;
    origin?: CaseOrigin;
    category?: string;
    contact_id?: string;
    contact_name?: string;
    contact_email?: string;
    contact_phone?: string;
    account_id?: string;
    account_name?: string;
    deal_id?: string;
    deal_title?: string;
    lead_unique_id?: string;
  };
}

const CATEGORIES = ['دعم فني', 'الفوترة وZATCA', 'ربط ميتا وواتساب', 'طلب تدريب', 'شكوى / تصعيد', 'أخرى'];

export const QuickCreateCaseModal: React.FC<QuickCreateCaseModalProps> = ({
  open,
  onClose,
  onCreated,
  prefill,
}) => {
  const { contacts, accounts, deals, users, slaPolicy, currentUser, createSupportCase } = useCrm();

  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<CasePriority>('متوسطة');
  const [category, setCategory] = useState('دعم فني');
  const [origin, setOrigin] = useState<CaseOrigin>('manual');
  const [ownerName, setOwnerName] = useState(currentUser?.fullName || 'سلمان عبد العزيز القحطاني');
  const [contactId, setContactId] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [accountId, setAccountId] = useState('');
  const [accountName, setAccountName] = useState('');
  const [dealId, setDealId] = useState('');
  const [dealTitle, setDealTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubject(prefill?.subject || '');
    setDescription(prefill?.description || '');
    setPriority(prefill?.priority || 'متوسطة');
    setCategory(prefill?.category || 'دعم فني');
    setOrigin(prefill?.origin || 'manual');
    setOwnerName(currentUser?.fullName || users[0]?.fullName || 'سلمان عبد العزيز القحطاني');
    setContactId(prefill?.contact_id || '');
    setContactName(prefill?.contact_name || '');
    setContactEmail(prefill?.contact_email || '');
    setContactPhone(prefill?.contact_phone || '');
    setAccountId(prefill?.account_id || '');
    setAccountName(prefill?.account_name || '');
    setDealId(prefill?.deal_id || '');
    setDealTitle(prefill?.deal_title || '');
  }, [open, prefill, currentUser?.fullName, users]);

  if (!open) return null;

  const handleSelectContact = (id: string) => {
    setContactId(id);
    const found = contacts.find((c) => c.id === id);
    if (found) {
      setContactName(found.fullName);
      setContactEmail(found.email || '');
      setContactPhone(found.phone || '');
      if (found.accountId) {
        setAccountId(found.accountId);
        setAccountName(found.accountName || '');
      }
    }
  };

  const handleSelectAccount = (id: string) => {
    setAccountId(id);
    const found = accounts.find((a) => a.id === id);
    if (found) setAccountName(found.name);
  };

  const handleSelectDeal = (id: string) => {
    setDealId(id);
    const found = deals.find((d) => d.id === id);
    if (found) setDealTitle(found.title);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !contactName.trim()) return;
    setSubmitting(true);
    try {
      const created = await createSupportCase({
        subject,
        description,
        priority,
        origin,
        category,
        owner_name: ownerName,
        contact_id: contactId || undefined,
        contact_name: contactName,
        contact_email: contactEmail || undefined,
        contact_phone: contactPhone || undefined,
        account_id: accountId || undefined,
        account_name: accountName || undefined,
        deal_id: dealId || undefined,
        deal_title: dealTitle || undefined,
        lead_unique_id: prefill?.lead_unique_id,
      });
      onCreated?.(created);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const slaHours = slaPolicy.targets_hours[priority] || 24;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="إنشاء تذكرة دعم جديدة"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <LifeBuoy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">إنشاء تذكرة دعم جديدة (Case)</h2>
              <p className="text-[11px] text-slate-500">
                مهلة SLA للأولوية المختارة ({priority}):{' '}
                <strong className="text-slate-800 tabular-nums">{slaHours} ساعة</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 overflow-y-auto">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              عنوان التذكرة <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="مثال: استفسار حول ربط الفوترة الإلكترونية أو توقف إشعارات واتساب"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الأولوية</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as CasePriority)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {CASE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p} ({slaPolicy.targets_hours[p]}س)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">المسؤول</label>
              <select
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                {users.map((u) => (
                  <option key={u.uid} value={u.fullName}>
                    {u.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Linked CRM Entities */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
            <p className="text-[11px] font-bold text-slate-600">بيانات العميل والربط بسجلات CRM</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  ربط بجهة اتصال حالية
                </label>
                <select
                  value={contactId}
                  onChange={(e) => handleSelectContact(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">-- إدخال يدوي أو اختيار --</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} {c.accountName ? `(${c.accountName})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  اسم العميل <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="اسم مقدم التذكرة"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  البريد الإلكتروني (للبوابة)
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="client@company.sa"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  رقم الجوال
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+966 5X XXX XXXX"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  الشركة / الحساب
                </label>
                <select
                  value={accountId}
                  onChange={(e) => handleSelectAccount(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">-- بدون حساب --</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  الصفقة المرتبطة (اختياري)
                </label>
                <select
                  value={dealId}
                  onChange={(e) => handleSelectDeal(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">-- بدون صفقة --</option>
                  {deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">وصف المشكلة أو الطلب</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب التفاصيل والخطوات المتوقعة..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'جارٍ الإنشاء...' : 'إنشاء التذكرة وبدء مؤقت SLA'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
