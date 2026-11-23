// 接続先は環境によって異なるため既定値を持たない。client_id は public client のものなので秘密ではない
import { app } from "electron";
import fs from "node:fs";
import path from "node:path";

const REQUIRED = [
  "QURI_CLOUD_API_URL",
  "QURI_CLOUD_MATERIALS_ORIGIN",
  "QURI_CLOUD_AUTH0_DOMAIN",
  "QURI_CLOUD_AUTH0_CLIENT_ID",
  "QURI_CLOUD_AUTH0_AUDIENCE",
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

// Auth0 のドメインはホスト名だけを受け付ける（パスやほかのホストへの要求にならないように）
const auth0Domain = setting("QURI_CLOUD_AUTH0_DOMAIN");
if (auth0Domain && !/^[a-z0-9.-]+$/i.test(auth0Domain)) {
  invalidSettings.push("QURI_CLOUD_AUTH0_DOMAIN（ホスト名だけを指定してください）");
}

export const auth0 = {
  // Device Authorization Flow のエンドポイントの起点
  origin: `https://${auth0Domain}`,
  clientId: setting("QURI_CLOUD_AUTH0_CLIENT_ID"),
  audience: setting("QURI_CLOUD_AUTH0_AUDIENCE"),
  // Refresh Token は要求しない（期限が切れたらログインし直す）
  scope: "openid profile",
};
