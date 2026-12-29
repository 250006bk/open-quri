import type { ElectronApplication, Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { openForEachTest } from "./helpers/each-test";
import { isSettingsShown, openLearningApp, openSettings } from "./helpers/staged-app";

/** AuthKit の代わりに、すぐに承認した応答を返す（メインプロセスの fetch だけを差し替える） */
async function approveQuriLogin(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ shell }) => {
    shell.openExternal = async () => undefined;
    globalThis.fetch = async (input) =>
      String(input).endsWith("/device_authorization")
        ? Response.json({
            device_code: "device",
            user_code: "TEST-0001",
            verification_uri_complete: "https://auth.quri.invalid/device",
            interval: 0.01,
            expires_in: 60,
          })
        : Response.json({ access_token: "access", refresh_token: "refresh", expires_in: 300 });
  });
}

describe("準備画面", () => {
  const opened = openForEachTest();

  it("Quri へのログインと AI への接続を 1 つずつ見せ、済んだらひとりでに学習の画面へ進む", async () => {
    const { app, page, answerStatus, sendFromBackend, receivedByBackend } = opened();
    await approveQuriLogin(app);
    await page.waitForSelector("#quri:visible");
    expect(await page.isVisible("#ai")).toBe(false);

    await page.click("#quri-login");
    await page.waitForSelector("#ai:visible");
    expect(await page.isVisible("#quri")).toBe(false);
    expect(await page.isVisible("#api-key")).toBe(false);
    await page.check('role=radio[name="OpenAIのAPIキー"]');
    expect(await page.isVisible("#chatgpt-login")).toBe(false);

    await page.fill("#api-key", "sk-right");
    await page.press("#api-key", "Enter");
    const connecting = () =>
      (receivedByBackend() as { id: string; method: string }[]).find(({ method }) => method === "connect_api_key");
    await expect.poll(connecting).toBeDefined();
    answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    await sendFromBackend({ id: connecting()?.id, event: "done" });

    await page.waitForURL("app://quri/");
  });

  it("ダークでは、縦に送れる高さでも、右端のスクロールバーの帯まで暗い", async () => {
    const { app, page } = opened();
    await page.waitForSelector("#quri:visible");
    await page.emulateMedia({ colorScheme: "dark" });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(600, 200));
    await page.waitForFunction(() => document.documentElement.scrollHeight > innerHeight && innerHeight <= 200);

    const brightestAtRightEdge = () =>
      app.evaluate(async ({ BrowserWindow }) => {
        const image = await BrowserWindow.getAllWindows()[0].webContents.capturePage();
        const { width, height } = image.getSize();
        const bgra = image.crop({ x: width - 2, y: 0, width: 1, height }).toBitmap();
        return Math.max(...bgra.filter((_, i) => i % 4 !== 3));
      });
    await expect.poll(brightestAtRightEdge).toBeLessThan(200);
  });
});

describe("準備が済んでいる起動", () => {
  const opened = openForEachTest();

  it("状態を確かめる間は、準備の手順を見せない", async () => {
    const { app, page } = opened();
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler("setup:status");
      ipcMain.handle("setup:status", () => new Promise(() => undefined));
    });

    await page.reload();

    await page.waitForSelector("#loading:visible");
    expect(await page.isVisible("#steps")).toBe(false);
  });
});

describe("設定画面", () => {
  const opened = openForEachTest();
  const expectShown = (shown: boolean) => expect.poll(() => isSettingsShown(opened())).toBe(shown);
  const reopen = async () => {
    await opened().page.evaluate(() => void window.quriDesktop?.openSettings());
    await expectShown(true);
  };

  it.each([
    ["閉じるボタン", (settings: Page) => settings.click("#close-settings")],
    ["Esc", (settings: Page) => settings.keyboard.press("Escape")],
    ["外側のクリック", (settings: Page) => settings.mouse.click(5, 400)],
  ])("学習の画面を読み込み直さずに重ね、%sで閉じる", async (_way, close) => {
    const { page } = opened();
    await openLearningApp(page);
    await page.evaluate(() => void ((window as unknown as { kept: boolean }).kept = true));
    const settings = await openSettings(opened());

    await expectShown(true);

    await close(settings);

    await expectShown(false);
    expect(await page.evaluate(() => (window as unknown as { kept: boolean }).kept)).toBe(true);
  });

  it.each([
    ["済めば接続済みと見せる", { event: "done" }, true, ""],
    ["断られれば理由を見せる", { event: "error", message: "断られました。" }, false, "断られました。"],
  ])("サインインを待つ間に閉じて開き直しても、待っている URL を見せ、%s", async (_result, answer, used, error) => {
    const { app, answerStatus, sendFromBackend, receivedByBackend } = opened();
    // 実際のブラウザを開くと、それが終わるまでアプリを閉じ終えられない
    await app.evaluate(({ shell }) => void (shell.openExternal = async () => undefined));
    const settings = await openSettings(opened());
    await settings.click("#chatgpt-login");
    const login = () => (receivedByBackend() as { id: string; method: string }[]).find((r) => r.method === "login");
    await expect.poll(login).toBeDefined();
    await sendFromBackend({ id: login()?.id, event: "open_url", url: "https://auth.openai.com/authorize?waiting" });
    await settings.waitForSelector("#chatgpt-url-row:visible");

    await settings.keyboard.press("Escape");
    await expectShown(false);
    await reopen();
    expect(await settings.isVisible("#chatgpt-url-row")).toBe(true);

    if (used) answerStatus({ event: "status", connection: "chatgpt", model: "test-model" });
    await sendFromBackend({ id: login()?.id, ...answer });
    await expect.poll(() => settings.isVisible('#method-chatgpt [data-slot="badge"]')).toBe(used);
    await expect.poll(() => settings.textContent("#error")).toBe(error);
  });

  it("低いウィンドウでも、サインインを断られた理由を見える所に出す", async () => {
    const { app, answerStatus, sendFromBackend, receivedByBackend } = opened();
    answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    const settings = await openSettings(opened());
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 680));
    await expect.poll(() => settings.evaluate(() => innerHeight)).toBe(680);
    await settings.click("#chatgpt-login");
    const login = () => (receivedByBackend() as { id: string; method: string }[]).find((r) => r.method === "login");
    await expect.poll(login).toBeDefined();

    await sendFromBackend({ id: login()?.id, event: "error", message: "断られました。" });

    await expect.poll(() => settings.textContent("#error")).toBe("断られました。");
    const isInView = () =>
      settings.evaluate(
        () =>
          new Promise<boolean>((resolve) => {
            const error = document.querySelector("#error") as Element;
            // 枠の外にはみ出して隠れた部分も、見えていないと数える
            new IntersectionObserver(([entry]) => resolve(entry.intersectionRatio === 1)).observe(error);
          }),
      );
    await expect.poll(isInView).toBe(true);
  });

  it("閉じると入力中の API キーを消し、開き直すと AI への接続から見せる", async () => {
    const settings = await openSettings(opened());
    await settings.fill("#api-key", "sk-typing");
    await settings.click("text=アカウント");
    await settings.click("#close-settings");
    await expectShown(false);

    await reopen();

    await settings.waitForSelector("#ai:visible");
    expect(await settings.inputValue("#api-key")).toBe("");
  });

  it("ウィンドウの大きさを変えても、全体を覆う", async () => {
    const { app } = opened();
    const settings = await openSettings(opened());

    const size = await app.evaluate(({ BrowserWindow }) => {
      const [window] = BrowserWindow.getAllWindows();
      window.setContentSize(900, 620);
      return window.getContentSize();
    });

    await expect.poll(() => settings.evaluate(() => [innerWidth, innerHeight])).toEqual(size);
  });

  // 位置と大きさが同時に変わると、resize の時点では getContentSize() が前の大きさを返す
  it("ウィンドウの位置と大きさを同時に変えても、全体を覆う", async () => {
    const { app } = opened();
    const settings = await openSettings(opened());
    const move = (bounds: Electron.Rectangle) =>
      app.evaluate(({ BrowserWindow }, to) => {
        const [window] = BrowserWindow.getAllWindows();
        window.setBounds(to);
        return window.getContentSize();
      }, bounds);

    for (const bounds of [
      { x: 0, y: 0, width: 900, height: 620 },
      { x: 60, y: 40, width: 1200, height: 760 },
    ]) {
      const size = await move(bounds);
      await expect.poll(() => settings.evaluate(() => [innerWidth, innerHeight])).toEqual(size);
    }
  });

  it("ログアウトすると、設定画面を閉じて、準備画面のログインに戻る", async () => {
    const { app, page } = opened();
    await approveQuriLogin(app);
    await page.click("#quri-login");
    await page.waitForSelector("#ai:visible");
    const settings = await openSettings(opened());

    await settings.click("text=アカウント");
    await settings.click("#quri-logout");

    await expect.poll(() => settings.isClosed()).toBe(true);
    await page.waitForSelector("#quri-login:visible");
  });

  it("学習の画面が持つ表示の設定を見せ、変えられなければ理由を出して元に戻す", async () => {
    const { page } = opened();
    await openLearningApp(page);
    await page.evaluate(() => {
      const settings: DisplaySettings = {
        theme: "light",
        locale: "ja",
        locales: [
          { code: "ja", label: "日本語" },
          { code: "en", label: "English" },
        ],
      };
      window.quriDesktop?.serveDisplaySettings(async (change) => {
        if (change?.kind === "locale") throw new Error("保存できませんでした。");
        if (change) settings.theme = change.theme;
        return settings;
      });
    });
    const settings = await openSettings(opened());
    await settings.click('nav button:has-text("表示")');
    await expect.poll(() => settings.isChecked("#locale-ja")).toBe(true);

    // 選ぶのはキーを押している間なので、人と同じくらい押したままにする
    await settings.press("#theme-light", "ArrowDown", { delay: 80 });
    await expect.poll(() => settings.isChecked("#theme-dark")).toBe(true);
    // 続けて矢印キーで選べるように、フォーカスを失わない
    await expect.poll(() => settings.evaluate(() => document.activeElement?.id)).toBe("theme-dark");

    await settings.click("#locale-en");
    await expect.poll(() => settings.textContent("#error")).toBe("保存できませんでした。");
    await expect.poll(() => settings.isChecked("#locale-ja")).toBe(true);
  });
});
