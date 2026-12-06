// バックエンドがクラウドの Quri を読む要求のテスト（トークンとクラウドへの要求は偽物を渡す）
import { describe, expect, it, vi } from "vitest";
import type { AccessTokenResult } from "./cloud-auth";
import { createCloudGet } from "./cloud-get";

const API_URL = "https://api.example.test";

function setup(options: { token: AccessTokenResult; response?: Response }) {
  const fetch = vi.fn(async () => options.response ?? Response.json({}));
  const onLoginRequired = vi.fn();
  const onTokenRejected = vi.fn();
  const cloudGet = createCloudGet({
    apiUrl: API_URL,
    accessToken: async () => options.token,
    fetch,
    onLoginRequired,
    onTokenRejected,
  });
  return { cloudGet, fetch, onLoginRequired, onTokenRejected };
}

describe("createCloudGet", () => {
  it("トークンを付けてクラウドから読み、本文を返す", async () => {
    const { cloudGet, fetch } = setup({
      token: { kind: "ok", token: "access-1" },
      response: Response.json({ title: "講座" }),
    });

    await expect(cloudGet("/v1/courses/intro")).resolves.toEqual({
      status: 200,
      body: { title: "講座" },
    });
    expect(fetch).toHaveBeenCalledWith(`${API_URL}/v1/courses/intro`, {
      headers: { authorization: "Bearer access-1" },
    });
  });

  it("ログインし直しが要るときは、クラウドに送らずに準備画面へ戻す（ログイン情報は消さない）", async () => {
    const { cloudGet, fetch, onLoginRequired, onTokenRejected } = setup({
      token: { kind: "login_required" },
    });

    await expect(cloudGet("/v1/courses/intro")).resolves.toEqual({ status: 401, body: null });

    expect(fetch).not.toHaveBeenCalled();
    expect(onLoginRequired).toHaveBeenCalledOnce();
    expect(onTokenRejected).not.toHaveBeenCalled();
  });

  it("AuthKit に届かず取り直せないときは、準備画面へ戻さずに 502 を返す", async () => {
    const { cloudGet, fetch, onLoginRequired } = setup({ token: { kind: "unavailable" } });

    await expect(cloudGet("/v1/courses/intro")).resolves.toEqual({ status: 502, body: null });

    expect(fetch).not.toHaveBeenCalled();
    expect(onLoginRequired).not.toHaveBeenCalled();
  });

  it("クラウドがトークンを拒んだら、onTokenRejected で知らせる", async () => {
    const { cloudGet, onTokenRejected } = setup({
      token: { kind: "ok", token: "access-1" },
      response: new Response(null, { status: 401 }),
    });

    await expect(cloudGet("/v1/courses/intro")).resolves.toEqual({ status: 401, body: null });

    expect(onTokenRejected).toHaveBeenCalledOnce();
  });

  it("許可していないパスは読まずに 502 を返す", async () => {
    const { cloudGet, fetch } = setup({ token: { kind: "ok", token: "access-1" } });

    await expect(cloudGet("/v1/courses/../users/me")).resolves.toEqual({
      status: 502,
      body: null,
    });

    expect(fetch).not.toHaveBeenCalled();
  });
});
