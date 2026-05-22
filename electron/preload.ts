import { ipcRenderer, contextBridge } from "electron";

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld("ipcRenderer", {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args;
    return ipcRenderer.on(channel, (event, ...args) =>
      listener(event, ...args),
    );
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, ...omit] = args;
    return ipcRenderer.off(channel, ...omit);
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args;
    return ipcRenderer.send(channel, ...omit);
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args;
    return ipcRenderer.invoke(channel, ...omit);
  },

  // You can expose other APTs you need here.
  // ...
});

contextBridge.exposeInMainWorld("electronAPI", {
  setIgnoreMouse(ignore: boolean) {
    return ipcRenderer.send("set-ignore-mouse", ignore);
  },
  moveWindow(delta: { deltaX: number; deltaY: number }) {
    return ipcRenderer.send("move-window", delta);
  },
  takeScreenshot() {
    return ipcRenderer.invoke("take-screenshot");
  },
  resizeWindow(options: { width: number; height: number; anchor: string }) {
    return ipcRenderer.invoke("resize-window", options);
  },
  copyToClipboard(text: string) {
    return ipcRenderer.send("copy-to-clipboard", text);
  },
  openSettings() {
    return ipcRenderer.invoke("open-settings");
  },
  getAppSettings() {
    return ipcRenderer.invoke("app-settings-get");
  },
  updateAppSettings(patch: {
    launchAtLogin?: boolean;
    startHidden?: boolean;
    trayQuickActions?: boolean;
    defaultWorkspace?: string;
  }) {
    return ipcRenderer.invoke("app-settings-update", patch);
  },
});
