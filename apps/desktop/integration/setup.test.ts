import fs from "node:fs";
import path from "node:path";
import type { ElectronApplication, Page } from "playwright-core";
import { beforeEach, describe, expect, it } from "vitest";
import { openForEachTest } from "./helpers/each-test";
import { openLearningApp, openSettings, type RunningApp } from "./helpers/staged-app";

const SIGN_IN = "https://auth.openai.com/oauth/authorize?state=first";
const SIGN_IN_AGAIN = "https://auth.openai.com/oauth/authorize?state=second";
const PORT_IN_USE =
  "ChatGPT のサインインの戻り先（ポート 1455）を、ほかのアプリが使っています。Codex など ChatGPT にサインインするほかのアプリを閉じてから、もう一度お試しください。";

interface LoginRequest {
  id: string;
  method: "login";
}

function loginRequests(running: RunningApp): LoginRequest[] {
  return (running.receivedByBackend() as LoginRequest[]).filter(({ method }) => method === "login");
}

/** page を設定画面に替える。AI への接続の操作は、Quri にログインしていなくても開ける設定画面で確かめる（準備画面も同じ部品を使う） */
const inSettings = async (running: RunningApp): Promise<RunningApp> => ({
  ...running,
  page: await openSettings(running),
});

/** サインインのボタンを押し、バックエンドに届いた要求の ID を返す */
async function pressSignIn(running: RunningApp): Promise<string> {
  const before = loginRequests(running).length;
  await running.page.click("#chatgpt-login");
  await expect.poll(() => loginRequests(running).length).toBe(before + 1);
  return loginRequests(running)[before].id;
}

/** 実際のブラウザは開かず、開こうとした URL を記録する */
async function recordOpenedUrls(app: ElectronApplication) {
  return app.evaluateHandle(({ shell }) => {
    const urls: string[] = [];
    shell.openExternal = async (url) => void urls.push(url);
    return urls;
  });
}

async function copiedBy(running: RunningApp): Promise<string> {
  await running.app.evaluate(({ clipboard }) => clipboard.clear());
  await running.page.click("#chatgpt-copy");
  await running.page.waitForSelector('#chatgpt-copy[data-copied="true"]');
  return running.app.evaluate(({ clipboard }) => clipboard.readText());
}

const shownUrl = (page: Page) => page.locator("#chatgpt-url:visible").allTextContents();

/** 「使用中」と出ている接続の名前 */
const usedConnections = async (page: Page) =>
  (await page.locator('[data-slot="card-header"] > div:has([data-slot="badge"]:visible)').allTextContents()).map((text) =>
    text.replace("使用中", "").trim(),
  );

describe("ChatGPT へのサインイン", () => {
  const opened = openForEachTest();
  let openedUrls: Awaited<ReturnType<typeof recordOpenedUrls>>;

  beforeEach(async () => {
    openedUrls = await recordOpenedUrls(opened().app);
  });

  it("待っているサインインの URL を、ブラウザで開き、画面に見せ、コピーできる", async () => {
    const running = await inSettings(opened());
    const id = await pressSignIn(running);

    await running.sendFromBackend({ id, event: "open_url", url: SIGN_IN });

    await expect.poll(() => shownUrl(running.page)).toEqual([SIGN_IN]);
    expect(await copiedBy(running)).toBe(SIGN_IN);
    expect(await openedUrls.jsonValue()).toEqual([SIGN_IN]);
  });

  it("待つ間に押し直すと新しい URL に替わり、前の要求が後から終わっても、新しい URL を見せてコピーできる", async () => {
    const running = await inSettings(opened());
    const { page } = running;
    const first = await pressSignIn(running);
    await running.sendFromBackend({ id: first, event: "open_url", url: SIGN_IN });
    await expect.poll(() => shownUrl(page)).toEqual([SIGN_IN]);

    const second = await pressSignIn(running);
    expect(await shownUrl(page)).toEqual([]);
    await running.sendFromBackend({ id: second, event: "open_url", url: SIGN_IN_AGAIN });
    await expect.poll(() => shownUrl(page)).toEqual([SIGN_IN_AGAIN]);

    await running.sendFromBackend({ id: first, event: "cancelled" });
    // 後から送った要求の返事が画面に届けば、その前の「止めた」も画面に届いている
    await page.evaluate(() => window.desktop.status());
    expect(await shownUrl(page)).toEqual([SIGN_IN_AGAIN]);
    expect(await page.textContent("#error")).toBe("");
    expect(await copiedBy(running)).toBe(SIGN_IN_AGAIN);
  });

  it("戻り先のポートをほかのアプリが使っていれば、そのことを見せ、もう一度押せる", async () => {
    const running = await inSettings(opened());
    const id = await pressSignIn(running);

    await running.sendFromBackend({ id, event: "error", message: PORT_IN_USE });

    await expect.poll(() => running.page.textContent("#error")).toBe(PORT_IN_USE);
    expect(await shownUrl(running.page)).toEqual([]);
    expect(await openedUrls.jsonValue()).toEqual([]);
    await pressSignIn(running);
    expect(await running.page.textContent("#error")).toBe("");
  });
});

describe("API キーでの接続", () => {
  const opened = openForEachTest();
  const REASON = "API キーが正しくないか、無効になっています。";

  interface ConnectRequest {
    id: string;
    method: string;
    params: { api_key: string };
  }

  const connectRequests = (running: RunningApp) =>
    (running.receivedByBackend() as ConnectRequest[]).filter(({ method }) => method === "connect_api_key");

  /** キーを入れて Enter を押し、バックエンドに届いた要求を返す */
  async function submitKey(running: RunningApp, key: string): Promise<ConnectRequest> {
    const before = connectRequests(running).length;
    await running.page.fill("#api-key", key);
    await running.page.press("#api-key", "Enter");
    await expect.poll(() => connectRequests(running).length).toBe(before + 1);
    return connectRequests(running)[before];
  }

  /** 「接続を解除」を押し、バックエンドに届いた要求の ID を返す */
  async function pressDisconnect(running: RunningApp): Promise<string> {
    const disconnectRequests = () =>
      (running.receivedByBackend() as { id: string; method: string }[]).filter(({ method }) => method === "disconnect");
    await running.page.click("#ai-disconnect");
    await expect.poll(() => disconnectRequests().length).toBe(1);
    return disconnectRequests()[0].id;
  }

  it("確かめる間は押せず、使えなければ理由を見せて直させ、使えれば入力を消して接続済みにする", async () => {
    const running = await inSettings(opened());
    const { page } = running;
    expect(await page.getAttribute("#api-key", "type")).toBe("password");

    const rejected = await submitKey(running, "sk-wrong");
    expect(rejected.params.api_key).toBe("sk-wrong");
    expect(await page.isDisabled("#api-key-connect")).toBe(true);
    await running.sendFromBackend({ id: rejected.id, event: "error", message: REASON });
    await expect.poll(() => page.textContent("#api-key-error")).toBe(REASON);
    expect(await page.inputValue("#api-key")).toBe("sk-wrong");
    expect(await page.isDisabled("#api-key-connect")).toBe(false);

    const accepted = await submitKey(running, "sk-right");
    running.answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    await running.sendFromBackend({ id: accepted.id, event: "done" });
    await expect.poll(() => usedConnections(page)).toEqual(["OpenAIのAPIキー"]);
    expect(await page.textContent("#api-key-error")).toBe("");
    expect(await page.inputValue("#api-key")).toBe("");

    running.answerStatus({ event: "status", connection: null, model: "test-model" });
    await running.sendFromBackend({ id: await pressDisconnect(running), event: "done" });
    await expect.poll(() => usedConnections(page)).toEqual([]);
    expect(await page.isVisible("#ai-disconnect")).toBe(false);
  });

  it("ChatGPT につないだまま、API キーに切り替えられ、使えないキーなら ChatGPT のままにする", async () => {
    const connected = opened();
    connected.answerStatus({ event: "status", connection: "chatgpt", model: "test-model" });
    const running = await inSettings(connected);
    const { page } = running;
    await expect.poll(() => usedConnections(page)).toEqual(["ChatGPTのプラン"]);
    expect(await page.textContent("#ai-model")).toBe("回答するモデル: test-model");
    expect(await page.textContent("#api-key-connect")).toBe("このキーに切り替える");

    const rejected = await submitKey(running, "sk-wrong");
    await running.sendFromBackend({ id: rejected.id, event: "error", message: REASON });
    await expect.poll(() => page.textContent("#api-key-error")).toBe(REASON);
    expect(await usedConnections(page)).toEqual(["ChatGPTのプラン"]);

    const accepted = await submitKey(running, "sk-right");
    running.answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    await running.sendFromBackend({ id: accepted.id, event: "done" });
    await expect.poll(() => usedConnections(page)).toEqual(["OpenAIのAPIキー"]);
  });

  it("サインインを待たせたまま解除しても、サインインが止まった知らせを失敗として見せない", async () => {
    const running = await inSettings(opened());
    const { page } = running;
    const login = await pressSignIn(running);
    const connecting = await submitKey(running, "sk-right");
    running.answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    await running.sendFromBackend({ id: connecting.id, event: "done" });

    const disconnecting = await pressDisconnect(running);
    await running.sendFromBackend({ id: login, event: "cancelled" });
    await expect.poll(() => page.textContent("#error")).toBe("cancelled");
    await running.sendFromBackend({ id: disconnecting, event: "done" });

    await expect.poll(() => page.textContent("#error")).toBe("");
  });

  it("バックエンドが預けた API キーを、読み出しに応じて返す", async () => {
    const running = opened();
    await running.sendFromBackend({ event: "secret_save", name: "openai-api-key", value: "sk-right" });
    await running.sendFromBackend({ event: "secret_load", request_id: "k1", name: "openai-api-key" });

    await expect
      .poll(() => running.receivedByBackend().at(-1))
      .toEqual({ method: "secret_result", params: { request_id: "k1", value: "sk-right" } });
  });
});

describe("AI への接続が無効になったとき", () => {
  const opened = openForEachTest();

  it.each([
    ["chatgpt", "ChatGPTとの接続が無効になりました"],
    ["api_key", "OpenAIのAPIキーが無効になりました"],
  ])("学習の画面を残したまま設定画面を重ね、%s の理由と、接続し直す操作を見せる", async (rejected, reason) => {
    const running = opened();
    await openLearningApp(running.page);
    running.answerStatus({ event: "status", connection: null, model: "test-model", rejected });

    const [settings] = await Promise.all([
      running.app.waitForEvent("window"),
      running.sendFromBackend({ event: "connection_required" }),
    ]);

    await expect.poll(() => settings.textContent("#ai-status")).toContain(reason);
    expect(await settings.isVisible("#chatgpt-login")).toBe(true);
    expect(await settings.isVisible("#api-key-connect")).toBe(true);
    expect(running.page.url()).toBe("app://quri/");
  });

  it("設定画面を開いているときに無効と分かっても、入力中の API キーを残して理由を見せる", async () => {
    const running = opened();
    const settings = await openSettings(running);
    await settings.fill("#api-key", "sk-typing");
    running.answerStatus({ event: "status", connection: null, model: "test-model", rejected: "api_key" });

    await running.sendFromBackend({ event: "connection_required" });

    await expect.poll(() => settings.textContent("#ai-status")).toContain("OpenAIのAPIキーが無効になりました");
    expect(await settings.inputValue("#api-key")).toBe("sk-typing");
  });

  it("接続を解除したまま質問したときも、接続していないことを見せる", async () => {
    const settings = await openSettings(opened());

    await expect.poll(() => settings.textContent("#ai-status")).toContain("AIに接続していません。");
  });

  it("準備画面にいる間は、設定画面を重ねない", async () => {
    const running = opened();

    await running.sendFromBackend({ event: "connection_required" });
    // 重ねるなら、あとから頼んだ要求の返事より先に始まっている
    await running.page.evaluate(() => window.desktop.status());

    expect(running.app.windows()).toEqual([running.page]);
  });

  // ChatGPT は、client_id だけを残して保存し直す。API キーは消す
  it.each([
    ["chatgpt", "chatgpt-credentials", "{}", "もう一度サインインしてください。"],
    ["api_key", "openai-api-key", null, "もう一度接続してください。"],
  ])(
    "無効になった %s の情報をファイルから消せなければ、理由に続けて、前の接続に戻ることがあると知らせる",
    async (rejected, name, value, reason) => {
      const running = opened();
      const userData = await running.app.evaluate(({ app }) => app.getPath("userData"));
      // 同じ名前のフォルダは、ファイルとして置き換えることも消すこともできない
      fs.mkdirSync(path.join(userData, `${name}.bin`));
      await running.sendFromBackend({ event: "secret_save", name, value });

      running.answerStatus({ event: "status", connection: null, model: "test-model", rejected });
      const { page } = await inSettings(running);

      await expect
        .poll(() => page.textContent("#ai-status"))
        .toContain(
          `${reason}前の接続の情報をファイルから消せなかったため、次に起動したときに、前の接続に戻ることがあります。`,
        );
      expect(await page.isVisible("#ai-delete-leftover")).toBe(true);
    },
  );
});

// 鍵を使えるかどうかは実行する環境で違うので、使えないとき（利用者がキーチェーンの使用を許可しなかったときなど）と同じく、safeStorage に暗号化を断らせる
describe("AI への接続の情報を、保存・復号・削除できないとき", () => {
  const opened = openForEachTest();
  const CREDENTIALS = JSON.stringify({ refresh_token: "refresh-secret" });

  const userData = (running: RunningApp) => running.app.evaluate(({ app }) => app.getPath("userData"));

  async function loadFromBackend(running: RunningApp): Promise<unknown> {
    const before = running.receivedByBackend().length;
    await running.sendFromBackend({ event: "secret_load", request_id: "k1", name: "chatgpt-credentials" });
    await expect.poll(() => running.receivedByBackend().length).toBe(before + 1);
    return running.receivedByBackend().at(-1);
  }

  function filesContaining(dir: string, text: string): string[] {
    return fs
      .readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => fs.readFileSync(file).includes(text));
  }

  it("ファイルに残さずにバックエンドへ返し、次に起動したときに接続し直しが要ることを見せる", async () => {
    const running = opened();
    await running.app.evaluate(({ safeStorage }) => {
      safeStorage.encryptString = () => {
        throw new Error("Encryption is not available.");
      };
    });
    await running.sendFromBackend({ event: "secret_save", name: "chatgpt-credentials", value: CREDENTIALS });

    expect(await loadFromBackend(running)).toEqual({
      method: "secret_result",
      params: { request_id: "k1", value: CREDENTIALS },
    });
    expect(filesContaining(await userData(running), "refresh-secret")).toEqual([]);

    running.answerStatus({ event: "status", connection: "chatgpt", model: "test-model" });
    const { page } = await inSettings(running);
    await expect
      .poll(() => page.textContent("#ai-status"))
      .toBe(
        "接続の情報を暗号化して保存できなかったため、次に起動したときに、もう一度接続が必要です。",
      );
  });

  it("前の接続の情報を消せなければ、接続していなくても、消せるようになってから画面で消し直せる", async () => {
    const running = await inSettings(opened());
    const { page } = running;
    // 中にファイルのあるフォルダは消せないので、保護されて消せないファイルの代わりにする
    const left = path.join(await userData(running), "openai-api-key.bin");
    fs.mkdirSync(left);
    fs.writeFileSync(path.join(left, "protected"), "");
    await running.sendFromBackend({ event: "secret_save", name: "openai-api-key", value: null });
    await loadFromBackend(running);
    await page.reload();
    await page.waitForSelector("#ai-delete-leftover:visible");
    expect(await page.isVisible("#chatgpt-login")).toBe(true);

    await page.click("#ai-delete-leftover");
    await expect.poll(() => page.textContent("#error")).toContain("openai-api-key.bin");
    expect(await page.isVisible("#ai-delete-leftover")).toBe(true);

    // 同じ方法で接続し直すと、新しい情報の保存にも失敗する。それでも消し直せるままにする
    await running.sendFromBackend({ event: "secret_save", name: "openai-api-key", value: "sk-new" });
    await loadFromBackend(running);
    running.answerStatus({ event: "status", connection: "api_key", model: "test-model" });
    await page.reload();
    await page.waitForSelector("#ai-delete-leftover:visible");
    expect(await page.textContent("#ai-status")).toContain("前の接続に戻ることがあります");

    fs.rmSync(path.join(left, "protected"));
    fs.rmdirSync(left);
    fs.writeFileSync(left, "残っていたキー");
    await page.click("#ai-delete-leftover");
    await page.waitForSelector("#ai-delete-leftover", { state: "hidden" });
    expect(fs.existsSync(left)).toBe(false);
    expect(await page.textContent("#error")).toBe("");
    expect(await page.textContent("#ai-status")).toContain("次に起動したときに、もう一度接続が必要です");
  });

  it("保存した資格情報を復号できなければ、接続し直すよう案内する", async () => {
    const running = opened();
    fs.writeFileSync(path.join(await userData(running), "chatgpt-credentials.bin"), "別の鍵で暗号化したもの");

    expect(await loadFromBackend(running)).toEqual({
      method: "secret_result",
      params: { request_id: "k1", value: null },
    });
    const { page } = await inSettings(running);
    await expect
      .poll(() => page.textContent("#ai-status"))
      .toContain("保存した接続の情報を読めませんでした");
  });
});
