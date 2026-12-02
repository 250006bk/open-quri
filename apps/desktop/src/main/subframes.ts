import type { WebContents } from "electron";

// HTML の教材の枠（about:srcdoc）を外へ移らせない。CSP は移動を止めないので、移れると教材が学習者の入力を URL に載せて外へ送れる
export function keepSubframesInPlace(contents: WebContents): void {
  contents.on("will-frame-navigate", (details) => {
    if (details.isMainFrame) return;
    if (details.url !== "about:srcdoc" && details.url !== "about:blank") details.preventDefault();
  });
}
