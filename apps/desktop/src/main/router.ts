import { app, net } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { Backend } from "./backend";
import type { AccessTokenResult } from "./cloud-auth";
import { cloudApiUrl } from "./config";

// learning-app のビルド。配布用のアプリでは Resources/web-dist に同梱する
const WEB_DIR = app.isPackaged
  ? path.join(process.resourcesPath, "web-dist")
  : path.resolve(__dirname, "../../web-dist");
const LOCAL_API = /^\/v1\/(chat|threads|messages|artifacts|projects|project-proposals)(\/|$)/;
// 本文を持てない応答の status
const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);
// 試作での回避: material-viewer が「//unpkg.com/...」で読む PDF の部品は app:// では届かないので https で取りに行く
const PDF_WORKER_HOST = "unpkg.com";
const PDF_WORKER_PATH = /^\/pdfjs-dist@[\d.]+\/build\/pdf\.worker\.min\.mjs$/;
// クラウドへそのまま渡さない要求ヘッダー
const DROPPED_HEADERS = new Set(["host", "origin", "referer", "cookie", "authorization"]);

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

function serveStatic(pathname: string): Response {
  let file = path.join(WEB_DIR, decodeURIComponent(pathname));
  if (!file.startsWith(WEB_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(WEB_DIR, "index.html");
  }
  const type = CONTENT_TYPES[path.extname(file)] ?? "application/octet-stream";
  return new Response(fs.readFileSync(file), { headers: { "content-type": type } });
}

async function forwardToCloud(
  request: Request,
  url: URL,
  accessToken: () => Promise<AccessTokenResult>,
  onLoginRequired: () => void,
  onTokenRejected: () => void,
): Promise<Response> {
  const token = await accessToken();
  if (token.kind === "login_required") {
    // ログインしていない（更新用トークンが拒まれた、保存した情報を読めないなど）なら、クラウドに送らず準備画面へ戻す
    onLoginRequired();
    return Response.json({ detail: "Quri にログインしてください。" }, { status: 401 });
  }
  if (token.kind === "unavailable") {
    // AuthKit に届かないだけなら、準備画面には戻さない（ログイン情報は残っていて、次の要求で取り直す）
    return Response.json({ detail: "Quri のログインを確かめられませんでした。" }, { status: 502 });
  }
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (!DROPPED_HEADERS.has(name.toLowerCase())) headers.set(name, value);
  }
  headers.set("authorization", `Bearer ${token.token}`);
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const response = await net.fetch(`${cloudApiUrl}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
  });
  // 期限内でもクラウドに拒否された（取り消された、署名の鍵が変わったなど）トークンは使えない
  if (response.status === 401) onTokenRejected();
  return response;
}

async function forwardToBackend(request: Request, url: URL, backend: Backend): Promise<Response> {
  const buffer = await request.arrayBuffer();
  return new Promise((resolve, reject) => {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    let requestId = "";
    // 閉じたストリームの操作は例外になるので、閉じたあとに遅れて届くバックエンドの通知では controller を触らない
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      controller.close();
    };
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
      cancel() {
        closed = true;
        backend.cancel(requestId);
      },
    });
    requestId = backend.request(
      "http",
      {
        method: request.method,
        path: url.pathname,
        query: url.search.slice(1),
        headers: [...request.headers],
        body: Buffer.from(buffer).toString("base64"),
      },
      (message) => {
        switch (message.event) {
          case "http_start": {
            const status = Number(message.status);
            const headers = message.headers as [string, string][];
            if (NULL_BODY_STATUSES.has(status)) {
              // 204 などの応答は本文を持てない（Response に本文を渡すと例外になる）
              close();
              resolve(new Response(null, { status, headers }));
            } else {
              resolve(new Response(body, { status, headers }));
            }
            break;
          }
          case "http_body":
            if (!closed) controller.enqueue(Buffer.from(String(message.data), "base64"));
            break;
          case "done":
          case "cancelled":
            close();
            break;
          case "error": {
            const error = new Error(String(message.message));
            reject(error);
            if (!closed) {
              closed = true;
              controller.error(error);
            }
            break;
          }
        }
      },
    );
  });
}

export function createHandler(options: {
  backend: Backend;
  // 期限が切れていれば取り直す
  accessToken: () => Promise<AccessTokenResult>;
  // ログインしていないとき
  onLoginRequired: () => void;
  // クラウドがトークンを拒否したとき（401）
  onTokenRejected: () => void;
}): (request: Request) => Promise<Response> {
  const { backend, accessToken, onLoginRequired, onTokenRejected } = options;
  return async (request) => {
    const url = new URL(request.url);
    if (url.host === PDF_WORKER_HOST) {
      if (!PDF_WORKER_PATH.test(url.pathname)) return new Response("not found", { status: 404 });
      return net.fetch(new URL(url.pathname, `https://${PDF_WORKER_HOST}`).toString());
    }
    if (url.host !== "quri") return new Response("not found", { status: 404 });
    if (!url.pathname.startsWith("/v1/")) return serveStatic(url.pathname);
    if (LOCAL_API.test(url.pathname)) return forwardToBackend(request, url, backend);
    return forwardToCloud(request, url, accessToken, onLoginRequired, onTokenRejected);
  };
}
