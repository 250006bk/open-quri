// 準備画面と設定画面に見せる、AI への接続の状態のテスト
import { describe, expect, it } from "vitest";
import { aiStatus } from "./ai-status";

const status = (connection: string | null) => ({ event: "status", connection, model: "test-model" });

describe("aiStatus", () => {
  it("いまの接続の保管の状態だけを見せる", () => {
    const storage = { chatgpt: "unreadable", api_key: "unsaved" } as const;

    expect(aiStatus(status("api_key"), storage, false)).toEqual({
      connection: "api_key",
      model: "test-model",
      storage: "unsaved",
      leftover: false,
      rejected: null,
    });
    expect(aiStatus(status("chatgpt"), { chatgpt: "ok", api_key: "unreadable" }, false).storage).toBe("ok");
  });

  it("接続していなければ、どちらの情報を読めなかったときも、読めなかったことを見せる", () => {
    expect(aiStatus(status(null), { chatgpt: "unreadable", api_key: "ok" }, false).storage).toBe("unreadable");
    expect(aiStatus(status(null), { chatgpt: "ok", api_key: "unreadable" }, false).storage).toBe("unreadable");
    expect(aiStatus(status(null), { chatgpt: "ok", api_key: "ok" }, false).storage).toBe("ok");
  });

  it("無効になって捨てた接続の種類を見せる", () => {
    const rejected = { ...status(null), rejected: "chatgpt" };

    expect(aiStatus(rejected, { chatgpt: "ok", api_key: "ok" }, false)).toMatchObject({
      connection: null,
      rejected: "chatgpt",
    });
  });

  it("前の接続の情報が残っていることは、いまの接続の保管の状態とは別に見せる", () => {
    expect(aiStatus(status("api_key"), { chatgpt: "ok", api_key: "unsaved" }, true)).toMatchObject({
      storage: "unsaved",
      leftover: true,
    });
  });

  it("バックエンドが答えなければ、接続していないとして扱う", () => {
    expect(aiStatus(null, { chatgpt: "ok", api_key: "ok" }, false)).toEqual({
      connection: null,
      model: "",
      storage: "ok",
      leftover: false,
      rejected: null,
    });
  });
});
