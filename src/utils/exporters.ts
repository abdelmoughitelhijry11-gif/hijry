import * as XLSX from "xlsx";
import type { FileApp } from "../types";

function safeFilename(title: string, ext: string): string {
  const base = title
    .trim()
    .replace(/[<>:"/\\|?*]+/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 60);
  return `${base || "data"}.${ext}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function appToRows(app: FileApp): Array<Record<string, string | number | boolean>> {
  return app.records.map((record) => {
    const row: Record<string, string | number | boolean> = {};
    for (const field of app.fields) {
      const val = record.values[field.key];
      if (field.type === "boolean") {
        row[field.label] = val ? "نعم" : "لا";
      } else if (val === null || val === undefined) {
        row[field.label] = "";
      } else {
        row[field.label] = val;
      }
    }
    return row;
  });
}

export function exportAppToExcel(app: FileApp): void {
  const rows = appToRows(app);
  const headers = app.fields.map((f) => f.label);
  const worksheet =
    rows.length > 0
      ? XLSX.utils.json_to_sheet(rows, { header: headers })
      : XLSX.utils.aoa_to_sheet([headers]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "البيانات");
  XLSX.writeFile(workbook, safeFilename(app.title, "xlsx"));
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportAppToCsv(app: FileApp): void {
  const headers = app.fields.map((f) => escapeCsvCell(f.label)).join(",");
  const rows = appToRows(app).map((row) =>
    app.fields.map((f) => escapeCsvCell(row[f.label] ?? "")).join(",")
  );
  // UTF-8 BOM guarantees proper Arabic rendering in Excel
  const csvContent = "\uFEFF" + [headers, ...rows].join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, safeFilename(app.title, "csv"));
}

export function exportAppToJson(app: FileApp): void {
  const payload = {
    title: app.title,
    description: app.description,
    sourceFileName: app.sourceFileName,
    exportedAt: new Date().toISOString(),
    fields: app.fields,
    records: app.records.map((r) => r.values),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(blob, safeFilename(app.title, "json"));
}
