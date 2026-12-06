// クラウドへのログインのトークンの扱いのテスト（Electron と AuthKit は偽物に置き換え、保存先は一時フォルダにする）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://auth.example.test";
let userData = "";

vi.mock("electron", () => ({
  app: { getPath: () => userData },
  // 暗号化の代わりにそのままの文字で保存する（テストで中身を読み書きできるように）
  safeStorage: {
    encryptString: (text: string) => Buffer.from(text),
    decryptString: (data: Buffer) => data.toString(),
  },
  shell: { openExternal: () => Promise.resolve() },
}));

vi.mock("./config", () => ({
  authkit: {
    clientId: "client_test",
    scope: "openid profile offline_access",
    deviceAuthorizationUrl: `${ORIGIN}/oauth2/device_authorization`,
    tokenUrl: `${ORIGIN}/oauth2/token`,
    revocationUrl: `${ORIGIN}/oauth2/revoke`,
    origin: ORIGIN,
  },
}));

interface Posted {
  url: string;
  params: Record<string, string>;
}

let posted: Posted[] = [];
let respond: (request: Posted) => Promise<Response> | Response;

const tokenFile = () => path.join(userData, "quri-cloud-token.bin");
const stored = () => JSON.parse(fs.readFileSync(tokenFile(), "utf8")) as Record<string, unknown>;
const storeSession = (session: Record<string, unknown>) =>
  fs.writeFileSync(tokenFile(), JSON.stringify(session));
const refreshes = () => posted.filter((p) => p.params.grant_type === "refresh_token");
const revoked = () => posted.filter((p) => p.url.endsWith("/revoke")).map((p) => p.params.token);
const never = () => new Promise<Response>(() => undefined);

// アプリを起動し直したのと同じく、モジュールを読み直す
const loadModule = async () => {
  vi.resetModules();
  return import("./cloud-auth");
};

beforeEach(() => {
  userData = fs.mkdtempSync(path.join(os.tmpdir(), "cloud-auth-"));
  posted = [];
  respond = () => Response.json({ error: "unexpected" }, { status: 500 });
  // 本物の fetch と同じく、signal が止まったら応答を待たずに失敗する
  vi.stubGlobal("fetch", async (url: URL | string, init: RequestInit) => {
    const request = {
      url: url.toString(),
      params: Object.fromEntries(new URLSearchParams(init.body as URLSearchParams)),
    };
    posted.push(request);
    const signal = init.signal;
    if (!signal) throw new Error("signal がない要求");
    return Promise.race([
      respond(request),
      new Promise<Response>((_, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason as Error), { once: true }),
      ),
    ]);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  fs.rmSync(userData, { recursive: true, force: true });
});

const expired = { accessToken: "old-access", expiresAt: Date.now() - 1000, refreshToken: "refresh-1" };

const refreshed = (n: number, expiresIn = 300) =>
  Response.json({ access_token: `access-${n}`, refresh_token: `refresh-${n}`, expires_in: expiresIn });

const deviceCode = () =>
  Response.json({
    device_code: "device",
    user_code: "ABCD",
    verification_uri_complete: `${ORIGIN}/device?code=ABCD`,
    interval: 0,
    expires_in: 60,
  });

const isDeviceCodeGrant = ({ params }: Posted) =>
  params.grant_type === "urn:ietf:params:oauth:grant-type:device_code";

// AuthKit への要求の打ち切りまでの時間を短くする（テストで待たないように）
const shortenTimeout = () => {
  const timeout = AbortSignal.timeout.bind(AbortSignal);
  vi.spyOn(AbortSignal, "timeout").mockImplementation(() => timeout(20));
};

const login = (cloudAuth: typeof import("./cloud-auth"), signal = new AbortController().signal) =>
  cloudAuth.login(() => undefined, signal);

describe("ログイン", () => {
  it("更新用トークンを求め、受け取った更新用トークンを保存する", async () => {
    respond = (request) =>
      request.url.endsWith("/device_authorization")
        ? deviceCode()
        : Response.json({ access_token: "access-1", refresh_token: "refresh-1", expires_in: 300 });
    const cloudAuth = await loadModule();

    await expect(login(cloudAuth)).resolves.toBe(true);

    expect(posted[0].params.scope).toBe("openid profile offline_access");
    expect(stored().refreshToken).toBe("refresh-1");
    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-1" });
  });

  it("押し直しで止められたら、承認済みでも保存せず、受け取った更新用トークンを取り消す", async () => {
    const controller = new AbortController();
    respond = (request) => {
      if (request.url.endsWith("/device_authorization")) return deviceCode();
      if (request.url.endsWith("/revoke")) return new Response(null, { status: 200 });
      controller.abort();
      return Response.json({ access_token: "access-1", refresh_token: "refresh-1", expires_in: 300 });
    };
    const cloudAuth = await loadModule();

    await expect(login(cloudAuth, controller.signal)).resolves.toBe(false);

    expect(fs.existsSync(tokenFile())).toBe(false);
    await vi.waitFor(() => expect(revoked()).toEqual(["refresh-1"]));
  });

  it("AuthKit の応答を待つ間に押し直されたら、応答を待たずに false を返す", async () => {
    const controller = new AbortController();
    respond = never;
    const cloudAuth = await loadModule();

    const result = login(cloudAuth, controller.signal);
    controller.abort();

    await expect(result).resolves.toBe(false);
  });

  it("保存に失敗しても、ログインしたアクセストークンを使い、前に保存したものを読まない", async () => {
    storeSession({ ...expired, accessToken: "stored-access", expiresAt: Date.now() + 300_000 });
    fs.chmodSync(tokenFile(), 0o400);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    respond = (request) =>
      request.url.endsWith("/device_authorization")
        ? deviceCode()
        : Response.json({ access_token: "access-1", refresh_token: "refresh-1", expires_in: 300 });
    const cloudAuth = await loadModule();

    await login(cloudAuth);

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-1" });
  });

  it("ログインし直したら、前のログインの取り直しの終わりを待たずに新しい更新用トークンで取り直す", async () => {
    storeSession(expired);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => (finish = resolve));
    respond = async (request) => {
      if (request.url.endsWith("/device_authorization")) return deviceCode();
      if (request.url.endsWith("/revoke")) return new Response(null, { status: 200 });
      if (isDeviceCodeGrant(request)) {
        return Response.json({ access_token: "access-login", refresh_token: "refresh-login", expires_in: 0 });
      }
      if (request.params.refresh_token === "refresh-login") return refreshed(9);
      await pending;
      return refreshed(2);
    };
    const cloudAuth = await loadModule();

    const old = cloudAuth.accessToken();
    await login(cloudAuth);

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-9" });
    finish();
    await old;
  });
});

describe("アクセストークンの取り直し", () => {
  it("ログインしていなければ login_required を返す", async () => {
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "login_required" });
  });

  it("期限が切れていたら、更新用トークンで取り直したアクセストークンを返す", async () => {
    storeSession(expired);
    respond = () => refreshed(2);
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-2" });

    expect(refreshes()).toEqual([
      {
        url: `${ORIGIN}/oauth2/token`,
        params: { grant_type: "refresh_token", refresh_token: "refresh-1", client_id: "client_test" },
      },
    ]);
  });

  it("期限内なら取り直さない", async () => {
    storeSession({ ...expired, expiresAt: Date.now() + 300_000 });
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "old-access" });

    expect(posted).toEqual([]);
  });

  it("更新用トークンを持たないまま期限が切れたら login_required を返す", async () => {
    storeSession({ accessToken: "old-access", expiresAt: Date.now() - 1000 });
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "login_required" });

    expect(posted).toEqual([]);
  });

  it("同時に求められても取り直しは 1 回だけで、どれも新しいアクセストークンを受け取る", async () => {
    storeSession(expired);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => (finish = resolve));
    respond = async () => {
      await pending;
      return refreshed(2);
    };
    const cloudAuth = await loadModule();

    const tokens = Promise.all([cloudAuth.accessToken(), cloudAuth.accessToken(), cloudAuth.accessToken()]);
    finish();

    const ok = { kind: "ok", token: "access-2" };
    await expect(tokens).resolves.toEqual([ok, ok, ok]);
    expect(refreshes()).toHaveLength(1);
  });

  it("新しい更新用トークンを保存し、次の取り直しではそれを使う", async () => {
    storeSession(expired);
    let n = 1;
    respond = () => {
      n += 1;
      return refreshed(n, 0);
    };
    const cloudAuth = await loadModule();

    await cloudAuth.accessToken();
    expect(stored().refreshToken).toBe("refresh-2");
    await cloudAuth.accessToken();

    expect(refreshes().map((p) => p.params.refresh_token)).toEqual(["refresh-1", "refresh-2"]);
  });

  it("起動し直しても、保存した更新用トークンで取り直し、ログインし直さずに使える", async () => {
    storeSession(expired);
    respond = () => refreshed(2, 0);
    await (await loadModule()).accessToken();

    respond = () => refreshed(3);
    const restarted = await loadModule();

    await expect(restarted.accessToken()).resolves.toEqual({ kind: "ok", token: "access-3" });
    expect(refreshes().at(-1)?.params.refresh_token).toBe("refresh-2");
  });

  it("更新用トークンが拒まれたら login_required を返し、起動し直してもログインしていない状態で始まる", async () => {
    storeSession(expired);
    respond = () => Response.json({ error: "invalid_grant" }, { status: 400 });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "login_required" });

    expect(fs.existsSync(tokenFile())).toBe(false);
    await expect((await loadModule()).accessToken()).resolves.toEqual({ kind: "login_required" });
  });

  it("取り直しが通信の失敗で終わったら unavailable を返し、更新用トークンは残して次に取り直す", async () => {
    storeSession(expired);
    respond = () => Promise.reject(new TypeError("fetch failed"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "unavailable" });

    respond = () => refreshed(2);
    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-2" });
  });

  it("AuthKit が 5xx を返したら unavailable を返し、更新用トークンは残す", async () => {
    storeSession(expired);
    respond = () => Response.json({ error: "server_error" }, { status: 503 });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "unavailable" });

    expect(stored().refreshToken).toBe("refresh-1");
  });

  it("AuthKit が応答しなければ打ち切って unavailable を返し、次は取り直し直す", async () => {
    storeSession(expired);
    shortenTimeout();
    respond = never;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "unavailable" });

    respond = () => refreshed(2);
    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "ok", token: "access-2" });
  });

  it("取り直しの途中でログアウトしたら、取り直した結果を保存せず、受け取った更新用トークンも取り消す", async () => {
    storeSession(expired);
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => (finish = resolve));
    respond = async ({ url }) => {
      if (url.endsWith("/revoke")) return new Response(null, { status: 200 });
      await pending;
      return refreshed(2);
    };
    const cloudAuth = await loadModule();

    const token = cloudAuth.accessToken();
    await cloudAuth.logout();
    finish();

    await expect(token).resolves.toEqual({ kind: "login_required" });
    expect(fs.existsSync(tokenFile())).toBe(false);
    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "login_required" });
    await vi.waitFor(() => expect(revoked()).toEqual(["refresh-1", "refresh-2"]));
  });
});

describe("ログアウト", () => {
  it("手元のログイン情報を消し、更新用トークンを取り消す", async () => {
    storeSession(expired);
    respond = () => new Response(null, { status: 200 });
    const cloudAuth = await loadModule();

    await cloudAuth.logout();

    expect(posted).toEqual([
      {
        url: `${ORIGIN}/oauth2/revoke`,
        params: { token: "refresh-1", token_type_hint: "refresh_token", client_id: "client_test" },
      },
    ]);
    expect(fs.existsSync(tokenFile())).toBe(false);
    await expect((await loadModule()).accessToken()).resolves.toEqual({ kind: "login_required" });
  });

  it("取り消しの要求が失敗しても、手元のログイン情報は消す", async () => {
    storeSession(expired);
    respond = () => Promise.reject(new TypeError("fetch failed"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await cloudAuth.logout();

    expect(fs.existsSync(tokenFile())).toBe(false);
    await expect(cloudAuth.accessToken()).resolves.toEqual({ kind: "login_required" });
  });

  it("取り消しの要求に AuthKit が応答しなくても、打ち切ってログアウトを終える", async () => {
    storeSession(expired);
    shortenTimeout();
    respond = never;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const cloudAuth = await loadModule();

    await cloudAuth.logout();

    expect(fs.existsSync(tokenFile())).toBe(false);
  });
});
