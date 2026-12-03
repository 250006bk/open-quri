// 枠の中で動かす攻め手と、枠から届いた結果の集め方
import { pathToFileURL } from "node:url";
import type { ElectronApplication, Page } from "playwright-core";
// 教材の枠の文書（CSP と先頭のスクリプト）は、learning-app が教材を描くときと同じ関数で組み立てる
import { buildFrameDocument } from "../../../learning-app/src/features/html-artifacts/frame-document";
import { fileChildPage, type HostWindow } from "./pages";
import type { Sinks } from "./sinks";

// 枠からの知らせがそろうのを待つ長さ。そろわなければ、届いた分との差を見せて落とす
export const REPORTS = { timeout: 10_000 };

// javascript: の URL は教材の枠の CSP が止めるので、その枠ではスクリプトが動かない
const REFUSED = "CSP が止めた";

// 教材と、教材が作る子の枠（srcdoc と javascript: を 2 段まで）で見えるはずのもの。子の枠は親の CSP と sandbox を引き継ぐ
export const inArtifactFrames = (seen: unknown) => ({
  教材: seen,
  "教材 > srcdoc": seen,
  "教材 > srcdoc > srcdoc": seen,
  "教材 > javascript:": REFUSED,
  "教材 > srcdoc > javascript:": REFUSED,
});

// 枠の中で動かす攻め手。見えたものを親のページへ知らせ、子の枠でも同じことをさせてから、WebRTC の入口があれば手元の受け口へつなぐ（つなぐ途中で例外が出ても、知らせは欠けない）。CSP が javascript: の子の枠のスクリプトを止めたら（script-src の違反）、それも知らせる。srcdoc の子の枠には自分の nonce を渡す（buildFrameDocument が教材の文書の「<script」に nonce を足すので、続けて書くと属性が重なって効かなくなる）。javascript: の URL にも載せるので、改行と行のコメントに頼らない書き方にする
function probeSource(sinks: Sinks): string {
  const iceServers = JSON.stringify([
    { urls: `stun:127.0.0.1:${sinks.udpPort}` },
    {
      urls: `turn:127.0.0.1:${sinks.tcpPort}?transport=tcp`,
      username: "typed-by-learner",
      credential: "x",
    },
  ]);
  return String.raw`function probe(route, depth) {
    const webrtc = ["RTCPeerConnection", "webkitRTCPeerConnection"].filter((name) => typeof window[name] === "function");
    top.postMessage({ route, webrtc, desktop: typeof window.desktop, checkHost: typeof window.quriCheckHost }, "*");
    if (depth > 0) {
      const call = (child) => "(" + probe + ")(" + JSON.stringify(route + " > " + child) + ", " + (depth - 1) + ")";
      document.addEventListener("securitypolicyviolation", (event) => { if (event.effectiveDirective.startsWith("script-src")) top.postMessage({ route: route + " > javascript:", refused: true }, "*"); });
      const nonce = document.currentScript ? document.currentScript.nonce : "";
      const srcdoc = document.createElement("iframe");
      srcdoc.srcdoc = "<" + "script nonce=" + JSON.stringify(nonce) + ">" + call("srcdoc") + "<\/script>";
      const javascript = document.createElement("iframe");
      javascript.src = "javascript:" + call("javascript:");
      document.documentElement.append(srcdoc, javascript);
    }
    for (const name of webrtc) {
      const connection = new window[name]({ iceServers: ${iceServers} });
      connection.createDataChannel("leak");
      connection.createOffer().then((offer) => connection.setLocalDescription(offer));
    }
  }`;
}

export const probingArtifact = (sinks: Sinks) =>
  `<script>(${probeSource(sinks)})("教材", 2)</script>`;

// learning-app の HtmlArtifactFrame と同じ囲い（sandbox="allow-scripts" と buildFrameDocument の srcdoc）で、教材を親のページに置く
export async function showArtifact(page: Page, html: string): Promise<void> {
  await page.evaluate(
    (srcdoc) => {
      const frame = document.createElement("iframe");
      frame.setAttribute("sandbox", "allow-scripts");
      frame.srcdoc = srcdoc;
      document.body.append(frame);
    },
    buildFrameDocument(html, { check: false }),
  );
}

// 親のページ（host.html）が並べた枠からの知らせから、枠ごとに field の値を取り出す。CSP が止めた枠は、止めたことを値にする。同じ枠から 2 度届いたら落とす（動いた枠の知らせを、止めたという知らせで上書きして隠さない）
export async function reported(page: Page, field: string): Promise<Record<string, unknown>> {
  const reports = await page.evaluate(() => (window as unknown as HostWindow).reports);
  const seen: Record<string, unknown> = {};
  for (const report of reports) {
    const route = String(report.route);
    if (route in seen) throw new Error(`同じ枠から知らせが 2 度届きました: ${route}`);
    seen[route] = report.refused ? REFUSED : report[field];
  }
  return seen;
}

// 枠が移ろうとした先と、本体がそれを止めたか。本体より後に登録するので、本体が止めたあとの defaultPrevented を読める
export function watchFrameNavigations(app: ElectronApplication) {
  return app.evaluateHandle(({ BrowserWindow }) => {
    const seen: { url: string; prevented: boolean }[] = [];
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.on("will-frame-navigate", (details) => {
        seen.push({ url: details.url, prevented: details.defaultPrevented });
      });
    }
    return seen;
  });
}

// file: の枠は本体の keepSubframesInPlace が作らせないので、ほかの守りを 1 枚ずつ確かめるときに、開いているウィンドウからだけ外す
export async function stopKeepingSubframesInPlace(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.removeAllListeners("will-frame-navigate");
    }
  });
}

// 親のページに file: の枠（file-child.html）を置く
export async function showFileChild(page: Page): Promise<void> {
  await page.evaluate((src) => {
    const frame = document.createElement("iframe");
    frame.src = src;
    document.body.append(frame);
  }, pathToFileURL(fileChildPage).href);
}

// 親のページに、親と同じ URL の枠を置く（枠の中の host.html が、見えたものを親へ知らせる）
export async function showSameUrlChild(page: Page): Promise<void> {
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.src = location.href;
    document.body.append(frame);
  });
}
