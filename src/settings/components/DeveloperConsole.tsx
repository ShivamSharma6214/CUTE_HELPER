import { useMemo } from "react";
import {
  useDebugConsole,
  type DebugLogEntry,
  type DebugLogFilter,
} from "../hooks/useDebugConsole";

const FILTER_OPTIONS: Array<{ value: DebugLogFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "errors", label: "Errors" },
  { value: "warnings", label: "Warnings" },
  { value: "info", label: "Info" },
  { value: "audio", label: "Audio" },
  { value: "ai", label: "AI" },
];

const formatTime = (ts: number) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts));

const formatCopy = (entry: DebugLogEntry) => {
  const time = formatTime(entry.ts);
  const meta = `[${time}] [${entry.level.toUpperCase()}] [${
    entry.category
  }${entry.source ? `:${entry.source}` : ""}]`;
  const stack = entry.stack ? `\n${entry.stack}` : "";
  return `${meta} ${entry.message}${stack}`;
};

type DeveloperConsoleProps = {
  showHeader?: boolean;
  className?: string;
};

export function DeveloperConsole({
  showHeader = true,
  className,
}: DeveloperConsoleProps) {
  const {
    logs,
    filter,
    setFilter,
    pauseAutoScroll,
    setPauseAutoScroll,
    clearLogs,
    handleScroll,
    containerRef,
    isNearBottom,
    totalCount,
  } = useDebugConsole();

  const statusText = useMemo(() => {
    if (pauseAutoScroll) return "Auto-scroll paused";
    if (isNearBottom) return "Auto-scroll on";
    return "Scroll to bottom to resume";
  }, [pauseAutoScroll, isNearBottom]);

  const handleCopy = () => {
    const text = logs.map(formatCopy).join("\n");
    if (!text.trim()) return;
    window.electronAPI.copyToClipboard(text);
  };

  const rootClassName = ["dev-console", className].filter(Boolean).join(" ");

  return (
    <div className={rootClassName}>
      <div className="dev-console__toolbar">
        {showHeader ? (
          <div className="dev-console__meta">
            <div className="dev-console__title">Developer Console</div>
            <div className="dev-console__subtitle">
              Live runtime diagnostics and event trace.
            </div>
          </div>
        ) : null}
        <div className="dev-console__controls">
          <label className="dev-console__filter">
            <span>Filter</span>
            <select
              className="dev-console__select"
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as DebugLogFilter)
              }
            >
              {FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className={`dev-console__button ${
              pauseAutoScroll ? "is-active" : ""
            }`}
            type="button"
            onClick={() => setPauseAutoScroll((prev) => !prev)}
          >
            {pauseAutoScroll ? "Resume" : "Pause"}
          </button>
          <button
            className="dev-console__button"
            type="button"
            onClick={clearLogs}
          >
            Clear
          </button>
          <button
            className="dev-console__button"
            type="button"
            onClick={handleCopy}
          >
            Copy
          </button>
        </div>
      </div>

      <div
        className="dev-console__panel"
        ref={containerRef}
        onScroll={handleScroll}
      >
        {logs.length === 0 ? (
          <div className="dev-console__empty">No logs yet.</div>
        ) : (
          logs.map((entry) => (
            <div
              key={entry.id}
              className={`dev-console__row dev-console__row--${entry.level}`}
            >
              <div className="dev-console__row-meta">
                <span className="dev-console__time">
                  {formatTime(entry.ts)}
                </span>
                <span className={`dev-console__badge ${entry.level}`}>
                  {entry.level}
                </span>
                <span className={`dev-console__badge ${entry.category}`}>
                  {entry.category}
                </span>
                {entry.source ? (
                  <span className="dev-console__source">{entry.source}</span>
                ) : null}
              </div>
              <div className="dev-console__message">{entry.message}</div>
              {entry.stack ? (
                <details className="dev-console__stack">
                  <summary>Stack trace</summary>
                  <pre>{entry.stack}</pre>
                </details>
              ) : null}
            </div>
          ))
        )}
      </div>

      <div className="dev-console__footer">
        <span>
          Showing {logs.length} of {totalCount} entries
        </span>
        <span>{statusText}</span>
      </div>
    </div>
  );
}
