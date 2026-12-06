// バックエンドがクラウドの Quri を読むとき（講座・講義の名前など）は、main がトークンを付けて取りに行く
import type { AccessTokenResult } from "./cloud-auth";

// バックエンドがクラウドから読んでよいもの（講座と講義の詳細だけ）。「..」などで外れないよう、slug の文字も絞る
const BACKEND_READABLE_PATH = /^\/v1\/courses\/[\w-]+(\/lectures\/[\w-]+)?$/;

export interface CloudGetResult {
  status: number;
  body: unknown;
}

export function createCloudGet(options: {
  apiUrl: string;
  // 期限が切れていれば取り直す
  accessToken: () => Promise<AccessTokenResult>;
  fetch: (url: string, init: { headers: Record<string, string> }) => Promise<Response>;
  // ログインしていないとき
  onLoginRequired: () => void;
  // クラウドがトークンを拒否したとき（401）
  onTokenRejected: () => void;
}): (apiPath: string) => Promise<CloudGetResult> {
  const { apiUrl, accessToken, fetch, onLoginRequired, onTokenRejected } = options;
  return async (apiPath) => {
    try {
      if (!BACKEND_READABLE_PATH.test(apiPath)) throw new Error(`許可していないパス: ${apiPath}`);
      const token = await accessToken();
      if (token.kind === "login_required") {
        onLoginRequired();
        return { status: 401, body: null };
      }
      // AuthKit に届かないだけなら、準備画面には戻さない（ログイン情報は残っていて、次の要求で取り直す）
      if (token.kind === "unavailable") return { status: 502, body: null };
      const response = await fetch(new URL(apiPath, apiUrl).toString(), {
        headers: { authorization: `Bearer ${token.token}` },
      });
      if (response.status === 401) onTokenRejected();
      return { status: response.status, body: response.ok ? await response.json() : null };
    } catch (error) {
      console.error("[cloud_get]", error);
      return { status: 502, body: null };
    }
  };
}
