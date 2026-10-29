// クラウドの Quri へのログイン（Auth0 の Device Authorization Flow）
//
// ログインは OS のブラウザで行い、アクセストークンは main プロセスだけが持つ（画面には渡さない）。
// 検証では、OS の暗号化（safeStorage。mac はキーチェーン）で暗号化してファイルに保存し、起動し直しても使えるようにする。
import { app, safeStorage, shell } from "electron";
import fs from "node:fs";
import path from "node:path";
import { auth0 } from "./config";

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

function load(): void {
  try {
    session = JSON.parse(safeStorage.decryptString(fs.readFileSync(tokenFile()))) as Session;
  } catch {
    session = null;
  }
}

function save(): void {
  fs.writeFileSync(tokenFile(), safeStorage.encryptString(JSON.stringify(session)), {
    mode: 0o600,
  });
}

export function accessToken(): string | null {
  if (!session) load();
  if (!session || Date.now() > session.expiresAt - EXPIRY_MARGIN_MS) return null;
  return session.accessToken;
}

export function logout(): void {
  session = null;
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

// ログインを始め、利用者に見せるコードを onCode で知らせ、承認されるまで待つ
export async function login(onCode: (userCode: string) => void): Promise<void> {
  const device = await postForm<DeviceCodeResponse>(new URL("/oauth/device/code", auth0.origin), {
    client_id: auth0.clientId,
    scope: auth0.scope,
    audience: auth0.audience,
  });
  if (device.status !== 200) {
    throw new Error(
      `ログインを始められませんでした: ${device.body.error_description ?? device.status}`,
    );
  }
  const { device_code, user_code, verification_uri_complete, interval, expires_in } = device.body;
  // 確認画面の URL は Auth0 の応答に入っているもの。設定した Auth0 のホストのときだけ OS のブラウザで開く
  const verificationUrl = URL.parse(verification_uri_complete);
  if (verificationUrl?.protocol !== "https:" || verificationUrl.host !== new URL(auth0.origin).host) {
    throw new Error("Auth0 から想定外の確認画面の URL が返りました。");
  }
  onCode(user_code);
  void shell.openExternal(verificationUrl.toString());

  let wait = (interval ?? 5) * 1000;
  const deadline = Date.now() + expires_in * 1000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    const token = await postForm<TokenResponse>(new URL("/oauth/token", auth0.origin), {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code,
      client_id: auth0.clientId,
    });
    if (token.status === 200) {
      session = {
        accessToken: token.body.access_token,
        expiresAt: Date.now() + token.body.expires_in * 1000,
      };
      save();
      return;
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
