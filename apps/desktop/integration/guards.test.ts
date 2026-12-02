import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { openForEachTest } from "./helpers/each-test";
import {
  REPORTS,
  inArtifactFrames,
  probingArtifact,
  reported,
  showArtifact,
  showFileChild,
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
});
