import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { HTML_CHECK_RETURNED, checkedDocument, openHtmlCheckWindow } from "./helpers/check-window";
import { openForEachTest } from "./helpers/each-test";
import {
  REPORTS,
  inArtifactFrames,
  probingArtifact,
  reported,
  showArtifact,
  showFileChild,
  showSameUrlChild,
  stopKeepingSubframesInPlace,
  watchFrameNavigations,
} from "./helpers/frames";
import { hostPage } from "./helpers/pages";
import { receivedAfterGrace } from "./helpers/sinks";
import { openLearningApp } from "./helpers/staged-app";

describe("デスクトップ版のメインプロセスと preload の守り", () => {
  const opened = openForEachTest();

  describe("HTML の教材の枠", () => {
    it("教材の枠と srcdoc の子の枠ではスクリプトが動く前に WebRTC を消し、javascript: の子の枠ではスクリプトを動かさず、受け口に何も届かせない", async () => {
      const { page, sinks } = opened();
      await openLearningApp(page);

      await showArtifact(page, probingArtifact(sinks));

      await expect.poll(() => reported(page, "webrtc"), REPORTS).toEqual(inArtifactFrames([]));
      expect(await receivedAfterGrace(sinks)).toEqual([]);
    });

    it.each([
      [
        "location.href への代入",
        (url: string) => `<script>location.href = ${JSON.stringify(url)}</script>`,
      ],
      [
        "リンクのクリック",
        (url: string) =>
          `<a id="link" href=${JSON.stringify(url)}>外へ</a><script>document.getElementById("link").click()</script>`,
      ],
    ])("枠が%sで外の URL へ移ろうとしても止め、受け口に何も届かせない", async (_way, artifact) => {
      const { app, page, sinks } = opened();
      await openLearningApp(page);
      const navigations = await watchFrameNavigations(app);
      const leak = `http://127.0.0.1:${sinks.tcpPort}/leak?typed=by-learner`;

      await showArtifact(page, artifact(leak));

      await expect.poll(() => navigations.jsonValue()).toEqual([{ url: leak, prevented: true }]);
      expect(await receivedAfterGrace(sinks)).toEqual([]);
    });
  });

  describe("準備画面の操作（window.desktop）", () => {
    it("準備画面のメインの枠にだけ公開し、learning-app の画面と教材の枠には公開しない", async () => {
      const { page, sinks } = opened();
      expect(await page.evaluate(() => typeof window.desktop)).toBe("object");

      await openLearningApp(page);
      await showArtifact(page, probingArtifact(sinks));

      expect(await page.evaluate(() => typeof window.desktop)).toBe("undefined");
      expect(await page.evaluate(() => Object.keys(window.quriDesktop ?? {}))).toEqual([
        "openSettings",
        "themeChanged",
        "serveDisplaySettings",
      ]);
      await expect
        .poll(() => reported(page, "desktop"), REPORTS)
        .toEqual(inArtifactFrames("undefined"));
    });

    it("枠を外へ移らせない守りが外れても、準備画面と同じ file: の枠には公開しない", async () => {
      const { app, page } = opened();
      await stopKeepingSubframesInPlace(app);
      await page.goto(pathToFileURL(hostPage).href);
      expect(await page.evaluate(() => typeof window.desktop)).toBe("object");

      await showFileChild(page);

      await expect
        .poll(() => reported(page, "protocol"), REPORTS)
        .toEqual({ "file: の枠": "file:" });
      expect(await reported(page, "desktop")).toEqual({ "file: の枠": "undefined" });
    });
  });

  describe("検査用のウィンドウ（AI が書いた HTML教材を、保存する前に動かして確かめるウィンドウ）", () => {
    it("教材の枠では WebRTC を消し、検査の口を公開せず、受け口に何も届かせない", async () => {
      const running = opened();

      const page = await openHtmlCheckWindow(running, checkedDocument(probingArtifact(running.sinks)));

      await expect.poll(() => reported(page, "webrtc"), REPORTS).toEqual(inArtifactFrames([]));
      expect(await reported(page, "checkHost")).toEqual(inArtifactFrames("undefined"));
      expect(await page.evaluate(() => typeof window.quriCheckHost)).toBe("object");
      expect(running.receivedByBackend()).toContainEqual(HTML_CHECK_RETURNED);
      expect(await receivedAfterGrace(running.sinks)).toEqual([]);
    });

    it("枠を外へ移らせない守りが外れても、検査用のウィンドウと同じ URL の枠には検査の口を公開しない", async () => {
      const running = opened();
      const page = await openHtmlCheckWindow(running, checkedDocument(""));
      await stopKeepingSubframesInPlace(running.app);

      await showSameUrlChild(page);

      await expect
        .poll(() => reported(page, "checkHost"), REPORTS)
        .toEqual({ "app: の枠": "undefined" });
    });
  });
});
