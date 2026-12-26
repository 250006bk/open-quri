import http from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { FakeOpenAI, type ModelReply, parseCondition, parseModelReply, responseEvents } from "./openai.ts";

const ask = (openai: FakeOpenAI) =>
  openai
    .handle(
      new Request("http://fakes/openai/v1/responses", { method: "POST", body: JSON.stringify({ model: "m", stream: true }) }),
      "/v1/responses",
    )
    .then((response) => response.text());

describe("モデルの回答の代わり", () => {
  it("足した回答を順に返し、なくなったら固定の文を返す", async () => {
    const openai = new FakeOpenAI(() => undefined);
    openai.enqueue([{ type: "text", text: "一つめ" }]);
    openai.enqueue([{ type: "text", text: "二つめ" }]);

    expect(await ask(openai)).toContain("一つめ");
    expect(await ask(openai)).toContain("二つめ");
    expect(await ask(openai)).toContain("動作確認用の固定の回答です。");
  });

  it("ツールを渡す要求がストリームを使わなければ、足した回答を JSON で返す", async () => {
    const openai = new FakeOpenAI(() => undefined);
    openai.enqueue([{ type: "tool_call", name: "skip", arguments: { reason: "新しい情報がない" } }]);

    const response = await openai.handle(
      new Request("http://fakes/openai/v1/responses", {
        method: "POST",
        body: JSON.stringify({ model: "m", tools: [{ type: "function", name: "skip" }] }),
      }),
      "/v1/responses",
    );

    expect(await response.json()).toMatchObject({ output: [{ type: "function_call", name: "skip" }] });
  });

  it("モデルに届いた要求の本文を知らせる", async () => {
    const requests: unknown[] = [];
    await ask(new FakeOpenAI((body) => requests.push(body)));

    expect(requests).toEqual([{ model: "m", stream: true }]);
  });

  it("ツールの呼び出しは、引数を JSON の文字にして完了の応答にも載せる", () => {
    const reply: ModelReply = [{ type: "tool_call", name: "write", arguments: { title: "題" } }];
    const events = [...responseEvents(reply, 1, "m")];

    expect(events.at(-1)).toMatchObject({
      type: "response.completed",
      response: { output: [{ type: "function_call", name: "write", arguments: '{"title":"題"}' }] },
    });
  });

  it("文を区切って送った差分をつなぐと、絵文字を壊さず元の文に戻る", () => {
    const text = "あいうえおかきくけこさ🎉しすせそ";
    const deltas = [...responseEvents([{ type: "text", text }], 1, "m")]
      .filter((event) => event.type === "response.output_text.delta")
      .map((event) => event.delta);

    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.join("")).toBe(text);
  });
});

describe("API キーの確認の代わり", () => {
  const check = (openai: FakeOpenAI, key: string) =>
    openai.handle(
      new Request("http://fakes/openai/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: "m", store: false }),
      }),
      "/v1/responses",
    );

  it.each([
    ["sk-verify-invalid", 401, "invalid_api_key"],
    ["sk-verify-no-credit", 429, "insufficient_quota"],
  ])("%s は、使えないキーとして断る", async (key, status, code) => {
    const response = await check(new FakeOpenAI(() => undefined), key);

    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ error: { code } });
  });

  it("使えるキーの確認には JSON で答え、会話のために足した回答を使わない", async () => {
    const openai = new FakeOpenAI(() => undefined);
    openai.enqueue([{ type: "text", text: "会話の回答" }]);

    expect(await (await check(openai, "sk-verify-ok")).json()).toMatchObject({ status: "completed" });
    expect(await ask(openai)).toContain("会話の回答");
  });
});

describe("OpenAI の状態の代わり", () => {
  const respond = (openai: FakeOpenAI, credential: string, stream = true, tools: unknown[] = []) =>
    openai.handle(
      new Request("http://fakes/openai/v1/responses", {
        method: "POST",
        headers: { authorization: `Bearer ${credential}` },
        body: JSON.stringify({ model: "m", stream, tools }),
      }),
      "/v1/responses",
    );
  const requestToken = (openai: FakeOpenAI, form: Record<string, string>) =>
    openai.handle(
      new Request("http://fakes/openai/api/accounts/oauth/token", {
        method: "POST",
        body: new URLSearchParams(form),
      }),
      "/api/accounts/oauth/token",
    );
  const refresh = (openai: FakeOpenAI, refresh_token: string) => requestToken(openai, { refresh_token });
  const signIn = async (openai: FakeOpenAI) =>
    (await (await requestToken(openai, { code: "code-1" })).json()) as { access_token: string; refresh_token: string };

  it("取り消すと、それまでのトークンと API キーだけを断り、新しいものは受け付ける", async () => {
    const openai = new FakeOpenAI(() => undefined);
    const old = await signIn(openai);
    openai.become("revoked");

    expect((await respond(openai, old.access_token)).status).toBe(401);
    expect((await respond(openai, "sk-old")).status).toBe(401);
    expect(await (await refresh(openai, old.refresh_token)).json()).toEqual({ error: "invalid_grant" });
    expect((await respond(openai, (await signIn(openai)).access_token)).status).toBe(200);
    expect((await respond(openai, "sk-old", false)).status).toBe(401);
    expect((await respond(openai, "sk-new", false)).status).toBe(200);
    expect((await respond(openai, "sk-new")).status).toBe(200);
  });

  it("取り消した API キーは、ツールを渡すメモリの更新が先に届いても、新しいキーとして受け付けない", async () => {
    const openai = new FakeOpenAI(() => undefined);
    openai.become("revoked");

    expect((await respond(openai, "sk-old", false, [{ type: "function", name: "skip" }])).status).toBe(401);
    expect((await respond(openai, "sk-old")).status).toBe(401);
  });

  it("障害と利用上限は、元に戻すと同じトークンで答える", async () => {
    const openai = new FakeOpenAI(() => undefined);
    const { access_token, refresh_token } = await signIn(openai);

    openai.become("unavailable");
    expect((await respond(openai, access_token)).status).toBe(401);
    expect((await refresh(openai, refresh_token)).status).toBe(503);
    openai.become("usage-limit");
    expect(await (await respond(openai, access_token)).text()).toContain("Subscription Sharing usage limit");
    openai.become("normal");
    expect((await respond(openai, access_token)).status).toBe(200);
  });

  it("プランの利用上限は 200 で始めたストリームの途中で伝え、API キーは残高不足として先に断る", async () => {
    const openai = new FakeOpenAI(() => undefined);
    const { access_token } = await signIn(openai);
    openai.become("usage-limit");

    const refused = await respond(openai, access_token);
    expect(refused.status).toBe(200);
    expect(await refused.text()).toMatch(/response\.created[^]*event: error/);
    const refusedKey = await respond(openai, "sk-verify-ok");
    expect(refusedKey.status).toBe(429);
    expect(await refusedKey.json()).toMatchObject({ error: { code: "insufficient_quota" } });
  });

  it("期限が切れたアクセストークンは更新すると使え、使い終えた更新用トークンは断る", async () => {
    const openai = new FakeOpenAI(() => undefined, 0);
    const old = await signIn(openai);
    openai.become("expired");
    expect((await respond(openai, old.access_token)).status).toBe(401);
    expect((await respond(openai, "sk-verify-ok")).status).toBe(200);

    const renewed = (await (await refresh(openai, old.refresh_token)).json()) as { access_token: string };

    expect((await respond(openai, renewed.access_token)).status).toBe(200);
    const reused = await refresh(openai, old.refresh_token);
    expect(await reused.json()).toMatchObject({ error: { code: "refresh_token_reused" } });
  });

  it("知らない状態を断る", () => {
    expect(() => parseCondition("broken")).toThrow("どれかで渡してください");
  });
});

describe("回答の指定の読み取り", () => {
  it.each(["[]", "{}", "[null]", '[{"type":"text"}]', '[{"type":"tool_call","name":"write"}]'])(
    "形の違う指定 %s を断る",
    (text) => {
      expect(() => parseModelReply(text)).toThrow("の形で渡してください");
    },
  );
});

describe("サインイン画面での許可", () => {
  it("受け口がまだ開いていなければ、開くまで待って通知する", async () => {
    const received: string[] = [];
    const server = http.createServer((request, response) => {
      received.push(request.url ?? "");
      response.end();
    });
    const listen = (port: number) => new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
    await listen(0);
    const { port } = server.address() as AddressInfo;
    await new Promise((resolve) => server.close(resolve));
    const signIn = new URL("https://auth.openai.com/api/accounts/authorize");
    signIn.searchParams.set("redirect_uri", `http://127.0.0.1:${port}/auth/callback`);
    signIn.searchParams.set("state", "s1");

    const finished = new FakeOpenAI(() => undefined).finishSignIn(signIn, "approve");
    await new Promise((resolve) => setTimeout(resolve, 150));
    await listen(port);
    await finished;
    server.close();

    expect(received).toHaveLength(1);
    expect(received[0]).toContain("/auth/callback?state=s1&code=");
  });
});
