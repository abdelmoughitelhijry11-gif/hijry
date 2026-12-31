import { useEffect, useRef, useState } from "react";
import { Download, ChevronDown, FileSpreadsheet, FileText, Braces, Printer } from "lucide-react";
import type { FileApp } from "../types";
import { exportAppToCsv, exportAppToExcel, exportAppToJson } from "../utils/exporters";

interface ExportMenuProps {
  app: FileApp;
}

export function ExportMenu({ app }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative no-print">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-sm font-medium text-[#344054] transition-colors hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#667085]" />
        <span>تصدير</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#667085]" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-30 mt-1.5 w-52 rounded-lg border border-[#E4E7EC] bg-white py-1.5 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              exportAppToExcel(app);
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-sm text-[#344054] transition-colors hover:bg-[#F9FAFB]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
            <span>تحميل Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              exportAppToCsv(app);
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-sm text-[#344054] transition-colors hover:bg-[#F9FAFB]"
          >
            <FileText className="h-4 w-4 text-[#475467]" />
            <span>تحميل CSV (.csv)</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              exportAppToJson(app);
              setOpen(false);
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-sm text-[#344054] transition-colors hover:bg-[#F9FAFB]"
          >
            <Braces className="h-4 w-4 text-[#475467]" />
            <span>تحميل JSON (.json)</span>
          </button>
          <div className="my-1 border-t border-[#EAECF0]" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              window.print();
            }}
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-sm text-[#344054] transition-colors hover:bg-[#F9FAFB]"
          >
            <Printer className="h-4 w-4 text-[#475467]" />
            <span>طباعة الجدول</span>
          </button>
        </div>
      )}
    </div>
  );
}
