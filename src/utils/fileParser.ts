import * as XLSX from "xlsx";
import type { AnalyzeResponse, DataRecord, FieldSchema, FieldType, FileApp, RecordValue } from "../types";
import { createId, getFileKindLabel } from "./formatters";

export interface ParseResult {
  app: FileApp;
  warning?: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("تعذّرت قراءة الملف من جهازك."));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("تعذّرت قراءة النص من الملف."));
    reader.readAsText(file, "UTF-8");
  });
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) resolve(reader.result);
      else reject(new Error("تعذّرت قراءة محتوى الملف."));
    };
    reader.onerror = () => reject(new Error("تعذّرت قراءة محتوى الملف."));
    reader.readAsArrayBuffer(file);
  });
}

function guessFieldType(values: unknown[], header: string): { type: FieldType; options: string[] } {
  const nonEmpty = values
    .map((v) => (v === null || v === undefined ? "" : String(v).trim()))
    .filter(Boolean);
  if (nonEmpty.length === 0) return { type: "text", options: [] };

  const lowerHeader = header.toLowerCase();
  if (/email|بريد|ايميل/.test(lowerHeader)) return { type: "email", options: [] };
  if (/phone|tel|mobile|هاتف|جوال|تلفون/.test(lowerHeader)) return { type: "tel", options: [] };
  if (/price|amount|total|salary|cost|ثمن|سعر|مبلغ|راتب|تكلفة|مجموع/.test(lowerHeader)) {
    return { type: "currency", options: [] };
  }
  if (/date|تاريخ/.test(lowerHeader)) return { type: "date", options: [] };
  if (/note|desc|comment|address|ملاحظ|وصف|عنوان|تفاصيل/.test(lowerHeader)) {
    return { type: "textarea", options: [] };
  }

  const boolSet = new Set(["true", "false", "yes", "no", "نعم", "لا", "oui", "non"]);
  if (nonEmpty.every((v) => boolSet.has(v.toLowerCase()))) {
    return { type: "boolean", options: [] };
  }

  const allNumbers = nonEmpty.every((v) => {
    const cleaned = v.replace(/\s+/g, "").replace(",", ".");
    return cleaned !== "" && Number.isFinite(Number(cleaned));
  });
  if (allNumbers) return { type: "number", options: [] };

  const allEmails = nonEmpty.every((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
  if (allEmails) return { type: "email", options: [] };

  const allIsoDates = nonEmpty.every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v));
  if (allIsoDates) return { type: "date", options: [] };

  const unique = Array.from(new Set(nonEmpty));
  if (nonEmpty.length >= 4 && unique.length >= 2 && unique.length <= 8 && unique.every((v) => v.length <= 32)) {
    return { type: "select", options: unique };
  }

  if (nonEmpty.some((v) => v.length > 90 || v.includes("\n"))) {
    return { type: "textarea", options: [] };
  }

  return { type: "text", options: [] };
}

function buildRecordsFromRows(
  rows: Array<Record<string, unknown>>,
  fields: FieldSchema[],
  headerKeyMap: Map<string, string>
): DataRecord[] {
  const now = new Date().toISOString();
  return rows.map((rawRow) => {
    const values: Record<string, RecordValue> = {};
    for (const field of fields) {
      const sourceHeader = headerKeyMap.get(field.key) ?? field.key;
      const rawVal = rawRow[sourceHeader] ?? rawRow[field.key];
      if (rawVal === null || rawVal === undefined || rawVal === "") {
        values[field.key] = field.type === "boolean" ? false : "";
      } else if (field.type === "boolean") {
        if (typeof rawVal === "boolean") values[field.key] = rawVal;
        else {
          const s = String(rawVal).trim().toLowerCase();
          values[field.key] = ["true", "1", "yes", "نعم", "صح", "oui"].includes(s);
        }
      } else if (field.type === "number" || field.type === "currency") {
        if (typeof rawVal === "number" && Number.isFinite(rawVal)) {
          values[field.key] = rawVal;
        } else {
          const normalized = String(rawVal).replace(/[^\d.,-]/g, "").replace(",", ".");
          const num = Number(normalized);
          values[field.key] = normalized && Number.isFinite(num) ? num : String(rawVal);
        }
      } else {
        values[field.key] = String(rawVal);
      }
    }
    return {
      id: createId("rec"),
      createdAt: now,
      values,
      source: "file",
    };
  });
}

async function callAnalyzeApi(payload: Record<string, unknown>): Promise<AnalyzeResponse> {
  const response = await fetch("/api/analyze-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === "string" ? data.error : "فشل تحليل الملف. حاول مرة أخرى."
    );
  }
  return data as AnalyzeResponse;
}

function buildAppFromTabular(
  headers: string[],
  rawRows: Array<Record<string, unknown>>,
  fileName: string,
  enriched?: AnalyzeResponse
): FileApp {
  const now = new Date().toISOString();
  const headerKeyMap = new Map<string, string>();
  const fields: FieldSchema[] = [];

  if (enriched && enriched.fields.length > 0) {
    const usedKeys = new Set<string>();
    const enrichedByKey = new Map(enriched.fields.map((f) => [f.key, f]));

    headers.forEach((header, idx) => {
      const match = enrichedByKey.get(header) ?? enriched.fields[idx];
      let key = header;
      if (!key || usedKeys.has(key)) {
        key = `${header || "field"}_${idx + 1}`;
      }
      usedKeys.add(key);
      headerKeyMap.set(key, header);

      const fallback = guessFieldType(
        rawRows.slice(0, 50).map((r) => r[header]),
        header
      );

      fields.push({
        key,
        label: match?.label?.trim() || header,
        type: match?.type || fallback.type,
        required: match?.required ?? false,
        placeholder: match?.placeholder || "",
        options:
          match?.type === "select"
            ? match.options && match.options.length > 0
              ? match.options
              : fallback.options
            : match?.options || [],
        helperText: match?.helperText || "",
      });
    });
  } else {
    headers.forEach((header, idx) => {
      const key = header || `field_${idx + 1}`;
      headerKeyMap.set(key, header);
      const guessed = guessFieldType(
        rawRows.slice(0, 50).map((r) => r[header]),
        header
      );
      fields.push({
        key,
        label: header,
        type: guessed.type,
        required: false,
        placeholder: "",
        options: guessed.options,
        helperText: "",
      });
    });
  }

  return {
    id: createId("app"),
    title: enriched?.title || fileName.replace(/\.[^.]+$/, "") || "تطبيق جديد",
    description:
      enriched?.description ||
      `استمارة إدخال بيانات مستخرجة من الملف ${fileName}`,
    sourceFileName: fileName,
    sourceFileType: getFileKindLabel(fileName),
    createdAt: now,
    updatedAt: now,
    fields,
    records: buildRecordsFromRows(rawRows, fields, headerKeyMap),
  };
}

function extractTabularRows(workbook: XLSX.WorkBook): {
  headers: string[];
  rows: Array<Record<string, unknown>>;
} {
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return { headers: [], rows: [] };
  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    blankrows: false,
  });

  if (matrix.length === 0) return { headers: [], rows: [] };
  const headerRow = (matrix[0] ?? []).map((cell, i) => {
    const label = String(cell ?? "").trim();
    return label || `عمود_${i + 1}`;
  });

  // Ensure unique header names
  const seen = new Map<string, number>();
  const uniqueHeaders = headerRow.map((h) => {
    const count = seen.get(h) ?? 0;
    seen.set(h, count + 1);
    return count === 0 ? h : `${h}_${count + 1}`;
  });

  const rows: Array<Record<string, unknown>> = [];
  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r] ?? [];
    const hasData = line.some((c) => String(c ?? "").trim() !== "");
    if (!hasData) continue;
    const obj: Record<string, unknown> = {};
    uniqueHeaders.forEach((h, c) => {
      obj[h] = line[c] ?? "";
    });
    rows.push(obj);
  }

  return { headers: uniqueHeaders, rows };
}

export async function analyzeUploadedFile(file: File): Promise<ParseResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (file.size > 12 * 1024 * 1024) {
    throw new Error("حجم الملف أكبر من 12 ميجابايت. يرجى اختيار ملف أصغر.");
  }

  // Excel or CSV
  if (["xlsx", "xls", "csv"].includes(ext)) {
    let workbook: XLSX.WorkBook;
    if (ext === "csv") {
      const text = await readFileAsText(file);
      workbook = XLSX.read(text, { type: "string", raw: false });
    } else {
      const buffer = await readFileAsArrayBuffer(file);
      workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    }

    const { headers, rows } = extractTabularRows(workbook);
    if (headers.length === 0) {
      throw new Error("الملف فارغ أو لا يحتوي على عناوين أعمدة واضحة.");
    }

    let warning: string | undefined;
    let enriched: AnalyzeResponse | undefined;
    try {
      enriched = await callAnalyzeApi({
        mode: "schema_enrich",
        fileName: file.name,
        headers,
        sampleRows: rows.slice(0, 10),
      });
    } catch (err) {
      warning =
        err instanceof Error
          ? `تم استيراد الأعمدة والبيانات مباشرة من الملف، لكن تعذّر تحسين التسميات بالذكاء الاصطناعي: ${err.message}`
          : "تم استيراد الأعمدة والبيانات مباشرة من الملف.";
    }

    return {
      app: buildAppFromTabular(headers, rows, file.name, enriched),
      warning,
    };
  }

  // JSON
  if (ext === "json") {
    const text = await readFileAsText(file);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("ملف JSON غير صالح. يرجى التأكد من صيغة الملف.");
    }

    const list = Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item === "object" && !Array.isArray(item))
      : parsed && typeof parsed === "object"
        ? [parsed]
        : [];

    if (list.length > 0) {
      const keySet = new Set<string>();
      list.forEach((item) => {
        Object.keys(item as Record<string, unknown>).forEach((k) => keySet.add(k));
      });
      const headers = Array.from(keySet);
      const rows = list.map((item) => {
        const out: Record<string, unknown> = {};
        headers.forEach((h) => {
          const val = (item as Record<string, unknown>)[h];
          out[h] =
            val !== null && typeof val === "object" ? JSON.stringify(val) : (val ?? "");
        });
        return out;
      });

      let warning: string | undefined;
      let enriched: AnalyzeResponse | undefined;
      try {
        enriched = await callAnalyzeApi({
          mode: "schema_enrich",
          fileName: file.name,
          headers,
          sampleRows: rows.slice(0, 10),
        });
      } catch (err) {
        warning =
          err instanceof Error
            ? `تم استيراد حقول JSON مباشرة، لكن تعذّر تحسين التسميات تلقائياً: ${err.message}`
            : undefined;
      }

      return {
        app: buildAppFromTabular(headers, rows, file.name, enriched),
        warning,
      };
    }

    // Fallback to text analysis if JSON has non-tabular structure
    return analyzePastedText(text, file.name);
  }

  // PDF or Images -> multimodal Gemini analysis
  if (["pdf", "png", "jpg", "jpeg", "webp"].includes(ext)) {
    const mimeMap: Record<string, string> = {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
    };
    const mimeType = mimeMap[ext] || file.type;
    const base64Data = await readFileAsBase64(file);

    const analysis = await callAnalyzeApi({
      mode: "document",
      fileName: file.name,
      mimeType,
      base64Data,
    });

    const now = new Date().toISOString();
    const records: DataRecord[] = analysis.records.map((values) => ({
      id: createId("rec"),
      createdAt: now,
      values,
      source: "file",
    }));

    return {
      app: {
        id: createId("app"),
        title: analysis.title,
        description: analysis.description,
        sourceFileName: file.name,
        sourceFileType: getFileKindLabel(file.name),
        createdAt: now,
        updatedAt: now,
        fields: analysis.fields,
        records,
      },
    };
  }

  // Plain text / markdown
  if (["txt", "md", "tsv"].includes(ext) || file.type.startsWith("text/")) {
    const text = await readFileAsText(file);
    return analyzePastedText(text, file.name);
  }

  throw new Error(
    "صيغة الملف غير مدعومة. يرجى رفع ملف Excel أو CSV أو JSON أو PDF أو صورة أو نص."
  );
}

export async function analyzePastedText(
  textContent: string,
  sourceName = "نص ملصق"
): Promise<ParseResult> {
  const trimmed = textContent.trim();
  if (!trimmed) {
    throw new Error("يرجى إدخال نص أو لصق بيانات للتحليل.");
  }

  const analysis = await callAnalyzeApi({
    mode: "text",
    fileName: sourceName,
    textContent: trimmed,
  });

  const now = new Date().toISOString();
  const records: DataRecord[] = analysis.records.map((values) => ({
    id: createId("rec"),
    createdAt: now,
    values,
    source: "file",
  }));

  return {
    app: {
      id: createId("app"),
      title: analysis.title,
      description: analysis.description,
      sourceFileName: sourceName,
      sourceFileType: getFileKindLabel(sourceName),
      createdAt: now,
      updatedAt: now,
      fields: analysis.fields,
      records,
    },
  };
}
