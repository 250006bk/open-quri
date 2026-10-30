// app://quri/ の要求を振り分ける
//
// - /v1/chat・/v1/threads・/v1/messages: ローカルのバックエンド（ChatGPT のプランで回答し、会話は手元に保存）
// - そのほかの /v1/*: クラウドの Quri（講座・講義・教材・設定など）。main が Auth0 のトークンを付ける
// - それ以外: learning-app のビルド（画面の中の移動先には index.html を返す）
import { app, net } from "electron";
import fs from "node:fs";
import path from "node:path";
import type { Backend } from "./backend";
import { cloudApiUrl } from "./config";

// learning-app のビルド。配布用のアプリでは Resources/web-dist に同梱する
const WEB_DIR = app.isPackaged
  ? path.join(process.resourcesPath, "web-dist")
  : path.resolve(__dirname, "../../web-dist");
const LOCAL_API = /^\/v1\/(chat|threads|messages)(\/|$)/;
// learning-app（material-viewer）が「//unpkg.com/...」で読む PDF の部品。app:// の画面では
// app://unpkg.com/... になるため、この部品だけ https で取りに行く（製品では部品をアプリに同梱する）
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
  accessToken: () => string | null,
  onUnauthorized: () => void,
): Promise<Response> {
  const token = accessToken();
  if (!token) {
    // ログインしていない（期限切れ、保存した情報を読めないなど）なら、クラウドに送らず準備画面へ戻す
    onUnauthorized();
    return Response.json({ detail: "Quri にログインしてください。" }, { status: 401 });
  }
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    if (!DROPPED_HEADERS.has(name.toLowerCase())) headers.set(name, value);
  }
  headers.set("authorization", `Bearer ${token}`);
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const response = await net.fetch(`${cloudApiUrl}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
  });
  if (response.status === 401) onUnauthorized();
  return response;
}

async function forwardToBackend(request: Request, url: URL, backend: Backend): Promise<Response> {
  const buffer = await request.arrayBuffer();
  return new Promise((resolve, reject) => {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    let requestId = "";
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
      cancel() {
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
          case "http_start":
            resolve(
              new Response(body, {
                status: Number(message.status),
                headers: message.headers as [string, string][],
              }),
            );
            break;
          case "http_body":
            controller.enqueue(Buffer.from(String(message.data), "base64"));
            break;
          case "done":
          case "cancelled":
            controller.close();
            break;
          case "error": {
            const error = new Error(String(message.message));
            reject(error);
            controller.error(error);
            break;
          }
        }
      },
    );
  });
}

export function createHandler(options: {
  backend: Backend;
  accessToken: () => string | null;
  onUnauthorized: () => void;
}): (request: Request) => Promise<Response> {
  const { backend, accessToken, onUnauthorized } = options;
  return async (request) => {
    const url = new URL(request.url);
    if (url.host === PDF_WORKER_HOST) {
      if (!PDF_WORKER_PATH.test(url.pathname)) return new Response("not found", { status: 404 });
      return net.fetch(new URL(url.pathname, `https://${PDF_WORKER_HOST}`).toString());
    }
    if (url.host !== "quri") return new Response("not found", { status: 404 });
    if (!url.pathname.startsWith("/v1/")) return serveStatic(url.pathname);
    if (LOCAL_API.test(url.pathname)) return forwardToBackend(request, url, backend);
    return forwardToCloud(request, url, accessToken, onUnauthorized);
  };
}
