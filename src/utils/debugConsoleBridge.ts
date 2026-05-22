type LogLevel = "info" | "warn" | "error";
type LogCategory = "info" | "audio" | "ai" | "ipc";

type DebugLogEntry = {
  id: string;
  ts: number;
  level: LogLevel;
  category: LogCategory;
  message: string;
  stack?: string;
  source?: string;
};

type ConsoleMethod = "log" | "info" | "warn" | "error" | "debug";

type DebugConsoleWindow = Window & {
  __cuteHelperDebugConsoleBridge?: boolean;
};

const LOG_FLUSH_INTERVAL_MS = 120;

const LEVEL_MAP: Record<ConsoleMethod, LogLevel> = {
  log: "info",
  info: "info",
  warn: "warn",
  error: "error",
  debug: "info",
};

const AUDIO_KEYWORDS = [
  "audio",
  "mic",
  "microphone",
  "record",
  "vad",
  "speech",
  "transcription",
  "whisper",
];
const AI_KEYWORDS = [
  "model",
  "groq",
  "llama",
  "chat",
  "completion",
  "assistant",
  "response",
];
const IPC_KEYWORDS = [
  "ipc",
  "electron",
  "window",
  "preload",
  "clipboard",
  "screenshot",
  "tray",
];

const getConsoleArgs = (args: unknown[]) => {
  let stack: string | undefined;
  const parts = args.map((arg) => {
    if (arg instanceof Error) {
      if (!stack && arg.stack) {
        stack = arg.stack;
      }
      return `${arg.name}: ${arg.message}`;
    }
    if (typeof arg === "string") return arg;
    if (typeof arg === "number" || typeof arg === "boolean") return String(arg);
    if (arg === null) return "null";
    if (arg === undefined) return "undefined";
    try {
      const seen = new WeakSet<object>();
      const json = JSON.stringify(
        arg,
        (_key, value) => {
          if (typeof value === "object" && value !== null) {
            if (seen.has(value)) return "[Circular]";
            seen.add(value);
          }
          return value;
        },
        2,
      );
      return json ?? String(arg);
    } catch {
      return String(arg);
    }
  });
  return { message: parts.join(" "), stack };
};

const detectCategory = (message: string): LogCategory => {
  const lower = message.toLowerCase();
  if (AUDIO_KEYWORDS.some((key) => lower.includes(key))) return "audio";
  if (AI_KEYWORDS.some((key) => lower.includes(key))) return "ai";
  if (IPC_KEYWORDS.some((key) => lower.includes(key))) return "ipc";
  return "info";
};

export function initDebugConsoleBridge(source: string) {
  if (typeof window === "undefined") return;
  const debugWindow = window as DebugConsoleWindow;
  if (debugWindow.__cuteHelperDebugConsoleBridge) return;
  if (!window.ipcRenderer?.send) return;

  debugWindow.__cuteHelperDebugConsoleBridge = true;

  const original = {
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
    debug: (console.debug ?? console.log).bind(console),
  };

  let queuedEntries: DebugLogEntry[] = [];
  let flushTimer: ReturnType<typeof setTimeout> | null = null;

  const flushQueuedEntries = () => {
    flushTimer = null;
    if (queuedEntries.length === 0) return;
    const batch = queuedEntries;
    queuedEntries = [];
    try {
      window.ipcRenderer.send("debug-log-batch", batch);
    } catch {
      batch.forEach((entry) => {
        window.ipcRenderer.send("debug-log", entry);
      });
    }
  };

  const scheduleFlush = () => {
    if (flushTimer) return;
    flushTimer = setTimeout(flushQueuedEntries, LOG_FLUSH_INTERVAL_MS);
  };

  const forward = (
    method: ConsoleMethod,
    args: unknown[],
    overrideStack?: string,
  ) => {
    try {
      const { message, stack } = getConsoleArgs(args);
      const entry: DebugLogEntry = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        ts: Date.now(),
        level: LEVEL_MAP[method],
        category: detectCategory(message),
        message,
        stack: overrideStack ?? stack,
        source,
      };
      queuedEntries.push(entry);
      if (method === "error" || method === "warn") {
        flushQueuedEntries();
      } else {
        scheduleFlush();
      }
    } catch {
      // Ignore debug bridge errors.
    }
  };

  console.log = (...args) => {
    original.log(...args);
    forward("log", args);
  };
  console.info = (...args) => {
    original.info(...args);
    forward("info", args);
  };
  console.warn = (...args) => {
    original.warn(...args);
    forward("warn", args);
  };
  console.error = (...args) => {
    original.error(...args);
    forward("error", args);
  };
  console.debug = (...args) => {
    original.debug(...args);
    forward("debug", args);
  };

  window.addEventListener("error", (event) => {
    const message = event.message || "Window error";
    const stack = event.error instanceof Error ? event.error.stack : undefined;
    forward("error", [message], stack);
  });

  window.addEventListener("unhandledrejection", (event) => {
    forward("error", ["Unhandled promise rejection", event.reason]);
  });

  window.addEventListener("beforeunload", flushQueuedEntries);
}
