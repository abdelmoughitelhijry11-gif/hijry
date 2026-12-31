import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const ALLOWED_FIELD_TYPES = new Set([
  "text",
  "textarea",
  "number",
  "currency",
  "date",
  "email",
  "tel",
  "select",
  "boolean",
]);

const MAX_TEXT_CHARS = 80000;
const MAX_BASE64_CHARS = 16 * 1024 * 1024; // ~12MB decoded

function createAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function sanitizeKey(raw: string, index: number): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[\s\-./\\]+/g, "_")
    .replace(/[^a-z0-9_\u0600-\u06FF]/g, "")
    .replace(/^_+|_+$/g, "");
  return cleaned || `field_${index + 1}`;
}

interface RawFieldInput {
  key?: unknown;
  label?: unknown;
  type?: unknown;
  required?: unknown;
  placeholder?: unknown;
  options?: unknown;
  helperText?: unknown;
}

function normalizeFields(rawFields: unknown): Array<{
  key: string;
  label: string;
  type: string;
  required: boolean;
  placeholder: string;
  options: string[];
  helperText: string;
}> {
  if (!Array.isArray(rawFields)) return [];
  const usedKeys = new Set<string>();
  const result = [];

  for (let i = 0; i < rawFields.length; i++) {
    const item = rawFields[i] as RawFieldInput;
    if (!item || typeof item !== "object") continue;

    const label =
      typeof item.label === "string" && item.label.trim()
        ? item.label.trim()
        : `حقل ${i + 1}`;

    let baseKey =
      typeof item.key === "string" && item.key.trim()
        ? sanitizeKey(item.key, i)
        : sanitizeKey(label, i);

    let key = baseKey;
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${baseKey}_${suffix++}`;
    }
    usedKeys.add(key);

    const rawType = typeof item.type === "string" ? item.type.trim().toLowerCase() : "text";
    const type = ALLOWED_FIELD_TYPES.has(rawType) ? rawType : "text";

    const options = Array.isArray(item.options)
      ? Array.from(
          new Set(
            item.options
              .map((opt) => (typeof opt === "string" ? opt.trim() : String(opt ?? "").trim()))
              .filter(Boolean)
          )
        )
      : [];

    result.push({
      key,
      label,
      type: type === "select" && options.length === 0 ? "text" : type,
      required: Boolean(item.required),
      placeholder: typeof item.placeholder === "string" ? item.placeholder.trim() : "",
      options,
      helperText: typeof item.helperText === "string" ? item.helperText.trim() : "",
    });
  }

  return result;
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "A concise Arabic title describing the extracted data entry app.",
    },
    description: {
      type: "string",
      description: "A brief Arabic sentence describing what information this app manages.",
    },
    fields: {
      type: "array",
      description: "Ordered list of form fields extracted from the file.",
      items: {
        type: "object",
        properties: {
          key: {
            type: "string",
            description: "Exact unique field identifier (preserve original column header when enriching tabular data).",
          },
          label: {
            type: "string",
            description: "Clear human-readable Arabic label (or original language if proper noun/code).",
          },
          type: {
            type: "string",
            description: "One of: text, textarea, number, currency, date, email, tel, select, boolean.",
          },
          required: {
            type: "boolean",
            description: "Whether the field appears mandatory for a valid record.",
          },
          placeholder: {
            type: "string",
            description: "Short Arabic example placeholder value for the input.",
          },
          options: {
            type: "array",
            items: { type: "string" },
            description: "Allowed options when type is select (empty array otherwise).",
          },
          helperText: {
            type: "string",
            description: "Optional brief Arabic guidance hint for data entry.",
          },
        },
        required: ["key", "label", "type", "required", "placeholder", "options", "helperText"],
      },
    },
    recordsJson: {
      type: "string",
      description:
        "JSON string representing an array of extracted data record objects keyed by field key. Empty array '[]' when no records are present or in schema_enrich mode.",
    },
  },
  required: ["title", "description", "fields", "recordsJson"],
};

const SYSTEM_INSTRUCTION = `أنت خبير في تحليل الملفات والنماذج واستخراج بنية البيانات (Data Schema) باللغة العربية.
مهمتك تحليل الملف أو البيانات المرسلة وإرجاع بنية استمارة إدخال بيانات دقيقة وواضحة ومناسبة للاستخدام المباشر.

القواعد:
1. حافظ على كل الحقول/الأعمدة الموجودة في الملف دون حذف حقول مهمة.
2. اختر نوع الحقل الأنسب بدقة:
   - text: نصوص قصيرة (أسماء، رموز، مدن)
   - textarea: ملاحظات أو أوصاف طويلة أو عناوين مفصلة
   - number: أرقام عامة، كميات، أعمار، أعداد
   - currency: أسعار، مبالغ مالية، رواتب، مصاريف
   - date: تواريخ (يفضّل استخراج القيم بصيغة YYYY-MM-DD إن أمكن)
   - email: بريد إلكتروني
   - tel: أرقام هواتف
   - select: قوائم اختيارات محدودة متكررة (حالات، فئات، أنواع) — أضف كل الخيارات في options
   - boolean: قيم نعم/لا أو صح/خطأ
3. في وضع document أو text: استخرج أيضاً كل السجلات/الصفوف الموجودة فعلياً داخل الملف أو الصورة أو النص وضعها كـ JSON array داخل الحقل recordsJson، حيث تكون مفاتيح كل كائن مطابقة تماماً لقيم field.key. إذا كانت الصورة/PDF مجرد استمارة فارغة أو فاتورة واحدة، استخرج القيم المملوءة كسجل واحد أو مصفوفة فارغة إن لم توجد بيانات.
4. في وضع schema_enrich: أعد استخدام أسماء الأعمدة الأصلية (headers) كمفاتيح (key) بدقة دون تغيير، وحسّن التسميات العربية (label) والأنواع (type) والخيارات (options)، واجعل recordsJson يساوي "[]".
5. لا تخترع سجلات غير موجودة في الملف.
6. يجب أن تكون العناوين والأوصاف والتسميات والإرشادات واضحة وطبيعية باللغة العربية.`;

function parseRecordsJson(
  rawJson: unknown,
  fields: Array<{ key: string; type: string }>
): Array<Record<string, string | number | boolean | null>> {
  if (typeof rawJson !== "string" || !rawJson.trim()) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    const fieldTypeMap = new Map(fields.map((f) => [f.key, f.type]));

    return parsed
      .filter((row) => row && typeof row === "object" && !Array.isArray(row))
      .map((row) => {
        const clean: Record<string, string | number | boolean | null> = {};
        for (const field of fields) {
          const val = (row as Record<string, unknown>)[field.key];
          if (val === undefined || val === null) {
            clean[field.key] = field.type === "boolean" ? false : "";
            continue;
          }
          const fType = fieldTypeMap.get(field.key);
          if (fType === "boolean") {
            if (typeof val === "boolean") clean[field.key] = val;
            else {
              const str = String(val).trim().toLowerCase();
              clean[field.key] = ["true", "1", "yes", "نعم", "صح", "oui"].includes(str);
            }
          } else if (fType === "number" || fType === "currency") {
            if (typeof val === "number" && Number.isFinite(val)) {
              clean[field.key] = val;
            } else {
              const normalized = String(val).replace(/[^\d.,-]/g, "").replace(",", ".");
              const num = Number(normalized);
              clean[field.key] = normalized && Number.isFinite(num) ? num : String(val);
            }
          } else {
            clean[field.key] = String(val);
          }
        }
        return clean;
      });
  } catch {
    return [];
  }
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const msg = String(errObj?.message || "");
  if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED") || errObj?.status === 403) {
    return {
      status: 403,
      message: "تعذّر التحقق من مفتاح الخدمة. يرجى التأكد من الإعدادات في لوحة Secrets.",
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || errObj?.status === 429) {
    return {
      status: 429,
      message: "تم تجاوز حد الاستخدام المؤقت. يرجى المحاولة بعد قليل.",
    };
  }
  return {
    status: 500,
    message: "حدث خطأ أثناء تحليل الملف. تأكد من سلامة الملف وحاول مرة أخرى.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.post("/api/analyze-file", async (req: Request, res: Response) => {
    try {
      const ai = createAiClient();
      if (!ai) {
        res.status(503).json({
          error: "خدمة التحليل الذكي غير مهيّأة حالياً (مفتاح الخدمة غير متوفر).",
        });
        return;
      }

      const body = req.body ?? {};
      const mode = typeof body.mode === "string" ? body.mode : "";
      const fileName =
        typeof body.fileName === "string" && body.fileName.trim()
          ? body.fileName.trim().slice(0, 180)
          : "ملف بدون اسم";

      let inputContent:
        | string
        | Array<
            | { type: "text"; text: string }
            | { type: "image"; mime_type: string; data: string }
            | { type: "document"; mime_type: string; data: string }
          >;

      if (mode === "document") {
        const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
        const base64Data = typeof body.base64Data === "string" ? body.base64Data.trim() : "";

        if (!ALLOWED_DOCUMENT_MIMES.has(mimeType)) {
          res.status(400).json({ error: "نوع الملف غير مدعوم للتحليل المباشر." });
          return;
        }
        if (!base64Data || base64Data.length > MAX_BASE64_CHARS) {
          res.status(400).json({ error: "حجم الملف يتجاوز الحد المسموح به (12 ميجابايت)." });
          return;
        }

        const blockType = mimeType === "application/pdf" ? "document" : "image";
        inputContent = [
          {
            type: blockType,
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: `اسم الملف: ${fileName}\nحلّل هذا الملف بدقة. استخرج جميع الحقول التي تمثل معلومات قابلة للإدخال، وإذا كان الملف يحتوي على بيانات/صفوف مملوءة فاستخرجها كذلك في recordsJson دون اختراع أي بيانات.`,
          },
        ];
      } else if (mode === "text") {
        const textContent = typeof body.textContent === "string" ? body.textContent.trim() : "";
        if (!textContent) {
          res.status(400).json({ error: "المحتوى النصي فارغ." });
          return;
        }
        const clipped = textContent.slice(0, MAX_TEXT_CHARS);
        inputContent = `اسم المصدر: ${fileName}\nحلّل النص التالي واستخرج منه بنية استمارة إدخال بيانات دقيقة وكل السجلات الموجودة فيه في recordsJson:\n\n${clipped}`;
      } else if (mode === "schema_enrich") {
        const headers = Array.isArray(body.headers)
          ? body.headers.map((h: unknown) => String(h ?? "").trim()).filter(Boolean)
          : [];
        const sampleRows = Array.isArray(body.sampleRows) ? body.sampleRows.slice(0, 12) : [];

        if (headers.length === 0) {
          res.status(400).json({ error: "لم يتم العثور على أعمدة صالحة في الملف." });
          return;
        }

        inputContent = `الوضع: schema_enrich
اسم الملف: ${fileName}
الأعمدة الأصلية (يجب استخدام كل اسم عمود كـ key بالضبط دون تعديل):
${JSON.stringify(headers, null, 2)}

عينة من الصفوف (لفهم نوع كل عمود والخيارات المتاحة فقط):
${JSON.stringify(sampleRows, null, 2)}

اقترح عنواناً عربياً مناسباً للتطبيق، ووصفاً موجزاً، ونوع وتسمية عربية وإلزامية وإرشادات وخيارات لكل عمود. اجعل recordsJson يساوي "[]".`;
      } else {
        res.status(400).json({ error: "وضع التحليل غير صالح." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: SYSTEM_INSTRUCTION,
        input: inputContent,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ANALYSIS_RESPONSE_SCHEMA,
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: "لم يُرجع التحليل نتيجة واضحة. يرجى المحاولة مجدداً." });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawOutput);
      } catch {
        res.status(502).json({ error: "تعذّر قراءة نتيجة التحليل المنظّمة." });
        return;
      }

      const fields = normalizeFields(parsed.fields);
      if (fields.length === 0) {
        res.status(422).json({
          error: "لم نتمكن من اكتشاف حقول واضحة في هذا الملف. جرّب ملفاً آخر أو أضف الحقول يدوياً.",
        });
        return;
      }

      const records =
        mode === "schema_enrich" ? [] : parseRecordsJson(parsed.recordsJson, fields);

      res.json({
        title:
          typeof parsed.title === "string" && parsed.title.trim()
            ? parsed.title.trim()
            : fileName.replace(/\.[^.]+$/, ""),
        description:
          typeof parsed.description === "string" ? parsed.description.trim() : "",
        fields,
        records,
      });
    } catch (error) {
      console.error("Error in /api/analyze-file:", error);
      const { status, message } = mapGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {},
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
