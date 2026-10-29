// 接続先のクラウドの Quri と Auth0。環境によって異なるため既定値を持たず、環境変数で渡す
// （Auth0 のアプリは Device Authorization Flow を許可した Native Application。public client なので
// client_id は秘密ではない）
const REQUIRED = [
  "QURI_CLOUD_API_URL",
  "QURI_CLOUD_MATERIALS_ORIGIN",
  "QURI_CLOUD_AUTH0_DOMAIN",
  "QURI_CLOUD_AUTH0_CLIENT_ID",
  "QURI_CLOUD_AUTH0_AUDIENCE",
] as const;

export const missingSettings = REQUIRED.filter((name) => !process.env[name]);

const setting = (name: (typeof REQUIRED)[number]) => process.env[name] ?? "";

export const cloudApiUrl = setting("QURI_CLOUD_API_URL").replace(/\/$/, "");

// 教材ファイルの配信元（API が返す署名付き URL の先）
export const materialsOrigin = setting("QURI_CLOUD_MATERIALS_ORIGIN").replace(/\/$/, "");

export const auth0 = {
  domain: setting("QURI_CLOUD_AUTH0_DOMAIN"),
  clientId: setting("QURI_CLOUD_AUTH0_CLIENT_ID"),
  audience: setting("QURI_CLOUD_AUTH0_AUDIENCE"),
  // Refresh Token は要求しない（期限が切れたらログインし直す）
  scope: "openid profile",
};
