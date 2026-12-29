// メインのウィンドウと設定画面の preload。準備画面・設定画面（file:）にはログイン・接続・フォルダの操作を、learning-app の画面（app://quri）には設定画面を開く口だけを公開する。ウィンドウの中の枠（枠でも preload を読む設定）には何も公開しない
import { contextBridge, ipcRenderer } from "electron";

if (process.isMainFrame && location.protocol === "file:") {
  const bridge: DesktopBridge = {
    status: () => ipcRenderer.invoke("setup:status"),
    quriLogin: () => ipcRenderer.invoke("setup:quri-login"),
    copyQuriLoginUrl: () => ipcRenderer.invoke("setup:quri-copy-url"),
    quriLogout: () => ipcRenderer.invoke("setup:quri-logout"),
    chatgptLogin: () => ipcRenderer.invoke("setup:chatgpt-login"),
    addFolder: () => ipcRenderer.invoke("setup:add-folder"),
    removeFolder: (path) => ipcRenderer.invoke("setup:remove-folder", path),
    copyChatgptLoginUrl: () => ipcRenderer.invoke("setup:chatgpt-copy-url"),
    connectApiKey: (apiKey) => ipcRenderer.invoke("setup:connect-api-key", apiKey),
    disconnectAi: () => ipcRenderer.invoke("setup:disconnect-ai"),
    deleteAiLeftover: () => ipcRenderer.invoke("setup:delete-ai-leftover"),
    displaySettings: () => ipcRenderer.invoke("setup:display", null),
    changeDisplay: (change) => ipcRenderer.invoke("setup:display", change),
    openApp: () => ipcRenderer.invoke("setup:open-app"),
    closeSettings: () => ipcRenderer.invoke("setup:close-settings"),
    onSettingsOpened: (callback) => {
      ipcRenderer.on("setup:settings-opened", () => callback());
    },
    onQuriCode: (callback) => {
      ipcRenderer.on("setup:quri-code", (_event, code: string, url: string) => callback(code, url));
    },
    onChatgptUrl: (callback) => {
      ipcRenderer.on("setup:chatgpt-url", (_event, url: string) => callback(url));
    },
  };
  contextBridge.exposeInMainWorld("desktop", bridge);
}

if (process.isMainFrame && location.protocol === "app:") {
  const bridge: LearningAppBridge = {
    openSettings: () => ipcRenderer.invoke("app:open-settings"),
    themeChanged: (theme) => ipcRenderer.invoke("app:theme-changed", theme),
    serveDisplaySettings: (handle) => {
      const answer = (_event: unknown, id: number, change: DisplayChange | null) => {
        handle(change).then(
          (settings) => ipcRenderer.send("display:result", id, { ok: true, settings }),
          (error: unknown) =>
            ipcRenderer.send("display:result", id, {
              ok: false,
              error: error instanceof Error ? error.message : String(error),
            }),
        );
      };
      ipcRenderer.on("display:request", answer);
      return () => void ipcRenderer.off("display:request", answer);
    },
  };
  contextBridge.exposeInMainWorld("quriDesktop", bridge);
}
