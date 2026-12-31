import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { Upload, FileText, Loader2, AlertCircle, Plus, ArrowLeft } from "lucide-react";
import { analyzePastedText, analyzeUploadedFile, type ParseResult } from "../utils/fileParser";

interface FileUploadViewProps {
  onAppCreated: (result: ParseResult) => void;
  onCreateBlank: () => void;
  onCancel?: () => void;
}

const ACCEPTED_EXTENSIONS = ".xlsx,.xls,.csv,.json,.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.tsv";

export function FileUploadView({ onAppCreated, onCreateBlank, onCancel }: FileUploadViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [sourceName, setSourceName] = useState("");

  async function handleFile(file: File) {
    setErrorMessage("");
    setIsAnalyzing(true);
    setStatusMessage(`جاري قراءة وتحليل "${file.name}"...`);
    try {
      const result = await analyzeUploadedFile(file);
      onAppCreated(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء تحليل الملف."
      );
    } finally {
      setIsAnalyzing(false);
      setStatusMessage("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleAnalyzeText() {
    if (!pastedText.trim()) {
      setErrorMessage("يرجى لصق النص أو الجدول المراد تحليله أولاً.");
      return;
    }
    setErrorMessage("");
    setIsAnalyzing(true);
    setStatusMessage("جاري تحليل النص واستخراج الحقول والسجلات...");
    try {
      const result = await analyzePastedText(
        pastedText,
        sourceName.trim() || "نص مستورد"
      );
      onAppCreated(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "تعذّر تحليل النص. يرجى المحاولة مجدداً."
      );
    } finally {
      setIsAnalyzing(false);
      setStatusMessage("");
    }
  }

  function onDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isAnalyzing) setIsDragging(true);
  }

  function onDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  function onFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-16">
      <div className="mb-8 flex items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] sm:text-3xl [text-wrap:balance]">
            حوّل أي ملف إلى استمارة إدخال بيانات
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#475467] sm:text-base">
            ارفع ملفك (Excel أو CSV أو PDF أو صورة أو نص) وسنقوم بتحليله واستخراج الحقول والبيانات تلقائياً لإنشاء مساحة إدخال وإدارة جاهزة للتصدير.
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-3 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
          >
            <span>رجوع</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mb-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#EAECF0] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("file");
              setErrorMessage("");
            }}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "file"
                ? "bg-white text-[#101828] shadow-xs"
                : "text-[#475467] hover:text-[#101828]"
            }`}
          >
            رفع ملف
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("text");
              setErrorMessage("");
            }}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === "text"
                ? "bg-white text-[#101828] shadow-xs"
                : "text-[#475467] hover:text-[#101828]"
            }`}
          >
            لصق نص أو جدول
          </button>
        </div>

        <button
          type="button"
          onClick={onCreateBlank}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] transition-colors hover:text-[#0D5D56] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>إنشاء استمارة فارغة</span>
        </button>
      </div>

      {mode === "file" ? (
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => !isAnalyzing && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !isAnalyzing) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors ${
            isDragging
              ? "border-[#0F766E] bg-[#F0FDFA]"
              : "border-[#D0D5DD] bg-white hover:border-[#98A2B3] hover:bg-[#FCFCFD]"
          } ${isAnalyzing ? "cursor-wait" : "cursor-pointer"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_EXTENSIONS}
            onChange={onFileInputChange}
            className="hidden"
          />

          {isAnalyzing ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#0F766E]" />
              <p className="text-sm font-medium text-[#101828]">{statusMessage}</p>
              <p className="text-xs text-[#667085]">
                يتم استخراج أسماء الحقول وأنواعها والسجلات المتوفرة داخل الملف
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0F766E]">
                <Upload className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-[#101828]">
                  اسحب الملف هنا أو اضغط لاختياره
                </p>
                <p className="text-xs text-[#667085]">
                  Excel · CSV · JSON · PDF · صور (PNG, JPG, WebP) · نصوص — حتى 12 ميجابايت
                </p>
              </div>
              <span className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56]">
                اختيار ملف من الجهاز
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-6">
          <div className="mb-4 space-y-1.5">
            <label htmlFor="source-name" className="block text-sm font-medium text-[#344054]">
              اسم المصدر (اختياري)
            </label>
            <input
              id="source-name"
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="مثال: لائحة الزبناء أو استمارة الطلبات"
              disabled={isAnalyzing}
              className="w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          <div className="mb-4 space-y-1.5">
            <label htmlFor="paste-content" className="block text-sm font-medium text-[#344054]">
              المحتوى أو الجدول النصي
            </label>
            <textarea
              id="paste-content"
              rows={8}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="الصق هنا أسطر جدول أو قائمة حقول أو نموذج بيانات مثل: الاسم الكامل، رقم الهاتف، المدينة، المبلغ، التاريخ..."
              disabled={isAnalyzing}
              className="w-full resize-y rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#101828] placeholder:text-[#98A2B3] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#667085]">
              <FileText className="h-3.5 w-3.5" />
              يدعم الجداول المنسوخة من Excel وWord والنصوص العربية والفرنسية والإنجليزية
            </span>
            <button
              type="button"
              onClick={() => void handleAnalyzeText()}
              disabled={isAnalyzing || !pastedText.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري التحليل...</span>
                </>
              ) : (
                <span>تحليل واستخراج الاستمارة</span>
              )}
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">{errorMessage}</p>
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 gap-6 border-t border-[#E4E7EC] pt-8 sm:grid-cols-3">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#101828]">01. تحليل الملف تلقائياً</h2>
          <p className="text-xs leading-relaxed text-[#667085]">
            يتعرّف النظام على الأعمدة وأنواع الحقول والقيم الموجودة داخل Excel وPDF والصور.
          </p>
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#101828]">02. إدخال وتعديل سريع</h2>
          <p className="text-xs leading-relaxed text-[#667085]">
            استمارة جاهزة بجميع الحقول والتحقق من الإدخال مع جدول للبحث والترتيب والتعديل.
          </p>
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#101828]">03. تصدير منظم</h2>
          <p className="text-xs leading-relaxed text-[#667085]">
            حمّل البيانات الكاملة في أي وقت بصيغة Excel أو CSV يدعم العربية أو JSON.
          </p>
        </div>
      </div>
    </div>
  );
}
