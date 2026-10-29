// 準備画面に公開する操作。learning-app の画面（app://quri）には何も公開しない
import { contextBridge, ipcRenderer } from "electron";

if (location.protocol === "file:") {
  const bridge: DesktopBridge = {
    status: () => ipcRenderer.invoke("setup:status"),
    quriLogin: () => ipcRenderer.invoke("setup:quri-login"),
    chatgptLogin: () => ipcRenderer.invoke("setup:chatgpt-login"),
    openApp: () => ipcRenderer.invoke("setup:open-app"),
    onQuriCode: (callback) => {
      ipcRenderer.on("setup:quri-code", (_event, code: string) => callback(code));
    },
  };
  contextBridge.exposeInMainWorld("desktop", bridge);
}
