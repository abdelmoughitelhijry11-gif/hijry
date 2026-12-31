export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "currency"
  | "date"
  | "email"
  | "tel"
  | "select"
  | "boolean";

export interface FieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  helperText?: string;
}

export type RecordValue = string | number | boolean | null | undefined;

export interface DataRecord {
  id: string;
  createdAt: string;
  values: Record<string, RecordValue>;
  source: "file" | "manual";
}

export interface FileApp {
  id: string;
  title: string;
  description: string;
  sourceFileName: string;
  sourceFileType: string;
  createdAt: string;
  updatedAt: string;
  fields: FieldSchema[];
  records: DataRecord[];
}

export type WorkspaceTab = "form" | "records" | "schema";

export interface AnalyzeResponse {
  title: string;
  description: string;
  fields: FieldSchema[];
  records: Array<Record<string, RecordValue>>;
}
