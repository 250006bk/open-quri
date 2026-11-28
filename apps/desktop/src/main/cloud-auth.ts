// クラウドの Quri への WorkOS AuthKit（Connect の OAuth アプリ）の Device Authorization Flow。トークンは main だけが持ち、safeStorage で保存する
import { app, safeStorage, shell } from "electron";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { authkit } from "./config";

interface Session {
  accessToken: string;
  expiresAt: number;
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
  expires_in: number;
}

interface OAuthError {
  error: string;
  error_description?: string;
}

const tokenFile = () => path.join(app.getPath("userData"), "quri-cloud-token.bin");
// 期限の直前に切れないよう、少し早めに期限切れとみなす
const EXPIRY_MARGIN_MS = 60_000;

let session: Session | null = null;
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

export function accessToken(): string | null {
  if (!loaded) load();
  if (!session || Date.now() > session.expiresAt - EXPIRY_MARGIN_MS) return null;
  return session.accessToken;
}

// 保存したログイン情報を読めなかったか（準備画面で、ログインし直すよう案内する）
export function storedLoginUnreadable(): boolean {
  if (!loaded) load();
  return unreadable && session === null;
}

export function logout(): void {
  session = null;
  unreadable = false;
  fs.rmSync(tokenFile(), { force: true });
}

async function postForm<T>(url: URL, params: Record<string, string>) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  return { status: response.status, body: (await response.json()) as T & Partial<OAuthError> };
}

// コードと確認画面の URL を onCode で知らせて承認を待つ。押し直しで signal が止めたら false を返す
export async function login(
  onCode: (userCode: string, verificationUrl: string) => void,
  signal: AbortSignal,
): Promise<boolean> {
  const device = await postForm<DeviceCodeResponse>(new URL("/oauth2/device_authorization", authkit.origin), {
    client_id: authkit.clientId,
    scope: authkit.scope,
  });
  // 応答を待つ間に押し直されていたら、古いコードで表示や URL を上書きせずに終える
  if (signal.aborted) return false;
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
    const token = await postForm<TokenResponse>(new URL("/oauth2/token", authkit.origin), {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code,
      client_id: authkit.clientId,
    });
    // 応答を待つ間に押し直されていたら、承認済みでも保存せずに終える（画面は新しいログインだけを見ている）
    if (signal.aborted) return false;
    if (token.status === 200) {
      session = {
        accessToken: token.body.access_token,
        expiresAt: Date.now() + token.body.expires_in * 1000,
      };
      save();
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
