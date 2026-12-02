// 検査の窓にだけ読み込む。原稿はスクリプトに埋め込まず IPC で渡し、learning-app が登録した checkSlides に測らせる
import { contextBridge, ipcRenderer } from "electron";

type CheckSlides = (markdown: string) => Promise<unknown>;

if (location.search === "?slide-check") {
  const host: SlideCheckHost = {
    register: (check: CheckSlides) => {
      ipcRenderer.on("slide-check:request", (_event, id: number, markdown: string) => {
        check(markdown).then(
          (report) => ipcRenderer.send("slide-check:result", id, { ok: true, report }),
          (error: unknown) =>
            ipcRenderer.send("slide-check:result", id, { ok: false, error: String(error) }),
        );
      });
      ipcRenderer.send("slide-check:ready");
    },
  };
  contextBridge.exposeInMainWorld("quriSlideCheckHost", host);
}
