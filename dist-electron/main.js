import { ipcMain as u, desktopCapturer as O, app as c, BrowserWindow as m, session as I, screen as p } from "electron";
import { readFileSync as v, writeFileSync as M } from "node:fs";
import { fileURLToPath as L } from "node:url";
import r from "node:path";
const w = r.dirname(L(import.meta.url));
process.env.APP_ROOT = r.join(w, "..");
const h = process.env.VITE_DEV_SERVER_URL, F = r.join(process.env.APP_ROOT, "dist-electron"), f = r.join(process.env.APP_ROOT, "dist"), C = !!h;
process.env.VITE_PUBLIC = h ? r.join(process.env.APP_ROOT, "public") : f;
let e;
const j = 320, U = 480, d = 70, W = 120, N = 20, b = () => r.join(c.getPath("userData"), "permissions.json"), X = () => {
  try {
    const o = v(b(), "utf8");
    return JSON.parse(o);
  } catch {
    return {};
  }
}, A = (o) => {
  try {
    M(b(), JSON.stringify(o), "utf8");
  } catch {
  }
};
u.on("set-ignore-mouse", (o, t) => {
  !e || e.isDestroyed() || e.setIgnoreMouseEvents(t, { forward: !0 });
});
u.on(
  "move-window",
  (o, t) => {
    if (!e || e.isDestroyed())
      return;
    const n = e.getBounds(), s = p.getDisplayMatching(n), { bounds: i } = s, a = n.width / 2, l = n.height - N - W / 2, _ = a - d / 2, g = a + d / 2, E = l - d / 2, P = l + d / 2, R = i.x - _, T = i.x + i.width - g, S = i.y - E, x = i.y + i.height - P, B = Math.min(Math.max(n.x + t.deltaX, R), T), D = Math.min(Math.max(n.y + t.deltaY, S), x);
    e.setPosition(B, D);
  }
);
u.handle("take-screenshot", async () => {
  var t;
  return ((t = (await O.getSources({
    types: ["screen"],
    thumbnailSize: { width: 1280, height: 720 }
  }))[0]) == null ? void 0 : t.thumbnail.toDataURL()) ?? "";
});
u.handle(
  "resize-window",
  (o, t) => {
    if (!e || e.isDestroyed())
      return { x: 0, y: 0 };
    const [n, s] = e.getPosition(), [i] = e.getSize();
    let a = n;
    return t.anchor === "right" ? a = n + i - t.width : t.anchor === "center" && (a = n + Math.round((i - t.width) / 2)), e.setBounds({ x: a, y: s, width: t.width, height: t.height }), { x: a, y: s };
  }
);
function y() {
  e = new m({
    width: j,
    height: U,
    transparent: !0,
    frame: !1,
    alwaysOnTop: !0,
    skipTaskbar: !1,
    resizable: !1,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: r.join(w, "preload.mjs")
    }
  });
  const { bounds: o } = p.getPrimaryDisplay(), [t, n] = e.getSize(), s = Math.max(0, o.x + o.width - t), i = Math.max(
    0,
    o.y + Math.round((o.height - n) / 2)
  );
  e.setPosition(s, i), e.setIgnoreMouseEvents(!0, { forward: !0 }), e.webContents.on("did-finish-load", () => {
    e == null || e.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), C && h ? (e.loadURL(h), e.webContents.openDevTools({ mode: "detach" })) : e.loadFile(r.join(f, "index.html"));
}
c.on("window-all-closed", () => {
  process.platform !== "darwin" && (c.quit(), e = null);
});
c.on("activate", () => {
  m.getAllWindows().length === 0 && y();
});
c.whenReady().then(() => {
  I.defaultSession.setPermissionRequestHandler(
    (o, t, n) => {
      if (t !== "media") {
        n(!1);
        return;
      }
      const s = X();
      if (typeof s.media == "boolean") {
        n(s.media);
        return;
      }
      n(!0), s.media = !0, A(s);
    }
  );
});
c.whenReady().then(y);
export {
  F as MAIN_DIST,
  f as RENDERER_DIST,
  h as VITE_DEV_SERVER_URL
};
