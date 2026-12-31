import { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import type { FieldSchema, FieldType, FileApp } from "../types";
import { FIELD_TYPE_LABELS, createId } from "../utils/formatters";

interface SchemaEditorViewProps {
  app: FileApp;
  onUpdateAppMeta: (updates: { title?: string; description?: string }) => void;
  onUpdateFields: (fields: FieldSchema[]) => void;
}

const FIELD_TYPES: FieldType[] = [
  "text",
  "textarea",
  "number",
  "currency",
  "date",
  "email",
  "tel",
  "select",
  "boolean",
];

export function SchemaEditorView({
  app,
  onUpdateAppMeta,
  onUpdateFields,
}: SchemaEditorViewProps) {
  const [newLabel, setNewLabel] = useState("");
  const [newType, setNewType] = useState<FieldType>("text");

  function updateField(index: number, patch: Partial<FieldSchema>) {
    const next = app.fields.map((field, idx) =>
      idx === index ? { ...field, ...patch } : field
    );
    onUpdateFields(next);
  }

  function removeField(index: number) {
    onUpdateFields(app.fields.filter((_, idx) => idx !== index));
  }

  function moveField(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= app.fields.length) return;
    const next = [...app.fields];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onUpdateFields(next);
  }

  function addField() {
    const label = newLabel.trim();
    if (!label) return;
    const key = createId("field");
    onUpdateFields([
      ...app.fields,
      {
        key,
        label,
        type: newType,
        required: false,
        placeholder: "",
        options: newType === "select" ? ["خيار 1", "خيار 2"] : [],
        helperText: "",
      },
    ]);
    setNewLabel("");
    setNewType("text");
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#E4E7EC] bg-white p-6">
        <h2 className="mb-4 text-base font-semibold text-[#101828]">معلومات التطبيق</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="app-title" className="block text-sm font-medium text-[#344054]">
              عنوان التطبيق
            </label>
            <input
              id="app-title"
              type="text"
              value={app.title}
              onChange={(e) => onUpdateAppMeta({ title: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="app-desc" className="block text-sm font-medium text-[#344054]">
              وصف مختصر
            </label>
            <input
              id="app-desc"
              type="text"
              value={app.description}
              onChange={(e) => onUpdateAppMeta({ description: e.target.value })}
              placeholder="وصف بسيط لمحتوى البيانات..."
              className="h-10 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
            />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-[#EAECF0] px-6 py-4 flex-wrap">
          <div>
            <h2 className="text-base font-semibold text-[#101828]">الحقول المستخرجة</h2>
            <p className="mt-0.5 text-xs text-[#667085] tabular-nums">
              {app.fields.length} حقول · عدّل الأسماء والأنواع والترتيب كما يناسبك
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#EAECF0]">
          {app.fields.map((field, index) => (
            <div key={field.key} className="px-6 py-4">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-4 space-y-1">
                  <label className="block text-xs text-[#667085]">اسم الحقل</label>
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    className="h-9 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                  />
                </div>

                <div className="lg:col-span-3 space-y-1">
                  <label className="block text-xs text-[#667085]">نوع البيانات</label>
                  <select
                    value={field.type}
                    onChange={(e) => {
                      const nextType = e.target.value as FieldType;
                      updateField(index, {
                        type: nextType,
                        options:
                          nextType === "select" && (!field.options || field.options.length === 0)
                            ? ["خيار 1", "خيار 2"]
                            : field.options,
                      });
                    }}
                    className="h-9 w-full rounded-lg border border-[#D0D5DD] bg-white px-2.5 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {FIELD_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2 pt-4 lg:pt-5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#344054]">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) => updateField(index, { required: e.target.checked })}
                      className="h-4 w-4 rounded border-[#D0D5DD] accent-[#0F766E]"
                    />
                    <span>إلزامي</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-1 lg:col-span-3 lg:pt-5">
                  <button
                    type="button"
                    aria-label="تحريك لأعلى"
                    disabled={index === 0}
                    onClick={() => moveField(index, -1)}
                    className="rounded-md p-1.5 text-[#667085] hover:bg-[#EAECF0] hover:text-[#101828] disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="تحريك لأسفل"
                    disabled={index === app.fields.length - 1}
                    onClick={() => moveField(index, 1)}
                    className="rounded-md p-1.5 text-[#667085] hover:bg-[#EAECF0] hover:text-[#101828] disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="حذف الحقل"
                    onClick={() => removeField(index)}
                    className="rounded-md p-1.5 text-[#667085] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {field.type === "select" && (
                <div className="mt-3 space-y-1">
                  <label className="block text-xs text-[#667085]">
                    الخيارات (افصل بينها بفاصلة)
                  </label>
                  <input
                    type="text"
                    value={(field.options ?? []).join("، ")}
                    onChange={(e) => {
                      const opts = e.target.value
                        .split(/[,،]/)
                        .map((s) => s.trim())
                        .filter(Boolean);
                      updateField(index, { options: opts });
                    }}
                    placeholder="مثال: جديد، قيد المعالجة، مكتمل"
                    className="h-9 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-[#EAECF0] bg-[#F9FAFB] px-6 py-4 rounded-b-xl">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <label htmlFor="new-field-label" className="block text-xs font-medium text-[#475467]">
                إضافة حقل جديد
              </label>
              <input
                id="new-field-label"
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addField();
                  }
                }}
                placeholder="اسم الحقل الجديد..."
                className="h-10 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
              />
            </div>

            <div className="sm:w-44 space-y-1">
              <label htmlFor="new-field-type" className="block text-xs font-medium text-[#475467]">
                النوع
              </label>
              <select
                id="new-field-type"
                value={newType}
                onChange={(e) => setNewType(e.target.value as FieldType)}
                className="h-10 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-sm text-[#101828] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
              >
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {FIELD_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={addField}
              disabled={!newLabel.trim()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
