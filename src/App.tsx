import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  Menu,
  X,
  FileSpreadsheet,
  AlertTriangle,
} from "lucide-react";
import type { DataRecord, FieldSchema, FileApp, RecordValue, WorkspaceTab } from "./types";
import { loadSavedApps, persistApps } from "./utils/storage";
import { createId, formatArabicDate } from "./utils/formatters";
import type { ParseResult } from "./utils/fileParser";
import { FileUploadView } from "./components/FileUploadView";
import { DynamicFormView } from "./components/DynamicFormView";
import { RecordsTableView } from "./components/RecordsTableView";
import { SchemaEditorView } from "./components/SchemaEditorView";
import { ExportMenu } from "./components/ExportMenu";

export default function App() {
  const [apps, setApps] = useState<FileApp[]>(() => loadSavedApps());
  const [activeAppId, setActiveAppId] = useState<string | null>(() => {
    const saved = loadSavedApps();
    return saved[0]?.id ?? null;
  });
  const [showUploader, setShowUploader] = useState<boolean>(() => loadSavedApps().length === 0);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("form");
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null);
  const [warningBanner, setWarningBanner] = useState<string>("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    persistApps(apps);
  }, [apps]);

  const activeApp = apps.find((a) => a.id === activeAppId) ?? null;

  function handleAppCreated(result: ParseResult) {
    setApps((prev) => [result.app, ...prev]);
    setActiveAppId(result.app.id);
    setShowUploader(false);
    setActiveTab(result.app.records.length > 0 ? "records" : "form");
    setEditingRecord(null);
    setWarningBanner(result.warning ?? "");
    setSidebarOpen(false);
  }

  function handleCreateBlankApp() {
    const now = new Date().toISOString();
    const blankApp: FileApp = {
      id: createId("app"),
      title: "استمارة جديدة",
      description: "استمارة إدخال بيانات مخصصة",
      sourceFileName: "إنشاء يدوي",
      sourceFileType: "يدوي",
      createdAt: now,
      updatedAt: now,
      fields: [
        { key: "full_name", label: "الاسم الكامل", type: "text", required: true, options: [] },
        { key: "phone", label: "رقم الهاتف", type: "tel", required: false, options: [] },
        { key: "notes", label: "ملاحظات", type: "textarea", required: false, options: [] },
      ],
      records: [],
    };
    setApps((prev) => [blankApp, ...prev]);
    setActiveAppId(blankApp.id);
    setShowUploader(false);
    setActiveTab("schema");
    setEditingRecord(null);
    setWarningBanner("");
    setSidebarOpen(false);
  }

  function updateActiveApp(updater: (current: FileApp) => FileApp) {
    if (!activeAppId) return;
    setApps((prev) =>
      prev.map((app) =>
        app.id === activeAppId
          ? { ...updater(app), updatedAt: new Date().toISOString() }
          : app
      )
    );
  }

  function handleDeleteApp(appId: string) {
    setApps((prev) => {
      const remaining = prev.filter((a) => a.id !== appId);
      if (activeAppId === appId) {
        setActiveAppId(remaining[0]?.id ?? null);
        if (remaining.length === 0) setShowUploader(true);
      }
      return remaining;
    });
    setEditingRecord(null);
  }

  function handleSaveRecord(values: Record<string, RecordValue>, editingId?: string) {
    if (editingId) {
      updateActiveApp((app) => ({
        ...app,
        records: app.records.map((r) => (r.id === editingId ? { ...r, values } : r)),
      }));
      setEditingRecord(null);
    } else {
      const newRecord: DataRecord = {
        id: createId("rec"),
        createdAt: new Date().toISOString(),
        values,
        source: "manual",
      };
      updateActiveApp((app) => ({
        ...app,
        records: [newRecord, ...app.records],
      }));
    }
  }

  function handleDuplicateRecord(record: DataRecord) {
    const copy: DataRecord = {
      id: createId("rec"),
      createdAt: new Date().toISOString(),
      values: { ...record.values },
      source: "manual",
    };
    updateActiveApp((app) => ({
      ...app,
      records: [copy, ...app.records],
    }));
  }

  function handleDeleteRecord(recordId: string) {
    updateActiveApp((app) => ({
      ...app,
      records: app.records.filter((r) => r.id !== recordId),
    }));
    if (editingRecord?.id === recordId) {
      setEditingRecord(null);
    }
  }

  function handleEditRecord(record: DataRecord) {
    setEditingRecord(record);
    setActiveTab("form");
  }

  function handleUpdateAppMeta(updates: { title?: string; description?: string }) {
    updateActiveApp((app) => ({
      ...app,
      title: updates.title !== undefined ? updates.title : app.title,
      description: updates.description !== undefined ? updates.description : app.description,
    }));
  }

  function handleUpdateFields(fields: FieldSchema[]) {
    updateActiveApp((app) => ({ ...app, fields }));
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-[#101828]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Right Sidebar (RTL Start) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[264px] flex-col border-l border-[#E4E7EC] bg-white transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          sidebarOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#E4E7EC] px-5">
          <button
            type="button"
            onClick={() => {
              if (apps.length > 0) setShowUploader(false);
            }}
            className="text-lg font-bold tracking-tight text-[#101828] whitespace-nowrap shrink-0"
          >
            بيان
          </button>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-[#667085] hover:bg-[#F2F4F7] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              setShowUploader(true);
              setEditingRecord(null);
              setWarningBanner("");
              setSidebarOpen(false);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>تحليل ملف جديد</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {apps.length > 0 && (
            <div className="mb-2 px-2 pt-2 text-xs font-medium text-[#667085]">
              تطبيقاتي المحفوظة ({apps.length})
            </div>
          )}

          {apps.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs leading-relaxed text-[#667085]">
              لا توجد تطبيقات محفوظة بعد. ارفع ملفاً للبدء في استخراج استمارة الإدخال.
            </div>
          ) : (
            <ul className="space-y-1">
              {apps.map((item) => {
                const isActive = !showUploader && item.id === activeAppId;
                return (
                  <li key={item.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveAppId(item.id);
                        setShowUploader(false);
                        setEditingRecord(null);
                        setWarningBanner("");
                        setSidebarOpen(false);
                      }}
                      className={`w-full rounded-lg px-3 py-2.5 pl-9 text-right transition-colors ${
                        isActive
                          ? "bg-[#F0FDFA] text-[#0F766E]"
                          : "text-[#344054] hover:bg-[#F2F4F7]"
                      }`}
                    >
                      <div className="truncate text-sm font-medium">{item.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#667085] tabular-nums">
                        <span>{item.sourceFileType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.records.length} سجل</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف ${item.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteApp(item.id);
                      }}
                      className="absolute left-2 rounded p-1 text-[#98A2B3] opacity-0 transition-opacity hover:bg-[#FEF2F2] hover:text-[#B91C1C] group-hover:opacity-100 focus:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-[#E4E7EC] px-5 py-3 text-xs text-[#667085]">
          البيانات تُحفظ محلياً في متصفحك
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E4E7EC] bg-white px-4 sm:px-6 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="فتح القائمة"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-[#475467] hover:bg-[#F2F4F7] lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              {showUploader || !activeApp ? (
                <span className="truncate text-sm font-semibold text-[#101828] whitespace-nowrap">
                  تحليل ملف جديد
                </span>
              ) : (
                <div className="flex min-w-0 items-center gap-2 text-sm">
                  <span className="hidden text-[#667085] sm:inline whitespace-nowrap">
                    التطبيقات
                  </span>
                  <span className="hidden text-[#D0D5DD] sm:inline" aria-hidden="true">
                    /
                  </span>
                  <h1 className="truncate font-semibold text-[#101828]">{activeApp.title}</h1>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!showUploader && activeApp && <ExportMenu app={activeApp} />}
            {!showUploader && activeApp && (
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setActiveTab("form");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D5D56] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>سجل جديد</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {showUploader || !activeApp ? (
            <FileUploadView
              onAppCreated={handleAppCreated}
              onCreateBlank={handleCreateBlankApp}
              onCancel={activeApp ? () => setShowUploader(false) : undefined}
            />
          ) : (
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
              {warningBanner && (
                <div className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E] no-print">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{warningBanner}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق التنبيه"
                    onClick={() => setWarningBanner("")}
                    className="shrink-0 rounded p-0.5 hover:bg-[#FEF3C7]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* App Summary Metadata Row */}
              <div className="mb-6 flex flex-col gap-4 border-b border-[#E4E7EC] pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      {activeApp.sourceFileName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeApp.fields.length} حقول</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeApp.records.length} سجل</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatArabicDate(activeApp.updatedAt)}</span>
                  </div>
                  {activeApp.description && (
                    <p className="max-w-2xl text-sm text-[#475467]">
                      {activeApp.description}
                    </p>
                  )}
                </div>

                {/* Segmented Tabs */}
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#EAECF0] p-1 self-start sm:self-auto no-print">
                  <button
                    type="button"
                    onClick={() => setActiveTab("form")}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === "form"
                        ? "bg-white text-[#101828] shadow-xs"
                        : "text-[#475467] hover:text-[#101828]"
                    }`}
                  >
                    استمارة الإدخال
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("records")}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      activeTab === "records"
                        ? "bg-white text-[#101828] shadow-xs"
                        : "text-[#475467] hover:text-[#101828]"
                    }`}
                  >
                    جدول السجلات ({activeApp.records.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("schema")}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === "schema"
                        ? "bg-white text-[#101828] shadow-xs"
                        : "text-[#475467] hover:text-[#101828]"
                    }`}
                  >
                    إعداد الحقول
                  </button>
                </div>
              </div>

              {activeTab === "form" && (
                <DynamicFormView
                  fields={activeApp.fields}
                  records={activeApp.records}
                  editingRecord={editingRecord}
                  onSaveRecord={handleSaveRecord}
                  onCancelEdit={() => setEditingRecord(null)}
                  onEditRecord={handleEditRecord}
                  onViewAllRecords={() => setActiveTab("records")}
                  onOpenSchema={() => setActiveTab("schema")}
                />
              )}

              {activeTab === "records" && (
                <RecordsTableView
                  fields={activeApp.fields}
                  records={activeApp.records}
                  onEditRecord={handleEditRecord}
                  onDuplicateRecord={handleDuplicateRecord}
                  onDeleteRecord={handleDeleteRecord}
                  onAddNewClick={() => {
                    setEditingRecord(null);
                    setActiveTab("form");
                  }}
                />
              )}

              {activeTab === "schema" && (
                <SchemaEditorView
                  app={activeApp}
                  onUpdateAppMeta={handleUpdateAppMeta}
                  onUpdateFields={handleUpdateFields}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
