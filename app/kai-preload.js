const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("pilot", {
  level: (fn) => ipcRenderer.on("kai:level", (_, level) => fn(level)),
  transcript: (fn) => ipcRenderer.on("kai:transcript", (_, text) => fn(text)),
  send: (op, data) => ipcRenderer.invoke("kai:action", op, data),
  watch: (fn) => ipcRenderer.on("kai:event", (_, data) => fn(data)),
});
