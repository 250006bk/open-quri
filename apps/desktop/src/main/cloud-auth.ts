// クラウドの Quri への WorkOS AuthKit（Connect の OAuth アプリ）の Device Authorization Flow。トークンは main だけが持ち、safeStorage で保存する。約 5 分で切れるアクセストークンは、更新用トークンで取り直す
import { app, safeStorage, shell } from "electron";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { authkit } from "./config";

interface Session {
  accessToken: string;
  expiresAt: number;
  // AuthKit が返さなかったときは持たない（期限が切れたらログインし直す）
  refreshToken?: string;
}

interface DeviceCodeResponse {
  device_code: string;
  user_code: string;
  verification_uri_complete: string;
  interval?: number;
  expires_in: number;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

interface OAuthError {
  error: string;
  error_description?: string;
}

const tokenFile = () => path.join(app.getPath("userData"), "quri-cloud-token.bin");
// 期限の直前に切れないよう、少し早めに期限切れとみなす
const EXPIRY_MARGIN_MS = 60_000;
// スリープから戻った直後などに AuthKit への通信が詰まっても、要求を待たせ続けないよう打ち切る
const AUTHKIT_TIMEOUT_MS = 15_000;

// ok 以外は、ログインし直してもらうしかない（login_required）か、AuthKit に届かず今は取り直せない（unavailable）か
export type AccessTokenResult =
  | { kind: "ok"; token: string }
  | { kind: "login_required" }
  | { kind: "unavailable" };

const LOGIN_REQUIRED: AccessTokenResult = { kind: "login_required" };
const UNAVAILABLE: AccessTokenResult = { kind: "unavailable" };

let session: Session | null = null;
// ログインとログアウトのたびに進める。取り直しの途中で進んでいたら、取り直した結果を使わない
let generation = 0;
// 走っている取り直し。更新用トークンは 1 回しか使えないので、同時に 2 本走らせない
let refreshing: Promise<AccessTokenResult> | null = null;
// 読めなかったときに要求のたびにキーチェーンの確認を出し続けないよう、保存したログイン情報は起動後に一度だけ読む
let loaded = false;
let unreadable = false;

function load(): void {
  loaded = true;
  if (!fs.existsSync(tokenFile())) return;
  try {
    session = JSON.parse(safeStorage.decryptString(fs.readFileSync(tokenFile()))) as Session;
  } catch (error) {
    console.error("[cloud-auth] 保存したログイン情報を読めませんでした", error);
    unreadable = true;
  }
}

function save(): void {
  try {
    fs.writeFileSync(tokenFile(), safeStorage.encryptString(JSON.stringify(session)), {
      mode: 0o600,
    });
  } catch (error) {
    // 保存できなくても、このあいだは使える（次に起動したときはログインし直す）
    console.error("[cloud-auth] ログイン情報を保存できませんでした", error);
  }
}

function startSession(token: TokenResponse, previousRefreshToken?: string): Session {
  generation += 1;
  refreshing = null;
  // 保存に失敗したときに、あとで前に保存したログイン情報を読み込んで上書きしないよう、読み込み済みにする
  loaded = true;
  session = {
    accessToken: token.access_token,
    expiresAt: Date.now() + token.expires_in * 1000,
    // 新しい更新用トークンが返らなければ、今のものを使い続ける
    refreshToken: token.refresh_token ?? previousRefreshToken,
  };
  // 次に起動したときに使い切った更新用トークンを読まないよう、使う前に保存する
  save();
  return session;
}

// 手元のログイン情報を消す（取り直しの途中なら、その結果も使わない）
function forget(): void {
  generation += 1;
  refreshing = null;
  session = null;
  unreadable = false;
  fs.rmSync(tokenFile(), { force: true });
}

// 期限が切れていれば取り直す
export async function accessToken(): Promise<AccessTokenResult> {
  if (!loaded) load();
  if (!session) return LOGIN_REQUIRED;
  if (Date.now() <= session.expiresAt - EXPIRY_MARGIN_MS) return { kind: "ok", token: session.accessToken };
  if (refreshing) return refreshing;
  // 同時に求められたら、走っている取り直しの結果を待つ。ログインやログアウトで入れ替わったあとは、新しい取り直しを消さない
  const current: Promise<AccessTokenResult> = refresh(session).finally(() => {
    if (refreshing === current) refreshing = null;
  });
  refreshing = current;
  return current;
}

async function refresh(current: Session): Promise<AccessTokenResult> {
  if (!current.refreshToken) return LOGIN_REQUIRED;
  const startedAt = generation;
  let token;
  try {
    token = await postForm<TokenResponse>(authkit.tokenUrl, {
      grant_type: "refresh_token",
      refresh_token: current.refreshToken,
      client_id: authkit.clientId,
    });
  } catch (error) {
    // 通信の失敗や打ち切りでは更新用トークンは使われていないので、残して次に取り直す
    console.error("[cloud-auth] アクセストークンを取り直せませんでした", error);
    return UNAVAILABLE;
  }
  if (generation !== startedAt) {
    // 待つ間にログアウトかログインし直しがあった。受け取った更新用トークンは誰も使わないので取り消す
    if (token.status === 200 && token.body.refresh_token) void revoke(token.body.refresh_token);
    return session ? accessToken() : LOGIN_REQUIRED;
  }
  if (token.status === 200) {
    return { kind: "ok", token: startSession(token.body, current.refreshToken).accessToken };
  }
  // 応答の本文は AuthKit が返す任意の文字なので、ログには status だけを出す（改行などでログを偽れないように）
  console.error(`[cloud-auth] 更新用トークンを使えませんでした: status ${token.status}`);
  // 拒まれた（期限切れ・取り消し）更新用トークンは捨て、ログインし直してもらう。AuthKit の障害のときは残して次に取り直す
  if (token.status === 400 || token.status === 401) {
    forget();
    return LOGIN_REQUIRED;
  }
  return UNAVAILABLE;
}

// 保存したログイン情報を読めなかったか（準備画面で、ログインし直すよう案内する）
export function storedLoginUnreadable(): boolean {
  if (!loaded) load();
  return unreadable && session === null;
}

// 手元のログイン情報を消し、更新用トークンを AuthKit で取り消す。消すだけだと、以前に写し取られた更新用トークンが期限まで使えてしまう
export async function logout(): Promise<void> {
  if (!loaded) load();
  const refreshToken = session?.refreshToken;
  // 取り消せなくても手元には残さないよう、先に消す
  forget();
  if (refreshToken) await revoke(refreshToken);
}

async function revoke(refreshToken: string): Promise<void> {
  try {
    const response = await fetch(authkit.revocationUrl, {
      method: "POST",
      signal: AbortSignal.timeout(AUTHKIT_TIMEOUT_MS),
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        token: refreshToken,
        token_type_hint: "refresh_token",
        client_id: authkit.clientId,
      }),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
  } catch (error) {
    console.error("[cloud-auth] 更新用トークンを取り消せませんでした", error);
  }
}

// signal は呼び出し元の止める合図（ログインの押し直し）。打ち切りの時間とあわせて止める
async function postForm<T>(url: string, params: Record<string, string>, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(AUTHKIT_TIMEOUT_MS);
  const response = await fetch(url, {
    method: "POST",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  return { status: response.status, body: (await response.json()) as T & Partial<OAuthError> };
}

// 押し直しで止められて要求が失敗したときは null にする（ほかの失敗はそのまま投げる）
function abortedOr(signal: AbortSignal): (error: unknown) => null {
  return (error) => {
    if (signal.aborted) return null;
    throw error;
  };
}

// コードと確認画面の URL を onCode で知らせて承認を待つ。押し直しで signal が止めたら false を返す
export async function login(
  onCode: (userCode: string, verificationUrl: string) => void,
  signal: AbortSignal,
): Promise<boolean> {
  // 応答を待つ間に押し直されたら、待たずに終える（古いコードで表示や URL を上書きしない）
  const device = await postForm<DeviceCodeResponse>(
    authkit.deviceAuthorizationUrl,
    { client_id: authkit.clientId, scope: authkit.scope },
    signal,
  ).catch(abortedOr(signal));
  if (!device) return false;
  if (device.status !== 200) {
    throw new Error(
      `ログインを始められませんでした: ${device.body.error_description ?? device.status}`,
    );
  }
  const { device_code, user_code, verification_uri_complete, interval, expires_in } = device.body;
  // 確認画面の URL は AuthKit の応答に入っているもの。設定した AuthKit のホストのときだけ OS のブラウザで開く
  const verificationUrl = URL.parse(verification_uri_complete);
  if (verificationUrl?.protocol !== "https:" || verificationUrl.host !== new URL(authkit.origin).host) {
    throw new Error("AuthKit から想定外の確認画面の URL が返りました。");
  }
  onCode(user_code, verificationUrl.toString());
  void shell.openExternal(verificationUrl.toString());

  let wait = (interval ?? 5) * 1000;
  const deadline = Date.now() + expires_in * 1000;
  while (Date.now() < deadline) {
    // 止められると AbortError で待ちを抜ける（時間切れのときは、待ちが abort のリスナーを外す）
    await sleep(wait, undefined, { signal }).catch(() => undefined);
    if (signal.aborted) return false;
    const token = await postForm<TokenResponse>(
      authkit.tokenUrl,
      {
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        device_code,
        client_id: authkit.clientId,
      },
      signal,
    ).catch(abortedOr(signal));
    if (!token) return false;
    // 応答のあとに押し直されていたら、承認済みでも保存せずに終える（画面は新しいログインだけを見ている）。受け取った更新用トークンは誰も使わないので取り消す
    if (signal.aborted) {
      if (token.status === 200 && token.body.refresh_token) void revoke(token.body.refresh_token);
      return false;
    }
    if (token.status === 200) {
      startSession(token.body);
      return true;
    }
    if (token.body.error === "slow_down") wait += 5000;
    else if (token.body.error !== "authorization_pending") {
      throw new Error(
        `ログインできませんでした: ${token.body.error_description ?? token.body.error}`,
      );
    }
  }
  throw new Error("ログインの有効期限が切れました。もう一度お試しください。");
}
