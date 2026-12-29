// 設定画面の「表示」を、学習の画面に頼む受け渡しのテスト
import type { WebContents } from "electron";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DisplaySettingsClient } from "./display-settings";

const settings: DisplaySettings = { theme: "dark", locale: "ja", locales: [{ code: "ja", label: "日本語" }] };

function setup() {
  const send = vi.fn();
  return { client: new DisplaySettingsClient(), learningApp: { send } as unknown as WebContents, send };
}

describe("DisplaySettingsClient", () => {
  afterEach(() => void vi.useRealTimers());

  it("同時に頼んでも、それぞれの返事を渡す", async () => {
    const { client, learningApp, send } = setup();
    const change: DisplayChange = { kind: "theme", theme: "light" };
    const read = client.request(learningApp, null);
    const changed = client.request(learningApp, change);
    expect(send.mock.calls).toEqual([
      ["display:request", 1, null],
      ["display:request", 2, change],
    ]);

    client.receive(2, { ok: true, settings: { ...settings, theme: "light" } });
    client.receive(1, { ok: true, settings });

    expect(await read).toEqual(settings);
    expect(await changed).toEqual({ ...settings, theme: "light" });
  });

  it("学習の画面が変えられなければ、その理由で失敗する", async () => {
    const { client, learningApp } = setup();
    const changed = client.request(learningApp, { kind: "locale", locale: "en" });

    client.receive(1, { ok: false, error: "保存できませんでした" });

    await expect(changed).rejects.toThrow("保存できませんでした");
  });

  it("学習の画面から返事がなければ、待ち続けずに失敗する", async () => {
    vi.useFakeTimers();
    const { client, learningApp } = setup();
    const read = client.request(learningApp, null);
    const failed = expect(read).rejects.toThrow("返事がありませんでした");

    await vi.advanceTimersByTimeAsync(15_000);

    await failed;
  });
});
