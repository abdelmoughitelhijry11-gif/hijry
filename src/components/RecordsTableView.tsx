import { useMemo, useState } from "react";
import {
  Search,
  ArrowUpDown,
  Pencil,
  Copy,
  Trash2,
  Plus,
  X,
} from "lucide-react";
import type { DataRecord, FieldSchema } from "../types";
import { formatCellValue } from "../utils/formatters";

interface RecordsTableViewProps {
  fields: FieldSchema[];
  records: DataRecord[];
  onEditRecord: (record: DataRecord) => void;
  onDuplicateRecord: (record: DataRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onAddNewClick: () => void;
}

export function RecordsTableView({
  fields,
  records,
  onEditRecord,
  onDuplicateRecord,
  onDeleteRecord,
  onAddNewClick,
}: RecordsTableViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "file" | "manual">("all");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const filteredRecords = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let list = records.filter((record) => {
      if (sourceFilter !== "all" && record.source !== sourceFilter) return false;
      if (!query) return true;
      return fields.some((field) => {
        const display = formatCellValue(record.values[field.key], field.type).toLowerCase();
        return display.includes(query);
      });
    });

    if (sortKey) {
      const targetField = fields.find((f) => f.key === sortKey);
      list = [...list].sort((a, b) => {
        const av = a.values[sortKey];
        const bv = b.values[sortKey];
        if (targetField?.type === "number" || targetField?.type === "currency") {
          const an = Number(av ?? 0);
          const bn = Number(bv ?? 0);
          return sortDir === "asc" ? an - bn : bn - an;
        }
        const as = String(av ?? "");
        const bs = String(bv ?? "");
        return sortDir === "asc"
          ? as.localeCompare(bs, "ar")
          : bs.localeCompare(as, "ar");
      });
    }

    return list;
  }, [records, fields, searchQuery, sourceFilter, sortKey, sortDir]);

  const fileCount = records.filter((r) => r.source === "file").length;
  const manualCount = records.filter((r) => r.source === "manual").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="flex flex-1 items-center gap-3 flex-wrap">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A2B3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في السجلات..."
              className="h-10 w-full rounded-lg border border-[#D0D5DD] bg-white pr-9 pl-8 text-sm text-[#101828] placeholder:text-[#98A2B3] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/15"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setSearchQuery("")}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#475467]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-[#EAECF0] p-1">
            <button
              type="button"
              onClick={() => setSourceFilter("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                sourceFilter === "all"
                  ? "bg-white text-[#101828] shadow-xs"
                  : "text-[#475467] hover:text-[#101828]"
              }`}
            >
              الكل ({records.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter("file")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                sourceFilter === "file"
                  ? "bg-white text-[#101828] shadow-xs"
                  : "text-[#475467] hover:text-[#101828]"
              }`}
            >
              من الملف ({fileCount})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter("manual")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                sourceFilter === "manual"
                  ? "bg-white text-[#101828] shadow-xs"
                  : "text-[#475467] hover:text-[#101828]"
              }`}
            >
              إدخال يدوي ({manualCount})
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddNewClick}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>سجل جديد</span>
        </button>
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#101828]">لا توجد سجلات مسجلة حتى الآن</p>
          <p className="mt-1 text-sm text-[#667085]">
            انتقل إلى استمارة الإدخال لإضافة أول سجل في هذا التطبيق.
          </p>
          <button
            type="button"
            onClick={onAddNewClick}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56]"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة أول سجل</span>
          </button>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-[#E4E7EC] bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#101828]">لا توجد نتائج مطابقة للبحث</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSourceFilter("all");
            }}
            className="mt-3 text-sm font-medium text-[#0F766E] hover:text-[#0D5D56]"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB]">
                  <th className="w-12 px-4 py-3 text-xs font-semibold text-[#475467] tabular-nums">
                    #
                  </th>
                  {fields.map((field) => (
                    <th
                      key={field.key}
                      className="px-4 py-3 text-xs font-semibold text-[#475467] whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(field.key)}
                        className="inline-flex items-center gap-1 hover:text-[#101828]"
                      >
                        <span>{field.label}</span>
                        <ArrowUpDown
                          className={`h-3 w-3 ${
                            sortKey === field.key ? "text-[#0F766E]" : "text-[#98A2B3]"
                          }`}
                        />
                      </button>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-xs font-semibold text-[#475467] whitespace-nowrap">
                    المصدر
                  </th>
                  <th className="w-32 px-4 py-3 text-left text-xs font-semibold text-[#475467] whitespace-nowrap no-print">
                    إجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {filteredRecords.map((record, index) => (
                  <tr
                    key={record.id}
                    className="transition-colors hover:bg-[#F9FAFB]"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-[#667085] tabular-nums">
                      {index + 1}
                    </td>
                    {fields.map((field) => {
                      const isNumeric = field.type === "number" || field.type === "currency";
                      return (
                        <td
                          key={field.key}
                          className={`max-w-[260px] truncate px-4 py-3 text-[#101828] ${
                            isNumeric ? "font-mono tabular-nums" : ""
                          }`}
                          title={formatCellValue(record.values[field.key], field.type)}
                        >
                          {formatCellValue(record.values[field.key], field.type)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-xs text-[#667085] whitespace-nowrap">
                      {record.source === "file" ? "ملف" : "يدوي"}
                    </td>
                    <td className="px-4 py-3 no-print">
                      {confirmDeleteId === record.id ? (
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecord(record.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded px-2 py-1 text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B]"
                          >
                            حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded px-2 py-1 text-xs font-medium text-[#475467] hover:bg-[#EAECF0]"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            aria-label="تعديل السجل"
                            title="تعديل"
                            onClick={() => onEditRecord(record)}
                            className="rounded-md p-1.5 text-[#667085] transition-colors hover:bg-[#EAECF0] hover:text-[#101828]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="تكرار السجل"
                            title="تكرار"
                            onClick={() => onDuplicateRecord(record)}
                            className="rounded-md p-1.5 text-[#667085] transition-colors hover:bg-[#EAECF0] hover:text-[#101828]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="حذف السجل"
                            title="حذف"
                            onClick={() => setConfirmDeleteId(record.id)}
                            className="rounded-md p-1.5 text-[#667085] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
