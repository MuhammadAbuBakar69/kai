// KAI — real Electron launch + renderer isolation check. Original to KAI.
// Boots every renderer window with the real preload scripts and attacks the
// sandbox from inside the page. Run: xvfb-run -a node scripts/start.js scripts/kai-launch-check.js --no-sandbox
const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const assert = require("node:assert/strict");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "kai-launch-")));
setTimeout(() => { console.error("FAIL launch check timed out"); process.exit(2); }, 90000).unref();

const A = path.join(__dirname, "../app");
// [html, preload] pairs as the app creates them.
const windows = [
  ["bar.html", "preload.js"],
  ["setup.html", "setup-preload.js"],
  ["kai.html", "kai-preload.js"],
  ["island.html", "island-preload.js"],
  ["pulse.html", "pulse-preload.js"],
  ["menu.html", "menu-preload.js"],
  ["coach.html", "preload.js"],
  ["helper.html", "preload.js"],
  ["overlay.html", "preload.js"],
];

// Runs inside the renderer. Returns what an attacker script could reach.
const probe = `(() => {
  const r = {};
  r.require = typeof require;
  r.process = typeof process;
  r.Buffer = typeof Buffer;
  r.module = typeof module;
  r.electron = typeof window.electron;
  r.ipcRenderer = typeof window.ipcRenderer;
  r.title = document.title;
  r.bridge = Object.keys(window).filter((k) => ["sky","kai","kaiIsland","setup","pulse","menu","review"].includes(k) || /island|bridge/i.test(k));
  const blob = JSON.stringify(Object.fromEntries(Object.entries(window.sky || window.kai || {}).map(([k, v]) => [k, typeof v])));
  r.api = blob;
  try { r.fn = typeof Function("return process")().version; } catch (e) { r.fn = "blocked"; }
  r.text = document.body ? document.body.innerText : "";
  r.html = document.documentElement.outerHTML;
  return r;
})()`;

let failures = 0;
const ok = (c, m) => { if (c) console.log("  ok   " + m); else { failures++; console.log("  FAIL " + m); } };

// The real main process is not started, so answer the invoke() channels the
// renderers call at start-up with inert values. Renderers only get a minimal,
// secret-free settings object, mirroring main.js settings().
const minimal = { version: "0", locale: "en", language: "en", languages: [], provider: "google", configured: false, credentials: { google: { saved: false, env: null } }, models: {}, permissions: {}, platform: process.platform, shortcut: "Control+Space", shortcutKeys: [] };
for (const ch of ["settings", "set", "connect", "account", "connector", "onDevice", "permissions", "inspectServer", "getKey", "startAtLogin", "setup", "voice", "models", "testAccess", "shortcut", "checkUpdates", "openLink", "openSetup"])
  ipcMain.handle(ch, () => minimal);

app.whenReady().then(async () => {
  for (const [html, preload] of windows) {
    const file = path.join(A, html);
    if (!fs.existsSync(file)) { console.log("skip " + html + " (not present)"); continue; }
    const preloadPath = path.join(A, preload);
    console.log(html);
    const win = new BrowserWindow({
      show: false, width: 600, height: 500,
      webPreferences: {
        preload: fs.existsSync(preloadPath) ? preloadPath : undefined,
        sandbox: true, contextIsolation: true, nodeIntegration: false,
      },
    });
    const errors = [];
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.on("console-message", (...args) => {
      const d = args[0] && args[0].message !== undefined ? args[0] : { level: args[1], message: args[2] };
      const level = typeof d.level === "number" ? d.level : ({ error: 3, warning: 2 }[d.level] ?? 0);
      if (level >= 3) errors.push(String(d.message));
    });
    try {
      const loaded = new Promise((res, rej) => {
        win.webContents.once("did-finish-load", res);
        win.webContents.once("did-fail-load", (_e, code, desc) => rej(new Error(desc + " (" + code + ")")));
      });
      win.loadFile(file);
      await loaded;
      await new Promise((r) => setTimeout(r, 600));
      const r = await win.webContents.executeJavaScript(probe);
      ok(r.require === "undefined", "no require() in renderer");
      ok(r.process === "undefined", "no process in renderer");
      ok(r.Buffer === "undefined", "no Buffer in renderer");
      ok(r.module === "undefined", "no module in renderer");
      ok(r.electron === "undefined" && r.ipcRenderer === "undefined", "ipcRenderer not exposed");
      ok(r.fn === "blocked" || r.fn === undefined, "Function('return process') yields no Node process");
      ok(!/jiwa|opensky/i.test(r.html), "no Jiwa/Opensky branding in rendered DOM");
      ok(!/AIza[0-9A-Za-z_\-]{20,}|sk-[A-Za-z0-9]{20,}/.test(r.html), "no API key in rendered DOM");
      const bad = errors.filter((e) => !/Autofill|DevTools|favicon|Note that .script-src. was not explicitly set/i.test(e));
      ok(bad.length === 0, "no renderer errors" + (bad.length ? ": " + bad[0].slice(0, 120) : ""));
    } catch (e) {
      ok(false, "loads: " + e.message);
    }
    win.destroy();
  }
  console.log(failures ? "\nFAILED: " + failures : "\nPASSED");
  app.exit(failures ? 1 : 0);
});
