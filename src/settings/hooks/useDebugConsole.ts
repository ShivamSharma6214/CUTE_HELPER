import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type LogLevel = "info" | "warn" | "error";
type LogCategory = "info" | "audio" | "ai" | "ipc";

export type DebugLogEntry = {
  id: string;
  ts: number;
  level: LogLevel;
  category: LogCategory;
  message: string;
  stack?: string;
  source?: string;
};

export type DebugLogFilter =
  | "all"
  | "errors"
  | "warnings"
  | "info"
  | "audio"
  | "ai";

const MAX_LOGS = 500;
const NEAR_BOTTOM_PX = 24;

const isEntry = (value: unknown): value is DebugLogEntry => {
  if (!value || typeof value !== "object") return false;
  const entry = value as DebugLogEntry;
  return (
    typeof entry.id === "string" &&
    typeof entry.ts === "number" &&
    typeof entry.level === "string" &&
    typeof entry.category === "string" &&
    typeof entry.message === "string"
  );
};

export function useDebugConsole() {
  const [logs, setLogs] = useState<DebugLogEntry[]>([]);
  const [filter, setFilter] = useState<DebugLogFilter>("all");
  const [pauseAutoScroll, setPauseAutoScroll] = useState(false);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const appendLogs = useCallback((entries: DebugLogEntry[]) => {
    setLogs((prev) => {
      const next = [...prev, ...entries];
      if (next.length <= MAX_LOGS) return next;
      return next.slice(-MAX_LOGS);
    });
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadHistory = async () => {
      if (!window.ipcRenderer?.invoke) return;
      try {
        const history = await window.ipcRenderer.invoke("debug-log-history");
        if (!isMounted || !Array.isArray(history)) return;
        const sanitized = history.filter(isEntry);
        appendLogs(sanitized);
      } catch {
        // Ignore history load failures.
      }
    };

    loadHistory();

    if (!window.ipcRenderer?.on) return () => {};

    const handleLog = (_event: unknown, entry: DebugLogEntry) => {
      if (isEntry(entry)) appendLogs([entry]);
    };
    const handleLogBatch = (_event: unknown, entries: DebugLogEntry[]) => {
      if (!Array.isArray(entries)) return;
      const sanitized = entries.filter(isEntry);
      if (sanitized.length > 0) appendLogs(sanitized);
    };
    const handleClear = () => setLogs([]);

    window.ipcRenderer.on("debug-log", handleLog);
    window.ipcRenderer.on("debug-log-batch", handleLogBatch);
    window.ipcRenderer.on("debug-log-clear", handleClear);

    return () => {
      isMounted = false;
      window.ipcRenderer.off("debug-log", handleLog);
      window.ipcRenderer.off("debug-log-batch", handleLogBatch);
      window.ipcRenderer.off("debug-log-clear", handleClear);
    };
  }, [appendLogs]);

  const filteredLogs = useMemo(() => {
    switch (filter) {
      case "errors":
        return logs.filter((entry) => entry.level === "error");
      case "warnings":
        return logs.filter((entry) => entry.level === "warn");
      case "info":
        return logs.filter((entry) => entry.level === "info");
      case "audio":
        return logs.filter((entry) => entry.category === "audio");
      case "ai":
        return logs.filter((entry) => entry.category === "ai");
      default:
        return logs;
    }
  }, [filter, logs]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    setIsNearBottom(nearBottom);
  }, []);

  useEffect(() => {
    if (pauseAutoScroll || !isNearBottom) return;
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredLogs, pauseAutoScroll, isNearBottom]);

  const clearLogs = useCallback(() => {
    setLogs([]);
    if (window.ipcRenderer?.send) {
      window.ipcRenderer.send("debug-log-clear");
    }
  }, []);

  return {
    logs: filteredLogs,
    filter,
    setFilter,
    pauseAutoScroll,
    setPauseAutoScroll,
    clearLogs,
    handleScroll,
    containerRef,
    isNearBottom,
    totalCount: logs.length,
  };
}
