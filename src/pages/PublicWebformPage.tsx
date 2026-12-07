import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquare,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { WebformFieldConfig, WebformType } from '../types/crm';

interface PublicFormSchema {
  id: string;
  org_id: string;
  name: string;
  description?: string;
  form_type: WebformType;
  fields: WebformFieldConfig[];
  thank_you_message: string;
  redirect_url?: string;
  honeypot_enabled: boolean;
  primary_color?: string;
  auto_response_email: boolean;
  auto_response_whatsapp: boolean;
}

interface SubmissionResult {
  ok: boolean;
  isSpam?: boolean;
  formType: WebformType;
  referenceCode?: string;
  assignedOwner?: string;
  slaTargetHours?: number;
  thankYouMessage: string;
  redirectUrl?: string;
  autoResponse?: { email: boolean; whatsapp: boolean };
}

export const PublicWebformPage: React.FC = () => {
  const { orgId = '', formId = '' } = useParams<{ orgId: string; formId: string }>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [orgName, setOrgName] = useState('');
  const [form, setForm] = useState<PublicFormSchema | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [honeypot, setHoneypot] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmissionResult | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    void fetch(`/api/public/webforms/${encodeURIComponent(orgId)}/${encodeURIComponent(formId)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'تعذر تحميل النموذج.');
        }
        return data as { org_name: string; form: PublicFormSchema };
      })
      .then((data) => {
        if (!active) return;
        setOrgName(data.org_name || '');
        setForm(data.form);
        const initial: Record<string, string> = {};
        for (const f of data.form.fields) {
          initial[f.api_name] = f.field_type === 'select' && f.options?.[0] ? f.options[0] : '';
        }
        setValues(initial);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'تعذر تحميل النموذج.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orgId, formId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;

    const localErrors: Record<string, string> = {};
    for (const field of form.fields) {
      const val = (values[field.api_name] || '').trim();
      if (field.required && !val) {
        localErrors[field.api_name] = `حقل "${field.label}" مطلوب.`;
      } else if (val && field.field_type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        localErrors[field.api_name] = 'يرجى إدخال بريد إلكتروني صحيح.';
      }
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch(
        `/api/public/webforms/${encodeURIComponent(orgId)}/${encodeURIComponent(formId)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...values,
            _hp_website: honeypot,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'حدث خطأ أثناء إرسال النموذج.');
        return;
      }
      setResult(data as SubmissionResult);
    } catch {
      setSubmitError('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً.');
    } finally {
      setSubmitting(false);
    }
  };

  const accent = form?.primary_color || '#2563EB';
  const submitLabel = form?.form_type === 'web_to_case' ? 'فتح تذكرة دعم' : 'إرسال الطلب';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-10 font-sans"
    >
      <div className="w-full max-w-xl">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm">
            <Loader2 className="w-7 h-7 text-blue-600 animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-600">جارٍ تحميل النموذج...</p>
          </div>
        ) : loadError || !form ? (
          <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-sm space-y-2">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h1 className="text-base font-bold text-slate-900">النموذج غير متاح</h1>
            <p className="text-xs text-slate-600">{loadError || 'لم يتم العثور على النموذج المطلوب.'}</p>
          </div>
        ) : result ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">{orgName}</p>
              <h1 className="text-xl font-bold text-slate-900">تم استلام طلبك بنجاح</h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{result.thankYouMessage}</p>
            </div>

            {result.referenceCode && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 inline-flex flex-col items-center gap-1 min-w-[240px]">
                <span className="text-[11px] font-semibold text-slate-500">
                  {result.formType === 'web_to_lead' ? 'الرقم المرجعي للعميل (RWQ)' : 'رقم تذكرة الدعم'}
                </span>
                <span
                  dir="ltr"
                  className="text-lg font-extrabold font-mono text-slate-900 tracking-wide"
                >
                  {result.referenceCode}
                </span>
                {result.assignedOwner && (
                  <span className="text-xs text-slate-600">
                    تم الإسناد إلى: <strong className="text-slate-900">{result.assignedOwner}</strong>
                  </span>
                )}
              </div>
            )}

            {(result.autoResponse?.email || result.autoResponse?.whatsapp) && (
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600 pt-1">
                {result.autoResponse.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>تم تفعيل رسالة التأكيد البريدية</span>
                  </span>
                )}
                {result.autoResponse.whatsapp && (
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                    <span>تم جدولة ترحيب واتساب</span>
                  </span>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              {result.redirectUrl && (
                <a
                  href={result.redirectUrl}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: accent }}
                >
                  <span>الانتقال لصفحة المتابعة</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  const cleared: Record<string, string> = {};
                  for (const f of form.fields) {
                    cleared[f.api_name] = f.field_type === 'select' && f.options?.[0] ? f.options[0] : '';
                  }
                  setValues(cleared);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                إرسال طلب آخر
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-2 w-full" style={{ backgroundColor: accent }} />
            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-500">{orgName}</span>
                  <span
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: `${accent}14`,
                      color: accent,
                    }}
                  >
                    {form.form_type === 'web_to_case' ? 'بوابة الدعم الفني' : 'نموذج تواصل مباشر'}
                  </span>
                </div>
                <h1 className="text-xl font-bold text-slate-900">{form.name}</h1>
                {form.description && (
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{form.description}</p>
                )}
              </div>

              {submitError && (
                <div className="mb-4 flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {form.fields.map((field) => {
                  const err = fieldErrors[field.api_name];
                  return (
                    <div key={field.id}>
                      <label
                        htmlFor={`wf_${field.api_name}`}
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        {field.label}
                        {field.required && <span className="text-rose-500 mr-1">*</span>}
                      </label>

                      {field.field_type === 'textarea' ? (
                        <textarea
                          id={`wf_${field.api_name}`}
                          rows={3}
                          required={field.required}
                          value={values[field.api_name] || ''}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.api_name]: e.target.value }))
                          }
                          placeholder={field.placeholder || ''}
                          className={`w-full px-3.5 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                            err ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                          }`}
                        />
                      ) : field.field_type === 'select' ? (
                        <select
                          id={`wf_${field.api_name}`}
                          required={field.required}
                          value={values[field.api_name] || ''}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.api_name]: e.target.value }))
                          }
                          className={`w-full px-3.5 py-2.5 text-sm border rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                            err ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                          }`}
                        >
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`wf_${field.api_name}`}
                          type={
                            field.field_type === 'phone'
                              ? 'tel'
                              : field.field_type === 'email'
                                ? 'email'
                                : 'text'
                          }
                          dir={field.field_type === 'email' || field.field_type === 'phone' ? 'ltr' : 'rtl'}
                          required={field.required}
                          value={values[field.api_name] || ''}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.api_name]: e.target.value }))
                          }
                          placeholder={field.placeholder || ''}
                          className={`w-full px-3.5 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                            err ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200'
                          }`}
                        />
                      )}
                      {err && <p className="text-[11px] text-rose-600 mt-1">{err}</p>}
                    </div>
                  );
                })}

                {form.honeypot_enabled && (
                  <div
                    aria-hidden="true"
                    style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden' }}
                  >
                    <label htmlFor="_hp_website">Website</label>
                    <input
                      id="_hp_website"
                      name="_hp_website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-opacity shadow-xs"
                  style={{ backgroundColor: accent }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جارٍ الإرسال...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{submitLabel}</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>بياناتك محمية ومشفّرة بالكامل</span>
                </span>
                <span>{orgName}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
