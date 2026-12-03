import type { WebPreferences } from "electron";

// ウィンドウを足したときに付け忘れないよう、ウィンドウの設定を 1 か所で作る。nodeIntegrationInSubFrames は枠でも preload を読む設定で、付けないと preload/no-webrtc.ts が教材の枠で動かず、警告も出ない
export function isolatedWebPreferences(preload: string): WebPreferences {
  return {
    preload,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    nodeIntegrationInSubFrames: true,
  };
}
