// 接続先は環境によって異なるため既定値を持たない。client_id は public client のものなので秘密ではない
import { app } from "electron";
import fs from "node:fs";
import path from "node:path";

const REQUIRED = [
  "QURI_CLOUD_API_URL",
  "QURI_CLOUD_MATERIALS_ORIGIN",
  "QURI_CLOUD_AUTHKIT_DOMAIN",
  "QURI_CLOUD_AUTHKIT_CLIENT_ID",
] as const;

function bundledSettings(): Record<string, string> {
  if (!app.isPackaged) return {};
  try {
    const file = path.join(process.resourcesPath, "config.json");
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

const bundled = bundledSettings();

const setting = (name: (typeof REQUIRED)[number]) => process.env[name] || bundled[name] || "";

export const invalidSettings: string[] = REQUIRED.filter((name) => !setting(name));

export const cloudApiUrl = setting("QURI_CLOUD_API_URL").replace(/\/$/, "");

// 教材ファイルの配信元（API が返す署名付き URL の先）
export const materialsOrigin = setting("QURI_CLOUD_MATERIALS_ORIGIN").replace(/\/$/, "");

// AuthKit のドメインはホスト名だけを受け付ける（パスやほかのホストへの要求にならないように）
const authkitDomain = setting("QURI_CLOUD_AUTHKIT_DOMAIN");
if (authkitDomain && !/^[a-z0-9.-]+$/i.test(authkitDomain)) {
  invalidSettings.push("QURI_CLOUD_AUTHKIT_DOMAIN（ホスト名だけを指定してください）");
}

const authkitOrigin = `https://${authkitDomain}`;

// エンドポイントと要求の scope はここにまとめる（Connect から User Management に移るときは、ここだけを直す）
export const authkit = {
  // 確認画面の URL がこのオリジンのものかを確かめる
  origin: authkitOrigin,
  clientId: setting("QURI_CLOUD_AUTHKIT_CLIENT_ID"),
  // offline_access で更新用トークンを受け取り、アクセストークンの期限が切れたら取り直す
  scope: "openid profile offline_access",
  deviceAuthorizationUrl: `${authkitOrigin}/oauth2/device_authorization`,
  tokenUrl: `${authkitOrigin}/oauth2/token`,
  revocationUrl: `${authkitOrigin}/oauth2/revoke`,
};
