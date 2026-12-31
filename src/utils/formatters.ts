import type { FieldType, RecordValue } from "../types";

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "نص قصير",
  textarea: "نص طويل",
  number: "رقم",
  currency: "مبلغ مالي",
  date: "تاريخ",
  email: "بريد إلكتروني",
  tel: "رقم هاتف",
  select: "قائمة اختيار",
  boolean: "نعم / لا",
};

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatArabicDate(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return new Intl.DateTimeFormat("ar-MA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return isoString;
  }
}

export function formatCellValue(value: RecordValue, type: FieldType): string {
  if (type === "boolean") {
    return value ? "نعم" : "لا";
  }
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (type === "currency") {
    const num = Number(value);
    if (Number.isFinite(num)) {
      return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(num);
    }
  }
  if (type === "number") {
    const num = Number(value);
    if (Number.isFinite(num)) {
      return new Intl.NumberFormat("en-US").format(num);
    }
  }
  return String(value);
}

export function getFileKindLabel(fileName: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "xlsx" || ext === "xls") return "Excel";
  if (ext === "csv") return "CSV";
  if (ext === "json") return "JSON";
  if (ext === "pdf") return "PDF";
  if (["png", "jpg", "jpeg", "webp"].includes(ext)) return "صورة";
  if (ext === "txt" || ext === "md") return "نص";
  return "ملف";
}
