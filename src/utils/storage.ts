import type { FileApp } from "../types";

const STORAGE_KEY = "bayan_file_apps_v1";

export function loadSavedApps(): FileApp[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FileApp =>
        Boolean(item) &&
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        Array.isArray(item.fields) &&
        Array.isArray(item.records)
    );
  } catch {
    return [];
  }
}

export function persistApps(apps: FileApp[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
  } catch {
    // Ignore storage quota errors silently; user can still export
  }
}
