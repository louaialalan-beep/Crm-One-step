import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  KeyRound,
  LifeBuoy,
  LogOut,
  Mail,
  MessageSquare,
  Plus,
  Receipt,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  CasePriority,
  PortalCustomerBundle,
  SupportCase,
} from '../types/crm';
import { CASE_PRIORITIES, evaluateSlaStatus } from '../utils/serviceDeskLogic';
import { formatCurrencySAR } from '../utils/formatters';

interface PortalPublicInfo {
  org_id: string;
  org_name: string;
  previewDemoEnabled: boolean;
  demoCustomers: Array<{
    email: string;
    full_name?: string;
    name?: string;
    account_name?: string;
    accountName?: string;
  }>;
}

const STATUS_BADGE: Record<SupportCase['status'], string> = {
  جديدة: 'bg-blue-50 text-blue-700 border-blue-200',
  'قيد المعالجة': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'بانتظار العميل': 'bg-amber-50 text-amber-700 border-amber-200',
  'تم الحل': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  مغلقة: 'bg-slate-100 text-slate-600 border-slate-200',
};

const PRIORITY_BADGE: Record<CasePriority, string> = {
  عاجلة: 'bg-rose-50 text-rose-700 border-rose-200',
  عالية: 'bg-orange-50 text-orange-700 border-orange-200',
  متوسطة: 'bg-blue-50 text-blue-700 border-blue-200',
  منخفضة: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const CustomerPortalPage: React.FC = () => {
  const { orgId = 'org_riwaq_main' } = useParams<{ orgId: string }>();

  const [portalInfo, setPortalInfo] = useState<PortalPublicInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [infoError, setInfoError] = useState<string | null>(null);

  // Auth state — Bearer token kept strictly in React memory state (never localStorage/sessionStorage)
  const [portalToken, setPortalToken] = useState<string | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Authenticated customer bundle
  const [bundle, setBundle] = useState<PortalCustomerBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [activeTab, setActiveTab] = useState<'cases' | 'billing'>('cases');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // New Case Modal
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newPriority, setNewPriority] = useState<CasePriority>('متوسطة');
  const [newCategory, setNewCategory] = useState('دعم فني');
  const [newDescription, setNewDescription] = useState('');
  const [creatingCase, setCreatingCase] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let active = true;
    setLoadingInfo(true);
    setInfoError(null);
    fetch(`/api/public/portal/${encodeURIComponent(orgId)}/info`)
      .then(async (res) => {
        if (!res.ok) throw new Error('تعذر تحميل بيانات بوابة العملاء لهذه المؤسسة.');
        return (await res.json()) as PortalPublicInfo;
      })
      .then((data) => {
        if (!active) return;
        setPortalInfo(data);
        if (data.demoCustomers[0]?.email) {
          setEmailInput((prev) => prev || data.demoCustomers[0].email);
        }
      })
      .catch((err) => {
        if (!active) return;
        setInfoError(err instanceof Error ? err.message : 'تعذر الاتصال ببوابة العملاء.');
      })
      .finally(() => {
        if (active) setLoadingInfo(false);
      });
    return () => {
      active = false;
    };
  }, [orgId]);

  const fetchPortalBundle = async (token: string, preferCaseId?: string) => {
    setLoadingBundle(true);
    try {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(orgId)}/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        if (res.status === 401) {
          setPortalToken(null);
          setBundle(null);
          setAuthError('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.');
        }
        return;
      }
      const data = (await res.json()) as PortalCustomerBundle;
      setBundle(data);
      setSelectedCaseId((prev) => {
        if (preferCaseId && data.cases.some((c) => c.id === preferCaseId)) return preferCaseId;
        if (prev && data.cases.some((c) => c.id === prev)) return prev;
        return data.cases[0]?.id ?? null;
      });
    } finally {
      setLoadingBundle(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(orgId)}/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        demo_otp_code?: string;
      };
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'تعذر إرسال رمز التحقق لهذا البريد الإلكتروني.');
        return;
      }
      setOtpRequested(true);
      setDemoOtpHint(data.demo_otp_code || null);
      if (data.demo_otp_code) {
        setOtpInput(data.demo_otp_code);
      }
    } catch {
      setAuthError('حدث خطأ في الاتصال بالخادم، يرجى المحاولة مجدداً.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !otpInput.trim()) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(orgId)}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim(), code: otpInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'رمز التحقق غير صحيح أو منتهي الصلاحية.');
        return;
      }
      setPortalToken(data.token);
      await fetchPortalBundle(data.token);
    } catch {
      setAuthError('تعذر إتمام تسجيل الدخول.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail: string) => {
    setAuthLoading(true);
    setAuthError(null);
    setEmailInput(demoEmail);
    try {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(orgId)}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: demoEmail, quickDemo: true }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'تعذر الدخول بحساب المعاينة.');
        return;
      }
      setPortalToken(data.token);
      await fetchPortalBundle(data.token);
    } catch {
      setAuthError('تعذر الاتصال بخدمة بوابة العملاء.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken || !selectedCaseId || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await fetch(
        `/api/public/portal/${encodeURIComponent(orgId)}/cases/${encodeURIComponent(selectedCaseId)}/reply`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${portalToken}`,
          },
          body: JSON.stringify({ body: replyText.trim() }),
        }
      );
      if (!res.ok) {
        setToast('تعذر إرسال الرد، يرجى المحاولة مرة أخرى.');
        return;
      }
      setReplyText('');
      await fetchPortalBundle(portalToken, selectedCaseId);
      setToast('تم إرسال ردك وإشعار فريق الدعم الفني بنجاح.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portalToken || !newSubject.trim()) return;
    setCreatingCase(true);
    try {
      const res = await fetch(`/api/public/portal/${encodeURIComponent(orgId)}/cases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${portalToken}`,
        },
        body: JSON.stringify({
          subject: newSubject.trim(),
          description: newDescription.trim(),
          priority: newPriority,
          category: newCategory,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; case?: SupportCase; error?: string };
      if (!res.ok || !data.ok || !data.case) {
        setToast(data.error || 'تعذر إنشاء التذكرة الجديدة.');
        return;
      }
      setNewSubject('');
      setNewDescription('');
      setNewPriority('متوسطة');
      setNewCategory('دعم فني');
      setNewCaseOpen(false);
      setActiveTab('cases');
      await fetchPortalBundle(portalToken, data.case.id);
      setToast(`تم فتح تذكرة الدعم (${data.case.case_number}) بنجاح وسيتم الرد عليك ضمن SLA.`);
    } finally {
      setCreatingCase(false);
    }
  };

  const handleSignOut = () => {
    setPortalToken(null);
    setBundle(null);
    setOtpRequested(false);
    setOtpInput('');
    setDemoOtpHint(null);
    setSelectedCaseId(null);
  };

  const activeCase = useMemo(
    () => bundle?.cases.find((c) => c.id === selectedCaseId) ?? bundle?.cases[0] ?? null,
    [bundle, selectedCaseId]
  );

  // Double-layer client defense: strictly filter out anything other than public_reply
  const activeCaseComments = useMemo(() => {
    if (!bundle || !activeCase) return [];
    const list = bundle.commentsByCaseId[activeCase.id] || [];
    return list.filter((c) => c.visibility === 'public_reply');
  }, [bundle, activeCase]);

  const orgDisplayName = bundle?.org_name || portalInfo?.org_name || 'بوابة خدمة العملاء';

  if (loadingInfo) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-3 border-slate-200 border-t-blue-600 animate-spin" />
          <p className="text-xs font-bold text-slate-600">جارٍ تجهيز بوابة العملاء...</p>
        </div>
      </div>
    );
  }

  if (infoError) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3 shadow-xs">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-base font-extrabold text-slate-900">بوابة العملاء غير متاحة</h1>
          <p className="text-xs text-slate-600">{infoError}</p>
        </div>
      </div>
    );
  }

  // LOGIN SCREEN (No CRM login required)
  if (!portalToken || !bundle) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 sm:p-6 font-sans text-slate-900"
      >
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <LifeBuoy className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-blue-200">
                  بوابة الخدمة الذاتية للعملاء (Customer Portal)
                </p>
                <h1 className="text-base font-extrabold">{orgDisplayName}</h1>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-white/10 text-[10px] font-mono text-slate-200">
              {orgId}
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-3.5 text-xs text-blue-950 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                سجّل الدخول ببريدك الإلكتروني المسجّل لدينا لمتابعة تذاكر الدعم المفتوحة، الرد على فريق الخدمة، أو استعراض عروض الأسعار والفواتير الضريبية الخاصة بحسابك بأمان تام.
              </p>
            </div>

            {authError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {!otpRequested ? (
              <form onSubmit={(e) => void handleRequestOtp(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    البريد الإلكتروني للعميل
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="name@company.sa"
                      className="w-full pr-10 pl-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>{authLoading ? 'جارٍ إرسال الرمز...' : 'إرسال رمز التحقق (OTP)'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleVerifyOtp(e)} className="space-y-4">
                <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  <span className="text-slate-600">البريد المختار:</span>
                  <span dir="ltr" className="font-mono font-bold text-slate-900">
                    {emailInput}
                  </span>
                </div>

                {demoOtpHint && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center justify-between">
                    <span className="font-semibold">رمز التحقق لبيئة المعاينة:</span>
                    <span className="font-mono font-extrabold text-sm tracking-widest tabular-nums">
                      {demoOtpHint}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    أدخل رمز التحقق المكوّن من 6 أرقام
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    maxLength={8}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="123456"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-center font-mono text-base font-extrabold tracking-widest focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpRequested(false);
                      setOtpInput('');
                      setDemoOtpHint(null);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    تغيير البريد
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{authLoading ? 'جارٍ التحقق...' : 'دخول إلى بوابة العملاء'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Quick Demo Selector in Preview */}
            {portalInfo?.previewDemoEnabled && portalInfo.demoCustomers.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>دخول سريع لحسابات عملاء المعاينة (وضع التجربة):</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {portalInfo.demoCustomers.slice(0, 3).map((cust) => {
                    const displayName = cust.full_name || cust.name || cust.email;
                    const displayAccount = cust.account_name || cust.accountName || 'عميل مسجل';
                    return (
                      <button
                        key={cust.email}
                        type="button"
                        disabled={authLoading}
                        onClick={() => void handleQuickDemoLogin(cust.email)}
                        className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-300 text-right flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {displayAccount} •{' '}
                            <span dir="ltr" className="font-mono inline-block">
                              {cust.email}
                            </span>
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-blue-700 shrink-0">
                          دخول فوري ←
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const openCasesCount = bundle.cases.filter(
    (c) => c.status !== 'تم الحل' && c.status !== 'مغلقة'
  ).length;

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Branded Standalone Portal Top Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {bundle.org_name} — بوابة العملاء
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {bundle.customer_name}
                {bundle.account_name ? ` • ${bundle.account_name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchPortalBundle(portalToken)}
              disabled={loadingBundle}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-4 h-4 ${loadingBundle ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setNewCaseOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>تذكرة دعم جديدة</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5 flex-1">
        {toast && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toast}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} className="text-emerald-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">التذاكر المفتوحة</p>
            <p className="text-2xl font-extrabold text-blue-700 tabular-nums">{openCasesCount}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">إجمالي تذاكرك</p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {bundle.cases.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">عروض الأسعار</p>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {bundle.quotes.length}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">الفواتير الضريبية</p>
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {bundle.invoices.length}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('cases')}
            className={`px-4 py-2.5 text-xs font-extrabold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'cases'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>تذاكر الدعم ({bundle.cases.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('billing')}
            className={`px-4 py-2.5 text-xs font-extrabold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'billing'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>عروض الأسعار والفواتير ({bundle.quotes.length + bundle.invoices.length})</span>
          </button>
        </div>

        {/* TAB 1: SUPPORT CASES */}
        {activeTab === 'cases' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Right List: Customer Cases */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                <h2 className="text-xs font-extrabold text-slate-800">قائمة تذاكر الدعم</h2>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {bundle.cases.length}
                </span>
              </div>

              {bundle.cases.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <LifeBuoy className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">لا توجد تذاكر دعم مسجّلة لحسابك حتى الآن.</p>
                  <button
                    type="button"
                    onClick={() => setNewCaseOpen(true)}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                  >
                    + فتح أول تذكرة دعم
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                  {bundle.cases.map((c) => {
                    const selected = c.id === activeCase?.id;
                    const sla = evaluateSlaStatus(c, nowMs);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCaseId(c.id)}
                        className={`w-full p-4 text-right transition-colors space-y-2 cursor-pointer ${
                          selected
                            ? 'bg-blue-50/70 border-r-4 border-blue-600'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-blue-700">
                            {c.case_number}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_BADGE[c.status]}`}
                          >
                            {c.status}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-900 line-clamp-2">{c.subject}</p>
                        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                          <span
                            className={`px-1.5 py-0.5 rounded border font-semibold ${PRIORITY_BADGE[c.priority]}`}
                          >
                            {c.priority}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>{sla.labelAr}</span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Left Thread & Public Reply Panel */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col">
              {activeCase ? (
                <>
                  <div className="p-5 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 font-mono text-xs font-bold text-blue-700">
                          {activeCase.case_number}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${STATUS_BADGE[activeCase.status]}`}
                        >
                          {activeCase.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${PRIORITY_BADGE[activeCase.priority]}`}
                        >
                          أولوية {activeCase.priority}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                        <span>المسؤول: {activeCase.owner_name}</span>
                      </span>
                    </div>

                    <h2 className="text-base font-extrabold text-slate-900">{activeCase.subject}</h2>
                    {activeCase.description && (
                      <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                        {activeCase.description}
                      </p>
                    )}
                  </div>

                  {/* Public Conversation Thread ONLY */}
                  <div className="p-5 space-y-3 bg-slate-50/50 max-h-[420px] overflow-y-auto">
                    {activeCaseComments.length === 0 ? (
                      <p className="text-center text-xs text-slate-400 py-8">
                        لا توجد ردود مسجّلة حتى الآن. يمكنك إرسال تحديث أو استفسار أدناه.
                      </p>
                    ) : (
                      activeCaseComments.map((comment) => {
                        const isCustomer = comment.author_role === 'customer';
                        return (
                          <div
                            key={comment.id}
                            className={`flex ${isCustomer ? 'justify-start' : 'justify-end'}`}
                          >
                            <div
                              className={`max-w-xl rounded-2xl px-4 py-3 text-xs space-y-1.5 border ${
                                isCustomer
                                  ? 'bg-blue-600 text-white border-blue-600'
                                  : 'bg-white text-slate-800 border-slate-200 shadow-2xs'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-4 text-[10px] opacity-85">
                                <span className="font-bold">
                                  {isCustomer ? `${comment.author_name} (أنت)` : `${comment.author_name} • فريق الدعم`}
                                </span>
                                <span className="font-mono tabular-nums">
                                  {new Date(comment.createdAt).toLocaleString('ar-SA', {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="leading-relaxed whitespace-pre-wrap">{comment.body}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Customer Public Reply Composer */}
                  <form
                    onSubmit={(e) => void handleSendReply(e)}
                    className="p-4 border-t border-slate-200 bg-white space-y-2.5"
                  >
                    <label className="block text-[11px] font-bold text-slate-600">
                      أضف رداً لفريق الدعم الفني
                    </label>
                    <div className="flex items-end gap-2">
                      <textarea
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="اكتب ردك أو أي تفاصيل إضافية تساعد فريق الدعم..."
                        className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:outline-none focus:border-blue-600 resize-none"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{sendingReply ? 'جارٍ الإرسال...' : 'إرسال الرد'}</span>
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="p-12 text-center text-xs text-slate-400">
                  اختر تذكرة من القائمة لعرض التفاصيل والمحادثة.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: READ-ONLY QUOTES & INVOICES */}
        {activeTab === 'billing' && (
          <div className="space-y-5">
            {/* Quotes */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    عروض الأسعار المرتبطة بحسابك (للعرض فقط)
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500 font-semibold">Read-Only</span>
              </div>

              {bundle.quotes.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  لا توجد عروض أسعار صادرة لحسابك حالياً.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600">
                        <th className="px-4 py-2.5">رقم العرض</th>
                        <th className="px-4 py-2.5">الموضوع</th>
                        <th className="px-4 py-2.5">الحساب</th>
                        <th className="px-4 py-2.5">صالح حتى</th>
                        <th className="px-4 py-2.5">الإجمالي</th>
                        <th className="px-4 py-2.5">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bundle.quotes.map((q) => (
                        <tr key={q.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                            {q.quoteNumber}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">{q.subject}</td>
                          <td className="px-4 py-3 text-slate-600">{q.accountName}</td>
                          <td className="px-4 py-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {q.validUntil}
                          </td>
                          <td className="px-4 py-3 font-mono font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCurrencySAR(q.totalAmount, q.currency)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold">
                              {q.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Invoices */}
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    الفواتير الضريبية (ZATCA — للعرض فقط)
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500 font-semibold">Read-Only</span>
              </div>

              {bundle.invoices.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  لا توجد فواتير ضريبية مسجّلة لحسابك حالياً.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-600">
                        <th className="px-4 py-2.5">رقم الفاتورة</th>
                        <th className="px-4 py-2.5">الحساب</th>
                        <th className="px-4 py-2.5">تاريخ الإصدار</th>
                        <th className="px-4 py-2.5">تاريخ الاستحقاق</th>
                        <th className="px-4 py-2.5">الإجمالي</th>
                        <th className="px-4 py-2.5">المدفوع</th>
                        <th className="px-4 py-2.5">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bundle.invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-bold text-emerald-700 whitespace-nowrap">
                            {inv.invoiceNumber}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {inv.accountName}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {inv.issueDate}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                            {inv.dueDate}
                          </td>
                          <td className="px-4 py-3 font-mono font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatCurrencySAR(inv.totalAmount, inv.currency)}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                            {formatCurrencySAR(inv.paidAmount, inv.currency)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {/* New Support Case Modal */}
      {newCaseOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="فتح تذكرة دعم جديدة"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900">فتح تذكرة دعم جديدة</h3>
              </div>
              <button
                type="button"
                onClick={() => setNewCaseOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateCase(e)} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  عنوان الطلب أو المشكلة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="مثال: استفسار حول تفعيل مقاعد مستخدمين إضافيين"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">الأولوية</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as CasePriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    {CASE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">التصنيف</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="دعم فني">دعم فني</option>
                    <option value="الفوترة وZATCA">الفوترة وZATCA</option>
                    <option value="ربط ميتا وواتساب">ربط ميتا وواتساب</option>
                    <option value="طلب تدريب">طلب تدريب</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">تفاصيل الطلب</label>
                <textarea
                  rows={4}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="اشرح التفاصيل التي تساعد فريقنا في حل طلبك بسرعة..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setNewCaseOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creatingCase}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-60 cursor-pointer"
                >
                  {creatingCase ? 'جارٍ الإرسال...' : 'إرسال التذكرة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
