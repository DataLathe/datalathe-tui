import fs from "node:fs";
import { join } from "node:path";
import { baseDir } from "./datalathe-paths.js";

export type HistoryName = "urls" | "report-queries" | "raw-queries";

export const HISTORY_LIMITS: Record<HistoryName, number> = {
  urls: 20,
  "report-queries": 200,
  "raw-queries": 200,
};

const historyDir = join(baseDir, "history");

function historyFile(name: HistoryName): string {
  return join(historyDir, `${name}.json`);
}

/** Newest first, no duplicates, at most `limit` entries. */
export function pushHistory(entries: string[], entry: string, limit: number): string[] {
  const value = entry.trim();
  if (value === "") return entries.slice(0, limit);
  return [value, ...entries.filter((e) => e !== value)].slice(0, limit);
}

export function loadHistory(name: HistoryName): string[] {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(historyFile(name), "utf-8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is string => typeof e === "string").slice(0, HISTORY_LIMITS[name]);
  } catch {
    return [];
  }
}

/** Queries can hold data values, so the files are readable by the owner only. */
export function recordHistory(name: HistoryName, entry: string): string[] {
  const next = pushHistory(loadHistory(name), entry, HISTORY_LIMITS[name]);
  try {
    fs.mkdirSync(historyDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(historyFile(name), JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
  } catch {
    // best-effort
  }
  return next;
}
