import { setTimeout as delay } from "node:timers/promises";
import type { ElectronApplication, Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { openForEachTest } from "./helpers/each-test";
import { showArtifact } from "./helpers/frames";
import { openLearningApp } from "./helpers/staged-app";

/** 実際のブラウザは開かず、開こうとした URL を記録する */
function recordOpenedUrls(app: ElectronApplication) {
  return app.evaluateHandle(({ shell }) => {
    const urls: string[] = [];
    shell.openExternal = async (url) => void urls.push(url);
    return urls;
  });
}

async function clickNewTabLink(page: Page, href: string): Promise<void> {
  await page.evaluate((url) => {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "外へ";
    document.body.append(link);
  }, href);
  await page.getByRole("link", { name: "外へ" }).click();
}

describe("外部のリンク", () => {
  const opened = openForEachTest();

  it.each(["https://example.invalid/a", "http://example.invalid/a"])(
    "learning-app の画面のリンク %s を、画面を移らずに OS のブラウザで開く",
    async (url) => {
      const { app, page } = opened();
      await openLearningApp(page);
      const pageUrl = page.url();
      const openedUrls = await recordOpenedUrls(app);

      await clickNewTabLink(page, url);

      await expect.poll(() => openedUrls.jsonValue()).toEqual([url]);
      expect(page.url()).toBe(pageUrl);
    },
  );

  it("http と https のほかの URL は、OS に開かせない", async () => {
    const { app, page } = opened();
    await openLearningApp(page);
    const openedUrls = await recordOpenedUrls(app);

    await clickNewTabLink(page, "file:///etc/hosts");

    await delay(500);
    expect(await openedUrls.jsonValue()).toEqual([]);
  });

  it.each(["https://example.invalid/typed-by-learner", "http://example.invalid/typed-by-learner"])(
    "HTML の教材の中のリンク %s は、どの押し方でも OS のブラウザで開かない",
    async (url) => {
      const { app, page } = opened();
      await openLearningApp(page);
      const openedUrls = await recordOpenedUrls(app);
      await showArtifact(page, `<a href="${url}" target="_blank">外へ</a>`);
      const link = page.frameLocator("iframe").getByRole("link", { name: "外へ" });

      await link.click();
      await link.click({ button: "middle" });
      await link.click({ modifiers: ["ControlOrMeta"] });
      await link.click({ modifiers: ["Shift"] });

      await delay(500);
      expect(await openedUrls.jsonValue()).toEqual([]);
    },
  );
});
