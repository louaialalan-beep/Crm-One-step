import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  MessageCircle,
  MessagesSquare,
  Plus,
  RotateCcw,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type {
  AiAgentChannel,
  AiAgentConfig,
  AiAutoResponderScope,
  AiKnowledgeProduct,
  AiPricingFaqItem,
} from '../types/crm';
import { AI_TONE_OPTIONS, type AiChatTurn } from '../utils/aiSalesAgentLogic';

interface PlaygroundMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  body: string;
  timestampLabel: string;
  engine?: 'gemini' | 'local_kb_fallback';
  handover?: {
    shouldHandover: boolean;
    reasonAr?: string;
    assignedRep?: string | null;
  };
}

const SAMPLE_PROMPTS = [
  'السلام عليكم، كم سعر باقة المؤسسات لـ 30 مستخدم؟',
  'ممكن خصم خاص للاشتراك السنوي؟',
  'أبغى أكلم موظف مبيعات لو سمحت',
];

export const AiAgentSettingsPage: React.FC = () => {
  const {
    aiAgentConfig,
    saveAiAgentConfig,
    requestAiDraftReply,
    currentOrganization,
    users,
  } = useCrm();

  const [draft, setDraft] = useState<AiAgentConfig>(aiAgentConfig);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Product form state
  const [addingProduct, setAddingProduct] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdSummary, setNewProdSummary] = useState('');

  // Add FAQ form state
  const [addingFaq, setAddingFaq] = useState(false);
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');

  // Live Playground state
  const [playgroundChannel, setPlaygroundChannel] = useState<AiAgentChannel>('whatsapp');
  const [playgroundInput, setPlaygroundInput] = useState('');
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundError, setPlaygroundError] = useState<string | null>(null);
  const [playgroundMessages, setPlaygroundMessages] = useState<PlaygroundMessage[]>([
    {
      id: 'pg_welcome',
      direction: 'outbound',
      body: 'مرحباً بك في ساحة الاختبار الحية لوكيل المبيعات الذكي. جرّب إرسال رسالة عميل لمعاينة الرد وفق قاعدة المعرفة ونبرة الصوت وقواعد التحويل الذكي قبل التفعيل.',
      timestampLabel: 'الآن',
    },
  ]);

  // Sync draft when organization changes
  useEffect(() => {
    setDraft(aiAgentConfig);
  }, [aiAgentConfig.id, aiAgentConfig.org_id]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeSalesReps = useMemo(() => {
    const orgReps = users
      .filter((u) => u.status === 'active' && (!u.org_id || u.org_id === currentOrganization.org_id))
      .map((u) => u.fullName);
    return orgReps.length > 0
      ? orgReps
      : ['سلمان عبد العزيز القحطاني', 'سارة المنصور', 'نورة السبيعي', 'طارق الدوسري'];
  }, [currentOrganization.org_id, users]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveAiAgentConfig(draft);
      setToast({
        type: 'success',
        text: `تم حفظ إعدادات وكيل المبيعات الذكي وقاعدة المعرفة لمؤسسة "${currentOrganization.name}" بنجاح.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حفظ الإعدادات.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddProduct = () => {
    if (!newProdName.trim()) return;
    const nextItem: AiKnowledgeProduct = {
      id: `prod_${Date.now()}`,
      name: newProdName.trim(),
      priceLabel: newProdPrice.trim() || 'حسب الطلب',
      summary: newProdSummary.trim() || 'تفاصيل المنتج أو الخدمة.',
    };
    setDraft((prev) => ({ ...prev, products: [...prev.products, nextItem] }));
    setNewProdName('');
    setNewProdPrice('');
    setNewProdSummary('');
    setAddingProduct(false);
  };

  const handleDeleteProduct = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const handleAddFaq = () => {
    if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) return;
    const nextItem: AiPricingFaqItem = {
      id: `faq_${Date.now()}`,
      question: newFaqQuestion.trim(),
      answer: newFaqAnswer.trim(),
    };
    setDraft((prev) => ({ ...prev, pricingFaq: [...prev.pricingFaq, nextItem] }));
    setNewFaqQuestion('');
    setNewFaqAnswer('');
    setAddingFaq(false);
  };

  const handleDeleteFaq = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      pricingFaq: prev.pricingFaq.filter((f) => f.id !== id),
    }));
  };

  const handleRunPlayground = async (messageOverride?: string) => {
    const text = (messageOverride ?? playgroundInput).trim();
    if (!text || playgroundLoading) return;

    const nowLabel = new Date().toLocaleTimeString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: PlaygroundMessage = {
      id: `pg_u_${Date.now()}`,
      direction: 'inbound',
      body: text,
      timestampLabel: nowLabel,
    };

    const nextHistory = [...playgroundMessages, userMsg];
    setPlaygroundMessages(nextHistory);
    setPlaygroundInput('');
    setPlaygroundError(null);
    setPlaygroundLoading(true);

    try {
      const turns: AiChatTurn[] = nextHistory
        .filter((m) => m.id !== 'pg_welcome')
        .map((m) => ({
          direction: m.direction,
          body: m.body,
          timestampLabel: m.timestampLabel,
        }));

      const res = await requestAiDraftReply({
        channel: playgroundChannel,
        customerName: 'عميل تجريبي',
        lastCustomerMessage: text,
        messages: turns,
        overrideConfig: draft,
      });

      setPlaygroundMessages((prev) => [
        ...prev,
        {
          id: `pg_ai_${Date.now()}`,
          direction: 'outbound',
          body: res.reply,
          timestampLabel: new Date().toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          engine: res.engine,
          handover: res.handover,
        },
      ]);
    } catch (err) {
      setPlaygroundError(
        err instanceof Error ? err.message : 'تعذر توليد رد تجريبي حالياً.'
      );
    } finally {
      setPlaygroundLoading(false);
    }
  };

  const renderSwitch = (
    checked: boolean,
    onToggle: () => void,
    ariaLabel: string
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onToggle}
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
  );

  const enabledChannelsCount = [
    draft.enabledChannels.whatsapp,
    draft.enabledChannels.instagram,
    draft.enabledChannels.messenger,
  ].filter(Boolean).length;

  return (
    <div className="space-y-4 pb-12">
      {/* Flush Header Strip */}
      <header className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-5 py-4 space-y-3">
        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
          <Link to="/settings" className="hover:text-[#2563EB] font-medium">
            الإعدادات والنظام
          </Link>
          <ChevronLeft className="h-3 w-3 text-[#94A3B8]" />
          <span className="font-bold text-[#0F172A]">وكيل المبيعات الذكي ومساعد المحادثات</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[20px] font-bold text-[#0F172A] leading-tight">
                  وكيل المبيعات الذكي ومساعد المحادثات
                </h1>
                <span className="text-[12px] font-medium text-[#64748B]" dir="ltr">
                  · AI Sales Agent &amp; Copilot
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#64748B]">
                إعداد الرد الآلي الذكي وقاعدة المعرفة وقواعد التحويل البشري المعزولة لمؤسسة{' '}
                <strong className="text-[#334155]">{currentOrganization.name}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3 text-[12px] text-[#475569] tabular-nums">
              <span>
                الحالة:{' '}
                <strong
                  className={draft.autoResponderEnabled ? 'text-[#059669]' : 'text-[#64748B]'}
                >
                  {draft.autoResponderEnabled ? 'مفعل' : 'متوقف'}
                </strong>
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                القنوات: <strong className="text-[#0F172A]">{enabledChannelsCount}/3</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap cursor-pointer transition-colors"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[12px] font-semibold ${
            toast.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#FECDD3] bg-[#FFF1F2] text-[#9F1239]'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-[#E11D48] shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="إغلاق الإشعار"
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace: Right 7 cols Settings & Knowledge Base | Left 5 cols Sticky Live Playground */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* RIGHT COLUMN (Settings + Knowledge Base + Smart Handover) */}
        <div className="xl:col-span-7 space-y-4">
          {/* 1. AI Auto-Responder Activation & Channels */}
          <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-[#F1F5F9] pb-4">
              <div>
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  تفعيل الرد الآلي الذكي خارج الدوام / للرد الأولي (AI Auto-Responder)
                </h2>
                <p className="mt-1 text-[12px] text-[#64748B]">
                  يرد الوكيل الذكي فوراً على استفسارات العملاء الواردة باستخدام قاعدة المعرفة ويؤهل العميل حتى استلام المندوب.
                </p>
              </div>
              <div className="pt-0.5">
                {renderSwitch(
                  draft.autoResponderEnabled,
                  () =>
                    setDraft((prev) => ({
                      ...prev,
                      autoResponderEnabled: !prev.autoResponderEnabled,
                    })),
                  'تفعيل الرد الآلي الذكي'
                )}
              </div>
            </div>

            {/* Scope Selector */}
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-[#334155]">
                نطاق تشغيل الرد الآلي
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'after_hours',
                      label: 'خارج أوقات الدوام',
                      desc: 'تغطية المساء والإجازات تلقائياً',
                    },
                    {
                      id: 'initial_reply',
                      label: 'للرد الأولي الفوري',
                      desc: 'ترحيب وتأهيل أول رسالة فقط',
                    },
                    {
                      id: 'always',
                      label: 'نشط على مدار الساعة',
                      desc: 'رد تلقائي ما لم يتحول ليدوي',
                    },
                  ] as Array<{ id: AiAutoResponderScope; label: string; desc: string }>
                ).map((opt) => {
                  const active = draft.autoResponderScope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, autoResponderScope: opt.id }))
                      }
                      className={`rounded-lg border p-3 text-right transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <p
                        className={`text-[12px] font-bold ${
                          active ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                        }`}
                      >
                        {opt.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channels Toggles */}
            <div className="space-y-2 pt-1">
              <label className="block text-[12px] font-semibold text-[#334155]">
                القنوات المفعّلة للرد الآلي
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    {
                      key: 'whatsapp',
                      label: 'واتساب الأعمال',
                      sub: 'WhatsApp',
                      icon: <MessageCircle className="h-4 w-4 text-[#059669]" />,
                    },
                    {
                      key: 'instagram',
                      label: 'إنستغرام دايركت',
                      sub: 'Instagram',
                      icon: <Camera className="h-4 w-4 text-[#E11D48]" />,
                    },
                    {
                      key: 'messenger',
                      label: 'فيسبوك ماسنجر',
                      sub: 'Messenger',
                      icon: <MessagesSquare className="h-4 w-4 text-[#2563EB]" />,
                    },
                  ] as const
                ).map((ch) => {
                  const isOn = draft.enabledChannels[ch.key];
                  return (
                    <div
                      key={ch.key}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                        isOn
                          ? 'border-[#CBD5E1] bg-[#FFFFFF]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-80'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {ch.icon}
                        <div className="min-w-0">
                          <p className="text-[12px] font-bold text-[#0F172A] truncate">
                            {ch.label}
                          </p>
                          <p className="text-[10.5px] text-[#64748B]" dir="ltr">
                            {ch.sub}
                          </p>
                        </div>
                      </div>
                      {renderSwitch(
                        isOn,
                        () =>
                          setDraft((prev) => ({
                            ...prev,
                            enabledChannels: {
                              ...prev.enabledChannels,
                              [ch.key]: !prev.enabledChannels[ch.key],
                            },
                          })),
                        `تفعيل قناة ${ch.label}`
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 2. Company Knowledge Base & Tone Editor */}
          <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-5">
            <div className="border-b border-[#F1F5F9] pb-3">
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                قاعدة معرفة المنشأة ونبرة التواصل (Knowledge Base &amp; Tone)
              </h2>
              <p className="mt-0.5 text-[12px] text-[#64748B]">
                تعتمد جميع الردود المقترحة والردود التلقائية على هذه البيانات فقط لضمان دقة الأسعار والخدمات.
              </p>
            </div>

            {/* Tone Selector */}
            <div className="space-y-2">
              <label className="block text-[12px] font-semibold text-[#334155]">
                نبرة صوت الوكيل الذكي
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {AI_TONE_OPTIONS.map((toneOpt) => {
                  const selected = draft.tone === toneOpt.id;
                  return (
                    <button
                      key={toneOpt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, tone: toneOpt.id }))}
                      className={`rounded-lg border p-3 text-right transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        selected
                          ? 'border-[#2563EB] bg-[#EFF6FF]/65'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div>
                        <p
                          className={`text-[12.5px] font-bold ${
                            selected ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                          }`}
                        >
                          {toneOpt.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] leading-relaxed">
                          {toneOpt.subtitle}
                        </p>
                      </div>
                      <p className="border-t border-[#E2E8F0] pt-2 text-[11px] text-[#334155] leading-relaxed">
                        «{toneOpt.sampleLine}»
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Company Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="ai-company-desc"
                  className="text-[12px] font-semibold text-[#334155]"
                >
                  وصف الشركة والنشاط التجاري (Company Description)
                </label>
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {draft.companyDescription.length} / 2000
                </span>
              </div>
              <textarea
                id="ai-company-desc"
                rows={3}
                maxLength={2000}
                value={draft.companyDescription}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, companyDescription: e.target.value }))
                }
                placeholder="اكتب نبذة واضحة عن شركتك، مجالات العمل، والمزايا التنافسية..."
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-[12.5px] leading-relaxed text-[#0F172A] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none"
              />
            </div>

            {/* Products & Services Catalog */}
            <div className="space-y-2.5 border-t border-[#F1F5F9] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-bold text-[#0F172A]">
                    دليل المنتجات والخدمات ({draft.products.length})
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    الباقات، الأسعار المعتمدة، والمزايا الرئيسية لكل منتج
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingProduct((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-[11.5px] font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة منتج</span>
                </button>
              </div>

              {addingProduct && (
                <div className="rounded-lg border border-[#BFDBFE] bg-[#F8FAFC] p-3 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="اسم المنتج أو الباقة (مثال: باقة الأعمال Pro)"
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      placeholder="السعر (مثال: 2,400 ر.س / شهرياً)"
                      className="h-9 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newProdSummary}
                    onChange={(e) => setNewProdSummary(e.target.value)}
                    placeholder="وصف مختصر للمزايا المشمولة وعدد المستخدمين..."
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-2.5 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingProduct(false)}
                      className="rounded-lg px-3 py-1.5 text-[11.5px] font-semibold text-[#64748B] hover:bg-[#E2E8F0]"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleAddProduct}
                      disabled={!newProdName.trim()}
                      className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-[11.5px] font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      اعتماد المنتج
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
                {draft.products.length === 0 ? (
                  <p className="p-4 text-center text-[12px] text-[#64748B]">
                    لا توجد منتجات مسجلة في قاعدة المعرفة بعد.
                  </p>
                ) : (
                  draft.products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-start justify-between gap-3 p-3 hover:bg-[#F8FAFC]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          <span className="font-bold text-[#0F172A]">{prod.name}</span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="font-semibold text-[#2563EB] tabular-nums">
                            {prod.priceLabel}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[#475569] leading-relaxed">
                          {prod.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(prod.id)}
                        aria-label={`حذف ${prod.name}`}
                        className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FFF1F2] hover:text-[#E11D48] shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Pricing FAQ */}
            <div className="space-y-2.5 border-t border-[#F1F5F9] pt-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[13px] font-bold text-[#0F172A]">
                    الأسئلة الشائعة والتسعير ({draft.pricingFaq.length})
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    إجابات معتمدة على أسئلة الخصومات، الفوترة، والتجربة المجانية
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingFaq((v) => !v)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 text-[11.5px] font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة سؤال</span>
                </button>
              </div>

              {addingFaq && (
                <div className="rounded-lg border border-[#BFDBFE] bg-[#F8FAFC] p-3 space-y-2.5">
                  <input
                    type="text"
                    value={newFaqQuestion}
                    onChange={(e) => setNewFaqQuestion(e.target.value)}
                    placeholder="السؤال المتكرر من العميل (مثال: هل يدعم النظام الربط مع متجر سلة؟)"
                    className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={newFaqAnswer}
                    onChange={(e) => setNewFaqAnswer(e.target.value)}
                    placeholder="الإجابة الرسمية المعتمدة للوكيل الذكي..."
                    className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] p-2.5 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingFaq(false)}
                      className="rounded-lg px-3 py-1.5 text-[11.5px] font-semibold text-[#64748B] hover:bg-[#E2E8F0]"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleAddFaq}
                      disabled={!newFaqQuestion.trim() || !newFaqAnswer.trim()}
                      className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-[11.5px] font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50"
                    >
                      إضافة السؤال
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
                {draft.pricingFaq.length === 0 ? (
                  <p className="p-4 text-center text-[12px] text-[#64748B]">
                    لا توجد أسئلة شائعة مسجلة بعد.
                  </p>
                ) : (
                  draft.pricingFaq.map((faq) => (
                    <div
                      key={faq.id}
                      className="flex items-start justify-between gap-3 p-3 hover:bg-[#F8FAFC]"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-[12.5px] font-bold text-[#0F172A]">{faq.question}</p>
                        <p className="text-[11.5px] text-[#475569] leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteFaq(faq.id)}
                        aria-label={`حذف سؤال ${faq.question}`}
                        className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FFF1F2] hover:text-[#E11D48] shrink-0 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* 3. Smart Handover Rules Card */}
          <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 space-y-3.5">
            <div className="flex items-center gap-2.5 border-b border-[#F1F5F9] pb-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  قواعد التحويل الذكي لمندوب المبيعات (Smart Handover Rules)
                </h2>
                <p className="text-[11.5px] text-[#64748B]">
                  إسناد المحادثة تلقائياً لمندوب بشري عبر التوزيع الدوري (Round-Robin) عند تحقق أي شرط حرج
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0]">
              <div className="flex items-center justify-between gap-4 p-3.5">
                <div>
                  <p className="text-[12.5px] font-bold text-[#0F172A]">
                    اكتشاف نية شراء عالية (High Buying Intent)
                  </p>
                  <p className="text-[11.5px] text-[#64748B]">
                    مثل طلب اشتراك فوري، طلب عرض سعر رسمي، أو الاستعداد للتوقيع وتفعيل الحساب.
                  </p>
                </div>
                {renderSwitch(
                  draft.handoverRules.onHighBuyingIntent,
                  () =>
                    setDraft((prev) => ({
                      ...prev,
                      handoverRules: {
                        ...prev.handoverRules,
                        onHighBuyingIntent: !prev.handoverRules.onHighBuyingIntent,
                      },
                    })),
                  'تحويل عند نية شراء عالية'
                )}
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5">
                <div>
                  <p className="text-[12.5px] font-bold text-[#0F172A]">
                    طلب خصم أو تفاوض على السعر (Discount Requests)
                  </p>
                  <p className="text-[11.5px] text-[#64748B]">
                    تحويل العميل للمندوب المختص لاعتماد أي خصومات استثنائية أو عروض مخصصة.
                  </p>
                </div>
                {renderSwitch(
                  draft.handoverRules.onDiscountRequest,
                  () =>
                    setDraft((prev) => ({
                      ...prev,
                      handoverRules: {
                        ...prev.handoverRules,
                        onDiscountRequest: !prev.handoverRules.onDiscountRequest,
                      },
                    })),
                  'تحويل عند طلب خصم'
                )}
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5">
                <div>
                  <p className="text-[12.5px] font-bold text-[#0F172A]">
                    طلب التحدث مع موظف بشري صراحةً (Explicit Agent Request)
                  </p>
                  <p className="text-[11.5px] text-[#64748B]">
                    إيقاف الرد الآلي فوراً وإسناد المحادثة للمندوب عندما يطلب العميل موظفاً بشرياً.
                  </p>
                </div>
                {renderSwitch(
                  draft.handoverRules.onExplicitHumanRequest,
                  () =>
                    setDraft((prev) => ({
                      ...prev,
                      handoverRules: {
                        ...prev.handoverRules,
                        onExplicitHumanRequest: !prev.handoverRules.onExplicitHumanRequest,
                      },
                    })),
                  'تحويل عند طلب التحدث مع موظف'
                )}
              </div>

              <div className="flex items-center justify-between gap-4 p-3.5 bg-[#F8FAFC]">
                <div>
                  <p className="text-[12.5px] font-bold text-[#0F172A]">
                    توزيع الإسناد الدوري التلقائي (Round-Robin Assignment)
                  </p>
                  <p className="text-[11.5px] text-[#64748B]">
                    الفريق النشط في الدورة:{' '}
                    <span className="font-semibold text-[#334155]">
                      {activeSalesReps.slice(0, 4).join(' · ')}
                    </span>
                  </p>
                </div>
                {renderSwitch(
                  draft.handoverRules.assignViaRoundRobin,
                  () =>
                    setDraft((prev) => ({
                      ...prev,
                      handoverRules: {
                        ...prev.handoverRules,
                        assignViaRoundRobin: !prev.handoverRules.assignViaRoundRobin,
                      },
                    })),
                  'تفعيل التوزيع الدوري Round-Robin'
                )}
              </div>
            </div>
          </section>
        </div>

        {/* LEFT STICKY COLUMN (Live AI Playground) */}
        <aside className="xl:col-span-5 xl:sticky xl:top-20 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] overflow-hidden flex flex-col">
          {/* Playground Header */}
          <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-[#FFFFFF]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[14px] font-bold text-[#0F172A] truncate">
                  ساحة الاختبار الحية (Live AI Playground)
                </h2>
                <p className="text-[11px] text-[#64748B] truncate">
                  جرّب ردود الوكيل قبل التفعيل باستخدام الإعدادات الحالية
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPlaygroundMessages([
                  {
                    id: `pg_reset_${Date.now()}`,
                    direction: 'outbound',
                    body: 'تمت إعادة ضبط ساحة الاختبار. أرسل أي رسالة عميل لاختبار الرد الذكي وقواعد التحويل.',
                    timestampLabel: 'الآن',
                  },
                ]);
                setPlaygroundError(null);
              }}
              title="إعادة ضبط المحادثة"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 text-[11px] font-semibold text-[#475569] hover:text-[#0F172A] shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>مسح</span>
            </button>
          </div>

          {/* Channel & Sample Prompts Bar */}
          <div className="border-b border-[#F1F5F9] px-4 py-2.5 space-y-2 bg-[#FFFFFF]">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#475569]">قناة المحاكاة:</span>
              <div className="inline-flex rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                {(
                  [
                    { id: 'whatsapp', label: 'واتساب' },
                    { id: 'instagram', label: 'إنستغرام' },
                    { id: 'messenger', label: 'ماسنجر' },
                  ] as const
                ).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setPlaygroundChannel(ch.id)}
                    className={`rounded px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      playgroundChannel === ch.id
                        ? 'bg-[#FFFFFF] text-[#2563EB] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  disabled={playgroundLoading}
                  onClick={() => void handleRunPlayground(sample)}
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] transition-colors cursor-pointer text-right"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Transcript Area */}
          <div className="h-[360px] overflow-y-auto bg-[#F8FAFC]/70 p-4 space-y-3">
            {playgroundMessages.map((msg) => {
              const isCustomer = msg.direction === 'inbound';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-[12px] leading-relaxed ${
                      isCustomer
                        ? 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A]'
                        : 'bg-[#2563EB] text-[#FFFFFF]'
                    }`}
                  >
                    <p>{msg.body}</p>
                  </div>

                  {msg.handover?.shouldHandover && (
                    <div className="mt-1.5 max-w-[90%] rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E] space-y-0.5">
                      <p className="font-bold flex items-center gap-1.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
                        <span>تحويل ذكي تلقائي (Smart Handover)</span>
                      </p>
                      <p>{msg.handover.reasonAr}</p>
                      {msg.handover.assignedRep && (
                        <p className="font-semibold text-[#78350F]">
                          المندوب المُسند (Round-Robin): {msg.handover.assignedRep}
                        </p>
                      )}
                    </div>
                  )}

                  <span className="mt-1 text-[10px] text-[#64748B] tabular-nums">
                    {isCustomer ? 'رسالة العميل' : 'وكيل المبيعات الذكي'} · {msg.timestampLabel}
                  </span>
                </div>
              );
            })}

            {playgroundLoading && (
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2 text-[12px] font-semibold text-[#1D4ED8]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>جارٍ صياغة الرد الذكي وفق قاعدة المعرفة...</span>
                </div>
              </div>
            )}

            {playgroundError && (
              <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] p-3 text-[11.5px] font-semibold text-[#9F1239]">
                {playgroundError}
              </div>
            )}
          </div>

          {/* Playground Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleRunPlayground();
            }}
            className="border-t border-[#E2E8F0] bg-[#FFFFFF] p-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={playgroundInput}
              onChange={(e) => setPlaygroundInput(e.target.value)}
              placeholder="اكتب رسالة عميل تجريبية لاختبار الرد..."
              aria-label="رسالة عميل تجريبية في ساحة الاختبار"
              className="h-9 flex-1 min-w-0 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-[12px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:bg-[#FFFFFF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!playgroundInput.trim() || playgroundLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>اختبار</span>
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
