import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GripVertical,
  LifeBuoy,
  Mail,
  MessageSquare,
  Plus,
  Save,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type {
  WebformAssignmentMode,
  WebformDefinition,
  WebformFieldConfig,
  WebformFieldType,
  WebformType,
} from '../types/crm';
import {
  generateWebformEmbedSnippet,
  STANDARD_CASE_FIELD_OPTIONS,
  STANDARD_LEAD_FIELD_OPTIONS,
} from '../utils/serviceDeskLogic';

const ACCENT_PRESETS = ['#2563EB', '#0F766E', '#4F46E5', '#0284C7', '#1D4ED8', '#059669'];

const FIELD_TYPE_LABELS: Record<WebformFieldType, string> = {
  text: 'نص قصير',
  email: 'بريد إلكتروني',
  phone: 'رقم جوال / واتساب',
  textarea: 'نص طويل',
  select: 'قائمة اختيار',
};

function createDraftFromForm(form: WebformDefinition) {
  return {
    id: form.id,
    name: form.name,
    description: form.description || '',
    form_type: form.form_type,
    active: form.active,
    fields: form.fields.map((f) => ({ ...f, options: f.options ? [...f.options] : undefined })),
    assignment_mode: form.assignment_mode,
    assigned_owner_name: form.assigned_owner_name || '',
    auto_response_email: form.auto_response_email,
    auto_response_whatsapp: form.auto_response_whatsapp,
    auto_response_message: form.auto_response_message || '',
    thank_you_message: form.thank_you_message,
    redirect_url: form.redirect_url || '',
    honeypot_enabled: form.honeypot_enabled,
    primary_color: form.primary_color || '#2563EB',
  };
}

export const WebformsBuilderPage: React.FC = () => {
  const {
    webforms,
    customFields,
    users,
    currentOrgId,
    currentOrganization,
    saveWebform,
    deleteWebform,
    toggleWebformActive,
  } = useCrm();

  const [selectedId, setSelectedId] = useState<string>(webforms[0]?.id || '');
  const [activeTab, setActiveTab] = useState<'fields' | 'routing' | 'embed'>('fields');
  const [embedFormat, setEmbedFormat] = useState<'iframe' | 'js'>('js');
  const [draft, setDraft] = useState(() =>
    webforms[0]
      ? createDraftFromForm(webforms[0])
      : {
          id: undefined as string | undefined,
          name: 'نموذج تواصل ويب جديد',
          description: '',
          form_type: 'web_to_lead' as WebformType,
          active: true,
          fields: [
            {
              id: 'f_fullName',
              api_name: 'fullName',
              label: 'الاسم الكامل',
              field_type: 'text' as WebformFieldType,
              required: true,
              placeholder: 'أدخل اسمك الكامل',
            },
            {
              id: 'f_phone',
              api_name: 'phone',
              label: 'رقم الجوال / واتساب',
              field_type: 'phone' as WebformFieldType,
              required: true,
              placeholder: '+966 5X XXX XXXX',
            },
          ] as WebformFieldConfig[],
          assignment_mode: 'round_robin' as WebformAssignmentMode,
          assigned_owner_name: users[0]?.fullName || 'سارة المنصور',
          auto_response_email: true,
          auto_response_whatsapp: true,
          auto_response_message: 'شكراً لتواصلك معنا، سيتواصل معك فريقنا قريباً.',
          thank_you_message: 'شكراً لتواصلك معنا! تم استلام طلبك وسنتواصل معك خلال دقائق.',
          redirect_url: '',
          honeypot_enabled: true,
          primary_color: '#2563EB',
        }
  );

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'url' | 'embed' | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const selectedForm = useMemo(
    () => webforms.find((wf) => wf.id === selectedId) || webforms[0] || null,
    [webforms, selectedId]
  );

  useEffect(() => {
    if (selectedForm && selectedForm.id !== draft.id) {
      setSelectedId(selectedForm.id);
      setDraft(createDraftFromForm(selectedForm));
    }
  }, [selectedForm, draft.id]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const availableMappingOptions = useMemo(() => {
    const standard =
      draft.form_type === 'web_to_case'
        ? STANDARD_CASE_FIELD_OPTIONS
        : STANDARD_LEAD_FIELD_OPTIONS;

    const moduleFilter = draft.form_type === 'web_to_lead' ? 'leads' : 'contacts';
    const orgCustom = customFields
      .filter((cf) => cf.module === moduleFilter || cf.module === 'leads')
      .map((cf) => ({
        api_name: cf.api_name || cf.fieldKey,
        label: `${cf.label} (حقل مخصص)`,
        field_type: (cf.fieldType === 'select'
          ? 'select'
          : cf.fieldType === 'email'
            ? 'email'
            : cf.fieldType === 'phone'
              ? 'phone'
              : 'text') as WebformFieldType,
        placeholder: `أدخل ${cf.label}`,
        options: cf.options,
      }));

    return [...standard, ...orgCustom];
  }, [draft.form_type, customFields]);

  const activeUsers = useMemo(
    () => users.filter((u) => u.status === 'active').map((u) => u.fullName),
    [users]
  );

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.riwaqcrm.sa';
  const currentFormId = draft.id || selectedForm?.id || 'unsaved';
  const hostedPublicPath = `/forms/${encodeURIComponent(currentOrgId)}/${encodeURIComponent(currentFormId)}`;

  const embedBundle = useMemo(
    () =>
      generateWebformEmbedSnippet(origin, currentOrgId, {
        id: currentFormId,
        name: draft.name,
        form_type: draft.form_type,
      }),
    [origin, currentOrgId, currentFormId, draft.name, draft.form_type]
  );

  const activeSnippet = embedFormat === 'js' ? embedBundle.jsSnippet : embedBundle.iframeSnippet;

  const handleSelectForm = (wf: WebformDefinition) => {
    setSelectedId(wf.id);
    setDraft(createDraftFromForm(wf));
  };

  const handleCreateNew = async (formType: WebformType) => {
    const isCase = formType === 'web_to_case';
    const created = await saveWebform({
      name: isCase ? 'نموذج فتح تذكرة دعم جديد' : 'نموذج استقطاب عملاء محتملين جديد',
      description: isCase
        ? 'يرسل التذاكر مباشرة إلى فريق الدعم الفني مع احتساب SLA تلقائياً.'
        : 'يحوّل زوار موقعك مباشرة إلى عملاء محتملين بمعرّف RWQ تلقائي.',
      form_type: formType,
      active: true,
      fields: isCase
        ? [
            {
              id: `f_${Date.now()}_1`,
              api_name: 'contact_name',
              label: 'الاسم الكامل',
              field_type: 'text',
              required: true,
              placeholder: 'أدخل اسمك',
            },
            {
              id: `f_${Date.now()}_2`,
              api_name: 'contact_email',
              label: 'البريد الإلكتروني',
              field_type: 'email',
              required: true,
              placeholder: 'name@company.sa',
            },
            {
              id: `f_${Date.now()}_3`,
              api_name: 'subject',
              label: 'عنوان المشكلة',
              field_type: 'text',
              required: true,
              placeholder: 'صف المشكلة باختصار',
            },
            {
              id: `f_${Date.now()}_4`,
              api_name: 'priority',
              label: 'الأولوية',
              field_type: 'select',
              required: true,
              options: ['عاجلة', 'عالية', 'متوسطة', 'منخفضة'],
            },
            {
              id: `f_${Date.now()}_5`,
              api_name: 'description',
              label: 'التفاصيل',
              field_type: 'textarea',
              required: false,
              placeholder: 'اذكر تفاصيل الطلب...',
            },
          ]
        : [
            {
              id: `f_${Date.now()}_1`,
              api_name: 'fullName',
              label: 'الاسم الكامل',
              field_type: 'text',
              required: true,
              placeholder: 'الاسم الثلاثي',
            },
            {
              id: `f_${Date.now()}_2`,
              api_name: 'phone',
              label: 'رقم الجوال / واتساب',
              field_type: 'phone',
              required: true,
              placeholder: '+966 5X XXX XXXX',
            },
            {
              id: `f_${Date.now()}_3`,
              api_name: 'email',
              label: 'البريد الإلكتروني',
              field_type: 'email',
              required: false,
              placeholder: 'name@company.sa',
            },
            {
              id: `f_${Date.now()}_4`,
              api_name: 'company',
              label: 'اسم الشركة / الجهة',
              field_type: 'text',
              required: false,
              placeholder: 'اسم المنشأة',
            },
            {
              id: `f_${Date.now()}_5`,
              api_name: 'notes',
              label: 'كيف يمكننا مساعدتك؟',
              field_type: 'textarea',
              required: false,
              placeholder: 'اكتب متطلباتك...',
            },
          ],
      assignment_mode: 'round_robin',
      assigned_owner_name: activeUsers[0] || 'سارة المنصور',
      auto_response_email: true,
      auto_response_whatsapp: !isCase,
      auto_response_message: isCase
        ? 'تم تسجيل تذكرتك بنجاح وسيتواصل معك فريق الدعم الفني وفق اتفاقية SLA.'
        : 'شكراً لتواصلك معنا، سيقوم أحد مستشارينا بالتواصل معك قريباً.',
      thank_you_message: isCase
        ? 'تم تسجيل تذكرة الدعم بنجاح وسيتم التواصل معك في أقرب وقت.'
        : 'شكراً لتواصلك! تم تسجيل طلبك بنجاح وسيتواصل معك فريق المبيعات قريباً.',
      redirect_url: '',
      honeypot_enabled: true,
      primary_color: isCase ? '#0F766E' : '#2563EB',
    });

    setSelectedId(created.id);
    setDraft(createDraftFromForm(created));
    setActiveTab('fields');
    showToast(`تم إنشاء نموذج "${created.name}" وحفظه بنجاح.`);
  };

  const handleSave = async () => {
    if (!draft.name.trim()) {
      showToast('يرجى إدخال اسم النموذج قبل الحفظ.');
      return;
    }
    if (draft.fields.length === 0) {
      showToast('يجب إضافة حقل واحد على الأقل داخل النموذج.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveWebform(draft);
      setSelectedId(saved.id);
      setDraft(createDraftFromForm(saved));
      showToast('تم حفظ إعدادات النموذج ومزامنته مع الرابط العام بنجاح.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (webforms.length <= 1) {
      showToast('يجب الإبقاء على نموذج واحد على الأقل للمؤسسة.');
      return;
    }
    await deleteWebform(id);
    const next = webforms.find((w) => w.id !== id);
    if (next) {
      setSelectedId(next.id);
      setDraft(createDraftFromForm(next));
    }
    showToast('تم حذف النموذج.');
  };

  const handleAddField = (apiName?: string) => {
    const chosen =
      availableMappingOptions.find((o) => o.api_name === apiName) ||
      availableMappingOptions.find(
        (o) => !draft.fields.some((existing) => existing.api_name === o.api_name)
      ) ||
      availableMappingOptions[0];

    const newField: WebformFieldConfig = {
      id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      api_name: chosen?.api_name || 'notes',
      label: chosen?.label.replace(' (حقل مخصص)', '') || 'حقل جديد',
      field_type: chosen?.field_type || 'text',
      required: false,
      placeholder: chosen?.placeholder || '',
      options:
        chosen?.field_type === 'select'
          ? chosen.options || ['خيار 1', 'خيار 2', 'خيار 3']
          : undefined,
    };
    setDraft((prev) => ({ ...prev, fields: [...prev.fields, newField] }));
  };

  const handleUpdateField = (index: number, patch: Partial<WebformFieldConfig>) => {
    setDraft((prev) => ({
      ...prev,
      fields: prev.fields.map((f, idx) => (idx === index ? { ...f, ...patch } : f)),
    }));
  };

  const handleRemoveField = (index: number) => {
    if (draft.fields.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, idx) => idx !== index),
    }));
  };

  const handleMoveField = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= draft.fields.length || fromIdx === toIdx) return;
    setDraft((prev) => {
      const next = [...prev.fields];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, fields: next };
    });
  };

  const handleCopy = async (text: string, key: 'url' | 'embed') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      showToast('تعذر النسخ التلقائي — يرجى تحديد النص ونسخه يدوياً.');
    }
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <Link to="/settings" className="hover:text-blue-600 transition-colors">
              مركز الإعدادات
            </Link>
            <span>/</span>
            <span className="text-slate-700 font-medium">منشئ نماذج الويب (Webforms)</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            منشئ نماذج الويب — Web-to-Lead & Web-to-Case
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            اربط نماذج موقعك مباشرة بحقول {currentOrganization?.name || 'مؤسستك'} القياسية والمخصصة مع التوزيع التلقائي وحماية Honeypot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCreateNew('web_to_lead')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>نموذج عميل (Lead)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCreateNew('web_to_case')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 whitespace-nowrap transition-colors"
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>نموذج تذكرة (Case)</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shadow-xs transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ النموذج'}</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <Check className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Column: List of Org Webforms */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">نماذج المؤسسة</h2>
              </div>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {webforms.length} نموذج
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {webforms.map((wf) => {
                const isSelected = wf.id === draft.id;
                const isLead = wf.form_type === 'web_to_lead';
                return (
                  <div
                    key={wf.id}
                    onClick={() => handleSelectForm(wf)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50/70 border-r-4 border-r-blue-600'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md whitespace-nowrap ${
                              isLead
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-teal-100 text-teal-700'
                            }`}
                          >
                            {isLead ? 'Web-to-Lead' : 'Web-to-Case'}
                          </span>
                          {wf.honeypot_enabled && (
                            <span
                              title="حماية Honeypot مفعّلة"
                              className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700"
                            >
                              <ShieldCheck className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-slate-900 truncate">{wf.name}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 tabular-nums">
                          <span>{wf.fields.length} حقل</span>
                          <span>•</span>
                          <span>{wf.submissions_count} إرسال</span>
                          <span>•</span>
                          <span className="truncate">
                            {wf.assignment_mode === 'round_robin'
                              ? 'توزيع دوري'
                              : wf.assigned_owner_name || 'مسؤول محدد'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleWebformActive(wf.id, !wf.active);
                          }}
                          title={wf.active ? 'إيقاف النموذج' : 'تفعيل النموذج'}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            wf.active ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              wf.active ? '-translate-x-4.5' : '-translate-x-1'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(wf.id);
                          }}
                          title="حذف النموذج"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hosted Public Form URL Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">الرابط العام المستضاف</span>
              <span className="text-[11px] text-emerald-700 font-medium">يعمل بدون تسجيل دخول</span>
            </div>
            <div
              dir="ltr"
              className="text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-700 truncate"
            >
              {embedBundle.hostedUrl}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(embedBundle.hostedUrl, 'url')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {copiedKey === 'url' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
              <Link
                to={hostedPublicPath}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>فتح النموذج</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Left Column: Builder Tabs & Live Preview */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  اسم النموذج
                </label>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div className="md:col-span-4">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  نوع النموذج
                </label>
                <select
                  value={draft.form_type}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, form_type: e.target.value as WebformType }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="web_to_lead">عميل محتمل (Web-to-Lead)</option>
                  <option value="web_to_case">تذكرة دعم (Web-to-Case)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1 border-b border-slate-100 -mb-4 pt-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('fields')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === 'fields'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>الحقول وربط api_name ({draft.fields.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('routing')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === 'routing'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>التوزيع التلقائي والرد الآلي</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('embed')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap transition-colors ${
                  activeTab === 'embed'
                    ? 'border-blue-600 text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>كود التضمين والمعاينة الحية</span>
              </button>
            </div>
          </div>

          {activeTab === 'fields' && (
            <div className="p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="text-xs text-slate-600">
                  اسحب الحقول لإعادة ترتيبها أو استخدم أزرار التحريك، واربط كل حقل بـ{' '}
                  <code className="font-mono text-blue-700">api_name</code> قياسي أو مخصص.
                </div>
                <button
                  type="button"
                  onClick={() => handleAddField()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة حقل</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {draft.fields.map((field, index) => (
                  <div
                    key={field.id}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== index) {
                        handleMoveField(dragIndex, index);
                      }
                      setDragIndex(null);
                    }}
                    className={`border rounded-xl p-3 bg-white transition-all ${
                      dragIndex === index
                        ? 'border-blue-400 ring-2 ring-blue-100 opacity-75'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                      <div className="md:col-span-1 flex md:flex-col items-center gap-1 text-slate-400">
                        <GripVertical className="w-4 h-4 cursor-grab" />
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveField(index, index - 1)}
                            className="p-0.5 hover:text-slate-700 disabled:opacity-30"
                            title="تحريك لأعلى"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draft.fields.length - 1}
                            onClick={() => handleMoveField(index, index + 1)}
                            className="p-0.5 hover:text-slate-700 disabled:opacity-30"
                            title="تحريك لأسفل"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          حقل CRM (api_name)
                        </label>
                        <select
                          value={field.api_name}
                          onChange={(e) => {
                            const opt = availableMappingOptions.find(
                              (o) => o.api_name === e.target.value
                            );
                            handleUpdateField(index, {
                              api_name: e.target.value,
                              label: opt ? opt.label.replace(' (حقل مخصص)', '') : field.label,
                              field_type: opt?.field_type || field.field_type,
                              placeholder: opt?.placeholder || field.placeholder,
                              options: opt?.options || field.options,
                            });
                          }}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 font-medium text-slate-800"
                        >
                          {availableMappingOptions.map((opt) => (
                            <option key={opt.api_name} value={opt.api_name}>
                              {opt.label} ({opt.api_name})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          عنوان الحقل الظاهر للعميل
                        </label>
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => handleUpdateField(index, { label: e.target.value })}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                          نوع الإدخال
                        </label>
                        <select
                          value={field.field_type}
                          onChange={(e) =>
                            handleUpdateField(index, {
                              field_type: e.target.value as WebformFieldType,
                              options:
                                e.target.value === 'select' && !field.options?.length
                                  ? ['عاجلة', 'عالية', 'متوسطة', 'منخفضة']
                                  : field.options,
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                        >
                          {(Object.keys(FIELD_TYPE_LABELS) as WebformFieldType[]).map((ft) => (
                            <option key={ft} value={ft}>
                              {FIELD_TYPE_LABELS[ft]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="md:col-span-3 flex items-center justify-end gap-2 pt-3 md:pt-4">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) =>
                              handleUpdateField(index, { required: e.target.checked })
                            }
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>إلزامي</span>
                        </label>
                        <button
                          type="button"
                          disabled={draft.fields.length <= 1}
                          onClick={() => handleRemoveField(index)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 disabled:opacity-30 rounded-lg hover:bg-rose-50 transition-colors"
                          title="حذف الحقل"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={field.placeholder || ''}
                        onChange={(e) => handleUpdateField(index, { placeholder: e.target.value })}
                        placeholder="نص إرشادي داخل الحقل (Placeholder)..."
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-600"
                      />
                      {field.field_type === 'select' && (
                        <input
                          type="text"
                          value={(field.options || []).join('، ')}
                          onChange={(e) =>
                            handleUpdateField(index, {
                              options: e.target.value
                                .split(/[،,]/)
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          placeholder="خيارات القائمة مفصولة بفاصلة..."
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-600"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'routing' && (
            <div className="p-5 space-y-5">
              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    قاعدة التوزيع التلقائي (Auto-Assignment)
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, assignment_mode: 'round_robin' }))
                    }
                    className={`p-3 rounded-xl border text-right transition-all ${
                      draft.assignment_mode === 'round_robin'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">توزيع دوري تلقائي (Round-Robin)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      يوزّع السجلات الواردة بالتساوي بين أعضاء الفريق النشطين.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, assignment_mode: 'specific_owner' }))
                    }
                    className={`p-3 rounded-xl border text-right transition-all ${
                      draft.assignment_mode === 'specific_owner'
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">إسناد لمسؤول محدد</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      إسناد جميع الطلبات الواردة من هذا النموذج لموظف واحد.
                    </p>
                  </button>
                </div>

                {draft.assignment_mode === 'specific_owner' && (
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      اختر المسؤول المخصص
                    </label>
                    <div className="relative max-w-sm">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                      <select
                        value={draft.assigned_owner_name}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, assigned_owner_name: e.target.value }))
                        }
                        className="w-full pr-9 pl-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        {(activeUsers.length > 0
                          ? activeUsers
                          : ['سلمان عبد العزيز القحطاني', 'سارة المنصور', 'نورة السبيعي']
                        ).map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">الرد التلقائي الفوري للعميل</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <div className="flex items-center gap-2.5">
                      <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">رد آلي عبر البريد الإلكتروني</p>
                        <p className="text-[11px] text-slate-500">إرسال رسالة تأكيد فورية بالرقم المرجعي</p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.auto_response_email}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, auto_response_email: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <div className="flex items-center gap-2.5">
                      <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">رد آلي عبر واتساب الأعمال</p>
                        <p className="text-[11px] text-slate-500">إرسال رسالة ترحيبية عبر قناة واتساب</p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.auto_response_whatsapp}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, auto_response_whatsapp: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-emerald-600"
                    />
                  </label>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-3.5">
                <h3 className="text-sm font-bold text-slate-900">بعد الإرسال والحماية من السبام</h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    رسالة الشكر بعد الإرسال (Thank-You Message)
                  </label>
                  <textarea
                    rows={2}
                    value={draft.thank_you_message}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, thank_you_message: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      رابط التوجيه بعد الإرسال (اختياري)
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={draft.redirect_url}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, redirect_url: e.target.value }))
                      }
                      placeholder="https://company.sa/thank-you"
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      لون هوية النموذج
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      {ACCENT_PRESETS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, primary_color: color }))}
                          className={`w-7 h-7 rounded-full border-2 transition-transform ${
                            draft.primary_color === color
                              ? 'border-slate-900 scale-110'
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-emerald-950">
                        تفعيل حماية Honeypot ضد الرسائل الآلية (Anti-Spam)
                      </p>
                      <p className="text-[11px] text-emerald-800">
                        يحجب الطلبات الآلية تلقائياً عبر حقل مخفي غير مرئي للزوار البشريين.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.honeypot_enabled}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, honeypot_enabled: e.target.checked }))
                    }
                    className="rounded border-emerald-400 text-emerald-600"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'embed' && (
            <div className="p-5 space-y-5">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      كود التضمين الجاهز (HTML / JS Embed Snippet)
                    </h3>
                    <p className="text-xs text-slate-500">
                      انسخ هذا الكود وألصقه في أي صفحة في موقعك الإلكتروني لاستقبال السجلات مباشرة في CRM.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setEmbedFormat('js')}
                        className={`px-2.5 py-1 rounded-md font-semibold ${
                          embedFormat === 'js'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600'
                        }`}
                      >
                        JS Snippet
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmbedFormat('iframe')}
                        className={`px-2.5 py-1 rounded-md font-semibold ${
                          embedFormat === 'iframe'
                            ? 'bg-white text-blue-700 shadow-2xs'
                            : 'text-slate-600'
                        }`}
                      >
                        HTML iFrame
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(activeSnippet, 'embed')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap transition-colors"
                    >
                      {copiedKey === 'embed' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الكود</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <pre
                  dir="ltr"
                  className="bg-slate-950 text-slate-100 text-[11px] font-mono p-4 rounded-xl overflow-x-auto max-h-64 border border-slate-800"
                >
                  {activeSnippet}
                </pre>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Eye className="w-4 h-4 text-blue-600" />
                    <span>معاينة حية لمظهر النموذج العام</span>
                  </div>
                  <Link
                    to={hostedPublicPath}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <span>تجربة الإرسال الحقيقي</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3.5">
                  <div className="border-b border-slate-100 pb-3">
                    <h4 className="text-base font-bold text-slate-900">{draft.name}</h4>
                    {draft.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{draft.description}</p>
                    )}
                  </div>
                  {draft.fields.map((f) => (
                    <div key={f.id}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {f.label}
                        {f.required && <span className="text-rose-500 mr-1">*</span>}
                      </label>
                      {f.field_type === 'textarea' ? (
                        <textarea
                          rows={2}
                          disabled
                          placeholder={f.placeholder || ''}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
                        />
                      ) : f.field_type === 'select' ? (
                        <select
                          disabled
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
                        >
                          {(f.options || ['خيار افتراضي']).map((opt) => (
                            <option key={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={f.field_type === 'phone' ? 'tel' : f.field_type}
                          disabled
                          placeholder={f.placeholder || ''}
                          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50"
                        />
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 rounded-lg text-white text-xs font-bold"
                    style={{ backgroundColor: draft.primary_color || '#2563EB' }}
                  >
                    {draft.form_type === 'web_to_case' ? 'إرسال تذكرة الدعم' : 'إرسال الطلب'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
