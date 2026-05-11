"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("ipcRenderer", {
  on(...args) {
    const [channel, listener] = args;
    return electron.ipcRenderer.on(
      channel,
      (event, ...args2) => listener(event, ...args2)
    );
  },
  off(...args) {
    const [channel, ...omit] = args;
    return electron.ipcRenderer.off(channel, ...omit);
  },
  send(...args) {
    const [channel, ...omit] = args;
    return electron.ipcRenderer.send(channel, ...omit);
  },
  invoke(...args) {
    const [channel, ...omit] = args;
    return electron.ipcRenderer.invoke(channel, ...omit);
  }
  // You can expose other APTs you need here.
  // ...
});
electron.contextBridge.exposeInMainWorld("electronAPI", {
  setIgnoreMouse(ignore) {
    return electron.ipcRenderer.send("set-ignore-mouse", ignore);
  },
  moveWindow(delta) {
    return electron.ipcRenderer.send("move-window", delta);
  },
  takeScreenshot() {
    return electron.ipcRenderer.invoke("take-screenshot");
  },
  resizeWindow(options) {
    return electron.ipcRenderer.invoke("resize-window", options);
  },
  copyToClipboard(text) {
    return electron.ipcRenderer.send("copy-to-clipboard", text);
  }
});
