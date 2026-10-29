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

export const invalidSettings: string[] = REQUIRED.filter((name) => !process.env[name]);

const setting = (name: (typeof REQUIRED)[number]) => process.env[name] ?? "";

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
