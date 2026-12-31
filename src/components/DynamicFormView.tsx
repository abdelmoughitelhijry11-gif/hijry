import { useEffect, useState, type FormEvent } from "react";
import { Check, RotateCcw, Plus, X } from "lucide-react";
import type { DataRecord, FieldSchema, RecordValue } from "../types";
import { formatCellValue } from "../utils/formatters";

interface DynamicFormViewProps {
  fields: FieldSchema[];
  records: DataRecord[];
  editingRecord: DataRecord | null;
  onSaveRecord: (values: Record<string, RecordValue>, editingId?: string) => void;
  onCancelEdit: () => void;
  onEditRecord: (record: DataRecord) => void;
  onViewAllRecords: () => void;
  onOpenSchema: () => void;
}

function buildInitialValues(
  fields: FieldSchema[],
  editingRecord: DataRecord | null
): Record<string, RecordValue> {
  const initial: Record<string, RecordValue> = {};
  for (const field of fields) {
    if (editingRecord && editingRecord.values[field.key] !== undefined) {
      initial[field.key] = editingRecord.values[field.key];
    } else if (field.type === "boolean") {
      initial[field.key] = false;
    } else {
      initial[field.key] = "";
    }
  }
  return initial;
}

export function DynamicFormView({
  fields,
  records,
  editingRecord,
  onSaveRecord,
  onCancelEdit,
  onEditRecord,
  onViewAllRecords,
  onOpenSchema,
}: DynamicFormViewProps) {
  const [values, setValues] = useState<Record<string, RecordValue>>(() =>
    buildInitialValues(fields, editingRecord)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setValues(buildInitialValues(fields, editingRecord));
    setErrors({});
  }, [editingRecord, fields]);

  function updateValue(key: string, value: RecordValue) {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (savedNotice) setSavedNotice(false);
  }

  function handleReset() {
    setValues(buildInitialValues(fields, null));
    setErrors({});
    if (editingRecord) onCancelEdit();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    for (const field of fields) {
      const val = values[field.key];
      const isEmpty =
        field.type === "boolean"
          ? false
          : val === null || val === undefined || String(val).trim() === "";

      if (field.required && isEmpty) {
        nextErrors[field.key] = "هذا الحقل مطلوب.";
        continue;
      }

      if (!isEmpty && field.type === "email") {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
          nextErrors[field.key] = "يرجى إدخال بريد إلكتروني صحيح.";
        }
      }

      if (!isEmpty && (field.type === "number" || field.type === "currency")) {
        const num = Number(val);
        if (!Number.isFinite(num)) {
          nextErrors[field.key] = "يرجى إدخال رقم صحيح.";
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const cleaned: Record<string, RecordValue> = {};
    for (const field of fields) {
      const val = values[field.key];
      if (field.type === "number" || field.type === "currency") {
        cleaned[field.key] =
          val === "" || val === null || val === undefined ? "" : Number(val);
      } else if (field.type === "boolean") {
        cleaned[field.key] = Boolean(val);
      } else {
        cleaned[field.key] = val === null || val === undefined ? "" : String(val).trim();
      }
    }

    onSaveRecord(cleaned, editingRecord?.id);
    if (!editingRecord) {
      setValues(buildInitialValues(fields, null));
    }
    setErrors({});
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  }

  if (fields.length === 0) {
    return (
      <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-12 text-center">
        <p className="text-base font-semibold text-[#101828]">لا توجد حقول بعد</p>
        <p className="mt-1 text-sm text-[#667085]">
          أضف حقولاً من إعداد الحقول لبدء إدخال البيانات.
        </p>
        <button
          type="button"
          onClick={onOpenSchema}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-medium text-white hover:bg-[#0D5D56]"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة حقول</span>
        </button>
      </div>
    );
  }

  const recentRecords = records.slice(0, 5);
  const previewFields = fields.slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="xl:col-span-8">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-[#E4E7EC] bg-white p-6"
        >
          <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#EAECF0] pb-4">
            <div>
              <h2 className="text-base font-semibold text-[#101828]">
                {editingRecord ? "تعديل السجل المحدد" : "إضافة سجل جديد"}
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                {fields.length} حقول متاحة · الحقول المعلّمة بـ * إلزامية
              </p>
            </div>
            {editingRecord && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-xs font-medium text-[#475467] hover:bg-[#F9FAFB] whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>إلغاء التعديل</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {fields.map((field) => {
              const inputId = `field-${field.key}`;
              const val = values[field.key];
              const err = errors[field.key];
              const isFullWidth = field.type === "textarea";

              return (
                <div
                  key={field.key}
                  className={isFullWidth ? "sm:col-span-2" : "sm:col-span-1"}
                >
                  {field.type === "boolean" ? (
                    <label
                      htmlFor={inputId}
                      className="flex min-h-[42px] cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 transition-colors hover:bg-[#F9FAFB]"
                    >
                      <span className="text-sm font-medium text-[#344054]">
                        {field.label}
                        {field.required && <span className="mr-1 text-[#B91C1C]">*</span>}
                      </span>
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) => updateValue(field.key, e.target.checked)}
                        className="h-4 w-4 rounded border-[#D0D5DD] accent-[#0F766E]"
                      />
                    </label>
                  ) : (
                    <div className="space-y-1.5">
                      <label
                        htmlFor={inputId}
                        className="block text-sm font-medium text-[#344054]"
                      >
                        {field.label}
                        {field.required && <span className="mr-1 text-[#B91C1C]">*</span>}
                      </label>

                      {field.type === "textarea" ? (
                        <textarea
                          id={inputId}
                          rows={3}
                          value={String(val ?? "")}
                          placeholder={field.placeholder || `أدخل ${field.label}`}
                          onChange={(e) => updateValue(field.key, e.target.value)}
                          className={`w-full resize-y rounded-lg border bg-white px-3.5 py-2 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:outline-none focus:ring-2 ${
                            err
                              ? "border-[#FCA5A5] focus:border-[#B91C1C] focus:ring-[#B91C1C]/15"
                              : "border-[#D0D5DD] focus:border-[#0F766E] focus:ring-[#0F766E]/15"
                          }`}
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={inputId}
                          value={String(val ?? "")}
                          onChange={(e) => updateValue(field.key, e.target.value)}
                          className={`h-[42px] w-full rounded-lg border bg-white px-3 text-sm text-[#101828] focus:outline-none focus:ring-2 ${
                            err
                              ? "border-[#FCA5A5] focus:border-[#B91C1C] focus:ring-[#B91C1C]/15"
                              : "border-[#D0D5DD] focus:border-[#0F766E] focus:ring-[#0F766E]/15"
                          }`}
                        >
                          <option value="">اختر {field.label}...</option>
                          {(field.options ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={inputId}
                          type={
                            field.type === "currency"
                              ? "number"
                              : field.type === "number"
                                ? "number"
                                : field.type === "date"
                                  ? "date"
                                  : field.type === "email"
                                    ? "email"
                                    : field.type === "tel"
                                      ? "tel"
                                      : "text"
                          }
                          step={field.type === "currency" ? "0.01" : "any"}
                          value={String(val ?? "")}
                          placeholder={field.placeholder || `أدخل ${field.label}`}
                          dir={
                            field.type === "email" ||
                            field.type === "tel" ||
                            field.type === "number" ||
                            field.type === "currency" ||
                            field.type === "date"
                              ? "ltr"
                              : "rtl"
                          }
                          onChange={(e) => updateValue(field.key, e.target.value)}
                          className={`h-[42px] w-full rounded-lg border bg-white px-3.5 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:outline-none focus:ring-2 ${
                            field.type === "number" || field.type === "currency"
                              ? "font-mono tabular-nums text-right"
                              : field.type === "email" || field.type === "tel" || field.type === "date"
                                ? "text-right"
                                : ""
                          } ${
                            err
                              ? "border-[#FCA5A5] focus:border-[#B91C1C] focus:ring-[#B91C1C]/15"
                              : "border-[#D0D5DD] focus:border-[#0F766E] focus:ring-[#0F766E]/15"
                          }`}
                        />
                      )}
                    </div>
                  )}

                  {err ? (
                    <p className="mt-1 text-xs text-[#B91C1C]">{err}</p>
                  ) : field.helperText ? (
                    <p className="mt-1 text-xs text-[#667085]">{field.helperText}</p>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#EAECF0] pt-5 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] whitespace-nowrap"
              >
                <Check className="h-4 w-4" />
                <span>{editingRecord ? "حفظ التعديلات" : "حفظ السجل"}</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-4 py-2.5 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>تفريغ</span>
              </button>
            </div>

            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#15803D]">
                <Check className="h-4 w-4" />
                <span>{editingRecord ? "تم تحديث السجل بنجاح" : "تمت إضافة السجل بنجاح"}</span>
              </span>
            )}
          </div>
        </form>
      </div>

      <aside className="xl:col-span-4">
        <div className="rounded-xl border border-[#E4E7EC] bg-white">
          <div className="flex items-center justify-between border-b border-[#EAECF0] px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-[#101828]">آخر السجلات</h3>
              <p className="text-xs text-[#667085] tabular-nums">
                الإجمالي: {records.length} سجل
              </p>
            </div>
            {records.length > 0 && (
              <button
                type="button"
                onClick={onViewAllRecords}
                className="text-xs font-medium text-[#0F766E] hover:text-[#0D5D56] whitespace-nowrap"
              >
                عرض الكل
              </button>
            )}
          </div>

          {recentRecords.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-[#667085]">لم تتم إضافة أي سجلات بعد.</p>
              <p className="mt-1 text-xs text-[#98A2B3]">
                استخدم الاستمارة لتسجيل أول بيان.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EAECF0]">
              {recentRecords.map((record) => {
                const primaryField = previewFields[0];
                const secondaryFields = previewFields.slice(1);
                return (
                  <li key={record.id}>
                    <button
                      type="button"
                      onClick={() => onEditRecord(record)}
                      className={`w-full px-5 py-3.5 text-right transition-colors hover:bg-[#F9FAFB] ${
                        editingRecord?.id === record.id ? "bg-[#F0FDFA]" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-[#101828]">
                          {primaryField
                            ? formatCellValue(record.values[primaryField.key], primaryField.type)
                            : "سجل"}
                        </span>
                        <span className="shrink-0 text-xs text-[#667085]">
                          {record.source === "file" ? "ملف" : "يدوي"}
                        </span>
                      </div>
                      {secondaryFields.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667085]">
                          {secondaryFields.map((field, idx) => (
                            <span key={field.key} className="inline-flex items-center gap-1.5">
                              {idx > 0 && <span aria-hidden="true">·</span>}
                              <span className="truncate max-w-[140px]">
                                {formatCellValue(record.values[field.key], field.type)}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
