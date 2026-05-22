import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  session,
  Tray,
} from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, "..");

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
export const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
export const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");
const isDev = Boolean(VITE_DEV_SERVER_URL);

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, "public")
  : RENDERER_DIST;

let win: BrowserWindow | null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
const WINDOW_WIDTH = 320;
const WINDOW_HEIGHT = 480;
const BUBBLE_SIZE = 70;
const BUBBLE_CONTAINER_HEIGHT = 120;
const BUBBLE_BOTTOM_OFFSET = 20;
const ORB_VISUAL_SCALE = 1.8;
const ORB_VISUAL_SIZE = BUBBLE_SIZE * ORB_VISUAL_SCALE;
const WINDOW_EDGE_MARGIN = 3;
const SETTINGS_WINDOW_WIDTH = 980;
const SETTINGS_WINDOW_HEIGHT = 720;
const APP_SETTINGS_FILE = "app-settings.json";

type DebugLogLevel = "info" | "warn" | "error";
type DebugLogCategory = "info" | "audio" | "ai" | "ipc";
type DebugLogEntry = {
  id: string;
  ts: number;
  level: DebugLogLevel;
  category: DebugLogCategory;
  message: string;
  stack?: string;
  source?: string;
};

type OverlayPosition = { x: number; y: number };

type AppSettings = {
  launchAtLogin: boolean;
  startHidden: boolean;
  trayQuickActions: boolean;
  defaultWorkspace: string;
  lastWindowPosition: OverlayPosition | null;
};

type AppSettingsPatch = Partial<
  Pick<
    AppSettings,
    "launchAtLogin" | "startHidden" | "trayQuickActions" | "defaultWorkspace"
  >
>;

const MAX_DEBUG_LOGS = 500;
let debugLogStore: DebugLogEntry[] = [];
let appSettings: AppSettings = {
  launchAtLogin: false,
  startHidden: false,
  trayQuickActions: true,
  defaultWorkspace: "",
  lastWindowPosition: null,
};
let positionSaveTimer: ReturnType<typeof setTimeout> | null = null;

const normalizeDebugLogEntry = (entry: unknown): DebugLogEntry | null => {
  if (!entry || typeof entry !== "object") return null;
  const raw = entry as Partial<DebugLogEntry>;
  if (typeof raw.message !== "string") return null;
  return {
    id:
      typeof raw.id === "string" && raw.id.length > 0
        ? raw.id
        : `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    ts: typeof raw.ts === "number" ? raw.ts : Date.now(),
    level: raw.level ?? "info",
    category: raw.category ?? "info",
    message: raw.message,
    stack: raw.stack,
    source: raw.source,
  };
};

const pushDebugLogs = (entries: DebugLogEntry[]) => {
  if (entries.length === 0) return;
  debugLogStore.push(...entries);
  if (debugLogStore.length > MAX_DEBUG_LOGS) {
    debugLogStore = debugLogStore.slice(-MAX_DEBUG_LOGS);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send("debug-log-batch", entries);
  }
};

const getPermissionStorePath = () =>
  path.join(app.getPath("userData"), "permissions.json");

const getAppSettingsPath = () => path.join(app.getPath("userData"), APP_SETTINGS_FILE);

const readPermissionStore = () => {
  try {
    const raw = readFileSync(getPermissionStorePath(), "utf8");
    return JSON.parse(raw) as { media?: boolean };
  } catch {
    return {} as { media?: boolean };
  }
};

const writePermissionStore = (store: { media?: boolean }) => {
  try {
    writeFileSync(getPermissionStorePath(), JSON.stringify(store), "utf8");
  } catch {
    // Ignore write errors to avoid breaking permission flow.
  }
};

const sanitizeOverlayPosition = (value: unknown): OverlayPosition | null => {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<OverlayPosition>;
  if (typeof raw.x !== "number" || typeof raw.y !== "number") return null;
  return { x: raw.x, y: raw.y };
};

const normalizeAppSettings = (raw: unknown): AppSettings => {
  if (!raw || typeof raw !== "object") return { ...appSettings };
  const obj = raw as Partial<AppSettings>;
  return {
    launchAtLogin:
      typeof obj.launchAtLogin === "boolean"
        ? obj.launchAtLogin
        : appSettings.launchAtLogin,
    startHidden:
      typeof obj.startHidden === "boolean"
        ? obj.startHidden
        : appSettings.startHidden,
    trayQuickActions:
      typeof obj.trayQuickActions === "boolean"
        ? obj.trayQuickActions
        : appSettings.trayQuickActions,
    defaultWorkspace:
      typeof obj.defaultWorkspace === "string"
        ? obj.defaultWorkspace
        : appSettings.defaultWorkspace,
    lastWindowPosition: sanitizeOverlayPosition(obj.lastWindowPosition),
  };
};

const readAppSettings = () => {
  try {
    const raw = readFileSync(getAppSettingsPath(), "utf8");
    const parsed = JSON.parse(raw);
    return normalizeAppSettings(parsed);
  } catch {
    return { ...appSettings };
  }
};

const writeAppSettings = (settings: AppSettings) => {
  try {
    writeFileSync(getAppSettingsPath(), JSON.stringify(settings), "utf8");
  } catch {
    // Ignore write failures to avoid interrupting app runtime.
  }
};

const scheduleSaveWindowPosition = (position: OverlayPosition) => {
  if (positionSaveTimer) clearTimeout(positionSaveTimer);
  positionSaveTimer = setTimeout(() => {
    positionSaveTimer = null;
    appSettings = { ...appSettings, lastWindowPosition: position };
    writeAppSettings(appSettings);
  }, 180);
};

const applyLaunchAtLoginSetting = (enabled: boolean) => {
  app.setLoginItemSettings({ openAtLogin: enabled });
};

const getOrbBoundsForWindow = (width: number, height: number) => {
  const bubbleCenterX = width / 2;
  const bubbleCenterY =
    height - BUBBLE_BOTTOM_OFFSET - BUBBLE_CONTAINER_HEIGHT / 2;
  const orbRadius = ORB_VISUAL_SIZE / 2;
  return {
    orbLeft: bubbleCenterX - orbRadius,
    orbRight: bubbleCenterX + orbRadius,
    orbTop: bubbleCenterY - orbRadius,
    orbBottom: bubbleCenterY + orbRadius,
    bubbleCenterY,
  };
};

const clampWindowPositionToDisplay = (
  x: number,
  y: number,
  width: number,
  height: number,
) => {
  const display = screen.getDisplayNearestPoint({
    x: Math.round(x + width / 2),
    y: Math.round(y + height / 2),
  });
  const area = display.workArea;
  const orb = getOrbBoundsForWindow(width, height);

  const minX = area.x + WINDOW_EDGE_MARGIN - orb.orbLeft;
  const maxX = area.x + area.width - WINDOW_EDGE_MARGIN - orb.orbRight;
  const minY = area.y + WINDOW_EDGE_MARGIN - orb.orbTop;
  const maxY = area.y + area.height - WINDOW_EDGE_MARGIN - orb.orbBottom;

  const clampAxis = (value: number, min: number, max: number) => {
    if (max < min) return min;
    return Math.min(Math.max(value, min), max);
  };

  return {
    x: Math.round(clampAxis(x, minX, maxX)),
    y: Math.round(clampAxis(y, minY, maxY)),
  };
};

const getDefaultOverlayPosition = (width: number, height: number) => {
  const primary = screen.getPrimaryDisplay();
  const area = primary.workArea;
  const orb = getOrbBoundsForWindow(width, height);
  const x = area.x + area.width - WINDOW_EDGE_MARGIN - orb.orbRight;
  const centerY = area.y + Math.round(area.height / 2);
  const y = centerY - orb.bubbleCenterY;
  return clampWindowPositionToDisplay(x, y, width, height);
};

const resolveOverlayStartPosition = (width: number, height: number) => {
  const saved = appSettings.lastWindowPosition;
  if (!saved) return getDefaultOverlayPosition(width, height);
  return clampWindowPositionToDisplay(saved.x, saved.y, width, height);
};

const sanitizeAppSettingsPatch = (patch: unknown): AppSettingsPatch => {
  if (!patch || typeof patch !== "object") return {};
  const raw = patch as Record<string, unknown>;
  const next: AppSettingsPatch = {};
  if (typeof raw.launchAtLogin === "boolean") {
    next.launchAtLogin = raw.launchAtLogin;
  }
  if (typeof raw.startHidden === "boolean") {
    next.startHidden = raw.startHidden;
  }
  if (typeof raw.trayQuickActions === "boolean") {
    next.trayQuickActions = raw.trayQuickActions;
  }
  if (typeof raw.defaultWorkspace === "string") {
    next.defaultWorkspace = raw.defaultWorkspace;
  }
  return next;
};

const toggleOverlayVisibility = () => {
  if (!win || win.isDestroyed()) return;
  if (win.isVisible()) {
    win.hide();
  } else {
    win.show();
  }
};

const updateTrayMenu = () => {
  if (!tray) return;
  const template: Electron.MenuItemConstructorOptions[] = [];
  if (appSettings.trayQuickActions) {
    template.push(
      {
        label: "Show / Hide",
        click: () => toggleOverlayVisibility(),
      },
      {
        label: "Settings",
        click: () => createSettingsWindow(),
      },
      { type: "separator" },
    );
  }
  template.push({
    label: "Quit",
    click: () => app.quit(),
  });
  tray.setContextMenu(Menu.buildFromTemplate(template));
};

ipcMain.on("set-ignore-mouse", (_event, value: boolean) => {
  if (!win || win.isDestroyed()) {
    return;
  }

  win.setIgnoreMouseEvents(value, { forward: true });
});

ipcMain.on(
  "move-window",
  (_event, delta: { deltaX: number; deltaY: number }) => {
    if (!win || win.isDestroyed()) {
      return;
    }

    const bounds = win.getBounds();
    const next = clampWindowPositionToDisplay(
      bounds.x + delta.deltaX,
      bounds.y + delta.deltaY,
      bounds.width,
      bounds.height,
    );
    win.setPosition(next.x, next.y);
  },
);

ipcMain.on("copy-to-clipboard", (_event, text: string) => {
  clipboard.writeText(text);
});

ipcMain.on("debug-log", (_event, entry: DebugLogEntry) => {
  const normalized = normalizeDebugLogEntry(entry);
  if (!normalized) return;
  pushDebugLogs([normalized]);
});

ipcMain.on("debug-log-batch", (_event, entries: unknown) => {
  if (!Array.isArray(entries)) return;
  const normalized = entries
    .map((entry) => normalizeDebugLogEntry(entry))
    .filter((entry): entry is DebugLogEntry => Boolean(entry));
  pushDebugLogs(normalized);
});

ipcMain.handle("debug-log-history", () => debugLogStore);

ipcMain.on("debug-log-clear", () => {
  debugLogStore = [];
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send("debug-log-clear");
  }
});

ipcMain.handle("take-screenshot", async () => {
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: 1280, height: 720 },
  });

  return sources[0]?.thumbnail.toDataURL() ?? "";
});

ipcMain.handle(
  "resize-window",
  (
    _event,
    args: {
      width: number;
      height: number;
      anchor: "right" | "left" | "center";
    },
  ) => {
    if (!win || win.isDestroyed()) {
      return { x: 0, y: 0 };
    }

    const [currentX, currentY] = win.getPosition();
    const [currentWidth] = win.getSize();

    let nextX = currentX;

    if (args.anchor === "right") {
      nextX = currentX + currentWidth - args.width;
    } else if (args.anchor === "center") {
      nextX = currentX + Math.round((currentWidth - args.width) / 2);
    }

    win.setBounds({
      x: nextX,
      y: currentY,
      width: args.width,
      height: args.height,
    });

    return { x: nextX, y: currentY };
  },
);

ipcMain.handle("open-settings", () => {
  createSettingsWindow();
  return true;
});

ipcMain.handle("app-settings-get", () => appSettings);

ipcMain.handle("app-settings-update", (_event, patch: unknown) => {
  const updates = sanitizeAppSettingsPatch(patch);
  if (Object.keys(updates).length === 0) return appSettings;

  const nextSettings: AppSettings = {
    ...appSettings,
    ...updates,
  };
  appSettings = nextSettings;
  writeAppSettings(appSettings);

  if (typeof updates.launchAtLogin === "boolean") {
    applyLaunchAtLoginSetting(updates.launchAtLogin);
  }
  if (typeof updates.trayQuickActions === "boolean") {
    updateTrayMenu();
  }

  return appSettings;
});

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: SETTINGS_WINDOW_WIDTH,
    height: SETTINGS_WINDOW_HEIGHT,
    minWidth: 860,
    minHeight: 600,
    show: false,
    resizable: true,
    autoHideMenuBar: true,
    backgroundColor: "#0b0c12",
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
    },
  });

  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });

  if (isDev && VITE_DEV_SERVER_URL) {
    settingsWindow.loadURL(`${VITE_DEV_SERVER_URL}/settings.html`);
  } else {
    settingsWindow.loadFile(path.join(RENDERER_DIST, "settings.html"));
  }

  settingsWindow.once("ready-to-show", () => {
    settingsWindow?.show();
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    show: false,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
    },
  });

  const trayIcon = nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACFElEQVR4nNWXO28aQRSFv+tiC/8FOiKXroPkuKeicElFIiXxAxQJS5ZsIStFpHQQhy0SIqVM6YIqPbEUakordPwFii04KXYWsyxRgmFHykirkWYf35l778yegf+9hTfRRu/bOg9/+hAVBRUZh4J9QUHG7gymMiaCkWAgo39eD8ZbE/C5Ex3IaAqOZCDcZTBz/eKY628F7Yuz4O7RAnqdCEFXRj318b/D52MzIxQ0rk6D9QT0OlFR8E3G0w3gydhQUG2dZNOyUoCDf5extwV40t8LytfHaREZAS7sP7c08+V7Qxmlt68f0rGzLMDlPA847rvdP0bAVfuPnOCLzzx79ypeHakIuKWWNxxBMxMBt8n88gBPxp68fxmM5xFwO5wvODIqqRS47dUXHMFhWkC8t/uCI9hfFlDwCEdGYV6E4U2EDHmEJxO1HYD6mwD3S/UJn7ZfBKkinHiEI5gs18DIIxzBaFnAwCMcGYO0AKPvEY6gnxJwXg/Gim2UD/jtx+exL0j/jKDtAY6MdsJMCbg4C+6ch8sTHnZrD0Z1lSFpKPZwecCHgsYiLyPg6jRAUFXs4bYJvxdUw1raHWcEALROgrGgrNjDbWvm5bCWdcUrBQBcHwdjGSVBuGnOBaVVcPjHk1GrFx0ImjKO1llqMtqLBfdoAUm7/BIVZVSEOxsahRnsypgKdzY0BoJ+ss5zb82vm52OfwO1hybXyNXMAwAAAABJRU5ErkJggg==",
  );
  const trayInstance = tray ?? new Tray(trayIcon);
  if (tray) {
    trayInstance.setImage(trayIcon);
    trayInstance.removeAllListeners("click");
  }
  tray = trayInstance;
  tray.setToolTip("CUTE HELPER");
  updateTrayMenu();
  tray.on("click", () => {
    toggleOverlayVisibility();
  });

  const [width, height] = win.getSize();
  const startPosition = resolveOverlayStartPosition(width, height);
  win.setPosition(startPosition.x, startPosition.y);
  win.on("moved", () => {
    if (!win || win.isDestroyed()) return;
    const [x, y] = win.getPosition();
    scheduleSaveWindowPosition({ x, y });
  });
  win.once("ready-to-show", () => {
    if (!appSettings.startHidden) {
      win?.show();
    }
  });

  win.setIgnoreMouseEvents(true, { forward: true });

  // Test active push message to Renderer-process.
  win.webContents.on("did-finish-load", () => {
    win?.webContents.send("main-process-message", new Date().toLocaleString());
  });

  if (isDev && VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
    if (process.env.CUTE_HELPER_OPEN_DEVTOOLS === "1") {
      win.webContents.openDevTools({ mode: "detach" });
    }
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, "index.html"));
  }
}

app.on("window-all-closed", () => {
  if (win && !win.isDestroyed()) {
    win.hide();
  }
});

app.on("activate", () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");

app.whenReady().then(() => {
  appSettings = readAppSettings();
  applyLaunchAtLoginSetting(appSettings.launchAtLogin);

  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback) => {
      if (permission !== "media") {
        callback(false);
        return;
      }

      const store = readPermissionStore();
      if (typeof store.media === "boolean") {
        callback(store.media);
        return;
      }

      callback(true);
      store.media = true;
      writePermissionStore(store);
    },
  );
  createWindow();
});
