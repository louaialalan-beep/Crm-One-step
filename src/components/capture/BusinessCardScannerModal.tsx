import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  CreditCard,
  Loader2,
  ScanLine,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useCrm } from '../../context/CrmContext';
import { DEMO_BUSINESS_CARD_PRESETS } from '../../utils/telephonyLogic';
import type { BusinessCardScanResult } from '../../types/crm';

async function compressImageToBase64(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        resolve({
          base64: dataUrl,
          mimeType: file.type || 'image/jpeg',
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        const maxSide = 1400;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            base64: dataUrl,
            mimeType: file.type || 'image/jpeg',
            previewUrl: dataUrl,
          });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        resolve({
          base64: compressed,
          mimeType: 'image/jpeg',
          previewUrl: compressed,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const BusinessCardScannerModal: React.FC = () => {
  const navigate = useNavigate();
  const {
    cardScannerOpen,
    cardScannerDefaultTarget,
    closeCardScanner,
    createLead,
    createContact,
    accounts,
    currentUser,
  } = useCrm();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [targetModule, setTargetModule] = useState<'lead' | 'contact'>(cardScannerDefaultTarget);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanMeta, setScanMeta] = useState<{
    source: BusinessCardScanResult['source'];
    confidence: number;
  } | null>(null);
  const [savedNotice, setSavedNotice] = useState<{
    message: string;
    path: string;
  } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    company: '',
    jobTitle: '',
    city: 'الرياض',
    notes: '',
  });

  useEffect(() => {
    if (cardScannerOpen) {
      setTargetModule(cardScannerDefaultTarget);
      setErrorMsg(null);
      setSavedNotice(null);
    }
  }, [cardScannerDefaultTarget, cardScannerOpen]);

  if (!cardScannerOpen) return null;

  const resetAll = () => {
    setPreviewUrl(null);
    setScanMeta(null);
    setErrorMsg(null);
    setSavedNotice(null);
    setForm({
      fullName: '',
      phone: '',
      email: '',
      company: '',
      jobTitle: '',
      city: 'الرياض',
      notes: '',
    });
  };

  const runServerScan = async (payload: {
    imageBase64?: string;
    mimeType?: string;
    presetId?: string;
  }) => {
    setScanning(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const resp = await fetch('/api/ai/scan-business-card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        extracted?: BusinessCardScanResult;
      };
      if (!resp.ok || !json.ok || !json.extracted) {
        throw new Error(json.error || 'تعذر تحليل بطاقة العمل.');
      }
      const ext = json.extracted;
      setForm({
        fullName: ext.fullName || '',
        phone: ext.phone || '',
        email: ext.email || '',
        company: ext.company || '',
        jobTitle: ext.jobTitle || '',
        city: ext.city || 'الرياض',
        notes: ext.notes || '',
      });
      setScanMeta({
        source: ext.source,
        confidence: ext.confidence,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء تحليل بطاقة العمل.');
    } finally {
      setScanning(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).');
      return;
    }
    try {
      const { base64, mimeType, previewUrl: url } = await compressImageToBase64(file);
      setPreviewUrl(url);
      await runServerScan({ imageBase64: base64, mimeType });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تجهيز الصورة للمسح.');
    }
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setErrorMsg('يرجى إدخال الاسم الكامل المستخرج من البطاقة.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (targetModule === 'lead') {
        const created = await createLead({
          fullName: form.fullName.trim(),
          company: form.company.trim() || 'عميل جديد من بطاقة عمل',
          jobTitle: form.jobTitle.trim() || undefined,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          city: form.city.trim() || 'الرياض',
          source: 'مسح بطاقة عمل (AI OCR)',
          channel: 'referral',
          status: 'جديد',
          assignedToName: currentUser.fullName,
          notes:
            form.notes.trim() ||
            'تم الالتقاط التلقائي عبر ماسح بطاقات العمل بالذكاء الاصطناعي.',
          estimatedValue: 30000,
        });
        if (!created) {
          throw new Error('لا تملك صلاحية إنشاء عميل محتمل جديد.');
        }
        setSavedNotice({
          message: `تم حفظ العميل المحتمل "${created.fullName}" بمعرف (${created.unique_id}) بنجاح.`,
          path: `/leads/${created.id}`,
        });
      } else {
        const matchedAccount = accounts.find(
          (a) =>
            form.company.trim() &&
            a.name.toLowerCase().includes(form.company.trim().toLowerCase())
        );
        const created = await createContact({
          fullName: form.fullName.trim(),
          accountMode: matchedAccount
            ? 'existing'
            : form.company.trim()
              ? 'new'
              : 'none',
          existingAccountId: matchedAccount?.id,
          accountName: matchedAccount?.name || form.company.trim() || undefined,
          jobTitle: form.jobTitle.trim() || 'صانع قرار',
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
          city: form.city.trim() || 'الرياض',
          channel: 'referral',
          primarySource: 'مسح بطاقة عمل (AI OCR)',
          contactStatus: 'عميل نشط',
          assignedToName: currentUser.fullName,
          notes: form.notes.trim() || undefined,
        });
        if (!created) {
          throw new Error('لا تملك صلاحية إنشاء جهة اتصال جديدة.');
        }
        setSavedNotice({
          message: `تم حفظ جهة الاتصال "${created.fullName}" بنجاح.`,
          path: `/contacts/${created.id}`,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ السجل.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/60 p-0 sm:p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white">
              <ScanLine className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] sm:text-[15px] font-extrabold text-[#0F172A] truncate">
                مسح بطاقة عمل بالذكاء الاصطناعي (AI OCR)
              </h2>
              <p className="text-[11px] text-[#64748B] truncate">
                التقط صورة البطاقة أو ارفعها لاستخراج البيانات وتعبئة النموذج بضغطة واحدة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCardScanner}
            aria-label="إغلاق ماسح بطاقات العمل"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Target Module Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[#334155]">نوع السجل المستهدف:</span>
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
              <button
                type="button"
                onClick={() => setTargetModule('lead')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                  targetModule === 'lead'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>عميل محتمل (Lead)</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetModule('contact')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-bold transition-colors cursor-pointer ${
                  targetModule === 'contact'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>جهة اتصال (Contact)</span>
              </button>
            </div>
          </div>

          {/* Capture & Upload Zone */}
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-bold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                >
                  <Camera className="h-4 w-4 shrink-0" />
                  <span>التقاط بالكاميرا</span>
                </button>
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-[12px] font-bold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 cursor-pointer"
                >
                  <Upload className="h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span>رفع صورة البطاقة</span>
                </button>
              </div>

              {previewUrl && (
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-[11px] font-bold text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                >
                  مسح وإعادة البدء
                </button>
              )}
            </div>

            {/* Instant Demo Presets for Preview Testing */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E2E8F0]">
              <span className="text-[11px] font-semibold text-[#64748B] flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>تجربة مسح فوري لبطاقة عينة:</span>
              </span>
              {DEMO_BUSINESS_CARD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={scanning}
                  onClick={() => void runServerScan({ presetId: preset.id })}
                  className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
                >
                  <CreditCard className="h-3 w-3 shrink-0" />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>

            {previewUrl && (
              <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white p-2">
                <img
                  src={previewUrl}
                  alt="معاينة بطاقة العمل"
                  className="mx-auto max-h-40 rounded object-contain"
                />
              </div>
            )}

            {scanning && (
              <div className="flex items-center justify-center gap-2 rounded-lg bg-[#EFF6FF] py-2.5 text-[12px] font-bold text-[#1D4ED8]">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري قراءة البطاقة واستخراج الحقول عبر Gemini Vision OCR...</span>
              </div>
            )}

            {scanMeta && !scanning && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-2 text-[11px] font-bold text-[#065F46]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                  <span>
                    {scanMeta.source === 'gemini_vision'
                      ? 'تم الاستخراج عبر Gemini Vision بنجاح'
                      : 'تم الاستخراج بنجاح (وضع المعاينة المحلية)'}
                  </span>
                </span>
                <span className="font-mono tabular-nums" dir="ltr">
                  Confidence: {Math.round(scanMeta.confidence * 100)}%
                </span>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-3.5 py-2.5 text-[12px] font-bold text-[#BE123C]">
              {errorMsg}
            </div>
          )}

          {savedNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-[12px] font-bold text-[#065F46]">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                <span>{savedNotice.message}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  const dest = savedNotice.path;
                  closeCardScanner();
                  navigate(dest);
                }}
                className="rounded-lg bg-[#059669] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#047857] cursor-pointer"
              >
                فتح السجل الآن
              </button>
            </div>
          )}

          {/* Extracted Fields Form */}
          <form id="business-card-ocr-form" onSubmit={(e) => void handleSaveRecord(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                الاسم الكامل *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                placeholder="مثال: م. عبدالرحمن السديري"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                رقم الجوال
              </label>
              <input
                type="tel"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+966 5X XXX XXXX"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                dir="ltr"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="name@company.sa"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 font-mono text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                الشركة / الجهة
              </label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                placeholder="اسم الشركة أو المؤسسة"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                المسمى الوظيفي
              </label>
              <input
                type="text"
                value={form.jobTitle}
                onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                placeholder="مدير المبيعات / الرئيس التنفيذي"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                المدينة
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder="الرياض / جدة / الدمام"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] px-3 text-[12px] font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-[#334155]">
                ملاحظات إضافية من البطاقة
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="الموقع الإلكتروني، العنوان، أو تفاصيل اللقاء..."
                className="w-full resize-none rounded-lg border border-[#CBD5E1] px-3 py-2 text-[12px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </form>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 sm:px-5 py-3 shrink-0">
          <button
            type="button"
            onClick={closeCardScanner}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-4 text-[12px] font-bold text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
          >
            إغلاق
          </button>
          <button
            type="submit"
            form="business-card-ocr-form"
            disabled={saving || scanning || !form.fullName.trim()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 text-[12px] font-extrabold text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            <span>
              {targetModule === 'lead'
                ? 'حفظ كعميل محتمل (RWQ-ID)'
                : 'حفظ كجهة اتصال'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
