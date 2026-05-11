import { ipcMain, clipboard, desktopCapturer, app, BrowserWindow, session, screen } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const __dirname$1 = path.dirname(fileURLToPath(import.meta.url));
process.env.APP_ROOT = path.join(__dirname$1, "..");
const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");
const isDev = Boolean(VITE_DEV_SERVER_URL);
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, "public") : RENDERER_DIST;
let win;
const WINDOW_WIDTH = 320;
const WINDOW_HEIGHT = 480;
const BUBBLE_SIZE = 70;
const BUBBLE_CONTAINER_HEIGHT = 120;
const BUBBLE_BOTTOM_OFFSET = 20;
const getPermissionStorePath = () => path.join(app.getPath("userData"), "permissions.json");
const readPermissionStore = () => {
  try {
    const raw = readFileSync(getPermissionStorePath(), "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
};
const writePermissionStore = (store) => {
  try {
    writeFileSync(getPermissionStorePath(), JSON.stringify(store), "utf8");
  } catch {
  }
};
ipcMain.on("set-ignore-mouse", (_event, value) => {
  if (!win || win.isDestroyed()) {
    return;
  }
  win.setIgnoreMouseEvents(value, { forward: true });
});
ipcMain.on(
  "move-window",
  (_event, delta) => {
    if (!win || win.isDestroyed()) {
      return;
    }
    const bounds = win.getBounds();
    const display = screen.getDisplayMatching(bounds);
    const { bounds: displayBounds } = display;
    const bubbleCenterX = bounds.width / 2;
    const bubbleCenterY = bounds.height - BUBBLE_BOTTOM_OFFSET - BUBBLE_CONTAINER_HEIGHT / 2;
    const bubbleLeft = bubbleCenterX - BUBBLE_SIZE / 2;
    const bubbleRight = bubbleCenterX + BUBBLE_SIZE / 2;
    const bubbleTop = bubbleCenterY - BUBBLE_SIZE / 2;
    const bubbleBottom = bubbleCenterY + BUBBLE_SIZE / 2;
    const minX = displayBounds.x - bubbleLeft;
    const maxX = displayBounds.x + displayBounds.width - bubbleRight;
    const minY = displayBounds.y - bubbleTop;
    const maxY = displayBounds.y + displayBounds.height - bubbleBottom;
    const nextX = Math.min(Math.max(bounds.x + delta.deltaX, minX), maxX);
    const nextY = Math.min(Math.max(bounds.y + delta.deltaY, minY), maxY);
    win.setPosition(nextX, nextY);
  }
);
ipcMain.on("copy-to-clipboard", (_event, text) => {
  clipboard.writeText(text);
});
ipcMain.handle("take-screenshot", async () => {
  var _a;
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: 1280, height: 720 }
  });
  return ((_a = sources[0]) == null ? void 0 : _a.thumbnail.toDataURL()) ?? "";
});
ipcMain.handle(
  "resize-window",
  (_event, args) => {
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
      height: args.height
    });
    return { x: nextX, y: currentY };
  }
);
function createWindow() {
  win = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    resizable: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname$1, "preload.mjs")
    }
  });
  const { bounds: displayBounds } = screen.getPrimaryDisplay();
  const [width, height] = win.getSize();
  const startX = Math.max(0, displayBounds.x + displayBounds.width - width);
  const startY = Math.max(
    0,
    displayBounds.y + Math.round((displayBounds.height - height) / 2)
  );
  win.setPosition(startX, startY);
  win.setIgnoreMouseEvents(true, { forward: true });
  win.webContents.on("did-finish-load", () => {
    win == null ? void 0 : win.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  });
  if (isDev && VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(path.join(RENDERER_DIST, "index.html"));
  }
}
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
    win = null;
  }
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
app.whenReady().then(() => {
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
    }
  );
});
app.whenReady().then(createWindow);
export {
  MAIN_DIST,
  RENDERER_DIST,
  VITE_DEV_SERVER_URL
};
