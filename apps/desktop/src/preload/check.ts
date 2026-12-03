// 検査用のウィンドウのメインの枠にだけ公開する（ウィンドウの中の枠でも preload を読む設定のため）。原稿はスクリプトに埋め込まず IPC で渡し、learning-app が登録した検査に測らせる
import { contextBridge, ipcRenderer } from "electron";

// sandbox の preload は main のモジュールを読めないので、名前をここにも並べる（型で漏れを防ぐ）
const CHECK_NAMES: Record<CheckName, true> = { "slide-check": true, "html-check": true };

// main/checker.ts が /?<名前> で開く。名前から IPC のチャンネルが決まる
const name = location.search.slice(1);

if (process.isMainFrame && Object.hasOwn(CHECK_NAMES, name)) {
  const host: CheckHost = {
    register: (check) => {
      ipcRenderer.on(`${name}:request`, (_event, id: number, source: string) => {
        check(source).then(
          (report) => ipcRenderer.send(`${name}:result`, id, { ok: true, report }),
          (error: unknown) =>
            ipcRenderer.send(`${name}:result`, id, { ok: false, error: String(error) }),
        );
      });
      ipcRenderer.send(`${name}:ready`);
    },
  };
  contextBridge.exposeInMainWorld("quriCheckHost", host);
}
